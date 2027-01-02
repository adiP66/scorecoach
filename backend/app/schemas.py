"""Pydantic request and response schemas for Sure ScoreCoach."""

from __future__ import annotations

from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field


class CreditCardInput(BaseModel):
    """Single credit card account snapshot provided by the user."""

    name: str = Field(..., min_length=1, max_length=60, examples=["HDFC Millennia"])
    credit_limit: float = Field(..., gt=0, le=50_000_000, description="Total sanctioned limit in INR")
    current_balance: float = Field(..., ge=0, le=50_000_000, description="Current outstanding spend in INR")
    statement_day: int = Field(15, ge=1, le=31, description="Day of month statement generates (1-31)")
    apr_pct: float = Field(40.0, ge=0, le=60, description="Annual interest rate if revolved (%)")
    min_due_inr: Optional[float] = Field(
        None, ge=0, le=50_000_000, description="Optional explicit minimum due; auto-estimated if omitted"
    )
    is_oldest_card: bool = Field(False, description="True if this is the user's oldest active credit line")
    is_lifetime_free: bool = Field(True, description="True if annual fee is zero / LTF")


class HomeLoanInput(BaseModel):
    """Legacy optional home loan input retained for backwards compatibility."""

    outstanding_principal: float = Field(..., gt=0, le=500_000_000, examples=[4_500_000])
    current_rate_pct: float = Field(..., gt=0, le=25, examples=[8.85])
    remaining_tenure_years: int = Field(..., ge=1, le=35, examples=[20])
    conversion_fee_inr: float = Field(3540.0, ge=0, le=100_000, description="Bank internal conversion fee incl. GST")


class LoanInput(BaseModel):
    """User-entered loan tradeline affecting credit mix, debt burden, and payment history."""

    name: str = Field(..., min_length=1, max_length=60, examples=["HDFC Personal Loan"])
    loan_type: Literal["home", "auto", "gold", "education", "personal", "bnpl"] = "personal"
    is_secured: bool = False
    outstanding_principal: float = Field(..., ge=0, le=500_000_000)
    interest_rate_pct: float = Field(10.5, ge=0, le=60)
    monthly_emi_inr: float = Field(0.0, ge=0, le=10_000_000)
    remaining_tenure_months: int = Field(24, ge=0, le=420)
    dpd_status: Literal["on_time", "dpd_30", "dpd_60_plus"] = "on_time"


class GuardrailToggles(BaseModel):
    """Interactive what-if toggles to prevent accidental CIBIL mistakes."""

    simulate_close_oldest_card: bool = False
    planned_new_inquiries: int = Field(0, ge=0, le=10)
    has_unused_bnpl: bool = False
    paying_minimum_due_only: bool = False
    applying_for_loan_soon: bool = True


class ThinFileInput(BaseModel):
    """Inputs for users with no credit card / thin credit file (0 -> 750 builder)."""

    starter_fd_inr: float = Field(5000.0, ge=2000, le=500_000)
    target_months: Literal[6, 12] = 12
    has_bnpl_only: bool = False


class AnalyzeRequest(BaseModel):
    """Unified simulation & action-plan request payload."""

    mode: Literal["cardholder", "thin_file"] = "cardholder"
    current_score: Optional[int] = Field(715, ge=300, le=900)
    cards: list[CreditCardInput] = Field(default_factory=list, max_length=10)
    loans: list[LoanInput] = Field(default_factory=list, max_length=10)
    extra_budget_inr: float = Field(20_000.0, ge=0, le=10_000_000)
    home_loan: Optional[HomeLoanInput] = None
    guardrails: GuardrailToggles = Field(default_factory=GuardrailToggles)
    thin_file: ThinFileInput = Field(default_factory=ThinFileInput)
    reference_date: Optional[date] = Field(None, description="Optional override for deterministic date testing")


class CardShieldPlan(BaseModel):
    """Per-card utilization status, pre-reporting date shield, and recommended payment."""

    name: str
    credit_limit: float
    current_balance: float
    utilization_pct: float
    status: Literal["optimal", "watch", "high_risk"]
    pay_to_under_30_inr: float
    pay_to_under_10_inr: float
    allocated_payment_inr: float
    post_payment_balance_inr: float
    post_payment_utilization_pct: float
    next_statement_date: date
    safe_paydown_date: date
    reporting_warning: str
    google_calendar_url: str = ""


class GuardrailAlert(BaseModel):
    """Concrete warning and safer alternative for a common CIBIL mistake."""

    code: str
    severity: Literal["high", "medium", "info"]
    title: str
    impact_summary: str
    recommendation: str


class ScoreProjection(BaseModel):
    """Factual score bracket status and directional driver outlook (no invented point deltas)."""

    current_score: int
    current_tier: str
    next_tier_target: int
    points_to_next_tier: int
    signal_label: Literal["Score Drag Flagged", "Positive Signal", "Strong Positive Signal"]
    signal_tone: Literal["positive", "negative"]
    drivers: list[str]
    disclaimer: str


class AllocationSummary(BaseModel):
    """How extra monthly cash is split between cards and home loan prepayment."""

    extra_budget_inr: float
    allocated_to_cards_inr: float
    allocated_to_home_loan_inr: float
    unallocated_cash_inr: float
    estimated_monthly_card_interest_saved_inr: float
    strategy_rationale: str


