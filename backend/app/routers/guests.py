"""Celebrity Guest Master Archive CRUD endpoints."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.schemas import GuestCreate, GuestUpdate
from app.security import limiter, verify_supabase_jwt
from app.services.supabase_client import get_supabase

router = APIRouter(prefix="/api/guests", tags=["guests"])


@router.get("")
@limiter.limit("100/minute")
async def list_guests(
    request: Request,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> list[dict[str, Any]]:
    sb = get_supabase()
    resp = sb.table("guests").select("*").order("created_at", desc=True).execute()
    return resp.data or []


@router.get("/{guest_id}")
@limiter.limit("100/minute")
async def get_guest(
    request: Request,
    guest_id: str,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    resp = sb.table("guests").select("*").eq("id", guest_id).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guest not found.")
    visits = (
        sb.table("visits")
        .select("*")
        .eq("guest_id", guest_id)
        .order("visit_date", desc=True)
        .execute()
    )
    bday_posters = (
        sb.table("birthday_posters")
        .select("*")
        .eq("guest_id", guest_id)
        .order("year", desc=True)
        .execute()
    )
    guest = dict(resp.data[0])
    guest["visits"] = visits.data or []
    guest["birthday_posters"] = bday_posters.data or []
    return guest


@router.post("", status_code=status.HTTP_201_CREATED)
@limiter.limit("100/minute")
async def create_guest(
    request: Request,
    payload: GuestCreate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    row = {
        "name_gujarati": payload.name_gujarati.strip(),
        "name_english": payload.name_english.strip(),
        "role_gujarati": payload.role_gujarati.strip(),
        "dob": payload.dob,
        "photo_url": payload.photo_url.strip(),
    }
    resp = sb.table("guests").insert(row).execute()
    return resp.data[0]


@router.put("/{guest_id}")
@limiter.limit("100/minute")
async def update_guest(
    request: Request,
    guest_id: str,
    payload: GuestUpdate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items()}
    if "dob" in updates and updates["dob"] == "":
        updates["dob"] = None
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update.")
    resp = sb.table("guests").update(updates).eq("id", guest_id).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guest not found.")
    return resp.data[0]


@router.delete("/{guest_id}")
@limiter.limit("100/minute")
async def delete_guest(
    request: Request,
    guest_id: str,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, bool]:
    sb = get_supabase()
    sb.table("guests").delete().eq("id", guest_id).execute()
    return {"deleted": True}
