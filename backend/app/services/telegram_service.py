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
    token = settings.telegram_bot_token.strip().strip('"').strip("'")
    chat_id = settings.telegram_admin_chat_id.strip().strip('"').strip("'")
    api_url = f"https://api.telegram.org/bot{token}/sendPhoto"

    data: dict[str, str] = {
        "chat_id": chat_id,
        "caption": caption[:1020],
    }

    # Telegram rejects inline keyboard button URLs that are not valid https:// URLs (e.g. localhost)
    if edit_url and edit_url.startswith("https://"):
        data["reply_markup"] = json.dumps(
            {
                "inline_keyboard": [
                    [{"text": "✏️ Edit in DCR Studio", "url": edit_url}],
                ]
            }
        )
    elif edit_url:
        data["caption"] = f"{caption}\n\n🔗 Edit: {edit_url}"[:1020]

    files = {
        "photo": (filename, png_bytes, "image/png"),
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(api_url, data=data, files=files)
            if resp.status_code != 200:
                logger.warning("Telegram sendPhoto failed (%s): %s", resp.status_code, resp.text)
                return False
            return True
    except Exception as exc:
        logger.warning("Telegram notification error: %s", exc)
        return False
