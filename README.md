# DCR Studio — ડબગરવાડ ચા રાજા (Ganpati Festival, Ahmedabad)

A complete, production-ready full-stack Progressive Web App (PWA) to manage **1080×1920 Instagram Story Posters**, **Dynamic Theme Presets**, **Celebrity Guest Archives**, **Event Visit Stories ("Atithi Vishesh")**, and **Automated AI Birthday Wishes** (Gemini + Google Search Grounding, Playwright Headless Chromium rendering, Cloudinary overwrite storage, Telegram Bot delivery, and Web Push Notifications).

---

## Architecture & Folder Structure

```text
dcr-studio/
├── .github/workflows/
│   └── daily-birthday-cron.yml     # 9:00 AM IST (03:30 UTC) daily birthday trigger
├── supabase/migrations/
│   ├── 001_initial_schema.sql      # 6 tables + RLS policies + 2026 seeded templates
│   └── 002_add_username.sql        # Unique case-insensitive username column on profiles
├── backend/                        # Python FastAPI + Playwright (Deploy on Render)
│   ├── scripts/
│   │   ├── seed_admin.py           # One-time interactive admin creator (Username + Email)
│   │   ├── prepare_murti.py        # Edge-floodfill black-background remover for yearly Murti
│   │   ├── seed_assets_and_templates.py  # Upload logo + murti to Cloudinary & sync templates
│   │   └── update_supabase_layouts.py    # Sync reference poster layouts in Supabase
│   ├── app/
│   │   ├── config.py               # Strict startup env validation (SUPABASE_JWT_SECRET optional)
│   │   ├── security.py             # Supabase JWT check (HS256 + Auth API fallback), hmac Cron secret, slowapi limits
│   │   ├── schemas.py              # Pydantic validation
│   │   ├── main.py                 # Strict CORS, clean error & 429 handlers
│   │   ├── utils/gujarati.py       # Gujarati numeral & date/time helpers
│   │   ├── services/
│   │   │   ├── supabase_client.py
│   │   │   ├── cloudinary_service.py  # Yearly folders + overwrite/invalidate mode
│   │   │   ├── gemini_service.py      # Gemini 2.5 Flash + Google Search grounding
│   │   │   ├── renderer.py            # Playwright 1080×1920 exact reference poster renderer
│   │   │   ├── telegram_service.py    # One-way outbound Telegram Bot notifier
│   │   │   └── push_service.py        # pywebpush VAPID notifications
│   │   └── routers/                # auth_rate_limit (/api/auth/login), profile, uploads, guests, templates, visits, birthdays, reminders
│   ├── Dockerfile                  # Official Playwright Chromium + Gujarati fallback fonts
│   ├── requirements.txt            # Compatible >= pins (works on Python 3.12–3.14 & Docker)
│   └── .env.example
├── frontend/                       # React (Vite) + Tailwind + react-konva PWA (Deploy on Vercel)
│   ├── public/
│   │   ├── assets/                 # Official dcr-logo.png & transparent murti-2026.png
│   │   ├── manifest.json           # PWA manifest using official DCR logo
│   │   └── sw.js                   # Service Worker (Web Push + click navigation)
│   ├── src/
│   │   ├── components/             # CanvasEditor (HiDPI 1080×1920), ThemeControls, Layout, ProtectedRoute, PushPromptModal, PwaInstallPrompt
│   │   ├── context/AuthContext.jsx # Persistent JWT + auto refresh + onAuthStateChange
│   │   ├── lib/                    # supabase.js, api.js, gujarati.js, push.js
│   │   └── pages/                  # Login (Username/Full Name/Email + Eye toggle), ResetPassword, Dashboard, Guests, Visits, VisitEditor, Birthdays, BirthdayEditor, ThemeBuilder (Event/Birthday tabs + Guest preview), Profile (Password Eye toggles)
│   ├── vercel.json                 # SPA rewrite rules for /reset-password and editor routes
│   ├── vite.config.js              # Vendor chunk splitting (react, konva, supabase)
│   └── .env.example
├── render.yaml                     # Render blueprint for Docker backend
└── .gitignore                      # Strictly ignores all .env files, node_modules, __pycache__, dist
```

