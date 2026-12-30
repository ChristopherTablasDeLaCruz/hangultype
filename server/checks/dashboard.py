"""Run python -m checks.dashboard from server. No network or database access."""

from statistics import median
from time import perf_counter
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import UUID

from fastapi.testclient import TestClient

from app.dependencies import get_supabase
from app.main import app
from app.preview import sample_facts


def measure(rows):
    adapter = MagicMock()
    adapter.auth.get_user.return_value.user.id = str(UUID(int=1))
    query = (
        adapter.table.return_value.select.return_value.eq.return_value.eq.return_value
    )
    page = query.not_.is_.return_value.order.return_value.order.return_value

    def fetch(start, end):
        return SimpleNamespace(
            execute=lambda: SimpleNamespace(count=len(rows), data=rows[start : end + 1])
        )

    page.range.side_effect = fetch
    samples = []
    with (
        patch.dict(app.dependency_overrides, {get_supabase: lambda: adapter}),
        TestClient(app) as client,
    ):
        for _ in range(21):
            start = perf_counter()
            response = client.get(
                "/v2/me/dashboard", headers={"Authorization": "Bearer sample"}
            )
            samples.append(1000 * (perf_counter() - start))
            result = response.raise_for_status().json()
            assert result["attempts"] == len(rows) and result["review"]["items"]
    timings = sorted(samples[1:])
    return median(timings), timings[18]


if __name__ == "__main__":
    seed = sample_facts()
    rows = []
    for i in range(1000):
        body = seed[i % len(seed)]["submission"].copy()
        body["client_submission_id"] = str(UUID(int=i, version=4))
        for field in ["start_time", "end_time"]:
            body[field] += (i // len(seed)) * 7 * 86400000
        rows.append(dict(verified=True, submission=body))
    for size in [24, 250, 1000]:
        p50, p95 = measure(rows[:size])
        print(f"{size} attempts: median {p50:.1f} ms, p95 {p95:.1f} ms")
