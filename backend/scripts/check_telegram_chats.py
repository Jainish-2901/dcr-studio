"""List chat IDs visible to TELEGRAM_BOT_TOKEN via getUpdates (never prints token)."""
import os
from pathlib import Path
import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
tok = os.environ["TELEGRAM_BOT_TOKEN"].strip().strip('"').strip("'")
r = httpx.get(f"https://api.telegram.org/bot{tok}/getUpdates", timeout=20).json()
print("getUpdates ok:", r.get("ok"), "desc:", r.get("description"))
seen = {}
for u in r.get("result", []):
    chat = (
        (u.get("message") or {}).get("chat")
        or (u.get("my_chat_member") or {}).get("chat")
        or (u.get("channel_post") or {}).get("chat")
    )
    if chat and chat.get("id") not in seen:
        seen[chat["id"]] = (chat.get("type"), chat.get("title") or chat.get("username") or chat.get("first_name"))
print("Visible chats:", list(seen.items()))
