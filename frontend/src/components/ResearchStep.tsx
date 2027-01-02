import { ArrowUpRight, ChevronLeft, ChevronRight, MessageSquareQuote, Play, Sparkles } from 'lucide-react'
import { useState } from 'react'
import {
  REDDIT_QUOTES,
  RESEARCH_CLUSTERS,
  type RedditQuoteItem,
  type ResearchClusterId,
} from '../data/redditResearch'

interface ResearchStepProps {
  onTryFix: (
    presetId: RedditQuoteItem['tryPresetId'],
    targetStep: RedditQuoteItem['jumpToStep'],
  ) => void
}

const PAGE_SIZE = 4

export function ResearchStep({ onTryFix }: ResearchStepProps) {
  const [selected, setSelected] = useState<ResearchClusterId>('all')
  const [page, setPage] = useState(1)

  const filtered =
    selected === 'all'
      ? REDDIT_QUOTES
      : REDDIT_QUOTES.filter((q) => q.cluster === selected)

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIdx = (safePage - 1) * PAGE_SIZE
  const visibleQuotes = filtered.slice(startIdx, startIdx + PAGE_SIZE)
  const meta = RESEARCH_CLUSTERS.find((c) => c.id === selected)!

  const handleSelectCluster = (id: ResearchClusterId) => {
    setSelected(id)
    setPage(1)
  }

  return (
    <div className="space-y-6">
      {/* Header & Corpus Breakdown */}
      <section className="rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-6 space-y-5 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.11),0_2px_6px_-1px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-start sm:items-center gap-1.5 text-xs font-semibold text-[#15803D]">
              <MessageSquareQuote className="mt-0.5 sm:mt-0 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
              <span>User Problem Discovery · 20 Recent Threads · 419 Comments (519 Total / 23 Threads)</span>
            </div>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-extrabold text-[#0F172A]">
              What Borrowers Complain About &amp; How ScoreCoach Fixes It
            </h1>
            <p className="mt-1 text-xs text-[#64748B] max-w-3xl">
              {meta.commentCount} matched comments ({meta.sharePct}) — {meta.summary}
            </p>
          </div>
        </div>

        {/* Cluster Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {RESEARCH_CLUSTERS.map((c) => {
            const active = c.id === selected
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCluster(c.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#16A34A] text-white shadow-xs'
                    : 'border border-[#CFDAD3] bg-[#F8FAF9] text-[#334155] hover:border-[#16A34A]/50'
                }`}
              >
                {c.label} · {c.sharePct}
              </button>
            )
          })}
        </div>
      </section>

      {/* Paginated 2x2 Quote -> Fix Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visibleQuotes.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-[#CAD6CE] bg-white p-4 sm:p-5 space-y-4 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.10),0_1px_4px_rgba(15,23,42,0.06)]"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2 text-xs text-[#64748B]">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[#CFDAD3] bg-[#F8FAF9] px-2 py-0.5 font-semibold text-[#334155]">
                    {item.subreddit}
                  </span>
                  <span className="tabular-nums">{item.date}</span>
                  <span>· {item.speaker}</span>
                </div>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-[#475569] hover:text-[#15803D]"
                >
                  Thread <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="text-xs font-medium text-[#475569]">{item.threadTitle}</div>

              <blockquote className="rounded-xl border border-[#CFDAD3] bg-[#F8FAF9] p-3.5 text-xs leading-relaxed text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.05)] break-words">
                &ldquo;{item.quote}&rdquo;
              </blockquote>
            </div>

            <div className="border-t border-[#E2EAE4] pt-3.5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                  <span>{item.appFixTitle}</span>
                </div>
                <p className="text-xs text-[#64748B] leading-snug">{item.appFixDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => onTryFix(item.tryPresetId, item.jumpToStep)}
                className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-1 rounded-lg border border-[#BBF7D0] bg-[#ECFDF5] px-3 py-2 sm:py-1.5 text-xs font-semibold text-[#15803D] transition hover:bg-[#16A34A] hover:text-white"
              >
                <Play className="h-3 w-3 fill-current" />
                Try Fix
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-[#CAD6CE] bg-white px-4 py-3 text-xs shadow-[0_3px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="text-[#64748B] tabular-nums">
          Showing <span className="text-[#0F172A] font-semibold">{startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filtered.length)}</span> of{' '}
          <span className="text-[#0F172A] font-semibold">{filtered.length}</span> curated comments
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] px-2.5 py-1.5 font-medium text-[#334155] hover:border-[#16A34A]/50 disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPage(n)}
              className={`h-7 w-7 rounded-lg font-semibold tabular-nums transition ${
                n === safePage
                  ? 'bg-[#16A34A] text-white'
                  : 'border border-[#CFDAD3] bg-[#F8FAF9] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {n}
            </button>
          ))}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#CFDAD3] bg-[#F8FAF9] px-2.5 py-1.5 font-medium text-[#334155] hover:border-[#16A34A]/50 disabled:opacity-35"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
