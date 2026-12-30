import logging
import os
from typing import Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Path
from fastapi.middleware.cors import CORSMiddleware
from postgrest.types import CountMethod
from pydantic import ValidationError
from supabase import Client

from .activities import eligible, router
from .dependencies import get_supabase
from .models import (
    Adaptive,
    Assessment,
    AttemptCreate,
    AttemptResponse,
    LessonResponse,
    ProgressResponse,
    Submission,
)
from .operations import WriteBudget, observe
from .submissions import save_submission, score

logger = logging.getLogger("hangultype")

app = FastAPI(title="HangulType API")

app.middleware("http")(observe)
writes = WriteBudget()

origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
app.include_router(router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_current_user_id(
    authorization: Optional[str] = Header(None),
    db: Client = Depends(get_supabase),
) -> str:
    """Validate the Supabase JWT from the Authorization header and return the user id."""
    parts = (authorization or "").split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = parts[1]

    try:
        response = db.auth.get_user(token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    if not response or not response.user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return response.user.id


@app.get("/")
def health_check():
    return {"status": "ok", "message": "HangulType API is running"}


@app.get("/ready")
def readiness(db: Client = Depends(get_supabase)):
    try:
        if db.table("lessons").select("id").limit(1).execute().data:
            return {"status": "ready"}
    except Exception:
        pass
    raise HTTPException(503, "Catalog unavailable")


@app.get("/user/progress/{user_id}", response_model=ProgressResponse)
def get_user_progress(
    user_id: str = Path(min_length=36, max_length=36),
    current_user_id: str = Depends(get_current_user_id),
    db: Client = Depends(get_supabase),
):
    if user_id != current_user_id:
        raise HTTPException(
            status_code=403, detail="You can only view your own progress"
        )

    # Supabase can cap each response. Page in a stable order and aggregate
    # incrementally, keeping only the distinct lesson IDs in memory.
    completed = set()
    wpm_sum = acc_sum = 0.0
    wpm_count = acc_count = 0
    offset = 0
    total = None
    try:
        while total is None or offset < total:
            response = (
                db.table("attempts")
                .select(
                    "lesson_id, wpm, accuracy",
                    count=CountMethod.exact if total is None else None,
                )
                .eq("user_id", user_id)
                .eq("verified", True)
                .order("created_at")
                .order("id")
                .range(offset, offset + 999)
                .execute()
            )
            if total is None:
                total = response.count
                if total is None:
                    raise ValueError("Missing attempt count")
            if not response.data and offset < total:
                raise ValueError("Incomplete attempt history")
            for item in response.data:
                if not isinstance(item, dict):
                    raise ValueError("Invalid progress row")
                completed.add(item["lesson_id"])
                if item.get("wpm") is not None:
                    wpm_sum += item["wpm"]
                    wpm_count += 1
                if item.get("accuracy") is not None:
                    acc_sum += item["accuracy"]
                    acc_count += 1
            offset += len(response.data)
    except Exception:
        logger.error("Failed to fetch progress")
        raise HTTPException(status_code=500, detail="Failed to fetch progress")

    return {
        "completed_lessons": sorted(completed),
        "average_wpm": round(wpm_sum / wpm_count, 1) if wpm_count else 0,
        "average_accuracy": round(acc_sum / acc_count, 1) if acc_count else 0,
    }


@app.get("/lessons", response_model=list[LessonResponse])
def get_lessons(db: Client = Depends(get_supabase)):
    """Fetch all lessons from Supabase, sorted by their order."""
    try:
        response = db.table("lessons").select("*").order("order_index").execute()
        lessons = []
        for row in response.data:
            try:
                lessons.append(LessonResponse.model_validate(row))
            except ValidationError:
                logger.warning("Omitting an invalid curriculum entry")
        if response.data and not lessons:
            raise ValueError("No valid curriculum entries")
        return lessons
    except Exception:
        logger.error("Failed to fetch lessons")
        raise HTTPException(status_code=500, detail="Failed to fetch lessons")


@app.post("/attempts", response_model=AttemptResponse)
def record_attempt(
    attempt: AttemptCreate,
    user_id: str = Depends(get_current_user_id),
    db: Client = Depends(get_supabase),
):
    """Validate typing performance and save the attempt for the authenticated user."""
    writes.check(user_id)
    data = {
        "user_id": user_id,
        "lesson_id": attempt.lesson_id,
        **score(attempt),
    }

    try:
        response = db.table("attempts").insert(data).execute()
        if not response.data:
            raise ValueError("Missing inserted attempt")
    except Exception:
        logger.error("Legacy attempt save failed")
        raise HTTPException(status_code=500, detail="Failed to save attempt")

    return {"status": "success", "data": response.data[0]}


@app.post("/v2/attempts", response_model=AttemptResponse)
def record_submission(
    attempt: Submission,
    user_id: str = Depends(get_current_user_id),
    db: Client = Depends(get_supabase),
):
    writes.check(user_id)
    try:
        receipt = save_submission(db, user_id, attempt)
    except Exception:
        logger.error("Submission persistence failed")
        raise HTTPException(status_code=503, detail="Could not confirm save")
    if receipt["status"] == "conflict":
        raise HTTPException(status_code=409, detail="Submission ID already used")
    if receipt["status"] == "invalid":
        raise HTTPException(status_code=422, detail="Lesson target or strokes changed")
    return {"status": "success", "data": receipt}


@app.get("/v2/me/dashboard")
def read_dashboard(
    user_id: str = Depends(get_current_user_id), db: Client = Depends(get_supabase)
):
    from .mastery import dashboard

    def facts():
        offset = 0
        total = None
        while total is None or offset < total:
            page = (
                db.table("practice_facts")
                .select(
                    "verified,submission,created_at",
                    count=CountMethod.exact if total is None else None,
                )
                .eq("user_id", user_id)
                .eq("verified", True)
                .not_.is_("submission", "null")
                .order("created_at")
                .order("id")
                .range(offset, offset + 249)
                .execute()
            )
            if total is None:
                total = page.count
            if total is None or (not page.data and offset < total):
                raise ValueError("Incomplete evidence")
            for row in page.data:
                if offset >= total:
                    return
                if not isinstance(row, dict):
                    raise ValueError("Invalid attempt")
                offset += 1
                yield row

    try:
        return dashboard(facts())
    except Exception:
        logger.error("Dashboard unavailable")
        raise HTTPException(503, "Could not load skill evidence")


@app.post("/v2/activities", response_model=AttemptResponse)
def save_activity(
    attempt: Assessment | Adaptive,
    user_id: str = Depends(get_current_user_id),
    db: Client = Depends(get_supabase),
):
    writes.check(user_id)
    if not eligible(attempt):
        raise HTTPException(422, "Activity does not meet the scoring rules")
    try:
        receipt = (
            db.rpc(
                "record_activity",
                {
                    "p_user": user_id,
                    "p_body": attempt.model_dump(mode="json"),
                    "p_verified": True,
                },
            )
            .execute()
            .data
        )
        if isinstance(receipt, dict) and receipt.get("status") == "conflict":
            raise HTTPException(409, "Submission ID already used")
        if (
            not isinstance(receipt, dict)
            or receipt.get("status") != "success"
            or receipt.get("client_submission_id") != str(attempt.client_submission_id)
            or receipt.get("verified") is not True
            or not receipt.get("id")
        ):
            raise ValueError("Invalid receipt")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(503, "Could not confirm activity save")
    return {"status": "success", "data": receipt}
