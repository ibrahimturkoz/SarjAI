# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 3 tamamlandı (`phase/3-models`), sıradaki: 4 (`phase/4-routing-engine`)
- Mimari: 10 Faz / 10 Branch; seed'li simülasyon; CC-CV şarj fiziği; çok kriterli rota; kural+LLM ajan
- Stack: FastAPI + Pydantic v2 + WS / React 18 + TS (strict) + Vite + Tailwind + Leaflet (lazy) + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, model p95 <50ms, rota p95 <30ms, JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`), Faz 1 (`v0.2.0`), Faz 2 (`v0.3.0`), Faz 3 (Menzil v1/v2, CC-CV, Doluluk)
- Açık riskler: çok duraklı rota ağırlık dengesi (Faz 4), ajan karmaşıklığı (Faz 5)
- Sıradaki iş: Faz 4 — İstanbul–Ankara koridor grafı ve En Hızlı / En Ekonomik / En Güvenli rotalama
