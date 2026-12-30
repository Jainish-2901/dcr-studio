"""One-way outbound Telegram Bot API notifier with rich HTML formatting & media attachment."""

from __future__ import annotations

import asyncio
import html
import json
import logging
import re
import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


def escape_tg_html(text: str | None) -> str:
    return html.escape(str(text or ""))


def _strip_html(text: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", text or ""))


def _safe_caption(caption: str, max_len: int = 1000) -> str:
    """Keep Telegram HTML captions under 1024 chars without splitting tags/entities."""
    if len(caption) <= max_len:
        return caption
    # Strip tags safely when truncating so Telegram never rejects with Unclosed Tag 400
    plain = _strip_html(caption)
    return plain[: max_len - 3].rstrip() + "..."


async def send_poster_notification(
    png_bytes: bytes,
    caption: str,
    edit_url: str,
    filename: str = "dcr-poster.png",
    poster_url: str | None = None,
) -> bool:
    """Send ready HD 1080x1920 PNG + formatted HTML caption + inline buttons to Telegram alerts group.

    Includes automatic retries, safe HTML fallback, and sendDocument fallback for oversized PNGs.
    """
    settings = get_settings()
    token = settings.telegram_bot_token.strip().strip('"').strip("'")
    chat_id = settings.telegram_admin_chat_id.strip().strip('"').strip("'")
    photo_url = f"https://api.telegram.org/bot{token}/sendPhoto"
    doc_url = f"https://api.telegram.org/bot{token}/sendDocument"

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

    raw_caption = caption
    if not (edit_url and edit_url.startswith("https://")) and edit_url:
        raw_caption = f"{caption}\n\n🔗 Edit: {escape_tg_html(edit_url)}"

    html_caption = _safe_caption(raw_caption, 1000)
    plain_caption = _strip_html(raw_caption)[:1000]

    base_data: dict[str, str] = {
        "chat_id": chat_id,
        "caption": html_caption,
        "parse_mode": "HTML",
    }
    if buttons:
        base_data["reply_markup"] = json.dumps({"inline_keyboard": [buttons]})

    async with httpx.AsyncClient(timeout=45.0) as client:
        # Attempt 1 & 2: sendPhoto with raw PNG bytes (or fallback to plain caption on entity error)
        for attempt in range(2):
            try:
                use_photo_bytes = len(png_bytes) <= 9_500_000  # Telegram sendPhoto limit is 10 MB
                endpoint = photo_url if use_photo_bytes else doc_url
                field_name = "photo" if use_photo_bytes else "document"
                files = {field_name: (filename, png_bytes, "image/png")}

                resp = await client.post(endpoint, data=base_data, files=files)
                if resp.status_code == 200:
                    return True

                err_text = resp.text or ""
                logger.warning(
                    "Telegram %s attempt %s failed (%s): %s",
                    field_name,
                    attempt + 1,
                    resp.status_code,
                    err_text,
                )

                # If HTML entity parsing failed, retry immediately with plain text caption
                if "parse entities" in err_text.lower() or "unclosed" in err_text.lower():
                    plain_data = {k: v for k, v in base_data.items() if k != "parse_mode"}
                    plain_data["caption"] = plain_caption
                    resp2 = await client.post(endpoint, data=plain_data, files=files)
                    if resp2.status_code == 200:
                        return True

                # If sendPhoto rejected image dimensions/size, fall back to uncompressed sendDocument
                if use_photo_bytes and (
                    "photo_" in err_text.lower()
                    or "image_process_failed" in err_text.lower()
                    or "file is too big" in err_text.lower()
                ):
                    doc_resp = await client.post(
                        doc_url,
                        data=base_data,
                        files={"document": (filename, png_bytes, "image/png")},
                    )
                    if doc_resp.status_code == 200:
                        return True

                # Non-retryable 4xx (bad token/chat id) -> stop retrying
                if 400 <= resp.status_code < 500:
                    break
            except Exception as exc:
                logger.warning("Telegram notification attempt %s error: %s", attempt + 1, exc)
                if attempt == 0:
                    await asyncio.sleep(1.2)

    return False


async def send_text_notification(
    text: str,
    button_text: str | None = None,
    button_url: str | None = None,
) -> bool:
    """Send a rich HTML text alert (lineup, missing-photo nudge, weekly digest) to Telegram."""
    settings = get_settings()
    token = settings.telegram_bot_token.strip().strip('"').strip("'")
    chat_id = settings.telegram_admin_chat_id.strip().strip('"').strip("'")
    api_url = f"https://api.telegram.org/bot{token}/sendMessage"

    html_text = _safe_caption(text, 3900)
    plain_text = _strip_html(text)[:3900]

    payload: dict[str, Any] = {
        "chat_id": chat_id,
        "text": html_text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }
    if button_text and button_url and button_url.startswith("https://"):
        payload["reply_markup"] = {"inline_keyboard": [[{"text": button_text, "url": button_url}]]}

    async with httpx.AsyncClient(timeout=20.0) as client:
        for attempt in range(2):
            try:
                resp = await client.post(api_url, json=payload)
                if resp.status_code == 200:
                    return True
                err_text = resp.text or ""
                if "parse entities" in err_text.lower() or "unclosed" in err_text.lower():
                    plain_payload = {k: v for k, v in payload.items() if k != "parse_mode"}
                    plain_payload["text"] = plain_text
                    resp2 = await client.post(api_url, json=plain_payload)
                    if resp2.status_code == 200:
                        return True
                if 400 <= resp.status_code < 500:
                    break
            except Exception as exc:
                logger.warning("Telegram sendMessage attempt %s error: %s", attempt + 1, exc)
                if attempt == 0:
                    await asyncio.sleep(1.0)
    return False


async def send_poster_url_notification(
    poster_url: str,
    caption: str,
    edit_url: str,
) -> bool:
    """Send an already-uploaded Cloudinary poster URL directly via Telegram sendPhoto (zero extra bytes!)."""
    if not poster_url or not poster_url.startswith("https://"):
        return False

    settings = get_settings()
    token = settings.telegram_bot_token.strip().strip('"').strip("'")
    chat_id = settings.telegram_admin_chat_id.strip().strip('"').strip("'")
    api_url = f"https://api.telegram.org/bot{token}/sendPhoto"

    buttons: list[dict[str, str]] = []
    if edit_url and edit_url.startswith("https://"):
        buttons.append({"text": "✏️ Edit in DCR Studio", "url": edit_url})
    dl_url = (
        poster_url.replace("/upload/", "/upload/fl_attachment/")
        if "res.cloudinary.com" in poster_url and "/upload/" in poster_url and "fl_attachment" not in poster_url
        else poster_url
    )
    buttons.append({"text": "📥 Download HD", "url": dl_url})

    payload: dict[str, Any] = {
        "chat_id": chat_id,
        "photo": poster_url,
        "caption": _safe_caption(caption, 1000),
        "parse_mode": "HTML",
        "reply_markup": {"inline_keyboard": [buttons]},
    }

    async with httpx.AsyncClient(timeout=25.0) as client:
        try:
            resp = await client.post(api_url, json=payload)
            if resp.status_code == 200:
                return True
            err_text = resp.text or ""
            if "parse entities" in err_text.lower() or "unclosed" in err_text.lower():
                plain_payload = {k: v for k, v in payload.items() if k != "parse_mode"}
                plain_payload["caption"] = _strip_html(caption)[:1000]
                resp2 = await client.post(api_url, json=plain_payload)
                return resp2.status_code == 200
        except Exception as exc:
            logger.warning("Telegram sendPhoto by URL error: %s", exc)
    return False
