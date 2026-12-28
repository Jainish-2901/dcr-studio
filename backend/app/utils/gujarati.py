"""Gujarati numeral conversion and date/time formatting helpers."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

_DIGIT_MAP = str.maketrans("0123456789", "૦૧૨૩૪૫૬૭૮૯")
IST = timezone(timedelta(hours=5, minutes=30))


def to_gujarati_digits(value: str | int) -> str:
    return str(value).translate(_DIGIT_MAP)


def format_date_gujarati(iso_date: str) -> str:
    """Convert YYYY-MM-DD -> DD/MM/YYYY in Gujarati digits."""
    try:
        d = date.fromisoformat(iso_date[:10])
        return to_gujarati_digits(f"{d.day:02d}/{d.month:02d}/{d.year}")
    except Exception:
        return to_gujarati_digits(iso_date)


def format_time_gujarati(time_str: str) -> str:
    """Convert HH:MM (24h) into readable Gujarati time period + digits."""
    raw = (time_str or "").strip()
    if ":" not in raw:
        return to_gujarati_digits(raw)
    try:
        parts = raw.split(":")
        hour = int(parts[0])
        minute = int(parts[1][:2])
        if 4 <= hour < 12:
            period = "સવારે"
        elif 12 <= hour < 16:
            period = "બપોરે"
        elif 16 <= hour < 20:
            period = "સાંજે"
        else:
            period = "રાત્રે"
        display_hour = hour % 12 or 12
        return f"{period} {to_gujarati_digits(display_hour)}:{to_gujarati_digits(f'{minute:02d}')}"
    except Exception:
        return to_gujarati_digits(raw)


def today_ist() -> date:
    return datetime.now(IST).date()


def days_until_next_birthday(dob_str: str | None, ref: date | None = None) -> int | None:
    """Return number of days until next birthday from ref date (0 = today, 1 = tomorrow)."""
    if not dob_str:
        return None
    try:
        dob = date.fromisoformat(dob_str[:10])
    except ValueError:
        return None
    current = ref or today_ist()
    try:
        next_bday = date(current.year, dob.month, dob.day)
    except ValueError:
        # Handle Feb 29 on non-leap years
        next_bday = date(current.year, 2, 28)

    if next_bday < current:
        try:
            next_bday = date(current.year + 1, dob.month, dob.day)
        except ValueError:
            next_bday = date(current.year + 1, 2, 28)
    return (next_bday - current).days
