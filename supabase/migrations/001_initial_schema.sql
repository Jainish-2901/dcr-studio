# =============================================================================
# DCR Studio (Dabgarwad Cha Raja) - Supabase Database Schema & RLS Policies
# Run this script in Supabase SQL Editor (Project -> SQL Editor -> New Query)
# =============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- Helper function: automatically update `updated_at` timestamp
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text not null default '',
  phone text not null default '',
  role_title text not null default 'Committee Member',
  avatar_url text not null default '',
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.profiles enable row level security;

create policy "Authenticated users can view all profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop trigger if exists on_profiles_updated on public.profiles;
create trigger on_profiles_updated
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Auto-create profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. guests (Celebrity Guest Master Archive)
-- -----------------------------------------------------------------------------
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  name_gujarati text not null,
  name_english text not null,
  role_gujarati text not null default 'અતિથિ વિશેષ',
  dob date,
  photo_url text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_guests_dob on public.guests (dob);
create index if not exists idx_guests_name_english on public.guests (name_english);

alter table public.guests enable row level security;

create policy "Authenticated users can read guests"
  on public.guests for select
  to authenticated
  using (true);

create policy "Authenticated users can insert guests"
  on public.guests for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update guests"
  on public.guests for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete guests"
  on public.guests for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 3. visits (Event Visit Story - "Atithi Vishesh")
-- -----------------------------------------------------------------------------
create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.guests(id) on delete cascade,
  festival_year integer not null default 2026,
  visit_date date not null,
  visit_time text not null default '21:00',
  aarti_slot text not null default 'સંધ્યા આરતી',
  custom_layers_json jsonb not null default '[]'::jsonb,
  generated_poster_url text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_visits_guest_id on public.visits (guest_id);
create index if not exists idx_visits_festival_year on public.visits (festival_year);
create index if not exists idx_visits_date on public.visits (visit_date desc);

alter table public.visits enable row level security;

create policy "Authenticated users can read visits"
  on public.visits for select
  to authenticated
  using (true);

create policy "Authenticated users can insert visits"
  on public.visits for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update visits"
  on public.visits for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete visits"
  on public.visits for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 4. templates (Dynamic Modular Theme & Template Builder)
-- -----------------------------------------------------------------------------
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('event', 'birthday')),
  festival_year integer not null default 2026,
  theme_json jsonb not null default '{}'::jsonb,
  assets_json jsonb not null default '{}'::jsonb,
  footer_toggles_json jsonb not null default '{}'::jsonb,
  layout_json jsonb not null default '[]'::jsonb,
  is_default boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_templates_type_default on public.templates (type, is_default);

alter table public.templates enable row level security;

create policy "Authenticated users can read templates"
  on public.templates for select
  to authenticated
  using (true);

create policy "Authenticated users can insert templates"
  on public.templates for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update templates"
  on public.templates for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete templates"
  on public.templates for delete
  to authenticated
  using (true);

drop trigger if exists on_templates_updated on public.templates;
create trigger on_templates_updated
  before update on public.templates
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. birthday_posters
-- -----------------------------------------------------------------------------
create table if not exists public.birthday_posters (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.guests(id) on delete cascade,
  year integer not null,
  ai_wish_text text not null default '',
  custom_layers_json jsonb not null default '[]'::jsonb,
  poster_url text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  unique (guest_id, year)
);

create index if not exists idx_birthday_posters_year on public.birthday_posters (year);
create index if not exists idx_birthday_posters_guest on public.birthday_posters (guest_id);

alter table public.birthday_posters enable row level security;

create policy "Authenticated users can read birthday_posters"
  on public.birthday_posters for select
  to authenticated
  using (true);

create policy "Authenticated users can insert birthday_posters"
  on public.birthday_posters for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update birthday_posters"
  on public.birthday_posters for update
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can delete birthday_posters"
  on public.birthday_posters for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 6. push_subscriptions (Web Push VAPID Subscriptions)
-- -----------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "Users can view their own push subscriptions"
  on public.push_subscriptions for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can insert their own push subscriptions"
  on public.push_subscriptions for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can delete their own push subscriptions"
  on public.push_subscriptions for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- Seed Default Event & Birthday Templates (2026)
