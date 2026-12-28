"""Update default Event & Birthday templates in Supabase to the EXACT reference poster layout immediately."""
from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
sys.path.insert(0, str(ROOT / "scripts"))
from seed_assets_and_templates import BIRTHDAY_LAYOUT, EVENT_LAYOUT  # noqa: E402


def main() -> None:
    sb = create_client(
        os.environ["SUPABASE_URL"].strip(),
        os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip(),
    )

    theme_json = {
        "mode": "radial",
        "preset": "dark_maroon",
        "primary_color": "#2A060B",
        "glow_color": "#7F1422",
        "accent_color": "#F5C451",
    }
    event_assets = {
        "logo_url": "/assets/dcr-logo.png",
        "murti_url": "/assets/murti-2026.png",
        "title": "ડબગરવાડ ચા રાજા",
        "subtitle": "શ્રી ડબગર યુવક મિત્ર મંડળ સાર્વજનિક ગણેશમહોત્સવ",
        "city": "અમદાવાદ",
        "festival_year": "૨૦૨૬",
        "year_count": "૧૯ મું",
        "show_year_row": True,
    }
    birthday_assets = {
        **event_assets,
        "show_year_row": False,
    }
    event_footer = {
        "show_bhakt_line": True,
        "bhakt_line_text": "ભક્તો માટે ડબગરવાડના રાજાના દર્શન\nમંડળના સત્તાવાર સોશિયલ મીડિયા પર ઉપલબ્ધ છે.",
        "show_live_badge": True,
        "show_youtube": True,
        "show_instagram": True,
        "show_facebook": True,
        "social_handle": "@dabgarwadchaaraajaahmedabad",
        "show_website": True,
        "website_url": "www.dabgarwadchaaraajaahmedabad.com",
    }
    birthday_footer = {
        "show_bhakt_line": False,
        "bhakt_line_text": "",
        "show_live_badge": False,
        "show_youtube": False,
        "show_instagram": False,
        "show_facebook": False,
        "social_handle": "@dabgarwadchaaraajaahmedabad",
        "show_website": False,
        "website_url": "www.dabgarwadchaaraajaahmedabad.com",
    }

    ev = sb.table("templates").select("id").eq("type", "event").execute().data or []
    for row in ev:
        sb.table("templates").update(
            {
                "theme_json": theme_json,
                "assets_json": event_assets,
                "footer_toggles_json": event_footer,
                "layout_json": EVENT_LAYOUT,
            }
        ).eq("id", row["id"]).execute()
    print(f"Updated {len(ev)} event template(s) in Supabase.")

    bd = sb.table("templates").select("id").eq("type", "birthday").execute().data or []
    for row in bd:
        sb.table("templates").update(
            {
                "theme_json": theme_json,
                "assets_json": birthday_assets,
                "footer_toggles_json": birthday_footer,
                "layout_json": BIRTHDAY_LAYOUT,
            }
        ).eq("id", row["id"]).execute()
    print(f"Updated {len(bd)} birthday template(s) in Supabase.")


if __name__ == "__main__":
    main()
