from math import floor
from typing import Annotated, Literal, Optional

from pydantic import UUID4, BaseModel, Field, field_validator, model_validator

LessonId = Annotated[str, Field(min_length=1, max_length=256, pattern=r"^\S(?:.*\S)?$")]


class AttemptCreate(BaseModel):
    lesson_id: LessonId
    start_time: float = Field(
        gt=0, le=2**53 - 1, description="Start timestamp in milliseconds"
    )
    end_time: float = Field(
        gt=0, le=2**53 - 1, description="End timestamp in milliseconds"
    )
    total_keystrokes: int = Field(
        gt=0, le=1_000_000, description="Attempted input strokes"
    )
    error_count: int = Field(ge=0, description="Mistyped input strokes")

    @model_validator(mode="after")
    def check_metrics(self):
        if self.error_count > self.total_keystrokes:
            raise ValueError("Errors cannot exceed total strokes")
        # Keep the derived duration and speed within the SQL column bounds.
        if not 0.01 <= self.duration_seconds <= 999_999.99:
            raise ValueError("Invalid attempt duration")
        return self

    @property
    def duration_seconds(self) -> float:
        duration_ms = self.end_time - self.start_time
        return duration_ms / 1000.0

    @property
    def wpm(self) -> int:
        elapsed_ms = self.end_time - self.start_time
        # Match Math.round for positive ties (Python round uses ties-to-even).
        return floor(self.total_keystrokes * 12_000 / elapsed_ms + 0.5)

    @property
    def accuracy(self) -> float:
        return (self.total_keystrokes - self.error_count) / self.total_keystrokes * 100

    @property
    def verified(self) -> bool:
        # Plausibility filter only. The counts and timestamps are client supplied.
        return self.wpm < 250


class ProgressResponse(BaseModel):
    completed_lessons: list[str]
    average_wpm: Annotated[
        float, Field(ge=0, description="Average words per minute across all attempts")
    ]
    average_accuracy: Annotated[float, Field(ge=0, le=100)]


class LessonResponse(BaseModel):
    id: LessonId
    title: str
    description: Optional[str] = None
    phase: Literal["foundation", "syllables", "words", "sentences", "advanced"]
    unit: Annotated[int, Field(gt=0)]
    lesson_number: Annotated[int, Field(gt=0)]
    difficulty: Annotated[int, Field(ge=1, le=5)]  # 1=easiest, 5=hardest
    order_index: Annotated[int, Field(ge=0)]
    content_json: dict

    @field_validator("content_json")
    @classmethod
    def require_target(cls, value):
        target = value.get("targetText")
        if not isinstance(target, str) or not target.strip():
            raise ValueError("Lesson needs a typing target")
        return value


class AttemptResponse(BaseModel):
    status: str
    data: dict


class StrokeCount(BaseModel):
    model_config = {"extra": "forbid"}
    correct: int = Field(ge=0, le=1_000_000, strict=True)
    errors: int = Field(ge=0, le=1_000_000, strict=True)


class Evidence(AttemptCreate):
    model_config = {"extra": "forbid"}
    client_submission_id: UUID4
    target_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    mapping_version: Literal["two-set-v1"]
    hint_mode: Literal["full", "keys", "request", "off"]
    hints_used: bool = Field(strict=True)
    strokes: dict[Annotated[str, Field(min_length=1, max_length=1)], StrokeCount] = (
        Field(max_length=96)
    )
    unattributed: StrokeCount

    @model_validator(mode="after")
    def reconcile(self):
        if self.hint_mode in ("keys", "full") and not self.hints_used:
            raise ValueError("Guided mode requires hint use")
        buckets = [*self.strokes.values(), self.unattributed]
        if (
            sum(b.errors for b in buckets) != self.error_count
            or sum(b.correct for b in buckets)
            != self.total_keystrokes - self.error_count
        ):
            raise ValueError("Stroke buckets must match attempt totals")
        if any(not b.correct and not b.errors for b in self.strokes.values()):
            raise ValueError("Empty stroke bucket")
        return self


class Submission(Evidence):
    mode: Literal["lesson"]
    scoring_version: Literal["attempted-v1"]


class Assessment(Evidence):
    mode: Literal["assessment"]
    scoring_version: Literal["fixed-v1"]
    hint_mode: Literal["off"]


class Adaptive(Evidence):
    mode: Literal["adaptive"]
    scoring_version: Literal["attempted-v1"]