-- -----------------------------------------------------------------------------
insert into public.templates (name, type, festival_year, theme_json, assets_json, footer_toggles_json, layout_json, is_default)
select
  'Royal Maroon Event 2026',
  'event',
  2026,
  '{
    "mode": "radial",
    "preset": "dark_maroon",
    "primary_color": "#2A060B",
    "glow_color": "#7F1422",
    "accent_color": "#F5C451"
  }'::jsonb,
  '{
    "logo_url": "",
    "murti_url": "",
    "title": "ડબગરવાડ ચા રાજા",
    "subtitle": "સાર્વજનિક ગણેશોત્સવ",
    "city": "અમદાવાદ",
    "festival_year": "૨૦૨૬",
    "year_count": "૧૯ મું"
  }'::jsonb,
  '{
    "show_bhakt_line": true,
    "bhakt_line_text": "|| ગણપતિ બાપ્પા મોરિયા ||",
    "show_live_badge": true,
    "show_youtube": true,
    "show_instagram": true,
    "show_facebook": true,
    "social_handle": "@dabgarwadcharaja",
    "show_website": false,
    "website_url": "www.dabgarwadcharaja.in"
  }'::jsonb,
  '[
    {
      "id": "badge_atithi",
      "type": "text",
      "text": "અતિથિ વિશેષ",
      "x": 140,
      "y": 420,
      "width": 800,
      "fontSize": 56,
      "lineHeight": 1.2,
      "fontFamily": "Anek Gujarati",
      "fontStyle": "bold",
      "fill": "#FFE08A",
      "stroke": "#4A0A12",
      "strokeWidth": 6,
      "shadowColor": "#F5C451",
      "shadowBlur": 22,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 10
    },
    {
      "id": "guest_photo",
      "type": "image",
      "role": "guest_photo",
      "src": "",
      "x": 290,
      "y": 530,
      "width": 500,
      "height": 500,
      "cornerRadius": 250,
      "stroke": "#F5C451",
      "strokeWidth": 10,
      "shadowColor": "#F5C451",
      "shadowBlur": 35,
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 15
    },
    {
      "id": "guest_name",
      "type": "text",
      "role": "guest_name",
      "text": "શ્રી અતિથિ નામ",
      "x": 90,
      "y": 1090,
      "width": 900,
      "fontSize": 78,
      "lineHeight": 1.25,
      "fontFamily": "Noto Sans Gujarati",
      "fontStyle": "bold",
      "fill": "#FFFFFF",
      "stroke": "#3A060D",
      "strokeWidth": 8,
      "shadowColor": "#F5C451",
      "shadowBlur": 24,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 20
    },
    {
      "id": "guest_role",
      "type": "text",
      "role": "guest_role",
      "text": "સુપ્રસિદ્ધ કલાકાર",
      "x": 120,
      "y": 1205,
      "width": 840,
      "fontSize": 40,
      "lineHeight": 1.3,
      "fontFamily": "Hind Vadodara",
      "fontStyle": "normal",
      "fill": "#F5C451",
      "stroke": "#2A060B",
      "strokeWidth": 4,
      "shadowColor": "#000000",
      "shadowBlur": 12,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 21
    },
    {
      "id": "visit_meta",
      "type": "text",
      "role": "visit_meta",
      "text": "સંધ્યા આરતી • ૨૪/૦૯/૨૦૨૬ • રાત્રે ૯:૩૦",
      "x": 90,
      "y": 1335,
      "width": 900,
      "fontSize": 38,
      "lineHeight": 1.4,
      "fontFamily": "Hind Vadodara",
      "fontStyle": "bold",
      "fill": "#FFF3CD",
      "stroke": "#2A060B",
      "strokeWidth": 4,
      "shadowColor": "#F5C451",
      "shadowBlur": 14,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 22
    }
  ]'::jsonb,
  true
where not exists (select 1 from public.templates where type = 'event' and is_default = true);

