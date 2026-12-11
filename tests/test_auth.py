"""Authentication, session security, CSRF, and user isolation tests."""

import io
from datetime import datetime, timedelta, timezone

from PIL import Image


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (128, 128), color=(100, 140, 200)).save(buf, format="PNG")
    return buf.getvalue()


def test_register_and_login_flow(anon_client):
    # 1. Login before registration fails
    early = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert early.status_code == 401
    assert early.json()["detail"] == "The email or password is incorrect."

    # 2. Register new account
    reg = anon_client.post(
        "/api/auth/register",
        json={
            "username": "Alice",
            "email": "alice@example.com",
            "password": "Password123!",
        },
    )
    assert reg.status_code == 201
    user_data = reg.json()["user"]
    assert user_data["email"] == "alice@example.com"
    assert user_data["session_count"] == 0
    assert "password_hash" not in user_data

    # 3. Duplicate registration rejected
    dup = anon_client.post(
        "/api/auth/register",
        json={
            "username": "Alice Two",
            "email": "ALICE@example.com",
            "password": "Password123!",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["detail"] == "This email already has an account. Please log in."

    # 4. Invalid credentials rejected
    bad = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword1!"},
    )
    assert bad.status_code == 401
    assert bad.json()["detail"] == "The email or password is incorrect."

    # 5. Valid login succeeds and increments session_count
    login = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["session_count"] == 1
    csrf = login.json()["csrf_token"]

    # 6. /api/auth/me returns authenticated user
    me = anon_client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"

    # 7. Refresh rotates token & extends session
    ref = anon_client.post("/api/auth/refresh", headers={"X-CSRF-Token": csrf})
    assert ref.status_code == 200
    new_csrf = ref.json()["csrf_token"]

    # 8. Logout requires CSRF and revokes session
    no_csrf = anon_client.post("/api/auth/logout")
    assert no_csrf.status_code == 403

    out = anon_client.post("/api/auth/logout", headers={"X-CSRF-Token": new_csrf})
    assert out.status_code == 200

    after_logout = anon_client.get("/api/auth/me")
    assert after_logout.status_code == 401


def test_protected_routes_require_authentication(anon_client):
    assert anon_client.get("/api/auth/me").status_code == 401
    assert anon_client.get("/api/history").status_code == 401
    assert (
        anon_client.post(
            "/api/upload",
            files={"file": ("item.png", _make_png_bytes(), "image/png")},
        ).status_code
        == 401
    )
    assert anon_client.post("/api/generate", json={"upload_id": "abc"}).status_code == 401


def test_expired_session_rejected(anon_client):
    anon_client.post(
        "/api/auth/register",
        json={
            "username": "Bob",
            "email": "bob@example.com",
            "password": "Password123!",
        },
    )
    anon_client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "Password123!"},
    )
    assert anon_client.get("/api/auth/me").status_code == 200

    # Expire session directly in DB
    from app.db.database import get_session_local
    from app.db.models import UserSession

    with get_session_local()() as db:
        sess = db.query(UserSession).first()
        sess.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()

    res = anon_client.get("/api/auth/me")
    assert res.status_code == 401
    assert res.json()["detail"] == "Your session has expired. Please log in again."


def test_user_to_user_data_isolation(tmp_path, monkeypatch):
    from conftest import _build_test_app
    from fastapi.testclient import TestClient

    app = _build_test_app(tmp_path, monkeypatch)

    with TestClient(app) as c1, TestClient(app) as c2:
        c1.post(
            "/api/auth/register",
            json={"username": "User One", "email": "u1@example.com", "password": "Password123!"},
        )
        c2.post(
            "/api/auth/register",
            json={"username": "User Two", "email": "u2@example.com", "password": "Password123!"},
        )

        l1 = c1.post("/api/auth/login", json={"email": "u1@example.com", "password": "Password123!"})
        l2 = c2.post("/api/auth/login", json={"email": "u2@example.com", "password": "Password123!"})
        c1.headers.update({"X-CSRF-Token": l1.json()["csrf_token"]})
        c2.headers.update({"X-CSRF-Token": l2.json()["csrf_token"]})

        up = c1.post(
            "/api/upload",
            files={"file": ("chair.png", _make_png_bytes(), "image/png")},
        )
        assert up.status_code == 200
        upload_id = up.json()["upload_id"]

        gen = c1.post("/api/generate", json={"upload_id": upload_id, "model_name": "U1Chair"})
        assert gen.status_code == 200
        job_id = gen.json()["job_id"]

        # User 2 cannot see User 1's history, upload preview, job status, or delete it
        assert c2.get("/api/history").json()["total"] == 0
        assert c2.get(f"/api/upload/{upload_id}/preview").status_code == 403
        assert c2.get(f"/api/generate/{job_id}/status").status_code == 403
        assert c2.get(f"/api/generate/{job_id}/result").status_code == 403
        assert c2.post("/api/generate", json={"upload_id": upload_id}).status_code == 403
        assert c2.delete(f"/api/history/{job_id}").status_code == 403
