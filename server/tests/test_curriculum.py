import json

import pytest

from app.curriculum import ROOT, preview, read_rows, strokes, validate


def test_candidate():
    rows = read_rows(ROOT / "v2.csv")
    assert validate(
        rows, json.loads((ROOT / "progression.json").read_text())
    ) == json.loads((ROOT / "manifest.json").read_text())
    assert len(preview(rows, rows)["unchanged"]) == len(rows) == 150
    old = read_rows(ROOT / "v2.csv")
    old[0]["content_json"]["targetText"] = "과"
    assert preview(rows, old)["needs_revision"] == ["1.1.1"]
    assert strokes("과 ㄲ 닭!ㅢ") == "ㄱㅗㅏ ㄲ ㄷㅏㄹㄱ!ㅡㅣ"


@pytest.mark.parametrize(
    "problem", ["focusKeys", "introduction", "order", "difficulty"]
)
def test_reject_invalid_progression(problem):
    rows = read_rows(ROOT / "v2.csv")
    plan = json.loads((ROOT / "progression.json").read_text())
    if problem == "focusKeys":
        rows[0]["content_json"]["focusKeys"].append("ㄲ")
    elif problem == "introduction":
        plan["introductions"]["1.1.1"] = "ㅏ"
    elif problem == "order":
        rows[1]["id"] = "1.1.1"
    else:
        rows[0]["difficulty"] = 5
    with pytest.raises(ValueError, match=problem):
        validate(rows, plan)


def test_preview_is_read_only():
    from fastapi.testclient import TestClient

    from app.preview import app

    client = TestClient(app)
    assert len(client.get("/lessons").json()) == 150
    assert client.post("/attempts", json={}).status_code == 404


def test_legacy_normalization():
    assert strokes("ᄀ ᅡ ᆪ\n@", strict=False) == "ㄱ ㅏ ㄱㅅ @"
    with pytest.raises(ValueError, match="unsupported"):
        strokes("가@")


def test_unit_titles_cover_the_whole_catalog():
    from app.preview import lessons

    rows = lessons()
    assert len({r["content_json"]["unitTitle"] for r in rows}) == 24
    assert {r["content_json"]["unitTitle"] for r in rows[:6]} == {
        "First letters, syllables and words"
    }
    assert rows[0]["title"] == "First two vowels"
    plan = json.loads((ROOT / "progression.json").read_text())
    del plan["unitTitles"]["1.1"]
    with pytest.raises(ValueError, match="unit title"):
        validate(read_rows(ROOT / "v2.csv"), plan)


@pytest.mark.parametrize("field", ["introduction", "difficulty"])
def test_stale_exceptions(field):
    plan = json.loads((ROOT / "progression.json").read_text())
    if field == "introduction":
        plan["introductions"]["1.1.1"] += "ㅏ"
    else:
        plan["difficultyResets"].append("1.1.1")
    with pytest.raises(ValueError, match=field):
        validate(read_rows(ROOT / "v2.csv"), plan)


def test_sample_only_in_preview():
    from app.main import app
    from app.preview import sample_dashboard

    assert "/demo/dashboard" not in app.openapi()["paths"]
    report = sample_dashboard()
    assert report["attempts"] == 24
    assert {s["level"] for s in report["skills"].values()} == {
        "learning",
        "proficient",
        "mastered",
    }
