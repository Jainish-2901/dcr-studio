"""Validated image upload endpoints to Cloudinary."""

from __future__ import annotations

from typing import Any, Literal
from fastapi import APIRouter, Depends, File, Query, Request, UploadFile

from app.security import limiter, verify_supabase_jwt
from app.services.cloudinary_service import upload_asset_image, validate_image_upload

router = APIRouter(prefix="/api/uploads", tags=["uploads"])


@router.post("/image")
@limiter.limit("40/minute")
async def upload_image(
    request: Request,
    folder: Literal["guests", "templates"] = Query(default="guests"),
    public_id: str | None = Query(default=None, max_length=120),
    file: UploadFile = File(...),
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, str]:
    raw_bytes = await validate_image_upload(file)
    target_folder = f"dcr-studio/{folder}"
    safe_id = None
    if public_id:
        # Allow only safe alphanumeric/dash/underscore IDs
        cleaned = "".join(c for c in public_id if c.isalnum() or c in ("_", "-"))
        if cleaned:
            safe_id = cleaned
    url = upload_asset_image(raw_bytes, folder=target_folder, public_id=safe_id)
    return {"url": url, "folder": target_folder}
