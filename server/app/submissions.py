"""The API derives scores and validates expected keys. PostgreSQL owns deduplication."""

from typing import Any

from supabase import Client

from .curriculum import strokes
from .models import AttemptCreate, Submission


def score(attempt: AttemptCreate) -> dict[str, Any]:
    return {
        "wpm": attempt.wpm,
        "accuracy": round(attempt.accuracy, 2),
        "duration_seconds": round(attempt.duration_seconds, 2),
        "verified": attempt.verified,
    }


def save_submission(db: Client, user_id: str, attempt: Submission) -> dict:
    rows = (
        db.table("lessons")
        .select("content_json")
        .eq("id", attempt.lesson_id)
        .execute()
        .data
    )
    valid = False
    if rows and isinstance(rows[0], dict):
        target = (rows[0].get("content_json") or {}).get("targetText") or ""
        valid = bool(target.strip()) and attempt.strokes.keys() <= set(
            strokes(target, strict=False)
        )
    result = (
        db.rpc(
            "record_submission",
            {
                "p_user": user_id,
                "p_body": attempt.model_dump(mode="json"),
                "p_score": score(attempt),
                "p_valid": valid,
            },
        )
        .execute()
        .data
    )
    if not isinstance(result, dict) or result.get("status") not in (
        "success",
        "invalid",
        "conflict",
    ):
        raise ValueError("Invalid submission receipt")
    if result["status"] == "success" and (
        result.get("client_submission_id") != str(attempt.client_submission_id)
        or not isinstance(result.get("verified"), bool)
        or not result.get("id")
    ):
        raise ValueError("Mismatched submission receipt")
    return result
