"""One-way outbound Telegram Bot API notifier with rich HTML formatting & media attachment."""

from __future__ import annotations

import html
import json
import logging
import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


def escape_tg_html(text: str | None) -> str:
    return html.escape(str(text or ""))


async def send_poster_notification(
    png_bytes: bytes,
    caption: str,
    edit_url: str,
    filename: str = "dcr-poster.png",
    poster_url: str | None = None,
) -> bool:
    """Send ready HD 1080x1920 PNG + formatted HTML caption + inline buttons to Telegram alerts group."""
    settings = get_settings()
    token = settings.telegram_bot_token.strip().strip('"').strip("'")
    chat_id = settings.telegram_admin_chat_id.strip().strip('"').strip("'")
    api_url = f"https://api.telegram.org/bot{token}/sendPhoto"

    buttons: list[dict[str, str]] = []
    if edit_url and edit_url.startswith("https://"):
        buttons.append({"text": "✏️ Edit in DCR Studio", "url": edit_url})
    if poster_url and poster_url.startswith("https://"):
        dl_url = (
            poster_url.replace("/upload/", "/upload/fl_attachment/")
            if "res.cloudinary.com" in poster_url and "/upload/" in poster_url and "fl_attachment" not in poster_url
            else poster_url
        )
        buttons.append({"text": "📥 Download HD", "url": dl_url})

    final_caption = caption[:1020]
    if not (edit_url and edit_url.startswith("https://")) and edit_url:
        final_caption = f"{caption}\n\n🔗 Edit: {escape_tg_html(edit_url)}"[:1020]

    data: dict[str, str] = {
        "chat_id": chat_id,
        "caption": final_caption,
        "parse_mode": "HTML",
    }
    if buttons:
        data["reply_markup"] = json.dumps({"inline_keyboard": [buttons]})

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
