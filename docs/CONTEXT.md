# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 7 tamamlandı (`phase/7-telemetry-analytics`), sıradaki: 8 (`phase/8-audit-replay`)
- Mimari: 10 Faz / 10 Branch; seed'li simülasyon; CC-CV şarj fiziği; çok kriterli rota; kural+LLM ajan + XAI replan + SVG telemetri
- Stack: FastAPI + Pydantic v2 + WS / React 18 + TS (strict) + Vite + Tailwind + Leaflet (lazy) + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, model p95 <50ms, rota p95 <30ms, LLM ≤2000 tok, JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`)..Faz 6 (`v0.7.0`), Faz 7 (`v0.8.0` — Etkileşimli SVG Telemetri & Simülasyon Kontrolü)
- Açık riskler: SQLite karar/anomali denetim günlüğünde sır/PII sızmaması ve rapor şema doğrulaması (Faz 8)
- Sıradaki iş: Faz 8 — SQLite tabanlı karar denetim günlüğü (`audit.py`) ve sefer raporu dışa aktarma (`.md` / `.json`)
