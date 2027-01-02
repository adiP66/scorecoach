"""CRIF High Mark bureau adapter: live B2B hook, RBI-consent Sandbox pull, and real PDF parser."""

from __future__ import annotations

import hashlib
import io
import os
import re
from datetime import datetime, timezone
from typing import Optional

import httpx
import pdfplumber
from pypdf import PdfReader, PdfWriter

from .schemas import (
    AnalyzeRequest,
    CreditCardInput,
    CrifBureauReport,
    CrifPullRequest,
    CrifTradeline,
    GuardrailToggles,
    HomeLoanInput,
    LoanInput,
    ThinFileInput,
)

_COMPLIANCE_LIVE = (
    "Live CRIF High Mark B2B pull executed with explicit borrower consent logged under RBI CICRA 2005."
)
_COMPLIANCE_SANDBOX = (
    "CRIF Sandbox Mode: live bureau pulls require an RBI-Regulated Entity (Bank/NBFC) or approved LSP/TSP "
    "agreement + IP whitelisting with CRIF High Mark. Simulated tradelines follow CRIF PERFORM CONSUMER 2.0 schema."
)
_COMPLIANCE_PDF = (
    "Parsed locally from your uploaded CRIF High Mark PDF report in memory. Raw PDF bytes are never stored."
)


def _utc_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _parse_inr(raw: str) -> float:
    cleaned = re.sub(r"[^\d.]", "", raw)
    if not cleaned:
        return 0.0
    try:
        return float(cleaned)
    except ValueError:
        return 0.0


