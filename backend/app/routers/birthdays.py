"""Birthday tracker, Gemini AI grounded wish generation, and poster rendering."""

from __future__ import annotations

import base64
import copy
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.config import get_settings
from app.schemas import BirthdayPosterSaveRequest, GenerateWishRequest, RenderRequest
from app.security import limiter, verify_supabase_jwt
from app.services.cloudinary_service import delete_poster_by_public_id, upload_birthday_poster
from app.services.gemini_service import generate_gujarati_birthday_wish
from app.services.renderer import render_poster_png
from app.services.supabase_client import get_supabase
from app.services.telegram_service import escape_tg_html, send_poster_notification
from app.utils.gujarati import days_until_next_birthday, today_ist

router = APIRouter(prefix="/api/birthdays", tags=["birthdays"])


def get_birthday_template(template_id: str | None = None) -> dict[str, Any]:
    sb = get_supabase()
    if template_id:
        r = sb.table("templates").select("*").eq("id", template_id).limit(1).execute()
        if r.data:
            return r.data[0]
    r = sb.table("templates").select("*").eq("type", "birthday").eq("is_default", True).limit(1).execute()
    if r.data:
        return r.data[0]
    r = sb.table("templates").select("*").eq("type", "birthday").limit(1).execute()
    if r.data:
        return r.data[0]
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="No Birthday template found. Create one in Theme Builder first.",
    )


