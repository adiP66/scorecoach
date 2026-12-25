export type ResearchClusterId =
  | 'all'
  | 'home_loan'
  | 'utilization'
  | 'apps_spam'
  | 'thin_file'
  | 'guardrails'

export interface ResearchClusterMeta {
  id: ResearchClusterId
  label: string
  commentCount: number
  sharePct: string
  summary: string
}

export interface RedditQuoteItem {
  id: string
  cluster: Exclude<ResearchClusterId, 'all'>
  date: string
  subreddit: string
  upvotes: number
  threadTitle: string
  url: string
  speaker: 'Post Author' | 'Top Comment' | 'Banker Reply'
  quote: string
  appFixTitle: string
  appFixDesc: string
  tryPresetId: 'salaried_high_util' | 'home_loan_near_tier' | 'thin_file_starter'
  jumpToStep: 1 | 2 | 3
}

export const RESEARCH_CLUSTERS: ResearchClusterMeta[] = [
  {
    id: 'all',
    label: 'All Problems',
    commentCount: 419,
    sharePct: '100%',
    summary: '419 substantive 2025–2026 comments across 20 threads (519 total across 23 threads).',
  },
  {
    id: 'home_loan',
    label: 'Home Loan Rate Tiers',
    commentCount: 81,
    sharePct: '19.3%',
    summary: 'Borrowers lose lakhs to higher CIBIL spreads or get told rate cuts are only for new applicants.',
  },
  {
    id: 'apps_spam',
    label: 'App Spam & Stale Sync',
    commentCount: 46,
    sharePct: '11.0%',
    summary: 'Broker platforms flood users with calls; trackers show stale monthly data without ₹ actions.',
  },
  {
    id: 'thin_file',
    label: 'Thin-File & BNPL',
    commentCount: 40,
    sharePct: '9.5%',
    summary: 'No-card or stalled borrowers get rejected for unsecured cards while preparing for future loans.',
  },
  {
    id: 'guardrails',
    label: 'Closures & Inquiries',
    commentCount: 39,
    sharePct: '9.3%',
    summary: 'Confusion over closing old cards / PayLater lines or stacking hard inquiries before loans.',
  },
  {
    id: 'utilization',
    label: 'Utilization & Reporting',
    commentCount: 37,
    sharePct: '8.8%',
    summary: '2026 weekly/biweekly reporting & single-card spikes drop CIBIL even when paying before due date.',
  },
]

