# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 8 tamamlandı (`phase/8-audit-replay`), sıradaki: 9 (`phase/9-hardening-demo`)
- Mimari: 10 Faz / 10 Branch; seed'li simülasyon; CC-CV şarj fiziği; çok kriterli rota; kural+LLM ajan + XAI + SVG telemetri + SQLite denetim
- Stack: FastAPI + Pydantic v2 + SQLite + WS / React 18 + TS (strict) + Vite + Tailwind + Leaflet (lazy) + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, model p95 <50ms, rota p95 <30ms, LLM ≤2000 tok, JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`)..Faz 7 (`v0.8.0`), Faz 8 (`v0.9.0` — SQLite Karar Denetim Günlüğü & Sefer Raporu)
- Açık riskler: 3 tek-tık rehberli demo akışı, tam E2E entegrasyon testi ve `v1.0.0` son güvenlik/WCAG cilası (Faz 9)
- Sıradaki iş: Faz 9 — 3 tek-tık rehberli demo senaryosu, E2E testler ve `v1.0.0` sürüm teslimi