def merge_birthday_layers(
    base_layers: list[dict[str, Any]],
    guest: dict[str, Any],
    wish_text: str,
    custom_layers: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    if custom_layers and len(custom_layers) > 0:
        layers = copy.deepcopy(custom_layers)
        if wish_text:
            for layer in layers:
                if layer.get("role") == "wish_text":
                    layer["text"] = wish_text
        return layers

    layers = copy.deepcopy(base_layers)
    for layer in layers:
        role = layer.get("role")
        if role == "guest_photo":
            layer["src"] = guest.get("photo_url", "")
        elif role == "guest_name":
            layer["text"] = guest.get("name_gujarati", "")
        elif role == "guest_role":
            layer["text"] = guest.get("role_gujarati", "સુપ્રસિદ્ધ કલાકાર")
        elif role == "wish_text" and wish_text:
            layer["text"] = wish_text
    return layers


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
    if not data or len(data) > 15 * 1024 * 1024:
        return None
    return data


async def render_and_save_birthday_poster(
    guest: dict[str, Any],
    year: int,
    wish_text: str,
    req: RenderRequest | None = None,
    send_telegram: bool = False,
) -> dict[str, Any]:
    template = get_birthday_template(req.template_id if req else None)
    theme = (req.theme_json if req and req.theme_json else template.get("theme_json")) or {}
    assets = (req.assets_json if req and req.assets_json else template.get("assets_json")) or {}
    footer = (req.footer_toggles_json if req and req.footer_toggles_json else template.get("footer_toggles_json")) or {}
    base_layers = (req.layout_json if req and req.layout_json else template.get("layout_json")) or []
    custom_layers = req.custom_layers_json if req else None

    layers = merge_birthday_layers(base_layers, guest, wish_text, custom_layers)
    exact_png = _decode_poster_data_url(req.poster_data_url if req else None)
    png_bytes = exact_png if exact_png is not None else await render_poster_png(theme, assets, footer, layers)
    poster_url = upload_birthday_poster(png_bytes, guest["id"], year)

    sb = get_supabase()
    upsert_data = {
        "guest_id": guest["id"],
        "year": year,
        "ai_wish_text": wish_text,
        "custom_layers_json": custom_layers if custom_layers is not None else layers,
        "poster_url": poster_url,
    }
    saved = sb.table("birthday_posters").upsert(upsert_data, on_conflict="guest_id,year").execute()

    telegram_sent = False
    if send_telegram:
        settings = get_settings()
        edit_url = f"{settings.frontend_url}/birthdays/{guest['id']}/edit"
        caption = (
            f"🎂 <b>જન્મદિવસ શુભેચ્છા પોસ્ટર તૈયાર છે!</b>\n"
            f"━━━━━━━━━━━━━━\n"
            f"👤 <b>નામ:</b> {escape_tg_html(guest.get('name_gujarati', ''))}\n"
            f"🎭 <b>પરિચય:</b> {escape_tg_html(guest.get('role_gujarati', 'સુપ્રસિદ્ધ કલાકાર'))}\n\n"
            f"💌 <i>{escape_tg_html(wish_text)}</i>\n"
            f"━━━━━━━━━━━━━━\n"
            f"<i>ડબગરવાડ ચા રાજા • અમદાવાદ</i>"
        )
        telegram_sent = await send_poster_notification(
            png_bytes=png_bytes,
            caption=caption,
            edit_url=edit_url,
            filename=f"bday_{guest['id']}_{year}.png",
            poster_url=poster_url,
        )

    return {
        "poster_url": poster_url,
        "telegram_sent": telegram_sent,
        "record": saved.data[0] if saved.data else upsert_data,
        "png_bytes_len": len(png_bytes),
    }


@router.get("")
@limiter.limit("100/minute")
async def list_birthdays(
    request: Request,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    today = today_ist()
    current_year = today.year

    guests = sb.table("guests").select("*").order("name_gujarati").execute().data or []
    posters = (
        sb.table("birthday_posters")
        .select("*")
        .eq("year", current_year)
        .execute()
        .data
        or []
    )
    poster_map = {p["guest_id"]: p for p in posters}

    today_list: list[dict[str, Any]] = []
    tomorrow_list: list[dict[str, Any]] = []
    upcoming_list: list[dict[str, Any]] = []
    past_list: list[dict[str, Any]] = []
    all_list: list[dict[str, Any]] = []

    for g in guests:
        days = days_until_next_birthday(g.get("dob"), ref=today)
        dob_str = g.get("dob")
        passed_this_year = False
        if dob_str and days is not None:
            try:
                from datetime import date as _date
                dob_d = _date.fromisoformat(dob_str[:10])
                this_year_bday = _date(current_year, dob_d.month, min(dob_d.day, 28 if dob_d.month == 2 else dob_d.day))
                passed_this_year = this_year_bday < today
            except ValueError:
                pass

        item = {
            **g,
            "days_until_birthday": days,
            "passed_this_year": passed_this_year,
            "current_year_poster": poster_map.get(g["id"]),
        }
        all_list.append(item)
        if days == 0:
            today_list.append(item)
        elif days == 1:
            tomorrow_list.append(item)

        if days is not None and 0 <= days <= 30:
            upcoming_list.append(item)
        elif passed_this_year:
            past_list.append(item)

    upcoming_list.sort(key=lambda x: x["days_until_birthday"] if x["days_until_birthday"] is not None else 999)
    past_list.sort(key=lambda x: x["days_until_birthday"] if x["days_until_birthday"] is not None else 999, reverse=True)
    all_list.sort(key=lambda x: x["days_until_birthday"] if x["days_until_birthday"] is not None else 999)

    return {
        "today_ist": today.isoformat(),
        "year": current_year,
        "today": today_list,
        "tomorrow": tomorrow_list,
        "upcoming": upcoming_list,
        "past": past_list,
        "all": all_list,
    }


@router.post("/generate-wish")
@limiter.limit("12/minute")
async def generate_wish_endpoint(
    request: Request,
    payload: GenerateWishRequest,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, str]:
    """Rate-limited Gemini API endpoint with Google Search grounding (12 req/min per user)."""
    result = generate_gujarati_birthday_wish(
        name_english=payload.name_english,
        name_gujarati=payload.name_gujarati,
        role_gujarati=payload.role_gujarati,
    )
    return result


@router.post("/{guest_id}/save-poster")
@limiter.limit("60/minute")
async def save_birthday_poster_metadata(
    request: Request,
    guest_id: str,
    payload: BirthdayPosterSaveRequest,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    data: dict[str, Any] = {
        "guest_id": guest_id,
        "year": payload.year,
        "ai_wish_text": payload.ai_wish_text,
        "custom_layers_json": payload.custom_layers_json,
    }
    if payload.poster_url:
        data["poster_url"] = payload.poster_url
    resp = sb.table("birthday_posters").upsert(data, on_conflict="guest_id,year").execute()
    return resp.data[0]


@router.delete("/{guest_id}/poster")
@limiter.limit("60/minute")
async def delete_birthday_poster(
    request: Request,
    guest_id: str,
    year: int | None = None,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    """Delete generated birthday poster from Cloudinary and revert status back to Pending (keeping AI wish)."""
    sb = get_supabase()
    target_year = int(year or today_ist().year)
    public_id = f"dcr-studio/posters/birthdays/bday_{guest_id}"
    delete_poster_by_public_id(public_id)
    sb.table("birthday_posters").update({"poster_url": ""}).eq("guest_id", guest_id).eq("year", target_year).execute()
    return {"deleted": True, "year": target_year}


@router.post("/{guest_id}/render")
@limiter.limit("20/minute")
async def render_birthday_poster_endpoint(
    request: Request,
    guest_id: str,
    payload: RenderRequest,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    g_resp = sb.table("guests").select("*").eq("id", guest_id).limit(1).execute()
    if not g_resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guest not found.")
    guest = g_resp.data[0]
    year = today_ist().year

    wish_text = (payload.ai_wish_text or "").strip()
    if not wish_text:
        existing = (
            sb.table("birthday_posters")
            .select("ai_wish_text")
            .eq("guest_id", guest_id)
            .eq("year", year)
            .limit(1)
            .execute()
        )
        if existing.data and existing.data[0].get("ai_wish_text"):
            wish_text = existing.data[0]["ai_wish_text"]
        else:
            wish_text = generate_gujarati_birthday_wish(
                name_english=guest["name_english"],
                name_gujarati=guest["name_gujarati"],
                role_gujarati=guest.get("role_gujarati", "સુપ્રસિદ્ધ કલાકાર"),
            )["wish_text"]

    return await render_and_save_birthday_poster(
        guest=guest,
        year=year,
        wish_text=wish_text,
        req=payload,
        send_telegram=payload.send_telegram,
    )
