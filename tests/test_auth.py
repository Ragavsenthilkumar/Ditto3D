"""Comprehensive authentication, OTP verification, password reset, and isolation tests."""

import io
from datetime import datetime, timedelta, timezone

from PIL import Image


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (128, 128), color=(100, 140, 200)).save(buf, format="PNG")
    return buf.getvalue()


def test_register_otp_verify_and_login_flow(anon_client, sent_emails):
    # 1. Invalid email format rejected
    bad_email = anon_client.post(
        "/api/auth/register",
        json={"username": "Alice", "email": "not-an-email", "password": "Password123!"},
    )
    assert bad_email.status_code == 400

    # 2. Register valid pending user -> OTP sent, login blocked until verified
    reg = anon_client.post(
        "/api/auth/register",
        json={
            "username": "Alice",
            "email": "alice@example.com",
            "password": "Password123!",
            "accept_terms": True,
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["is_email_verified"] is False
    assert len(sent_emails) == 1
    first_otp = sent_emails[-1]["otp"]
    assert len(first_otp) == 6

    unverified_login = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert unverified_login.status_code == 403
    assert "verify your email" in unverified_login.json()["detail"].lower()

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

    # 4. Wrong OTP rejected
    wrong_otp = "000000" if first_otp != "000000" else "999999"
    bad_verify = anon_client.post(
        "/api/auth/verify-email",
        json={"email": "alice@example.com", "otp": wrong_otp},
    )
    assert bad_verify.status_code == 400

    # 5. Resend OTP invalidates first OTP and issues new one
    resend = anon_client.post(
        "/api/auth/resend-verification",
        json={"email": "alice@example.com"},
    )
    assert resend.status_code == 200
    second_otp = sent_emails[-1]["otp"]

    # 6. Verify with latest OTP activates account
    ok_verify = anon_client.post(
        "/api/auth/verify-email",
        json={"email": "alice@example.com", "otp": second_otp},
    )
    assert ok_verify.status_code == 200

    # 7. Incorrect password rejected
    bad_login = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword1!"},
    )
    assert bad_login.status_code == 401

    # 8. Valid login succeeds
    login = anon_client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["is_email_verified"] is True
    assert login.json()["user"]["session_count"] == 1
    csrf = login.json()["csrf_token"]

    # 9. /api/auth/me works & logout revokes session
    assert anon_client.get("/api/auth/me").status_code == 200
    assert (
        anon_client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf}).status_code
        == 200
    )
    assert anon_client.get("/api/auth/me").status_code == 401


def test_expired_otp_and_attempt_limit(anon_client, sent_emails):
    anon_client.post(
        "/api/auth/register",
        json={
            "username": "Eve",
            "email": "eve@example.com",
            "password": "Password123!",
        },
    )
    otp = sent_emails[-1]["otp"]

    # Expire OTP in DB
    from app.db.database import get_session_local
    from app.db.models import EmailVerificationOTP

    with get_session_local()() as db:
        row = db.query(EmailVerificationOTP).first()
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    exp = anon_client.post(
        "/api/auth/verify-email",
        json={"email": "eve@example.com", "otp": otp},
    )
    assert exp.status_code == 400
    assert "expired" in exp.json()["detail"].lower()

    # Resend and exhaust 5 wrong attempts
    anon_client.post("/api/auth/resend-verification", json={"email": "eve@example.com"})
    fresh_otp = sent_emails[-1]["otp"]
    wrong = "000000" if fresh_otp != "000000" else "111111"
    for idx in range(5):
        res = anon_client.post(
            "/api/auth/verify-email",
            json={"email": "eve@example.com", "otp": wrong},
        )
        assert res.status_code == (429 if idx == 4 else 400)


