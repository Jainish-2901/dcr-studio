"""DCR Studio FastAPI entry point with strict CORS, security, and clean error handling."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.config import get_settings
from app.routers import (
    auth_rate_limit,
    birthdays,
    guests,
    profile,
    reminders,
    templates,
    uploads,
    visits,
)
from app.security import limiter

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("dcr-studio")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Fail fast with clear error messages if any required env var is missing
    settings = get_settings()
    logger.info("DCR Studio backend started (env=%s, frontend=%s)", settings.environment, settings.frontend_url)
    yield
    logger.info("DCR Studio backend shutting down")


settings = get_settings()

app = FastAPI(
    title="DCR Studio API",
    description="Backend API for Dabgarwad Cha Raja (Ganpati Festival, Ahmedabad) Poster Studio",
    version="1.0.0",
    lifespan=lifespan,
)

# Attach slowapi limiter & GZip compression for faster mobile API responses
app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)
app.add_middleware(GZipMiddleware, minimum_size=500)

# Strict CORS: allow only FRONTEND_URL (and localhost in development). Never wildcard '*' with credentials.
allowed_origins = [settings.frontend_url]
if settings.environment != "production":
    for dev_origin in (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
    ):
        if dev_origin not in allowed_origins:
            allowed_origins.append(dev_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Cron-Secret"],
)


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={
            "detail": "Too many requests. Please wait a moment and try again.",
        },
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "detail": "An unexpected server error occurred. Please try again.",
        },
    )


# Register routers
app.include_router(auth_rate_limit.router)
app.include_router(profile.router)
app.include_router(uploads.router)
app.include_router(guests.router)
app.include_router(templates.router)
app.include_router(visits.router)
app.include_router(birthdays.router)
app.include_router(reminders.router)
