"""IP/oturum bazlı kayan pencereli (sliding-window) hız sınırlayıcı."""

import time
from collections import defaultdict, deque


class SlidingWindowRateLimiter:
    """Dakika başına istek sayısını bellek içi kayan pencere ile sınırlar."""

    def __init__(self, max_requests: int = 30, window_seconds: float = 60.0) -> None:
        self._max_requests = max_requests
        self._window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str, now: float | None = None) -> bool:
        """Anahtar için yeni isteğe izin verilip verilmeyeceğini döndürür."""
        current = time.monotonic() if now is None else now
        cutoff = current - self._window_seconds
        bucket = self._hits[key]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= self._max_requests:
            return False
        bucket.append(current)
        return True
