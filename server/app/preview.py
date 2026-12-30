"""Read-only local curriculum preview with no database or auth dependencies."""

import json

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .activities import router
from .curriculum import ROOT, read_rows, validate
from .models import LessonResponse

app = FastAPI(title="HangulType curriculum preview")
app.include_router(router)
app.add_middleware(
    CORSMiddleware, allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"]
)


@app.get("/lessons", response_model=list[LessonResponse])
def lessons():
    rows = read_rows(ROOT / "v2.csv")
    plan = json.loads((ROOT / "progression.json").read_text())
    if validate(rows, plan) != json.loads((ROOT / "manifest.json").read_text()):
        raise ValueError("Candidate does not match manifest")
    for row in rows:
        row["content_json"]["unitTitle"] = plan["unitTitles"][
            row["id"].rsplit(".", 1)[0]
        ]
    return rows


@app.get("/demo/dashboard")
def sample_dashboard():
    """Synthetic attempts computed from public targets, isolated from saved scores."""
    from .mastery import dashboard

    return dashboard(sample_facts())


def sample_facts():
    from collections import Counter
    from hashlib import sha256
    from uuid import UUID

    from .curriculum import strokes

    catalog = {
        lesson["id"]: lesson["content_json"]["targetText"] for lesson in lessons()
    }
    rows = []
    ids = ["1.1.2", "1.1.5", "1.2.3", "1.3.6", "2.3.1", "2.4.1"] * 4
    for i, name in enumerate(ids):
        target = catalog[name]
        counts = Counter(strokes(target))
        buckets = {
            k: dict(
                correct=n,
                errors=(
                    i % 3 + 1 if k in "ㄲㅓ" else int(k in "ㄱㅁㅗ" and i % 2 == 0)
                ),
            )
            for k, n in counts.items()
        }
        errors = sum(b["errors"] for b in buckets.values())
        start = 1767225600000 + (i // 4) * 86400000 + i * 60000
        rows.append(
            dict(
                verified=True,
                submission=dict(
                    client_submission_id=str(UUID(int=i, version=4)),
                    lesson_id=name,
                    start_time=start,
                    end_time=start + 36000 - i * 650,
                    target_sha256=sha256(target.encode()).hexdigest(),
                    mode="lesson",
                    scoring_version="attempted-v1",
                    mapping_version="two-set-v1",
                    total_keystrokes=sum(counts.values()) + errors,
                    error_count=errors,
                    hint_mode="full" if i < 6 else "off",
                    hints_used=i < 6,
                    strokes=buckets,
                    unattributed=dict(correct=0, errors=0),
                ),
            )
        )
    return rows
