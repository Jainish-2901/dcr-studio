"""One-shot diagnostic script to test sending the latest visit poster to Telegram (never prints secrets)."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv
from supabase import create_client

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

sys.path.insert(0, str(ROOT))


def main() -> None:
    sb = create_client(
        os.environ["SUPABASE_URL"].strip(),
        os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip(),
    )
    res = (
        sb.table("visits")
        .select("id,festival_year,visit_date,visit_time,aarti_slot,generated_poster_url,guests(name_gujarati)")
        .neq("generated_poster_url", "")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not res.data:
        print("NO_VISIT_POSTER_FOUND in Supabase; falling back to local official logo test...")
        img_bytes = (ROOT.parent / "frontend" / "public" / "assets" / "dcr-logo.png").read_bytes()
        caption = "🙏 DCR Studio Telegram Test — Official Logo (ready for visit posters!)"
    else:
        row = res.data[0]
        poster_url = row["generated_poster_url"]
        guest_name = (row.get("guests") or {}).get("name_gujarati", "Guest")
        print(f"Found visit poster for: {guest_name}")
        img_resp = httpx.get(poster_url, timeout=30.0)
        print(f"Downloaded poster status={img_resp.status_code}, bytes={len(img_resp.content)}")
        img_bytes = img_resp.content
        caption = f"🙏 Test Visit Poster — {guest_name}\n📅 {row.get('visit_date', '')} • {row.get('aarti_slot', '')}"

    tok = os.environ["TELEGRAM_BOT_TOKEN"].strip().strip('"').strip("'")
    cid = os.environ["TELEGRAM_ADMIN_CHAT_ID"].strip().strip('"').strip("'")
    print(f"Chat ID type: {'group/channel' if cid.startswith('-') else 'direct/user'}")

    tg = httpx.post(
        f"https://api.telegram.org/bot{tok}/sendPhoto",
        data={
            "chat_id": cid,
            "caption": caption,
        },
        files={"photo": ("dcr_test.png", img_bytes, "image/png")},
        timeout=30.0,
    )
    body = tg.json()
    print(f"Telegram HTTP: {tg.status_code} | ok={body.get('ok')} | description={body.get('description')}")


if __name__ == "__main__":
    main()