export const REDDIT_QUOTES: RedditQuoteItem[] = [
  {
    id: 'q_hl_hdfc_fee',
    cluster: 'home_loan',
    date: '2026-04-13',
    subreddit: 'r/IndiaFinance',
    upvotes: 14,
    threadTitle: 'Is it worth paying ₹3,540 to reduce home loan rate from 7.35% to 7.2%?',
    url: 'https://www.reddit.com/r/IndiaFinance/comments/1skh9eo/is_it_worth_paying_3540_to_reduce_my_home_loan/',
    speaker: 'Post Author',
    quote:
      'HDFC is offering a rate conversion from 7.35% to 7.2% with a ₹3,540 conversion fee. Replies noted 7.20% requires CIBIL 800+ and banks charge a spread-reset fee even on floating loans.',
    appFixTitle: 'Conversion-Fee Break-Even Math',
    appFixDesc:
      'Computes exact monthly EMI saved and how many months it takes to recover your bank conversion fee.',
    tryPresetId: 'home_loan_near_tier',
    jumpToStep: 3,
  },
  {
    id: 'q_hl_new_only',
    cluster: 'home_loan',
    date: '2026-11-28',
    subreddit: 'r/indianrealestate',
    upvotes: 2,
    threadTitle: 'HDFC Home Loans: Latest Rate | Nov 2026',
    url: 'https://www.reddit.com/r/indianrealestate/comments/1y7gunb/hdfc_home_loans_latest_rate_nov_2026/',
    speaker: 'Top Comment',
    quote:
      'Your spread is not going to change automatically. These lower rates are applicable to new applications only.',
    appFixTitle: 'AI-Drafted Existing-Bank Negotiation Email',
    appFixDesc:
      'Generates an RLLR internal conversion email once your CIBIL crosses 750+/800+ so you negotiate before switching.',
    tryPresetId: 'home_loan_near_tier',
    jumpToStep: 3,
  },
  {
    id: 'q_hl_784',
    cluster: 'home_loan',
    date: '2026-08-09',
    subreddit: 'r/indianrealestate',
    upvotes: 1,
    threadTitle: 'Home Loan Rates & Offers : August 2026',
    url: 'https://www.reddit.com/r/indianrealestate/comments/1vjjp5w/home_loan_rates_offers_august_2026/',
    speaker: 'Top Comment',
    quote:
      'Which banks can give home loan at lower than 7.25% at a CIBIL of 784, and funding around 83%?',
    appFixTitle: 'Tier Ladder (750 / 780 / 800+)',
    appFixDesc:
      'Maps every CIBIL tier onto estimated spread, EMI, and remaining-tenure savings.',
    tryPresetId: 'home_loan_near_tier',
    jumpToStep: 3,
  },
  {
    id: 'q_hl_799_banker',
    cluster: 'home_loan',
    date: '2025-03-08',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 104,
    threadTitle: 'Realised the importance of even 1 point in CIBIL score today',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1j6gn8c/realised_the_importance_of_even_1_point_in_cibil/',
    speaker: 'Banker Reply',
    quote:
      'Union Bank gives 8.1% for 800+ and 8.2% for 750-799, and my score was 799. Banker replied: For 799 CIBIL I have provided 0.25% to 0.5% concession from sanctioning authority—just don’t budge.',
    appFixTitle: 'Points-to-Next-Bracket Leverage',
    appFixDesc:
      'Shows borrowers exactly how many points away they are from the next pricing tier.',
    tryPresetId: 'home_loan_near_tier',
    jumpToStep: 3,
  },
  {
    id: 'q_util_axis',
    cluster: 'utilization',
    date: '2026-11-24',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 3,
    threadTitle: 'Random drop in CIBIL score',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1y4igkc/random_drop_in_cibil_score/',
    speaker: 'Post Author',
    quote:
      'My CIBIL score suddenly dropped by 8 points. Combined limit is ~10L (6L ICICI, 4L other cards). Avg usage is ~5% every month — top reply: Mainly due to 77% on your Axis card + biweekly reporting.',
    appFixTitle: 'Per-Card Utilization Shield',
    appFixDesc:
      'Flags individual cards >30% even when combined utilization looks low across all cards.',
    tryPresetId: 'home_loan_near_tier',
    jumpToStep: 2,
  },
  {
    id: 'q_util_weekly',
    cluster: 'utilization',
    date: '2026-04-20',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 1,
    threadTitle: 'Credit Utilisation',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1sqjphh/credit_utilisation/',
    speaker: 'Post Author',
    quote:
      'Unknowingly I reached credit utilisation of 45% then prepaid it before my statement generation date 20 April, but still got credit score down. Replies: reported weekly since April 1.',
    appFixTitle: 'Early T-5 Shield & Mid-Cycle Alert',
    appFixDesc:
      'Generates .ics reminders 5 days ahead of reporting and warns against mid-cycle spikes.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_util_28pct',
    cluster: 'utilization',
    date: '2026-01-25',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 2,
    threadTitle: 'CIBIL score dropped even though utilization was under 30%',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1qmiv96/cibil_score_dropped_even_though_utilization_was/',
    speaker: 'Post Author',
    quote:
      'Last month my CIBIL was 790 with 5% overall utilization. This month I used my SBI card up to ~28% (15% average across cards) and my score dropped.',
    appFixTitle: 'Sub-10% Prime Zone Target',
    appFixDesc:
      'Calculates both exact ₹ to cross 30% and ₹ to reach the optimal <10% zone.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_util_2months',
    cluster: 'utilization',
    date: '2024-09-30',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 21,
    threadTitle: 'The Truth About Increasing Your CIBIL Score',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1fsrhxs/the_truth_about_increasing_your_cibil_score_what/',
    speaker: 'Top Comment',
    quote:
      'My friend has been using a credit card for 2 months now but still the credit report says no credit history found. P.S. he pays off his bills the next day of bill generation.',
    appFixTitle: 'Reporting Cycle Timing Clarity',
    appFixDesc:
      'Explains reporting lag vs. statement generation vs. due date clearly in the plan.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_app_stale',
    cluster: 'apps_spam',
    date: '2026-04-13',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 3,
    threadTitle: 'Different CIBIL score on OneScore and Paisabazaar',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1sk8vb4/different_cibil_score_on_onescore_and_paisabazaar/',
    speaker: 'Top Comment',
    quote:
      'Third parties like OneScore or GPay fetch latest scores only once a month. When you do a soft pull your CIBIL score might be stale compared to what banks see.',
    appFixTitle: 'Instant Sliders Without Monthly Lockouts',
    appFixDesc:
      'Simulate utilization & ₹ payoff splits anytime instead of waiting 30 days for an app refresh.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_app_useless',
    cluster: 'apps_spam',
    date: '2025-06-28',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 6,
    threadTitle: 'Free platform to check CIBIL score',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1lmmep4/free_platform_to_check_cibil_score/',
    speaker: 'Top Comment',
    quote:
      'Users juggle GPay, CRED, OneScore, Paytm, Navi — top comment sums up score trackers: "Its a bit useless cos it only shows the score number."',
    appFixTitle: '4-Pass Rupee Allocator',
    appFixDesc:
      'Replaces passive gauges with exact ₹ splits across cards vs. home loan prepayment.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_app_spam',
    cluster: 'apps_spam',
    date: '2025-02-23',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 19,
    threadTitle: 'Paisa Bazaar is so frustrating',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1iw3bcy/paisa_bazaar_is_so_frustrating/',
    speaker: 'Top Comment',
    quote:
      'OP got 5 calls the same day just browsing eligibility. Top commenter: "I deleted the account and I still get calls from them daily... 1000+ calls at this point."',
    appFixTitle: 'Zero PAN, Zero Phone OTP, Zero Spam',
    appFixDesc:
      'Privacy-first sandbox: test every action plan without sharing phone numbers with loan brokers.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 1,
  },
  {
    id: 'q_app_privacy',
    cluster: 'apps_spam',
    date: '2023-10-20',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 10,
    threadTitle: 'Best app to check CIBIL with privacy without loan spam',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/17cg65p/which_is_best_app_to_check_my_cibil_score_along/',
    speaker: 'Top Comment',
    quote:
      'U do know that Cred has access to your entire email, right? Unless you removed it yourself. Frequency is too less to get feedback of your actions.',
    appFixTitle: 'Immediate What-If Feedback',
    appFixDesc:
      'No email-scraping permissions required and instant feedback on every rupee move.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_tf_stalled',
    cluster: 'thin_file',
    date: '2026-07-30',
    subreddit: 'r/IndianCreditCards',
    upvotes: 1,
    threadTitle: 'Need advice to increase CIBIL score for unsecured CC',
    url: 'https://www.reddit.com/r/IndianCreditCards/comments/1vb52pm/need_advice_to_increase_for_cibil_score_for/',
    speaker: 'Post Author',
    quote:
      'My current CIBIL is 721 and stalled for 2-3 years, not getting approved for unsecured cards. Why do I care? Because I need a home loan in the next 3-4 years.',
    appFixTitle: '0 → 750 Thin-File Starter Roadmap',
    appFixDesc:
      'FD-backed secured card plan capped at <=10% monthly autopay to break past stalled 720s.',
    tryPresetId: 'thin_file_starter',
    jumpToStep: 2,
  },
  {
    id: 'q_tf_sbm_proof',
    cluster: 'thin_file',
    date: '2026-12-16',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 1,
    threadTitle: '760 CIBIL with 11-mo FD card + Slice CC',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1ym6nc6/title_20m_turning_21_on_jan_6_760_cibil_11mo_sbm/',
    speaker: 'Post Author',
    quote:
      'CIBIL Score: 760. SBM Bank FD-Backed Credit Card opened Jan 22, 2026 — ₹3,000 FD with a ₹2,700 limit. Always paid in full and on time.',
    appFixTitle: 'Validated 12-Month Milestone Targets',
    appFixDesc:
      'Models real 2026 outcomes: small FD card + <=10% recurring spend reaches 750+ in ~11–12 months.',
    tryPresetId: 'thin_file_starter',
    jumpToStep: 2,
  },
  {
    id: 'q_tf_fd_fee',
    cluster: 'thin_file',
    date: '2026-04-11',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 5,
    threadTitle: 'FD-Backed / Secured Credit Card Recommendation',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1si8qp2/fdbacked_secured_credit_card_recommendation/',
    speaker: 'Top Comment',
    quote:
      'Ive asked this question too. After a long time in this sub, the only right answer is IDFC First WOW (zero annual fee, full limit against FD).',
    appFixTitle: 'Zero-Fee FD Card Guidance',
    appFixDesc:
      'Recommends LTF secured cards with clean bureau reporting instead of fee-heavy fintech cards.',
    tryPresetId: 'thin_file_starter',
    jumpToStep: 2,
  },
  {
    id: 'q_tf_upgrade',
    cluster: 'thin_file',
    date: '2025-08-22',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 2,
    threadTitle: 'Best FD-backed secured card for future upgrade to unsecured?',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1mwz169/best_fdbacked_secured_card_for_future_upgrade_to/',
    speaker: 'Top Comment',
    quote:
      'Apart from ICICI, banks rarely upgrade a secured card to an unsecured one—keep an FD card purely to build 750+ history before applying for a core LTF card.',
    appFixTitle: 'Month 9–12 Core Card Transition',
    appFixDesc:
      'Explicitly schedules the transition after 9–12 clean reporting cycles with zero inquiry spam.',
    tryPresetId: 'thin_file_starter',
    jumpToStep: 2,
  },
  {
    id: 'q_guard_close',
    cluster: 'guardrails',
    date: '2026-08-15',
    subreddit: 'r/IndianCreditCards',
    upvotes: 1,
    threadTitle: 'What happens to CIBIL if we close a credit card',
    url: 'https://www.reddit.com/r/IndianCreditCards/comments/1vox5n5/what_happens_to_cibil_if_we_close_a_credit_card/',
    speaker: 'Top Comment',
    quote:
      'My CIBIL was 792, I closed 2 credit cards, CIBIL dropped to 789 and next month increased to 791—unless closing cuts total limit while you carry balances.',
    appFixTitle: '"Before You Close" Simulator',
    appFixDesc:
      'Toggles calculate exact remaining-limit utilization spikes and suggest LTF downgrades.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_guard_inq',
    cluster: 'guardrails',
    date: '2026-07-11',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 2,
    threadTitle: 'After HDFC CC updates 2026, which card should I choose?',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1utmn8d/after_hdfc_cc_updates_2026_which_card_should_i/',
    speaker: 'Post Author',
    quote:
      'Current CIBIL: 720 (reduced due to multiple CC inquiries I think?) after unsuccessful attempts at SBI and ICICI cards.',
    appFixTitle: 'Hard-Inquiry Cooldown Guardrail',
    appFixDesc:
      'Models ~4–8 pt dips per hard pull and advises pausing new applications before loan negotiation.',
    tryPresetId: 'home_loan_near_tier',
    jumpToStep: 2,
  },
  {
    id: 'q_guard_bnpl',
    cluster: 'guardrails',
    date: '2024-04-17',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 11,
    threadTitle: 'Will closing my oldest credit activity (Flipkart PayLater) affect CIBIL?',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1c652d7/will_closing_my_oldest_credit_activity_flipkart/',
    speaker: 'Top Comment',
    quote:
      'OP had an unused ₹200 Flipkart PayLater line from 2021. Reply: PayLater accounts are reported as consumer loans, not credit cards—cleaning unused BNPL helps once you hold a real card.',
    appFixTitle: 'BNPL Consumer-Loan Flag',
    appFixDesc:
      'Advises closing zero-balance BNPL accounts only when not actively in loan underwriting.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
  {
    id: 'q_guard_paid_plan',
    cluster: 'guardrails',
    date: '2024-09-30',
    subreddit: 'r/CreditCardsIndia',
    upvotes: 14,
    threadTitle: 'The Truth About Increasing Your CIBIL Score',
    url: 'https://www.reddit.com/r/CreditCardsIndia/comments/1fsrhxs/the_truth_about_increasing_your_cibil_score_what/',
    speaker: 'Top Comment',
    quote:
      'That’s a bummer—I thought getting their annual paid plan helps in increasing the score. /s',
    appFixTitle: 'Free Actionable Plan (No Subscription Paywall)',
    appFixDesc:
      'Delivers transparent utilization & payoff rules for free instead of locking basic score advice behind a subscription.',
    tryPresetId: 'salaried_high_util',
    jumpToStep: 2,
  },
]
