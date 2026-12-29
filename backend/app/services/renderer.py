"""Playwright headless Chromium 1080x1920 PNG renderer matching the official DCR poster design."""

from __future__ import annotations

import asyncio
import html
import logging
from typing import Any

from playwright.async_api import async_playwright

from app.config import get_settings

logger = logging.getLogger(__name__)

CANVAS_WIDTH = 1080
CANVAS_HEIGHT = 1920


def _resolve_asset_url(url: str | None, fallback_path: str = "") -> str:
    """Resolve relative /assets/... paths against FRONTEND_URL so Playwright always loads images."""
    raw = str(url or "").strip() or fallback_path
    if not raw:
        return ""
    if raw.startswith("http://") or raw.startswith("https://") or raw.startswith("data:"):
        return raw
    if raw.startswith("/"):
        frontend_url = get_settings().frontend_url.rstrip("/")
        return f"{frontend_url}{raw}"
    return raw


def _escape(val: Any) -> str:
    return html.escape(str(val if val is not None else ""))


def _build_background_css(theme: dict[str, Any]) -> str:
    mode = theme.get("mode", "radial")
    primary = theme.get("primary_color", "#2A060B")
    glow = theme.get("glow_color", "#7F1422")
    if mode == "solid":
        return f"background: {_escape(primary)};"
    return (
        f"background: radial-gradient(circle at 50% 33%, {_escape(glow)} 0%, "
        f"{_escape(primary)} 42%, #1A0306 100%);"
    )


def _render_layer_html(layer: dict[str, Any], idx: int) -> str:
    if not layer.get("visible", True):
        return ""

    x = float(layer.get("x", 0))
    y = float(layer.get("y", 0))
    w = float(layer.get("width", 400))
    h = layer.get("height")
    rot = float(layer.get("rotation", 0))
    z = int(layer.get("zIndex", 10 + idx))
    ltype = layer.get("type", "text")
    role = layer.get("role", "")

    if ltype == "text":
        text = _escape(layer.get("text", "")).replace("\n", "<br/>")
        font_family = _escape(layer.get("fontFamily", "Noto Sans Gujarati"))
        font_size = float(layer.get("fontSize", 42))
        line_height = float(layer.get("lineHeight", 1.35))
        font_style = str(layer.get("fontStyle", "normal")).lower()
        font_weight = "800" if "bold" in font_style else "500"
        italic = "italic" if "italic" in font_style else "normal"
        fill = _escape(layer.get("fill", "#FFFFFF"))
        stroke = _escape(layer.get("stroke", "#2A060B"))
        stroke_width = float(layer.get("strokeWidth", 0))
        shadow_color = _escape(layer.get("shadowColor", "#F5C451"))
        shadow_blur = float(layer.get("shadowBlur", 0))
        align = _escape(layer.get("align", "center"))

        # Special festive script font for Birthday badge
        extra_font = "'Lobster', 'Pacifico', " if role == "badge_birthday" else ""
        stroke_css = (
            f"-webkit-text-stroke: {stroke_width}px {stroke}; paint-order: stroke fill;"
            if stroke_width > 0
            else ""
        )
        shadow_css = (
            f"text-shadow: 0 2px 6px rgba(0,0,0,0.72), 0 0 {min(shadow_blur, 8.0)}px {shadow_color}55;"
            if shadow_blur > 0
            else "text-shadow: 0 2px 5px rgba(0,0,0,0.6);"
        )

        return f"""
        <div class="layer-text" style="
            left: {x}px; top: {y}px; width: {w}px;
            z-index: {z};
            transform: rotate({rot}deg);
            transform-origin: top left;
            font-family: {extra_font}'{font_family}', 'Noto Sans Gujarati', 'Hind Vadodara', sans-serif;
            font-size: {font_size}px;
            line-height: {line_height};
            font-weight: {font_weight};
            font-style: {italic};
            color: {fill};
            text-align: {align};
            {stroke_css}
            {shadow_css}
        ">{text}</div>
        """

    if ltype == "image":
        src = _resolve_asset_url(layer.get("src", ""))
        height_val = float(h) if h is not None else w
        radius = float(layer.get("cornerRadius", 0))
        stroke = _escape(layer.get("stroke", "#FFF8E1"))
        stroke_width = float(layer.get("strokeWidth", 0))
        shadow_color = _escape(layer.get("shadowColor", "#F5C451"))
        shadow_blur = float(layer.get("shadowBlur", 0))

        border_css = f"border: {stroke_width}px solid {stroke};" if stroke_width > 0 else ""
        shadow_css = f"box-shadow: 0 0 {shadow_blur}px {shadow_color};" if shadow_blur > 0 else ""
        fit = "cover" if role == "guest_photo" else "contain"

        if not src:
            if role == "guest_photo":
                return f"""
                <div style="
                    position: absolute; left: {x}px; top: {y}px;
                    width: {w}px; height: {height_val}px;
                    border-radius: {radius}px;
                    z-index: {z};
                    transform: rotate({rot}deg);
                    transform-origin: top left;
                    background: linear-gradient(135deg, rgba(245,196,81,0.18), rgba(0,0,0,0.45));
                    display: flex; align-items: center; justify-content: center;
                    color: rgba(255,232,163,0.75); font-size: 36px;
                    {border_css} {shadow_css}
                ">🙏</div>
                """
            return ""

        return f"""
        <div style="
            position: absolute; left: {x}px; top: {y}px;
            width: {w}px; height: {height_val}px;
            border-radius: {radius}px;
            overflow: hidden;
            z-index: {z};
            transform: rotate({rot}deg);
            transform-origin: top left;
            {border_css} {shadow_css}
        ">
            <img src="{_escape(src)}" crossorigin="anonymous"
                 style="width: 100%; height: 100%; object-fit: {fit}; display: block;" />
        </div>
        """

    return ""


