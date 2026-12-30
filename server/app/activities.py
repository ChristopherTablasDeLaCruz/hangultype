"""Immutable single-line activities shared by the guest and signed-in apps."""

from hashlib import sha256
from math import floor

from fastapi import APIRouter, HTTPException

from .curriculum import strokes
from .models import Adaptive, Assessment
from .review import drill

router = APIRouter()
PASSAGES = {
    "garden-1": ("Morning walk", "아침에 작은 길을 따라 걸어요. 새들이 노래해요."),
    "rain-1": ("A rainy day", "비가 오는 날에는 창가에 앉아 따뜻한 차를 마셔요."),
    "market-1": ("At the market", "토요일 오후에 시장에서 사과 3개와 딸기를 샀어요."),
    "train-1": ("A short trip", "다음 기차는 10시 30분에 떠나요. 같이 갈까요?"),
}


@router.get("/v2/assessments")
def assessments():
    return [
        dict(id=k, title=t, length=len(strokes(text)))
        for k, (t, text) in PASSAGES.items()
    ]


@router.get("/v2/activities/{activity_id}")
def activity(activity_id: str):
    if item := drill(activity_id):
        return item
    if activity_id not in PASSAGES:
        raise HTTPException(404, "Unknown activity")
    title, text = PASSAGES[activity_id]
    return dict(
        id=activity_id, title=title, targetText=text, mode="assessment", focusKeys=[]
    )


def eligible(a: Assessment | Adaptive) -> bool:
    if isinstance(a, Adaptive):
        task = drill(a.lesson_id)
        if not task:
            return False
        text = task["targetText"]
        sequence = strokes(text)
        return (
            a.verified
            and a.target_sha256 == sha256(text.encode()).hexdigest()
            and a.strokes.keys() <= set(sequence)
            and a.total_keystrokes - a.error_count >= len(sequence)
        )
    item = PASSAGES.get(a.lesson_id)
    if not item:
        return False
    text = item[1]
    expected = strokes(text)
    return (
        a.target_sha256 == sha256(text.encode()).hexdigest()
        and a.strokes.keys() <= set(expected)
        and a.total_keystrokes - a.error_count >= len(expected)
        and a.duration_seconds >= 10
        and a.accuracy >= 90
        and a.verified
        and not a.hints_used
    )


def record(a: Assessment, day: str):
    title, text = PASSAGES[a.lesson_id]
    return dict(
        id=a.lesson_id,
        title=title,
        day=day,
        accuracy=round(a.accuracy, 1),
        version=a.scoring_version,
        wpm=floor(len(strokes(text)) * 12 / a.duration_seconds + 0.5),
    )
