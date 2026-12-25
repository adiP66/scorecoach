"""Generate RFC 5545 .ics calendar reminders for pre-reporting card paydowns."""

from __future__ import annotations

from datetime import date, datetime, timezone
from uuid import uuid4

from .engine import next_statement_and_shield_dates


def build_paydown_ics(
    card_name: str,
    paydown_amount_inr: float,
    statement_day: int,
    ref_date: date | None = None,
) -> tuple[str, str]:
    """Return (filename, ics_content) reminding user 5 days before statement reporting."""
    today = ref_date or date.today()
    stmt_date, shield_date = next_statement_and_shield_dates(statement_day, today)
    dt_start = shield_date.strftime("%Y%m%d")
    dt_stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    uid = f"{uuid4()}@scorecoach.sure"

    clean_name = "".join(ch if ch.isalnum() or ch in (" ", "-", "_") else "" for ch in card_name).strip() or "Card"
    amount_str = f"INR {paydown_amount_inr:,.0f}"
    summary = f"ScoreCoach: Pay {amount_str} on {clean_name} before reporting"
    description = (
        f"Pre-statement utilization shield for {clean_name}. "
        f"Pay {amount_str} today so reported utilization stays low ahead of your "
        f"{stmt_date.strftime('%d %b %Y')} statement / bank reporting window."
    )

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//ScoreCoach//Utilization Shield//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"DTSTAMP:{dt_stamp}",
        f"DTSTART;VALUE=DATE:{dt_start}",
        f"SUMMARY:{summary}",
        f"DESCRIPTION:{description}",
        "BEGIN:VALARM",
        "TRIGGER:-PT9H",
        "ACTION:DISPLAY",
        f"DESCRIPTION:{summary}",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    slug = clean_name.lower().replace(" ", "_")
    filename = f"scorecoach_shield_{slug}_{dt_start}.ics"
    return filename, "\r\n".join(lines) + "\r\n"
