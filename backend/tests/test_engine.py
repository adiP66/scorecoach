"""Unit and API tests for Sure ScoreCoach backend."""

from __future__ import annotations

from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.engine import analyze_profile, compute_emi, next_statement_and_shield_dates
from app.main import app
from app.schemas import AnalyzeRequest, CreditCardInput, GuardrailToggles, HomeLoanInput, LoanInput, ThinFileInput


def test_statement_date_clamping_february_and_rollover():
    stmt, shield = next_statement_and_shield_dates(31, date(2026, 2, 10))
    assert stmt == date(2026, 2, 28)
    assert shield == date(2026, 2, 23)

    stmt_roll, shield_roll = next_statement_and_shield_dates(5, date(2026, 12, 21))
    assert stmt_roll == date(2027, 1, 5)
    assert shield_roll == date(2026, 12, 31)


def test_allocator_prioritizes_over_30_cards_before_home_loan():
    req = AnalyzeRequest(
        mode="cardholder",
        current_score=712,
        extra_budget_inr=60_000,
        reference_date=date(2026, 12, 21),
        cards=[
            CreditCardInput(name="Card A", credit_limit=100_000, current_balance=50_000, statement_day=28, apr_pct=42.0),
            CreditCardInput(name="Card B", credit_limit=100_000, current_balance=5_000, statement_day=15, apr_pct=36.0),
        ],
        home_loan=HomeLoanInput(outstanding_principal=4_500_000, current_rate_pct=8.85, remaining_tenure_years=20),
    )
    res = analyze_profile(req)
    assert res.allocation.allocated_to_cards_inr == 55_000.0
    assert res.allocation.allocated_to_home_loan_inr == 5_000.0
    assert res.post_plan_overall_utilization_pct == 0.0
    assert res.score_projection is not None
    assert res.score_projection.signal_tone == "positive"
    assert res.score_projection.signal_label == "Strong Positive Signal"
    assert res.score_projection.points_to_next_tier == 38


def test_zero_budget_and_overlimit_card_edge_case():
    req = AnalyzeRequest(
        mode="cardholder",
        current_score=670,
        extra_budget_inr=0,
        reference_date=date(2026, 12, 21),
        cards=[
            CreditCardInput(name="Maxed Card", credit_limit=50_000, current_balance=60_000, statement_day=10, apr_pct=42.0)
        ],
        guardrails=GuardrailToggles(paying_minimum_due_only=True, simulate_close_oldest_card=True, planned_new_inquiries=2),
    )
    res = analyze_profile(req)
    assert res.overall_utilization_pct == 120.0
    assert res.allocation.allocated_to_cards_inr == 0.0
    codes = {a.code for a in res.guardrail_alerts}
    assert {"per_card_over_30", "minimum_due_trap", "close_oldest_card_risk", "hard_inquiry_cooldown"} <= codes


def test_zero_cards_cardholder_does_not_crash():
    req = AnalyzeRequest(mode="cardholder", current_score=720, cards=[], extra_budget_inr=10_000)
    res = analyze_profile(req)
    assert res.overall_utilization_pct == 0.0
    assert res.card_plans == []
    assert any(a.code == "no_cards_entered" for a in res.guardrail_alerts)


def test_thin_file_builder_plan():
    req = AnalyzeRequest(
        mode="thin_file",
        extra_budget_inr=5_000,
        thin_file=ThinFileInput(starter_fd_inr=10_000, target_months=12, has_bnpl_only=True),
    )
    res = analyze_profile(req)
    assert res.thin_file_plan is not None
    assert res.thin_file_plan.recommended_credit_limit_inr == 9_000.0
    assert res.thin_file_plan.max_monthly_spend_inr == 900.0
    assert len(res.thin_file_plan.milestones) == 4


def test_emi_formula_sanity():
    emi = compute_emi(5_000_000, 8.5, 20)
    assert 43_000 < emi < 43_500


