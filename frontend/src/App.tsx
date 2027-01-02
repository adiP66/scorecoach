import { TrendingUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  analyzeProfile,
  askCoach,
  downloadReminderIcs,
  fetchPresets,
  getOrAssignVariant,
  trackEvent,
} from './api'
import { AiChatStep } from './components/AiChatStep'
import { ArchitectureStep } from './components/ArchitectureStep'
import type { ChatIntent } from './components/CoachChatPanel'
import { CoachStep } from './components/CoachStep'
import { CrifConnectModal } from './components/CrifConnectModal'
import { EntryStep } from './components/EntryStep'
import { FunnelModal } from './components/FunnelModal'
import { ResearchStep } from './components/ResearchStep'
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  ChatMessage,
  CrifBureauReport,
  ExperimentVariant,
  GuardrailToggles,
  PresetProfile,
} from './types'

const INITIAL_REQUEST: AnalyzeRequest = {
  mode: 'cardholder',
  current_score: 712,
  extra_budget_inr: 25_000,
  cards: [
    {
      name: 'HDFC Millennia',
      credit_limit: 120_000,
      current_balance: 78_000,
      statement_day: 18,
      apr_pct: 42,
      is_oldest_card: true,
      is_lifetime_free: true,
    },
    {
      name: 'ICICI Amazon Pay',
      credit_limit: 80_000,
      current_balance: 36_000,
      statement_day: 24,
      apr_pct: 40,
      is_oldest_card: false,
      is_lifetime_free: true,
    },
  ],
  loans: [
    {
      name: 'SBI Home Loan',
      loan_type: 'home',
      is_secured: true,
      outstanding_principal: 3_500_000,
      interest_rate_pct: 8.75,
      monthly_emi_inr: 34_981,
      remaining_tenure_months: 180,
      dpd_status: 'on_time',
    },
    {
      name: 'HDFC Personal Loan',
      loan_type: 'personal',
      is_secured: false,
      outstanding_principal: 250_000,
      interest_rate_pct: 14.5,
      monthly_emi_inr: 8_605,
      remaining_tenure_months: 36,
      dpd_status: 'on_time',
    },
  ],
  home_loan: null,
  guardrails: {
    simulate_close_oldest_card: false,
    planned_new_inquiries: 0,
    has_unused_bnpl: true,
    paying_minimum_due_only: false,
    applying_for_loan_soon: false,
  },
  thin_file: {
    starter_fd_inr: 5_000,
    target_months: 12,
    has_bnpl_only: false,
  },
}

type ActiveView = 1 | 2 | 'ai' | 'research' | 'arch'

