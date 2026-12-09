"""Tahmin modelleri için tip güvenli ve kapasite sınırlı TTL önbellek."""

import time
from collections import OrderedDict
from typing import Generic, TypeVar

K = TypeVar("K")
V = TypeVar("V")


class TtlCache(Generic[K, V]):
    """Süre sonlu (TTL) ve LRU tahliyeli bellek içi önbellek."""

    def __init__(self, ttl_seconds: float = 30.0, max_entries: int = 1024) -> None:
        if ttl_seconds <= 0.0 or max_entries < 1:
            msg = "ttl_seconds and max_entries must be positive"
            raise ValueError(msg)
        self._ttl_seconds = ttl_seconds
        self._max_entries = max_entries
        self._store: OrderedDict[K, tuple[float, V]] = OrderedDict()

    @property
    def size(self) -> int:
        """Önbellekteki mevcut kayıt sayısını döndürür."""
        return len(self._store)

    def get(self, key: K, now: float | None = None) -> V | None:
        """Anahtar geçerliyse önbellekten döndürür; süresi dolmuşsa siler."""
        entry = self._store.get(key)
        if entry is None:
            return None
        expires_at, value = entry
        current = time.monotonic() if now is None else now
        if current >= expires_at:
            del self._store[key]
            return None
        self._store.move_to_end(key)
        return value

    def set(self, key: K, value: V, now: float | None = None) -> None:
        """Değeri TTL süresiyle önbelleğe yazar ve kapasite aşımında en eskiyi siler."""
        current = time.monotonic() if now is None else now
        if key in self._store:
            self._store.move_to_end(key)
        self._store[key] = (current + self._ttl_seconds, value)
        while len(self._store) > self._max_entries:
            self._store.popitem(last=False)

    def clear(self) -> None:
        """Tüm önbellek kayıtlarını temizler."""
        self._store.clear()