def test_fastapi_endpoints_and_funnel_tracking(tmp_path, monkeypatch):
    monkeypatch.setenv("SCORECOACH_DB_PATH", str(tmp_path / "test_events.db"))
    with TestClient(app) as client:
        assert client.get("/health").json() == {"status": "ok"}

        presets = client.get("/api/presets").json()
        assert len(presets) == 3

        analyze_resp = client.post("/api/analyze", json=presets[0]["payload"])
        assert analyze_resp.status_code == 200
        body = analyze_resp.json()
        assert body["score_projection"]["current_score"] == 712
        assert body["score_projection"]["signal_tone"] == "negative"
        assert body["score_projection"]["signal_label"] == "Score Drag Flagged"
        assert body["allocation"]["allocated_to_cards_inr"] == 25000.0

        ics_resp = client.post(
            "/api/reminder",
            json={
                "card_name": "HDFC Millennia",
                "paydown_amount_inr": 25000,
                "statement_day": 18,
                "reference_date": "2026-12-21",
            },
        )
        assert ics_resp.status_code == 200
        assert "BEGIN:VCALENDAR" in ics_resp.text
        assert "INR 25,000" in ics_resp.text

        ev1 = client.post(
            "/api/events",
            json={"session_id": "sess_abc123", "event_name": "landing_viewed", "variant": "B_emi_savings"},
        )
        ev2 = client.post(
            "/api/events",
            json={"session_id": "sess_abc123", "event_name": "sure_bridge_clicked", "variant": "B_emi_savings"},
        )
        assert ev1.status_code == 200 and ev2.status_code == 200

        funnel = client.get("/api/funnel").json()
        b_stats = next(v for v in funnel["variants"] if v["variant"] == "B_emi_savings")
        assert b_stats["sessions"] == 1
        assert b_stats["converted_sessions"] == 1
        assert b_stats["conversion_rate_pct"] == 100.0


