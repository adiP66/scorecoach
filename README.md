# ScoreCoach

**An actionable Indian Credit Score Coach** that turns passive bureau scores into exact pre-reporting card paydowns, loan credit-mix & DPD diagnostics, CRIF B2C PDF ingestion, and grounded multi-turn AI guidance — with zero loan spam or upsells.

## Architecture
- **Backend (`backend/`):** FastAPI + Pydantic v2 + CRIF B2C PDF parser (`pypdf` + `pdfplumber` + `cryptography`) & consent-gated Sandbox adapter + multi-turn OpenRouter (`nvidia/nemotron-3.5-lightning:free`) coach + RFC 5545 `.ics` pre-reporting alerts + SQLite funnel telemetry + 15-test `pytest` suite.
- **Frontend (`frontend/`):** React (Vite + TypeScript) + Tailwind CSS v4 + `lucide-react`:
  - **Profile:** Custom Credit Cards, customizable Loans (`Home`, `Auto`, `Gold`, `Education`, `Personal`, `BNPL` + DPD), `0 → 750` Thin-File mode, and **Connect CRIF Bureau** (Sandbox or real PDF upload).
  - **Coach:** Visual score bracket ruler, 1-click smart target chips (`Clear >30%`, `Hit <10%`, `Pay ₹0 Bal`), T-5 `.ics` shields, **Loans & Credit Mix**, chronological reporting schedule, and context-aware **Mistake Guardrails Simulator**.
  - **AI Chat:** Dedicated multi-turn workspace grounded on the active portfolio.
  - **Research & Architecture:** Paginated Reddit problem discovery (20 recent threads / 419 comments; 519 total across 23 threads) and live system walkthrough.

## Run Locally

### 1. Start FastAPI Backend
```bash
cd backend
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```bash
cd backend
.venv/bin/pytest -v
```

### 2. Start React Frontend
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173`.
