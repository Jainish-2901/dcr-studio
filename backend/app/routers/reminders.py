"""Automated daily morning (9 AM IST) & evening (9 PM IST) alerts + Web Push endpoints."""

from __future__ import annotations

from datetime import timedelta
import logging
from typing import Any, Literal
from fastapi import APIRouter, Depends, Query, Request

from app.config import get_settings
from app.routers.birthdays import render_and_save_birthday_poster
from app.schemas import PushSubscriptionCreate, PushSubscriptionDelete
from app.security import limiter, verify_cron_secret, verify_supabase_jwt
from app.services.gemini_service import generate_gujarati_birthday_wish
from app.services.push_service import send_push_to_all
from app.services.supabase_client import get_supabase
from app.services.telegram_service import (
    escape_tg_html,
    send_poster_url_notification,
    send_text_notification,
)
from app.utils.gujarati import (
    days_until_next_birthday,
    format_date_gujarati,
    format_time_gujarati,
    today_ist,
)

logger = logging.getLogger(__name__)
router = APIRouter(tags=["reminders"])


async def _send_visit_lineup(
    sb: Any,
    target_date_iso: str,
    heading: str,
    frontend_url: str,
) -> list[dict[str, Any]]:
    """Fetch visits for target_date_iso and send a clean Telegram lineup if any exist."""
    visits = (
        sb.table("visits")
        .select("*, guests(id, name_gujarati, role_gujarati, photo_url)")
        .eq("visit_date", target_date_iso)
        .order("visit_time")
        .execute()
        .data
        or []
    )
    if not visits:
        return []

    date_gu = format_date_gujarati(target_date_iso)
    lines = [
        f"{heading}",
        f"📅 <b>તારીખ:</b> {escape_tg_html(date_gu)}",
        "━━━━━━━━━━━━━━",
    ]
    draft_count = 0
    for idx, v in enumerate(visits, start=1):
        g = v.get("guests") or {}
        name_gu = escape_tg_html(g.get("name_gujarati") or "Guest")
        slot_gu = escape_tg_html(v.get("aarti_slot") or "સંધ્યા આરતી")
        time_gu = escape_tg_html(format_time_gujarati(v.get("visit_time") or "21:30"))
        has_poster = bool(v.get("generated_poster_url"))
        if not has_poster:
            draft_count += 1
        status_icon = "✅ Ready" if has_poster else "⚠️ Draft"
        missing_pic = " (📷 Photo missing!)" if not g.get("photo_url") else ""
        lines.append(f"{idx}. <b>{name_gu}</b> — {slot_gu} ({time_gu}) • {status_icon}{missing_pic}")

    lines.append("━━━━━━━━━━━━━━")
    if draft_count > 0:
        lines.append(f"⚠️ <i>{draft_count} પોસ્ટર હજુ Draft છે — નીચે બટનથી તૈયાર કરો.</i>")
    else:
        lines.append("✨ <i>બધા પોસ્ટર તૈયાર છે!</i>")

    await send_text_notification(
        text="\n".join(lines),
        button_text="📅 Open Visit Stories",
        button_url=f"{frontend_url}/visits",
    )
    return visits


