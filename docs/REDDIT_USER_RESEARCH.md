# Reddit User Research Synthesis (2025–2026)

**Dataset Analyzed:** **23 threads** (**20 from 2025–2026**, **12 strictly from 2026**) across `r/CreditCardsIndia`, `r/IndianCreditCards`, `r/IndiaFinance`, `r/IndiaInvestments`, and `r/indianrealestate`, yielding **519 substantive comments (`>25` chars)** (**419 from 2025–2026**).

---

## 1. Most Common Problem Themes (2025–2026 Comment Corpus, `n = 419`)

| Rank | Problem Theme | Matched Comments | Share (`n=419`) | How ScoreCoach Solves It |
|---|---|---:|---:|---|
| 1 | **Home Loan Rate Tiers & Existing-Bank Negotiation** | 81 | 19.3% | **Rate-Unlock Bridge:** Maps CIBIL brackets (`700–749`, `750–779`, `780–799`, `800+`) to monthly EMI savings, fee break-even, and an AI-drafted existing-bank RLLR conversion email. |
| 2 | **App Spam, Hidden Deletion, Paywalls & Stale Lag** | 46 | 11.0% | **Zero-PII Simulation:** Runs without PAN, phone OTP, paid subscriptions, or third-party loan spam, while explaining soft-pull refresh lag clearly. |
| 3 | **Thin-File / No-Card Dilemma & BNPL Traps** | 40 | 9.5% | **0 → 750 Builder Mode:** Concrete 12-month FD-backed card roadmap (`<=10%` autopay utilization) and warnings against BNPL/PayLater clutter. |
| 4 | **Card Closures, Hard Inquiries & Random Drops** | 39 | 9.3% | **"Before You Act" Guardrails:** Interactive simulator showing limit shrinkage from closing an oldest card and ~4–8 pt hard-inquiry penalties before you act. |
| 5 | **Utilization, Per-Card Spikes & Reporting-Date Trap** | 37 | 8.8% | **Pre-Reporting Utilization Shield:** Flags *individual* cards `>30%` (even if total utilization looks fine) and generates `T-5` `.ics` reminders ahead of 2026 weekly/biweekly reporting. |

*(Methodology note: Counts reflect regex theme matches on comment bodies `>25` chars from 2025–2026 threads; comments can match multiple themes or be brief Q&A follow-ups.)*

---

## 2. High-Signal Verbatim Quotes & Story Arc for the Presentation