insert into public.templates (name, type, festival_year, theme_json, assets_json, footer_toggles_json, layout_json, is_default)
select
  'Royal Maroon Birthday 2026',
  'birthday',
  2026,
  '{
    "mode": "radial",
    "preset": "dark_maroon",
    "primary_color": "#2A060B",
    "glow_color": "#7F1422",
    "accent_color": "#F5C451"
  }'::jsonb,
  '{
    "logo_url": "",
    "murti_url": "",
    "title": "ડબગરવાડ ચા રાજા",
    "subtitle": "સાર્વજનિક ગણેશોત્સવ",
    "city": "અમદાવાદ",
    "festival_year": "૨૦૨૬",
    "year_count": "૧૯ મું"
  }'::jsonb,
  '{
    "show_bhakt_line": true,
    "bhakt_line_text": "|| ગણપતિ બાપ્પા મોરિયા ||",
    "show_live_badge": false,
    "show_youtube": true,
    "show_instagram": true,
    "show_facebook": true,
    "social_handle": "@dabgarwadcharaja",
    "show_website": false,
    "website_url": "www.dabgarwadcharaja.in"
  }'::jsonb,
  '[
    {
      "id": "badge_birthday",
      "type": "text",
      "text": "જન્મદિવસની શુભેચ્છાઓ",
      "x": 90,
      "y": 420,
      "width": 900,
      "fontSize": 52,
      "lineHeight": 1.25,
      "fontFamily": "Anek Gujarati",
      "fontStyle": "bold",
      "fill": "#FFE08A",
      "stroke": "#4A0A12",
      "strokeWidth": 6,
      "shadowColor": "#F5C451",
      "shadowBlur": 22,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 10
    },
    {
      "id": "guest_photo",
      "type": "image",
      "role": "guest_photo",
      "src": "",
      "x": 290,
      "y": 525,
      "width": 500,
      "height": 500,
      "cornerRadius": 250,
      "stroke": "#F5C451",
      "strokeWidth": 10,
      "shadowColor": "#F5C451",
      "shadowBlur": 35,
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 15
    },
    {
      "id": "guest_name",
      "type": "text",
      "role": "guest_name",
      "text": "શ્રી અતિથિ નામ",
      "x": 90,
      "y": 1075,
      "width": 900,
      "fontSize": 74,
      "lineHeight": 1.25,
      "fontFamily": "Noto Sans Gujarati",
      "fontStyle": "bold",
      "fill": "#FFFFFF",
      "stroke": "#3A060D",
      "strokeWidth": 8,
      "shadowColor": "#F5C451",
      "shadowBlur": 24,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 20
    },
    {
      "id": "guest_role",
      "type": "text",
      "role": "guest_role",
      "text": "સુપ્રસિદ્ધ કલાકાર",
      "x": 120,
      "y": 1180,
      "width": 840,
      "fontSize": 36,
      "lineHeight": 1.3,
      "fontFamily": "Hind Vadodara",
      "fontStyle": "normal",
      "fill": "#F5C451",
      "stroke": "#2A060B",
      "strokeWidth": 4,
      "shadowColor": "#000000",
      "shadowBlur": 12,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 21
    },
    {
      "id": "wish_text",
      "type": "text",
      "role": "wish_text",
      "text": "ગણપતિ બાપ્પા આપને ઉત્તમ સ્વાસ્થ્ય, દીર્ઘાયુ અને અપાર સફળતા અર્પે તેવી પ્રાર્થના. જન્મદિવસની ખૂબ ખૂબ શુભેચ્છાઓ!",
      "x": 95,
      "y": 1275,
      "width": 890,
      "fontSize": 34,
      "lineHeight": 1.55,
      "fontFamily": "Noto Sans Gujarati",
      "fontStyle": "normal",
      "fill": "#FFF8E1",
      "stroke": "#2A060B",
      "strokeWidth": 3,
      "shadowColor": "#000000",
      "shadowBlur": 14,
      "align": "center",
      "rotation": 0,
      "visible": true,
      "locked": false,
      "zIndex": 22
    }
  ]'::jsonb,
  true
where not exists (select 1 from public.templates where type = 'birthday' and is_default = true);
