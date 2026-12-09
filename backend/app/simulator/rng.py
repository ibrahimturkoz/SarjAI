"""Tekrarlanabilir simülasyon için deterministik rastgele sayı üreteci."""

import random


class SimulationRng:
    """Kriptografik olmayan, yalnız simülasyon tekrarlanabilirliği için tohumlu üreteç."""

    def __init__(self, seed: int = 42) -> None:
        self._seed = seed
        self._rng = random.Random(seed)  # noqa: S311

    @property
    def seed(self) -> int:
        """Aktif simülasyon tohumunu döndürür."""
        return self._seed

    def next_float(self) -> float:
        """[0.0, 1.0) aralığında deterministik ondalık sayı üretir."""
        return self._rng.random()

    def uniform(self, low: float, high: float) -> float:
        """[low, high] aralığında deterministik ondalık sayı üretir."""
        return self._rng.uniform(low, high)

    def randint(self, low: int, high: int) -> int:
        """[low, high] kapalı aralığında deterministik tam sayı üretir."""
        return self._rng.randint(low, high)