class HomeLoanBridge(BaseModel):
    """Connects projected CIBIL tier directly to Sure's existing-lender rate negotiation."""

    current_emi_inr: float
    target_rate_pct: float
    target_emi_inr: float
    monthly_emi_savings_inr: float
    lifetime_interest_saved_inr: float
    conversion_fee_inr: float
    fee_breakeven_months: Optional[int]
    negotiation_readiness: str
    tier_roadmap: list[dict[str, float | int | str]]


class ThinFileMilestone(BaseModel):
    """Step-by-step milestone for the 0 -> 750 thin-file credit builder path."""

    month_label: str
    title: str
    action: str
    target_utilization_pct: float


class ThinFilePlan(BaseModel):
    """Action plan for users without an existing credit card."""

    starter_fd_inr: float
    recommended_credit_limit_inr: float
    max_monthly_spend_inr: float
    projected_6mo_range: str
    projected_12mo_range: str
    milestones: list[ThinFileMilestone]
    avoid_list: list[str]


class LoanHealthSummary(BaseModel):
    """Credit mix, debt burden, and payment-history summary computed from user loans."""

    active_loan_count: int
    secured_count: int
    unsecured_count: int
    total_outstanding_inr: float
    total_monthly_emi_inr: float
    credit_mix_label: str
    any_dpd_flagged: bool
    insights: list[str]


class AnalyzeResponse(BaseModel):
    """Full ScoreCoach response driving Coach and AI Chat."""

    mode: Literal["cardholder", "thin_file"]
    overall_utilization_pct: float
    post_plan_overall_utilization_pct: float
    total_credit_limit_inr: float
    total_balance_inr: float
    card_plans: list[CardShieldPlan]
    allocation: AllocationSummary
    score_projection: Optional[ScoreProjection] = None
    guardrail_alerts: list[GuardrailAlert]
    loan_health: Optional[LoanHealthSummary] = None
    home_loan_bridge: Optional[HomeLoanBridge] = None
    thin_file_plan: Optional[ThinFilePlan] = None


class ReminderRequest(BaseModel):
    """Payload to generate a downloadable .ics pre-reporting calendar alert."""

    card_name: str = Field(..., min_length=1, max_length=60)
    paydown_amount_inr: float = Field(..., ge=0, le=50_000_000)
    statement_day: int = Field(15, ge=1, le=31)
    reference_date: Optional[date] = None


class EventCreate(BaseModel):
    """Funnel & A/B experiment telemetry payload."""

    session_id: str = Field(..., min_length=4, max_length=80)
    event_name: Literal[
        "landing_viewed",
        "preset_clicked",
        "profile_submitted",
        "thin_file_selected",
        "simulator_adjusted",
        "guardrail_tested",
        "reminder_downloaded",
        "sure_bridge_clicked",
        "llm_coach_asked",
        "crif_pull",
        "crif_pdf_uploaded",
        "ai_chat_opened",
    ]
    variant: Literal["A_score_first", "B_emi_savings"] = "A_score_first"
    metadata_json: Optional[str] = Field(None, max_length=1000)


class PresetProfile(BaseModel):
    """One-click sample persona so reviewers can test in 5 seconds."""

    id: str
    label: str
    tagline: str
    payload: AnalyzeRequest


class ChatTurn(BaseModel):
    """Single historical turn for multi-turn ScoreCoach AI conversations."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=8000)


class CoachChatRequest(BaseModel):
    """Context-grounded LLM credit coach question, optional history, or quick action."""

    profile: AnalyzeRequest
    question: str = Field(..., min_length=2, max_length=600)
    intent: Literal["custom", "explain_plan", "draft_bank_email", "check_decision"] = "custom"
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)


class CoachChatResponse(BaseModel):
    """Grounded coach reply indicating whether live LLM or deterministic fallback answered."""

    reply: str
    provider: str
    model: str
    used_live_llm: bool


class CrifTradeline(BaseModel):
    """Single tradeline normalized from a CRIF High Mark consumer report."""

    account_type: str
    lender: str
    account_number_masked: str
    status: str
    sanctioned_or_limit_inr: float
    current_balance_inr: float
    dpd_status: str
    reported_date: Optional[str] = None


class CrifPullRequest(BaseModel):
    """RBI CICRA 2005 consent-gated CRIF bureau soft-pull request."""

    full_name: str = Field(..., min_length=2, max_length=80)
    pan: str = Field(..., pattern=r"^[A-Za-z]{5}[0-9]{4}[A-Za-z]$")
    mobile: str = Field(..., pattern=r"^[6-9][0-9]{9}$")
    consent_accepted: bool = Field(False, description="Mandatory explicit borrower consent under CICRA 2005")


class CrifBureauReport(BaseModel):
    """Normalized CRIF High Mark snapshot ready to hydrate ScoreCoach."""

    source_mode: Literal["crif_live_b2b", "crif_sandbox", "crif_pdf_parsed"]
    bureau_name: str
    score_model: str
    score: Optional[int] = Field(None, ge=300, le=900)
    report_id: str
    pulled_at_iso: str
    consent_timestamp_iso: str
    inquiries_last_90d: int
    tradelines: list[CrifTradeline]
    hydrated_profile: AnalyzeRequest
    compliance_note: str
    parse_warnings: list[str] = Field(default_factory=list)

