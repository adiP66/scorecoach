"""Lightweight SQLite telemetry store for funnel conversion and A/B experiment counts."""

from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .schemas import EventCreate

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "scorecoach_events.db"

FUNNEL_STEPS = [
    "landing_viewed",
    "preset_clicked",
    "profile_submitted",
    "thin_file_selected",
    "crif_pull",
    "crif_pdf_uploaded",
    "simulator_adjusted",
    "guardrail_tested",
    "reminder_downloaded",
    "ai_chat_opened",
    "llm_coach_asked",
    "sure_bridge_clicked",
]


def get_db_path() -> Path:
    env_path = os.environ.get("SCORECOACH_DB_PATH")
    return Path(env_path) if env_path else DEFAULT_DB_PATH


def init_db(db_path: Path | None = None) -> None:
    path = db_path or get_db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS funnel_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                event_name TEXT NOT NULL,
                variant TEXT NOT NULL,
                metadata_json TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_funnel_event_name ON funnel_events(event_name)"
        )
        conn.commit()


def record_event(event: EventCreate, db_path: Path | None = None) -> int:
    path = db_path or get_db_path()
    init_db(path)
    ts = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(path) as conn:
        cur = conn.execute(
            """
            INSERT INTO funnel_events (session_id, event_name, variant, metadata_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (event.session_id, event.event_name, event.variant, event.metadata_json, ts),
        )
        conn.commit()
        return int(cur.lastrowid or 0)


def get_funnel_summary(db_path: Path | None = None) -> dict[str, Any]:
    path = db_path or get_db_path()
    init_db(path)
    with sqlite3.connect(path) as conn:
        conn.row_factory = sqlite3.Row
        step_rows = conn.execute(
            """
            SELECT event_name, COUNT(DISTINCT session_id) AS unique_sessions, COUNT(*) AS total_events
            FROM funnel_events
            GROUP BY event_name
            """
        ).fetchall()
        variant_rows = conn.execute(
            """
            SELECT variant,
                   COUNT(DISTINCT session_id) AS sessions,
                   COUNT(DISTINCT CASE WHEN event_name IN ('reminder_downloaded', 'sure_bridge_clicked') THEN session_id END) AS converted_sessions
            FROM funnel_events
            GROUP BY variant
            """
        ).fetchall()

    by_name = {r["event_name"]: {"unique_sessions": r["unique_sessions"], "total_events": r["total_events"]} for r in step_rows}
    steps = [
        {
            "step": step,
            "unique_sessions": by_name.get(step, {}).get("unique_sessions", 0),
            "total_events": by_name.get(step, {}).get("total_events", 0),
        }
        for step in FUNNEL_STEPS
    ]
    variants = []
    for r in variant_rows:
        sessions = r["sessions"] or 0
        converted = r["converted_sessions"] or 0
        rate = round((converted / sessions) * 100.0, 1) if sessions > 0 else 0.0
        variants.append(
            {
                "variant": r["variant"],
                "sessions": sessions,
                "converted_sessions": converted,
                "conversion_rate_pct": rate,
            }
        )

    return {"steps": steps, "variants": variants}
