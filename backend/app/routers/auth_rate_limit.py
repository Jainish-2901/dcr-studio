"""Health check, auth login (username or email), and rate-limit helper endpoints."""

from __future__ import annotations

import smtplib
import ssl
from email.message import EmailMessage
from typing import Any
from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.config import get_settings
from app.security import limiter
from app.services.supabase_client import get_supabase

router = APIRouter(tags=["health"])


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=1, max_length=200, description="Email or username")
    password: str = Field(..., min_length=1, max_length=200)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=200)


@router.get("/")
async def root() -> dict[str, str]:
    return {
        "service": "DCR Studio API",
        "status": "running",
        "health": "/api/health",
        "docs": "/docs",
    }


@router.get("/api/health")
@limiter.limit("100/minute")
async def health_check(request: Request) -> dict[str, str]:
    return {"status": "ok", "service": "dcr-studio-backend"}


@router.post("/api/auth/rate-limit-check")
@limiter.limit("5/15minute")
async def auth_rate_limit_check(request: Request) -> dict[str, bool]:
    """Optional server-side guard enforcing 5 auth/reset attempts per 15 min per IP."""
    return {"allowed": True}


@router.post("/api/auth/login")
@limiter.limit("10/15minute")
async def login_with_identifier(request: Request, payload: LoginRequest) -> dict[str, Any]:
    """Sign in using either email address or profile username."""
    invalid_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid username/email or password.",
    )

    identifier = payload.identifier.strip()
    if not identifier or not payload.password:
        raise invalid_exc

    sb = get_supabase()
    email = identifier

    if "@" not in identifier:
        # Resolve username OR full_name (case-insensitive) via profiles table
        user_id = None
        try:
            prof_resp = (
                sb.table("profiles")
                .select("id")
                .ilike("username", identifier)
                .limit(1)
                .execute()
            )
            if prof_resp.data:
                user_id = prof_resp.data[0]["id"]
        except Exception:
            # Column `username` may not exist yet if 002_add_username.sql wasn't run
            pass

        if not user_id:
            try:
                name_resp = (
                    sb.table("profiles")
                    .select("id")
                    .ilike("full_name", identifier)
                    .limit(1)
                    .execute()
                )
                if name_resp.data:
                    user_id = name_resp.data[0]["id"]
            except Exception:
                pass

        if not user_id:
            raise invalid_exc

        try:
            admin_user = sb.auth.admin.get_user_by_id(user_id)
            resolved_email = getattr(getattr(admin_user, "user", None), "email", None)
            if not resolved_email:
                raise invalid_exc
            email = resolved_email
        except HTTPException:
            raise
        except Exception:
            raise invalid_exc

    try:
        auth_resp = sb.auth.sign_in_with_password(
            {"email": email, "password": payload.password}
        )
    except Exception:
        raise invalid_exc

    session = getattr(auth_resp, "session", None)
    user = getattr(auth_resp, "user", None)
    if not session or not session.access_token or not session.refresh_token:
        raise invalid_exc

    return {
        "access_token": session.access_token,
        "refresh_token": session.refresh_token,
        "user": {
            "id": str(user.id) if user else None,
            "email": getattr(user, "email", email) if user else email,
        },
    }


def _send_reset_email_via_gmail(to_email: str, reset_link: str, gmail_user: str, gmail_app_password: str) -> None:
    """Send password reset link directly via Gmail SMTP SSL (smtp.gmail.com:465)."""
    msg = EmailMessage()
    msg["Subject"] = "Reset Your DCR Studio Password"
    msg["From"] = f"DCR Studio <{gmail_user}>"
    msg["To"] = to_email

    plain_text = (
        "Namaste!\n\n"
        "We received a request to reset your DCR Studio password.\n"
        f"Click the link below to set a new password:\n{reset_link}\n\n"
        "If you did not request this, you can safely ignore this email.\n"
        "— DCR Studio (Dabgarwad Cha Raja)"
    )
    html_body = f"""
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#2a080c;color:#fff7e6;border-radius:14px;border:1px solid #d4af37;">
      <h2 style="color:#ffd873;margin:0 0 8px;">DCR Studio</h2>
      <p style="font-size:13px;color:#f5d58e;margin:0 0 20px;">ડબગરવાડ ચા રાજા • Password Reset</p>
      <p style="font-size:14px;line-height:1.6;">Namaste,<br/>Click the button below to reset your password for <strong>{to_email}</strong>:</p>
      <div style="margin:24px 0;">
        <a href="{reset_link}" style="display:inline-block;padding:12px 24px;background:#f5c542;color:#2a080c;text-decoration:none;font-weight:bold;border-radius:10px;">
          Reset Password
        </a>
      </div>
      <p style="font-size:12px;color:#e5cfa0;line-height:1.5;">
        If the button doesn't work, copy &amp; paste this link into your browser:<br/>
        <span style="word-break:break-all;color:#ffd873;">{reset_link}</span>
      </p>
      <p style="font-size:11px;color:#bfa67a;margin-top:24px;">If you did not request this reset, you can safely ignore this email.</p>
    </div>
    """
    msg.set_content(plain_text)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=context, timeout=20) as server:
        server.login(gmail_user, gmail_app_password)
        server.send_message(msg)


@router.post("/api/auth/forgot-password")
@limiter.limit("5/15minute")
async def forgot_password(request: Request, payload: ForgotPasswordRequest) -> dict[str, Any]:
    """Strictly allow password reset emails ONLY for registered Supabase Auth accounts."""
    target_email = payload.email.strip().lower()
    if "@" not in target_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address.",
        )

    settings = get_settings()
    if not settings.gmail_user or not settings.gmail_app_password:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gmail SMTP is not configured. Add GMAIL_USER and GMAIL_APP_PASSWORD in backend/.env (or Render env vars).",
        )

    sb = get_supabase()
    try:
        users_resp = sb.auth.admin.list_users()
        user_list = users_resp if isinstance(users_resp, list) else getattr(users_resp, "users", []) or []
        is_registered = any(
            (getattr(u, "email", "") or "").strip().lower() == target_email
            for u in user_list
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not verify account email right now. Please try again.",
        )

    if not is_registered:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This email is not registered in DCR Studio.",
        )

    redirect_url = f"{settings.frontend_url}/reset-password"
    try:
        link_resp = sb.auth.admin.generate_link(
            {
                "type": "recovery",
                "email": target_email,
                "options": {"redirect_to": redirect_url},
            }
        )
        props = getattr(link_resp, "properties", None)
        action_link = getattr(props, "action_link", None) or (
            props.get("action_link") if isinstance(props, dict) else None
        )
        if not action_link:
            raise ValueError("Missing recovery action_link from Supabase.")
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not generate password reset link from Supabase.",
        )

    try:
        _send_reset_email_via_gmail(
            to_email=target_email,
            reset_link=action_link,
            gmail_user=settings.gmail_user,
            gmail_app_password=settings.gmail_app_password,
        )
    except smtplib.SMTPAuthenticationError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gmail login failed. Check GMAIL_USER and 16-character GMAIL_APP_PASSWORD.",
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to send reset email via Gmail SMTP.",
        )

    return {"sent": True, "email": target_email}
