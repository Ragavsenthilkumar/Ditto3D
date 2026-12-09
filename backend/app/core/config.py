"""Centralized configuration loaded from environment variables and .env."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_ROOT.parent


class Settings(BaseSettings):
    """Application settings for Ditto3D."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Branding
    APP_NAME: str = "Ditto3D"
    APP_VERSION: str = "1.0.0"

    # Compute & Model
    DITTO3D_DEVICE: str = "auto"
    DITTO3D_MODEL_DIR: str = "stabilityai/TripoSR"
    DITTO3D_TRIPOSR_DIR: str = str(BACKEND_ROOT / "third_party" / "TripoSR")
    DITTO3D_STORAGE_DIR: str = str(PROJECT_ROOT / "storage")

    # TripoSR verified inference defaults
    DITTO3D_CHUNK_SIZE: int = 4096
    DITTO3D_MC_RESOLUTION: int = 256
    DITTO3D_FOREGROUND_RATIO: float = 0.85

    # Server & Security
    DITTO3D_HOST: str = "127.0.0.1"
    DITTO3D_PORT: int = 8000
    DITTO3D_CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    DITTO3D_MAX_UPLOAD_MB: int = 25

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.DITTO3D_CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.DITTO3D_MAX_UPLOAD_MB * 1024 * 1024

    @property
    def resolved_triposr_dir(self) -> Path:
        p = Path(self.DITTO3D_TRIPOSR_DIR)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def resolved_storage_dir(self) -> Path:
        p = Path(self.DITTO3D_STORAGE_DIR)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def weights_dir(self) -> Path:
        return BACKEND_ROOT / "weights"


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