def _sandbox_persona_from_pan(pan: str) -> tuple[int, int, list[CrifTradeline], AnalyzeRequest]:
    """Deterministically pick a realistic Indian CRIF profile from PAN for reproducible demos."""
    upper = pan.upper()
    code = upper[3]  # 4th char in PAN or last char for easy override; P=Person normally
    tail = upper[-1]

    if tail in {"T", "Z"} or code == "T":
        # Thin-file / BNPL-only starter
        tradelines = [
            CrifTradeline(
                account_type="Consumer Loan (BNPL)",
                lender="Axio / PayLater Partner",
                account_number_masked="XXXX-9104",
                status="Active",
                sanctioned_or_limit_inr=15_000,
                current_balance_inr=2_500,
                dpd_status="000 / Clean",
                reported_date="2026-12-10",
            )
        ]
        profile = AnalyzeRequest(
            mode="thin_file",
            current_score=None,
            cards=[],
            extra_budget_inr=6_000,
            home_loan=None,
            guardrails=GuardrailToggles(has_unused_bnpl=True, applying_for_loan_soon=False),
            thin_file=ThinFileInput(starter_fd_inr=10_000, target_months=12, has_bnpl_only=True),
        )
        return 0, 1, tradelines, profile

    if tail in {"N", "P"}:
        # Near-prime home-loan borrower (742 -> crossing 750/775)
        tradelines = [
            CrifTradeline(
                account_type="Credit Card",
                lender="SBI Card",
                account_number_masked="XXXX-4418",
                status="Active",
                sanctioned_or_limit_inr=150_000,
                current_balance_inr=63_000,
                dpd_status="000 / Clean",
                reported_date="2026-12-15",
            ),
            CrifTradeline(
                account_type="Credit Card",
                lender="Axis Bank",
                account_number_masked="XXXX-8820",
                status="Active",
                sanctioned_or_limit_inr=150_000,
                current_balance_inr=12_000,
                dpd_status="000 / Clean",
                reported_date="2026-12-12",
            ),
            CrifTradeline(
                account_type="Housing Loan",
                lender="HDFC Ltd / Bank",
                account_number_masked="XXXX-3019",
                status="Active",
                sanctioned_or_limit_inr=5_200_000,
                current_balance_inr=4_500_000,
                dpd_status="000 / Clean",
                reported_date="2026-12-05",
            ),
        ]
        profile = AnalyzeRequest(
            mode="cardholder",
            current_score=742,
            extra_budget_inr=30_000,
            cards=[
                CreditCardInput(
                    name="SBI Card (XXXX-4418)",
                    credit_limit=150_000,
                    current_balance=63_000,
                    statement_day=18,
                    apr_pct=42,
                    is_oldest_card=True,
                    is_lifetime_free=True,
                ),
                CreditCardInput(
                    name="Axis Bank (XXXX-8820)",
                    credit_limit=150_000,
                    current_balance=12_000,
                    statement_day=24,
                    apr_pct=40,
                    is_oldest_card=False,
                    is_lifetime_free=True,
                ),
            ],
            home_loan=HomeLoanInput(
                outstanding_principal=4_500_000,
                current_rate_pct=8.85,
                remaining_tenure_years=20,
                conversion_fee_inr=3540,
            ),
            guardrails=GuardrailToggles(applying_for_loan_soon=True),
        )
        return 742, 1, tradelines, profile

    # Default realistic CRIF High-Util Cardholder + Home Loan
    tradelines = [
        CrifTradeline(
            account_type="Credit Card",
            lender="HDFC Bank",
            account_number_masked="XXXX-5192",
            status="Active",
            sanctioned_or_limit_inr=120_000,
            current_balance_inr=78_000,
            dpd_status="000 / Clean",
            reported_date="2026-12-14",
        ),
        CrifTradeline(
            account_type="Credit Card",
            lender="ICICI Bank",
            account_number_masked="XXXX-7741",
            status="Active",
            sanctioned_or_limit_inr=80_000,
            current_balance_inr=36_000,
            dpd_status="000 / Clean",
            reported_date="2026-12-11",
        ),
        CrifTradeline(
            account_type="Housing Loan",
            lender="SBI Home Loans",
            account_number_masked="XXXX-6083",
            status="Active",
            sanctioned_or_limit_inr=5_000_000,
            current_balance_inr=4_250_000,
            dpd_status="000 / Clean",
            reported_date="2026-12-03",
        ),
    ]
    profile = AnalyzeRequest(
        mode="cardholder",
        current_score=712,
        extra_budget_inr=25_000,
        cards=[
            CreditCardInput(
                name="HDFC Bank (XXXX-5192)",
                credit_limit=120_000,
                current_balance=78_000,
                statement_day=18,
                apr_pct=42,
                is_oldest_card=True,
                is_lifetime_free=True,
            ),
            CreditCardInput(
                name="ICICI Bank (XXXX-7741)",
                credit_limit=80_000,
                current_balance=36_000,
                statement_day=24,
                apr_pct=40,
                is_oldest_card=False,
                is_lifetime_free=True,
            ),
        ],
        home_loan=HomeLoanInput(
            outstanding_principal=4_250_000,
            current_rate_pct=8.95,
            remaining_tenure_years=18,
            conversion_fee_inr=3540,
        ),
        guardrails=GuardrailToggles(has_unused_bnpl=True, applying_for_loan_soon=True),
    )
    return 712, 2, tradelines, profile


