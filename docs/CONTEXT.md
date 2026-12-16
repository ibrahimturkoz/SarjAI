# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 4 tamamlandı (`phase/4-routing-engine`), sıradaki: 5 (`phase/5-agent-core`)
- Mimari: 10 Faz / 10 Branch; seed'li simülasyon; CC-CV şarj fiziği; çok kriterli rota; kural+LLM ajan
- Stack: FastAPI + Pydantic v2 + WS / React 18 + TS (strict) + Vite + Tailwind + Leaflet (lazy) + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, model p95 <50ms, rota p95 <30ms, JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`), Faz 1 (`v0.2.0`), Faz 2 (`v0.3.0`), Faz 3 (`v0.4.0`), Faz 4 (Koridor Grafı & DP Rotalama)
- Açık riskler: ajan çoklu istasyon puanlama ve LLM şema/fallback entegrasyonu (Faz 5)
- Sıradaki iş: Faz 5 — Kural tabanlı karar ajanı + olay bazlı LLM tool-calling gerekçe katmanı
