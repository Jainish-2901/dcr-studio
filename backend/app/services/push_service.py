"""Web Push Notifications service via pywebpush + VAPID keys."""

from __future__ import annotations

import json
import logging
from pywebpush import WebPushException, webpush

from app.config import get_settings
from app.services.supabase_client import get_supabase

logger = logging.getLogger(__name__)


def send_push_to_all(title: str, body: str, url: str = "/birthdays") -> dict[str, int]:
    """Broadcast a Web Push notification to all registered admin subscriptions."""
    settings = get_settings()
    sb = get_supabase()
    resp = sb.table("push_subscriptions").select("*").execute()
    subs = resp.data or []

    sent = 0
    removed = 0
    payload = json.dumps({"title": title, "body": body, "url": url})

    for sub in subs:
        sub_info = {
            "endpoint": sub["endpoint"],
            "keys": {"p256dh": sub["p256dh"], "auth": sub["auth"]},
        }
        try:
            webpush(
                subscription_info=sub_info,
                data=payload,
                vapid_private_key=settings.vapid_private_key,
                vapid_claims={"sub": settings.vapid_subject},
            )
            sent += 1
        except WebPushException as exc:
            status_code = getattr(exc.response, "status_code", None)
            if status_code in (404, 410):
                try:
                    sb.table("push_subscriptions").delete().eq("id", sub["id"]).execute()
                    removed += 1
                except Exception:
                    pass
            else:
                logger.warning("WebPush failed for sub %s: %s", sub.get("id"), exc)
        except Exception as exc:
            logger.warning("Unexpected WebPush error: %s", exc)

    return {"sent": sent, "removed": removed, "total": len(subs)}
