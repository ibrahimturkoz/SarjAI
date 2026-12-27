# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 5 tamamlandı (`phase/5-agent-core`), sıradaki: 6 (`phase/6-explain-replan`)
- Mimari: 10 Faz / 10 Branch; seed'li simülasyon; CC-CV şarj fiziği; çok kriterli rota; kural+LLM ajan
- Stack: FastAPI + Pydantic v2 + WS / React 18 + TS (strict) + Vite + Tailwind + Leaflet (lazy) + Zod
- Bütçeler: anomali→öneri ≤5s, WS→ekran ≤1s, model p95 <50ms, rota p95 <30ms, LLM ≤2000 tok, JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`), Faz 1 (`v0.2.0`), Faz 2 (`v0.3.0`), Faz 3 (`v0.4.0`), Faz 4 (`v0.5.0`), Faz 5 (Karar Ajanı & Puanlama)
- Açık riskler: XAI kademeli panel ve haritada eski/yeni rota geçiş gecikmesi (Faz 6)
- Sıradaki iş: Faz 6 — Strateji seçici, kademeli XAI düşünme paneli ve canlı yeniden planlama UI
