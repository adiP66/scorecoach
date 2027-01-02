import {
  AlertTriangle,
  Bot,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Layers,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react'
import { useState } from 'react'
import { formatINR } from '../api'
import type { AnalyzeRequest, AnalyzeResponse, GuardrailToggles } from '../types'
import { type ChatIntent, CoachChatPanel } from './CoachChatPanel'

interface CoachStepProps {
  request: AnalyzeRequest
  result: AnalyzeResponse
  onBudgetChange: (nextBudget: number) => void
  onGuardrailChange: (nextGuardrails: GuardrailToggles) => void
  onGoogleCalendar: (cardName: string, amount: number) => void
  onDownloadIcs: (cardName: string, amount: number, statementDay: number) => void
  onLaunchAiChat: (question: string, intent: ChatIntent) => void
  onBack: () => void
  onNext: () => void
}

type ToolKey = 'allocation' | 'guardrails' | 'ai'

function utilBadgeStyle(utilPct: number) {
  if (utilPct > 30) {
    return {
      label: 'High >30%',
      pill: 'border-rose-200 bg-rose-50 text-rose-700',
      bar: 'bg-rose-500',
    }
  }
  if (utilPct > 10) {
    return {
      label: 'Watch 10–30%',
      pill: 'border-amber-200 bg-amber-50 text-amber-800',
      bar: 'bg-amber-500',
    }
  }
  return {
    label: 'Prime <10%',
    pill: 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]',
    bar: 'bg-[#16A34A]',
  }
}

interface CalendarAlertButtonsProps {
  googleCalendarUrl: string
  onGoogleCalendar: () => void
  onDownloadIcs: () => void
}

function CalendarAlertButtons({
  googleCalendarUrl,
  onGoogleCalendar,
  onDownloadIcs,
}: CalendarAlertButtonsProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
      {googleCalendarUrl && (
        <a
          href={googleCalendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onGoogleCalendar}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#15803D] transition hover:bg-[#16A34A] hover:text-white"
        >
          <CalendarPlus className="h-3.5 w-3.5 shrink-0" />
          Google Calendar
        </a>
      )}
      <button
        type="button"
        onClick={onDownloadIcs}
        title="Download .ics file for Apple Calendar or Outlook"
        className="inline-flex items-center gap-1 rounded-lg border border-[#CFDAD3] bg-white px-2 py-1.5 text-xs font-medium text-[#475569] transition hover:border-[#16A34A]/50 hover:text-[#15803D]"
      >
        <Download className="h-3 w-3 shrink-0" />
        .ics
      </button>
    </div>
  )
}

