import { ArrowUp, Building2, Check, Copy, Plus, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatINR } from '../api'
import type { AnalyzeRequest, ChatMessage, CrifBureauReport } from '../types'
import type { ChatIntent } from './CoachChatPanel'

interface AiChatStepProps {
  profile: AnalyzeRequest
  crifReport: CrifBureauReport | null
  messages: ChatMessage[]
  loading: boolean
  error: string | null
  onSend: (question: string, intent?: ChatIntent) => void
  onClearChat: () => void
  onOpenCrif: () => void
  onEditProfile: () => void
}

const STARTER_PROMPTS: {
  label: string
  hint: string
  intent: ChatIntent
  prompt: string
}[] = [
  {
    label: 'Exact split to hit <10%',
    hint: 'Card-by-card rupee breakdown',
    intent: 'custom',
    prompt: 'What exact rupee split gets every single card under 10% reported utilization before its statement date?',
  },
  {
    label: 'Explain my priority plan',
    hint: 'Safe dates & utilization math',
    intent: 'explain_plan',
    prompt: 'Explain my exact priority card payments, safe paydown dates, and utilization math in plain English.',
  },
  {
    label: 'Should I close my oldest card?',
    hint: 'Check limit & history impact',
    intent: 'check_decision',
    prompt: 'Based on my numbers, what happens if I close my oldest card or open a new inquiry right now?',
  },
  {
    label: 'Audit my score risks',
    hint: 'Fastest path to 750+',
    intent: 'custom',
    prompt: 'What is holding my score back the most right now, and how fast can I cross 750+?',
  },
]

function renderInlineMarkdown(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return tokens.map((tok, idx) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#0F172A]">
          {tok.slice(2, -2)}
        </strong>
      )
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-[#EEF3EF] px-1.5 py-0.5 font-mono text-[13px] text-[#0F172A]"
        >
          {tok.slice(1, -1)}
        </code>
      )
    }
    return <span key={idx}>{tok}</span>
  })
}

function renderFormattedReply(text: string) {
  const lines = text.split('\n')
  const blocks: React.ReactNode[] = []
  let listItems: string[] = []
  let listType: 'ul' | 'ol' | null = null

  const flushList = (keyBase: number) => {
    if (!listItems.length || !listType) return
    if (listType === 'ul') {
      blocks.push(
        <ul key={`ul-${keyBase}`} className="my-2 list-disc space-y-1.5 pl-5 marker:text-[#64748B]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-7">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>,
      )
    } else {
      blocks.push(
        <ol key={`ol-${keyBase}`} className="my-2 list-decimal space-y-1.5 pl-5 marker:text-[#64748B]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-7">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ol>,
      )
    }
    listItems = []
    listType = null
  }

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushList(idx)
      return
    }

    const ulMatch = trimmed.match(/^[*\-•]\s+(.+)$/)
    if (ulMatch) {
      if (listType !== 'ul') flushList(idx)
      listType = 'ul'
      listItems.push(ulMatch[1])
      return
    }

    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/)
    if (olMatch) {
      if (listType !== 'ol') flushList(idx)
      listType = 'ol'
      listItems.push(olMatch[1])
      return
    }

    flushList(idx)

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/)
    if (headingMatch) {
      blocks.push(
        <h4 key={`h-${idx}`} className="pt-2 pb-1 text-[15px] font-semibold text-[#0F172A]">
          {renderInlineMarkdown(headingMatch[1])}
        </h4>,
      )
      return
    }

    blocks.push(
      <p key={`p-${idx}`} className="my-2 first:mt-0 last:mb-0 leading-7">
        {renderInlineMarkdown(trimmed)}
      </p>,
    )
  })

  flushList(lines.length)
  return blocks
}

