"""FastAPI backend for the Ichnois waitlist."""

from __future__ import annotations

import os
import re
import time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, field_validator, model_validator

from turso import init_db, upsert_signup

load_dotenv(Path(__file__).resolve().parent / ".env")

PHONE_ALLOWED_RE = re.compile(r"^[0-9+\-() ]+$")
MAX_PHONE_LEN = 20
MAX_MESSAGE_LEN = 280
MAX_TRACKED_IPS = 5000

_ip_buckets: dict[str, deque[float]] = {}


def reset_rate_limiter() -> None:
    """Clear in-memory rate limit buckets (used by tests)."""
    _ip_buckets.clear()


def _get_client_ip(request: Request) -> str:
    cf_ip = request.headers.get("cf-connecting-ip")
    if cf_ip:
        return cf_ip.strip()
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    return request.client.host if request.client else "unknown"


def _enforce_rate_limit(request: Request) -> None:
    max_requests = int(os.getenv("WAITLIST_RATE_LIMIT_MAX", "5"))
    window_sec = int(os.getenv("WAITLIST_RATE_LIMIT_WINDOW_SEC", "600"))
    if max_requests <= 0 or window_sec <= 0:
        return

    now = time.monotonic()
    ip = _get_client_ip(request)
    bucket = _ip_buckets.setdefault(ip, deque())

    while bucket and now - bucket[0] >= window_sec:
        bucket.popleft()

    if len(bucket) >= max_requests:
        retry_after = max(1, int(window_sec - (now - bucket[0])) + 1)
        raise HTTPException(
            status_code=429,
            detail="Too many waitlist requests. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    bucket.append(now)

    if len(_ip_buckets) > MAX_TRACKED_IPS:
        stale = [k for k, v in _ip_buckets.items() if not v or now - v[-1] >= window_sec]
        for k in stale:
            _ip_buckets.pop(k, None)


class WaitlistRequest(BaseModel):
    email: EmailStr
    wants_to_connect: bool = False
    name: Optional[str] = None
    social_handles: Optional[str] = None
    phone: Optional[str] = None
    message: Optional[str] = None

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        if len(cleaned) > 120:
            raise ValueError("Name must be 120 characters or fewer.")
        return cleaned

    @field_validator("social_handles", mode="before")
    @classmethod
    def clean_social(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        if len(cleaned) > 200:
            raise ValueError("Social handles must be 200 characters or fewer.")
        return cleaned

    @field_validator("phone", mode="before")
    @classmethod
    def clean_phone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        if len(cleaned) > MAX_PHONE_LEN:
            raise ValueError(f"Mobile number must be {MAX_PHONE_LEN} characters or fewer.")
        if not PHONE_ALLOWED_RE.match(cleaned):
            raise ValueError("Mobile number may only contain digits, +, -, spaces, and parentheses.")
        return cleaned

    @field_validator("message", mode="before")
    @classmethod
    def clean_message(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        if not cleaned:
            return None
        if len(cleaned) > MAX_MESSAGE_LEN:
            raise ValueError(f"Message must be {MAX_MESSAGE_LEN} characters or fewer.")
        return cleaned

    @model_validator(mode="after")
    def drop_optional_when_not_connecting(self) -> "WaitlistRequest":
        if not self.wants_to_connect:
            self.name = None
            self.social_handles = None
            self.phone = None
            self.message = None
        return self


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Ichnois Waitlist API", version="1.0.0", lifespan=lifespan)

raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,https://ichnois.com",
)
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/waitlist")
def join_waitlist(payload: WaitlistRequest, request: Request) -> dict[str, object]:
    _enforce_rate_limit(request)
    saved = upsert_signup(
        email=str(payload.email),
        wants_to_connect=payload.wants_to_connect,
        name=payload.name,
        social_handles=payload.social_handles,
        phone=payload.phone,
        message=payload.message,
    )
    return {
        "ok": True,
        "status": "joined",
        "email": saved["email"],
    }
