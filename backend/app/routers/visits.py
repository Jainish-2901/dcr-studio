"""Event Visit Story ('Atithi Vishesh') CRUD and Playwright render endpoints."""

from __future__ import annotations

import base64
import copy
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.config import get_settings
from app.schemas import RenderRequest, VisitCreate, VisitUpdate
from app.security import limiter, verify_supabase_jwt
from app.services.cloudinary_service import delete_poster_by_public_id, upload_visit_poster
from app.services.renderer import render_poster_png
from app.services.supabase_client import get_supabase
from app.services.telegram_service import escape_tg_html, send_poster_notification
from app.utils.gujarati import format_date_gujarati, format_time_gujarati

router = APIRouter(prefix="/api/visits", tags=["visits"])


def _get_event_template(template_id: str | None = None) -> dict[str, Any]:
    sb = get_supabase()
    if template_id:
        r = sb.table("templates").select("*").eq("id", template_id).limit(1).execute()
        if r.data:
            return r.data[0]
    r = sb.table("templates").select("*").eq("type", "event").eq("is_default", True).limit(1).execute()
    if r.data:
        return r.data[0]
    r = sb.table("templates").select("*").eq("type", "event").limit(1).execute()
    if r.data:
        return r.data[0]
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="No Event template found. Create one in Theme Builder first.",
    )