### Problem 1: "My combined limit is ₹10L and I paid before statement day — why did my score still drop?"
- **Nov 24, 2026** — [`Random drop in CIBIL score`](https://www.reddit.com/r/CreditCardsIndia/comments/1y4igkc/random_drop_in_cibil_score/)  
  - *Post:* *"My combined credit limit is ~10L. 6L on my ICICI sapphiro card... my CIBIL score suddenly dropped by 8 points"*  
  - *Top Reply:* *"Mainly due to 77% on your Axis card."* / *"Your utilisation to credit bureau is reported biweekly so twice a month utilisation is reported."*
- **Apr 20, 2026** — [`Credit Utilisation`](https://www.reddit.com/r/CreditCardsIndia/comments/1sqjphh/credit_utilisation/)  
  - *Post:* *"unknowingly I reached credit Utilisation of 45% then... prepaid it before my statement generation date 20 April but still got credit score down,How this thing exactly works??"*  
  - *Reply:* *"It is reported weekly since April 1 now as per RBI mandate"*
- **Jan 25, 2026** — [`CIBIL score dropped even though utilization was under 30%`](https://www.reddit.com/r/CreditCardsIndia/comments/1qmiv96/cibil_score_dropped_even_though_utilization_was/)  
  - *Post:* *"Overall credit card utilisation was around 5%... This month: I used my SBI credit card up to ~28%"*
- **Story Bridge →** Generic 30%-overall rules fail Indians in 2026. ScoreCoach tracks **per-card utilization** and generates early **Pre-Reporting `.ics` Shields**.

---

### Problem 2: "Existing credit apps either spam me, paywall advice, or show stale data."
- **Apr 13, 2026** — [`Different cibil score on Onescore and Paisabazaar`](https://www.reddit.com/r/CreditCardsIndia/comments/1sk8vb4/different_cibil_score_on_onescore_and_paisabazaar/)  
  - *Reply:* *"When you do a soft pull your CIBIL score might be a few days stale... Third parties like onescore or gpay fetch latest scores only once a month."*
- **Jun 5, 2025 & Feb 23, 2025** — [`Paisabazaar generating report without consent`](https://www.reddit.com/r/CreditCardsIndia/comments/1l3qx2s/paisabazaar_generating_my_credit_score_report/) & [`Paisa Bazaar is so frustrating`](https://www.reddit.com/r/CreditCardsIndia/comments/1iw3bcy/paisa_bazaar_is_so_frustrating/)  
  - *Post:* *"Got 5 calls that day from PaisaBazaar."* / *Reply:* *"I deleted the account and I still get calls from them daily... 1000+ calls at this point"*
- **Jun 28, 2025** — [`Free platform to check CIBIL score`](https://www.reddit.com/r/CreditCardsIndia/comments/1lmmep4/free_platform_to_check_cibil_score/)  
  - Users literally juggle 5 apps (*OneScore, GPay, Amazon, Airtel, CRED*) just to avoid spam and monthly refresh lockouts.
- **Story Bridge →** ScoreCoach needs **zero PAN, zero phone OTP, zero spam** — users simulate exact ₹ actions immediately.

---

### Problem 3: "I don't know if closing an old card / PayLater or applying again will tank my score."
- **Aug 15, 2026** — [`What happens to cibil if we close a credit card`](https://www.reddit.com/r/IndianCreditCards/comments/1vox5n5/what_happens_to_cibil_if_we_close_a_credit_card/)  
  - *Reply:* *"My cibil was 792, I closed 2 credit cards, cibil dropped to 789 and in next month cibil increased to 791."*
- **Jul 11, 2026** — [`After HDFC CC updates 2026`](https://www.reddit.com/r/CreditCardsIndia/comments/1utmn8d/after_hdfc_cc_updates_2026_which_card_should_i/)  
  - *Post:* *"Current Cibil: 720 (reduced due to multiple CC inquiries I think?)"*
- **Jul 30, 2026 & Dec 16, 2026** — [`Stalled at 721`](https://www.reddit.com/r/IndianCreditCards/comments/1vb52pm/need_advice_to_increase_for_cibil_score_for/) & [`760 CIBIL with 11-mo SBM FD card`](https://www.reddit.com/r/CreditCardsIndia/comments/1ym6nc6/title_20m_turning_21_on_jan_6_760_cibil_11mo_sbm/)  
  - Real 2026 proof that an FD-backed card paid in full reaches **760 within 11 months** without BNPL clutter.
- **Story Bridge →** ScoreCoach includes **Mistake Guardrails** + a dedicated **`0 → 750` Thin-File Builder**.

---

### Problem 4: "Even 1–10 CIBIL points changes my Home Loan rate & existing-bank conversion."
- **Apr 13, 2026** — [`Is it worth paying ₹3,540 to reduce my home loan interest rate from 7.35% to 7.2%?`](https://www.reddit.com/r/IndiaFinance/comments/1skh9eo/is_it_worth_paying_3540_to_reduce_my_home_loan/)  
  - *Post:* *"HDFC is offering me a rate conversion... Conversion fee: ₹3,540... Total estimated saving: ~₹36,000"*  
  - *Replies:* *"this is for reducing the spread or the bank's margin, which is chargeable by all banks"* / *"Now they can give new HL @7.20% if credit score is above 800."*
- **Nov 28, 2026** — [`HDFC Home Loans: Latest Rate | Nov, 2026`](https://www.reddit.com/r/indianrealestate/comments/1y7gunb/hdfc_home_loans_latest_rate_nov_2026/)  
  - *Reply:* *"Your spread is not going to change. It is for new applications only."* (unless borrowers actively negotiate internal conversion or threaten balance transfer!)
- **Mar 8, 2025** — [`Importance of even 1 point in CIBIL score`](https://www.reddit.com/r/CreditCardsIndia/comments/1j6gn8c/realised_the_importance_of_even_1_point_in_cibil/)  
  - *Banker Reply:* *"For 799 CIBIL Score, i have provided around 0.25 to 0.5 percent interest concession by taking permission from sanctioning authority."*
- **Story Bridge →** **ScoreCoach's Rate-Unlock Bridge** shows exact bracket thresholds (`750 / 780 / 800+`), conversion-fee break-even months, and drafts the exact bank negotiation email.
