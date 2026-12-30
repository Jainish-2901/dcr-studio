"""Pydantic schemas for strict input/output validation."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator


# --- Profile ---
class ProfileUpdate(BaseModel):
    full_name: str = Field(default="", max_length=120)
    phone: str = Field(default="", max_length=30)
    role_title: str = Field(default="Committee Member", max_length=100)


# --- Guests ---
class GuestCreate(BaseModel):
    name_gujarati: str = Field(..., min_length=1, max_length=150)
    name_english: str = Field(..., min_length=1, max_length=150)
    role_gujarati: str = Field(default="અતિથિ વિશેષ", max_length=150)
    dob: str | None = Field(default=None, description="YYYY-MM-DD")
    photo_url: str = Field(default="", max_length=1000)

    @field_validator("dob")
    @classmethod
    def validate_dob(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return None
        if len(v) != 10 or v[4] != "-" or v[7] != "-":
            raise ValueError("dob must be in YYYY-MM-DD format")
        return v


class GuestUpdate(BaseModel):
    name_gujarati: str | None = Field(default=None, min_length=1, max_length=150)
    name_english: str | None = Field(default=None, min_length=1, max_length=150)
    role_gujarati: str | None = Field(default=None, max_length=150)
    dob: str | None = None
    photo_url: str | None = Field(default=None, max_length=1000)


# --- Visits ---
class VisitCreate(BaseModel):
    guest_id: str = Field(..., min_length=1)
    festival_year: int = Field(default=2026, ge=2020, le=2100)
    visit_date: str = Field(..., min_length=10, max_length=10)
    visit_time: str = Field(default="21:00", max_length=20)
    aarti_slot: str = Field(default="સંધ્યા આરતી", max_length=100)
    custom_layers_json: list[dict[str, Any]] = Field(default_factory=list)
    auto_generate_and_send: bool = False
    send_telegram: bool = True
    template_id: str | None = None


class VisitUpdate(BaseModel):
    festival_year: int | None = Field(default=None, ge=2020, le=2100)
    visit_date: str | None = Field(default=None, min_length=10, max_length=10)
    visit_time: str | None = Field(default=None, max_length=20)
    aarti_slot: str | None = Field(default=None, max_length=100)
    custom_layers_json: list[dict[str, Any]] | None = None
    generated_poster_url: str | None = Field(default=None, max_length=1000)


class RenderRequest(BaseModel):
    template_id: str | None = None
    theme_json: dict[str, Any] | None = None
    assets_json: dict[str, Any] | None = None
    footer_toggles_json: dict[str, Any] | None = None
    layout_json: list[dict[str, Any]] | None = None
    custom_layers_json: list[dict[str, Any]] | None = None
    ai_wish_text: str | None = None
    send_telegram: bool = False
    poster_data_url: str | None = Field(
        default=None,
        description="Optional exact 1080x1920 PNG data URL exported from live canvas preview",
    )


# --- Templates ---
class TemplateCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    type: Literal["event", "birthday"]
    festival_year: int = Field(default=2026, ge=2020, le=2100)
    theme_json: dict[str, Any] = Field(default_factory=dict)
    assets_json: dict[str, Any] = Field(default_factory=dict)
    footer_toggles_json: dict[str, Any] = Field(default_factory=dict)
    layout_json: list[dict[str, Any]] = Field(default_factory=list)
    is_default: bool = False


class TemplateUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    festival_year: int | None = Field(default=None, ge=2020, le=2100)
    theme_json: dict[str, Any] | None = None
    assets_json: dict[str, Any] | None = None
    footer_toggles_json: dict[str, Any] | None = None
    layout_json: list[dict[str, Any]] | None = None
    is_default: bool | None = None


# --- Birthdays ---
class GenerateWishRequest(BaseModel):
    guest_id: str | None = None
    name_english: str = Field(..., min_length=1, max_length=150)
    name_gujarati: str = Field(..., min_length=1, max_length=150)
    role_gujarati: str = Field(default="સુપ્રસિદ્ધ કલાકાર", max_length=150)


class BirthdayPosterSaveRequest(BaseModel):
    year: int = Field(..., ge=2020, le=2100)
    ai_wish_text: str = Field(default="", max_length=2000)
    custom_layers_json: list[dict[str, Any]] = Field(default_factory=list)
    poster_url: str | None = Field(default=None, max_length=1000)


# --- Push Subscriptions ---
class PushSubscriptionCreate(BaseModel):
    endpoint: str = Field(..., min_length=10, max_length=2000)
    p256dh: str = Field(..., min_length=5, max_length=500)
    auth: str = Field(..., min_length=5, max_length=500)


class PushSubscriptionDelete(BaseModel):
    endpoint: str = Field(..., min_length=10, max_length=2000)
