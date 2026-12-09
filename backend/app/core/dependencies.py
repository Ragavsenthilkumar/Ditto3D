"""FastAPI dependency providers for shared services."""

from functools import lru_cache

from app.core.paths import StoragePaths
from app.services.history_service import HistoryService
from app.services.image_service import ImageService
from app.services.job_service import JobService


@lru_cache
def get_storage_paths() -> StoragePaths:
    return StoragePaths()


@lru_cache
def get_image_service() -> ImageService:
    return ImageService(paths=get_storage_paths())


@lru_cache
def get_history_service() -> HistoryService:
    return HistoryService(paths=get_storage_paths())


@lru_cache
def get_job_service() -> JobService:
    return JobService(
        paths=get_storage_paths(),
        history_service=get_history_service(),
        image_service=get_image_service(),
    )
