# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 5 (phase/5-explain-replan)
- Karar: simüle veri, seed'li; LLM yalnız olay anında; fallback kural tabanlı ajan
- Stack: FastAPI + Pydantic v2 / React + TS + Vite + Tailwind / Leaflet / WebSocket (delta)
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, JS ≤250KB gz
- Biten fazlar: (yok)
- Açık riskler: ajan karmaşıklığı (Faz 4), LLM erişimi
- Sıradaki iş: şema + iskelet + CI
