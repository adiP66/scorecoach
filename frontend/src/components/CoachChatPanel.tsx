import { ArrowUpRight, Bot } from 'lucide-react'
import { useState } from 'react'

export type ChatIntent = 'custom' | 'explain_plan' | 'draft_bank_email' | 'check_decision'

interface CoachChatPanelProps {
  onLaunchChat: (question: string, intent: ChatIntent) => void
}

const QUICK_PROMPTS: {
  label: string
  intent: ChatIntent
  prompt: string
}[] = [
  {
    label: 'Explain my exact next step',
    intent: 'explain_plan',
    prompt: 'Explain my exact priority payments and reporting dates in plain English.',
  },
  {
    label: 'How fast can I cross 750+?',
    intent: 'custom',
    prompt: 'Based on my utilization and paydown budget, how many billing cycles will it take to cross 750+?',
  },
  {
    label: 'Should I close my oldest card?',
    intent: 'check_decision',
    prompt: 'Based on my numbers, should I close my oldest card or apply for a new card right now?',
  },
]

export function CoachChatPanel({ onLaunchChat }: CoachChatPanelProps) {
  const [question, setQuestion] = useState('')

  const handleLaunch = (q: string, intent: ChatIntent) => {
    const trimmed = q.trim()
    if (trimmed.length < 2) return
    onLaunchChat(trimmed, intent)
    setQuestion('')
  }

  return (
    <section className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-4 space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]">
          <Bot className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-[#0F172A]">Ask ScoreCoach AI</h3>
          <p className="text-xs text-[#64748B]">
            Pick a prompt or ask a question — opens straight in AI Chat
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp.intent}
            type="button"
            onClick={() => handleLaunch(qp.prompt, qp.intent)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#CFDAD3] bg-white px-3 py-1.5 text-left text-xs font-medium text-[#334155] shadow-xs transition hover:border-[#16A34A]/50 hover:text-[#15803D]"
          >
            {qp.label}
            <ArrowUpRight className="h-3 w-3 shrink-0 text-[#64748B]" />
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleLaunch(question, 'custom')
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about your cards, reporting dates, or bank negotiation..."
          className="flex-1 min-w-0 rounded-xl border border-[#C2D0C7] bg-white px-3.5 py-2.5 text-base sm:text-xs text-[#0F172A] placeholder:text-[#94A3B8]"
        />
        <button
          type="submit"
          disabled={question.trim().length < 2}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#15803D] disabled:opacity-50"
        >
          Ask in AI Chat
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  )
}
