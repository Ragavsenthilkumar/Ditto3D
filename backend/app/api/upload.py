"""Image upload and preview endpoints."""

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.core.dependencies import get_image_service
from app.schemas.responses import UploadResponse
from app.services.image_service import ImageService

router = APIRouter(prefix="/api", tags=["upload"])


@router.post("/upload", response_model=UploadResponse)
async def upload_image(
    file: UploadFile = File(...),
    image_service: ImageService = Depends(get_image_service),
) -> UploadResponse:
    """Upload and validate a JPG, JPEG, or PNG product image."""
    content = await file.read()
    try:
        stored = image_service.save_upload(file.filename or "upload.png", content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return UploadResponse(
        upload_id=stored.upload_id,
        filename=stored.filename,
        size_bytes=stored.size_bytes,
        width=stored.width,
        height=stored.height,
        format=stored.format,
        preview_url=f"/api/upload/{stored.upload_id}/preview",
    )


@router.get("/upload/{upload_id}/preview")
def preview_uploaded_image(
    upload_id: str,
    image_service: ImageService = Depends(get_image_service),
) -> FileResponse:
    """Serve the uploaded product image for UI preview."""
    try:
        path = image_service.get_upload_image_path(upload_id)
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return FileResponse(path)
