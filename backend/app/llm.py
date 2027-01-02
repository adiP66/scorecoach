"""Grounded LLM Credit Coach (Groq / OpenAI / Gemini via httpx with explicit deterministic fallback)."""

from __future__ import annotations

import os
from typing import Optional

import httpx

from .schemas import AnalyzeRequest, AnalyzeResponse, ChatTurn, CoachChatResponse

_SYSTEM_PROMPT = (
    "You are ScoreCoach, a concise, no-nonsense Indian credit score assistant. "
    "You must ONLY cite numbers present in the COMPUTED_PLAN context below—never invent interest rates, "
    "exact proprietary bureau weights, or fake projections. Keep replies crisp (under 140 words), "
    "practical, and focused on improving the user's credit score via pre-reporting utilization compression, "
    "statement timing, payment-history protection, and avoiding inquiry/closure traps—never upsell cards or loans."
)


def _format_context(req: AnalyzeRequest, plan: AnalyzeResponse) -> str:
    lines = [f"Mode: {plan.mode}"]
    if plan.mode == "thin_file" and plan.thin_file_plan:
        tf = plan.thin_file_plan
        lines.append(
            f"Thin-file starter FD: INR {tf.starter_fd_inr:,.0f}, Card limit: INR {tf.recommended_credit_limit_inr:,.0f}, "
            f"Max monthly spend <=10%: INR {tf.max_monthly_spend_inr:,.0f}, 12-mo target: {tf.projected_12mo_range}"
        )
    else:
        lines.append(
            f"Overall utilization: {plan.overall_utilization_pct}% -> {plan.post_plan_overall_utilization_pct}% "
            f"(Total limit INR {plan.total_credit_limit_inr:,.0f}, balance INR {plan.total_balance_inr:,.0f})"
        )
        if plan.score_projection:
            sp = plan.score_projection
            lines.append(
                f"Score: {sp.current_score} ({sp.current_tier}), next bracket: {sp.next_tier_target}+ "
                f"({sp.points_to_next_tier} pts away), directional outlook: {sp.signal_label}"
            )
            if sp.drivers:
                lines.append("Score drivers: " + "; ".join(sp.drivers))
        total_to_30 = sum(cp.pay_to_under_30_inr for cp in plan.card_plans)
        total_to_10 = sum(cp.pay_to_under_10_inr for cp in plan.card_plans)
        if plan.card_plans:
            lines.append(
                f"EXACT TOTALS TO CLEAR ALL CARDS: to <30% = INR {total_to_30:,.0f} | "
                f"to <10% = INR {total_to_10:,.0f} | to INR 0 balance = INR {plan.total_balance_inr:,.0f}"
            )
        for cp in plan.card_plans:
            lines.append(
                f"Card {cp.name}: limit INR {cp.credit_limit:,.0f}, balance INR {cp.current_balance:,.0f}, "
                f"util {cp.utilization_pct}% -> {cp.post_payment_utilization_pct}% (with current budget), "
                f"allocated_now INR {cp.allocated_payment_inr:,.0f}, "
                f"exact_pay_for_under_30 INR {cp.pay_to_under_30_inr:,.0f}, "
                f"exact_pay_for_under_10 INR {cp.pay_to_under_10_inr:,.0f}, "
                f"safe_paydown_date {cp.safe_paydown_date}, next_statement_date {cp.next_statement_date}"
            )
    lines.append(f"Allocation: {plan.allocation.strategy_rationale}")
    if plan.home_loan_bridge and req.home_loan:
        b = plan.home_loan_bridge
        lines.append(
            f"Home loan principal INR {req.home_loan.outstanding_principal:,.0f} @ {req.home_loan.current_rate_pct}% "
            f"({req.home_loan.remaining_tenure_years} yrs). Current EMI INR {b.current_emi_inr:,.0f} -> "
            f"Target EMI INR {b.target_emi_inr:,.0f} @ {b.target_rate_pct}%, saving INR {b.monthly_emi_savings_inr:,.0f}/mo "
            f"(INR {b.lifetime_interest_saved_inr:,.0f} total). Conversion fee INR {b.conversion_fee_inr:,.0f} "
            f"breaks even in {b.fee_breakeven_months} months."
        )
    if plan.loan_health and req.loans:
        lh = plan.loan_health
        lines.append(
            f"Loans ({lh.active_loan_count} active — {lh.credit_mix_label}, "
            f"{lh.secured_count} secured / {lh.unsecured_count} unsecured, "
            f"Total bal INR {lh.total_outstanding_inr:,.0f}, EMI INR {lh.total_monthly_emi_inr:,.0f}/mo):"
        )
        for ln in req.loans:
            lines.append(
                f"  - {ln.name} [{ln.loan_type}, {'secured' if ln.is_secured else 'unsecured'}]: "
                f"bal INR {ln.outstanding_principal:,.0f} @ {ln.interest_rate_pct}%, "
                f"EMI INR {ln.monthly_emi_inr:,.0f}, DPD={ln.dpd_status}"
            )
    if plan.guardrail_alerts:
        lines.append("Guardrail warnings: " + "; ".join(a.title for a in plan.guardrail_alerts))
    return "\n".join(lines)


