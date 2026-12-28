"""Turso (libSQL HTTP Pipeline) storage layer with automatic local SQLite fallback."""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")

DEFAULT_SQLITE_PATH = Path(__file__).resolve().parent / "waitlist.db"

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS waitlist_signups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    wants_to_connect INTEGER NOT NULL DEFAULT 0,
    name TEXT,
    social_handles TEXT,
    phone TEXT,
    message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
)
"""

MIGRATION_ALTERS = (
    "ALTER TABLE waitlist_signups ADD COLUMN phone TEXT",
    "ALTER TABLE waitlist_signups ADD COLUMN message TEXT",
)

UPSERT_SQL = """
INSERT INTO waitlist_signups (
    email,
    wants_to_connect,
    name,
    social_handles,
    phone,
    message,
    created_at,
    updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(email) DO UPDATE SET
    wants_to_connect = MAX(waitlist_signups.wants_to_connect, excluded.wants_to_connect),
    name = COALESCE(NULLIF(excluded.name, ''), waitlist_signups.name),
    social_handles = COALESCE(NULLIF(excluded.social_handles, ''), waitlist_signups.social_handles),
    phone = COALESCE(NULLIF(excluded.phone, ''), waitlist_signups.phone),
    message = COALESCE(NULLIF(excluded.message, ''), waitlist_signups.message),
    updated_at = excluded.updated_at
"""


def _get_turso_config() -> tuple[str, str]:
    raw_url = os.getenv("TURSO_DATABASE_URL", "").strip()
    token = os.getenv("TURSO_AUTH_TOKEN", "").strip()
    if raw_url.startswith("libsql://"):
        raw_url = "https://" + raw_url[len("libsql://") :]
    return raw_url.rstrip("/"), token


def _use_turso() -> bool:
    url, token = _get_turso_config()
    return bool(url and token)


def _get_sqlite_path() -> Path:
    custom = os.getenv("SQLITE_DB_PATH", "").strip()
    return Path(custom) if custom else DEFAULT_SQLITE_PATH


def _is_duplicate_column_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "duplicate column" in msg or "already exists" in msg


def _turso_arg(value: Any) -> dict[str, Any]:
    if value is None:
        return {"type": "null"}
    if isinstance(value, bool):
        return {"type": "integer", "value": "1" if value else "0"}
    if isinstance(value, int):
        return {"type": "integer", "value": str(value)}
    return {"type": "text", "value": str(value)}


def _turso_execute(sql: str, params: Optional[list[Any]] = None) -> dict[str, Any]:
    base_url, token = _get_turso_config()
    endpoint = f"{base_url}/v2/pipeline"
    stmt: dict[str, Any] = {"sql": sql}
    if params:
        stmt["args"] = [_turso_arg(p) for p in params]

    payload = {
        "requests": [
            {"type": "execute", "stmt": stmt},
            {"type": "close"},
        ]
    }
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }

    with httpx.Client(timeout=10.0) as client:
        resp = client.post(endpoint, json=payload, headers=headers)
        resp.raise_for_status()
        data = resp.json()

    results = data.get("results", [])
    if results and results[0].get("type") == "error":
        err_msg = results[0].get("error", {}).get("message", "Turso query error")
        raise RuntimeError(err_msg)
    return data


def _sqlite_conn() -> sqlite3.Connection:
    db_path = _get_sqlite_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create table if missing and run safe idempotent migrations for phone/message."""
    if _use_turso():
        _turso_execute(CREATE_TABLE_SQL)
        for alter_sql in MIGRATION_ALTERS:
            try:
                _turso_execute(alter_sql)
            except Exception as exc:
                if not _is_duplicate_column_error(exc):
                    raise
        return

    with _sqlite_conn() as conn:
        conn.execute(CREATE_TABLE_SQL)
        for alter_sql in MIGRATION_ALTERS:
            try:
                conn.execute(alter_sql)
            except sqlite3.OperationalError as exc:
                if not _is_duplicate_column_error(exc):
                    raise
        conn.commit()


def upsert_signup(
    email: str,
    wants_to_connect: bool,
    name: Optional[str] = None,
    social_handles: Optional[str] = None,
    phone: Optional[str] = None,
    message: Optional[str] = None,
) -> dict[str, Any]:
    """Insert or update a waitlist signup while preserving existing non-empty optional fields."""
    now_iso = datetime.now(timezone.utc).isoformat()
    connect_int = 1 if wants_to_connect else 0
    params = [
        email,
        connect_int,
        name,
        social_handles,
        phone,
        message,
        now_iso,
        now_iso,
    ]

    if _use_turso():
        _turso_execute(UPSERT_SQL, params)
    else:
        with _sqlite_conn() as conn:
            conn.execute(UPSERT_SQL, params)
            conn.commit()

    return {
        "email": email,
        "wants_to_connect": bool(wants_to_connect),
        "name": name,
        "social_handles": social_handles,
        "phone": phone,
        "message": message,
        "updated_at": now_iso,
    }


def fetch_signup(email: str) -> Optional[dict[str, Any]]:
    """Fetch a single signup row by email (primarily for verification & tests)."""
    query = "SELECT email, wants_to_connect, name, social_handles, phone, message, created_at, updated_at FROM waitlist_signups WHERE email = ?"
    if _use_turso():
        data = _turso_execute(query, [email])
        result = data.get("results", [{}])[0].get("response", {}).get("result", {})
        cols = [c["name"] for c in result.get("cols", [])]
        rows = result.get("rows", [])
        if not rows:
            return None
        parsed: dict[str, Any] = {}
        for col, cell in zip(cols, rows[0]):
            parsed[col] = None if cell.get("type") == "null" else cell.get("value")
        if "wants_to_connect" in parsed and parsed["wants_to_connect"] is not None:
            parsed["wants_to_connect"] = bool(int(parsed["wants_to_connect"]))
        return parsed

    with _sqlite_conn() as conn:
        row = conn.execute(query, (email,)).fetchone()
        if not row:
            return None
        return {
            "email": row["email"],
            "wants_to_connect": bool(row["wants_to_connect"]),
            "name": row["name"],
            "social_handles": row["social_handles"],
            "phone": row["phone"],
            "message": row["message"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }
