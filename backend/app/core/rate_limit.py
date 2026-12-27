"""IP/oturum bazlı kayan pencereli (sliding-window) ve bellek sınırlı hız sınırlayıcı."""

import time
from collections import OrderedDict, deque


class SlidingWindowRateLimiter:
    """Dakika başına istek sayısını bellek sınırlı kayan pencere ile sınırlar."""

    def __init__(
        self,
        max_requests: int = 30,
        window_seconds: float = 60.0,
        max_tracked_keys: int = 2048,
    ) -> None:
        self._max_requests = max_requests
        self._window_seconds = window_seconds
        self._max_tracked_keys = max(16, max_tracked_keys)
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()

    def allow(self, key: str, now: float | None = None) -> bool:
        """Anahtar için yeni isteğe izin verilip verilmeyeceğini döndürür."""
        current = time.monotonic() if now is None else now
        cutoff = current - self._window_seconds
        bucket = self._hits.get(key)
        if bucket is None:
            if len(self._hits) >= self._max_tracked_keys:
                self._hits.popitem(last=False)
            bucket = deque()
            self._hits[key] = bucket
        else:
            self._hits.move_to_end(key)

        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= self._max_requests:
            return False
        bucket.append(current)
        return True
