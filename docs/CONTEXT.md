# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 1 tamamlandı (`phase/1-simulator`), sıradaki: 2 (`phase/2-dashboard`)
- Karar: simüle veri, seed'li (`SimulationRng`); LLM yalnız olay anında; fallback kural tabanlı ajan
- Stack: FastAPI + Pydantic v2 / React 18 + TS (strict) + Vite + Tailwind + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, JS ≤250KB gz, simülatör CPU <%10
- Biten fazlar: Faz 0 (`v0.1.0`), Faz 1 (araç hareket/batarya, istasyon doluluk/arıza, senaryolar)
- Açık riskler: ajan karmaşıklığı (Faz 4), LLM erişimi
- Sıradaki iş: Faz 2 — Leaflet canlı harita, WebSocket delta akışı, durum kartları ve tetikleme paneli
