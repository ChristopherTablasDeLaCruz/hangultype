"""Read-only local curriculum preview with no database or auth dependencies."""

import json

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .curriculum import ROOT, read_rows, validate
from .models import LessonResponse

app = FastAPI(title="HangulType curriculum preview")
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
