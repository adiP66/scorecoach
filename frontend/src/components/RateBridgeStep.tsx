import { ArrowRight, Building2, CheckCircle2, FileText, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { askCoach, formatINR } from '../api'
import type { AnalyzeRequest, AnalyzeResponse, CoachChatResponse } from '../types'

interface RateBridgeStepProps {
  request: AnalyzeRequest
  result: AnalyzeResponse
  onBack: () => void
  onSureBridgeClick: () => void
}

export function RateBridgeStep({ request, result, onBack, onSureBridgeClick }: RateBridgeStepProps) {
  const [drafting, setDrafting] = useState(false)
  const [draftResp, setDraftResp] = useState<CoachChatResponse | null>(null)
  const bridge = result.home_loan_bridge
  const proj = result.score_projection

  const handleSureAction = async () => {
    onSureBridgeClick()
    setDrafting(true)
    try {
      const res = await askCoach(
        request,
        'Draft an internal RLLR spread conversion email to my existing bank using my exact loan numbers.',
        'draft_bank_email',
      )
      setDraftResp(res)
    } finally {
      setDrafting(false)
    }
  }

  return (
    <div className="space-y-6">
      {bridge ? (
        <>
          <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-5 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#15803D]">
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              Existing-Lender Rate Leverage
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] leading-tight">
                Unlock{' '}
                <span className="text-[#16A34A] tabular-nums">
                  {formatINR(bridge.lifetime_interest_saved_inr)}
                </span>{' '}
                without switching banks
              </h2>
              <p className="mt-1.5 text-sm text-[#475569]">{bridge.negotiation_readiness}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                <div className="text-xs text-[#64748B]">Current EMI</div>
                <div className="mt-1 text-lg sm:text-xl font-extrabold text-[#0F172A] tabular-nums">
                  {formatINR(bridge.current_emi_inr)}
                </div>
              </div>
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 shadow-[0_1px_3px_rgba(22,163,74,0.10)]">
                <div className="text-xs text-[#64748B]">Target EMI @ {bridge.target_rate_pct}%</div>
                <div className="mt-1 text-lg sm:text-xl font-extrabold text-[#15803D] tabular-nums">
                  {formatINR(bridge.target_emi_inr)}
                </div>
              </div>
              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 shadow-[0_1px_3px_rgba(22,163,74,0.10)]">
                <div className="text-xs text-[#64748B]">Monthly Saved</div>
                <div className="mt-1 text-lg sm:text-xl font-extrabold text-[#15803D] tabular-nums">
                  {formatINR(bridge.monthly_emi_savings_inr)}/mo
                </div>
              </div>
              <div className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
                <div className="text-xs text-[#64748B]">Fee Break-Even</div>
                <div className="mt-1 text-lg sm:text-xl font-extrabold text-[#0F172A] tabular-nums">
                  {bridge.fee_breakeven_months !== null ? `${bridge.fee_breakeven_months} mo` : 'N/A'}
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-4 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">CIBIL Spread Ladder</h3>
              <p className="text-xs text-[#64748B]">
                Even 1 point across 750 or 800 changes your bank&apos;s risk spread.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#CAD6CE] text-[#64748B]">
                    <th className="py-2.5 pr-4 font-semibold">CIBIL Bracket</th>
                    <th className="py-2.5 pr-4 font-semibold">Est. Rate</th>
                    <th className="py-2.5 pr-4 font-semibold">Monthly EMI</th>
                    <th className="py-2.5 pr-4 font-semibold">Monthly Saved</th>
                    <th className="py-2.5 font-semibold">Total Saved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EAE4]">
                  {bridge.tier_roadmap.map((row) => {
                    const isNextTier =
                      proj && proj.points_to_next_tier > 0 && proj.next_tier_target === row.min_score
                    return (
                      <tr key={row.tier} className={isNextTier ? 'bg-[#ECFDF5] font-semibold' : ''}>
                        <td className="py-3 pr-4 text-[#0F172A]">
                          {row.tier}
                          {isNextTier && (
                            <span className="ml-2 rounded-full bg-[#16A34A] px-2 py-0.5 text-xs font-bold text-white">
                              Next Target
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-[#334155] tabular-nums">{row.estimated_rate_pct}%</td>
                        <td className="py-3 pr-4 text-[#334155] tabular-nums">{formatINR(row.emi_inr)}</td>
                        <td className="py-3 pr-4 font-semibold text-[#15803D] tabular-nums">
                          {formatINR(row.monthly_savings_inr)}
                        </td>
                        <td className="py-3 font-semibold text-[#15803D] tabular-nums">
                          {formatINR(row.total_savings_inr)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-3 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
          <h2 className="text-xl font-extrabold text-[#0F172A]">
            Reach 750+ before signing your next loan
          </h2>
          <p className="text-sm text-[#475569]">
            Toggle <strong>Include Loan</strong> on Step 1 to simulate exact monthly EMI &amp; lifetime interest savings for an existing home loan.
          </p>
        </section>
      )}

      {/* Bank Rate Negotiation Draft */}
      <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-4 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
              <FileText className="h-4 w-4 shrink-0 text-[#16A34A]" />
              Draft Existing-Bank Rate Conversion Email
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Request an internal RLLR spread reset with your current bank—no new-bank processing fees or paperwork.
            </p>
          </div>
          <button
            type="button"
            disabled={drafting}
            onClick={handleSureAction}
            className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#15803D] disabled:opacity-50"
          >
            {drafting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Generate Bank Draft'}
            {!drafting && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>

        {draftResp && (
          <div className="rounded-xl border border-[#BBF7D0] bg-[#F8FAF9] p-4 text-xs text-[#334155] space-y-2 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[#15803D] font-semibold">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                Ready to send to your Branch Manager
              </span>
              <span className="text-[#64748B]">
                {draftResp.used_live_llm ? `${draftResp.provider} · ${draftResp.model}` : 'Template'}
              </span>
            </div>
            <div className="whitespace-pre-line leading-relaxed text-[#334155]">{draftResp.reply}</div>
          </div>
        )}
      </section>

      <div className="flex justify-start">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-[#CAD6CE] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569] shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] hover:text-[#0F172A]"
        >
          ← Back to Coach
        </button>
      </div>
    </div>
  )
}
