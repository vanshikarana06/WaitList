"""FastAPI backend for the Ichnois waitlist."""

from __future__ import annotations

import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, field_validator, model_validator

from turso import init_db, upsert_signup

load_dotenv(Path(__file__).resolve().parent / ".env")

PHONE_ALLOWED_RE = re.compile(r"^[0-9+\-() ]+$")
MAX_PHONE_LEN = 20
MAX_MESSAGE_LEN = 280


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
def join_waitlist(payload: WaitlistRequest) -> dict[str, object]:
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