def _deterministic_fallback(
    req: AnalyzeRequest,
    plan: AnalyzeResponse,
    intent: str,
    question: str,
    reason: str,
) -> CoachChatResponse:
    if intent == "draft_bank_email":
        loan_txt = (
            f"₹{req.home_loan.outstanding_principal:,.0f} home loan currently at {req.home_loan.current_rate_pct}%"
            if req.home_loan
            else "active home loan"
        )
        target_rate = (
            f"{plan.home_loan_bridge.target_rate_pct}%"
            if plan.home_loan_bridge
            else "your current prime RLLR slab"
        )
        reply = (
            f"Subject: Request for Internal Home Loan Rate Spread Conversion (RLLR)\n\n"
            f"Dear Branch Manager,\n\n"
            f"I hold an existing {loan_txt} with your branch with a clean repayment track record. "
            f"With my credit utilization kept under 10% and CIBIL profile moving into the prime bracket, "
            f"I request an internal interest-rate conversion to {target_rate} before I evaluate balance-transfer "
            f"offers from PSU/peer lenders.\n\n"
            f"Please share the applicable conversion fee and revised spread schedule.\n\n"
            f"Regards,\n[Your Name]\n\n"
            f"[{reason}]"
        )
        return CoachChatResponse(reply=reply, provider="fallback", model="rule-template", used_live_llm=False)

    if plan.mode == "thin_file" and plan.thin_file_plan:
        tf = plan.thin_file_plan
        reply = (
            f"Start with one ₹{tf.starter_fd_inr:,.0f} FD-backed card (limit ~₹{tf.recommended_credit_limit_inr:,.0f}) "
            f"and keep monthly autopay spend under ₹{tf.max_monthly_spend_inr:,.0f} (10%). "
            f"Pay in full 5 days before statement day to target {tf.projected_12mo_range}. [{reason}]"
        )
        return CoachChatResponse(reply=reply, provider="fallback", model="rule-template", used_live_llm=False)

    top_card = max(plan.card_plans, key=lambda c: c.utilization_pct, default=None)
    card_line = (
        f"Prioritize paying ₹{top_card.allocated_payment_inr:,.0f} on {top_card.name} before {top_card.safe_paydown_date} "
        f"(drops its utilization {top_card.utilization_pct}% → {top_card.post_payment_utilization_pct}%). "
        if top_card
        else ""
    )
    loan_line = (
        f"Crossing into {plan.home_loan_bridge.target_rate_pct}% saves ₹{plan.home_loan_bridge.monthly_emi_savings_inr:,.0f}/mo "
        f"(₹{plan.home_loan_bridge.lifetime_interest_saved_inr:,.0f} total)."
        if plan.home_loan_bridge and plan.home_loan_bridge.monthly_emi_savings_inr > 0
        else ""
    )
    reply = (
        f"For '{question[:60]}': {card_line}{plan.allocation.strategy_rationale} {loan_line} [{reason}]"
    ).strip()
    return CoachChatResponse(reply=reply, provider="fallback", model="rule-template", used_live_llm=False)


