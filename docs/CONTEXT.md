# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 2 tamamlandı (`phase/2-dashboard`), sıradaki: 3 (`phase/3-models`)
- Karar: simüle veri, seed'li; WS delta akışı (`requestAnimationFrame`); LLM yalnız olay anında
- Stack: FastAPI + Pydantic v2 + WS / React 18 + TS (strict) + Vite + Tailwind + Leaflet (lazy) + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, başlangıç JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`), Faz 1 (`v0.2.0`), Faz 2 (Leaflet kümeleme, WS delta, kartlar, DEMO panel)
- Açık riskler: ajan karmaşıklığı (Faz 4), LLM erişimi
- Sıradaki iş: Faz 3 — hız/eğim/hava faktörlü menzil modeli ve TTL önbellekli doluluk tahmini
