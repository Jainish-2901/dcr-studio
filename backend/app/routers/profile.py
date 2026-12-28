"""User profile management endpoints."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Depends, File, Request, UploadFile

from app.schemas import ProfileUpdate
from app.security import limiter, verify_supabase_jwt
from app.services.cloudinary_service import upload_asset_image, validate_image_upload
from app.services.supabase_client import get_supabase

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("")
@limiter.limit("100/minute")
async def get_profile(
    request: Request,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    uid = user["sub"]
    resp = sb.table("profiles").select("*").eq("id", uid).limit(1).execute()
    if resp.data:
        return resp.data[0]
    created = (
        sb.table("profiles")
        .upsert({"id": uid, "full_name": user.get("email", "").split("@")[0]})
        .execute()
    )
    return created.data[0] if created.data else {"id": uid}


@router.put("")
@limiter.limit("100/minute")
async def update_profile(
    request: Request,
    payload: ProfileUpdate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    uid = user["sub"]
    data = {
        "id": uid,
        "full_name": payload.full_name.strip(),
        "phone": payload.phone.strip(),
        "role_title": payload.role_title.strip(),
    }
    resp = sb.table("profiles").upsert(data).execute()
    return resp.data[0]


@router.post("/avatar")
@limiter.limit("20/minute")
async def upload_avatar(
    request: Request,
    file: UploadFile = File(...),
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    raw_bytes = await validate_image_upload(file)
    uid = user["sub"]
    avatar_url = upload_asset_image(
        raw_bytes,
        folder="dcr-studio/templates/avatars",
        public_id=f"avatar_{uid}",
    )
    sb = get_supabase()
    resp = sb.table("profiles").upsert({"id": uid, "avatar_url": avatar_url}).execute()
    return {"avatar_url": avatar_url, "profile": resp.data[0] if resp.data else None}
