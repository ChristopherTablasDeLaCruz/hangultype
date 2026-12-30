"""Run python -m checks.dashboard from server. No network or database access."""

from concurrent.futures import ThreadPoolExecutor
from math import ceil
from statistics import median
from time import perf_counter
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import UUID

from fastapi.testclient import TestClient

from app.dependencies import get_supabase
from app.main import app
from app.preview import sample_facts


def measure(rows, workers=1):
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

    with (
        patch.dict(app.dependency_overrides, {get_supabase: lambda: adapter}),
        TestClient(app) as client,
    ):

        def request(_):
            start = perf_counter()
            response = client.get(
                "/v2/me/dashboard", headers={"Authorization": "Bearer sample"}
            )
            elapsed = 1000 * (perf_counter() - start)
            if response.status_code != 200:
                return None
            result = response.json()
            if result["attempts"] != len(rows) or not result["review"]["items"]:
                return None
            return elapsed

        assert request(None) is not None
        with ThreadPoolExecutor(max_workers=workers) as pool:
            start = perf_counter()
            samples = list(pool.map(request, range(20)))
            seconds = perf_counter() - start
    timings = sorted(t for t in samples if t is not None)
    errors = len(samples) - len(timings)
    assert timings, "All requests failed"
    return (
        median(timings),
        timings[ceil(0.95 * len(timings)) - 1],
        len(timings) / seconds,
        errors,
    )


if __name__ == "__main__":
    seed = sample_facts()
    rows = []
    for i in range(1000):
        body = seed[i % len(seed)]["submission"].copy()
        body["client_submission_id"] = str(UUID(int=i, version=4))
        for field in ["start_time", "end_time"]:
            body[field] += (i // len(seed)) * 7 * 86400000
        rows.append(dict(verified=True, submission=body))
    for workers in [1, 4]:
        for size in [24, 250, 1000]:
            p50, p95, rate, errors = measure(rows[:size], workers)
            print(
                f"{workers} clients, {size} attempts: median {p50:.1f} ms, p95 {p95:.1f} ms, {rate:.1f} responses/s, {errors}/20 failed"
            )
            assert not errors
