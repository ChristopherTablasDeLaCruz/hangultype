"""Request diagnostics and a bounded per-worker write budget."""

import json
import logging
from collections import OrderedDict
from threading import Lock
from time import monotonic
from uuid import uuid4

from fastapi import HTTPException, Request

logger = logging.getLogger("uvicorn.error")


async def observe(request: Request, call_next):
    start = monotonic()
    identifier = uuid4().hex
    status = 500
    try:
        response = await call_next(request)
        status = response.status_code
        response.headers["X-Request-ID"] = identifier
        if "authorization" in request.headers:
            response.headers["Cache-Control"] = "private, no-store"
        return response
    finally:
        logger.info(
            json.dumps(
                dict(
                    request_id=identifier,
                    route=getattr(request.scope.get("route"), "path", "unknown"),
                    status=status,
                    duration_ms=round((monotonic() - start) * 1000, 1),
                )
            )
        )


class WriteBudget:
    def __init__(self, limit: int = 60):
        self.limit = limit
        self.lock = Lock()
        self.windows: OrderedDict[str, tuple[float, int]] = OrderedDict()

    def check(self, owner: str):
        with self.lock:
            now = monotonic()
            until, count = self.windows.get(owner, (now + 60, 0))
            if now >= until:
                until, count = now + 60, 0
            if count >= self.limit:
                raise HTTPException(
                    429,
                    "Retry later",
                    headers={"Retry-After": str(int(until - now) + 1)},
                )
            self.windows[owner] = (until, count + 1)
            self.windows.move_to_end(owner)
            if len(self.windows) > 10000:
                self.windows.popitem(last=False)
