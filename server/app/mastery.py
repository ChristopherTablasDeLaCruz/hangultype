"""Replay immutable v2 facts in save order. No skill is inferred from legacy scores."""

from collections import defaultdict, deque
from datetime import UTC, date, datetime, timedelta
from typing import Iterable, NamedTuple

from pydantic import ValidationError

from .activities import eligible, record
from .models import Adaptive, Assessment, Submission
from .review import Schedule, drill, plan

VERSION = "stroke-v1"
WINDOW = 20
LEVELS = ("learning", "proficient", "mastered")


class Sample(NamedTuple):
    correct: int
    total: int
    independent: bool
    day: str


def summarize(samples: list[Sample]) -> dict:
    total = sum(s.total for s in samples)
    correct = sum(s.correct for s in samples)
    return dict(
        observations=total,
        correct=correct,
        attempts=len(samples),
        days=len({s.day for s in samples}),
        accuracy=round(100 * correct / total, 1) if total else None,
    )


def meets(group: dict, threshold: int, attempts: int, days: int = 1) -> bool:
    return (
        group["observations"] >= 20
        and group["attempts"] >= attempts
        and group["days"] >= days
        and 100 * group["correct"] >= threshold * group["observations"]
    )


class Skill:
    def __init__(self) -> None:
        self.recent: deque[Sample] = deque(maxlen=WINDOW)
        self.level = self.best = self.struggles = 0

    def add(self, sample: Sample):
        self.recent.append(sample)
        self.overall = summarize(list(self.recent))
        self.solo = summarize([s for s in self.recent if s.independent])
        eligible = 0
        if meets(self.overall, 90, 2):
            eligible = 2 if meets(self.solo, 95, 3, 2) else 1
        # Preserve achievements through one poor attempt or a gap in evidence.
        threshold = 95 if self.level == 2 and sample.independent else 90
        if eligible >= self.level:
            self.level = eligible
            self.struggles = 0
        elif 100 * sample.correct < threshold * sample.total:
            self.struggles += 1
            if self.struggles >= 2:
                self.level -= 1
                self.struggles = 0
        else:
            self.struggles = 0
        self.best = max(self.best, self.level)

    def report(self):
        return dict(
            level=LEVELS[self.level],
            best=LEVELS[self.best],
            overall=self.overall,
            independent=self.solo,
        )


def dashboard(rows: Iterable[dict], today: date | None = None) -> dict:
    schedule: dict[str, Schedule] = {}
    lessons = 0
    skills: dict[str, Skill] = defaultdict(Skill)
    seen = set()
    records: dict[str, dict] = {}
    recent: deque[dict] = deque(maxlen=10)
    attributed = total = 0
    for row in rows:
        if row.get("verified") is not True:
            continue
        try:
            body = row.get("submission")
            if isinstance(body, dict) and body.get("mode") == "assessment":
                result = Assessment.model_validate(body)
                if eligible(result) and result.client_submission_id not in seen:
                    day = (
                        datetime.fromtimestamp(result.end_time / 1000, UTC)
                        .date()
                        .isoformat()
                    )
                    best = record(result, day)
                    if best["wpm"] > records.get(result.lesson_id, {}).get("wpm", -1):
                        records[result.lesson_id] = best
                continue
            attempt: Submission | Adaptive
            if isinstance(body, dict) and body.get("mode") == "adaptive":
                attempt = Adaptive.model_validate(body)
                if not eligible(attempt):
                    continue
            else:
                attempt = Submission.model_validate(body)
            end = datetime.fromtimestamp(attempt.end_time / 1000, UTC)
            if row.get("created_at"):
                end = min(
                    end, datetime.fromisoformat(row["created_at"]).astimezone(UTC)
                )
            if end.year > 9998:
                continue
        except ValidationError, ValueError, OSError, OverflowError:
            continue
        if not attempt.verified or attempt.client_submission_id in seen:
            continue
        seen.add(attempt.client_submission_id)
        day = end.date().isoformat()
        independent = not attempt.hints_used and attempt.hint_mode in ("request", "off")
        total += attempt.total_keystrokes
        task = drill(attempt.lesson_id) if isinstance(attempt, Adaptive) else None
        for key, count in attempt.strokes.items():
            size = count.correct + count.errors
            attributed += size
            skills[key].add(Sample(count.correct, size, independent, day))
            group = skills[key].overall
            if group["observations"] >= 5 and key not in schedule:
                wait = 0 if group["accuracy"] < 90 else 1
                schedule[key] = Schedule(end.date() + timedelta(days=wait))
            if task and key == task["focusKeys"][0] and key in schedule and size >= 2:
                schedule[key].review(
                    end.date(), independent and count.correct * 100 >= 90 * size
                )
        if task:
            continue
        lessons += 1
        recent.append(
            dict(
                day=day,
                lesson=attempt.lesson_id,
                accuracy=round(attempt.accuracy, 1),
                wpm=attempt.wpm,
                independent=independent,
            )
        )
    reports = {k: v.report() for k, v in skills.items()}
    return dict(
        review=plan(reports, schedule, today or datetime.now(UTC).date()),
        records=list(records.values()),
        version=VERSION,
        window=WINDOW,
        attempts=lessons,
        attributed=attributed,
        total=total,
        skills=reports,
        recent=list(recent),
    )
