"""Health check, auth login (username or email), and rate-limit helper endpoints."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.security import limiter
from app.services.supabase_client import get_supabase

router = APIRouter(tags=["health"])


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=1, max_length=200, description="Email or username")
    password: str = Field(..., min_length=1, max_length=200)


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
