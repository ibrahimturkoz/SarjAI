# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 6 tamamlandı (`phase/6-explain-replan`), sıradaki: 7 (`phase/7-telemetry-analytics`)
- Mimari: 10 Faz / 10 Branch; seed'li simülasyon; CC-CV şarj fiziği; çok kriterli rota; kural+LLM ajan + XAI replan
- Stack: FastAPI + Pydantic v2 + WS / React 18 + TS (strict) + Vite + Tailwind + Leaflet (lazy) + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, model p95 <50ms, rota p95 <30ms, LLM ≤2000 tok, JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`), Faz 1 (`v0.2.0`), Faz 2 (`v0.3.0`), Faz 3 (`v0.4.0`), Faz 4 (`v0.5.0`), Faz 5 (`v0.6.0`), Faz 6 (XAI & Canlı Replan)
- Açık riskler: saf SVG CC-CV/koridor grafiklerinin erişilebilirliği ve simülasyon hız kontrol senkronu (Faz 7)
- Sıradaki iş: Faz 7 — Saf SVG CC-CV şarj & koridor SoC/eğim grafikleri ve `1x/2x/5x/Duraklat` kontrol çubuğu
