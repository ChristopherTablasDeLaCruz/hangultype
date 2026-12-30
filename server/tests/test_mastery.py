from uuid import UUID

from app.mastery import dashboard


def fact(n, correct=10, errors=0, hints=False, day=1):
    start = day * 86400000 + n
    return dict(
        verified=True,
        submission=dict(
            client_submission_id=str(UUID(int=n, version=4)),
            lesson_id="one",
            mode="lesson",
            scoring_version="attempted-v1",
            mapping_version="two-set-v1",
            target_sha256="a" * 64,
            start_time=start,
            end_time=start + 30000,
            total_keystrokes=correct + errors,
            error_count=errors,
            hints_used=hints,
            hint_mode="off",
            strokes={"ㄲ": dict(correct=correct, errors=errors)},
            unattributed=dict(correct=0, errors=0),
        ),
    )


def test_insufficient_and_duplicates():
    assert (
        dashboard(
            [{}, dict(verified=True, submission=None), dict(fact(1), verified=False)]
        )["skills"]
        == {}
    )
    report = dashboard([fact(1, 30), fact(1, 30)])
    assert report["attempts"] == 1 and report["skills"]["ㄲ"]["level"] == "learning"
    assert dashboard([fact(1, 9), fact(2)])["skills"]["ㄲ"]["level"] == "learning"
    assert (
        dashboard([fact(1, 8, 2), fact(2, 9, 1)])["skills"]["ㄲ"]["level"] == "learning"
    )


def test_accuracy_days_and_help():
    cases = [fact(1, 9, 1), fact(2, 9, 1), fact(3, 20)]
    assert dashboard(cases)["skills"]["ㄲ"]["level"] == "proficient"
    cases[-1] = fact(3, 20, day=2)
    assert dashboard(cases)["skills"]["ㄲ"]["level"] == "mastered"
    cases[-1] = fact(3, 20, day=2, hints=True)
    skill = dashboard(cases)["skills"]["ㄲ"]
    assert skill["level"] == "proficient" and skill["independent"]["attempts"] == 2


def test_sustained_decline_and_window():
    cases = [fact(1), fact(2), fact(3, day=2), fact(4, 0, 10)]
    assert dashboard(cases)["skills"]["ㄲ"]["level"] == "mastered"
    cases.append(fact(5, 0, 10))
    assert dashboard(cases)["skills"]["ㄲ"]["level"] == "proficient"
    report = dashboard(cases + [fact(i, 0, 10) for i in range(6, 26)])
    skill = report["skills"]["ㄲ"]
    assert skill["best"] == "mastered" and skill["level"] == "learning"
    assert skill["overall"]["attempts"] == 20 and len(report["recent"]) == 10


def test_ambiguous_evidence_excluded():
    row = fact(1)
    row["submission"].update(strokes={}, unattributed=dict(correct=10, errors=0))
    report = dashboard([row])
    assert report["attributed"] == 0 and report["total"] == 10 and not report["skills"]


def test_rolling_evidence_matches_recount_after_every_attempt():
    from app.mastery import WINDOW, Sample, Skill

    skill = Skill()
    history = []
    for i in range(100):
        sample = Sample(i % 7, 7, i % 3 == 0 and i < 55, str(i // 4))
        history.append(sample)
        skill.add(sample)
        recent = history[-WINDOW:]
        for name, entries in [
            ("overall", recent),
            ("independent", [s for s in recent if s.independent]),
        ]:
            correct = sum(s.correct for s in entries)
            total = sum(s.total for s in entries)
            assert skill.report()[name] == dict(
                observations=total,
                correct=correct,
                attempts=len(entries),
                days=len({s.day for s in entries}),
                accuracy=round(100 * correct / total, 1) if total else None,
            )


def test_day_counts_distinct_lessons_only():
    from datetime import date

    other = fact(4)
    other["submission"]["lesson_id"] = "two"
    rows = [fact(1), fact(2), fact(3, day=2), other]
    assert dashboard(rows, date(1970, 1, 2))["daily"] == dict(
        day="1970-01-02", lessons=2
    )
    assert dashboard(rows, date(1970, 1, 3))["daily"]["lessons"] == 1
    assert dashboard(rows, date(1970, 1, 4))["daily"]["lessons"] == 0
