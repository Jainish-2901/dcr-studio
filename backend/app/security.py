"""Authentication (Supabase JWT), Cron secret check, and rate limiting."""

from __future__ import annotations

import hashlib
import hmac
import time
from typing import Any

import jwt
from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.config import get_settings

bearer_scheme = HTTPBearer(auto_error=False)

# Short in-memory cache of SHA-256(token) -> (payload, expires_at) to avoid redundant Auth API round-trips
_TOKEN_CACHE_TTL = 60.0
_token_cache: dict[str, tuple[dict[str, Any], float]] = {}


def get_rate_limit_key(request: Request) -> str:
    """Rate limit per authenticated user ID when available, else client IP."""
    user_id = getattr(request.state, "user_id", None)
    if user_id:
        return f"user:{user_id}"
    return get_remote_address(request)


limiter = Limiter(key_func=get_rate_limit_key, default_limits=["100/minute"])


def verify_supabase_jwt(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any]:
    """Verify Supabase JWT Bearer token on every protected endpoint."""
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token. Please sign in.",
        )

    token = credentials.credentials
    settings = get_settings()

    # Fast local verification when legacy HS256 SUPABASE_JWT_SECRET is configured
    if settings.supabase_jwt_secret:
        try:
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            sub = payload.get("sub")
            if not sub:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid token payload.",
                )
            request.state.user_id = str(sub)
            return payload
        except jwt.ExpiredSignatureError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired. Please sign in again.",
            )
        except jwt.InvalidTokenError:
            # Fall through to Supabase Auth verification (supports newer ES256/asymmetric keys)
            pass

    # Fallback: verify directly with Supabase Auth (with 60s hashed token cache for fast API responses)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    now = time.monotonic()
    cached = _token_cache.get(token_hash)
    if cached and cached[1] > now:
        cached_payload = cached[0]
        request.state.user_id = cached_payload["sub"]
        return cached_payload

    try:
        from app.services.supabase_client import get_supabase

        user_resp = get_supabase().auth.get_user(token)
        supa_user = getattr(user_resp, "user", None)
        if not supa_user or not getattr(supa_user, "id", None):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            )
        user_payload = {
            "sub": str(supa_user.id),
            "email": getattr(supa_user, "email", ""),
            "role": getattr(supa_user, "role", "authenticated"),
        }
        # Prune expired entries occasionally
        if len(_token_cache) > 500:
            _token_cache.clear()
        _token_cache[token_hash] = (user_payload, now + _TOKEN_CACHE_TTL)
        request.state.user_id = user_payload["sub"]
        return user_payload
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        )


def verify_cron_secret(
    x_cron_secret: str | None = Header(default=None, alias="X-Cron-Secret"),
) -> None:
    """Constant-time verification of X-Cron-Secret header."""
    settings = get_settings()
    if not x_cron_secret or not hmac.compare_digest(
        x_cron_secret.encode("utf-8"),
        settings.cron_secret.encode("utf-8"),
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: invalid or missing cron secret.",
        )
