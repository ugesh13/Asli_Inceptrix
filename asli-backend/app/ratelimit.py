"""Sliding-window rate limiter, per client IP and per bucket.

In-memory on purpose: one process, zero infra for the prototype. With more than one
worker or instance, swap the store for Redis (see docs/ARCHITECTURE.md); the
interface (`hit`) stays the same.
"""
import math
import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app.config import get_settings
from app.errors import ApiError
from app.middleware import client_ip


class SlidingWindowLimiter:
    def __init__(self, max_keys: int = 100_000):
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()
        self._max_keys = max_keys

    def hit(self, key: str, limit: int, window_s: float = 60.0) -> float:
        """Record a hit. Returns 0 if allowed, else seconds until a slot frees."""
        now = time.monotonic()
        with self._lock:
            if len(self._hits) > self._max_keys:  # crude memory guard
                self._hits.clear()
            q = self._hits[key]
            while q and q[0] <= now - window_s:
                q.popleft()
            if len(q) >= limit:
                return max(0.0, q[0] + window_s - now)
            q.append(now)
            return 0.0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = SlidingWindowLimiter()


def rate_limit(bucket: str, setting_name: str):
    """FastAPI dependency factory: e.g. Depends(rate_limit("check", "rate_check_per_min"))."""
    async def _dep(request: Request) -> None:
        s = get_settings()
        ip = client_ip(request.scope, s.trust_proxy_headers)
        wait = limiter.hit(f"{bucket}:{ip}", getattr(s, setting_name))
        if wait > 0:
            raise ApiError(429, headers={"Retry-After": str(max(1, math.ceil(wait)))})
    return _dep