---

## Local Development Setup

### 1. Supabase Database & Auth
1. Create a Supabase project.
2. Go to **SQL Editor** → run [001_initial_schema.sql](supabase/migrations/001_initial_schema.sql), then [002_add_username.sql](supabase/migrations/002_add_username.sql).
3. Go to **Authentication → Providers → Email** and turn **OFF** *"Allow new users to sign up"* (DCR Studio is an invite-only private admin portal).
4. Go to **Authentication → URL Configuration**:
   - Set **Site URL** to your frontend URL (e.g. `https://your-app.vercel.app` or `http://localhost:5173`).
   - Add **Redirect URLs**:
     - `http://localhost:5173/reset-password`
     - `https://your-app.vercel.app/reset-password`
5. Copy your keys from **Project Settings → API**:
   - `Project URL` → `SUPABASE_URL` / `VITE_SUPABASE_URL`
   - `anon public` → `VITE_SUPABASE_ANON_KEY`
   - `service_role secret` → `SUPABASE_SERVICE_ROLE_KEY` (**backend only**)
   - `JWT Secret` → `SUPABASE_JWT_SECRET` (**optional** — if blank or using newer asymmetric keys, the backend automatically verifies tokens via Supabase Auth API)

### 1b. Seed Admin Account & Official Yearly Assets
```powershell
cd d:\web-projects\live_projects\dcr-studio\backend
.\.venv\Scripts\python.exe scripts\seed_admin.py
.\.venv\Scripts\python.exe scripts\seed_assets_and_templates.py
```
- `seed_admin.py` creates your main confirmed admin user interactively (login with **Username, Full Name, or Email**).
- `seed_assets_and_templates.py` uploads the official logo (`dcr-logo.png`) and transparent 2026 Ganpati Murti (`murti-2026.png`) to Cloudinary and updates default Event/Birthday templates in Supabase.
- To update the Ganpati Murti in future years, simply use the **Upload Yearly Murti** button inside **Theme Builder** (`/themes`).

### 2. Generate VAPID Keys & Cron Secret
Run in terminal:
```bash
# Generate random CRON_SECRET
python -c "import secrets; print(secrets.token_hex(32))"

# Generate VAPID keys for Web Push
python -c "from py_vapid import Vapid; v=Vapid(); v.generate_keys(); print('PUBLIC:', v.public_key); print('PRIVATE:', v.private_key)"
```
*(Or use `npx web-push generate-vapid-keys`.)*

### 3. Telegram Bot & Private Alerts Group Setup
The bot is strictly **one-way outbound** (it never logs into a personal account or stores chats/phone numbers).
1. Message `@BotFather` on Telegram → `/newbot` → copy the `TELEGRAM_BOT_TOKEN`.
2. Create a **Private Telegram Group** (e.g., `DCR Studio Alerts`) and add your new bot to the group as an admin.
3. Send a test message inside the group, then open:
   `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
4. Find `"chat":{"id":-100xxxxxxxxxx}` in the JSON response — that negative ID is your `TELEGRAM_ADMIN_CHAT_ID`. *(To send to a personal DM instead, message the bot once and use your positive user ID.)*

### 4. Backend (Local)
```bash
cd backend
cp .env.example .env
# Fill in all required secrets in backend/.env
python -m venv .venv
.venv\Scripts\activate      # Windows (or source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
playwright install chromium
uvicorn app.main:app --reload --port 8000
```

### 5. Frontend (Local)
```bash
cd frontend
cp .env.example .env
# Fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_BASE_URL, VITE_VAPID_PUBLIC_KEY
npm install
npm run dev
```

---

## Production Deployment Guide

### Backend → Render (Docker + Playwright)
1. Push the repository to GitHub (confirm no `.env` files are staged!).
2. In Render, click **New → Blueprint** (uses `render.yaml`) or **New → Web Service** pointing to `backend/` with Runtime **Docker**.
3. Set all environment variables from `backend/.env.example`:
   - `ENVIRONMENT=production`
   - `FRONTEND_URL=https://your-app.vercel.app` (no trailing slash)
   - All Supabase, Gemini, Cloudinary, Telegram, Cron, and VAPID secrets.