export function CoachStep({
  request,
  result,
  onBudgetChange,
  onGuardrailChange,
  onGoogleCalendar,
  onDownloadIcs,
  onLaunchAiChat,
  onBack,
  onNext,
}: CoachStepProps) {
  const [openTools, setOpenTools] = useState<Record<ToolKey, boolean>>({
    allocation: true,
    guardrails: false,
    ai: false,
  })

  const toggleTool = (key: ToolKey) => {
    setOpenTools((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  if (result.mode === 'thin_file' && result.thin_file_plan) {
    const tf = result.thin_file_plan
    return (
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-5 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-semibold text-[#15803D]">Thin-File Roadmap · 0 → 750+</div>
              <h2 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#0F172A]">{tf.projected_12mo_range}</h2>
            </div>
            <div className="text-xs text-[#64748B] tabular-nums">
              FD Limit:{' '}
              <span className="text-[#0F172A] font-semibold">{formatINR(tf.recommended_credit_limit_inr)}</span> · Max
              Spend: <span className="text-[#15803D] font-semibold">{formatINR(tf.max_monthly_spend_inr)}/mo</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {tf.milestones.map((m) => (
              <div key={m.month_label} className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 space-y-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                  <span className="font-semibold text-[#15803D]">{m.month_label}</span>
                  <span className="text-[#64748B]">Target Util &le;{m.target_utilization_pct}%</span>
                </div>
                <div className="text-sm font-bold text-[#0F172A]">{m.title}</div>
                <p className="text-xs text-[#475569] leading-relaxed">{m.action}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#CAD6CE] bg-white overflow-hidden shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <button
            type="button"
            onClick={() => toggleTool('guardrails')}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-left hover:bg-[#F8FAF9]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F172A]">Thin-File Traps to Avoid</div>
                <div className="text-xs text-[#64748B]">Common mistakes that delay your first 750 score</div>
              </div>
            </div>
            {openTools.guardrails ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
            )}
          </button>
          {openTools.guardrails && (
            <div className="border-t border-[#E2EAE4] px-4 py-3.5 sm:px-5 sm:py-4 space-y-2 text-xs text-[#334155]">
              {tf.avoid_list.map((item, i) => (
                <p key={i}>· {item}</p>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#CAD6CE] bg-white overflow-hidden shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <button
            type="button"
            onClick={() => toggleTool('ai')}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-left hover:bg-[#F8FAF9]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F172A]">Ask ScoreCoach AI</div>
                <div className="text-xs text-[#64748B]">Opens straight in AI Chat with your question</div>
              </div>
            </div>
            {openTools.ai ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
            )}
          </button>
          {openTools.ai && (
            <div className="border-t border-[#E2EAE4] p-3.5 sm:p-4">
              <CoachChatPanel onLaunchChat={onLaunchAiChat} />
            </div>
          )}
        </section>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-[#CAD6CE] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569] shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] hover:text-[#0F172A]"
          >
            ← Profile
          </button>
          <button
            type="button"
            onClick={onNext}
            className="rounded-xl bg-[#16A34A] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#15803D]"
          >
            Open AI Chat →
          </button>
        </div>
      </div>
    )
  }

  const proj = result.score_projection
  const g = request.guardrails

  const neededForUnder30 = Math.ceil(
    result.card_plans.reduce((sum, c) => sum + c.pay_to_under_30_inr, 0),
  )
  const neededForUnder10 = Math.ceil(
    result.card_plans.reduce((sum, c) => sum + c.pay_to_under_10_inr, 0),
  )
  const fullBalance = Math.ceil(result.total_balance_inr)
  const sliderMax = Math.max(150_000, Math.ceil(fullBalance / 500) * 500)

  const cardsOver30Post = result.card_plans.filter((c) => c.post_payment_utilization_pct > 30).length
  const sortedSchedule = result.card_plans
    .map((card, originalIdx) => ({ card, originalIdx }))
    .sort((a, b) => a.card.safe_paydown_date.localeCompare(b.card.safe_paydown_date))
  const earliestDeadline = sortedSchedule.find((entry) => entry.card.allocated_payment_inr > 0)?.card.safe_paydown_date
  const highRiskCount = result.guardrail_alerts.filter((a) => a.severity === 'high').length
  const warnCount = result.guardrail_alerts.filter((a) => a.severity !== 'info').length
  const infoCount = result.guardrail_alerts.length - warnCount

  const currentPct = proj
    ? Math.max(0, Math.min(100, ((proj.current_score - 300) / (900 - 300)) * 100))
    : 0
  const target750Pct = ((750 - 300) / (900 - 300)) * 100
  const signalPillClass =
    proj?.signal_tone === 'negative'
      ? 'border-rose-200 bg-rose-50 text-rose-700'
      : proj?.signal_label === 'Strong Positive Signal'
        ? 'border-[#16A34A]/40 bg-[#DCFCE7] text-[#14532D]'
        : 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'

  return (
    <div className="space-y-5">
      {/* 1. 3-Tile Credit Impact Strip */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {proj && (
          <div className="rounded-xl border border-[#CAD6CE] bg-white p-4 space-y-2.5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <span className="text-[#64748B]">Current Score &amp; Direction</span>
              <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${signalPillClass}`}>
                {proj.signal_label}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-extrabold text-[#0F172A]">{proj.current_score}</span>
              <span className="text-xs font-medium text-[#475569]">{proj.current_tier}</span>
            </div>
            {/* Score bracket ruler (300 -> 750 -> 900) */}
            <div className="space-y-1">
              <div className="relative h-2 w-full rounded-full bg-[#D6E1DA]">
                <div
                  className="absolute top-0 left-0 h-full rounded-full bg-[#16A34A] transition-all"
                  style={{ width: `${currentPct}%` }}
                />
                <div
                  title="750+ Prime Benchmark"
                  className="absolute -top-0.5 h-3 w-0.5 bg-[#0F172A]"
                  style={{ left: `${target750Pct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-[#64748B] tabular-nums">
                <span>300–900 Scale</span>
                <span>
                  {proj.points_to_next_tier > 0
                    ? `${proj.points_to_next_tier} pts to ${proj.next_tier_target}+`
                    : '800+ Prime Zone'}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-[#CAD6CE] bg-white p-4 space-y-2.5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <span className="text-[#64748B]">Overall Utilization</span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                result.card_plans.length === 0
                  ? 'border-[#CFDAD3] bg-[#F8FAF9] text-[#64748B]'
                  : cardsOver30Post > 0
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
              }`}
            >
              {result.card_plans.length === 0
                ? 'No cards'
                : cardsOver30Post > 0
                  ? `${cardsOver30Post} card(s) >30%`
                  : 'All <30% ✓'}
            </span>
          </div>
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-extrabold text-[#0F172A]">{result.overall_utilization_pct}%</span>
            <span className="text-xs font-bold text-[#15803D]">
              → {result.post_plan_overall_utilization_pct}%
            </span>
          </div>
          <div className="text-xs text-[#64748B] tabular-nums">
            {formatINR(result.total_balance_inr)} of {formatINR(result.total_credit_limit_inr)} total limit
          </div>
        </div>

        <div className="rounded-xl border border-[#CAD6CE] bg-white p-4 space-y-2.5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <span className="text-[#64748B]">Interest Saved &amp; Next Cutoff</span>
            {earliestDeadline && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#CFDAD3] bg-[#F8FAF9] px-2 py-0.5 text-[11px] font-medium text-[#334155] tabular-nums">
                <Clock className="h-3 w-3 shrink-0 text-[#16A34A]" />
                {earliestDeadline}
              </span>
            )}
          </div>
          <div className="text-2xl font-extrabold text-[#16A34A] tabular-nums">
            {formatINR(result.allocation.estimated_monthly_card_interest_saved_inr)}/mo
          </div>
          <div className="text-xs text-[#64748B] tabular-nums">
            Dodges ~{formatINR(result.allocation.estimated_monthly_card_interest_saved_inr * 12)}/yr revolving APR
          </div>
        </div>
      </section>

      {/* 2. Interactive Paydown Allocator + One-Click Smart Targets */}
      <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-5 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
        <div className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-sm font-bold text-[#0F172A]">
                Monthly Paydown Budget:{' '}
                <span className="text-[#15803D] tabular-nums">{formatINR(request.extra_budget_inr)}</span>
              </span>
              <div className="text-xs text-[#64748B] tabular-nums">
                To Cards: {formatINR(result.allocation.allocated_to_cards_inr)}
                {result.allocation.allocated_to_home_loan_inr > 0
                  ? ` · Home Loan: ${formatINR(result.allocation.allocated_to_home_loan_inr)}`
                  : ''}
                {result.allocation.unallocated_cash_inr > 0
                  ? ` · Leftover: ${formatINR(result.allocation.unallocated_cash_inr)}`
                  : ''}
              </div>
            </div>

            {result.total_balance_inr > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {neededForUnder30 > 0 && (
                  <button
                    type="button"
                    onClick={() => onBudgetChange(neededForUnder30)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition tabular-nums ${
                      request.extra_budget_inr === neededForUnder30
                        ? 'border-[#16A34A] bg-[#16A34A] text-white'
                        : 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D] hover:bg-[#DCFCE7]'
                    }`}
                  >
                    Clear &gt;30% ({formatINR(neededForUnder30)})
                  </button>
                )}
                {neededForUnder10 > 0 && (
                  <button
                    type="button"
                    onClick={() => onBudgetChange(neededForUnder10)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition tabular-nums ${
                      request.extra_budget_inr === neededForUnder10
                        ? 'border-[#16A34A] bg-[#16A34A] text-white'
                        : 'border-[#CFDAD3] bg-[#F8FAF9] text-[#334155] hover:border-[#16A34A]/50'
                    }`}
                  >
                    Hit &lt;10% ({formatINR(neededForUnder10)})
                  </button>
                )}
                {fullBalance > 0 && (
                  <button
                    type="button"
                    onClick={() => onBudgetChange(fullBalance)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition tabular-nums ${
                      request.extra_budget_inr === fullBalance
                        ? 'border-[#16A34A] bg-[#16A34A] text-white'
                        : 'border-[#CFDAD3] bg-[#F8FAF9] text-[#334155] hover:border-[#16A34A]/50'
                    }`}
                  >
                    Pay ₹0 Bal ({formatINR(fullBalance)})
                  </button>
                )}
              </div>
            )}
          </div>

          <input
            type="range"
            min={0}
            max={sliderMax}
            step={500}
            value={Math.min(sliderMax, request.extra_budget_inr)}
            onChange={(e) => onBudgetChange(Number(e.target.value))}
            className="w-full accent-[#16A34A]"
          />
          <p className="text-xs text-[#475569]">{result.allocation.strategy_rationale}</p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {result.card_plans.map((card, cardIdx) => {
            const stmtIdx = request.cards[cardIdx]?.statement_day ?? 15
            const recommendedPay = Math.max(card.allocated_payment_inr, card.pay_to_under_30_inr)
            const badge = utilBadgeStyle(card.post_payment_utilization_pct)
            const gapUnder30 = Math.max(0, Math.round(card.pay_to_under_30_inr - card.allocated_payment_inr))
            const gapUnder10 = Math.max(0, Math.round(card.pay_to_under_10_inr - card.allocated_payment_inr))

            return (
              <div key={`${card.name}-${cardIdx}`} className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 space-y-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-[#0F172A] break-words">{card.name}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${badge.pill}`}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                      {formatINR(card.current_balance)} / {formatINR(card.credit_limit)} · Stmt {card.next_statement_date}
                    </div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-[#CFDAD3] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#0F172A] tabular-nums">
                    {card.utilization_pct}% → {card.post_payment_utilization_pct}%
                  </span>
                </div>

                {/* Utilization bar with 30% threshold marker */}
                <div className="space-y-1">
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#D6E1DA]">
                    <div
                      className={`h-full rounded-full transition-all ${badge.bar}`}
                      style={{ width: `${Math.min(100, card.post_payment_utilization_pct)}%` }}
                    />
                    <div
                      title="30% Utilization Threshold"
                      className="absolute top-0 bottom-0 w-0.5 bg-[#0F172A]/45"
                      style={{ left: '30%' }}
                    />
                  </div>
                  <div className="text-[11px] text-[#475569] tabular-nums">
                    {gapUnder30 > 0 ? (
                      <span>Needs {formatINR(gapUnder30)} more to drop below 30%</span>
                    ) : gapUnder10 > 0 ? (
                      <span className="text-[#15803D]">Clears 30% ✓ · {formatINR(gapUnder10)} more reaches &lt;10% prime</span>
                    ) : (
                      <span className="text-[#15803D] font-medium">In prime &lt;10% zone ✓</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[#E2EAE4]">
                  <div>
                    <span className="text-[#64748B]">Pay </span>
                    <span className="font-bold text-[#15803D] tabular-nums">
                      {formatINR(card.allocated_payment_inr)}
                    </span>
                    <span className="text-[#64748B]"> by {card.safe_paydown_date}</span>
                  </div>
                  <CalendarAlertButtons
                    googleCalendarUrl={card.google_calendar_url}
                    onGoogleCalendar={() => onGoogleCalendar(card.name, recommendedPay)}
                    onDownloadIcs={() => onDownloadIcs(card.name, recommendedPay, stmtIdx)}
                  />
                </div>
              </div>
            )
          })}
        </div>

        {proj && <p className="text-xs text-[#64748B]">{proj.disclaimer}</p>}
      </section>

      {/* Credit Mix & Loans Summary (shown when user adds loans) */}
      {result.loan_health && (
        <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-4 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">Loans &amp; Credit Mix</h3>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  result.loan_health.any_dpd_flagged
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : result.loan_health.credit_mix_label === 'Unsecured Heavy'
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                }`}
              >
                {result.loan_health.any_dpd_flagged ? 'DPD Risk Flagged' : result.loan_health.credit_mix_label}
              </span>
            </div>
            <div className="text-xs text-[#64748B] tabular-nums">
              {result.loan_health.secured_count} Secured · {result.loan_health.unsecured_count} Unsecured · Balance{' '}
              <span className="font-semibold text-[#0F172A]">
                {formatINR(result.loan_health.total_outstanding_inr)}
              </span>{' '}
              · EMI{' '}
              <span className="font-semibold text-[#0F172A]">
                {formatINR(result.loan_health.total_monthly_emi_inr)}/mo
              </span>
            </div>
          </div>

          {request.loans.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {request.loans.map((loan, idx) => {
                const isSecured = loan.is_secured
                const typeLabels: Record<string, string> = {
                  home: 'Home Loan',
                  auto: 'Auto Loan',
                  gold: 'Gold Loan',
                  education: 'Education Loan',
                  personal: 'Personal Loan',
                  bnpl: 'BNPL / Consumer Loan',
                }
                const isHighAprUnsecured =
                  ['personal', 'bnpl'].includes(loan.loan_type) && loan.interest_rate_pct >= 14
                const dpdBadge =
                  loan.dpd_status === 'dpd_60_plus'
                    ? { label: '60+ DPD', cls: 'border-rose-200 bg-rose-50 text-rose-700' }
                    : loan.dpd_status === 'dpd_30'
                      ? { label: '30+ DPD', cls: 'border-rose-200 bg-rose-50 text-rose-700' }
                      : { label: 'On Time ✓', cls: 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]' }
                const tenureText =
                  loan.remaining_tenure_months >= 24 && loan.remaining_tenure_months % 12 === 0
                    ? `${loan.remaining_tenure_months / 12} yrs`
                    : `${loan.remaining_tenure_months} mo`

                return (
                  <div
                    key={`${loan.name}-${idx}`}
                    className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 space-y-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-[#0F172A] break-words">{loan.name}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              isSecured
                                ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#15803D]'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {isSecured ? 'Secured' : 'Unsecured'}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-[#64748B]">
                          {typeLabels[loan.loan_type] ?? loan.loan_type}
                          {isHighAprUnsecured ? ' · High APR' : ''}
                        </div>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${dpdBadge.cls}`}>
                        {dpdBadge.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#E2EAE4] text-xs tabular-nums">
                      <div>
                        <div className="text-[11px] text-[#64748B]">Balance</div>
                        <div className="font-semibold text-[#0F172A]">{formatINR(loan.outstanding_principal)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#64748B]">Rate</div>
                        <div className={`font-semibold ${isHighAprUnsecured ? 'text-amber-700' : 'text-[#0F172A]'}`}>
                          {loan.interest_rate_pct.toFixed(2).replace(/\.00$/, '')}% p.a.
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#64748B]">EMI</div>
                        <div className="font-semibold text-[#0F172A]">
                          {loan.monthly_emi_inr > 0 ? `${formatINR(loan.monthly_emi_inr)}/mo` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#64748B]">Tenure</div>
                        <div className="font-semibold text-[#0F172A]">{tenureText}</div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div
            className={`grid grid-cols-1 gap-2 ${
              result.loan_health.insights.length > 1 ? 'sm:grid-cols-2' : ''
            }`}
          >
            {result.loan_health.insights.map((ins, i) => (
              <div
                key={i}
                className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] px-3.5 py-2.5 text-xs text-[#334155]"
              >
                {ins}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Tool Dropdown Accordions */}
      <div className="space-y-3">
        {/* Tool 1: Strategy & Pre-Reporting Action Timeline */}
        <section className="rounded-2xl border border-[#CAD6CE] bg-white overflow-hidden shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <button
            type="button"
            onClick={() => toggleTool('allocation')}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-left hover:bg-[#F8FAF9]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Layers className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0F172A]">
                  Score Drivers &amp; Pre-Reporting Schedule
                  <span className="rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                    {sortedSchedule.length} reporting shields
                  </span>
                </div>
                <div className="text-xs text-[#64748B]">
                  Exact drivers moving your score + chronological T-5 paydown checklist
                </div>
              </div>
            </div>
            {openTools.allocation ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
            )}
          </button>
          {openTools.allocation && (
            <div className="border-t border-[#E2EAE4] p-4 sm:p-5 grid grid-cols-1 gap-5 lg:grid-cols-5">
              {/* Left: Score Uplift Drivers */}
              <div className="lg:col-span-2 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Why Score Moves
                </div>
                {proj && (
                  <div className="space-y-2">
                    {proj.drivers.map((d, i) => {
                      const isWarn = d.toLowerCase().startsWith('warning:')
                      return (
                        <div
                          key={i}
                          className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.05)] ${
                            isWarn
                              ? 'border-rose-200 bg-rose-50 text-rose-800'
                              : 'border-[#CFDAD3] bg-[#F8FAF9] text-[#334155]'
                          }`}
                        >
                          {isWarn ? (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                          ) : (
                            <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                          )}
                          <span className="leading-relaxed">{d}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Right: Chronological Reporting Checklist */}
              <div className="lg:col-span-3 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Chronological Reporting Windows (T-5 Shield)
                </div>
                <div className="space-y-2">
                  {sortedSchedule.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#CFDAD3] bg-[#F8FAF9] px-3.5 py-3 text-xs text-[#64748B]">
                      Add at least one credit card on Profile to see T-5 reporting shields.
                    </p>
                  ) : (
                    sortedSchedule.map(({ card: c, originalIdx }) => {
                      const stmtIdx = request.cards[originalIdx]?.statement_day ?? 15
                      const recommendedPay = Math.max(c.allocated_payment_inr, c.pay_to_under_30_inr)
                      return (
                        <div
                          key={`${c.name}-${originalIdx}`}
                          className="flex flex-col gap-2.5 rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-3.5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-[#16A34A] px-2 py-0.5 font-semibold text-white tabular-nums">
                                By {c.safe_paydown_date}
                              </span>
                              <span className="font-bold text-[#0F172A]">{c.name}</span>
                              <span className="text-[#64748B] tabular-nums">(Stmt: {c.next_statement_date})</span>
                            </div>
                            <p className="text-[#475569] leading-snug">{c.reporting_warning}</p>
                          </div>
                          <CalendarAlertButtons
                            googleCalendarUrl={c.google_calendar_url}
                            onGoogleCalendar={() => onGoogleCalendar(c.name, recommendedPay)}
                            onDownloadIcs={() => onDownloadIcs(c.name, recommendedPay, stmtIdx)}
                          />
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Tool 2: Mistake Guardrails Simulator */}
        <section className="rounded-2xl border border-[#CAD6CE] bg-white overflow-hidden shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <button
            type="button"
            onClick={() => toggleTool('guardrails')}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-left hover:bg-[#F8FAF9]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#0F172A]">
                  Mistake Guardrails Simulator
                  {warnCount > 0 ? (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        highRiskCount > 0
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {warnCount} active
                      {highRiskCount > 0 ? ` · ${highRiskCount} high risk` : ''}
                    </span>
                  ) : infoCount > 0 ? (
                    <span className="rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                      {infoCount} note{infoCount === 1 ? '' : 's'} · Low impact
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                      All clear ✓
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#64748B]">
                  Test closing your oldest card, hard inquiries, minimum-due trap, or BNPL before acting
                </div>
              </div>
            </div>
            {openTools.guardrails ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
            )}
          </button>
          {openTools.guardrails && (
            <div className="border-t border-[#E2EAE4] px-4 py-3.5 sm:px-5 sm:py-4 space-y-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex items-center gap-2 rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 text-xs font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    checked={g.simulate_close_oldest_card}
                    onChange={(e) => onGuardrailChange({ ...g, simulate_close_oldest_card: e.target.checked })}
                    className="h-4 w-4 shrink-0 accent-[#16A34A]"
                  />
                  Close oldest card?
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 text-xs font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    checked={g.paying_minimum_due_only}
                    onChange={(e) => onGuardrailChange({ ...g, paying_minimum_due_only: e.target.checked })}
                    className="h-4 w-4 shrink-0 accent-[#16A34A]"
                  />
                  Pay only Min Due?
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 text-xs font-medium text-[#334155]">
                  <input
                    type="checkbox"
                    checked={g.has_unused_bnpl}
                    onChange={(e) => onGuardrailChange({ ...g, has_unused_bnpl: e.target.checked })}
                    className="h-4 w-4 shrink-0 accent-[#16A34A]"
                  />
                  Unused BNPL line?
                </label>
                <label className="flex items-center justify-between gap-2 rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 text-xs font-medium text-[#334155]">
                  <span>New Inquiries</span>
                  <select
                    value={g.planned_new_inquiries}
                    onChange={(e) => onGuardrailChange({ ...g, planned_new_inquiries: Number(e.target.value) })}
                    className="rounded-md border px-2 py-1 text-sm sm:text-xs font-semibold"
                  >
                    {[0, 1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-2.5">
                {result.guardrail_alerts.length > 0 ? (
                  result.guardrail_alerts.map((alert) => {
                    const isHigh = alert.severity === 'high'
                    const isMed = alert.severity === 'medium'
                    const isSafeInquiry = alert.code === 'hard_inquiry_safe_window'
                    const badgeLabel = isHigh
                      ? 'high risk'
                      : isMed
                        ? 'medium risk'
                        : isSafeInquiry
                          ? 'low impact'
                          : 'note'
                    return (
                      <div
                        key={alert.code}
                        className={`rounded-xl border p-3.5 text-xs space-y-1.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] ${
                          isHigh
                            ? 'border-rose-200 bg-rose-50'
                            : isMed
                              ? 'border-amber-200 bg-amber-50'
                              : isSafeInquiry
                                ? 'border-[#BBF7D0] bg-[#ECFDF5]'
                                : 'border-[#CFDAD3] bg-[#F8FAF9]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-[#0F172A]">{alert.title}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              isHigh
                                ? 'bg-rose-100 text-rose-700'
                                : isMed
                                  ? 'bg-amber-100 text-amber-800'
                                  : isSafeInquiry
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                        <p className="text-[#475569]">{alert.impact_summary}</p>
                        <p className="font-semibold text-[#15803D]">→ {alert.recommendation}</p>
                      </div>
                    )
                  })
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-3 text-xs font-medium text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                    Zero guardrail traps triggered — your cards and application cadence are clean.
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Tool 3: Ask ScoreCoach AI */}
        <section className="rounded-2xl border border-[#CAD6CE] bg-white overflow-hidden shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
          <button
            type="button"
            onClick={() => toggleTool('ai')}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-left hover:bg-[#F8FAF9]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#0F172A]">Ask ScoreCoach AI</div>
                <div className="text-xs text-[#64748B]">
                  Pick a prompt or ask anything — opens straight in AI Chat
                </div>
              </div>
            </div>
            {openTools.ai ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
            )}
          </button>
          {openTools.ai && (
            <div className="border-t border-[#E2EAE4] p-3.5 sm:p-4">
              <CoachChatPanel onLaunchChat={onLaunchAiChat} />
            </div>
          )}
        </section>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-[#CAD6CE] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569] shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] hover:text-[#0F172A]"
        >
          ← Profile
        </button>
        <button
          type="button"
          onClick={onNext}
          className="rounded-xl bg-[#16A34A] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#15803D]"
        >
          Open AI Chat →
        </button>
      </div>
    </div>
  )
}
