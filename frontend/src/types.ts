export type UserMode = 'cardholder' | 'thin_file'
export type ExperimentVariant = 'A_score_first' | 'B_emi_savings'

export type FunnelEventName =
  | 'landing_viewed'
  | 'preset_clicked'
  | 'profile_submitted'
  | 'thin_file_selected'
  | 'simulator_adjusted'
  | 'guardrail_tested'
  | 'reminder_downloaded'
  | 'sure_bridge_clicked'
  | 'llm_coach_asked'
  | 'crif_pull'
  | 'crif_pdf_uploaded'
  | 'ai_chat_opened'

export interface CreditCardInput {
  name: string
  credit_limit: number
  current_balance: number
  statement_day: number
  apr_pct: number
  min_due_inr?: number | null
  is_oldest_card: boolean
  is_lifetime_free: boolean
}

export interface HomeLoanInput {
  outstanding_principal: number
  current_rate_pct: number
  remaining_tenure_years: number
  conversion_fee_inr: number
}

export type LoanType = 'home' | 'auto' | 'gold' | 'education' | 'personal' | 'bnpl'
export type LoanDpdStatus = 'on_time' | 'dpd_30' | 'dpd_60_plus'

export interface LoanInput {
  name: string
  loan_type: LoanType
  is_secured: boolean
  outstanding_principal: number
  interest_rate_pct: number
  monthly_emi_inr: number
  remaining_tenure_months: number
  dpd_status: LoanDpdStatus
}

export interface GuardrailToggles {
  simulate_close_oldest_card: boolean
  planned_new_inquiries: number
  has_unused_bnpl: boolean
  paying_minimum_due_only: boolean
  applying_for_loan_soon: boolean
}

export interface ThinFileInput {
  starter_fd_inr: number
  target_months: 6 | 12
  has_bnpl_only: boolean
}

export interface AnalyzeRequest {
  mode: UserMode
  current_score: number | null
  cards: CreditCardInput[]
  loans: LoanInput[]
  extra_budget_inr: number
  home_loan: HomeLoanInput | null
  guardrails: GuardrailToggles
  thin_file: ThinFileInput
}

export interface CardShieldPlan {
  name: string
  credit_limit: number
  current_balance: number
  utilization_pct: number
  status: 'optimal' | 'watch' | 'high_risk'
  pay_to_under_30_inr: number
  pay_to_under_10_inr: number
  allocated_payment_inr: number
  post_payment_balance_inr: number
  post_payment_utilization_pct: number
  next_statement_date: string
  safe_paydown_date: string
  reporting_warning: string
  google_calendar_url: string
}

export interface GuardrailAlert {
  code: string
  severity: 'high' | 'medium' | 'info'
  title: string
  impact_summary: string
  recommendation: string
}

export interface ScoreProjection {
  current_score: number
  projected_min_score: number
  projected_max_score: number
  net_delta_min: number
  net_delta_max: number
  current_tier: string
  projected_tier: string
  next_tier_target: number
  points_to_next_tier: number
  drivers: string[]
  disclaimer: string
}

export interface AllocationSummary {
  extra_budget_inr: number
  allocated_to_cards_inr: number
  allocated_to_home_loan_inr: number
  unallocated_cash_inr: number
  estimated_monthly_card_interest_saved_inr: number
  strategy_rationale: string
}

export interface TierRoadmapRow {
  min_score: number
  tier: string
  estimated_rate_pct: number
  emi_inr: number
  monthly_savings_inr: number
  total_savings_inr: number
}

export interface HomeLoanBridge {
  current_emi_inr: number
  target_rate_pct: number
  target_emi_inr: number
  monthly_emi_savings_inr: number
  lifetime_interest_saved_inr: number
  conversion_fee_inr: number
  fee_breakeven_months: number | null
  negotiation_readiness: string
  tier_roadmap: TierRoadmapRow[]
}

export interface ThinFileMilestone {
  month_label: string
  title: string
  action: string
  target_utilization_pct: number
}

export interface ThinFilePlan {
  starter_fd_inr: number
  recommended_credit_limit_inr: number
  max_monthly_spend_inr: number
  projected_6mo_range: string
  projected_12mo_range: string
  milestones: ThinFileMilestone[]
  avoid_list: string[]
}

export interface LoanHealthSummary {
  active_loan_count: number
  secured_count: number
  unsecured_count: number
  total_outstanding_inr: number
  total_monthly_emi_inr: number
  credit_mix_label: string
  any_dpd_flagged: boolean
  insights: string[]
}

export interface AnalyzeResponse {
  mode: UserMode
  overall_utilization_pct: number
  post_plan_overall_utilization_pct: number
  total_credit_limit_inr: number
  total_balance_inr: number
  card_plans: CardShieldPlan[]
  allocation: AllocationSummary
  score_projection: ScoreProjection | null
  guardrail_alerts: GuardrailAlert[]
  loan_health?: LoanHealthSummary | null
  home_loan_bridge: HomeLoanBridge | null
  thin_file_plan: ThinFilePlan | null
}

export interface PresetProfile {
  id: string
  label: string
  tagline: string
  payload: AnalyzeRequest
}

export interface CoachChatResponse {
  reply: string
  provider: string
  model: string
  used_live_llm: boolean
}

export interface FunnelSummary {
  steps: {
    step: string
    unique_sessions: number
    total_events: number
  }[]
  variants: {
    variant: ExperimentVariant
    sessions: number
    converted_sessions: number
    conversion_rate_pct: number
  }[]
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatMessage extends ChatTurn {
  id: string
  provider?: string
  model?: string
  used_live_llm?: boolean
}

export interface CrifTradeline {
  account_type: string
  lender: string
  account_number_masked: string
  status: string
  sanctioned_or_limit_inr: number
  current_balance_inr: number
  dpd_status: string
  reported_date: string | null
}

export interface CrifPullRequest {
  full_name: string
  pan: string
  mobile: string
  consent_accepted: boolean
}

export interface CrifBureauReport {
  source_mode: 'crif_live_b2b' | 'crif_sandbox' | 'crif_pdf_parsed'
  bureau_name: string
  score_model: string
  score: number | null
  report_id: string
  pulled_at_iso: string
  consent_timestamp_iso: string
  inquiries_last_90d: number
  tradelines: CrifTradeline[]
  hydrated_profile: AnalyzeRequest
  compliance_note: string
  parse_warnings: string[]
}

