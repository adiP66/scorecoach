import { Cpu, Database, Layers, MessageSquare, ShieldCheck, TrendingUp } from 'lucide-react'
import { useState } from 'react'

type ArchTab = 'system' | 'engine' | 'product'

export function ArchitectureStep({ onBackToApp }: { onBackToApp: () => void }) {
  const [tab, setTab] = useState<ArchTab>('system')

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#DCE5DF] bg-white p-6 space-y-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
              System Walkthrough &amp; Design Doc
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-[#0F172A]">How ScoreCoach Works Under the Hood</h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Built to turn passive credit tracking into actionable rupee splits, early reporting shields, credit-mix &amp; DPD repair, and grounded AI coaching.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToApp}
            className="shrink-0 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#15803D]"
          >
            Open Live Tool →
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-[#DCE5DF] bg-[#F3F7F4] p-1">
          <button
            type="button"
            onClick={() => setTab('system')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'system' ? 'bg-[#16A34A] text-white shadow-2xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            1. System &amp; AWS Stack
          </button>
          <button
            type="button"
            onClick={() => setTab('engine')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'engine' ? 'bg-[#16A34A] text-white shadow-2xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            2. Scoring, Loans &amp; CRIF Logic
          </button>
          <button
            type="button"
            onClick={() => setTab('product')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'product' ? 'bg-[#16A34A] text-white shadow-2xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            3. Discovery &amp; 10x Scale
          </button>
        </div>
      </section>

      {tab === 'system' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-2.5 shadow-2xs">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Layers className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">1. React + Vite Client</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                TypeScript + Tailwind v4 SPA with 1-click personas, customizable Cards &amp; Loans, CRIF PDF/Sandbox hydration, smart target chips, and A/B copy testing.
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-2.5 shadow-2xs">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Cpu className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">2. FastAPI + CRIF Engine</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Stateless REST endpoints (/api/analyze, /api/crif/pull, /api/crif/parse-pdf, /api/reminder, /api/coach, /api/events) backed by Pydantic v2 and a 12-test pytest suite.
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-2.5 shadow-2xs">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <MessageSquare className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">3. Multi-Turn AI Coach</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Dedicated AI Chat grounded on exact ₹ paydowns, reporting dates, loans, and DPD signals via OpenRouter (Nemotron 3.5) with deterministic template fallback.
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-2.5 shadow-2xs">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Database className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">4. Telemetry &amp; AWS</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                SQLite tracks adoption funnel events (/api/funnel). Multi-stage Dockerfile serves React + FastAPI on port 8000 for AWS App Runner or EC2 + Caddy.
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-bold text-[#0F172A]">Request Lifecycle (Single-Container Deployment)</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5 text-xs">
              {[
                ['POST /api/crif/*', 'Consent-gated Sandbox pull or AES CRIF B2C PDF parsing'],
                ['POST /api/analyze', 'Computes card splits, T-5 shields, loan mix & DPD drag'],
                ['POST /api/coach', 'Multi-turn AI Chat grounded on exact user portfolio'],
                ['POST /api/reminder', 'Streams RFC 5545 .ics pre-reporting calendar alerts'],
                ['POST /api/events', 'Logs anonymized funnel steps + 50/50 A/B variant'],
              ].map(([title, desc]) => (
                <div key={title} className="rounded-xl border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                  <div className="font-mono font-bold text-[#15803D]">{title}</div>
                  <div className="mt-1 text-[#475569]">{desc}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'engine' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <TrendingUp className="h-4 w-4 text-[#16A34A]" />
              Utilization Allocator &amp; Loan Credit-Mix Engine
            </div>
            <ol className="space-y-2.5 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#15803D]">Pass 1 — Minimum Due First:</strong> Protects payment history so no card triggers a 30+ DPD mark.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#15803D]">Pass 2 — Cut Any Card &gt;30% Utilization:</strong> Targets worst single-card spikes first, because one maxed card hurts even when total utilization is &lt;30%.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#15803D]">Pass 3 — Clear Highest APR Cards (36–42%):</strong> Pushes cards toward &lt;10% prime utilization and calculates 1-click smart target chips.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#15803D]">Pass 4 — Loans, Credit Mix &amp; DPD Penalties:</strong> Evaluates secured vs. unsecured mix, flags high-APR personal/BNPL loans, and surfaces 30+/60+ DPD drag.
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-3 shadow-2xs">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              Domain Guardrails &amp; CRIF PDF Ingestion
            </div>
            <ul className="space-y-2.5 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#0F172A]">Early Reporting Shield:</strong> Sets calendar alerts 5 days ahead of statement generation to account for 2026 weekly/mid-cycle reporting.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#0F172A]">Mistake Guardrails:</strong> Simulates closing an oldest card (limit shrinkage + age), hard-inquiry clustering, minimum-due traps, and unused BNPL lines.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#0F172A]">Thin-File (0 → 750) Mode:</strong> Gives non-cardholders a 12-month FD-backed card plan (&le;10% autopay utilization) instead of leaving them stuck.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#0F172A]">CRIF B2C PDF Parser:</strong> Decrypts AES-256 CRIF consumer PDFs in memory via <code className="font-mono">pypdf</code> + <code className="font-mono">pdfplumber</code> to hydrate cards, loans, DPD, and inquiries.
              </li>
            </ul>
          </section>
        </div>
      )}

      {tab === 'product' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Problem Discovery (23 Reddit Threads · 419 Recent 2025–2026 Comments)
            </h3>
            <ul className="space-y-2 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#15803D]">Credit Tiers Driving Borrowing Costs (19.3%):</strong> Borrowers at 710–749 get blocked from prime 750+/800+ brackets without knowing which card balances or inquiries are dragging them down.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#15803D]">Spam, Paywalls &amp; Stale Sync (11.0%):</strong> Broker apps push loan spam calls and paywall score guidance, while free trackers refresh only once a month.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#15803D]">Per-Card Spikes, Closures &amp; Thin-File (27.6% combined):</strong> 2026 weekly/biweekly reporting penalizes single-card spikes even when overall utilization is &lt;30%, and first-time borrowers lack a clear 0 → 750 path.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-[#DCE5DF] bg-white p-5 space-y-3 shadow-2xs">
            <h3 className="text-sm font-bold text-[#0F172A]">10x Scale &amp; Experimentation Plan</h3>
            <ul className="space-y-2 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#0F172A]">Built-In Adoption Telemetry:</strong> Tracks funnel steps plus live 50/50 A/B copy conversion (750+ Focus vs. Trap Shield) in /api/funnel.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#0F172A]">10x Traffic Bottlenecks Solved:</strong> Stateless FastAPI calculation scales horizontally; move SQLite → Postgres; cache bureau summaries in Redis; offload T-5 day WhatsApp reminders to Celery/SQS.
              </li>
              <li className="rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] p-3">
                <strong className="text-[#0F172A]">Production Bureau Integration:</strong> Pluggable adapter routes to live RBI CICRA B2B endpoints via <code className="font-mono">CRIF_API_URL</code> + <code className="font-mono">CRIF_API_KEY</code> while supporting direct CRIF PDF uploads today.
              </li>
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
