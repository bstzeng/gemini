"""
Project Everest 8848.86 — Optional FastAPI Cross-Device Sync & Account Backend (Q68, Q79)
Static frontend in pages/everest-8848/ runs completely standalone via IndexedDB on GitHub Pages
(gemini.bstzeng.cc), and can optionally connect to this FastAPI service when self-hosted with Docker.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

try:
    from fastapi import Cookie, Depends, FastAPI, HTTPException, Response
    from pydantic import BaseModel, Field
except ImportError:  # Allow importing module metadata without FastAPI installed locally
    FastAPI = None  # type: ignore

DB_PATH = Path(os.getenv("EVEREST_DB_PATH", "./everest_sync.db"))
SECRET_KEY = os.getenv("EVEREST_SECRET_KEY", "dev-only-change-in-production")


def init_db(db_path: Path = DB_PATH) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                is_admin INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                csrf_token TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id)
            );
            CREATE TABLE IF NOT EXISTS saves (
                user_id INTEGER NOT NULL,
                slot_id TEXT NOT NULL,
                schema_version INTEGER NOT NULL,
                revision INTEGER NOT NULL,
                payload_json TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                PRIMARY KEY (user_id, slot_id),
                FOREIGN KEY(user_id) REFERENCES users(id)
            );
            """
        )


def hash_password(password: str, salt: Optional[str] = None) -> str:
    salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, expected = stored.split("$", 1)
        return hmac.compare_digest(hash_password(password, salt), stored)
    except ValueError:
        return False


if FastAPI is not None:
    app = FastAPI(title="Project Everest 8848.86 Sync API", version="1.0.0")
    init_db()

    class AuthPayload(BaseModel):
        username: str = Field(min_length=3, max_length=32)
        password: str = Field(min_length=8, max_length=128)

    class SavePayload(BaseModel):
        schemaVersion: int = 1
        revision: int = 1
        data: Dict[str, Any]

    def get_current_user(session_token: Optional[str] = Cookie(default=None)) -> Dict[str, Any]:
        if not session_token:
            raise HTTPException(status_code=401, detail="Not authenticated")
        with sqlite3.connect(DB_PATH) as conn:
            row = conn.execute(
                "SELECT u.id, u.username, u.is_admin FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
                (session_token,),
            ).fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="Invalid session")
        return {"id": row[0], "username": row[1], "is_admin": bool(row[2])}

    @app.get("/api/health")
    def health() -> Dict[str, Any]:
        return {"status": "ok", "service": "everest-8848-api", "time": datetime.now(timezone.utc).isoformat()}

    @app.post("/api/auth/register")
    def register(body: AuthPayload) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        try:
            with sqlite3.connect(DB_PATH) as conn:
                conn.execute(
                    "INSERT INTO users(username, password_hash, created_at) VALUES (?, ?, ?)",
                    (body.username, hash_password(body.password), now),
                )
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail="Username already exists")
        return {"ok": True, "username": body.username}

    @app.post("/api/auth/login")
    def login(body: AuthPayload, response: Response) -> Dict[str, Any]:
        with sqlite3.connect(DB_PATH) as conn:
            row = conn.execute("SELECT id, password_hash FROM users WHERE username = ?", (body.username,)).fetchone()
            if not row or not verify_password(body.password, row[1]):
                raise HTTPException(status_code=401, detail="Invalid credentials")
            token = secrets.token_urlsafe(32)
            csrf = secrets.token_urlsafe(24)
            conn.execute(
                "INSERT INTO sessions(token, user_id, csrf_token, created_at) VALUES (?, ?, ?, ?)",
                (token, row[0], csrf, datetime.now(timezone.utc).isoformat()),
            )
        response.set_cookie("session_token", token, httponly=True, samesite="lax", secure=os.getenv("EVEREST_HTTPS", "0") == "1")
        return {"ok": True, "username": body.username, "csrfToken": csrf}

    @app.get("/api/saves")
    def list_saves(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        with sqlite3.connect(DB_PATH) as conn:
            rows = conn.execute(
                "SELECT slot_id, schema_version, revision, payload_json, updated_at FROM saves WHERE user_id = ?",
                (user["id"],),
            ).fetchall()
        return {
            "saves": [
                {"slotId": r[0], "schemaVersion": r[1], "revision": r[2], "data": json.loads(r[3]), "updatedAt": r[4]}
                for r in rows
            ]
        }

    @app.put("/api/saves/{slot_id}")
    def upsert_save(slot_id: str, body: SavePayload, user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with sqlite3.connect(DB_PATH) as conn:
            existing = conn.execute(
                "SELECT revision, payload_json, updated_at FROM saves WHERE user_id = ? AND slot_id = ?",
                (user["id"], slot_id),
            ).fetchone()
            if existing and existing[0] >= body.revision:
                return {
                    "status": "conflict",
                    "serverRevision": existing[0],
                    "serverData": json.loads(existing[1]),
                    "serverUpdatedAt": existing[2],
                }
            conn.execute(
                """
                INSERT INTO saves(user_id, slot_id, schema_version, revision, payload_json, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id, slot_id) DO UPDATE SET
                    schema_version=excluded.schema_version,
                    revision=excluded.revision,
                    payload_json=excluded.payload_json,
                    updated_at=excluded.updated_at
                """,
                (user["id"], slot_id, body.schemaVersion, body.revision, json.dumps(body.data), now),
            )
        return {"status": "ok", "slotId": slot_id, "revision": body.revision, "updatedAt": now}
