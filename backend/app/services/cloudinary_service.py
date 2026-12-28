"""Cloudinary image upload service with organized yearly folders and overwrite mode."""

from __future__ import annotations

import cloudinary
import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status

from app.config import get_settings

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

_configured = False


def _ensure_configured() -> None:
    global _configured
    if _configured:
        return
    settings = get_settings()
    cloudinary.config(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )
    _configured = True


async def validate_image_upload(file: UploadFile) -> bytes:
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Only JPEG, PNG, and WebP images are allowed.",
        )
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image size exceeds the 5 MB limit.",
        )
    return content


def upload_asset_image(file_bytes: bytes, folder: str, public_id: str | None = None) -> str:
    """Upload guest/template/avatar image to organized Cloudinary folder."""
    _ensure_configured()
    kwargs: dict = {
        "folder": folder,
        "resource_type": "image",
        "overwrite": True,
        "invalidate": True,
    }
    if public_id:
        kwargs["public_id"] = public_id
    result = cloudinary.uploader.upload(file_bytes, **kwargs)
    return str(result["secure_url"])


def upload_visit_poster(png_bytes: bytes, visit_id: str, year: int) -> str:
    """Upload/overwrite Event Visit poster at fixed yearly public_id."""
    _ensure_configured()
    public_id = f"dcr-studio/posters/{year}/announcements/visit_{visit_id}_{year}"
    result = cloudinary.uploader.upload(
        png_bytes,
        public_id=public_id,
        resource_type="image",
        format="png",
        overwrite=True,
        invalidate=True,
    )
    return str(result["secure_url"])


def upload_birthday_poster(png_bytes: bytes, guest_id: str, year: int) -> str:
    """Upload/overwrite Birthday poster at fixed yearly public_id."""
    _ensure_configured()
    public_id = f"dcr-studio/posters/{year}/birthdays/bday_{guest_id}_{year}"
    result = cloudinary.uploader.upload(
        png_bytes,
        public_id=public_id,
        resource_type="image",
        format="png",
        overwrite=True,
        invalidate=True,
    )
    return str(result["secure_url"])