4. Health Check Path: `/api/health`.

### Frontend → Vercel
1. Import the GitHub repo in Vercel with **Root Directory** set to `frontend`.
2. Framework Preset: **Vite** (`npm run build` → output `dist`).
3. Add the 4 public environment variables from `frontend/.env.example`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL` (your Render URL, e.g. `https://dcr-studio-backend.onrender.com`)
   - `VITE_VAPID_PUBLIC_KEY`
4. `frontend/vercel.json` ensures `/reset-password` and editor deep links work cleanly.

### GitHub Actions Daily Birthday Cron (9:00 AM IST)
1. Go to GitHub repo → **Settings → Secrets and variables → Actions**.
2. Add two repository secrets:
   - `BACKEND_URL` → `https://dcr-studio-backend.onrender.com`
   - `CRON_SECRET` → exact same value as `CRON_SECRET` in Render.
3. You can test it immediately under **Actions → Daily Birthday Reminders Cron → Run workflow**.
4. The workflow uses a 90-second timeout so Render free-tier instances have time to wake up.

---

## Cloudinary Folder Structure (Overwrite Mode)
- `dcr-studio/guests/` — Guest original photos
- `dcr-studio/templates/` — Mandal logo, transparent Ganpati murti PNGs, extra stickers
- `dcr-studio/templates/avatars/` — Admin profile avatars
- `dcr-studio/posters/{year}/announcements/visit_{visit_id}_{year}`
- `dcr-studio/posters/{year}/birthdays/bday_{guest_id}_{year}`

All generated posters use a fixed `public_id`, `overwrite: true`, and `invalidate: true` so editing & re-saving replaces the existing asset with zero duplicates and instant CDN refresh.

## Key Features & UX
- **Private Login-Only Portal:** Login with **Username, Full Name, or Email** + password eye toggles (`Login` & `Profile → Change Password`).
- **Exact Reference Poster Layout (1080×1920):** Centered 33% radial glow directly behind the large 2026 Ganpati Murti, square framed guest photo (left) + crisp Name & Role (right), clean low-glow Gujarati text, real colored social vector icons (`LIVE ● | YT | IG | FB`), and auto bottom-up footer positioning.
- **Theme Builder (`/themes`):** Separate **Event Visit** & **Birthday** tabs, yearly Murti uploader, live **Preview with Guest / Person** toggle (with direct 1080×1920 PNG download), HiDPI `Konva.pixelRatio` clarity.
- **PWA & Smart Prompts:** First-open **Install App** prompt (Android/Desktop `beforeinstallprompt` + iOS Safari guide) and first-login **Enable Birthday Alerts** push notification modal (stored in Supabase `push_subscriptions` + `localStorage`).
- **Fast Code Splitting:** Route-level `React.lazy` + `Suspense` + vendor chunks (`vendor-react`, `vendor-konva`, `vendor-supabase`).

## Security & Rate Limits
- **JWT Verification:** Every protected FastAPI endpoint verifies Supabase Bearer JWTs (`HS256` local or Supabase Auth API fallback; `401` on missing/invalid/expired).
- **Cron Protection:** `POST /api/reminders/daily-birthdays` validates `X-Cron-Secret` with constant-time `hmac.compare_digest` (`403` otherwise).
- **Strict CORS:** Only `FRONTEND_URL` (plus localhost in dev). No wildcard `*` with credentials.
- **Upload Validation:** JPEG/PNG/WebP only, max 5 MB.
- **Rate Limits (`slowapi`):**
  - Auth login (`POST /api/auth/login`): `10 / 15 min`
  - Auth/reset check: `5 / 15 min`
  - Gemini AI wish generation: `12 / min` per user
  - Cron reminder trigger: `5 / min`
  - General API: `100 / min`
