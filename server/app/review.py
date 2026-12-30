"""Versioned drills. IDs encode only the focus key and immutable bank positions."""

import json
import re
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path

from .curriculum import strokes

BANK = {
    k: words.split()
    for k, words in json.loads(
        Path(__file__).with_name("review_v1.json").read_text()
    ).items()
}


def drill(identifier: str) -> dict | None:
    match = re.fullmatch(r"r1-([0-9a-f]{2,4})-([0-7]{2,6})", identifier)
    if not match:
        return None
    key = chr(int(match[1], 16))
    words = BANK.get(key, [])
    try:
        text = " ".join(words[int(i)] for i in match[2])
    except IndexError:
        return None
    if (
        len(text) > 35
        or strokes(text).count(key) < 2
        or any(match[2].count(i) > 2 for i in match[2])
    ):
        return None
    return dict(
        id=identifier,
        title="Review · " + ("Space" if key == " " else key),
        focusKeys=[key],
        mode="adaptive",
        targetText=text,
    )


def generate(key: str, known: set[str], seed: int) -> dict | None:
    available = [i for i, w in enumerate(BANK.get(key, [])) if set(strokes(w)) <= known]
    if not available or (key == " " and len(available) < 2):
        return None
    start = seed % len(available)
    sequence = (available[start:] + available[:start]) * 2
    code = "".join(map(str, sequence[:6]))
    while len(code) >= 2:
        item = drill(f"r1-{ord(key):x}-{code}")
        if item and set(strokes(item["targetText"])) <= known | {" "}:
            return item
        code = code[:-1]
    return None


INTERVALS = (1, 3, 7, 14, 30)


@dataclass
class Schedule:
    due: date
    step: int = -1
    last: date | None = None
    reviews: int = 0

    def review(self, day: date, success: bool):
        # Early retries cannot earn an additional interval. Keep weak reviews short.
        if self.last and day <= self.last:
            return
        if day < self.due and success:
            return
        self.last = day
        self.step = min(self.step + 1, len(INTERVALS) - 1) if success else -1
        self.due = day + timedelta(days=INTERVALS[max(self.step, 0)])
        self.reviews += 1


def plan(skills: dict, schedule: dict[str, Schedule], today: date):
    choices = []
    for key, state in schedule.items():
        stats = skills[key]["overall"]
        item = generate(key, set(skills), state.reviews)
        if not item:
            continue
        choices.append(
            dict(
                key=key,
                id=item["id"],
                due=state.due.isoformat(),
                ready=state.due <= today,
                accuracy=stats["accuracy"],
                observations=stats["observations"],
                reviews=state.reviews,
            )
        )
    choices.sort(key=lambda x: (x["due"], x["accuracy"], x["key"]))
    return dict(due=sum(x["ready"] for x in choices), items=choices[:3])
