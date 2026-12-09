# Önerilen Klasör Yapısı
```
sarjai/
├─ backend/
│  ├─ app/
│  │  ├─ api/          # FastAPI uçları, WebSocket, güvenlik başlıkları
│  │  ├─ simulator/    # araç + istasyon simülasyonu (seed'li)
│  │  ├─ models/       # menzil + doluluk modelleri
│  │  ├─ agent/        # kural tabanlı ajan + LLM tool-calling
│  │  ├─ schemas/      # Pydantic modelleri
│  │  └─ core/         # config, logging, rate limit
│  └─ tests/
├─ frontend/
│  └─ src/
│     ├─ components/   # Map, VehicleCard, StationLayer, ReasoningPanel
│     ├─ features/     # dashboard, scenario-panel
│     ├─ lib/          # ws client, zod şemaları
│     └─ styles/tokens.css
├─ docs/               # rapor, faz dosyaları, CONTEXT.md
├─ .github/workflows/ci.yml
├─ .agents/rules/   .agent/workflows/
├─ AGENTS.md  RULES.md  ROADMAP.md  Makefile
└─ .env.example
```
