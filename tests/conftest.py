"""Pytest configuration for Ditto3D backend tests."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def _build_test_app(tmp_path, monkeypatch, sent_emails: list | None = None):
    monkeypatch.setenv("DITTO3D_STORAGE_DIR", str(tmp_path / "storage"))
    monkeypatch.setenv("DITTO3D_DATABASE_URL", "")
    monkeypatch.setenv("DITTO3D_CHECK_MX", "false")
    monkeypatch.setenv("DITTO3D_OTP_RESEND_COOLDOWN_SECONDS", "0")

    from app.core.config import get_settings
    from app.core.dependencies import (
        get_auth_service,
        get_email_service,
        get_history_service,
        get_image_service,
        get_job_service,
        get_storage_paths,
    )
    from app.db.database import reset_db_cache
    from app.services.email_service import EmailService
    from app.services.rate_limit import rate_limiter

    rate_limiter.reset()
    reset_db_cache()
    get_settings.cache_clear()
    get_storage_paths.cache_clear()
    get_image_service.cache_clear()
    get_history_service.cache_clear()
    get_job_service.cache_clear()
    get_email_service.cache_clear()
    get_auth_service.cache_clear()

    if sent_emails is not None:

        def _fake_send(self, recipient: str, otp: str, purpose: str, expires_minutes: int = 5):
            sent_emails.append(
                {
                    "recipient": recipient,
                    "otp": otp,
                    "purpose": purpose,
                    "expires_minutes": expires_minutes,
                }
            )

        monkeypatch.setattr(EmailService, "send_otp_email", _fake_send)

    from app.main import create_app

    return create_app()


@pytest.fixture()
def sent_emails():
    return []


@pytest.fixture()
def anon_client(tmp_path, monkeypatch, sent_emails):
    """Create an unauthenticated FastAPI TestClient with captured OTP emails."""
    app = _build_test_app(tmp_path, monkeypatch, sent_emails=sent_emails)
    with TestClient(app) as test_client:
        yield test_client
    from app.db.database import reset_db_cache

    reset_db_cache()


@pytest.fixture()
def client(tmp_path, monkeypatch, sent_emails):
    """Create an authenticated, email-verified FastAPI TestClient."""
    app = _build_test_app(tmp_path, monkeypatch, sent_emails=sent_emails)
    with TestClient(app) as test_client:
        reg = test_client.post(
            "/api/auth/register",
            json={
                "username": "Test Designer",
                "email": "designer@example.com",
                "password": "Password123!",
                "accept_terms": True,
            },
        )
        assert reg.status_code == 201
        otp = sent_emails[-1]["otp"]
        verify = test_client.post(
            "/api/auth/verify-email",
            json={"email": "designer@example.com", "otp": otp},
        )
        assert verify.status_code == 200

        login = test_client.post(
            "/api/auth/login",
            json={"email": "designer@example.com", "password": "Password123!"},
        )
        assert login.status_code == 200
        csrf_token = login.json()["csrf_token"]
        test_client.headers.update({"X-CSRF-Token": csrf_token})
        yield test_client
    from app.db.database import reset_db_cache

    reset_db_cache()
