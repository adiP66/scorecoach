import { ArrowUpRight, Building2, CheckCircle2, CreditCard, Plus, ShieldCheck, Sprout, Trash2 } from 'lucide-react'
import { formatINR } from '../api'
import type {
  AnalyzeRequest,
  CreditCardInput,
  CrifBureauReport,
  ExperimentVariant,
  LoanDpdStatus,
  LoanInput,
  LoanType,
  PresetProfile,
} from '../types'
import { NumericInput } from './NumericInput'

const LOAN_TYPE_OPTIONS: { value: LoanType; label: string; secured: boolean }[] = [
  { value: 'personal', label: 'Personal Loan', secured: false },
  { value: 'home', label: 'Home Loan', secured: true },
  { value: 'auto', label: 'Auto / Car Loan', secured: true },
  { value: 'education', label: 'Education Loan', secured: false },
  { value: 'gold', label: 'Gold Loan', secured: true },
  { value: 'bnpl', label: 'BNPL / Consumer Loan', secured: false },
]

const SECURED_TYPES = new Set<LoanType>(['home', 'auto', 'gold'])

interface EntryStepProps {
  request: AnalyzeRequest
  presets: PresetProfile[]
  variant: ExperimentVariant
  loading: boolean
  crifReport?: CrifBureauReport | null
  onOpenCrif?: () => void
  onChange: (next: AnalyzeRequest) => void
  onSelectPreset: (preset: PresetProfile) => void
  onSubmit: () => void
}

