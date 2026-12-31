"""Replay immutable v2 facts in save order. No skill is inferred from legacy scores."""

from collections import Counter, defaultdict, deque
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


class Totals:
    """Counts for the current skill window, including distinct practice days."""

    def __init__(self) -> None:
        self.observations = self.correct = self.attempts = 0
        self.days: Counter[str] = Counter()

    def update(self, sample: Sample, delta: int):
        self.observations += delta * sample.total
        self.correct += delta * sample.correct
        self.attempts += delta
        self.days[sample.day] += delta
        if not self.days[sample.day]:
            del self.days[sample.day]

    def meets(self, threshold: int, attempts: int, days: int = 1) -> bool:
        return (
            self.observations >= 20
            and self.attempts >= attempts
            and len(self.days) >= days
            and 100 * self.correct >= threshold * self.observations
        )

    def report(self):
        return dict(
            observations=self.observations,
            correct=self.correct,
            attempts=self.attempts,
            days=len(self.days),
            accuracy=round(100 * self.correct / self.observations, 1)
            if self.observations
            else None,
        )


class Skill:
    def __init__(self) -> None:
        self.recent: deque[Sample] = deque(maxlen=WINDOW)
        self.overall = Totals()
        self.solo = Totals()
        self.level = self.best = self.struggles = 0

    def add(self, sample: Sample):
        if len(self.recent) == WINDOW:
            expired = self.recent.popleft()
            self.overall.update(expired, -1)
            if expired.independent:
                self.solo.update(expired, -1)
        self.recent.append(sample)
        self.overall.update(sample, 1)
        if sample.independent:
            self.solo.update(sample, 1)
        eligible = 0
        if self.overall.meets(90, 2):
            eligible = 2 if self.solo.meets(95, 3, 2) else 1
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
            overall=self.overall.report(),
            independent=self.solo.report(),
        )


def dashboard(rows: Iterable[dict], today: date | None = None) -> dict:
    schedule: dict[str, Schedule] = {}
    today = today or datetime.now(UTC).date()
    daily_lessons = set()
    last_review = None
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
            if key not in schedule and group.observations >= 5:
                wait = 0 if group.report()["accuracy"] < 90 else 1
                schedule[key] = Schedule(end.date() + timedelta(days=wait))
        if task:
            key = task["focusKeys"][0]
            bucket = attempt.strokes.get(key)
            correct = bucket.correct if bucket else 0
            size = correct + bucket.errors if bucket else 0
            state = schedule.get(key)
            outcome = "unchanged"
            if state and size >= 2:
                success = independent and correct * 100 >= 90 * size
                before = state.reviews
                state.review(end.date(), success)
                if state.reviews != before:
                    outcome = "advanced" if success else "retry"
            last_review = dict(
                key=key,
                day=day,
                correct=correct,
                total=size,
                independent=independent,
                outcome=outcome,
                due=state.due.isoformat() if state else None,
            )
            continue
        if end.date() == today:
            daily_lessons.add(attempt.lesson_id)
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
        review=plan(reports, schedule, today),
        lastReview=last_review,
        daily=dict(day=today.isoformat(), lessons=len(daily_lessons)),
        records=list(records.values()),
        version=VERSION,
        window=WINDOW,
        attempts=lessons,
        attributed=attributed,
        total=total,
        skills=reports,
        recent=list(recent),
    )
