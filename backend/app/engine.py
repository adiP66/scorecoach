"""Pure domain logic for Sure ScoreCoach: utilization shield, rupee allocator, heuristics, and EMI bridge."""

from __future__ import annotations

import calendar
from datetime import date, timedelta
from typing import Optional

from .ics import build_google_calendar_url_for_dates
from .schemas import (
    AllocationSummary,
    AnalyzeRequest,
    AnalyzeResponse,
    CardShieldPlan,
    CreditCardInput,
    GuardrailAlert,
    GuardrailToggles,
    HomeLoanBridge,
    HomeLoanInput,
    LoanHealthSummary,
    LoanInput,
    PresetProfile,
    ScoreProjection,
    ThinFileInput,
    ThinFileMilestone,
    ThinFilePlan,
)

# Illustrative Indian home-loan CIBIL spread tiers above a prime 800+ base rate.
_TIER_SPREADS: list[tuple[int, str, float]] = [
    (800, "800+ (Prime Lowest Rate)", 0.00),
    (780, "780–799 (Near-Prime)", 0.10),
    (750, "750–779 (Standard Good)", 0.20),
    (700, "700–749 (Mid-Tier Spread)", 0.40),
    (300, "Below 700 (High-Risk Spread)", 0.75),
]

_DISCLAIMER = (
    "Educational heuristic estimate (not an official TransUnion CIBIL score). "
    "Individual bank reporting windows also vary under 2026 weekly/biweekly cycles."
)


def clamp_day_in_month(year: int, month: int, day: int) -> date:
    """Return a valid calendar date clamping day (e.g. 31) to the month's last day."""
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(day, last_day))


def next_statement_and_shield_dates(statement_day: int, ref_date: date) -> tuple[date, date]:
    """Compute the next upcoming statement generation date and a 5-day early shield date."""
    candidate = clamp_day_in_month(ref_date.year, ref_date.month, statement_day)
    if candidate < ref_date:
        next_month = 1 if ref_date.month == 12 else ref_date.month + 1
        next_year = ref_date.year + 1 if ref_date.month == 12 else ref_date.year
        candidate = clamp_day_in_month(next_year, next_month, statement_day)

    safe_paydown = max(ref_date, candidate - timedelta(days=5))
    return candidate, safe_paydown


def score_tier_info(score: int) -> tuple[str, float, int]:
    """Return (tier_label, spread_pct, next_tier_target) for a given CIBIL score."""
    for threshold, label, spread in _TIER_SPREADS:
        if score >= threshold:
            if score >= 800:
                return label, spread, 800
            if score >= 780:
                return label, spread, 800
            if score >= 750:
                return label, spread, 780
            if score >= 700:
                return label, spread, 750
            return label, spread, 700
    return _TIER_SPREADS[-1][1], _TIER_SPREADS[-1][2], 700


def compute_emi(principal: float, annual_rate_pct: float, tenure_years: int) -> float:
    """Standard reducing-balance monthly EMI in INR."""
    months = tenure_years * 12
    if months <= 0:
        return 0.0
    if annual_rate_pct <= 0:
        return round(principal / months, 2)
    r = (annual_rate_pct / 100.0) / 12.0
    factor = (1.0 + r) ** months
    return round(principal * r * factor / (factor - 1.0), 2)


def _utilization_status(util_pct: float) -> str:
    if util_pct <= 15.0:
        return "optimal"
    if util_pct <= 30.0:
        return "watch"
    return "high_risk"


def _effective_min_due(card: CreditCardInput) -> float:
    if card.current_balance <= 0:
        return 0.0
    if card.min_due_inr is not None:
        return min(card.current_balance, card.min_due_inr)
    return min(card.current_balance, max(200.0, round(card.current_balance * 0.05, 2)))


