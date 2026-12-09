# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 0 tamamlandı (`phase/0-foundation`), sıradaki: 1 (`phase/1-simulator`)
- Karar: simüle veri, seed'li; LLM yalnız olay anında; fallback kural tabanlı ajan
- Stack: FastAPI + Pydantic v2 / React 18 + TS (strict) + Vite + Tailwind + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, JS ≤250KB gz
- Biten fazlar: Faz 0 (Pydantic/Zod şemalar, `docs/schema.md`, monorepo iskeleti, Makefile, CI)
- Açık riskler: ajan karmaşıklığı (Faz 4), LLM erişimi
- Sıradaki iş: Faz 1 — araç hareketi, batarya tüketimi ve seed'li istasyon simülatörü
