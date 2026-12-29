# CONTEXT.md — Canlı Proje Hafızası (≤ 15 satır tut)
- Aktif faz: 9 tamamlandı (`phase/9-hardening-demo`) — Tüm 10 Faz (`0..9`) ve `v1.0.0` final sürümü hazır
- Mimari: 10 Faz / 10 Branch; seed'li simülasyon; CC-CV şarj fiziği; çok kriterli DP rota; kural+LLM XAI ajan; SVG telemetri; SQLite denetim; 3 tek-tık demo
- Stack: FastAPI + Pydantic v2 + SQLite + WS / React 18 + TS (`strict`) + Vite + Tailwind + Leaflet (`lazy`) + Zod
- Bütçeler: anomali→öneri ≤5s (<50ms gerçek), WS→ekran ≤1s, model p95 <50ms, rota p95 <30ms, LLM ≤2000 tok, JS ≤250KB gz
- Biten fazlar: Faz 0 (`v0.1.0`)..Faz 8 (`v0.9.0`), Faz 9 (`v1.0.0` — 3 Tek-Tık Rehberli Demo, E2E/Yük & Güvenlik Sertleştirmesi)
- Güvenlik & Kalite: CSP + Permissions-Policy, bellek sınırlı rate-limit, CORS/WS allowlist, prompt-injection & sır maskeleme, `pip-audit`/`npm audit` 0 yüksek risk
- Demo çalıştırma: `make dev` ile UI üzerinden veya `python backend/scripts/run_guided_demo.py` ile %100 çevrimdışı
- Son düzeltme (`fix/station-name-location`): koridor gerçek O-4/D-750 güzergâhında; istasyon, araç ve rota bu çizgiyi izler. Kaynak `simulator/corridor_geo.py`, harita kopyası `frontend/src/lib/corridor-path.ts`
- Açık riskler: Bolu demosu konumu/gerekçesi, demoda çift replan, grafik–karar uyumsuzluğu