def _allocate_budget(
    cards: list[CreditCardInput],
    extra_budget: float,
    has_home_loan: bool,
) -> tuple[list[float], float, float, float]:
    """Allocate extra INR across cards first (DPD -> >30% util -> >10% / APR), then home loan."""
    n = len(cards)
    paid = [0.0] * n
    rem_bal = [float(c.current_balance) for c in cards]
    budget = float(extra_budget)

    # Pass 1: Clear minimum dues to protect 35% payment-history weight (avoid 30+ DPD).
    for idx, card in enumerate(cards):
        if budget <= 0:
            break
        need = min(rem_bal[idx], _effective_min_due(card))
        pay = min(budget, need)
        paid[idx] += pay
        rem_bal[idx] -= pay
        budget -= pay

    # Pass 2: Pull every card > 30% utilization down to <= 30%, worst utilization first.
    while budget > 0.01:
        over_30 = [
            (rem_bal[i] / cards[i].credit_limit, cards[i].apr_pct, i)
            for i in range(n)
            if (rem_bal[i] / cards[i].credit_limit) > 0.3001
        ]
        if not over_30:
            break
        over_30.sort(reverse=True)
        _, _, idx = over_30[0]
        target_bal = round(cards[idx].credit_limit * 0.30, 2)
        need = max(0.0, rem_bal[idx] - target_bal)
        pay = min(budget, need)
        if pay <= 0:
            break
        paid[idx] += pay
        rem_bal[idx] -= pay
        budget -= pay

    # Pass 3: Push remaining card balances down toward <10% / zero, highest APR first (dodges 36-42% APR).
    order_by_apr = sorted(
        range(n),
        key=lambda i: (cards[i].apr_pct, rem_bal[i] / cards[i].credit_limit),
        reverse=True,
    )
    for idx in order_by_apr:
        if budget <= 0.01 or rem_bal[idx] <= 0:
            continue
        pay = min(budget, rem_bal[idx])
        paid[idx] += pay
        rem_bal[idx] -= pay
        budget -= pay

    allocated_cards = round(sum(paid), 2)
    allocated_loan = round(budget, 2) if has_home_loan else 0.0
    monthly_interest_saved = round(
        sum(paid[i] * (cards[i].apr_pct / 100.0) / 12.0 for i in range(n)),
        2,
    )
    return [round(x, 2) for x in paid], allocated_cards, allocated_loan, monthly_interest_saved


