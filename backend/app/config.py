"""Centralized configuration and strict startup environment validation."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

# Load backend/.env when running locally
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

REQUIRED_ENV_VARS = [
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "GEMINI_API_KEY",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "TELEGRAM_BOT_TOKEN",
    "TELEGRAM_ADMIN_CHAT_ID",
    "CRON_SECRET",
    "VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
    "FRONTEND_URL",
]


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_service_role_key: str
    supabase_jwt_secret: str
    gemini_api_key: str
    cloudinary_cloud_name: str
    cloudinary_api_key: str
    cloudinary_api_secret: str
    telegram_bot_token: str
    telegram_admin_chat_id: str
    cron_secret: str
    vapid_public_key: str
    vapid_private_key: str
    frontend_url: str
    vapid_subject: str
    environment: str
    gmail_user: str
    gmail_app_password: str


def _validate_and_load() -> Settings:
    missing = [key for key in REQUIRED_ENV_VARS if not os.getenv(key, "").strip()]
    if missing:
        formatted = ", ".join(missing)
        raise RuntimeError(
            f"[DCR Studio Startup Error] Missing required environment variable(s): {formatted}. "
            "Check backend/.env (local) or Render environment variables (production)."
        )

    frontend_url = os.environ["FRONTEND_URL"].strip().rstrip("/")
    return Settings(
        supabase_url=os.environ["SUPABASE_URL"].strip().rstrip("/"),
        supabase_service_role_key=os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip(),
        supabase_jwt_secret=os.getenv("SUPABASE_JWT_SECRET", "").strip(),
        gemini_api_key=os.environ["GEMINI_API_KEY"].strip(),
        cloudinary_cloud_name=os.environ["CLOUDINARY_CLOUD_NAME"].strip(),
        cloudinary_api_key=os.environ["CLOUDINARY_API_KEY"].strip(),
        cloudinary_api_secret=os.environ["CLOUDINARY_API_SECRET"].strip(),
        telegram_bot_token=os.environ["TELEGRAM_BOT_TOKEN"].strip(),
        telegram_admin_chat_id=os.environ["TELEGRAM_ADMIN_CHAT_ID"].strip(),
        cron_secret=os.environ["CRON_SECRET"].strip(),
        vapid_public_key=os.environ["VAPID_PUBLIC_KEY"].strip(),
        vapid_private_key=os.environ["VAPID_PRIVATE_KEY"].strip(),
        frontend_url=frontend_url,
        vapid_subject=os.getenv("VAPID_SUBJECT", f"mailto:admin@dabgarwadcharaja.in").strip(),
        environment=os.getenv("ENVIRONMENT", "development").strip().lower(),
        gmail_user=os.getenv("GMAIL_USER", "").strip().strip('"').strip("'"),
        gmail_app_password=os.getenv("GMAIL_APP_PASSWORD", "").strip().strip('"').strip("'").replace(" ", ""),
    )


_settings: Settings | None = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = _validate_and_load()
    return _settings