async def pull_crif_bureau(req: CrifPullRequest) -> CrifBureauReport:
    """Execute a consent-gated CRIF B2B pull (live if configured, else CRIF Sandbox)."""
    if not req.consent_accepted:
        raise ValueError("Explicit borrower consent is mandatory under RBI CICRA 2005 before pulling CRIF data.")

    now_iso = _utc_iso()
    digest = hashlib.sha256(f"{req.pan.upper()}:{now_iso}".encode()).hexdigest()[:10].upper()
    report_id = f"CRIF-IN-{digest}"

    crif_url = os.environ.get("CRIF_API_URL", "").strip()
    crif_key = os.environ.get("CRIF_API_KEY", "").strip()

    if crif_url and crif_key:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                crif_url,
                headers={"Authorization": f"Bearer {crif_key}", "Content-Type": "application/json"},
                json={
                    "full_name": req.full_name,
                    "pan": req.pan.upper(),
                    "mobile": req.mobile,
                    "consent_flag": "Y",
                    "consent_timestamp": now_iso,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            raw_score = data.get("score")
            score_val = int(raw_score) if isinstance(raw_score, (int, float)) and 300 <= int(raw_score) <= 900 else None
            tradelines = [CrifTradeline(**t) for t in data.get("tradelines", [])]
            cards = [
                CreditCardInput(
                    name=(f"{t.lender} ({t.account_number_masked})"[:60] or f"Card {idx + 1}"),
                    credit_limit=min(max(t.sanctioned_or_limit_inr, 1000.0), 50_000_000.0),
                    current_balance=min(max(t.current_balance_inr, 0.0), 50_000_000.0),
                    statement_day=18,
                    apr_pct=40.0,
                    is_oldest_card=(idx == 0),
                    is_lifetime_free=True,
                )
                for idx, t in enumerate(t for t in tradelines if "card" in t.account_type.lower())
            ][:10]
            loans = [
                LoanInput(
                    name=(f"{t.lender} ({t.account_number_masked})"[:60] or "Loan"),
                    loan_type=_classify_loan_type(t.account_type)[0],  # type: ignore[arg-type]
                    is_secured=_classify_loan_type(t.account_type)[1],
                    outstanding_principal=min(
                        max(t.current_balance_inr if t.current_balance_inr > 0 else t.sanctioned_or_limit_inr, 0.0),
                        500_000_000.0,
                    ),
                    interest_rate_pct=8.85 if _classify_loan_type(t.account_type)[0] == "home" else 12.5,
                    monthly_emi_inr=0.0,
                    remaining_tenure_months=180 if _classify_loan_type(t.account_type)[0] == "home" else 36,
                    dpd_status=(
                        "dpd_60_plus"
                        if "60" in t.dpd_status
                        else ("dpd_30" if "30" in t.dpd_status or "overdue" in t.dpd_status.lower() else "on_time")
                    ),  # type: ignore[arg-type]
                )
                for t in tradelines
                if t.status.lower() != "closed"
                and any(k in t.account_type.lower() for k in ("loan", "overdraft", "bnpl"))
            ][:10]
            loan_tl = next((t for t in tradelines if "housing" in t.account_type.lower() or "home" in t.account_type.lower()), None)
            has_accounts = bool(cards or loans)
            hydrated = AnalyzeRequest(
                mode="cardholder" if has_accounts else "thin_file",
                current_score=score_val if (has_accounts and score_val) else (715 if has_accounts else None),
                cards=cards,
                loans=loans,
                extra_budget_inr=25_000,
                home_loan=(
                    HomeLoanInput(
                        outstanding_principal=min(max(loan_tl.current_balance_inr, 100_000.0), 500_000_000.0),
                        current_rate_pct=8.85,
                        remaining_tenure_years=20,
                        conversion_fee_inr=3540,
                    )
                    if loan_tl and loan_tl.current_balance_inr >= 100_000
                    else None
                ),
            )
            return CrifBureauReport(
                source_mode="crif_live_b2b",
                bureau_name="CRIF High Mark",
                score_model="PERFORM CONSUMER 2.0",
                score=score_val,
                report_id=str(data.get("report_id") or report_id),
                pulled_at_iso=now_iso,
                consent_timestamp_iso=now_iso,
                inquiries_last_90d=int(data.get("inquiries_last_90d", 0)),
                tradelines=tradelines,
                hydrated_profile=hydrated,
                compliance_note=_COMPLIANCE_LIVE,
            )

    score_val, inquiries, tradelines, hydrated = _sandbox_persona_from_pan(req.pan)
    return CrifBureauReport(
        source_mode="crif_sandbox",
        bureau_name="CRIF High Mark (Sandbox)",
        score_model="PERFORM CONSUMER 2.0",
        score=score_val if score_val >= 300 else None,
        report_id=report_id,
        pulled_at_iso=now_iso,
        consent_timestamp_iso=now_iso,
        inquiries_last_90d=inquiries,
        tradelines=tradelines,
        hydrated_profile=hydrated,
        compliance_note=_COMPLIANCE_SANDBOX,
    )


def _extract_pdf_text(pdf_bytes: bytes, password: Optional[str] = None) -> str:
    """Decrypt (incl. AES-128/256 via cryptography) and extract layout-preserving text."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    decrypted_bytes = pdf_bytes

    if reader.is_encrypted:
        unlocked = False
        # Some CRIF PDFs carry owner-only restrictions readable with an empty user password.
        if reader.decrypt("") > 0:
            unlocked = True
        elif password:
            if reader.decrypt(password) > 0:
                unlocked = True
            else:
                raise ValueError("Incorrect PDF password for CRIF report.")
        else:
            raise ValueError(
                "PDF is password-protected (usually PAN, DOB, or Name+DOB). Enter the PDF password and retry."
            )
        if unlocked:
            writer = PdfWriter()
            for page in reader.pages:
                writer.add_page(page)
            buf = io.BytesIO()
            writer.write(buf)
            decrypted_bytes = buf.getvalue()

    chunks: list[str] = []
    try:
        with pdfplumber.open(io.BytesIO(decrypted_bytes)) as pdf:
            for page in pdf.pages:
                txt = page.extract_text(layout=True) or page.extract_text() or ""
                cleaned = "\n".join(line.rstrip() for line in txt.splitlines() if line.strip())
                if cleaned:
                    chunks.append(cleaned)
    except Exception:
        chunks = []

    if not chunks:
        fallback_reader = PdfReader(io.BytesIO(decrypted_bytes))
        chunks = [
            "\n".join(line.rstrip() for line in (page.extract_text() or "").splitlines() if line.strip())
            for page in fallback_reader.pages
        ]

    return "\n".join(chunks)


def _classify_loan_type(acct_type: str) -> tuple[str, bool]:
    low = acct_type.lower()
    if "housing" in low or "home" in low or "property" in low:
        return "home", True
    if "auto" in low or "car" in low or "wheeler" in low or "vehicle" in low:
        return "auto", True
    if "gold" in low:
        return "gold", True
    if "education" in low:
        return "education", False
    if "bnpl" in low or "consumer" in low or "paylater" in low:
        return "bnpl", False
    return "personal", False


def _detect_dpd_from_snippet(snippet: str) -> tuple[str, str]:
    overdue_m = re.search(
        r"(?:Overdue\s*(?:Amt|Amount)?|Amount\s*Overdue)\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+)",
        snippet,
        re.IGNORECASE,
    )
    overdue_val = _parse_inr(overdue_m.group(1)) if overdue_m else 0.0

    # Exclude comma-formatted rupee amounts (e.g. 300,000 / 10,200) and plain 4-digit years.
    dpd_60 = re.search(
        r"(?<![,\d])(?:06[0-9]|0[7-9][0-9]|[1-9][0-9]{2}|SUB|DBT|LSS|LOSS|SMA-2)(?![,\d])",
        snippet,
    )
    dpd_30 = re.search(
        r"(?<![,\d])(?:03[0-9]|04[0-9]|05[0-9]|SMA-1)(?![,\d])",
        snippet,
    )
    # Avoid matching score numbers or plain years as DPD unless overdue or payment-history section exists
    if overdue_val > 0 and dpd_60:
        return "dpd_60_plus", "60+ DPD / Overdue"
    if overdue_val > 0 and dpd_30:
        return "dpd_30", "30+ DPD / Overdue"
    if overdue_val > 0:
        return "dpd_30", f"Overdue ₹{overdue_val:,.0f}"

    # Check historical payment-history/DPD rows (e.g., "Payment History: 000 030 000" or "DPD: 060")
    hist_m = re.search(
        r"(?:Payment\s*History|DPD\s*History|Asset\s*Classification|DPD)\s*[:\-]?\s*([^\n]{3,160})",
        snippet,
        re.IGNORECASE,
    )
    if hist_m:
        hist_line = hist_m.group(1)
        if re.search(r"(?<![,\d])(?:06[0-9]|0[7-9][0-9]|[1-9][0-9]{2}|SUB|DBT|LSS|LOSS|SMA-2)(?![,\d])", hist_line):
            return "dpd_60_plus", "60+ DPD (Historical)"
        if re.search(r"(?<![,\d])(?:03[0-9]|04[0-9]|05[0-9]|SMA-1)(?![,\d])", hist_line):
            return "dpd_30", "30+ DPD (Historical)"
    return "on_time", "000 / Clean"


def parse_crif_pdf_bytes(pdf_bytes: bytes, password: Optional[str] = None) -> CrifBureauReport:
    """Parse an uploaded CRIF High Mark consumer credit report PDF (incl. live AES-encrypted reports)."""
    full_text = _extract_pdf_text(pdf_bytes, password=password)
    if not full_text.strip():
        raise ValueError("Could not extract readable text from PDF (scanned image PDFs are not supported yet).")

    warnings: list[str] = []

    # Strip Appendix / Disclaimer / End-of-report sections before parsing tradelines & inquiries
    report_body = re.split(
        r"\bAppendix\b|\-END\s+OF\s+REPORT\-",
        full_text,
        maxsplit=1,
        flags=re.IGNORECASE,
    )[0]

    # 1. Extract 3-digit CRIF PERFORM CONSUMER / High Mark score
    score: Optional[int] = None
    score_patterns = [
        r"\bSCORE\s*[:\-]\s*\n?\s*(?<![\-/])([3-8][0-9]{2}|900)(?![\-/,0-9])\b",
        r"\bSCORE\s*[:\-][\s\S]{0,200}?(?<![\-/0-9])([3-8][0-9]{2}|900)(?![\-/,0-9])\b",
        r"PERFORM[\s\-]+CONSUMER[\s\S]{0,180}?(?<![\-/0-9])([3-8][0-9]{2}|900)(?![\-/,0-9])\b",
        r"CRIF\s+(?:HIGH\s+MARK\s+)?SCORE[\s\S]{0,80}?(?<![\-/0-9])([3-8][0-9]{2}|900)(?![\-/,0-9])\b",
    ]
    for pat in score_patterns:
        for score_match in re.finditer(pat, report_body, re.IGNORECASE):
            candidate = int(score_match.group(1))
            if 300 <= candidate <= 900:
                score = candidate
                break
        if score is not None:
            break
    if score is None:
        warnings.append("Could not auto-detect CRIF 3-digit score; defaulted profile score to 715 for simulation.")

    # 2. Split into tradeline blocks using real CRIF headers (fallback to simple type headers)
    tradelines: list[CrifTradeline] = []
    cards: list[CreditCardInput] = []
    loans: list[LoanInput] = []
    home_loan: Optional[HomeLoanInput] = None

    acct_type_re = (
        r"(?:CREDIT\s+CARD|HOUSING\s+LOAN|HOME\s+LOAN|PERSONAL\s+LOAN|AUTO\s+LOAN(?:\s*\(PERSONAL\))?|"
        r"CAR\s+LOAN|TWO[\-\s]WHEELER\s*\n?\s*LOAN|EDUCATION\s+LOAN|GOLD\s+LOAN|CONSUMER\s*\n?\s*LOAN|"
        r"BUSINESS\s+LOAN|OVERDRAFT|LOAN\s+AGAINST\s+PROPERTY)"
    )

    tradeline_section = re.split(
        r"Inquiries\s+in\s+last\s+\d+\s+years|(?:CREDIT\s+)?INQUIR(?:Y|IES)\s+(?:DETAILS|INFORMATION|SUMMARY)",
        report_body,
        maxsplit=1,
        flags=re.IGNORECASE,
    )[0]

    candidate_blocks: list[tuple[str, str]] = []

    if re.search(r"(?:^|\n|\s)(?:\d+\s+)?ACCOUNT\s+TYPE\s*:", tradeline_section, flags=re.IGNORECASE):
        real_crif_splits = re.split(
            r"(?=(?:(?:\b\d+\s+)?ACCOUNT\s+TYPE\s*:|ACCT\s+TYPE\s*:))",
            tradeline_section,
            flags=re.IGNORECASE,
        )
        for blk in real_crif_splits[1:]:
            chunk = blk[:2200]
            type_m = re.search(
                rf"(?:ACCOUNT\s+TYPE|ACCT\s+TYPE)\s*[:\-]?\s*({acct_type_re}|[A-Za-z /-]+?)(?=\s*(?:CREDIT\s+GRANTOR|LENDER|ACCOUNT\s*[#Nn]|$))",
                chunk,
                re.IGNORECASE,
            )
            if not type_m:
                type_m = re.search(rf"\b({acct_type_re})\b(?!s)", chunk, re.IGNORECASE)
            if not type_m:
                continue
            raw_type = re.sub(r"\s+", " ", type_m.group(1)).strip().title()
            if len(raw_type) > 40:
                raw_type = raw_type[:40]
            candidate_blocks.append((raw_type, chunk))
    elif re.search(r"ACCOUNT\s+(?:INFORMATION|DETAILS)", tradeline_section, flags=re.IGNORECASE):
        real_crif_splits = re.split(r"(?=ACCOUNT\s+(?:INFORMATION|DETAILS))", tradeline_section, flags=re.IGNORECASE)
        for blk in real_crif_splits[1:]:
            chunk = blk[:2000]
            type_m = re.search(rf"\b({acct_type_re})\b(?!s)", chunk, re.IGNORECASE)
            if not type_m:
                continue
            raw_type = re.sub(r"\s+", " ", type_m.group(1)).strip().title()
            candidate_blocks.append((raw_type, chunk))

    if not candidate_blocks:
        _hdr = rf"\b(?:{acct_type_re})\b(?!s)"
        block_pattern = re.compile(
            rf"({_hdr})([\s\S]{{1,900}}?)(?=(?:{_hdr}|$))",
            re.IGNORECASE,
        )
        for match in block_pattern.finditer(tradeline_section):
            acct_type = re.sub(r"\s+", " ", match.group(1)).title()
            candidate_blocks.append((acct_type, match.group(2)))

    for idx, (acct_type, snippet) in enumerate(candidate_blocks):
        credit_limit_m = re.search(
            r"Credit\s*Limit\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
            snippet,
            re.IGNORECASE,
        )
        limit_m = credit_limit_m or re.search(
            r"(?:Sanctioned\s*(?:Amt|Amount)|Disbd\s*Amt(?:\s*/\s*High\s*Credit)?|High\s*Credit|"
            r"Disbursed\s*(?:Amt|Amount)|Original\s*Amount)\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
            snippet,
            re.IGNORECASE,
        )
        bal_m = re.search(
            r"(?:Current\s*(?:Bal|Balance)|Outstanding(?:\s*Balance)?)\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
            snippet,
            re.IGNORECASE,
        )
        emi_m = re.search(
            r"(?:InstlAmt(?:/Freq)?|Installment\s*(?:Amt|Amount)|Instl\s*Amt|EMI)\s*[:\-]?\s*(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
            snippet,
            re.IGNORECASE,
        )
        rate_m = re.search(r"Interest\s*Rate\s*[:\-]?\s*([\d.]+)\s*%", snippet, re.IGNORECASE)
        tenure_m = re.search(r"Tenure\s*(?:\(month\))?\s*[:\-]?\s*(\d+)", snippet, re.IGNORECASE)

        lender_m = re.search(
            r"(?:Credit\s*Grantor|Lender|Member\s*Name|Bank\s*Name|Institution)\s*[:\-]?\s*"
            r"([\s\S]{2,90}?)(?=\s*(?:Account\s*[#Nn]|Acct\s*No|Account\s*Type|Lender\s*Type|As\s*on|Date\s*Reported|$))",
            snippet,
            re.IGNORECASE,
        )
        if not lender_m:
            lender_m = re.search(
                r"(?:Bank)\s*[:\-]\s*([A-Za-z0-9 &./'-]{2,42})",
                snippet,
                re.IGNORECASE,
            )

        acct_num_m = re.search(
            r"(?:Account\s*#|Account\s*(?:Number|No\.?)|Acct\s*No\.?)\s*[:\-]?\s*([X*0-9A-Za-z\-]{4,24})",
            snippet,
            re.IGNORECASE,
        )
        date_m = re.search(
            r"(?:As\s*on|Date\s*Reported|Reported\s*On|Last\s*Reported)\s*[:\-]?\s*([0-9]{2,4}[-/][0-9]{2}[-/][0-9]{2,4})",
            snippet,
            re.IGNORECASE,
        )
        closed_date_m = re.search(
            r"(?:Closed\s*Date|Date\s*Closed)\s*[:\-]?\s*([0-9]{2,4}[-/][0-9]{2}[-/][0-9]{2,4})",
            snippet,
            re.IGNORECASE,
        )

        limit_val = _parse_inr(limit_m.group(1)) if limit_m else 0.0
        bal_val = _parse_inr(bal_m.group(1)) if bal_m else 0.0
        emi_val = _parse_inr(emi_m.group(1)) if emi_m else 0.0
        rate_val = float(rate_m.group(1)) if rate_m else None
        tenure_val = int(tenure_m.group(1)) if tenure_m else None

        lender_name = re.sub(r"\s+", " ", lender_m.group(1)).strip() if lender_m else f"Lender {idx + 1}"
        lender_name = re.split(
            r"\s{2,}|\b(?:Account|Acct|Current|Credit|Status|Date|Disbursed|Disbd|Ownership|Inquiry|Lender\s*Type)\b",
            lender_name,
            maxsplit=1,
            flags=re.IGNORECASE,
        )[0].strip() or f"Lender {idx + 1}"
        reported_date = date_m.group(1) if date_m else None

        masked_acct = f"XXXX-{1000 + idx:04d}"
        if acct_num_m:
            raw_num = acct_num_m.group(1).strip()
            tail = re.sub(r"[^0-9A-Za-z]", "", raw_num)[-4:]
            if tail:
                masked_acct = f"XXXX-{tail}"

        # Explicit "Status: Active" overrides trailing sidebar "Closed" label from adjacent tradeline.
        explicit_active = bool(re.search(r"(?:Account\s*)?Status\s*[:\-]?\s*(?:Active|Open)\b", snippet, re.IGNORECASE))
        explicit_closed = bool(
            closed_date_m
            or re.search(r"(?:Account\s*)?Status\s*[:\-]?\s*(?:Closed|Settled|Written[\s\-]?Off)\b", snippet, re.IGNORECASE)
        )
        is_closed = explicit_closed or (not explicit_active and bool(re.search(r"\bClosed\b", snippet, re.IGNORECASE)))
        status = "Closed" if is_closed else "Active"
        dpd_code, dpd_label = _detect_dpd_from_snippet(snippet)

        # Skip empty header noise blocks
        if limit_val == 0 and bal_val == 0 and lender_name.startswith("Lender ") and not reported_date:
            continue

        tradelines.append(
            CrifTradeline(
                account_type=acct_type,
                lender=lender_name,
                account_number_masked=masked_acct,
                status=status,
                sanctioned_or_limit_inr=limit_val,
                current_balance_inr=bal_val,
                dpd_status=dpd_label,
                reported_date=reported_date,
            )
        )

        if not is_closed and "card" in acct_type.lower() and limit_val > 0:
            if len(cards) >= 10:
                if not any("first 10 active credit cards" in w for w in warnings):
                    warnings.append("PDF contained >10 active credit cards; loaded the first 10 active credit cards.")
                continue
            cards.append(
                CreditCardInput(
                    name=(lender_name[:40] or f"Card {len(cards) + 1}"),
                    credit_limit=min(max(limit_val, 1.0), 50_000_000.0),
                    current_balance=min(max(bal_val, 0.0), 50_000_000.0),
                    statement_day=18,
                    apr_pct=40.0,
                    is_oldest_card=(len(cards) == 0),
                    is_lifetime_free=True,
                )
            )
        elif not is_closed and ("loan" in acct_type.lower() or "overdraft" in acct_type.lower() or "bnpl" in acct_type.lower()):
            loan_type, is_sec = _classify_loan_type(acct_type)
            if len(loans) < 10:
                safe_rate = (
                    min(max(rate_val, 0.0), 60.0)
                    if rate_val is not None
                    else (8.85 if loan_type == "home" else 12.5)
                )
                safe_tenure = (
                    min(max(tenure_val, 0), 420)
                    if tenure_val is not None
                    else (180 if loan_type == "home" else 36)
                )
                loans.append(
                    LoanInput(
                        name=(lender_name[:40] or f"Loan {len(loans) + 1}"),
                        loan_type=loan_type,  # type: ignore[arg-type]
                        is_secured=is_sec,
                        outstanding_principal=min(max(bal_val if bal_val > 0 else limit_val, 0.0), 500_000_000.0),
                        interest_rate_pct=safe_rate,
                        monthly_emi_inr=min(max(emi_val, 0.0), 10_000_000.0),
                        remaining_tenure_months=safe_tenure,
                        dpd_status=dpd_code,  # type: ignore[arg-type]
                    )
                )
            elif not any("first 10 active loans" in w for w in warnings):
                warnings.append("PDF contained >10 active loans; loaded the first 10 active loans.")
            if loan_type == "home" and home_loan is None:
                principal = min(max(bal_val if bal_val >= 100_000 else max(limit_val, 100_000.0), 1.0), 500_000_000.0)
                if principal >= 100_000:
                    derived_years = (
                        max(1, min(35, round(tenure_val / 12)))
                        if tenure_val is not None and tenure_val > 0
                        else 20
                    )
                    hl_rate = min(max(rate_val, 0.1), 25.0) if rate_val is not None and rate_val > 0 else 8.85
                    home_loan = HomeLoanInput(
                        outstanding_principal=principal,
                        current_rate_pct=hl_rate,
                        remaining_tenure_years=derived_years,
                        conversion_fee_inr=3540,
                    )

    inq_m = re.search(
        r"(?:Inquiries\s*(?:\(90\s*Days\)|last\s*90\s*days)?|Total\s*Inquiries)\s*[:\-]?\s*(\d+)",
        report_body,
        re.IGNORECASE,
    )
    if inq_m:
        inquiries = int(inq_m.group(1))
    else:
        inq_sec = re.search(
            r"(?:Inquiries\s+in\s+last\s+\d+\s+years|(?:CREDIT\s+)?INQUIR(?:Y|IES)\s+(?:DETAILS|INFORMATION|SUMMARY))([\s\S]{0,2500})",
            report_body,
            re.IGNORECASE,
        )
        inquiries = len(re.findall(r"\b[0-9]{2}[-/][0-9]{2}[-/][0-9]{4}\b", inq_sec.group(1))) if inq_sec else 0

    if not tradelines:
        warnings.append(
            "No standard CRIF Credit Card / Loan blocks matched this PDF layout. "
            "Some CRIF High Mark versions use heavily formatted tables — enter balances manually if needed."
        )

    mode = "cardholder" if (cards or loans) else "thin_file"
    hydrated = AnalyzeRequest(
        mode=mode,
        current_score=score if (mode == "cardholder" and score) else (715 if mode == "cardholder" else None),
        cards=cards,
        loans=loans,
        extra_budget_inr=25_000 if cards else 5_000,
        home_loan=home_loan,
        guardrails=GuardrailToggles(applying_for_loan_soon=False),
        thin_file=ThinFileInput(),
    )

    now_iso = _utc_iso()
    digest = hashlib.sha256(pdf_bytes).hexdigest()[:10].upper()
    return CrifBureauReport(
        source_mode="crif_pdf_parsed",
        bureau_name="CRIF High Mark (Uploaded PDF)",
        score_model="PERFORM CONSUMER 2.0",
        score=score,
        report_id=f"CRIF-PDF-{digest}",
        pulled_at_iso=now_iso,
        consent_timestamp_iso=now_iso,
        inquiries_last_90d=inquiries,
        tradelines=tradelines,
        hydrated_profile=hydrated,
        compliance_note=_COMPLIANCE_PDF,
        parse_warnings=warnings,
    )