def _estimate_score_projection(
    req: AnalyzeRequest,
    before_overall_util: float,
    after_overall_util: float,
    before_high_cards: int,
    after_high_cards: int,
) -> ScoreProjection:
    current = req.current_score if req.current_score is not None else 715
    drivers: list[str] = []
    gain_min = 0
    gain_max = 0

    util_drop = max(0.0, before_overall_util - after_overall_util)
    if util_drop >= 30.0:
        gain_min += 20
        gain_max += 34
        drivers.append(f"Overall utilization drops by {util_drop:.1f}% ({before_overall_util:.1f}% → {after_overall_util:.1f}%)")
    elif util_drop >= 15.0:
        gain_min += 12
        gain_max += 22
        drivers.append(f"Overall utilization improves by {util_drop:.1f}% ({before_overall_util:.1f}% → {after_overall_util:.1f}%)")
    elif util_drop >= 5.0:
        gain_min += 5
        gain_max += 11
        drivers.append(f"Modest utilization compression ({before_overall_util:.1f}% → {after_overall_util:.1f}%)")

    cleared_spikes = max(0, before_high_cards - after_high_cards)
    if cleared_spikes > 0:
        gain_min += 4 * cleared_spikes
        gain_max += 7 * cleared_spikes
        drivers.append(f"Clears >30% single-card utilization spike on {cleared_spikes} card(s)")

    if req.cards and after_overall_util <= 10.0 and before_overall_util > 10.0:
        gain_min += 3
        gain_max += 6
        drivers.append("Reaches prime <10% reported utilization zone")

    penalty_min = 0
    penalty_max = 0
    if req.guardrails.simulate_close_oldest_card and req.cards:
        penalty_min += 6
        penalty_max += 15
        drivers.append("Warning: closing oldest card shrinks credit age & total limit")
    if req.guardrails.planned_new_inquiries > 0:
        inq = req.guardrails.planned_new_inquiries
        penalty_min += 4 * inq
        penalty_max += 8 * inq
        drivers.append(f"Warning: {inq} planned hard inquiry/inquiries may subtract ~{4*inq}–{8*inq} pts")

    if not drivers:
        drivers.append("Utilization is already lean; steady on-time payments compound age & mix")
        gain_min, gain_max = 2, 6

    proj_min = max(300, min(900, current + gain_min - penalty_max))
    proj_max = max(proj_min, min(900, current + gain_max - penalty_min))

    curr_tier, _, next_target = score_tier_info(current)
    proj_tier, _, _ = score_tier_info((proj_min + proj_max) // 2)
    pts_to_next = max(0, next_target - current) if current < 800 else 0

    return ScoreProjection(
        current_score=current,
        projected_min_score=proj_min,
        projected_max_score=proj_max,
        net_delta_min=proj_min - current,
        net_delta_max=proj_max - current,
        current_tier=curr_tier,
        projected_tier=proj_tier,
        next_tier_target=next_target,
        points_to_next_tier=pts_to_next,
        drivers=drivers,
        disclaimer=_DISCLAIMER,
    )


def _evaluate_guardrails(
    req: AnalyzeRequest,
    total_limit: float,
    total_balance: float,
    post_cards: list[CardShieldPlan],
    after_overall_util: float = 0.0,
    any_loan_dpd: bool = False,
) -> list[GuardrailAlert]:
    alerts: list[GuardrailAlert] = []

    if not req.cards and req.mode == "cardholder":
        alerts.append(
            GuardrailAlert(
                code="no_cards_entered",
                severity="info",
                title="No credit cards entered",
                impact_summary="Utilization shields apply when you add at least one card, or switch to the 0 → 750 Thin-File mode.",
                recommendation="Add a credit card or pick a 1-click preset to see exact ₹ paydown splits.",
            )
        )
        return alerts

    remaining_high = [c for c in post_cards if c.post_payment_utilization_pct > 30.0]
    if remaining_high:
        names = ", ".join(c.name for c in remaining_high)
        alerts.append(
            GuardrailAlert(
                code="per_card_over_30",
                severity="high",
                title=f"Per-card utilization still above 30% ({names})",
                impact_summary="Even if overall utilization looks fine, maxing out an individual card drags CIBIL down.",
                recommendation="Pay down the flagged card mid-cycle before your bank's reporting window.",
            )
        )

    if req.guardrails.paying_minimum_due_only and total_balance > 0:
        alerts.append(
            GuardrailAlert(
                code="minimum_due_trap",
                severity="high",
                title="Minimum-Due Trap (~36–42% Annual Interest)",
                impact_summary="Paying only 5% minimum due avoids a late-payment mark, but triggers compounding ~36–42% APR and keeps utilization elevated.",
                recommendation="Clear full statement balance or route extra cash to highest-APR cards before any loan prepayment.",
            )
        )

    if req.guardrails.simulate_close_oldest_card and req.cards:
        oldest = next((c for c in req.cards if c.is_oldest_card), req.cards[0])
        remaining_limit = total_limit - oldest.credit_limit
        new_util = (total_balance / remaining_limit * 100.0) if remaining_limit > 0 else 100.0
        fee_note = "It's Lifetime Free (₹0/yr)—keep it in a drawer with a small quarterly recharge." if oldest.is_lifetime_free else "If annual fee is steep, ask your bank to downgrade it to Lifetime Free (LTF) before closing."
        alerts.append(
            GuardrailAlert(
                code="close_oldest_card_risk",
                severity="high" if (req.guardrails.applying_for_loan_soon or new_util > 30.0) else "medium",
                title=f"Closing '{oldest.name}' reduces total limit to ₹{remaining_limit:,.0f}",
                impact_summary=f"Closing this card spikes remaining utilization to ~{min(100.0, new_util):.1f}% and trims credit history depth.",
                recommendation=f"{fee_note} Keep your oldest active limit intact while climbing toward 750+.",
            )
        )

    if req.guardrails.planned_new_inquiries > 0:
        inq = req.guardrails.planned_new_inquiries
        inq_word = "inquiry" if inq == 1 else "inquiries"
        dip_min, dip_max = 4 * inq, 8 * inq
        has_util_blocker = bool(remaining_high) or after_overall_util > 30.0
        has_loan_blocker = req.guardrails.applying_for_loan_soon

        if has_util_blocker or any_loan_dpd or has_loan_blocker or inq >= 3:
            reasons: list[str] = []
            if has_util_blocker:
                reasons.append(f"projected utilization is still {after_overall_util:.1f}% (>30% on at least one card)")
            if any_loan_dpd:
                reasons.append("an active 30+/60+ DPD mark is on your loan profile")
            if has_loan_blocker:
                reasons.append("you plan to apply for a loan soon")
            if inq >= 3:
                reasons.append(f"{inq} inquiries in a short window signals credit hunger")
            reason_text = "; ".join(reasons)

            if has_util_blocker:
                rec = "Pause new applications for 90 days until your utilization reports <30% and your score settles."
            elif any_loan_dpd:
                rec = "Clear overdue EMIs first and pause new applications until clean repayment cycles post."
            elif has_loan_blocker:
                rec = "Hold off on extra credit applications until your primary loan is sanctioned and disbursed."
            else:
                rec = "Trim applications to 1–2 spaced ~90 days apart after your lower balance reports."

            alerts.append(
                GuardrailAlert(
                    code="hard_inquiry_cooldown",
                    severity="high" if (inq >= 4 or (inq >= 3 and has_util_blocker)) else "medium",
                    title=f"{inq} Planned Hard {inq_word.title()}",
                    impact_summary=(
                        f"Each formal card/loan application triggers a hard pull (~{dip_min}–{dip_max} pt dip total). "
                        f"Flagged because {reason_text}."
                    ),
                    recommendation=rec,
                )
            )
        elif inq == 1:
            if after_overall_util == 0.0 and total_limit > 0:
                util_tip = " Tip: leaving 1–9% on one card often scores slightly better than 0% across all cards."
            elif after_overall_util > 10.0:
                util_tip = " Dropping below 10% (ideally 1–9%) gives the strongest approval odds."
            else:
                util_tip = " Prime <10% utilization puts you in a strong spot."
            alerts.append(
                GuardrailAlert(
                    code="hard_inquiry_safe_window",
                    severity="info",
                    title="1 Planned Hard Inquiry — Manageable After Reporting",
                    impact_summary=(
                        f"Projected utilization drops to {after_overall_util:.1f}% (all cards ≤30%). "
                        f"A single hard pull still causes a small temporary dip (~{dip_min}–{dip_max} pts) once logged."
                    ),
                    recommendation=(
                        f"Wait until this lower balance actually reports (next statement/biweekly cycle) before applying.{util_tip}"
                    ),
                )
            )
        else:
            util_tip = (
                " Tip: aim for <10% (ideally 1–9%) before the first pull for best odds."
                if after_overall_util > 10.0
                else ""
            )
            alerts.append(
                GuardrailAlert(
                    code="hard_inquiry_safe_window",
                    severity="info",
                    title="2 Planned Hard Inquiries — Safe If Spaced Apart",
                    impact_summary=(
                        f"Projected utilization drops to {after_overall_util:.1f}% (all cards ≤30%), so inquiries won't "
                        f"compound a high-utilization penalty—but 2 hard pulls still cause ~{dip_min}–{dip_max} pts temporary dip."
                    ),
                    recommendation=(
                        f"Wait until this lower balance reports, then space the 2 applications ~90 days apart "
                        f"(submitting both in the same week signals credit hunger).{util_tip}"
                    ),
                )
            )

    if req.guardrails.has_unused_bnpl:
        alerts.append(
            GuardrailAlert(
                code="bnpl_consumer_loan",
                severity="medium",
                title="Unused PayLater / BNPL Line Detected",
                impact_summary="Apps like Simpl, LazyPay, or Flipkart PayLater often report as unsecured consumer loans on CIBIL.",
                recommendation="Close unused BNPL lines once paid to zero and obtain a NOC—just pause closures if applying for credit this month.",
            )
        )

    return alerts


def _evaluate_loans(
    loans: list[LoanInput],
) -> tuple[LoanHealthSummary | None, list[GuardrailAlert], list[str], int, int]:
    """Compute credit-mix, debt-burden, and payment-history signals from user-entered loans."""
    if not loans:
        return None, [], [], 0, 0

    secured_count = sum(1 for ln in loans if ln.is_secured)
    unsecured_count = len(loans) - secured_count
    total_outstanding = round(sum(ln.outstanding_principal for ln in loans), 2)
    total_emi = round(sum(ln.monthly_emi_inr for ln in loans), 2)

    alerts: list[GuardrailAlert] = []
    drivers: list[str] = []
    insights: list[str] = []
    penalty_min = 0
    penalty_max = 0

    dpd_60 = [ln for ln in loans if ln.dpd_status == "dpd_60_plus"]
    dpd_30 = [ln for ln in loans if ln.dpd_status == "dpd_30"]
    any_dpd = bool(dpd_60 or dpd_30)

    if dpd_60:
        names = ", ".join(ln.name for ln in dpd_60)
        penalty_min += 40
        penalty_max += 70
        drivers.append(f"Warning: 60+ DPD reported on {names} (~40–70 pt payment-history drag)")
        insights.append(f"Clear overdue installments on {names} immediately before chasing utilization targets.")
        alerts.append(
            GuardrailAlert(
                code="loan_dpd_60_plus",
                severity="high",
                title=f"60+ Days Past Due ({names})",
                impact_summary="Late payments 60+ DPD heavily damage the payment-history factor and stay visible on bureau reports for years.",
                recommendation="Clear the overdue amount immediately, request updated reporting from the lender, and maintain 6–12 clean consecutive EMIs.",
            )
        )
    elif dpd_30:
        names = ", ".join(ln.name for ln in dpd_30)
        penalty_min += 22
        penalty_max += 42
        drivers.append(f"Warning: 30+ DPD reported on {names} (~22–42 pt payment-history drag)")
        insights.append(f"Bring {names} current and enable autopay (NACH/UPI) to stop repeat DPD marks.")
        alerts.append(
            GuardrailAlert(
                code="loan_dpd_30",
                severity="high",
                title=f"30+ Days Past Due ({names})",
                impact_summary="Even one 30+ DPD mark depresses your score sharply until offset by consecutive on-time cycles.",
                recommendation="Pay overdue balance right away and set an autopay buffer 3 days before the EMI date.",
            )
        )

    if secured_count > 0 and unsecured_count > 0:
        mix_label = "Balanced Mix"
        drivers.append(f"Healthy credit mix: {secured_count} secured + {unsecured_count} unsecured loan(s)")
        insights.append("Balanced mix of secured and unsecured credit supports long-term score stability.")
    elif secured_count > 0:
        mix_label = "Secured-Led Mix"
        drivers.append(f"Secured loan history ({secured_count} loan(s)) strengthens credit mix")
        insights.append("Secured loans are viewed favorably by bureaus when paid on time.")
    elif unsecured_count >= 2:
        mix_label = "Unsecured Heavy"
        insights.append("Multiple active unsecured loans increase perceived credit risk; avoid adding new BNPL/personal loans.")
        alerts.append(
            GuardrailAlert(
                code="unsecured_loan_heavy",
                severity="medium",
                title=f"Unsecured-Heavy Mix ({unsecured_count} Personal / BNPL Loans)",
                impact_summary="Carrying multiple unsecured loans without secured credit can weigh down risk perception and score growth.",
                recommendation="Close small BNPL or high-APR personal loans first (obtain NOC) and avoid stacking fresh unsecured lines.",
            )
        )
    else:
        mix_label = "Single Unsecured Loan"
        insights.append("On-time EMIs on this loan build repayment track record alongside low card utilization.")

    high_apr_loans = [ln for ln in loans if ln.loan_type in {"personal", "bnpl"} and ln.interest_rate_pct >= 14.0]
    if high_apr_loans:
        names = ", ".join(f"{ln.name} ({ln.interest_rate_pct:.1f}%)" for ln in high_apr_loans)
        insights.append(f"High-APR unsecured loan(s) flagged: {names} — prioritize closing after card >30% spikes.")

    summary = LoanHealthSummary(
        active_loan_count=len(loans),
        secured_count=secured_count,
        unsecured_count=unsecured_count,
        total_outstanding_inr=total_outstanding,
        total_monthly_emi_inr=total_emi,
        credit_mix_label=mix_label,
        any_dpd_flagged=any_dpd,
        insights=insights,
    )
    return summary, alerts, drivers, penalty_min, penalty_max


def build_home_loan_bridge(
    loan: HomeLoanInput,
    current_score: int,
    projected_max_score: int,
) -> HomeLoanBridge:
    """Compute existing-lender rate conversion savings across CIBIL tiers."""
    current_emi = compute_emi(loan.outstanding_principal, loan.current_rate_pct, loan.remaining_tenure_years)
    _, curr_spread, next_target = score_tier_info(current_score)
    prime_base = max(6.50, round(loan.current_rate_pct - curr_spread, 2))

    # Build tier roadmap anchored to the borrower's inferred bank spread schedule.
    roadmap: list[dict[str, float | int | str]] = []
    months = loan.remaining_tenure_years * 12
    for threshold, label, spread in [(700, "700–749", 0.40), (750, "750–779", 0.20), (780, "780–799", 0.10), (800, "800+", 0.00)]:
        tier_rate = round(prime_base + spread, 2)
        tier_emi = compute_emi(loan.outstanding_principal, tier_rate, loan.remaining_tenure_years)
        monthly_diff = max(0.0, round(current_emi - tier_emi, 2))
        roadmap.append(
            {
                "min_score": threshold,
                "tier": label,
                "estimated_rate_pct": tier_rate,
                "emi_inr": tier_emi,
                "monthly_savings_inr": monthly_diff,
                "total_savings_inr": round(monthly_diff * months, 2),
            }
        )

    _, proj_spread, _ = score_tier_info(projected_max_score)
    if proj_spread < curr_spread:
        target_rate = round(prime_base + proj_spread, 2)
        readiness = f"Unlocks lower {projected_max_score}+ bracket! Ask your existing bank for internal rate conversion before switching banks."
    elif current_score < 800:
        _, next_spread, _ = score_tier_info(next_target)
        target_rate = round(prime_base + next_spread, 2)
        readiness = f"Close to {next_target}+ tier ({next_target - current_score} pts away). Keep utilization <10% for 1–2 billing cycles, then request rate conversion."
    else:
        target_rate = loan.current_rate_pct
        readiness = "Already in 800+ prime bracket — ready to negotiate rate conversion or match competing PSU/private sanction offers directly."

    target_emi = compute_emi(loan.outstanding_principal, target_rate, loan.remaining_tenure_years)
    monthly_savings = max(0.0, round(current_emi - target_emi, 2))
    lifetime_savings = round(monthly_savings * months, 2)
    breakeven = (
        int(-(-loan.conversion_fee_inr // monthly_savings))
        if monthly_savings > 0 and loan.conversion_fee_inr > 0
        else (0 if monthly_savings > 0 else None)
    )

    return HomeLoanBridge(
        current_emi_inr=current_emi,
        target_rate_pct=target_rate,
        target_emi_inr=target_emi,
        monthly_emi_savings_inr=monthly_savings,
        lifetime_interest_saved_inr=lifetime_savings,
        conversion_fee_inr=loan.conversion_fee_inr,
        fee_breakeven_months=breakeven,
        negotiation_readiness=readiness,
        tier_roadmap=roadmap,
    )


def build_thin_file_plan(tf: ThinFileInput) -> ThinFilePlan:
    """Create a realistic 0 -> 750 roadmap for users with no credit card yet."""
    limit = round(tf.starter_fd_inr * 0.90, 2)
    max_spend = round(limit * 0.10, 2)
    milestones = [
        ThinFileMilestone(
            month_label="Month 1",
            title="Open 1 FD-Backed Secured Card (Zero Income Proof / No Hard Rejection)",
            action=f"Put ₹{tf.starter_fd_inr:,.0f} in an FD-backed card (limit ~₹{limit:,.0f}). Put ONE predictable bill (e.g. mobile/WiFi ≤ ₹{max_spend:,.0f}) on autopay.",
            target_utilization_pct=10.0,
        ),
        ThinFileMilestone(
            month_label="Months 2–5",
            title="Build Clean 100% On-Time Reporting",
            action="Pay full statement amount 5 days before statement/reporting window every month. Never revolve or pay only Minimum Due.",
            target_utilization_pct=10.0,
        ),
        ThinFileMilestone(
            month_label="Month 6",
            title="First Meaningful CIBIL Generation",
            action="After 6 active reporting cycles, your CIBIL typically crosses ~720–745 with zero late marks and zero hard inquiries.",
            target_utilization_pct=8.0,
        ),
        ThinFileMilestone(
            month_label="Months 9–12",
            title="750+ Readiness & Unsecured Core Card Upgrade",
            action="Apply for 1 lifetime-free core bank card (do not spam 3–4 applications) to deepen limit and unlock prime 750+ credit tiers.",
            target_utilization_pct=8.0,
        ),
    ]
    avoid = [
        "Avoid applying to 3–4 credit cards at once — each rejection adds a hard inquiry with zero credit history.",
        "Avoid Buy-Now-Pay-Later (Simpl / LazyPay / Flipkart PayLater) as your primary history; bureaus log them as small consumer loans.",
        f"Never spend more than ₹{max_spend:,.0f}/month on a ₹{limit:,.0f} FD card unless you prepay mid-cycle before reporting.",
    ]
    if tf.has_bnpl_only:
        avoid.append("Since you already have BNPL activity, verify there are 0 overdue ₹10 late fees before applying for an FD card.")

    return ThinFilePlan(
        starter_fd_inr=tf.starter_fd_inr,
        recommended_credit_limit_inr=limit,
        max_monthly_spend_inr=max_spend,
        projected_6mo_range="720 – 745 (first active score)",
        projected_12mo_range="750 – 775 (prime eligible)",
        milestones=milestones,
        avoid_list=avoid,
    )


def analyze_profile(req: AnalyzeRequest) -> AnalyzeResponse:
    """Run full ScoreCoach analysis for either cardholder or thin-file mode."""
    ref_date = req.reference_date or date.today()

    if req.mode == "thin_file":
        tf_plan = build_thin_file_plan(req.thin_file)
        hl_bridge = (
            build_home_loan_bridge(req.home_loan, 700, 760)
            if req.home_loan is not None
            else None
        )
        return AnalyzeResponse(
            mode="thin_file",
            overall_utilization_pct=0.0,
            post_plan_overall_utilization_pct=0.0,
            total_credit_limit_inr=0.0,
            total_balance_inr=0.0,
            card_plans=[],
            allocation=AllocationSummary(
                extra_budget_inr=req.extra_budget_inr,
                allocated_to_cards_inr=0.0,
                allocated_to_home_loan_inr=0.0,
                unallocated_cash_inr=req.extra_budget_inr,
                estimated_monthly_card_interest_saved_inr=0.0,
                strategy_rationale=f"Park ₹{req.thin_file.starter_fd_inr:,.0f} in an FD-backed starter card and cap recurring spend under ₹{tf_plan.max_monthly_spend_inr:,.0f}/mo.",
            ),
            score_projection=None,
            guardrail_alerts=[],
            home_loan_bridge=hl_bridge,
            thin_file_plan=tf_plan,
        )

    total_limit = round(sum(c.credit_limit for c in req.cards), 2)
    total_balance = round(sum(c.current_balance for c in req.cards), 2)
    before_util = round((total_balance / total_limit) * 100.0, 1) if total_limit > 0 else 0.0

    paid_list, alloc_cards, alloc_loan, monthly_int_saved = _allocate_budget(
        req.cards, req.extra_budget_inr, req.home_loan is not None
    )

    card_plans: list[CardShieldPlan] = []
    before_high_cards = 0
    after_high_cards = 0
    after_total_balance = 0.0

    for card, paid in zip(req.cards, paid_list):
        util_pct = round((card.current_balance / card.credit_limit) * 100.0, 1)
        post_bal = max(0.0, round(card.current_balance - paid, 2))
        post_util = round((post_bal / card.credit_limit) * 100.0, 1)
        after_total_balance += post_bal
        if util_pct > 30.0:
            before_high_cards += 1
        if post_util > 30.0:
            after_high_cards += 1

        pay_30 = max(0.0, round(card.current_balance - 0.30 * card.credit_limit, 2))
        pay_10 = max(0.0, round(card.current_balance - 0.10 * card.credit_limit, 2))
        stmt_dt, safe_dt = next_statement_and_shield_dates(card.statement_day, ref_date)

        if util_pct > 30.0:
            warning = (
                f"Pay ₹{pay_30:,.0f} before {safe_dt.strftime('%d %b')} (and mid-cycle if spent early) "
                f"so weekly/statement reporting stays under 30%."
            )
        elif util_pct > 15.0:
            warning = f"Good (<30%), or pay ₹{pay_10:,.0f} before {safe_dt.strftime('%d %b')} to enter the prime <10% zone."
        else:
            warning = f"Healthy utilization ({util_pct:.1f}%). Clear full bill before due date."

        recommended_pay = max(paid, pay_30)
        gcal_url = build_google_calendar_url_for_dates(card.name, recommended_pay, stmt_dt, safe_dt)

        card_plans.append(
            CardShieldPlan(
                name=card.name,
                credit_limit=card.credit_limit,
                current_balance=card.current_balance,
                utilization_pct=util_pct,
                status=_utilization_status(util_pct),
                pay_to_under_30_inr=pay_30,
                pay_to_under_10_inr=pay_10,
                allocated_payment_inr=paid,
                post_payment_balance_inr=post_bal,
                post_payment_utilization_pct=post_util,
                next_statement_date=stmt_dt,
                safe_paydown_date=safe_dt,
                reporting_warning=warning,
                google_calendar_url=gcal_url,
            )
        )

    after_util = round((after_total_balance / total_limit) * 100.0, 1) if total_limit > 0 else 0.0
    unallocated = round(max(0.0, req.extra_budget_inr - alloc_cards - alloc_loan), 2)

    if alloc_cards > 0 and alloc_loan > 0:
        rationale = (
            f"Clears high-utilization/36–42% APR card balances first (₹{alloc_cards:,.0f}), "
            f"then routes remaining ₹{alloc_loan:,.0f} to Home Loan principal prepayment."
        )
    elif alloc_cards > 0:
        rationale = (
            f"Routes ₹{alloc_cards:,.0f} to clear >30% card spikes and highest-APR balances first—"
            f"compressing reported utilization and dodging ~₹{monthly_int_saved:,.0f}/mo in revolving interest."
        )
    elif alloc_loan > 0:
        rationale = f"Cards are already clear — routes ₹{alloc_loan:,.0f} directly into Home Loan principal prepayment."
    else:
        rationale = "Add card balances or an extra monthly budget to compute a payoff split."

    projection = _estimate_score_projection(
        req, before_util, after_util, before_high_cards, after_high_cards
    )
    loan_health, loan_alerts, loan_drivers, loan_pen_min, loan_pen_max = _evaluate_loans(req.loans)
    any_loan_dpd = bool(loan_health and loan_health.any_dpd_flagged)
    alerts = _evaluate_guardrails(
        req,
        total_limit,
        total_balance,
        card_plans,
        after_overall_util=after_util,
        any_loan_dpd=any_loan_dpd,
    )
    if loan_alerts:
        alerts = loan_alerts + alerts
    if loan_drivers or loan_pen_min or loan_pen_max:
        adj_min = max(300, projection.projected_min_score - loan_pen_max)
        adj_max = max(adj_min, projection.projected_max_score - loan_pen_min)
        adj_tier, _, _ = score_tier_info((adj_min + adj_max) // 2)
        projection = projection.model_copy(
            update={
                "projected_min_score": adj_min,
                "projected_max_score": adj_max,
                "net_delta_min": adj_min - projection.current_score,
                "net_delta_max": adj_max - projection.current_score,
                "projected_tier": adj_tier,
                "drivers": projection.drivers + loan_drivers,
            }
        )
    hl_bridge = (
        build_home_loan_bridge(
            req.home_loan,
            projection.current_score,
            projection.projected_max_score,
        )
        if req.home_loan is not None
        else None
    )

    return AnalyzeResponse(
        mode="cardholder",
        overall_utilization_pct=before_util,
        post_plan_overall_utilization_pct=after_util,
        total_credit_limit_inr=total_limit,
        total_balance_inr=total_balance,
        card_plans=card_plans,
        allocation=AllocationSummary(
            extra_budget_inr=req.extra_budget_inr,
            allocated_to_cards_inr=alloc_cards,
            allocated_to_home_loan_inr=alloc_loan,
            unallocated_cash_inr=unallocated,
            estimated_monthly_card_interest_saved_inr=monthly_int_saved,
            strategy_rationale=rationale,
        ),
        score_projection=projection,
        guardrail_alerts=alerts,
        loan_health=loan_health,
        home_loan_bridge=hl_bridge,
        thin_file_plan=None,
    )


def get_presets() -> list[PresetProfile]:
    """One-click sample personas so reviewers can test all ScoreCoach paths in 5 seconds."""
    return [
        PresetProfile(
            id="salaried_high_util",
            label="High Card Utilization (712)",
            tagline="2 cards over 30% utilization, ₹25k monthly paydown budget",
            payload=AnalyzeRequest(
                mode="cardholder",
                current_score=712,
                extra_budget_inr=25_000,
                cards=[
                    CreditCardInput(
                        name="HDFC Millennia",
                        credit_limit=120_000,
                        current_balance=78_000,
                        statement_day=18,
                        apr_pct=42.0,
                        is_oldest_card=True,
                        is_lifetime_free=True,
                    ),
                    CreditCardInput(
                        name="ICICI Amazon Pay",
                        credit_limit=80_000,
                        current_balance=36_000,
                        statement_day=24,
                        apr_pct=40.0,
                        is_oldest_card=False,
                        is_lifetime_free=True,
                    ),
                ],
                loans=[
                    LoanInput(
                        name="SBI Home Loan",
                        loan_type="home",
                        is_secured=True,
                        outstanding_principal=3_500_000,
                        interest_rate_pct=8.75,
                        monthly_emi_inr=34_981,
                        remaining_tenure_months=180,
                        dpd_status="on_time",
                    ),
                    LoanInput(
                        name="HDFC Personal Loan",
                        loan_type="personal",
                        is_secured=False,
                        outstanding_principal=250_000,
                        interest_rate_pct=14.5,
                        monthly_emi_inr=8_605,
                        remaining_tenure_months=36,
                        dpd_status="on_time",
                    ),
                ],
                home_loan=None,
                guardrails=GuardrailToggles(
                    simulate_close_oldest_card=False,
                    planned_new_inquiries=0,
                    has_unused_bnpl=True,
                    paying_minimum_due_only=False,
                    applying_for_loan_soon=False,
                ),
            ),
        ),
        PresetProfile(
            id="home_loan_near_tier",
            label="Near-Prime · 8 pts to 750+ (742)",
            tagline="One card spike at 42% holding score just below 750 bracket",
            payload=AnalyzeRequest(
                mode="cardholder",
                current_score=742,
                extra_budget_inr=30_000,
                cards=[
                    CreditCardInput(
                        name="SBI SimplyCLICK",
                        credit_limit=100_000,
                        current_balance=42_000,
                        statement_day=15,
                        apr_pct=42.0,
                        is_oldest_card=True,
                        is_lifetime_free=False,
                    ),
                    CreditCardInput(
                        name="Axis Ace",
                        credit_limit=150_000,
                        current_balance=12_000,
                        statement_day=20,
                        apr_pct=38.0,
                        is_oldest_card=False,
                        is_lifetime_free=True,
                    ),
                ],
                home_loan=None,
                guardrails=GuardrailToggles(applying_for_loan_soon=False),
            ),
        ),
        PresetProfile(
            id="thin_file_starter",
            label="No Credit Card • Thin-File (0 → 750)",
            tagline="Zero credit history yet — ₹5,000 FD-backed 12-month roadmap",
            payload=AnalyzeRequest(
                mode="thin_file",
                extra_budget_inr=5_000,
                thin_file=ThinFileInput(starter_fd_inr=5_000, target_months=12, has_bnpl_only=False),
            ),
        ),
    ]
