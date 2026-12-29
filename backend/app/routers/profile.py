"""User profile management endpoints."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from pydantic import BaseModel, Field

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


class EmailUpdateRequest(BaseModel):
    new_email: str = Field(..., min_length=3, max_length=200)
    current_password: str = Field(..., min_length=1, max_length=200)


@router.put("/email")
@limiter.limit("5/15minute")
async def update_email(
    request: Request,
    payload: EmailUpdateRequest,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    new_email = payload.new_email.strip().lower()
    if "@" not in new_email or "." not in new_email.split("@")[-1]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address.",
        )

    uid = user["sub"]
    current_email = (user.get("email") or "").strip().lower()
    if new_email == current_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New email is the same as your current email.",
        )

    sb = get_supabase()
    # Verify current password before changing the account email
    try:
        sb.auth.sign_in_with_password(
            {"email": current_email, "password": payload.current_password}
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )

    try:
        res = sb.auth.admin.update_user_by_id(
            uid,
            {"email": new_email, "email_confirm": True},
        )
        updated_email = getattr(getattr(res, "user", None), "email", new_email) or new_email
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not update email. It may already be in use.",
        )

    return {"updated": True, "email": updated_email}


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