def _merge_visit_layers(
    base_layers: list[dict[str, Any]],
    guest: dict[str, Any],
    visit: dict[str, Any],
    custom_layers: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    if custom_layers and len(custom_layers) > 0:
        return copy.deepcopy(custom_layers)

    merged = copy.deepcopy(base_layers)
    date_gu = format_date_gujarati(visit.get("visit_date", ""))
    time_gu = format_time_gujarati(visit.get("visit_time", ""))
    aarti = visit.get("aarti_slot", "સંધ્યા આરતી")

    for layer in merged:
        role = layer.get("role")
        if role == "guest_photo":
            layer["src"] = guest.get("photo_url", "")
        elif role == "guest_name":
            layer["text"] = guest.get("name_gujarati", "")
        elif role == "guest_role":
            layer["text"] = guest.get("role_gujarati", "અતિથિ વિશેષ")
        elif role == "visit_meta":
            layer["text"] = f"તા. {date_gu} {aarti}નાં\nઅતિથિ વિશેષ\nસમય : {time_gu} કલાકે"
    return merged


def _decode_poster_data_url(data_url: str | None) -> bytes | None:
    """Decode exact 1080x1920 PNG data URL from browser canvas preview if provided."""
    if not data_url:
        return None
    raw = str(data_url).strip()
    if not raw.startswith("data:image/png;base64,"):
        return None
    b64_part = raw.split(",", 1)[1]
    try:
        data = base64.b64decode(b64_part)
    except Exception:
        return None
    # Guard against empty or absurdly large payloads (>15 MB)
    if not data or len(data) > 15 * 1024 * 1024:
        return None
    return data


async def _render_and_save_visit(
    visit: dict[str, Any],
    guest: dict[str, Any],
    req: RenderRequest | None = None,
    send_telegram: bool = False,
) -> dict[str, Any]:
    template = _get_event_template(req.template_id if req else None)
    theme = (req.theme_json if req and req.theme_json else template.get("theme_json")) or {}
    assets = (req.assets_json if req and req.assets_json else template.get("assets_json")) or {}
    footer = (req.footer_toggles_json if req and req.footer_toggles_json else template.get("footer_toggles_json")) or {}
    base_layers = (req.layout_json if req and req.layout_json else template.get("layout_json")) or []
    custom_layers = (
        req.custom_layers_json
        if req and req.custom_layers_json is not None
        else visit.get("custom_layers_json")
    )

    layers = _merge_visit_layers(base_layers, guest, visit, custom_layers)
    exact_png = _decode_poster_data_url(req.poster_data_url if req else None)
    png_bytes = exact_png if exact_png is not None else await render_poster_png(theme, assets, footer, layers)
    year = int(visit.get("festival_year", 2026))
    poster_url = upload_visit_poster(png_bytes, visit["id"], year)

    sb = get_supabase()
    update_data: dict[str, Any] = {"generated_poster_url": poster_url}
    if req and req.custom_layers_json is not None:
        update_data["custom_layers_json"] = req.custom_layers_json
    elif req and req.layout_json is not None:
        update_data["custom_layers_json"] = req.layout_json

    updated = sb.table("visits").update(update_data).eq("id", visit["id"]).execute()

    telegram_sent = False
    if send_telegram:
        settings = get_settings()
        edit_url = f"{settings.frontend_url}/visits/{visit['id']}/edit"
        date_gu = format_date_gujarati(visit.get("visit_date", ""))
        time_gu = format_time_gujarati(visit.get("visit_time", ""))
        caption = (
            f"🙏 <b>અતિથિ વિશેષ પોસ્ટર તૈયાર છે!</b>\n"
            f"━━━━━━━━━━━━━━\n"
            f"👤 <b>નામ:</b> {escape_tg_html(guest.get('name_gujarati', ''))}\n"
            f"🎭 <b>પરિચય:</b> {escape_tg_html(guest.get('role_gujarati', 'અતિથિ વિશેષ'))}\n"
            f"📅 <b>તારીખ:</b> {escape_tg_html(date_gu)}\n"
            f"🕒 <b>સમય:</b> {escape_tg_html(time_gu)}\n"
            f"🪔 <b>આરતી:</b> {escape_tg_html(visit.get('aarti_slot', ''))}\n"
            f"━━━━━━━━━━━━━━\n"
            f"<i>ડબગરવાડ ચા રાજા • અમદાવાદ</i>"
        )
        telegram_sent = await send_poster_notification(
            png_bytes=png_bytes,
            caption=caption,
            edit_url=edit_url,
            filename=f"visit_{visit['id']}_{year}.png",
            poster_url=poster_url,
        )

    return {
        "poster_url": poster_url,
        "telegram_sent": telegram_sent,
        "visit": updated.data[0] if updated.data else visit,
    }


@router.get("")
@limiter.limit("100/minute")
async def list_visits(
    request: Request,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> list[dict[str, Any]]:
    sb = get_supabase()
    resp = (
        sb.table("visits")
        .select("*, guests(id, name_gujarati, name_english, role_gujarati, photo_url, dob)")
        .order("visit_date", desc=True)
        .execute()
    )
    return resp.data or []


@router.get("/{visit_id}")
@limiter.limit("100/minute")
async def get_visit(
    request: Request,
    visit_id: str,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    resp = (
        sb.table("visits")
        .select("*, guests(id, name_gujarati, name_english, role_gujarati, photo_url, dob)")
        .eq("id", visit_id)
        .limit(1)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found.")
    return resp.data[0]


@router.post("", status_code=status.HTTP_201_CREATED)
@limiter.limit("60/minute")
async def create_visit(
    request: Request,
    payload: VisitCreate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    guest_resp = sb.table("guests").select("*").eq("id", payload.guest_id).limit(1).execute()
    if not guest_resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guest not found.")
    guest = guest_resp.data[0]

    row = {
        "guest_id": payload.guest_id,
        "festival_year": payload.festival_year,
        "visit_date": payload.visit_date,
        "visit_time": payload.visit_time,
        "aarti_slot": payload.aarti_slot,
        "custom_layers_json": payload.custom_layers_json,
    }
    created = sb.table("visits").insert(row).execute()
    visit = created.data[0]

    if payload.auto_generate_and_send:
        render_req = RenderRequest(
            template_id=payload.template_id,
            send_telegram=payload.send_telegram,
        )
        result = await _render_and_save_visit(
            visit, guest, req=render_req, send_telegram=payload.send_telegram
        )
        return {
            **result["visit"],
            "guests": guest,
            "telegram_sent": result["telegram_sent"],
        }

    return {**visit, "guests": guest, "telegram_sent": False}


@router.put("/{visit_id}")
@limiter.limit("100/minute")
async def update_visit(
    request: Request,
    visit_id: str,
    payload: VisitUpdate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update.")
    resp = sb.table("visits").update(updates).eq("id", visit_id).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found.")
    return resp.data[0]


@router.post("/{visit_id}/render")
@limiter.limit("20/minute")
async def render_visit_poster_endpoint(
    request: Request,
    visit_id: str,
    payload: RenderRequest,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    resp = sb.table("visits").select("*, guests(*)").eq("id", visit_id).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found.")
    visit = resp.data[0]
    guest = visit.get("guests") or {}
    return await _render_and_save_visit(
        visit, guest, req=payload, send_telegram=payload.send_telegram
    )


@router.delete("/{visit_id}/poster")
@limiter.limit("60/minute")
async def delete_visit_poster(
    request: Request,
    visit_id: str,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    """Delete generated poster from Cloudinary and revert visit status back to Draft."""
    sb = get_supabase()
    resp = sb.table("visits").select("id, festival_year").eq("id", visit_id).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Visit not found.")
    year = int(resp.data[0].get("festival_year", 2026))
    public_id = f"dcr-studio/posters/{year}/announcements/visit_{visit_id}_{year}"
    delete_poster_by_public_id(public_id)
    updated = sb.table("visits").update({"generated_poster_url": ""}).eq("id", visit_id).execute()
    return {"deleted": True, "visit": updated.data[0] if updated.data else None}


@router.delete("/{visit_id}")
@limiter.limit("100/minute")
async def delete_visit(
    request: Request,
    visit_id: str,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, bool]:
    sb = get_supabase()
    sb.table("visits").delete().eq("id", visit_id).execute()
    return {"deleted": True}
