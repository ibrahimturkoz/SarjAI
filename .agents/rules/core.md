---
trigger: always_on
---
# ŞarjAI çekirdek kuralları
- Önce `docs/CONTEXT.md` ve aktif `docs/phases/phase-N.md` oku; tüm repoyu tarama.
- Yalnız aktif fazın kapsamında çalış; tek görev, küçük diff. Faz dışı iş yok.
- Dosya ≤ 300 satır, fonksiyon ≤ 40 satır, tip zorunlu, `any` yok.
- Uygulamadan önce kısa plan çıkar; bitince `make lint test` çalıştır ve `docs/CONTEXT.md` güncelle (≤ 15 satır).
- Önce kural tabanlı çözüm; LLM yalnız olay anında ve şema doğrulamalı.
- Doğrudan `main` veya `develop` üzerinde çalışma; aktif faz branch'inde kal. Commit: Conventional Commits.
