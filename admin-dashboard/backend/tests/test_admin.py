"""Tests for the independent Ditto3D Admin Logs Backend."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[3]
MAIN_BACKEND = ROOT / "backend"
ADMIN_BACKEND = ROOT / "admin-dashboard" / "backend"


@pytest.fixture()
def admin_and_main(tmp_path, monkeypatch):
    db_path = tmp_path / "shared_ditto3d.db"
    monkeypatch.setenv("DITTO3D_STORAGE_DIR", str(tmp_path / "storage"))
    monkeypatch.setenv("DITTO3D_DATABASE_URL", f"sqlite:///{db_path.as_posix()}")
    monkeypatch.setenv("ADMIN_DATABASE_URL", f"sqlite:///{db_path.as_posix()}")
    monkeypatch.setenv("ADMIN_USERNAME", "admin")
    monkeypatch.setenv("ADMIN_PASSWORD", "AdminPass123!")

    # Load main backend to create user records
    sys.path.insert(0, str(MAIN_BACKEND))
    from app.core.config import get_settings
    from app.core.dependencies import get_auth_service
    from app.db.database import reset_db_cache
    from app.main import create_app

    reset_db_cache()
    get_settings.cache_clear()
    get_auth_service.cache_clear()
    main_app = create_app()

    # Load admin backend cleanly
    for mod in list(sys.modules):
        if mod == "app" or mod.startswith("app."):
            del sys.modules[mod]
    sys.path.insert(0, str(ADMIN_BACKEND))

    from app.auth import get_admin_auth_service
    from app.config import get_admin_settings
    from app.db import reset_admin_db_cache
    from app.main import create_admin_app

    reset_admin_db_cache()
    get_admin_settings.cache_clear()
    get_admin_auth_service.cache_clear()
    admin_app = create_admin_app()

    with TestClient(main_app) as main_c, TestClient(admin_app) as admin_c:
        yield main_c, admin_c

    reset_admin_db_cache()


def test_admin_auth_and_safe_user_activity(admin_and_main):
    main_c, admin_c = admin_and_main

    # 1. Unauthenticated access rejected
    assert admin_c.get("/api/admin/stats").status_code == 401
    assert admin_c.get("/api/admin/users").status_code == 401

    # 2. Register and log in a user in main app
    main_c.post(
        "/api/auth/register",
        json={
            "username": "Ragav",
            "email": "ragav@example.com",
            "password": "UserSecret123!",
        },
    )
    main_c.post(
        "/api/auth/login",
        json={"email": "ragav@example.com", "password": "UserSecret123!"},
    )

    # 3. Invalid admin login rejected
    bad_admin = admin_c.post(
        "/api/admin/auth/login",
        json={"username": "admin", "password": "wrong"},
    )
    assert bad_admin.status_code == 401

    # 4. Valid admin login succeeds
    ok_admin = admin_c.post(
        "/api/admin/auth/login",
        json={"username": "admin", "password": "AdminPass123!"},
    )
    assert ok_admin.status_code == 200
    assert ok_admin.json()["username"] == "admin"

    # 5. Stats and users exclude passwords & hashes
    stats = admin_c.get("/api/admin/stats").json()
    assert stats["total_users"] == 1
    assert stats["total_sessions"] == 1

    users_res = admin_c.get("/api/admin/users?search=ragav")
    assert users_res.status_code == 200
    body = users_res.json()
    assert body["total"] == 1
    row = body["items"][0]
    assert row["username"] == "Ragav"
    assert row["email"] == "ragav@example.com"
    assert row["session_count"] == 1
    assert row["last_login_at"] is not None
    assert "password" not in row
    assert "password_hash" not in row
