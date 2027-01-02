import { AlertCircle, Building2, CheckCircle2, FileUp, Loader2, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import { formatINR, parseCrifPdf, pullCrifBureau } from '../api'
import type { CrifBureauReport } from '../types'

interface CrifConnectModalProps {
  open: boolean
  onClose: () => void
  onApplyReport: (report: CrifBureauReport, runAnalysisAfter: boolean) => void
}

const DEMO_PANS = [
  { label: 'Near-Prime 742 + Loan', pan: 'ABCDE1234N', name: 'Aditya Parkhe' },
  { label: 'High-Util 712 + Loan', pan: 'ABCDE1234H', name: 'Rohan Sharma' },
  { label: 'Thin-File / BNPL', pan: 'ABCDE1234T', name: 'Meera Nair' },
]

export function CrifConnectModal({ open, onClose, onApplyReport }: CrifConnectModalProps) {
  const [tab, setTab] = useState<'sandbox' | 'pdf'>('sandbox')
  const [fullName, setFullName] = useState('Aditya Parkhe')
  const [pan, setPan] = useState('ABCDE1234N')
  const [mobile, setMobile] = useState('9876543210')
  const [consent, setConsent] = useState(true)

  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfPassword, setPdfPassword] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<CrifBureauReport | null>(null)

  if (!open) return null

  const handlePull = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await pullCrifBureau({
        full_name: fullName.trim(),
        pan: pan.trim().toUpperCase(),
        mobile: mobile.trim(),
        consent_accepted: consent,
      })
      setReport(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CRIF bureau pull failed')
    } finally {
      setLoading(false)
    }
  }

  const handlePdfUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pdfFile) {
      setError('Choose a CRIF High Mark .pdf file first.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await parseCrifPdf(pdfFile, pdfPassword)
      setReport(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse CRIF PDF')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-2.5 sm:p-4 backdrop-blur-xs">
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start sm:items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0F172A]">CRIF High Mark Bureau Sync</h2>
              <p className="text-xs text-[#64748B]">
                Hydrate ScoreCoach directly via CRIF Sandbox B2B flow or your own CRIF PDF report
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#64748B] hover:bg-[#F3F7F4] hover:text-[#0F172A]"
            aria-label="Close CRIF modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex w-full flex-col gap-1 sm:inline-flex sm:w-auto sm:flex-row rounded-2xl sm:rounded-full border border-[#CAD6CE] bg-[#F3F7F4] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('sandbox')
              setError(null)
            }}
            className={`rounded-xl sm:rounded-full px-3.5 py-2 sm:py-1.5 text-center text-xs font-semibold transition ${
              tab === 'sandbox' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            CRIF Soft-Pull (Sandbox / B2B)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('pdf')
              setError(null)
            }}
            className={`rounded-xl sm:rounded-full px-3.5 py-2 sm:py-1.5 text-center text-xs font-semibold transition ${
              tab === 'pdf' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Upload CRIF Report PDF
          </button>
        </div>

        {tab === 'sandbox' ? (
          <form onSubmit={handlePull} className="space-y-4">
            <div className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] px-3.5 py-2.5 text-xs text-[#475569] leading-relaxed break-words">
              <span className="font-semibold text-[#15803D]">RBI CICRA 2005 Note:</span> Live server-to-server CRIF
              pulls require Regulated Entity (Bank/NBFC) or approved LSP API credentials (
              <code className="font-mono text-[#0F172A]">CRIF_API_URL</code> / <code className="font-mono text-[#0F172A]">CRIF_API_KEY</code>
              ). Without live B2B keys, this executes a faithful <strong>CRIF Sandbox</strong> soft-pull payload.
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider text-[#64748B]">Demo Profiles:</span>
              {DEMO_PANS.map((demo) => (
                <button
                  key={demo.pan}
                  type="button"
                  onClick={() => {
                    setPan(demo.pan)
                    setFullName(demo.name)
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                    pan.toUpperCase() === demo.pan
                      ? 'border-[#BBF7D0] bg-[#ECFDF5] font-semibold text-[#15803D]'
                      : 'border-[#CFDAD3] bg-white text-[#475569] hover:border-[#16A34A]/40'
                  }`}
                >
                  {demo.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs text-[#475569]">
                Full Name
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-base sm:text-xs font-medium"
                />
              </label>
              <label className="block text-xs text-[#475569]">
                PAN (10 chars)
                <input
                  type="text"
                  required
                  maxLength={10}
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-base sm:text-xs font-semibold uppercase tracking-wider"
                />
              </label>
              <label className="block text-xs text-[#475569]">
                Mobile (10 digits)
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  className="mt-1 w-full rounded-lg border px-3 py-2 text-base sm:text-xs font-medium tabular-nums"
                />
              </label>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-3 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#16A34A]"
              />
              <span>
                I explicitly authorize ScoreCoach (permissible purpose under RBI CICRA 2005) to fetch a soft-pull
                CRIF credit snapshot. Soft pulls do not impact credit score.
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#15803D] disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {loading ? 'Querying CRIF Connector...' : 'Pull CRIF Bureau Snapshot'}
            </button>
          </form>
        ) : (
          <form onSubmit={handlePdfUpload} className="space-y-4">
            <div className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] px-3.5 py-2.5 text-xs text-[#475569] leading-relaxed">
              Upload your own free annual <strong>CRIF High Mark PDF</strong>. Parsed strictly in memory inside FastAPI
              to extract your <code className="font-mono text-[#0F172A]">PERFORM CONSUMER</code> score, Credit Cards, and
              Housing Loan balance — nothing is stored on disk.
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex min-w-0 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#B6C5BC] bg-[#F8FAF9] p-4 text-center hover:border-[#16A34A]">
                <FileUp className="h-5 w-5 shrink-0 text-[#16A34A]" />
                <span className="max-w-full truncate text-xs font-medium text-[#0F172A]">
                  {pdfFile ? pdfFile.name : 'Select CRIF Report (.pdf)'}
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>

              <label className="block rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 text-xs text-[#475569]">
                PDF Password (if locked)
                <input
                  type="password"
                  value={pdfPassword}
                  onChange={(e) => setPdfPassword(e.target.value)}
                  placeholder="Optional (usually PAN or DOB)"
                  className="mt-2 w-full rounded-lg border px-3 py-2 text-base sm:text-xs text-[#0F172A]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || !pdfFile}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#15803D] disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
              {loading ? 'Parsing CRIF PDF...' : 'Parse CRIF PDF Report'}
            </button>
          </form>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {report && (
          <div className="rounded-xl border border-[#BBF7D0] bg-[#F8FAF9] p-3.5 sm:p-4 space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                <span className="text-xs font-bold text-[#0F172A]">{report.bureau_name}</span>
                <span className="rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-medium text-[#15803D]">
                  {report.score_model} · {report.score ?? 'N/T/C'}
                </span>
              </div>
              <span className="text-[11px] text-[#64748B] tabular-nums">
                {report.report_id} · {report.inquiries_last_90d} inquiries (90d)
              </span>
            </div>

            {report.tradelines.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-xs">
                  <thead className="border-b border-[#DCE5DF] text-[11px] text-[#64748B]">
                    <tr>
                      <th className="py-1.5 pr-3">Account</th>
                      <th className="py-1.5 pr-3">Lender</th>
                      <th className="py-1.5 pr-3">Limit / Sanctioned</th>
                      <th className="py-1.5 pr-3">Balance</th>
                      <th className="py-1.5">DPD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EAE4] text-[#334155]">
                    {report.tradelines.map((tl, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-3 font-medium text-[#0F172A]">{tl.account_type}</td>
                        <td className="py-2 pr-3 text-[#475569]">
                          {tl.lender} <span className="text-[11px] text-[#94A3B8]">{tl.account_number_masked}</span>
                        </td>
                        <td className="py-2 pr-3 tabular-nums">{formatINR(tl.sanctioned_or_limit_inr)}</td>
                        <td className="py-2 pr-3 tabular-nums">{formatINR(tl.current_balance_inr)}</td>
                        <td className="py-2 font-semibold text-[#15803D]">{tl.dpd_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {report.parse_warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                {report.parse_warnings.join(' ')}
              </div>
            )}

            <p className="text-[11px] text-[#64748B] leading-relaxed">{report.compliance_note}</p>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => onApplyReport(report, false)}
                className="rounded-xl border border-[#DCE5DF] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:border-[#16A34A]/50 hover:text-[#0F172A]"
              >
                Load Into Profile Only
              </button>
              <button
                type="button"
                onClick={() => onApplyReport(report, true)}
                className="rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#15803D]"
              >
                Sync &amp; Analyze Score →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
