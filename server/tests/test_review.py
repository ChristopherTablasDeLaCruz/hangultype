from app.curriculum import ROOT, read_rows, strokes
from app.review import BANK, drill, generate


def test_every_target_is_bounded_and_reproducible():
    known = set().union(
        *(strokes(r["content_json"]["targetText"]) for r in read_rows(ROOT / "v2.csv"))
    )
    assert set(BANK) == known
    for key in known:
        for seed in range(8):
            item = generate(key, known, seed)
            assert item and drill(item["id"]) == item
            assert len(item["targetText"]) <= 35
            assert strokes(item["targetText"]).count(key) >= 2
            assert set(strokes(item["targetText"])) <= known


def test_no_unseen_letters_or_unbounded_ids():
    assert generate("ㄲ", {"ㄲ"}, 0)["targetText"] == "ㄲ ㄲ"
    assert generate("ㄲ", {"ㄱ"}, 0) is None
    assert generate("ㄲ", set("ㄲㅏㅗㅣ"), 1) != generate("ㄲ", set("ㄲㅏㅗㅣ"), 0)
    assert not any(drill(s) for s in ["x", "r1-ffff-00", "r1-21-77", "r1-3132-000"])


def test_schedule_advances_once_per_due_date():
    from datetime import date, timedelta

    from app.review import Schedule

    day = date(2026, 12, 31)
    schedule = Schedule(day)
    for n in [1, 3, 7, 14, 30, 30]:
        schedule.review(day, True)
        schedule.review(day, True)
        assert schedule.due == day + timedelta(days=n)
        day = schedule.due + timedelta(days=3)
    schedule.review(day, False)
    assert schedule.due == day + timedelta(days=1)


def test_review_replay():
    from datetime import date
    from hashlib import sha256
    from uuid import uuid4

    from app.activities import activity
    from app.mastery import dashboard

    def row(day, mode, name, text, hints=False):
        return dict(
            verified=True,
            submission=dict(
                mode=mode,
                lesson_id=name,
                client_submission_id=str(uuid4()),
                target_sha256=sha256(text.encode()).hexdigest(),
                mapping_version="two-set-v1",
                scoring_version="attempted-v1",
                hint_mode="request",
                hints_used=hints,
                start_time=day * 86400000,
                end_time=day * 86400000 + 10000,
                total_keystrokes=10,
                error_count=0,
                strokes={"ㄲ": dict(correct=9, errors=0)},
                unattributed=dict(correct=1, errors=0),
            ),
        )

    assert dashboard([])["review"]["items"] == []
    facts = [row(1, "lesson", "one", "ㄲ")]
    first = dashboard(facts, date(1970, 1, 2))["review"]
    assert first["due"] == 0
    item = activity(first["items"][0]["id"])
    for day, due in [(2, "1970-01-04"), (3, "1970-01-07"), (6, "1970-01-08")]:
        result = row(day, "adaptive", item["id"], item["targetText"], day == 6)
        facts.extend([result, result])
        report = dashboard(facts, date(1970, 1, day + 1))
        assert report["review"]["items"][0]["due"] == due
        assert report["attempts"] == 1
        assert report["lastReview"]["due"] == due
        assert report["lastReview"]["outcome"] == ("retry" if day == 6 else "advanced")
        assert report["lastReview"]["total"] == 9
    assert report["skills"]["ㄲ"]["overall"]["attempts"] == 4

    facts.append(row(6, "adaptive", item["id"], item["targetText"]))
    assert dashboard(facts)["lastReview"]["outcome"] == "unchanged"
    facts[-1]["submission"].update(strokes={}, unattributed=dict(correct=10, errors=0))
    assert dashboard(facts)["lastReview"]["total"] == 0