export function App() {
  const [step, setStep] = useState<ActiveView>(1)
  const [variant, setVariant] = useState<ExperimentVariant>(() => getOrAssignVariant())
  const [presets, setPresets] = useState<PresetProfile[]>([])
  const [request, setRequest] = useState<AnalyzeRequest>(INITIAL_REQUEST)
  const [result, setResult] = useState<AnalyzeResponse | null>(null)
  const [resultStale, setResultStale] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [funnelOpen, setFunnelOpen] = useState(false)
  const [crifOpen, setCrifOpen] = useState(false)
  const [crifReport, setCrifReport] = useState<CrifBureauReport | null>(null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  const userDirtyRef = useRef(false)
  const requestSeqRef = useRef(0)
  const budgetTimerRef = useRef<number | null>(null)
  const initialVariantRef = useRef(variant)

  useEffect(() => {
    void trackEvent('landing_viewed', initialVariantRef.current)
    fetchPresets()
      .then((list) => {
        setPresets(list)
        if (list[0] && !userDirtyRef.current) {
          setRequest({ ...list[0].payload, loans: list[0].payload.loans ?? [] })
        }
      })
      .catch(() => {})
    return () => {
      if (budgetTimerRef.current !== null) window.clearTimeout(budgetTimerRef.current)
    }
  }, [])

  const runAnalysis = async (payload: AnalyzeRequest, nextStep?: 1 | 2) => {
    const seq = ++requestSeqRef.current
    setLoading(true)
    setError(null)
    try {
      const resp = await analyzeProfile(payload)
      if (seq !== requestSeqRef.current) return
      setResult(resp)
      setResultStale(false)
      if (nextStep) setStep(nextStep)
    } catch (err) {
      if (seq !== requestSeqRef.current) return
      setError(err instanceof Error ? err.message : 'Unable to reach FastAPI engine')
    } finally {
      if (seq === requestSeqRef.current) setLoading(false)
    }
  }

  const handleRequestChange = (next: AnalyzeRequest) => {
    userDirtyRef.current = true
    setRequest(next)
    if (result) setResultStale(true)
  }

  const handleSelectPreset = async (preset: PresetProfile) => {
    userDirtyRef.current = true
    if (budgetTimerRef.current !== null) window.clearTimeout(budgetTimerRef.current)
    const normalized = { ...preset.payload, loans: preset.payload.loans ?? [] }
    setRequest(normalized)
    void trackEvent('preset_clicked', variant, { preset_id: preset.id })
    if (normalized.mode === 'thin_file') {
      void trackEvent('thin_file_selected', variant)
    }
    await runAnalysis(normalized, 2)
  }

  const handleSubmitEntry = async () => {
    userDirtyRef.current = true
    if (budgetTimerRef.current !== null) window.clearTimeout(budgetTimerRef.current)
    const sanitized: AnalyzeRequest = {
      ...request,
      cards: request.cards.map((c, idx) => ({
        ...c,
        name: c.name.trim() || `Card ${idx + 1}`,
      })),
      loans: (request.loans ?? []).map((ln, idx) => ({
        ...ln,
        name: ln.name.trim() || `Loan ${idx + 1}`,
      })),
    }
    setRequest(sanitized)
    void trackEvent(sanitized.mode === 'thin_file' ? 'thin_file_selected' : 'profile_submitted', variant)
    await runAnalysis(sanitized, 2)
  }

  const handleBudgetChange = (nextBudget: number) => {
    userDirtyRef.current = true
    const updated = { ...request, extra_budget_inr: nextBudget }
    setRequest(updated)
    setResultStale(true)
    if (budgetTimerRef.current !== null) window.clearTimeout(budgetTimerRef.current)
    budgetTimerRef.current = window.setTimeout(() => {
      void trackEvent('simulator_adjusted', variant, { extra_budget_inr: nextBudget })
      void runAnalysis(updated)
    }, 220)
  }

  const handleGuardrailChange = (nextGuardrails: GuardrailToggles) => {
    userDirtyRef.current = true
    if (budgetTimerRef.current !== null) window.clearTimeout(budgetTimerRef.current)
    const updated = { ...request, guardrails: nextGuardrails }
    setRequest(updated)
    void trackEvent('guardrail_tested', variant, { ...nextGuardrails })
    void runAnalysis(updated)
  }

  const handleTrackGoogleCalendar = (cardName: string, amount: number) => {
    void trackEvent('reminder_downloaded', variant, {
      channel: 'google_calendar',
      cardName,
      amount,
    })
  }

  const handleDownloadIcs = async (cardName: string, amount: number, statementDay: number) => {
    try {
      await downloadReminderIcs(cardName, amount, statementDay)
      void trackEvent('reminder_downloaded', variant, { channel: 'ics', cardName, amount })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download calendar alert')
    }
  }

  const handleSwitchVariant = (next: ExperimentVariant) => {
    localStorage.setItem('scorecoach_ab_variant', next)
    setVariant(next)
  }

  const handleApplyCrifReport = (report: CrifBureauReport, runAnalysisAfter: boolean) => {
    userDirtyRef.current = true
    if (budgetTimerRef.current !== null) window.clearTimeout(budgetTimerRef.current)
    setCrifReport(report)
    const normalized = { ...report.hydrated_profile, loans: report.hydrated_profile.loans ?? [] }
    setRequest(normalized)
    if (result && !runAnalysisAfter) setResultStale(true)
    setCrifOpen(false)
    void trackEvent(
      report.source_mode === 'crif_pdf_parsed' ? 'crif_pdf_uploaded' : 'crif_pull',
      variant,
      { source_mode: report.source_mode, tradelines: report.tradelines.length },
    )
    if (runAnalysisAfter) {
      void runAnalysis(normalized, 2)
    }
  }

  const handleAskInChat = async (question: string, intent: ChatIntent = 'custom', jumpToAi = false) => {
    const trimmed = question.trim()
    if (trimmed.length < 2 || chatLoading) return
    if (jumpToAi) {
      setStep('ai')
      void trackEvent('ai_chat_opened', variant)
    }
    const priorHistory = chatMessages.slice(-10).map(({ role, content }) => ({
      role,
      content: content.slice(0, 8000),
    }))
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
    }
    setChatMessages((prev) => [...prev, userMsg])
    setChatLoading(true)
    setChatError(null)
    void trackEvent('llm_coach_asked', variant)

    try {
      const res = await askCoach(request, trimmed, intent, priorHistory)
      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        provider: res.provider,
        model: res.model,
        used_live_llm: res.used_live_llm,
      }
      setChatMessages((prev) => [...prev, assistantMsg])
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'ScoreCoach AI unavailable')
    } finally {
      setChatLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7FAF8] text-[#0F172A]">
      {/* Minimalist Pill Header */}
      <header className="mx-auto flex max-w-5xl flex-col gap-2.5 px-3.5 pt-4 pb-2 sm:px-6 sm:pt-5 sm:pb-3 md:flex-row md:items-center md:justify-between">
        <button
          type="button"
          onClick={() => setStep(1)}
          className="inline-flex self-start items-center gap-2.5 rounded-full border border-[#CAD6CE] bg-white px-4 py-2 shadow-[0_3px_12px_-3px_rgba(15,23,42,0.10),0_1px_3px_rgba(15,23,42,0.06)] transition hover:border-[#16A34A]/45 md:self-auto"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#16A34A] text-white">
            <TrendingUp className="h-3.5 w-3.5 stroke-[2.5]" />
          </span>
          <span className="text-sm font-extrabold tracking-tight text-[#0F172A]">
            Score<span className="text-[#16A34A]">Coach</span>
          </span>
        </button>

        <nav className="flex w-full flex-wrap items-center justify-between gap-1 rounded-2xl border border-[#CAD6CE] bg-white p-1.5 text-xs font-medium shadow-[0_3px_12px_-3px_rgba(15,23,42,0.10),0_1px_3px_rgba(15,23,42,0.06)] md:w-auto md:justify-start md:rounded-full md:px-2 md:py-1.5">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-center transition md:flex-initial md:rounded-full md:px-3 md:py-1 ${
              step === 1 ? 'bg-[#ECFDF5] text-[#15803D] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Profile
          </button>
          <button
            type="button"
            disabled={!result}
            onClick={() => {
              if (!result) return
              if (resultStale) {
                void runAnalysis(request, 2)
              } else {
                setStep(2)
              }
            }}
            className={`flex-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-center transition disabled:opacity-35 md:flex-initial md:rounded-full md:px-3 md:py-1 ${
              step === 2 ? 'bg-[#ECFDF5] text-[#15803D] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Coach
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('ai')
              void trackEvent('ai_chat_opened', variant)
            }}
            className={`flex-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-center transition md:flex-initial md:rounded-full md:px-3 md:py-1 ${
              step === 'ai' ? 'bg-[#ECFDF5] text-[#15803D] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            AI Chat
          </button>
          <button
            type="button"
            onClick={() => setStep('research')}
            className={`flex-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-center transition md:flex-initial md:rounded-full md:px-3 md:py-1 ${
              step === 'research' ? 'bg-[#ECFDF5] text-[#15803D] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Research
          </button>
          <button
            type="button"
            onClick={() => setStep('arch')}
            className={`flex-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-center transition md:flex-initial md:rounded-full md:px-3 md:py-1 ${
              step === 'arch' ? 'bg-[#ECFDF5] text-[#15803D] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Architecture
          </button>
          <button
            type="button"
            onClick={() => setFunnelOpen(true)}
            className="flex-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-center text-[#64748B] hover:text-[#0F172A] md:flex-initial md:rounded-full md:px-3 md:py-1"
          >
            Funnel
          </button>
        </nav>
      </header>

      {/* Main */}
      <main className="mx-auto max-w-5xl px-3.5 py-4 sm:px-6 sm:py-6">
        {error && (
          <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {step === 1 && (
          <EntryStep
            request={request}
            presets={presets}
            variant={variant}
            loading={loading}
            crifReport={crifReport}
            onOpenCrif={() => setCrifOpen(true)}
            onChange={handleRequestChange}
            onSelectPreset={handleSelectPreset}
            onSubmit={handleSubmitEntry}
          />
        )}

        {step === 2 && result && (
          <CoachStep
            request={request}
            result={result}
            onBudgetChange={handleBudgetChange}
            onGuardrailChange={handleGuardrailChange}
            onGoogleCalendar={handleTrackGoogleCalendar}
            onDownloadIcs={handleDownloadIcs}
            onLaunchAiChat={(q, intent) => void handleAskInChat(q, intent, true)}
            onBack={() => setStep(1)}
            onNext={() => {
              setStep('ai')
              void trackEvent('ai_chat_opened', variant)
            }}
          />
        )}

        {step === 'ai' && (
          <AiChatStep
            profile={request}
            crifReport={crifReport}
            messages={chatMessages}
            loading={chatLoading}
            error={chatError}
            onSend={(q, intent) => void handleAskInChat(q, intent, false)}
            onClearChat={() => {
              setChatMessages([])
              setChatError(null)
            }}
            onOpenCrif={() => setCrifOpen(true)}
            onEditProfile={() => setStep(1)}
          />
        )}

        {step === 'research' && (
          <ResearchStep
            onTryFix={(presetId, jumpToStep) => {
              userDirtyRef.current = true
              if (budgetTimerRef.current !== null) window.clearTimeout(budgetTimerRef.current)
              const found = presets.find((p) => p.id === presetId)
              const payload = found
                ? { ...found.payload, loans: found.payload.loans ?? [] }
                : request
              setRequest(payload)
              void trackEvent('preset_clicked', variant, { preset_id: presetId, from: 'research' })
              void runAnalysis(payload, jumpToStep === 1 ? 1 : 2)
            }}
          />
        )}

        {step === 'arch' && <ArchitectureStep onBackToApp={() => setStep(result ? 2 : 1)} />}
      </main>

      <CrifConnectModal
        open={crifOpen}
        onClose={() => setCrifOpen(false)}
        onApplyReport={handleApplyCrifReport}
      />

      <FunnelModal
        open={funnelOpen}
        activeVariant={variant}
        onSwitchVariant={handleSwitchVariant}
        onClose={() => setFunnelOpen(false)}
      />
    </div>
  )
}

export default App