@router.post("/api/reminders/daily-birthdays")
@limiter.limit("5/minute")
async def trigger_daily_birthdays(
    request: Request,
    mode: Literal["morning", "evening", "all"] = Query(default="morning"),
    _: None = Depends(verify_cron_secret),
) -> dict[str, Any]:
    """Protected strictly by constant-time X-Cron-Secret header comparison.

    - morning (9:00 AM IST): Today's Birthday Post-Now + Tomorrow's Birthday Auto-Gen +
      Today's Visit Lineup + 7-day Missing Photo Alert + Sunday Weekly Digest.
    - evening (9:00 PM IST): Tomorrow's Visit Lineup + Web Push reminder.
    """
    sb = get_supabase()
    settings = get_settings()
    frontend_url = settings.frontend_url.rstrip("/")
    today = today_ist()
    tomorrow = today + timedelta(days=1)
    year = today.year

    guests = sb.table("guests").select("*").execute().data or []
    existing_posters = (
        sb.table("birthday_posters").select("*").eq("year", year).execute().data or []
    )
    poster_map = {p["guest_id"]: p for p in existing_posters}

    today_names: list[str] = []
    today_sent: list[str] = []
    tomorrow_generated: list[dict[str, Any]] = []
    missing_photo_upcoming: list[str] = []
    today_visits: list[dict[str, Any]] = []
    tomorrow_visits: list[dict[str, Any]] = []
    weekly_digest_sent = False

    if mode in ("morning", "all"):
        for guest in guests:
            days = days_until_next_birthday(guest.get("dob"), ref=today)
            if days is not None and 0 <= days <= 7 and not guest.get("photo_url"):
                missing_photo_upcoming.append(f"{guest['name_gujarati']} ({days}d)")

            if days == 0:
                today_names.append(guest["name_gujarati"])
                existing = poster_map.get(guest["id"])
                poster_url = existing.get("poster_url") if existing else None
                wish_text = existing.get("ai_wish_text") if existing else ""
                try:
                    if poster_url:
                        caption = (
                            f"🎂 <b>આજે જન્મદિવસ છે — Story પર પોસ્ટ કરો!</b>\n"
                            f"━━━━━━━━━━━━━━\n"
                            f"👤 <b>નામ:</b> {escape_tg_html(guest.get('name_gujarati', ''))}\n"
                            f"💌 <i>{escape_tg_html(wish_text)}</i>\n"
                            f"━━━━━━━━━━━━━━\n"
                            f"<i>ડબગરવાડ ચા રાજા • અમદાવાદ</i>"
                        )
                        ok = await send_poster_url_notification(
                            poster_url=poster_url,
                            caption=caption,
                            edit_url=f"{frontend_url}/birthdays/{guest['id']}/edit",
                        )
                        if ok:
                            today_sent.append(guest["name_gujarati"])
                    else:
                        if not wish_text:
                            wish_text = generate_gujarati_birthday_wish(
                                name_english=guest["name_english"],
                                name_gujarati=guest["name_gujarati"],
                                role_gujarati=guest.get("role_gujarati", "સુપ્રસિદ્ધ કલાકાર"),
                            )["wish_text"]
                        res = await render_and_save_birthday_poster(
                            guest=guest,
                            year=year,
                            wish_text=wish_text,
                            req=None,
                            send_telegram=True,
                        )
                        if res.get("telegram_sent"):
                            today_sent.append(guest["name_gujarati"])
                except Exception as exc:
                    logger.exception("Today birthday alert failed for %s: %s", guest.get("id"), exc)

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

        # #3: Missing Photo Alert for upcoming birthdays (next 7 days)
        if missing_photo_upcoming:
            alert_lines = [
                "📷 <b>Missing Guest Photo Alert (Next 7 Days)</b>",
                "━━━━━━━━━━━━━━",
                "આ મહેમાનોનો જન્મદિવસ નજીક છે પણ ફોટો અપલોડ નથી:",
                *[f"• {escape_tg_html(item)}" for item in missing_photo_upcoming],
                "━━━━━━━━━━━━━━",
                "<i>Auto-poster માટે Guest Archive માં 3:4 ફોટો અપલોડ કરો.</i>",
            ]
            await send_text_notification(
                text="\n".join(alert_lines),
                button_text="👥 Open Guest Archive",
                button_url=f"{frontend_url}/guests",
            )

        # #2 (Morning 9 AM IST): Today's Atithi Vishesh Lineup
        today_visits = await _send_visit_lineup(
            sb,
            today.isoformat(),
            "🪔 <b>આજની અતિથિ વિશેષ યાદી (9:00 AM Update)</b>",
            frontend_url,
        )

        # #5: Weekly Digest on Sunday (weekday() == 6)
        if today.weekday() == 6:
            all_visits = sb.table("visits").select("id, generated_poster_url").eq("festival_year", year).execute().data or []
            ready_visits = sum(1 for v in all_visits if v.get("generated_poster_url"))
            upcoming_7 = sum(
                1 for g in guests
                if (d := days_until_next_birthday(g.get("dob"), ref=today)) is not None and 0 <= d <= 7
            )
            digest_lines = [
                "📊 <b>DCR Studio — Weekly Sunday Digest</b>",
                "━━━━━━━━━━━━━━",
                f"👥 <b>Total Guests:</b> {len(guests)}",
                f"🪔 <b>{year} Visits:</b> {len(all_visits)} (Ready: {ready_visits} • Draft: {len(all_visits) - ready_visits})",
                f"🎂 <b>Birthdays Next 7 Days:</b> {upcoming_7}",
                "━━━━━━━━━━━━━━",
                "<i>ડબગરવાડ ચા રાજા • અમદાવાદ</i>",
            ]
            weekly_digest_sent = await send_text_notification(
                text="\n".join(digest_lines),
                button_text="🏠 Open DCR Studio",
                button_url=frontend_url,
            )

    if mode in ("evening", "all"):
        # #2 (Evening 9 PM IST): Tomorrow's Atithi Vishesh Lineup
        tomorrow_visits = await _send_visit_lineup(
            sb,
            tomorrow.isoformat(),
            "🌙 <b>આવતીકાલની અતિથિ વિશેષ યાદી (9:00 PM Advance Alert)</b>",
            frontend_url,
        )

    push_summary = {"sent": 0, "removed": 0, "total": 0}
    if today_names or tomorrow_generated or today_visits or tomorrow_visits:
        parts = []
        if today_names:
            parts.append(f"Today B'day: {', '.join(today_names)}")
        if tomorrow_generated:
            gen_names = [item["name_gujarati"] for item in tomorrow_generated]
            parts.append(f"Tomorrow B'day Ready: {', '.join(gen_names)}")
        if today_visits:
            parts.append(f"Today Visits: {len(today_visits)}")
        if tomorrow_visits:
            parts.append(f"Tomorrow Visits: {len(tomorrow_visits)}")
        push_summary = send_push_to_all(
            title="🙏 DCR Studio Daily Alert",
            body=" | ".join(parts),
            url="/visits" if (today_visits or tomorrow_visits) and not (today_names or tomorrow_generated) else "/birthdays",
        )

    return {
        "mode": mode,
        "date_ist": today.isoformat(),
        "today_birthdays": today_names,
        "today_birthday_alerts_sent": today_sent,
        "tomorrow_generated": tomorrow_generated,
        "missing_photo_upcoming": missing_photo_upcoming,
        "today_visits_count": len(today_visits),
        "tomorrow_visits_count": len(tomorrow_visits),
        "weekly_digest_sent": weekly_digest_sent,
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
