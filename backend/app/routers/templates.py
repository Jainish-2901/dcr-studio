"""Dynamic Modular Template & Theme Builder CRUD endpoints."""

from __future__ import annotations

from typing import Any, Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.schemas import TemplateCreate, TemplateUpdate
from app.security import limiter, verify_supabase_jwt
from app.services.supabase_client import get_supabase

router = APIRouter(prefix="/api/templates", tags=["templates"])


@router.get("")
@limiter.limit("100/minute")
async def list_templates(
    request: Request,
    type: Literal["event", "birthday"] | None = Query(default=None),
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> list[dict[str, Any]]:
    sb = get_supabase()
    query = sb.table("templates").select("*").order("updated_at", desc=True)
    if type:
        query = query.eq("type", type)
    resp = query.execute()
    return resp.data or []


@router.post("", status_code=status.HTTP_201_CREATED)
@limiter.limit("100/minute")
async def create_template(
    request: Request,
    payload: TemplateCreate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    if payload.is_default:
        sb.table("templates").update({"is_default": False}).eq("type", payload.type).execute()
    resp = sb.table("templates").insert(payload.model_dump()).execute()
    return resp.data[0]


@router.put("/{template_id}")
@limiter.limit("100/minute")
async def update_template(
    request: Request,
    template_id: str,
    payload: TemplateUpdate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    existing = sb.table("templates").select("*").eq("id", template_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found.")
    updates = payload.model_dump(exclude_unset=True)
    if updates.get("is_default"):
        sb.table("templates").update({"is_default": False}).eq("type", existing.data[0]["type"]).execute()
    resp = sb.table("templates").update(updates).eq("id", template_id).execute()
    return resp.data[0]


@router.post("/{template_id}/set-default")
@limiter.limit("100/minute")
async def set_default_template(
    request: Request,
    template_id: str,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    existing = sb.table("templates").select("*").eq("id", template_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found.")
    ttype = existing.data[0]["type"]
    sb.table("templates").update({"is_default": False}).eq("type", ttype).execute()
    resp = sb.table("templates").update({"is_default": True}).eq("id", template_id).execute()
    return resp.data[0]


@router.delete("/{template_id}")
@limiter.limit("100/minute")
async def delete_template(
    request: Request,
    template_id: str,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, bool]:
    sb = get_supabase()
    existing = sb.table("templates").select("*").eq("id", template_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found.")
    ttype = existing.data[0]["type"]
    was_default = bool(existing.data[0].get("is_default"))

    sb.table("templates").delete().eq("id", template_id).execute()

    # If the deleted template was default, promote the next newest template of the same type
    if was_default:
        remaining = (
            sb.table("templates")
            .select("id")
            .eq("type", ttype)
            .order("updated_at", desc=True)
            .limit(1)
            .execute()
        )
        if remaining.data:
            sb.table("templates").update({"is_default": True}).eq("id", remaining.data[0]["id"]).execute()

    return {"deleted": True}
