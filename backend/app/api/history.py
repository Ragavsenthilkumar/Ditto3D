"""Generation history listing and deletion endpoints."""

from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_history_service
from app.schemas.responses import HistoryListResponse
from app.services.history_service import HistoryService

router = APIRouter(prefix="/api", tags=["history"])


@router.get("/history", response_model=HistoryListResponse)
def list_history(
    history_service: HistoryService = Depends(get_history_service),
) -> HistoryListResponse:
    """Return previously generated 3D models and summary statistics."""
    return history_service.list_history()


@router.delete("/history/{job_id}")
def delete_history_item(
    job_id: str,
    history_service: HistoryService = Depends(get_history_service),
) -> dict:
    """Safely delete a generation record and its stored files."""
    try:
        deleted = history_service.delete_generation(job_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not deleted:
        raise HTTPException(status_code=404, detail=f"Generation '{job_id}' not found.")
    return {"deleted": True, "job_id": job_id}