_OPENAI_COMPAT_URLS = {
    "openrouter": "https://openrouter.ai/api/v1/chat/completions",
    "groq": "https://api.groq.com/openai/v1/chat/completions",
    "openai": "https://api.openai.com/v1/chat/completions",
}


def _detect_provider() -> tuple[Optional[str], Optional[str], Optional[str]]:
    preferred = os.environ.get("LLM_PROVIDER", "").strip().lower()
    candidates = [
        ("openrouter", os.environ.get("OPENROUTER_API_KEY"), os.environ.get("OPENROUTER_MODEL", "nvidia/nemotron-3.5-lightning:free")),
        ("groq", os.environ.get("GROQ_API_KEY"), os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")),
        ("openai", os.environ.get("OPENAI_API_KEY"), os.environ.get("OPENAI_MODEL", "gpt-4o-mini")),
        ("gemini", os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"), os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")),
    ]
    if preferred:
        candidates.sort(key=lambda x: x[0] != preferred)
    for name, key, model in candidates:
        if key:
            return name, key.strip(), model
    return None, None, None


async def generate_coach_reply(
    req: AnalyzeRequest,
    plan: AnalyzeResponse,
    question: str,
    intent: str = "custom",
    history: Optional[list[ChatTurn]] = None,
) -> CoachChatResponse:
    """Call configured LLM provider grounded on computed plan + conversation history."""
    provider, api_key, model = _detect_provider()
    if not provider or not api_key or not model:
        return _deterministic_fallback(
            req,
            plan,
            intent,
            question,
            "Fallback mode: set OPENROUTER_API_KEY, GROQ_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY in backend/.env",
        )

    context = _format_context(req, plan)
    system_with_plan = f"{_SYSTEM_PROMPT}\n\nCOMPUTED_PLAN:\n{context}"
    recent_history = (history or [])[-10:]
    user_prompt = f"INTENT: {intent}\nUSER_REQUEST: {question}"

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            if provider in _OPENAI_COMPAT_URLS:
                headers = {
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                }
                if provider == "openrouter":
                    headers["X-Title"] = "ScoreCoach"
                messages = [{"role": "system", "content": system_with_plan}]
                for turn in recent_history:
                    messages.append({"role": turn.role, "content": turn.content})
                messages.append({"role": "user", "content": user_prompt})
                payload: dict = {
                    "model": model,
                    "temperature": 0.3,
                    "max_tokens": 900,
                    "messages": messages,
                }
                if provider == "openrouter":
                    payload["reasoning"] = {"effort": "low"} if "gpt-oss" in model else {"enabled": False}
                resp = await client.post(_OPENAI_COMPAT_URLS[provider], headers=headers, json=payload)
                if provider == "openrouter" and resp.status_code == 400 and "reasoning" in payload:
                    payload.pop("reasoning", None)
                    resp = await client.post(_OPENAI_COMPAT_URLS[provider], headers=headers, json=payload)
                resp.raise_for_status()
                msg = resp.json()["choices"][0]["message"]
                text = (msg.get("content") or "").strip()
                if not text:
                    raise ValueError("Empty assistant content returned")
                return CoachChatResponse(reply=text, provider=provider, model=model, used_live_llm=True)

            # Gemini REST API
            gemini_url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
                f"?key={api_key}"
            )
            gemini_contents = [
                {
                    "role": "model" if turn.role == "assistant" else "user",
                    "parts": [{"text": turn.content}],
                }
                for turn in recent_history
            ]
            gemini_contents.append({"role": "user", "parts": [{"text": user_prompt}]})
            resp = await client.post(
                gemini_url,
                json={
                    "systemInstruction": {"parts": [{"text": system_with_plan}]},
                    "contents": gemini_contents,
                    "generationConfig": {"temperature": 0.3, "maxOutputTokens": 600},
                },
            )
            resp.raise_for_status()
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
            return CoachChatResponse(reply=text, provider="gemini", model=model, used_live_llm=True)
    except Exception as exc:
        return _deterministic_fallback(
            req,
            plan,
            intent,
            question,
            f"Live {provider} call failed ({type(exc).__name__}); deterministic fallback used",
        )
