"""Pytest configuration for Ditto3D backend tests."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


@pytest.fixture()
def client(tmp_path, monkeypatch):
    """Create an isolated FastAPI TestClient with temporary storage."""
    monkeypatch.setenv("DITTO3D_STORAGE_DIR", str(tmp_path / "storage"))

    from app.core.config import get_settings
    from app.core.dependencies import (
        get_history_service,
        get_image_service,
        get_job_service,
        get_storage_paths,
    )

    get_settings.cache_clear()
    get_storage_paths.cache_clear()
    get_image_service.cache_clear()
    get_history_service.cache_clear()
    get_job_service.cache_clear()

    from app.main import create_app

    app = create_app()
    with TestClient(app) as test_client:
        yield test_client
