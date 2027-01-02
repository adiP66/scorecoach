import { BarChart3, RefreshCw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchFunnelSummary } from '../api'
import type { ExperimentVariant, FunnelSummary } from '../types'

interface FunnelModalProps {
  open: boolean
  activeVariant: ExperimentVariant
  onSwitchVariant: (next: ExperimentVariant) => void
  onClose: () => void
}

export function FunnelModal({ open, activeVariant, onSwitchVariant, onClose }: FunnelModalProps) {
  const [data, setData] = useState<FunnelSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const summary = await fetchFunnelSummary()
      setData(summary)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load funnel metrics')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open) void load()
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-2.5 sm:p-4 backdrop-blur-xs">
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#15803D]">
              <BarChart3 className="h-4 w-4 shrink-0" />
              Live SQLite Telemetry
            </div>
            <h3 className="mt-1 text-base sm:text-lg font-bold text-[#0F172A]">Adoption Funnel &amp; A/B Experiment</h3>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={load}
              className="rounded-lg border border-[#CFDAD3] p-1.5 text-[#64748B] hover:text-[#0F172A]"
              title="Refresh counts"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#CFDAD3] p-1.5 text-[#64748B] hover:text-[#0F172A]"
              aria-label="Close funnel modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-[#475569] break-all">
            Active Variant: <span className="font-mono font-semibold text-[#15803D]">{activeVariant}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onSwitchVariant('A_score_first')}
              className={`flex-1 sm:flex-initial rounded-lg px-2.5 py-1.5 sm:py-1 text-xs font-semibold ${
                activeVariant === 'A_score_first'
                  ? 'bg-[#16A34A] text-white'
                  : 'border border-[#CFDAD3] bg-white text-[#64748B]'
              }`}
            >
              A (750+ Focus)
            </button>
            <button
              type="button"
              onClick={() => onSwitchVariant('B_emi_savings')}
              className={`flex-1 sm:flex-initial rounded-lg px-2.5 py-1.5 sm:py-1 text-xs font-semibold ${
                activeVariant === 'B_emi_savings'
                  ? 'bg-[#16A34A] text-white'
                  : 'border border-[#CFDAD3] bg-white text-[#64748B]'
              }`}
            >
              B (Trap Shield)
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {data && (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {data.variants.length === 0 ? (
                <div className="text-xs text-[#64748B]">No sessions logged yet.</div>
              ) : (
                data.variants.map((v) => (
                  <div key={v.variant} className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                    <div className="text-xs font-semibold text-[#0F172A] break-all">{v.variant}</div>
                    <div className="mt-1 text-2xl font-extrabold text-[#16A34A] tabular-nums">
                      {v.conversion_rate_pct}%
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {v.converted_sessions} converted / {v.sessions} sessions
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-1.5">
              {data.steps.map((s) => (
                <div
                  key={s.step}
                  className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] px-3 py-2 text-xs"
                >
                  <span className="font-mono text-[#334155] break-all">{s.step}</span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">
                    {s.unique_sessions} sessions ({s.total_events})
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