export function EntryStep({
  request,
  presets,
  variant,
  loading,
  crifReport,
  onOpenCrif,
  onChange,
  onSelectPreset,
  onSubmit,
}: EntryStepProps) {
  const isScoreFirst = variant === 'A_score_first'
  const loans = request.loans ?? []

  const updateCard = (idx: number, patch: Partial<CreditCardInput>) => {
    const cards = request.cards.map((c, i) => {
      if (i === idx) return { ...c, ...patch }
      if (patch.is_oldest_card) return { ...c, is_oldest_card: false }
      return c
    })
    onChange({ ...request, cards })
  }

  const totalCardBalance = request.cards.reduce((sum, c) => sum + c.current_balance, 0)
  const entrySliderMax = Math.max(150_000, Math.ceil(totalCardBalance / 1000) * 1000)

  const addCard = () => {
    if (request.cards.length >= 10) return
    const newCard: CreditCardInput = {
      name: `Card ${request.cards.length + 1}`,
      credit_limit: 100_000,
      current_balance: 25_000,
      statement_day: 15,
      apr_pct: 40,
      is_oldest_card: request.cards.length === 0,
      is_lifetime_free: true,
    }
    onChange({ ...request, cards: [...request.cards, newCard] })
  }

  const removeCard = (idx: number) => {
    onChange({ ...request, cards: request.cards.filter((_, i) => i !== idx) })
  }

  const addLoan = () => {
    if (loans.length >= 10) return
    const newLoan: LoanInput = {
      name: `Loan ${loans.length + 1}`,
      loan_type: 'personal',
      is_secured: false,
      outstanding_principal: 250_000,
      interest_rate_pct: 12.5,
      monthly_emi_inr: 8_500,
      remaining_tenure_months: 36,
      dpd_status: 'on_time',
    }
    onChange({ ...request, loans: [...loans, newLoan] })
  }

  const updateLoan = (idx: number, patch: Partial<LoanInput>) => {
    const nextLoans = loans.map((ln, i) => (i === idx ? { ...ln, ...patch } : ln))
    onChange({ ...request, loans: nextLoans })
  }

  const removeLoan = (idx: number) => {
    onChange({ ...request, loans: loans.filter((_, i) => i !== idx) })
  }

  return (
    <div className="space-y-8">
      {/* Minimal White & Green Hero */}
      <section className="pt-2 space-y-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#CAD6CE] bg-white px-3 py-1 text-xs font-medium text-[#475569] shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
            Manual Sim or CRIF Consent Sync · Zero Loan Spam
          </div>
          {onOpenCrif && (
            <button
              type="button"
              onClick={onOpenCrif}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#15803D] shadow-[0_2px_8px_-2px_rgba(22,163,74,0.16)] transition hover:bg-[#DCFCE7]"
            >
              <Building2 className="h-3.5 w-3.5" />
              {crifReport ? `Synced: ${crifReport.bureau_name} (${crifReport.score ?? 'N/T/C'})` : 'Connect CRIF Bureau'}
            </button>
          )}
        </div>

        <div className="space-y-3 max-w-3xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl leading-[1.08]">
            {isScoreFirst ? (
              <>
                Build a <span className="text-[#16A34A]">750+ credit score</span> with exact moves
              </>
            ) : (
              <>
                Stop losing credit points to{' '}
                <span className="text-[#16A34A]">hidden reporting traps</span>
              </>
            )}
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            {isScoreFirst
              ? 'Exact rupee card paydowns before bank reporting windows, mistake guardrails, and clear milestones to climb brackets faster.'
              : 'Most trackers just display your score after it drops. See per-card paydown targets and pre-statement dates before banks report.'}
          </p>
        </div>

        {/* 1-click preset tiles */}
        {presets.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
            {presets.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p)}
                className="group flex items-start justify-between gap-3 rounded-xl border border-[#CAD6CE] bg-white p-4 text-left shadow-[0_4px_16px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)] transition hover:border-[#16A34A]/55 hover:bg-[#F9FCFA]"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                    {idx === 2 ? <Sprout className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A]">{p.label}</div>
                    <div className="mt-1 text-xs text-[#64748B] leading-snug">{p.tagline}</div>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#94A3B8] transition group-hover:text-[#16A34A]" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Clean White Input Panel */}
      <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-6 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
        {crifReport && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs">
            <div className="flex min-w-0 items-start sm:items-center gap-2 text-[#14532D]">
              <CheckCircle2 className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-[#16A34A]" />
              <span className="min-w-0 break-words">
                Hydrated from <strong>{crifReport.bureau_name}</strong> ({crifReport.report_id}) ·{' '}
                {crifReport.tradelines.length} tradelines · {crifReport.inquiries_last_90d} recent inquiries
              </span>
            </div>
            {onOpenCrif && (
              <button
                type="button"
                onClick={onOpenCrif}
                className="font-semibold text-[#15803D] hover:underline"
              >
                Inspect Report
              </button>
            )}
          </div>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Or customize your numbers</h2>
            <p className="text-xs text-[#64748B]">Everything computes locally in your session.</p>
          </div>
          <div className="flex w-full sm:inline-flex sm:w-auto rounded-full border border-[#CAD6CE] bg-[#F3F7F4] p-1">
            <button
              type="button"
              onClick={() => onChange({ ...request, mode: 'cardholder' })}
              className={`flex-1 sm:flex-initial rounded-full px-3.5 py-1.5 text-center text-xs font-semibold transition ${
                request.mode === 'cardholder' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Cardholders
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...request, mode: 'thin_file' })}
              className={`flex-1 sm:flex-initial rounded-full px-3.5 py-1.5 text-center text-xs font-semibold transition ${
                request.mode === 'thin_file' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              No Card (0 → 750)
            </button>
          </div>
        </div>

        {request.mode === 'thin_file' ? (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)] sm:grid-cols-3">
            <label className="block text-xs text-[#475569]">
              Starter FD Amount (₹)
              <NumericInput
                min={2000}
                max={500000}
                value={request.thin_file.starter_fd_inr}
                onChange={(val) =>
                  onChange({
                    ...request,
                    thin_file: { ...request.thin_file, starter_fd_inr: val },
                  })
                }
                className="mt-1.5 w-full rounded-lg border px-3 py-2 text-base sm:text-sm font-semibold tabular-nums"
              />
            </label>
            <label className="block text-xs text-[#475569]">
              Target Horizon
              <select
                value={request.thin_file.target_months}
                onChange={(e) =>
                  onChange({
                    ...request,
                    thin_file: { ...request.thin_file, target_months: Number(e.target.value) as 6 | 12 },
                  })
                }
                className="mt-1.5 w-full rounded-lg border px-3 py-2 text-base sm:text-sm font-semibold"
              >
                <option value={6}>6 Months (First Score)</option>
                <option value={12}>12 Months (750+ Goal)</option>
              </select>
            </label>
            <label className="flex items-center gap-2.5 pt-1 sm:pt-5 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={request.thin_file.has_bnpl_only}
                onChange={(e) =>
                  onChange({
                    ...request,
                    thin_file: { ...request.thin_file, has_bnpl_only: e.target.checked },
                  })
                }
                className="h-4 w-4 shrink-0 accent-[#16A34A]"
              />
              Currently using BNPL / PayLater
            </label>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs text-[#475569]">
                Current Credit Score (300–900)
                <NumericInput
                  min={300}
                  max={900}
                  value={request.current_score ?? 715}
                  onChange={(val) => onChange({ ...request, current_score: val })}
                  className="mt-1.5 w-full rounded-lg border px-3 py-2 text-base sm:text-sm font-bold tabular-nums"
                />
              </label>
              <label className="block text-xs text-[#475569]">
                Extra Cash Available This Month:{' '}
                <span className="font-bold text-[#15803D] tabular-nums">{formatINR(request.extra_budget_inr)}</span>
                <input
                  type="range"
                  min={0}
                  max={entrySliderMax}
                  step={1000}
                  value={Math.min(entrySliderMax, request.extra_budget_inr)}
                  onChange={(e) => onChange({ ...request, extra_budget_inr: Number(e.target.value) })}
                  className="mt-3.5 w-full accent-[#16A34A]"
                />
              </label>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Cards ({request.cards.length}/10)
                </span>
                <button
                  type="button"
                  disabled={request.cards.length >= 10}
                  onClick={addCard}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Card
                </button>
              </div>

              {request.cards.map((card, idx) => (
                <div key={idx} className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-3.5 sm:p-4 space-y-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <input
                      type="text"
                      maxLength={60}
                      value={card.name}
                      onChange={(e) => updateCard(idx, { name: e.target.value })}
                      className="w-full sm:w-52 min-w-0 rounded-lg border px-2.5 py-1.5 text-base sm:text-sm font-semibold"
                    />
                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 text-xs text-[#475569]">
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={card.is_oldest_card}
                            onChange={(e) => updateCard(idx, { is_oldest_card: e.target.checked })}
                            className="h-3.5 w-3.5 accent-[#16A34A]"
                          />
                          Oldest
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={card.is_lifetime_free}
                            onChange={(e) => updateCard(idx, { is_lifetime_free: e.target.checked })}
                            className="h-3.5 w-3.5 accent-[#16A34A]"
                          />
                          LTF
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCard(idx)}
                        className="rounded-md p-1.5 text-[#94A3B8] hover:text-rose-600"
                        title="Remove card"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <label className="min-w-0 text-xs text-[#475569]">
                      Limit (₹)
                      <NumericInput
                        min={1000}
                        max={50000000}
                        value={card.credit_limit}
                        onChange={(val) => updateCard(idx, { credit_limit: val })}
                        className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                      />
                    </label>
                    <label className="min-w-0 text-xs text-[#475569]">
                      Current Spend (₹)
                      <NumericInput
                        min={0}
                        max={50000000}
                        value={card.current_balance}
                        onChange={(val) => updateCard(idx, { current_balance: val })}
                        className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                      />
                    </label>
                    <label className="min-w-0 text-xs text-[#475569]">
                      Statement Day
                      <NumericInput
                        min={1}
                        max={31}
                        value={card.statement_day}
                        onChange={(val) => updateCard(idx, { statement_day: val })}
                        className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                      />
                    </label>
                    <label className="min-w-0 text-xs text-[#475569]">
                      APR (%)
                      <NumericInput
                        min={0}
                        max={60}
                        allowDecimal
                        value={card.apr_pct}
                        onChange={(val) => updateCard(idx, { apr_pct: val })}
                        className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {/* Customizable Loans (Credit Mix & Payment History) */}
            <div className="space-y-3 border-t border-[#D6E0D9] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Loans ({loans.length}/10)
                  </span>
                  <span className="mt-0.5 block text-xs text-[#94A3B8] sm:mt-0 sm:ml-2 sm:inline">
                    Optional · affects credit mix, EMI load &amp; DPD payment history
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loans.length >= 10}
                  onClick={addLoan}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#DCFCE7] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Loan
                </button>
              </div>

              {loans.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#CFDAD3] bg-[#F8FAF9] px-4 py-3 text-xs text-[#64748B]">
                  No active loans added. Add any Home, Personal, Auto, Education, Gold, or BNPL loan to evaluate
                  credit mix and DPD payment-history impact.
                </p>
              ) : (
                loans.map((loan, idx) => (
                  <div key={idx} className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-3.5 sm:p-4 space-y-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <input
                        type="text"
                        maxLength={60}
                        value={loan.name}
                        onChange={(e) => updateLoan(idx, { name: e.target.value })}
                        className="w-full sm:w-52 min-w-0 rounded-lg border px-2.5 py-1.5 text-base sm:text-sm font-semibold"
                      />
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 text-xs">
                        <label className="inline-flex items-center gap-1.5 text-[#475569]">
                          <input
                            type="checkbox"
                            checked={loan.is_secured}
                            onChange={(e) => updateLoan(idx, { is_secured: e.target.checked })}
                            className="h-3.5 w-3.5 accent-[#16A34A]"
                          />
                          {loan.is_secured ? 'Secured' : 'Unsecured'}
                        </label>
                        <button
                          type="button"
                          onClick={() => removeLoan(idx)}
                          className="rounded-md p-1.5 text-[#94A3B8] hover:text-rose-600"
                          title="Remove loan"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      <label className="min-w-0 text-xs text-[#475569]">
                        Loan Type
                        <select
                          value={loan.loan_type}
                          onChange={(e) => {
                            const nextType = e.target.value as LoanType
                            updateLoan(idx, {
                              loan_type: nextType,
                              is_secured: SECURED_TYPES.has(nextType),
                            })
                          }}
                          className="mt-1 w-full rounded-lg border px-2 py-1.5 text-sm sm:text-xs font-medium"
                        >
                          {LOAN_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="min-w-0 text-xs text-[#475569]">
                        Payment History
                        <select
                          value={loan.dpd_status}
                          onChange={(e) => updateLoan(idx, { dpd_status: e.target.value as LoanDpdStatus })}
                          className="mt-1 w-full rounded-lg border px-2 py-1.5 text-sm sm:text-xs font-medium"
                        >
                          <option value="on_time">On Time (000)</option>
                          <option value="dpd_30">30+ Days Late</option>
                          <option value="dpd_60_plus">60+ Days Late</option>
                        </select>
                      </label>
                      <label className="min-w-0 text-xs text-[#475569]">
                        Balance (₹)
                        <NumericInput
                          min={0}
                          max={500000000}
                          value={loan.outstanding_principal}
                          onChange={(val) => updateLoan(idx, { outstanding_principal: val })}
                          className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                        />
                      </label>
                      <label className="min-w-0 text-xs text-[#475569]">
                        Rate (%)
                        <NumericInput
                          min={0}
                          max={60}
                          allowDecimal
                          value={loan.interest_rate_pct}
                          onChange={(val) => updateLoan(idx, { interest_rate_pct: val })}
                          className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                        />
                      </label>
                      <label className="min-w-0 text-xs text-[#475569]">
                        EMI (₹/mo)
                        <NumericInput
                          min={0}
                          max={10000000}
                          value={loan.monthly_emi_inr}
                          onChange={(val) => updateLoan(idx, { monthly_emi_inr: val })}
                          className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                        />
                      </label>
                      <label className="min-w-0 text-xs text-[#475569]">
                        Tenure (Mo)
                        <NumericInput
                          min={0}
                          max={420}
                          value={loan.remaining_tenure_months}
                          onChange={(val) => updateLoan(idx, { remaining_tenure_months: val })}
                          className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-base sm:text-sm tabular-nums"
                        />
                      </label>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={onSubmit}
            className="w-full sm:w-auto rounded-xl bg-[#16A34A] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#15803D] disabled:opacity-50"
          >
            {loading ? 'Calculating...' : 'Analyze Portfolio →'}
          </button>
        </div>
      </section>
    </div>
  )
}
