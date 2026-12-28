"""One-time interactive script to seed the main admin account in Supabase Auth + profiles."""

from __future__ import annotations

import getpass
import sys
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

import os  # noqa: E402


def main() -> None:
    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not key:
        print("ERROR: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in backend/.env")
        sys.exit(1)

    email = input("Admin Email: ").strip()
    if not email or "@" not in email:
        print("ERROR: Please enter a valid email address.")
        sys.exit(1)

    password = getpass.getpass("Admin Password (min 6 chars, hidden): ")
    if len(password) < 6:
        print("ERROR: Password must be at least 6 characters.")
        sys.exit(1)

    full_name = input("Full Name [DCR Admin]: ").strip() or "DCR Admin"
    username = input("Username for login [admin]: ").strip().lower() or "admin"
    role_title = input("Role Title [Super Admin]: ").strip() or "Super Admin"

    sb = create_client(url, key)
    res = sb.auth.admin.create_user(
        {
            "email": email,
            "password": password,
            "email_confirm": True,
            "user_metadata": {"full_name": full_name, "username": username},
        }
    )

    user = getattr(res, "user", None)
    if not user or not getattr(user, "id", None):
        print("ERROR: Failed to create user in Supabase Auth.")
        sys.exit(1)

    profile_row = {
        "id": str(user.id),
        "full_name": full_name,
        "role_title": role_title,
    }
    try:
        sb.table("profiles").upsert({**profile_row, "username": username}).execute()
    except Exception:
        print("WARNING: Run supabase/migrations/002_add_username.sql to enable username login.")
        sb.table("profiles").upsert(profile_row).execute()

    print(f"\nSUCCESS! Admin account created and confirmed.")
    print(f"  User ID  : {user.id}")
    print(f"  Email    : {email}")
    print(f"  Username : {username}")
    print(f"  Name     : {full_name}")
    print("\nYou can now sign in at http://localhost:5173/login using Username OR Email.")


if __name__ == "__main__":
    main()
