"""Upload official DCR logo & 2026 transparent Ganpati Murti to Cloudinary and update Supabase templates."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import cloudinary
import cloudinary.uploader
from dotenv import load_dotenv
from supabase import create_client

ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = ROOT.parent
load_dotenv(ROOT / ".env")

ASSETS_DIR = PROJECT_ROOT / "frontend" / "public" / "assets"
LOGO_PATH = ASSETS_DIR / "dcr-logo.png"
MURTI_PATH = ASSETS_DIR / "murti-2026.png"

EVENT_LAYOUT = [
    {
        "id": "guest_photo",
        "type": "image",
        "role": "guest_photo",
        "src": "",
        "x": 96,
        "y": 985,
        "width": 330,
        "height": 440,
        "cornerRadius": 0,
        "stroke": "#FFF8E1",
        "strokeWidth": 0,
        "shadowColor": "#F5C451",
        "shadowBlur": 0,
        "cutoutMode": True,
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 15,
    },
    {
        "id": "guest_name",
        "type": "text",
        "role": "guest_name",
        "text": "આર્જવ ત્રિવેદી",
        "x": 455,
        "y": 1125,
        "width": 560,
        "fontSize": 64,
        "lineHeight": 1.2,
        "fontFamily": "Anek Gujarati",
        "fontStyle": "bold",
        "fill": "#FFFFFF",
        "stroke": "#2A060B",
        "strokeWidth": 3,
        "shadowColor": "#000000",
        "shadowBlur": 5,
        "align": "center",
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 20,
    },
    {
        "id": "guest_role",
        "type": "text",
        "role": "guest_role",
        "text": "અભિનેતા",
        "x": 455,
        "y": 1245,
        "width": 560,
        "fontSize": 50,
        "lineHeight": 1.25,
        "fontFamily": "Anek Gujarati",
        "fontStyle": "bold",
        "fill": "#FFF8E1",
        "stroke": "#2A060B",
        "strokeWidth": 2.5,
        "shadowColor": "#000000",
        "shadowBlur": 4,
        "align": "center",
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 21,
    },
    {
        "id": "visit_meta",
        "type": "text",
        "role": "visit_meta",
        "text": "તા. ૨૪/૦૯/૨૦૨૬ સંધ્યા આરતીનાં\nઅતિથિ વિશેષ\nસમય : રાત્રે ૯:૩૦ કલાકે",
        "x": 60,
        "y": 1440,
        "width": 960,
        "fontSize": 40,
        "lineHeight": 1.38,
        "fontFamily": "Noto Sans Gujarati",
        "fontStyle": "bold",
        "fill": "#FFE08A",
        "stroke": "#1A0205",
        "strokeWidth": 2.5,
        "shadowColor": "#000000",
        "shadowBlur": 4,
        "align": "center",
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 22,
    },
]

BIRTHDAY_LAYOUT = [
    {
        "id": "guest_photo",
        "type": "image",
        "role": "guest_photo",
        "src": "",
        "x": 96,
        "y": 965,
        "width": 330,
        "height": 440,
        "cornerRadius": 0,
        "stroke": "#FFF8E1",
        "strokeWidth": 0,
        "shadowColor": "#F5C451",
        "shadowBlur": 0,
        "cutoutMode": True,
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 15,
    },
    {
        "id": "guest_name",
        "type": "text",
        "role": "guest_name",
        "text": "અરવિંદભાઈ\nવેગડા",
        "x": 455,
        "y": 1055,
        "width": 560,
        "fontSize": 62,
        "lineHeight": 1.18,
        "fontFamily": "Anek Gujarati",
        "fontStyle": "bold",
        "fill": "#FFFFFF",
        "stroke": "#2A060B",
        "strokeWidth": 3,
        "shadowColor": "#000000",
        "shadowBlur": 5,
        "align": "center",
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 20,
    },
    {
        "id": "guest_role",
        "type": "text",
        "role": "guest_role",
        "text": "ગાયક કલાકાર",
        "x": 455,
        "y": 1245,
        "width": 560,
        "fontSize": 44,
        "lineHeight": 1.25,
        "fontFamily": "Anek Gujarati",
        "fontStyle": "bold",
        "fill": "#FFF8E1",
        "stroke": "#2A060B",
        "strokeWidth": 2.5,
        "shadowColor": "#000000",
        "shadowBlur": 4,
        "align": "center",
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 21,
    },
    {
        "id": "badge_birthday",
        "type": "text",
        "role": "badge_birthday",
        "text": "Happy Birthday",
        "x": 90,
        "y": 1410,
        "width": 900,
        "fontSize": 84,
        "lineHeight": 1.15,
        "fontFamily": "Outfit",
        "fontStyle": "bold italic",
        "fill": "#E11D48",
        "stroke": "#FFFFFF",
        "strokeWidth": 4,
        "shadowColor": "#000000",
        "shadowBlur": 6,
        "align": "center",
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 22,
    },
    {
        "id": "wish_text",
        "type": "text",
        "role": "wish_text",
        "text": "બાપ્પા આપની દરેક મનોકામના પૂર્ણ કરે અને આપને ઉત્તમ સ્વાસ્થ્ય તથા અપાર સફળતા અર્પે!\nજન્મદિવસની ખૂબ ખૂબ શુભેચ્છાઓ! 🙏",
        "x": 65,
        "y": 1560,
        "width": 950,
        "fontSize": 32,
        "lineHeight": 1.48,
        "fontFamily": "Noto Sans Gujarati",
        "fontStyle": "bold",
        "fill": "#FFFFFF",
        "stroke": "#1A0205",
        "strokeWidth": 2,
        "shadowColor": "#000000",
        "shadowBlur": 4,
        "align": "center",
        "rotation": 0,
        "visible": True,
        "locked": False,
        "zIndex": 23,
    },
]


def main() -> None:
    if not LOGO_PATH.exists() or not MURTI_PATH.exists():
        print("ERROR: Missing logo or murti PNG in frontend/public/assets/")
        sys.exit(1)

    cloudinary.config(
        cloud_name=os.environ["CLOUDINARY_CLOUD_NAME"].strip(),
        api_key=os.environ["CLOUDINARY_API_KEY"].strip(),
        api_secret=os.environ["CLOUDINARY_API_SECRET"].strip(),
        secure=True,
    )

    print("Uploading official DCR logo to Cloudinary...")
    logo_res = cloudinary.uploader.upload(
        str(LOGO_PATH),
        public_id="dcr-studio/templates/dcr_logo_official",
        resource_type="image",
        overwrite=True,
        invalidate=True,
    )
    logo_url = logo_res["secure_url"]
    print(f"  Logo URL: {logo_url}")

    print("Uploading transparent 2026 Ganpati Murti PNG to Cloudinary...")
    murti_res = cloudinary.uploader.upload(
        str(MURTI_PATH),
        public_id="dcr-studio/templates/murti_2026",
        resource_type="image",
        overwrite=True,
        invalidate=True,
    )
    murti_url = murti_res["secure_url"]
    print(f"  Murti URL: {murti_url}")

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
    assets_json = {
        "logo_url": logo_url,
        "murti_url": murti_url,
        "title": "ડબગરવાડ ચા રાજા",
        "subtitle": "શ્રી ડબગર યુવક મિત્ર મંડળ સાર્વજનિક ગણેશમહોત્સવ",
        "city": "અમદાવાદ",
        "festival_year": "૨૦૨૬",
        "year_count": "૧૯ મું",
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

    # Update or insert default Event template
    ev_existing = sb.table("templates").select("id").eq("type", "event").eq("is_default", True).limit(1).execute()
    ev_payload = {
        "name": "Royal Maroon Event 2026",
        "type": "event",
        "festival_year": 2026,
        "theme_json": theme_json,
        "assets_json": assets_json,
        "footer_toggles_json": event_footer,
        "layout_json": EVENT_LAYOUT,
        "is_default": True,
    }
    if ev_existing.data:
        sb.table("templates").update(ev_payload).eq("id", ev_existing.data[0]["id"]).execute()
        print("Updated default Event template in Supabase.")
    else:
        sb.table("templates").insert(ev_payload).execute()
        print("Inserted default Event template in Supabase.")

    # Update or insert default Birthday template
    bd_existing = sb.table("templates").select("id").eq("type", "birthday").eq("is_default", True).limit(1).execute()
    bd_payload = {
        "name": "Royal Maroon Birthday 2026",
        "type": "birthday",
        "festival_year": 2026,
        "theme_json": theme_json,
        "assets_json": assets_json,
        "footer_toggles_json": birthday_footer,
        "layout_json": BIRTHDAY_LAYOUT,
        "is_default": True,
    }
    if bd_existing.data:
        sb.table("templates").update(bd_payload).eq("id", bd_existing.data[0]["id"]).execute()
        print("Updated default Birthday template in Supabase.")
    else:
        sb.table("templates").insert(bd_payload).execute()
        print("Inserted default Birthday template in Supabase.")

    print("\nDONE! Official logo & 2026 Ganpati Murti are now live in Cloudinary + Supabase.")


if __name__ == "__main__":
    main()
