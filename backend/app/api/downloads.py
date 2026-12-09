"""GLB, batch ZIP, and JSON report download endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.core.dependencies import get_job_service, get_storage_paths
from app.core.paths import StoragePaths
from app.services.job_service import JobService

router = APIRouter(prefix="/api", tags=["downloads"])


@router.get("/download/{job_id}")
def download_glb(
    job_id: str,
    paths: StoragePaths = Depends(get_storage_paths),
    job_service: JobService = Depends(get_job_service),
) -> FileResponse:
    """Download the generated GLB model file."""
    try:
        safe_id = paths._sanitize_id(job_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    glb_path = paths.generated / safe_id / "model.glb"
    if not glb_path.is_file():
        raise HTTPException(status_code=404, detail="Generated GLB file not found.")

    job = job_service.get_job(safe_id)
    filename = f"{job.model_name}.glb" if job else f"Ditto3D_{safe_id}.glb"
    return FileResponse(
        path=glb_path,
        media_type="model/gltf-binary",
        filename=filename,
    )


@router.get("/download/batch/{batch_id}")
def download_batch_zip(
    batch_id: str,
    paths: StoragePaths = Depends(get_storage_paths),
) -> FileResponse:
    """Download the ZIP archive containing all batch GLBs and JSON report."""
    try:
        zip_path = paths.archive_path(batch_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not zip_path.is_file():
        raise HTTPException(status_code=404, detail="Batch ZIP archive not found.")

    return FileResponse(
        path=zip_path,
        media_type="application/zip",
        filename=f"Ditto3D_Models_{batch_id}.zip",
    )


@router.get("/download/batch/{batch_id}/report")
def download_batch_report(
    batch_id: str,
    paths: StoragePaths = Depends(get_storage_paths),
) -> FileResponse:
    """Download the JSON generation report for a batch run."""
    try:
        report_path = paths.report_path(batch_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not report_path.is_file():
        raise HTTPException(status_code=404, detail="Batch report not found.")

    return FileResponse(
        path=report_path,
        media_type="application/json",
        filename=f"Ditto3D_report_{batch_id}.json",
    )
