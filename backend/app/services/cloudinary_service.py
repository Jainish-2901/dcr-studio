"""Cloudinary image upload service with organized yearly folders and overwrite mode."""

from __future__ import annotations

import io
import logging
from pathlib import Path

import cloudinary
import cloudinary.uploader
from fastapi import HTTPException, UploadFile, status

from app.config import get_settings

logger = logging.getLogger(__name__)

ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

_configured = False


def _clean_secret(val: str) -> str:
    return (val or "").strip().strip('"').strip("'")


def _ensure_configured() -> None:
    global _configured
    if _configured:
        return
    settings = get_settings()
    cloudinary.config(
        cloud_name=_clean_secret(settings.cloudinary_cloud_name),
        api_key=_clean_secret(settings.cloudinary_api_key),
        api_secret=_clean_secret(settings.cloudinary_api_secret),
        secure=True,
    )
    _configured = True


async def validate_image_upload(file: UploadFile) -> bytes:
    content_type = (file.content_type or "").lower().strip()
    ext = Path(file.filename or "").suffix.lower()

    if content_type not in ALLOWED_MIME_TYPES and ext not in ALLOWED_EXTENSIONS:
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


def _do_upload(file_bytes: bytes, **kwargs) -> str:
    _ensure_configured()
    try:
        stream = io.BytesIO(file_bytes)
        result = cloudinary.uploader.upload(stream, **kwargs)
        secure_url = result.get("secure_url")
        if not secure_url:
            raise ValueError("Cloudinary response missing secure_url")
        return str(secure_url)
    except Exception as exc:
        logger.exception("Cloudinary upload failed: %s", exc)
        detail = "Image upload to Cloudinary failed."
        if "invalid signature" in str(exc).lower() or "authorization" in str(exc).lower():
            detail = (
                "Cloudinary authentication failed (Invalid Signature). "
                "Please double-check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Render."
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=detail,
        )


def upload_asset_image(file_bytes: bytes, folder: str, public_id: str | None = None) -> str:
    """Upload guest/template/avatar image to organized Cloudinary folder."""
    kwargs: dict = {
        "folder": folder,
        "resource_type": "image",
    }
    if public_id:
        kwargs["public_id"] = public_id
        kwargs["overwrite"] = True
        kwargs["invalidate"] = True
    else:
        kwargs["unique_filename"] = True
        kwargs["overwrite"] = False
    return _do_upload(file_bytes, **kwargs)


def upload_visit_poster(png_bytes: bytes, visit_id: str, year: int) -> str:
    """Upload/overwrite Event Visit poster at fixed yearly public_id."""
    public_id = f"dcr-studio/posters/{year}/announcements/visit_{visit_id}_{year}"
    return _do_upload(
        png_bytes,
        public_id=public_id,
        resource_type="image",
        format="png",
        overwrite=True,
        invalidate=True,
    )


def upload_birthday_poster(png_bytes: bytes, guest_id: str, year: int | None = None) -> str:
    """Upload/overwrite Birthday poster at a single reusable public_id (zero yearly duplicate waste)."""
    public_id = f"dcr-studio/posters/birthdays/bday_{guest_id}"
    return _do_upload(
        png_bytes,
        public_id=public_id,
        resource_type="image",
        format="png",
        overwrite=True,
        invalidate=True,
    )


def delete_poster_by_public_id(public_id: str) -> bool:
    """Delete a generated poster from Cloudinary so storage stays clean when reverting to Draft."""
    _ensure_configured()
    try:
        res = cloudinary.uploader.destroy(public_id, resource_type="image", invalidate=True)
        return res.get("result") in ("ok", "not found")
    except Exception as exc:
        logger.warning("Cloudinary destroy failed for %s: %s", public_id, exc)
        return False
