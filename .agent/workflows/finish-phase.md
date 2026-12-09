---
description: Fazı bitir (test, kontrol, bağlam, PR hazırlığı)
---
1. `make lint test` çalıştır; hata varsa düzelt.
2. Faz kabul kriterlerini `ROADMAP.md` ile karşılaştır ve eksikleri listele.
3. Sır taraması yap (`gitleaks detect`) ve bağımlılık denetimi çalıştır.
4. `docs/CONTEXT.md` dosyasını güncelle (≤ 15 satır).
5. Conventional Commits ile commit at; PR şablonunu doldurmak için özet hazırla. `main`'e doğrudan push yapma.