def test_coach_endpoint_deterministic_fallback(monkeypatch):
    for key in ("OPENROUTER_API_KEY", "GROQ_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        monkeypatch.delenv(key, raising=False)
    with TestClient(app) as client:
        presets = client.get("/api/presets").json()
        resp = client.post(
            "/api/coach",
            json={
                "profile": presets[0]["payload"],
                "question": "Draft my rate reduction request for HDFC",
                "intent": "draft_bank_email",
            },
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["used_live_llm"] is False
        assert data["provider"] == "fallback"
        assert "Internal Home Loan Rate Spread Conversion" in data["reply"]

        # Multi-turn history schema is accepted cleanly
        follow_up = client.post(
            "/api/coach",
            json={
                "profile": presets[0]["payload"],
                "question": "Can you make it shorter?",
                "intent": "custom",
                "history": [
                    {"role": "user", "content": "Draft my rate reduction request for HDFC"},
                    {"role": "assistant", "content": data["reply"]},
                ],
            },
        )
        assert follow_up.status_code == 200


def _build_minimal_text_pdf(text_lines: list[str]) -> bytes:
    """Create a tiny valid uncompressed PDF containing readable text for pypdf tests."""
    escaped = [line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") for line in text_lines]
    ops = ["BT", "/F1 11 Tf", "50 750 Td", "14 TL"]
    for idx, line in enumerate(escaped):
        ops.append(f"({line}) Tj" if idx == 0 else f"T* ({line}) Tj")
    ops.append("ET")
    stream_bytes = "\n".join(ops).encode("latin-1")

    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        (
            b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n"
        ),
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        f"5 0 obj << /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1")
        + stream_bytes
        + b"\nendstream\nendobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    out.extend(
        f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1")
    )
    return bytes(out)


def test_crif_sandbox_pull_requires_consent_and_hydrates_profile():
    with TestClient(app) as client:
        denied = client.post(
            "/api/crif/pull",
            json={
                "full_name": "Aditya Test",
                "pan": "ABCDE1234N",
                "mobile": "9876543210",
                "consent_accepted": False,
            },
        )
        assert denied.status_code == 400

        ok = client.post(
            "/api/crif/pull",
            json={
                "full_name": "Aditya Test",
                "pan": "ABCDE1234N",
                "mobile": "9876543210",
                "consent_accepted": True,
            },
        )
        assert ok.status_code == 200
        body = ok.json()
        assert body["source_mode"] == "crif_sandbox"
        assert body["score_model"] == "PERFORM CONSUMER 2.0"
        assert body["score"] == 742
        assert len(body["tradelines"]) == 3
        assert body["hydrated_profile"]["current_score"] == 742


def test_crif_pdf_upload_extracts_score_and_tradelines():
    pdf_bytes = _build_minimal_text_pdf(
        [
            "CRIF HIGH MARK CREDIT REPORT",
            "PERFORM CONSUMER 2.0 SCORE: 738",
            "CREDIT CARD Lender: HDFC Bank Credit Limit: 150,000 Current Balance: 54,000 Date Reported: 2026-12-10",
            "HOUSING LOAN Lender: SBI Home Loans Current Balance: 4,200,000 Date Reported: 2026-12-01",
            "Inquiries (90 Days): 1",
        ]
    )
    with TestClient(app) as client:
        resp = client.post(
            "/api/crif/parse-pdf",
            files={"file": ("crif_report.pdf", pdf_bytes, "application/pdf")},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["source_mode"] == "crif_pdf_parsed"
        assert data["score"] == 738
        assert data["inquiries_last_90d"] == 1
        assert len(data["hydrated_profile"]["cards"]) == 1
        assert data["hydrated_profile"]["cards"][0]["current_balance"] == 54000.0
        assert data["hydrated_profile"]["home_loan"]["outstanding_principal"] == 4200000.0


def test_loans_credit_mix_and_dpd_penalty():
    from app.schemas import LoanInput

    req = AnalyzeRequest(
        mode="cardholder",
        current_score=720,
        extra_budget_inr=10_000,
        cards=[CreditCardInput(name="HDFC", credit_limit=100_000, current_balance=20_000, statement_day=18, apr_pct=40.0)],
        loans=[
            LoanInput(
                name="SBI Home Loan",
                loan_type="home",
                is_secured=True,
                outstanding_principal=3_000_000,
                interest_rate_pct=8.5,
                monthly_emi_inr=26_000,
                remaining_tenure_months=180,
                dpd_status="on_time",
            ),
            LoanInput(
                name="HDFC Personal Loan",
                loan_type="personal",
                is_secured=False,
                outstanding_principal=250_000,
                interest_rate_pct=15.0,
                monthly_emi_inr=8_500,
                remaining_tenure_months=36,
                dpd_status="dpd_30",
            ),
        ],
    )
    res = analyze_profile(req)
    assert res.loan_health is not None
    assert res.loan_health.credit_mix_label == "Balanced Mix"
    assert res.loan_health.secured_count == 1
    assert res.loan_health.unsecured_count == 1
    assert res.loan_health.any_dpd_flagged is True
    assert any(a.code == "loan_dpd_30" for a in res.guardrail_alerts)
    assert res.score_projection is not None
    assert res.score_projection.signal_tone == "negative"
    assert res.score_projection.signal_label == "Score Drag Flagged"
    assert any("30+ DPD" in d for d in res.score_projection.drivers)


def test_crif_b2c_report_schema_and_credit_limit_priority():
    pdf_bytes = _build_minimal_text_pdf(
        [
            "CONSUMER CREDIT REPORT",
            "PERFORM CONSUMER 2.2   300-900   762   C",
            "1 Account Type: Credit Card Credit Grantor: DEMO BANK LTD Account #: XXXX1234 As on: 15/12/2026",
            "Disbd Amt/High Credit: 84,200 Credit Limit: 1,20,000 Current Balance: 78,000 Status: Active Overdue Amt: 0",
            "2 Account Type: Two-Wheeler",
            "Loan Credit Grantor: DEMO AUTO FIN Account #: LN024736 As on: 30/11/2026",
            "Disbd Amt/High Credit: 83,350 Current Balance: 60,784 Status: Active Overdue Amt: 0",
            "Closed",
            "3 Account Type: Gold Loan Credit Grantor: DEMO CO-OP BANK Account #: 10071807 As on: 30/09/2021",
            "Disbd Amt/High Credit: 1,75,000 Current Balance: 0 Closed Date: 17/09/2021 Status: Closed",
            "Inquiries in last 2 years",
            "N/A",
            "-END OF REPORT-",
            "Appendix CRIF SCORE (S) PERFORM-Consumer",
        ]
    )
    with TestClient(app) as client:
        resp = client.post(
            "/api/crif/parse-pdf",
            files={"file": ("b2c_demo.pdf", pdf_bytes, "application/pdf")},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["score"] == 762
        assert body["inquiries_last_90d"] == 0
        assert len(body["tradelines"]) == 3
        assert body["hydrated_profile"]["cards"][0]["credit_limit"] == 120000.0
        assert len(body["hydrated_profile"]["loans"]) == 1
        assert body["hydrated_profile"]["loans"][0]["loan_type"] == "auto"
        assert body["hydrated_profile"]["loans"][0]["is_secured"] is True


def test_regression_fixes_high_score_secured_flag_funnel_crif_and_upload_cap(tmp_path, monkeypatch):
    from app.schemas import LoanInput

    # 1. High score (880) preserves factual 800+ tier without synthetic drop or fake +pts
    high_req = AnalyzeRequest(
        mode="cardholder",
        current_score=880,
        extra_budget_inr=10_000,
        cards=[CreditCardInput(name="HDFC", credit_limit=200_000, current_balance=10_000, statement_day=18, apr_pct=40.0)],
    )
    high_res = analyze_profile(high_req)
    assert high_res.score_projection is not None
    assert high_res.score_projection.current_score == 880
    assert high_res.score_projection.points_to_next_tier == 0
    assert high_res.score_projection.signal_tone == "positive"

    # 2. Explicit is_secured=False on home loan is respected
    loan_req = AnalyzeRequest(
        mode="cardholder",
        current_score=740,
        extra_budget_inr=0,
        cards=[],
        loans=[
            LoanInput(
                name="Custom Loan",
                loan_type="home",
                is_secured=False,
                outstanding_principal=500_000,
                interest_rate_pct=9.0,
                monthly_emi_inr=10_000,
                remaining_tenure_months=60,
                dpd_status="on_time",
            )
        ],
    )
    loan_res = analyze_profile(loan_req)
    assert loan_res.loan_health is not None
    assert loan_res.loan_health.secured_count == 0
    assert loan_res.loan_health.unsecured_count == 1

    # 3. CRIF tenure conversion + historical DPD detection with Overdue=0
    pdf_bytes = _build_minimal_text_pdf(
        [
            "CONSUMER CREDIT REPORT",
            "PERFORM CONSUMER 2.0 SCORE: 745",
            "1 Account Type: Housing Loan Credit Grantor: SBI Account #: 123456 As on: 15/12/2026",
            "Sanctioned Amt: 2,500,000 Current Balance: 2,000,000 Tenure (month): 120 Status: Active Overdue Amt: 0",
            "Payment History: 000 030 000",
        ]
    )
    monkeypatch.setenv("SCORECOACH_DB_PATH", str(tmp_path / "funnel_reg.db"))
    with TestClient(app) as client:
        parsed = client.post(
            "/api/crif/parse-pdf",
            files={"file": ("hist.pdf", pdf_bytes, "application/pdf")},
        )
        assert parsed.status_code == 200
        pdata = parsed.json()
        assert pdata["hydrated_profile"]["home_loan"]["remaining_tenure_years"] == 10
        assert pdata["hydrated_profile"]["loans"][0]["dpd_status"] == "dpd_30"
        assert "Historical" in pdata["tradelines"][0]["dpd_status"]

        # 4. Funnel steps include CRIF & AI chat events
        funnel = client.get("/api/funnel").json()
        step_names = {s["step"] for s in funnel["steps"]}
        assert {"crif_pull", "crif_pdf_uploaded", "ai_chat_opened"} <= step_names

        # 5. Oversized PDF (>10 MB) rejected cleanly with 400
        big = client.post(
            "/api/crif/parse-pdf",
            files={"file": ("huge.pdf", b"%PDF-" + b"0" * (10 * 1024 * 1024 + 10), "application/pdf")},
        )
        assert big.status_code == 400


def test_context_aware_inquiry_guardrail():
    base_cards = [
        CreditCardInput(name="HDFC", credit_limit=100_000, current_balance=50_000, statement_day=18, apr_pct=42.0),
    ]

    def _run(budget: float, inquiries: int, *, loan_soon: bool = False, dpd: bool = False):
        loans = (
            [
                LoanInput(
                    name="PL",
                    loan_type="personal",
                    is_secured=False,
                    outstanding_principal=100_000,
                    interest_rate_pct=14.0,
                    remaining_tenure_months=24,
                    monthly_emi_inr=4_802,
                    dpd_status="dpd_30" if dpd else "on_time",
                )
            ]
            if dpd
            else []
        )
        req = AnalyzeRequest(
            mode="cardholder",
            current_score=712,
            extra_budget_inr=budget,
            reference_date=date(2026, 12, 24),
            cards=base_cards,
            loans=loans,
            guardrails=GuardrailToggles(planned_new_inquiries=inquiries, applying_for_loan_soon=loan_soon),
        )
        return analyze_profile(req)

    # 1 inquiry with 0% projected util -> calm info note with 1–9% tip
    r1 = _run(50_000, 1)
    a1 = next(a for a in r1.guardrail_alerts if a.code == "hard_inquiry_safe_window")
    assert a1.severity == "info"
    assert "1–9%" in a1.recommendation

    # 2 inquiries with 0% projected util -> info note advising ~90 day spacing
    r2 = _run(50_000, 2)
    a2 = next(a for a in r2.guardrail_alerts if a.code == "hard_inquiry_safe_window")
    assert a2.severity == "info"
    assert "90 days" in a2.recommendation

    # 1 inquiry with 20% projected util (<=30% floor) -> info note nudging <10%
    r20 = _run(30_000, 1)
    assert r20.post_plan_overall_utilization_pct == 20.0
    a20 = next(a for a in r20.guardrail_alerts if a.code == "hard_inquiry_safe_window")
    assert a20.severity == "info"
    assert "below 10%" in a20.recommendation

    # 3+ inquiries even at 0% util -> medium/high cooldown warning
    r3 = _run(50_000, 3)
    a3 = next(a for a in r3.guardrail_alerts if a.code == "hard_inquiry_cooldown")
    assert a3.severity in {"medium", "high"}

    # Applying for loan soon even at 0% util -> cooldown warning
    rl = _run(50_000, 1, loan_soon=True)
    al = next(a for a in rl.guardrail_alerts if a.code == "hard_inquiry_cooldown")
    assert al.severity == "medium"
    assert "loan" in al.impact_summary.lower()

    # Active 30+ DPD even at 0% util -> cooldown warning
    rd = _run(50_000, 1, dpd=True)
    ad = next(a for a in rd.guardrail_alerts if a.code == "hard_inquiry_cooldown")
    assert ad.severity == "medium"
    assert "dpd" in ad.impact_summary.lower()

    # Utilization still >30% -> cooldown warning referencing utilization
    rh = _run(0, 1)
    ah = next(a for a in rh.guardrail_alerts if a.code == "hard_inquiry_cooldown")
    assert ah.severity == "medium"
    assert "utilization" in ah.impact_summary.lower()


def test_pre_deploy_guards_and_midpoint_tier(tmp_path, monkeypatch):
    from fastapi import HTTPException
    from app.main import _COACH_HITS, _resolve_spa_file

    # 1. 3-signal behavior: inquiry cooldown -> Score Drag Flagged; safe window -> Positive Signal
    req = AnalyzeRequest(
        mode="cardholder",
        current_score=712,
        extra_budget_inr=114_000,
        reference_date=date(2026, 12, 24),
        cards=[
            CreditCardInput(name="HDFC Millennia", credit_limit=120_000, current_balance=78_000, statement_day=18, apr_pct=42.0),
            CreditCardInput(name="ICICI Amazon Pay", credit_limit=80_000, current_balance=36_000, statement_day=24, apr_pct=40.0),
        ],
        guardrails=GuardrailToggles(planned_new_inquiries=2, applying_for_loan_soon=True),
    )
    res = analyze_profile(req)
    assert res.score_projection is not None
    assert res.score_projection.current_tier.startswith("700–749")
    assert res.score_projection.signal_tone == "negative"
    assert res.score_projection.signal_label == "Score Drag Flagged"
    assert any("inquiry" in d.lower() for d in res.score_projection.drivers)

    safe_req = req.model_copy(
        update={"guardrails": GuardrailToggles(planned_new_inquiries=2, applying_for_loan_soon=False)}
    )
    safe_res = analyze_profile(safe_req)
    assert safe_res.score_projection is not None
    assert safe_res.score_projection.signal_tone == "positive"
    assert safe_res.score_projection.signal_label == "Positive Signal"

    # 2. SPA static resolver returns 404 for unknown /api/* paths and serves index.html for UI paths
    (tmp_path / "index.html").write_text("<html>ok</html>", encoding="utf-8")
    with pytest.raises(HTTPException) as exc:
        _resolve_spa_file(tmp_path, "api/does-not-exist")
    assert exc.value.status_code == 404
    assert _resolve_spa_file(tmp_path, "coach").path == tmp_path / "index.html"

    # 3. /api/coach enforces per-IP rate limit with HTTP 429
    for key in ("OPENROUTER_API_KEY", "GROQ_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("COACH_RATE_LIMIT_PER_MIN", "2")
    monkeypatch.setenv("SCORECOACH_DB_PATH", str(tmp_path / "rl.db"))
    _COACH_HITS.clear()
    with TestClient(app) as client:
        payload = {"profile": req.model_dump(mode="json"), "question": "Quick check", "intent": "custom"}
        headers = {"X-Forwarded-For": "203.0.113.10"}
        assert client.post("/api/coach", json=payload, headers=headers).status_code == 200
        assert client.post("/api/coach", json=payload, headers=headers).status_code == 200
        blocked = client.post("/api/coach", json=payload, headers=headers)
        assert blocked.status_code == 429
        # Different client IP is not blocked
        assert client.post("/api/coach", json=payload, headers={"X-Forwarded-For": "203.0.113.11"}).status_code == 200
    _COACH_HITS.clear()


def test_google_calendar_url_generation():
    from urllib.parse import parse_qs, urlparse

    from app.ics import build_google_calendar_url

    req = AnalyzeRequest(
        mode="cardholder",
        current_score=712,
        extra_budget_inr=25_000,
        reference_date=date(2026, 12, 21),
        cards=[
            CreditCardInput(
                name="HDFC Millennia",
                credit_limit=120_000,
                current_balance=78_000,
                statement_day=18,
                apr_pct=42.0,
            ),
            CreditCardInput(
                name="Axis Ace",
                credit_limit=100_000,
                current_balance=5_000,
                statement_day=24,
                apr_pct=38.0,
            ),
        ],
    )
    res = analyze_profile(req)
    hdfc_url = res.card_plans[0].google_calendar_url
    parsed = urlparse(hdfc_url)
    assert parsed.scheme == "https"
    assert parsed.netloc == "calendar.google.com"
    assert parsed.path == "/calendar/render"
    qs = parse_qs(parsed.query)
    assert qs["action"] == ["TEMPLATE"]
    assert qs["ctz"] == ["Asia/Kolkata"]
    assert qs["dates"] == ["20270113T090000/20270113T093000"]
    assert "INR 42,000" in qs["text"][0]
    assert "HDFC Millennia" in qs["text"][0]

    # Zero-paydown card (<30% with 0 budget) falls back gracefully to <10% check copy
    zero_req = req.model_copy(update={"extra_budget_inr": 0, "cards": [req.cards[1]]})
    zero_res = analyze_profile(zero_req)
    axis_qs = parse_qs(urlparse(zero_res.card_plans[0].google_calendar_url).query)
    assert "under 10%" in axis_qs["text"][0]

    # Wrapper helper with explicit statement_day matches
    direct_url = build_google_calendar_url("HDFC Millennia", 42_000, 18, date(2026, 12, 21))
    assert direct_url == hdfc_url


def test_crif_pdf_caps_over_10_accounts_and_clamps_outliers():
    from app.crif import parse_crif_pdf_bytes

    lines = ["CONSUMER CREDIT REPORT", "PERFORM CONSUMER 2.2   300-900   748   C"]
    for i in range(1, 13):
        lines.append(
            f"{i} Account Type: Credit Card Credit Grantor: BANK {i} Account #: XXXX{1000+i} As on: 15/12/2026"
        )
        lines.append(
            f"Credit Limit: 1,00,000 Current Balance: 20,000 Status: Active Overdue Amt: 0"
        )
    lines.append("13 Account Type: Personal Loan Credit Grantor: FIN CORP Account #: LN9999 As on: 15/12/2026")
    lines.append(
        "Sanctioned Amt: 5,00,000 Current Balance: 3,00,000 Interest Rate: 99.5% Tenure: 999 Status: Active"
    )
    pdf_bytes = _build_minimal_text_pdf(lines)
    report = parse_crif_pdf_bytes(pdf_bytes)
    assert len(report.hydrated_profile.cards) == 10
    assert len(report.hydrated_profile.loans) == 1
    assert report.hydrated_profile.loans[0].interest_rate_pct == 60.0
    assert report.hydrated_profile.loans[0].remaining_tenure_months == 420
    assert any("first 10 active credit cards" in w for w in report.parse_warnings)

