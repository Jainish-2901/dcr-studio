"""One-way outbound Telegram Bot API notifier (never reads chats or stores phone numbers)."""

from __future__ import annotations

import json
import logging
import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


async def send_poster_notification(
    png_bytes: bytes,
    caption: str,
    edit_url: str,
    filename: str = "dcr-poster.png",
) -> bool:
    """Send ready HD 1080x1920 PNG + 'Edit in DCR Studio' button to admin chat / private alerts group."""
    settings = get_settings()
    api_url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendPhoto"

    reply_markup = json.dumps(
        {
            "inline_keyboard": [
                [{"text": "✏️ Edit in DCR Studio", "url": edit_url}],
            ]
        }
    )

    data = {
        "chat_id": settings.telegram_admin_chat_id,
        "caption": caption[:1020],
        "reply_markup": reply_markup,
    }
    files = {
        "photo": (filename, png_bytes, "image/png"),
    }

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(api_url, data=data, files=files)
            if resp.status_code != 200:
                logger.warning("Telegram sendPhoto failed (%s): %s", resp.status_code, resp.text)
                return False
            return True
    except Exception as exc:
        logger.warning("Telegram notification error: %s", exc)
        return False