def build_poster_html(
    theme: dict[str, Any],
    assets: dict[str, Any],
    footer: dict[str, Any],
    layers: list[dict[str, Any]],
) -> str:
    accent = _escape(theme.get("accent_color", "#F5C451"))
    bg_css = _build_background_css(theme)

    logo_url = _resolve_asset_url(assets.get("logo_url"), "/assets/dcr-logo.png")
    murti_url = _resolve_asset_url(assets.get("murti_url"), "/assets/murti-2026.png")
    title = _escape(assets.get("title", "ડબગરવાડ ચા રાજા"))
    subtitle = _escape(assets.get("subtitle", "શ્રી ડબગર યુવક મિત્ર મંડળ સાર્વજનિક ગણેશમહોત્સવ"))
    city = _escape(assets.get("city", "અમદાવાદ"))
    festival_year = _escape(assets.get("festival_year", "૨૦૨૬"))
    year_count = _escape(assets.get("year_count", "૧૯ મું"))
    show_year_row = bool(assets.get("show_year_row", True))

    show_bhakt = bool(footer.get("show_bhakt_line", True))
    bhakt_text = _escape(
        footer.get(
            "bhakt_line_text",
            "ભક્તો માટે ડબગરવાડના રાજાના દર્શન\nમંડળના સત્તાવાર સોશિયલ મીડિયા પર ઉપલબ્ધ છે.",
        )
    ).replace("\n", "<br/>")
    show_live = bool(footer.get("show_live_badge", False))
    show_yt = bool(footer.get("show_youtube", True))
    show_ig = bool(footer.get("show_instagram", True))
    show_fb = bool(footer.get("show_facebook", True))
    social_handle = _escape(footer.get("social_handle", "@dabgarwadchaaraajaahmedabad"))
    show_website = bool(footer.get("show_website", False))
    website_url = _escape(footer.get("website_url", "www.dabgarwadchaaraajaahmedabad.com"))

    has_footer_icons = show_live or show_yt or show_ig or show_fb

    sorted_layers = sorted(layers, key=lambda l: int(l.get("zIndex", 0)))
    layers_html = "\n".join(_render_layer_html(layer, i) for i, layer in enumerate(sorted_layers))

    logo_html = (
        f'<img src="{_escape(logo_url)}" crossorigin="anonymous" class="header-logo" />'
        if logo_url
        else f'<div class="header-logo-placeholder" style="border-color:{accent};color:{accent};">ॐ</div>'
    )

    murti_html = (
        f'<div class="hero-murti-wrap"><img src="{_escape(murti_url)}" crossorigin="anonymous" class="hero-murti" /></div>'
        if murti_url
        else ""
    )

    year_row_html = (
        f'<div class="year-line">સન: {festival_year} &nbsp;&nbsp; વર્ષ: {year_count}</div>'
        if show_year_row and (festival_year or year_count)
        else ""
    )

    icons_parts = []
    if show_live:
        icons_parts.append('<span class="live-inline">LIVE <span class="live-dot"></span></span>')
    if show_yt:
        icons_parts.append(
            '<span class="icon-yt"><svg viewBox="0 0 24 24" width="38" height="38" fill="#FF0000"><rect x="1" y="4" width="22" height="16" rx="5"/><polygon points="10,8.5 16.5,12 10,15.5" fill="#fff"/></svg></span>'
        )
    if show_ig:
        icons_parts.append(
            '<span class="icon-ig"><svg viewBox="0 0 24 24" width="36" height="36"><defs><linearGradient id="igg" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#FEDA75"/><stop offset="50%" stop-color="#D62976"/><stop offset="100%" stop-color="#4F5BD5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#igg)"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="#fff"/></svg></span>'
        )
    if show_fb:
        icons_parts.append(
            '<span class="icon-fb"><svg viewBox="0 0 24 24" width="36" height="36"><circle cx="12" cy="12" r="10.5" fill="#1877F2"/><path d="M13.5 19v-6h2l.4-2.5h-2.4V9c0-.7.3-1.2 1.2-1.2h1.3V5.5h-1.8c-2 0-3.2 1.2-3.2 3.2v1.8H9v2.5h2v6h2.5z" fill="#fff"/></svg></span>'
        )
    icons_row_html = (
        '<div class="footer-divider"></div><div class="social-row">'
        + '<span class="social-sep">|</span>'.join(icons_parts)
        + '</div>'
        if has_footer_icons
        else ""
    )

    bhakt_html = f'<div class="bhakt-line">{bhakt_text}</div>' if show_bhakt else ""
    handle_html = f'<div class="social-handle">{social_handle}</div>' if has_footer_icons and social_handle else ""
    website_html = f'<div class="website-line">{website_url}</div>' if show_website and website_url else ""

    return f"""<!DOCTYPE html>
<html lang="gu">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1080, initial-scale=1.0" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Anek+Gujarati:wght@500;700;800&family=Hind+Vadodara:wght@400;500;600;700&family=Lobster&family=Noto+Sans+Gujarati:wght@400;500;700;800&family=Outfit:wght@500;700;800&display=swap" rel="stylesheet" />
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{
      width: 1080px;
      height: 1920px;
      overflow: hidden;
      font-family: 'Noto Sans Gujarati', 'Hind Vadodara', 'Anek Gujarati', sans-serif;
    }}
    .canvas {{
      position: relative;
      width: 1080px;
      height: 1920px;
      {bg_css}
      overflow: hidden;
    }}
    .header {{
      position: absolute;
      top: 40px;
      left: 48px;
      right: 48px;
      display: flex;
      align-items: flex-start;
      gap: 20px;
      z-index: 6;
    }}
    .header-logo {{
      width: 175px;
      height: 175px;
      object-fit: contain;
      filter: drop-shadow(0 6px 16px rgba(0,0,0,0.55));
      flex-shrink: 0;
    }}
    .header-logo-placeholder {{
      width: 165px;
      height: 165px;
      border-radius: 50%;
      border: 4px solid;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 72px;
      background: rgba(0,0,0,0.28);
      flex-shrink: 0;
    }}
    .header-text {{
      flex: 1;
      text-align: center;
      padding-top: 8px;
    }}
    .mandal-title {{
      font-family: 'Anek Gujarati', 'Noto Sans Gujarati', sans-serif;
      font-size: 76px;
      font-weight: 800;
      line-height: 1.08;
      color: #FFF8E7;
      -webkit-text-stroke: 3px #2A060B;
      paint-order: stroke fill;
      text-shadow: 0 0 24px {accent}88, 0 5px 12px rgba(0,0,0,0.6);
    }}
    .mandal-subtitle {{
      font-family: 'Noto Sans Gujarati', 'Hind Vadodara', sans-serif;
      font-size: 27px;
      font-weight: 700;
      color: #FFF8E7;
      margin-top: 8px;
      text-shadow: 0 2px 8px rgba(0,0,0,0.7);
    }}
    .mandal-city {{
      font-family: 'Anek Gujarati', 'Noto Sans Gujarati', sans-serif;
      font-size: 36px;
      font-weight: 800;
      color: #FFF8E7;
      margin-top: 4px;
      text-shadow: 0 2px 10px rgba(0,0,0,0.7);
    }}
    .year-line {{
      font-family: 'Anek Gujarati', 'Noto Sans Gujarati', sans-serif;
      font-size: 38px;
      font-weight: 800;
      color: #FFF3D1;
      margin-top: 6px;
      -webkit-text-stroke: 2px #1A0205;
      paint-order: stroke fill;
      text-shadow: 0 2px 12px rgba(0,0,0,0.7);
    }}
    .hero-murti-wrap {{
      position: absolute;
      top: 268px;
      left: 0;
      right: 0;
      height: 755px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      z-index: 4;
      pointer-events: none;
    }}
    .hero-murti-wrap::before {{
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 820px;
      height: 820px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 232, 168, 0.42) 0%, rgba(245, 196, 81, 0.16) 45%, transparent 72%);
      z-index: -1;
      pointer-events: none;
    }}
    .hero-murti {{
      max-width: 820px;
      max-height: 745px;
      width: auto;
      height: auto;
      object-fit: contain;
      filter: drop-shadow(0 18px 40px rgba(0,0,0,0.58));
    }}
    .layer-text {{
      position: absolute;
      word-wrap: break-word;
      overflow-wrap: break-word;
      word-break: break-word;
      white-space: normal;
    }}
    .footer {{
      position: absolute;
      bottom: 34px;
      left: 56px;
      right: 56px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      z-index: 30;
      text-align: center;
    }}
    .bhakt-line {{
      font-size: 27px;
      font-weight: 600;
      line-height: 1.38;
      color: #FFF3CD;
      text-shadow: 0 2px 10px rgba(0,0,0,0.75);
      margin-bottom: 4px;
    }}
    .footer-divider {{
      width: 900px;
      height: 2px;
      background: linear-gradient(90deg, transparent, {accent}cc, transparent);
      margin: 2px 0 6px;
    }}
    .social-row {{
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 20px;
    }}
    .social-sep {{
      color: rgba(255,248,225,0.65);
      font-size: 32px;
      font-weight: 300;
    }}
    .live-inline {{
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-family: 'Outfit', sans-serif;
      font-size: 30px;
      font-weight: 800;
      color: #FFFFFF;
      letter-spacing: 0.04em;
    }}
    .live-dot {{
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #FF1A1A;
      box-shadow: 0 0 14px rgba(255,26,26,0.9);
      display: inline-block;
    }}
    .icon-yt, .icon-ig, .icon-fb {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }}
    .social-handle {{
      font-family: 'Outfit', sans-serif;
      font-size: 28px;
      font-weight: 700;
      color: #FFFFFF;
      letter-spacing: 0.01em;
    }}
    .website-line {{
      font-family: 'Outfit', sans-serif;
      font-size: 26px;
      font-weight: 600;
      color: #FFF8E1;
      opacity: 0.95;
    }}
  </style>
</head>
<body>
  <div class="canvas">
    <div class="header">
      {logo_html}
      <div class="header-text">
        <div class="mandal-title">{title}</div>
        <div class="mandal-subtitle">{subtitle}</div>
        <div class="mandal-city">{city}</div>
        {year_row_html}
      </div>
    </div>

    {murti_html}

    {layers_html}

    <div class="footer">
      {bhakt_html}
      {icons_row_html}
      {handle_html}
      {website_html}
    </div>
  </div>
</body>
</html>"""


async def render_poster_png(
    theme_json: dict[str, Any],
    assets_json: dict[str, Any],
    footer_toggles_json: dict[str, Any],
    layout_json: list[dict[str, Any]],
) -> bytes:
    """Render 1080x1920 PNG bytes via headless Chromium using Playwright."""
    html_content = build_poster_html(theme_json, assets_json, footer_toggles_json, layout_json)

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
        )
        try:
            page = await browser.new_page(viewport={"width": CANVAS_WIDTH, "height": CANVAS_HEIGHT})
            await page.set_content(html_content, wait_until="networkidle", timeout=30000)
            await page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
            await asyncio.sleep(0.25)
            png_bytes = await page.screenshot(type="png", full_page=False)
            return png_bytes
        finally:
            await browser.close()
