"""Smoke tests for Ichnois waitlist API and Turso/SQLite schema migrations."""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
import turso  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_waitlist.db"
    monkeypatch.setenv("SQLITE_DB_PATH", str(db_file))
    monkeypatch.setenv("WAITLIST_RATE_LIMIT_MAX", "20")
    monkeypatch.delenv("TURSO_DATABASE_URL", raising=False)
    monkeypatch.delenv("TURSO_AUTH_TOKEN", raising=False)
    main.reset_rate_limiter()
    turso.init_db()
    with TestClient(main.app) as tc:
        yield tc


def test_health(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_valid_phone_and_message_persist(client: TestClient) -> None:
    msg = "A" * 280
    resp = client.post(
        "/api/waitlist",
        json={
            "email": "Dev@Example.com",
            "wants_to_connect": True,
            "name": "Alex Rivera",
            "social_handles": "@alexrivera",
            "phone": "  +91 (98765) 432-10  ",
            "message": f"  {msg}  ",
        },
    )
    assert resp.status_code == 200
    assert resp.json()["ok"] is True

    row = turso.fetch_signup("dev@example.com")
    assert row is not None
    assert row["wants_to_connect"] is True
    assert row["phone"] == "+91 (98765) 432-10"
    assert row["message"] == msg


def test_message_over_280_returns_422(client: TestClient) -> None:
    resp = client.post(
        "/api/waitlist",
        json={
            "email": "too-long@example.com",
            "wants_to_connect": True,
            "message": "x" * 281,
        },
    )
    assert resp.status_code == 422


def test_invalid_phone_returns_422(client: TestClient) -> None:
    resp = client.post(
        "/api/waitlist",
        json={
            "email": "bad-phone@example.com",
            "wants_to_connect": True,
            "phone": "call-me-now",
        },
    )
    assert resp.status_code == 422


def test_empty_or_omitted_phone_and_message_succeed(client: TestClient) -> None:
    r1 = client.post(
        "/api/waitlist",
        json={
            "email": "omitted@example.com",
            "wants_to_connect": True,
        },
    )
    assert r1.status_code == 200
    row1 = turso.fetch_signup("omitted@example.com")
    assert row1 is not None
    assert row1["phone"] is None
    assert row1["message"] is None

    r2 = client.post(
        "/api/waitlist",
        json={
            "email": "blank@example.com",
            "wants_to_connect": True,
            "phone": "   ",
            "message": "   ",
        },
    )
    assert r2.status_code == 200
    row2 = turso.fetch_signup("blank@example.com")
    assert row2 is not None
    assert row2["phone"] is None
    assert row2["message"] is None


def test_upsert_preserves_existing_phone_and_message(client: TestClient) -> None:
    client.post(
        "/api/waitlist",
        json={
            "email": "keep@example.com",
            "wants_to_connect": True,
            "phone": "+1 555-0100",
            "message": "First note",
        },
    )
    client.post(
        "/api/waitlist",
        json={
            "email": "keep@example.com",
            "wants_to_connect": True,
            "phone": "",
            "message": None,
        },
    )
    row = turso.fetch_signup("keep@example.com")
    assert row is not None
    assert row["phone"] == "+1 555-0100"
    assert row["message"] == "First note"


def test_not_connecting_stores_null_optional_fields(client: TestClient) -> None:
    resp = client.post(
        "/api/waitlist",
        json={
            "email": "solo@example.com",
            "wants_to_connect": False,
            "phone": "+91 98765 43210",
            "message": "Should be ignored",
        },
    )
    assert resp.status_code == 200
    row = turso.fetch_signup("solo@example.com")
    assert row is not None
    assert row["phone"] is None
    assert row["message"] is None


def test_migration_upgrades_legacy_table_without_losing_rows(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    legacy_db = tmp_path / "legacy.db"
    monkeypatch.setenv("SQLITE_DB_PATH", str(legacy_db))
    monkeypatch.delenv("TURSO_DATABASE_URL", raising=False)
    monkeypatch.delenv("TURSO_AUTH_TOKEN", raising=False)

    with sqlite3.connect(str(legacy_db)) as conn:
        conn.execute(
            """
            CREATE TABLE waitlist_signups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                wants_to_connect INTEGER NOT NULL DEFAULT 0,
                name TEXT,
                social_handles TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "INSERT INTO waitlist_signups (email, wants_to_connect, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            ("legacy@example.com", 1, "Legacy User", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"),
        )
        conn.commit()

    # Running init_db twice confirms idempotency (duplicate column errors safely ignored)
    turso.init_db()
    turso.init_db()

    row = turso.fetch_signup("legacy@example.com")
    assert row is not None
    assert row["name"] == "Legacy User"
    assert row["phone"] is None
    assert row["message"] is None


def test_rate_limit_blocks_excessive_requests(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("WAITLIST_RATE_LIMIT_MAX", "2")
    monkeypatch.setenv("WAITLIST_RATE_LIMIT_WINDOW_SEC", "60")
    main.reset_rate_limiter()

    for i in range(2):
        r = client.post("/api/waitlist", json={"email": f"user{i}@example.com"})
        assert r.status_code == 200

    blocked = client.post("/api/waitlist", json={"email": "user3@example.com"})
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
