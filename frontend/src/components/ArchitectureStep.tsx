import { Cpu, Database, Layers, MessageSquare, ShieldCheck, TrendingUp } from 'lucide-react'
import { useState } from 'react'

type ArchTab = 'system' | 'engine' | 'product'

export function ArchitectureStep({ onBackToApp }: { onBackToApp: () => void }) {
  const [tab, setTab] = useState<ArchTab>('system')

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-4 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
              System Walkthrough &amp; Design Doc
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#0F172A]">How ScoreCoach Works Under the Hood</h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Built to turn passive credit tracking into actionable rupee splits, early reporting shields, credit-mix &amp; DPD repair, and grounded AI coaching.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToApp}
            className="w-full sm:w-auto shrink-0 rounded-xl bg-[#16A34A] px-4 py-2.5 sm:py-2 text-xs font-bold text-white shadow-sm hover:bg-[#15803D]"
          >
            Open Live Tool →
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex w-full sm:inline-flex sm:w-auto flex-wrap gap-1.5 rounded-xl border border-[#CAD6CE] bg-[#F3F7F4] p-1">
          <button
            type="button"
            onClick={() => setTab('system')}
            className={`w-full sm:w-auto text-left sm:text-center rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'system' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            1. System &amp; AWS Stack
          </button>
          <button
            type="button"
            onClick={() => setTab('engine')}
            className={`w-full sm:w-auto text-left sm:text-center rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'engine' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            2. Scoring, Loans &amp; CRIF Logic
          </button>
          <button
            type="button"
            onClick={() => setTab('product')}
            className={`w-full sm:w-auto text-left sm:text-center rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'product' ? 'bg-[#16A34A] text-white shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            3. Discovery &amp; 10x Scale
          </button>
        </div>
      </section>

      {tab === 'system' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-2.5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Layers className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">1. React + Vite Client</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                TypeScript + Tailwind v4 SPA with 1-click personas, customizable Cards &amp; Loans, CRIF PDF/Sandbox hydration, smart target chips, and A/B copy testing.
              </p>
            </div>

            <div className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-2.5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Cpu className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">2. FastAPI + CRIF Engine</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Stateless REST endpoints (/api/analyze, /api/crif/pull, /api/crif/parse-pdf, /api/reminder, /api/coach, /api/events) backed by Pydantic v2 and a 17-test pytest suite.
              </p>
            </div>

            <div className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-2.5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <MessageSquare className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">3. Multi-Turn AI Coach</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Rate-limited AI Chat grounded on exact ₹ paydowns, reporting dates, loans, and DPD signals via OpenRouter (Nemotron 3.5) / Groq / OpenAI / Gemini with deterministic template fallback.
              </p>
            </div>

            <div className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-2.5 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
                <Database className="h-4 w-4" />
              </div>
              <div className="text-sm font-bold text-[#0F172A]">4. Telemetry &amp; AWS</div>
              <p className="text-xs text-[#475569] leading-relaxed">
                SQLite tracks adoption funnel events (/api/funnel). Multi-stage Dockerfile serves React + FastAPI on port 8000 behind Caddy on EC2.
              </p>
            </div>
          </div>

          <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-3 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
            <h3 className="text-sm font-bold text-[#0F172A]">Request Lifecycle (Single-Container Deployment)</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5 text-xs">
              {[
                ['POST /api/crif/*', 'Consent-gated Sandbox pull or AES CRIF B2C PDF parsing'],
                ['POST /api/analyze', 'Computes card splits, T-5 shields, loan mix & DPD drag'],
                ['POST /api/coach', 'Multi-turn AI Chat grounded on exact user portfolio'],
                ['POST /api/reminder', 'Streams RFC 5545 .ics alerts (alongside 1-click Google Calendar links)'],
                ['POST /api/events', 'Logs anonymized funnel steps + 50/50 A/B variant'],
              ].map(([title, desc]) => (
                <div key={title} className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                  <div className="font-mono font-bold text-[#15803D] break-words">{title}</div>
                  <div className="mt-1 text-[#475569]">{desc}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'engine' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-3 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <TrendingUp className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>3-Pass Card Utilization Allocator</span>
            </div>
            <ol className="space-y-2.5 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#15803D]">Pass 1 — Minimum Due First:</strong> Protects payment history so no card triggers a 30+ DPD mark.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#15803D]">Pass 2 — Cut Any Card &gt;30% Utilization:</strong> Targets worst single-card spikes first, because one maxed card hurts even when total utilization is &lt;30%.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#15803D]">Pass 3 — Clear Highest APR Cards (36–42%):</strong> Pushes cards toward &lt;10% prime utilization and calculates 1-click smart target chips (routing leftover cash to Home Loan prepayment if configured).
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-3 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
              <span>Diagnostics, Guardrails &amp; CRIF Ingestion</span>
            </div>
            <ul className="space-y-2.5 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#0F172A]">Loan Credit-Mix &amp; DPD Diagnostics:</strong> Evaluates secured vs. unsecured mix, flags high-APR personal/BNPL loans, and surfaces 30+/60+ DPD drag separately from card allocation.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#0F172A]">Early Reporting Shield:</strong> Generates 1-click Google Calendar T-5 reminders (plus .ics downloads) ahead of statement generation to account for 2026 weekly/mid-cycle reporting.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#0F172A]">Context-Aware Mistake Guardrails:</strong> Simulates closing an oldest card (limit shrinkage + age), context-aware hard inquiries (safe window vs. cooldown), minimum-due traps, and unused BNPL lines.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#0F172A]">Thin-File &amp; CRIF PDF Parser:</strong> Gives non-cardholders a 12-month FD-backed card plan (0 → 750) and decrypts AES-256 CRIF consumer PDFs in memory via <code className="font-mono">pypdf</code> + <code className="font-mono">pdfplumber</code>.
              </li>
            </ul>
          </section>
        </div>
      )}

      {tab === 'product' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-3 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Problem Discovery (20 Recent Threads · 419 2025–2026 Comments; 519 Total / 23 Threads)
            </h3>
            <ul className="space-y-2 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#15803D]">Credit Tiers Driving Borrowing Costs (19.3%):</strong> Borrowers at 710–749 get blocked from prime 750+/800+ brackets without knowing which card balances or inquiries are dragging them down.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#15803D]">Spam, Paywalls &amp; Stale Sync (11.0%):</strong> Broker apps push loan spam calls and paywall score guidance, while free trackers refresh only once a month.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#15803D]">Per-Card Spikes, Closures &amp; Thin-File (27.6% combined):</strong> 2026 weekly/biweekly reporting penalizes single-card spikes even when overall utilization is &lt;30%, and first-time borrowers lack a clear 0 → 750 path.
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-3 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]">
            <h3 className="text-sm font-bold text-[#0F172A]">10x Scale &amp; Experimentation Plan</h3>
            <ul className="space-y-2 text-xs text-[#334155]">
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#0F172A]">Built-In Adoption Telemetry:</strong> Tracks funnel steps plus live 50/50 A/B copy conversion (750+ Focus vs. Trap Shield) in /api/funnel via SQLite today.
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#0F172A]">Planned 10x Scale Path:</strong> FastAPI calculation is already stateless; next scale steps are migrating SQLite → Postgres, caching bureau summaries in Redis, and adding async T-5 notifications via Celery/SQS (currently 1-click Google Calendar + .ics).
              </li>
              <li className="rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] p-3 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
                <strong className="text-[#0F172A]">Production Bureau Integration:</strong> Pluggable adapter routes to live RBI CICRA B2B endpoints via <code className="font-mono">CRIF_API_URL</code> + <code className="font-mono">CRIF_API_KEY</code> while supporting direct CRIF PDF uploads today.
              </li>
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
