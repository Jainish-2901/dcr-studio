"""Automated daily birthday cron endpoint + Web Push subscription endpoints."""

from __future__ import annotations

import logging
from typing import Any
from fastapi import APIRouter, Depends, Request

from app.routers.birthdays import render_and_save_birthday_poster
from app.schemas import PushSubscriptionCreate, PushSubscriptionDelete
from app.security import limiter, verify_cron_secret, verify_supabase_jwt
from app.services.gemini_service import generate_gujarati_birthday_wish
from app.services.push_service import send_push_to_all
from app.services.supabase_client import get_supabase
from app.utils.gujarati import days_until_next_birthday, today_ist

logger = logging.getLogger(__name__)
router = APIRouter(tags=["reminders"])


@router.post("/api/reminders/daily-birthdays")
@limiter.limit("5/minute")
async def trigger_daily_birthdays(
    request: Request,
    _: None = Depends(verify_cron_secret),
) -> dict[str, Any]:
    """Protected strictly by constant-time X-Cron-Secret header comparison."""
    sb = get_supabase()
    today = today_ist()
    year = today.year

    guests = sb.table("guests").select("*").execute().data or []
    existing_posters = (
        sb.table("birthday_posters").select("*").eq("year", year).execute().data or []
    )
    poster_map = {p["guest_id"]: p for p in existing_posters}

    today_names: list[str] = []
    tomorrow_generated: list[dict[str, Any]] = []

    for guest in guests:
        days = days_until_next_birthday(guest.get("dob"), ref=today)
        if days == 0:
            today_names.append(guest["name_gujarati"])
        elif days == 1:
            if guest["id"] in poster_map and poster_map[guest["id"]].get("poster_url"):
                continue
            try:
                wish_result = generate_gujarati_birthday_wish(
                    name_english=guest["name_english"],
                    name_gujarati=guest["name_gujarati"],
                    role_gujarati=guest.get("role_gujarati", "સુપ્રસિદ્ધ કલાકાર"),
                )
                render_result = await render_and_save_birthday_poster(
                    guest=guest,
                    year=year,
                    wish_text=wish_result["wish_text"],
                    req=None,
                    send_telegram=True,
                )
                tomorrow_generated.append(
                    {
                        "guest_id": guest["id"],
                        "name_gujarati": guest["name_gujarati"],
                        "poster_url": render_result["poster_url"],
                        "telegram_sent": render_result["telegram_sent"],
                    }
                )
            except Exception as exc:
                logger.exception("Auto birthday generation failed for %s: %s", guest.get("id"), exc)

    push_summary = {"sent": 0, "removed": 0, "total": 0}
    if today_names or tomorrow_generated:
        parts = []
        if today_names:
            parts.append(f"Today: {', '.join(today_names)}")
        if tomorrow_generated:
            gen_names = [item["name_gujarati"] for item in tomorrow_generated]
            parts.append(f"Tomorrow ready: {', '.join(gen_names)}")
        push_summary = send_push_to_all(
            title="🎂 DCR Studio Birthday Alert",
            body=" | ".join(parts),
            url="/birthdays",
        )

    return {
        "date_ist": today.isoformat(),
        "today_birthdays": today_names,
        "tomorrow_generated": tomorrow_generated,
        "push": push_summary,
    }


@router.post("/api/push/subscribe")
@limiter.limit("30/minute")
async def subscribe_push(
    request: Request,
    payload: PushSubscriptionCreate,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, Any]:
    sb = get_supabase()
    row = {
        "user_id": user["sub"],
        "endpoint": payload.endpoint,
        "p256dh": payload.p256dh,
        "auth": payload.auth,
    }
    resp = sb.table("push_subscriptions").upsert(row, on_conflict="endpoint").execute()
    return {"subscribed": True, "subscription": resp.data[0] if resp.data else row}


@router.delete("/api/push/unsubscribe")
@limiter.limit("30/minute")
async def unsubscribe_push(
    request: Request,
    payload: PushSubscriptionDelete,
    user: dict[str, Any] = Depends(verify_supabase_jwt),
) -> dict[str, bool]:
    sb = get_supabase()
    sb.table("push_subscriptions").delete().eq("endpoint", payload.endpoint).eq("user_id", user["sub"]).execute()
    return {"unsubscribed": True}