export function AiChatStep({
  profile,
  crifReport,
  messages,
  loading,
  error,
  onSend,
  onClearChat,
  onOpenCrif,
  onEditProfile,
}: AiChatStepProps) {
  const [input, setInput] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [input])

  const totalLimit = profile.cards.reduce((sum, c) => sum + c.credit_limit, 0)
  const totalBalance = profile.cards.reduce((sum, c) => sum + c.current_balance, 0)
  const utilPct = totalLimit > 0 ? Math.round((totalBalance / totalLimit) * 100) : 0

  const handleSubmit = () => {
    if (loading || input.trim().length < 2) return
    onSend(input, 'custom')
    setInput('')
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600)
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-180px)] min-h-[420px] max-w-3xl flex-col sm:h-[calc(100dvh-145px)] sm:min-h-[520px]">
      {/* Minimal Gemini/ChatGPT Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2EAE4]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <Sparkles className="h-4 w-4 text-[#16A34A]" />
            <h1 className="text-sm font-semibold text-[#0F172A]">ScoreCoach AI</h1>
          </div>
          <span className="max-w-full truncate rounded-full bg-[#EEF3EF] px-2.5 py-0.5 text-[11px] sm:text-xs text-[#475569] tabular-nums">
            {profile.mode === 'thin_file'
              ? `Thin-File · ${formatINR(profile.thin_file.starter_fd_inr)} FD`
              : `${profile.current_score ?? 715} · ${profile.cards.length} cards (${utilPct}%)${
                  (profile.loans?.length ?? 0) > 0 ? ` · ${profile.loans.length} loans` : ''
                }`}
            {crifReport ? ' · CRIF synced' : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={onOpenCrif}
            className="inline-flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#15803D] transition hover:bg-[#ECFDF5]"
          >
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            {crifReport ? 'CRIF' : 'Connect CRIF'}
          </button>
          <button
            type="button"
            onClick={onEditProfile}
            className="rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#475569] transition hover:bg-[#EEF3EF] hover:text-[#0F172A]"
          >
            Profile
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex items-center gap-1 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#475569] transition hover:bg-[#EEF3EF] hover:text-[#0F172A]"
            >
              <Plus className="h-3.5 w-3.5" />
              New chat
            </button>
          )}
        </div>
      </div>

      {/* Open Editorial Conversation Canvas */}
      <div className="flex-1 overflow-y-auto py-4 sm:py-6 pr-1">
        {messages.length === 0 && !loading ? (
          <div className="flex min-h-full flex-col items-center justify-center px-1 sm:px-2 py-2 text-center">
            <div className="mb-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#16A34A]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
              How can I help your score today?
            </h2>
            <p className="mt-2 max-w-md text-xs sm:text-sm text-[#64748B]">
              Ask about exact paydowns, statement cutoffs, loan mix, or score risks — grounded strictly in your numbers.
            </p>
            <div className="mt-5 sm:mt-7 grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  disabled={loading}
                  onClick={() => onSend(sp.prompt, sp.intent)}
                  className="rounded-2xl border border-[#CAD6CE] bg-white px-4 py-3 sm:py-3.5 text-left shadow-[0_3px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_rgba(15,23,42,0.05)] transition hover:border-[#16A34A]/50 hover:bg-[#F8FAF9]"
                >
                  <div className="text-sm font-medium text-[#0F172A]">{sp.label}</div>
                  <div className="mt-0.5 text-xs text-[#64748B]">{sp.hint}</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-8 pb-4">
            {messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[90%] sm:max-w-[82%] break-words rounded-3xl border border-[#CFDAD3] bg-[#EEF3EF] px-4 py-2.5 sm:px-5 sm:py-3 text-[15px] leading-6 text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.05)] whitespace-pre-wrap">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="group flex items-start gap-2.5 sm:gap-3.5">
                  <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#16A34A]">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-[15px] text-[#1E293B]">
                      {renderFormattedReply(m.content)}
                    </div>
                    <div className="mt-2.5 flex items-center gap-3 text-xs text-[#64748B]">
                      <button
                        type="button"
                        onClick={() => void handleCopy(m.id, m.content)}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition hover:bg-[#EEF3EF] hover:text-[#0F172A]"
                        title="Copy reply"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      {m.model && (
                        <span className="truncate opacity-80">
                          {m.used_live_llm ? m.model : 'Rule-based fallback'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ),
            )}

            {loading && (
              <div className="flex items-start gap-2.5 sm:gap-3.5">
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#16A34A]">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                </div>
                <div className="pt-1 text-sm text-[#64748B] animate-pulse">
                  Checking your numbers…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Floating Pill Composer */}
      <div className="pt-2 pb-1">
        {error && <p className="mb-2 px-2 text-xs text-rose-600">{error}</p>}
        <div className="flex items-end gap-2 rounded-3xl border border-[#CAD6CE] bg-white px-3 py-2 sm:px-4 sm:py-2.5 shadow-[0_6px_22px_-4px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.06)] transition focus-within:border-[#16A34A]/60 focus-within:ring-2 focus-within:ring-[#16A34A]/10">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask ScoreCoach AI anything about your credit score…"
            className="max-h-40 flex-1 resize-none bg-transparent py-1.5 text-base sm:text-[15px] leading-6 text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || input.trim().length < 2}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white transition hover:bg-[#15803D] disabled:bg-[#E2EAE4] disabled:text-[#94A3B8]"
          >
            <ArrowUp className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] text-[#64748B]">
          Grounded in ScoreCoach&apos;s computed plan · Educational estimate, not official bureau advice.
        </p>
      </div>
    </div>
  )
}