def test_forgot_password_reset_flow_and_session_revocation(anon_client, sent_emails):
    # Register & verify
    anon_client.post(
        "/api/auth/register",
        json={
            "username": "Carol",
            "email": "carol@example.com",
            "password": "OldPassword1!",
        },
    )
    anon_client.post(
        "/api/auth/verify-email",
        json={"email": "carol@example.com", "otp": sent_emails[-1]["otp"]},
    )
    anon_client.post(
        "/api/auth/login",
        json={"email": "carol@example.com", "password": "OldPassword1!"},
    )
    assert anon_client.get("/api/auth/me").status_code == 200

    # Generic response for unknown email (no account created)
    unknown = anon_client.post(
        "/api/auth/forgot-password", json={"email": "nobody@example.com"}
    )
    assert unknown.status_code == 200
    count_before = len(sent_emails)

    # Request reset OTP for Carol
    req = anon_client.post(
        "/api/auth/forgot-password", json={"email": "carol@example.com"}
    )
    assert req.status_code == 200
    assert len(sent_emails) == count_before + 1
    reset_otp = sent_emails[-1]["otp"]

    # Verify reset OTP -> get reset_token
    ver = anon_client.post(
        "/api/auth/verify-reset-otp",
        json={"email": "carol@example.com", "otp": reset_otp},
    )
    assert ver.status_code == 200
    reset_token = ver.json()["reset_token"]

    # Reset password
    rst = anon_client.post(
        "/api/auth/reset-password",
        json={
            "email": "carol@example.com",
            "reset_token": reset_token,
            "new_password": "NewPassword2@",
        },
    )
    assert rst.status_code == 200

    # Existing session was revoked
    assert anon_client.get("/api/auth/me").status_code == 401

    # Old password fails, new password works
    assert (
        anon_client.post(
            "/api/auth/login",
            json={"email": "carol@example.com", "password": "OldPassword1!"},
        ).status_code
        == 401
    )
    assert (
        anon_client.post(
            "/api/auth/login",
            json={"email": "carol@example.com", "password": "NewPassword2@"},
        ).status_code
        == 200
    )


def test_protected_routes_and_expired_session(anon_client, sent_emails):
    assert anon_client.get("/api/auth/me").status_code == 401
    assert anon_client.get("/api/history").status_code == 401
    assert (
        anon_client.post(
            "/api/upload",
            files={"file": ("item.png", _make_png_bytes(), "image/png")},
        ).status_code
        == 401
    )

    anon_client.post(
        "/api/auth/register",
        json={"username": "Bob", "email": "bob@example.com", "password": "Password123!"},
    )
    anon_client.post(
        "/api/auth/verify-email",
        json={"email": "bob@example.com", "otp": sent_emails[-1]["otp"]},
    )
    anon_client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "Password123!"},
    )

    from app.db.database import get_session_local
    from app.db.models import UserSession

    with get_session_local()() as db:
        sess = db.query(UserSession).first()
        sess.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()

    res = anon_client.get("/api/auth/me")
    assert res.status_code == 401
    assert res.json()["detail"] == "Your session has expired. Please log in again."


def test_user_to_user_data_isolation(tmp_path, monkeypatch, sent_emails):
    from conftest import _build_test_app
    from fastapi.testclient import TestClient

    app = _build_test_app(tmp_path, monkeypatch, sent_emails=sent_emails)

    with TestClient(app) as c1, TestClient(app) as c2:
        c1.post(
            "/api/auth/register",
            json={"username": "User One", "email": "u1@example.com", "password": "Password123!"},
        )
        c1.post(
            "/api/auth/verify-email",
            json={"email": "u1@example.com", "otp": sent_emails[-1]["otp"]},
        )
        c2.post(
            "/api/auth/register",
            json={"username": "User Two", "email": "u2@example.com", "password": "Password123!"},
        )
        c2.post(
            "/api/auth/verify-email",
            json={"email": "u2@example.com", "otp": sent_emails[-1]["otp"]},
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

        assert c2.get("/api/history").json()["total"] == 0
        assert c2.get(f"/api/upload/{upload_id}/preview").status_code == 403
        assert c2.get(f"/api/generate/{job_id}/status").status_code == 403
        assert c2.get(f"/api/generate/{job_id}/result").status_code == 403
        assert c2.post("/api/generate", json={"upload_id": upload_id}).status_code == 403
        assert c2.delete(f"/api/history/{job_id}").status_code == 403
