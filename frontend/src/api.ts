import type {
  AnalyzeRequest,
  AnalyzeResponse,
  ChatTurn,
  CoachChatResponse,
  CrifBureauReport,
  CrifPullRequest,
  ExperimentVariant,
  FunnelEventName,
  FunnelSummary,
  PresetProfile,
} from './types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export function formatINR(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(value))
}

export function getOrCreateSessionId(): string {
  const key = 'scorecoach_session_id'
  let existing = localStorage.getItem(key)
  if (!existing) {
    existing = `sc_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`
    localStorage.setItem(key, existing)
  }
  return existing
}

export function getOrAssignVariant(): ExperimentVariant {
  const key = 'scorecoach_ab_variant'
  const existing = localStorage.getItem(key)
  if (existing === 'A_score_first' || existing === 'B_emi_savings') {
    return existing
  }
  const assigned: ExperimentVariant = Math.random() < 0.5 ? 'A_score_first' : 'B_emi_savings'
  localStorage.setItem(key, assigned)
  return assigned
}

export async function fetchPresets(): Promise<PresetProfile[]> {
  const res = await fetch(`${API_BASE}/api/presets`)
  if (!res.ok) throw new Error('Failed to load sample presets')
  return res.json()
}

async function parseApiError(res: Response, fallback: string): Promise<string> {
  const raw = await res.text().catch(() => '')
  if (!raw) return fallback
  try {
    const data = JSON.parse(raw) as { detail?: unknown }
    if (typeof data?.detail === 'string' && data.detail.trim()) {
      return data.detail
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      const msgs = data.detail
        .map((item) =>
          item && typeof item === 'object' && 'msg' in item && typeof item.msg === 'string'
            ? item.msg
            : null,
        )
        .filter((m): m is string => Boolean(m))
      if (msgs.length > 0) return msgs.join('; ')
    }
  } catch {
    // Non-JSON text error body
  }
  return raw.slice(0, 240)
}

export async function analyzeProfile(payload: AnalyzeRequest): Promise<AnalyzeResponse> {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to analyze profile'))
  }
  return res.json()
}

export async function askCoach(
  profile: AnalyzeRequest,
  question: string,
  intent: 'custom' | 'explain_plan' | 'draft_bank_email' | 'check_decision' = 'custom',
  history: ChatTurn[] = [],
): Promise<CoachChatResponse> {
  const res = await fetch(`${API_BASE}/api/coach`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, question, intent, history }),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Coach request failed'))
  }
  return res.json()
}

export async function pullCrifBureau(payload: CrifPullRequest): Promise<CrifBureauReport> {
  const res = await fetch(`${API_BASE}/api/crif/pull`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'CRIF bureau pull failed'))
  }
  return res.json()
}

export async function parseCrifPdf(file: File, password?: string): Promise<CrifBureauReport> {
  const form = new FormData()
  form.append('file', file)
  if (password && password.trim()) {
    form.append('password', password.trim())
  }
  const res = await fetch(`${API_BASE}/api/crif/parse-pdf`, {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Could not parse CRIF PDF report'))
  }
  return res.json()
}

export async function downloadReminderIcs(
  cardName: string,
  paydownAmountInr: number,
  statementDay: number,
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/reminder`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      card_name: cardName,
      paydown_amount_inr: paydownAmountInr,
      statement_day: statementDay,
    }),
  })
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Failed to generate .ics calendar alert'))
  }
  const blob = await res.blob()
  const disposition = res.headers.get('Content-Disposition') || ''
  const match = disposition.match(/filename="([^"]+)"/)
  const filename = match ? match[1] : 'scorecoach_reminder.ics'
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function trackEvent(
  eventName: FunnelEventName,
  variant: ExperimentVariant,
  metadata?: Record<string, unknown>,
): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: getOrCreateSessionId(),
        event_name: eventName,
        variant,
        metadata_json: metadata ? JSON.stringify(metadata) : null,
      }),
    })
  } catch {
    // Telemetry must never block core UX.
  }
}

export async function fetchFunnelSummary(): Promise<FunnelSummary> {
  const res = await fetch(`${API_BASE}/api/funnel`)
  if (!res.ok) throw new Error('Failed to load funnel telemetry')
  return res.json()
}
