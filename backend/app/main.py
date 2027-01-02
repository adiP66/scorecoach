"""FastAPI entrypoint for Sure ScoreCoach."""

from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .crif import parse_crif_pdf_bytes, pull_crif_bureau
from .engine import analyze_profile, get_presets
from .ics import build_paydown_ics
from .llm import generate_coach_reply
from .schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    CoachChatRequest,
    CoachChatResponse,
    CrifBureauReport,
    CrifPullRequest,
    EventCreate,
    PresetProfile,
    ReminderRequest,
)
from .storage import get_funnel_summary, init_db, record_event

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="ScoreCoach API",
    version="0.2.0",
    description="Actionable CIBIL improvement & Home Loan rate-unlock engine.",
    lifespan=lifespan,
)

allowed_origins = os.environ.get("CORS_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in allowed_origins if o.strip()],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/presets", response_model=list[PresetProfile])
def presets() -> list[PresetProfile]:
    return get_presets()


@app.post("/api/analyze", response_model=AnalyzeResponse)
def analyze(payload: AnalyzeRequest) -> AnalyzeResponse:
    return analyze_profile(payload)


_COACH_HITS: defaultdict[str, deque[float]] = defaultdict(deque)


def _enforce_coach_rate_limit(request: Request) -> None:
    """Protect /api/coach against public bot bursts exhausting free-tier LLM quotas."""
    limit = int(os.environ.get("COACH_RATE_LIMIT_PER_MIN", "20"))
    if limit <= 0:
        return
    forwarded = request.headers.get("x-forwarded-for")
    client_ip = (
        forwarded.split(",")[0].strip()
        if forwarded
        else (request.client.host if request.client else "unknown")
    )
    now = time.monotonic()
    cutoff = now - 60.0
    if len(_COACH_HITS) > 2000:
        stale_ips = [ip for ip, q in _COACH_HITS.items() if not q or q[-1] <= cutoff]
        for ip in stale_ips:
            del _COACH_HITS[ip]
    bucket = _COACH_HITS[client_ip]
    while bucket and bucket[0] <= cutoff:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({limit} AI requests/min). Wait a moment and retry.",
        )
    bucket.append(now)


@app.post("/api/coach", response_model=CoachChatResponse)
async def coach_chat(payload: CoachChatRequest, request: Request) -> CoachChatResponse:
    _enforce_coach_rate_limit(request)
    plan = analyze_profile(payload.profile)
    return await generate_coach_reply(
        req=payload.profile,
        plan=plan,
        question=payload.question,
        intent=payload.intent,
        history=payload.history,
    )


@app.post("/api/crif/pull", response_model=CrifBureauReport)
async def crif_bureau_pull(payload: CrifPullRequest) -> CrifBureauReport:
    try:
        return await pull_crif_bureau(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"CRIF bureau connector failed: {type(exc).__name__}") from exc


@app.post("/api/crif/parse-pdf", response_model=CrifBureauReport)
async def crif_parse_pdf(
    file: UploadFile = File(...),
    password: str | None = Form(None),
) -> CrifBureauReport:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a valid .pdf CRIF High Mark report.")
    max_bytes = 10 * 1024 * 1024
    chunks: list[bytes] = []
    total_read = 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total_read += len(chunk)
        if total_read > max_bytes:
            raise HTTPException(status_code=400, detail="PDF file exceeds 10 MB limit.")
        chunks.append(chunk)
    raw_bytes = b"".join(chunks)
    try:
        return parse_crif_pdf_bytes(raw_bytes, password=password)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Could not read CRIF PDF ({type(exc).__name__}). Verify the password or download a non-scanned PDF.",
        ) from exc


@app.post("/api/reminder")
def download_reminder(payload: ReminderRequest) -> Response:
    filename, ics_content = build_paydown_ics(
        card_name=payload.card_name,
        paydown_amount_inr=payload.paydown_amount_inr,
        statement_day=payload.statement_day,
        ref_date=payload.reference_date,
    )
    return Response(
        content=ics_content,
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/events")
def log_event(payload: EventCreate) -> dict[str, int | str]:
    event_id = record_event(payload)
    return {"status": "recorded", "event_id": event_id}


@app.get("/api/funnel")
def funnel_metrics() -> dict:
    return get_funnel_summary()


def _resolve_spa_file(static_dir: Path, full_path: str) -> FileResponse:
    """Serve static assets or index.html for SPA routes, while keeping unknown /api/* paths 404."""
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found")
    if full_path:
        candidate = (static_dir / full_path).resolve()
        if candidate.is_relative_to(static_dir) and candidate.is_file():
            return FileResponse(candidate)
    return FileResponse(static_dir / "index.html")


# Optional single-container static SPA serving for AWS App Runner / EC2 Docker deployment.
_static_dir_env = os.environ.get("STATIC_DIR")
_static_dir = (Path(_static_dir_env) if _static_dir_env else Path(__file__).resolve().parent.parent / "static").resolve()
if _static_dir.is_dir():
    assets_dir = _static_dir / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str) -> FileResponse:
        return _resolve_spa_file(_static_dir, full_path)
