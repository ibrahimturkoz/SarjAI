# Faz 0 — Temel
Branch: `phase/0-foundation` · Süre: 4 saat (Hafta 1) · Öncelik: Güvenlik, Modern şablon

## Bağlam (AI'a verilecek asgari bilgi)
Şema modelleri ve iskelet; henüz iş mantığı yok.

## Yapılacaklar
- Pydantic şemaları ve docs/schema.md
- Monorepo iskeleti, Makefile
- ruff/mypy/ESLint/Prettier, pre-commit (gitleaks)
- CI (templates/workflows/ci.yml)

## Bitti Sayılır
make dev çalışır; CI yeşil; sır taraması temiz.

## Dokunulacak Klasörler
backend/app/schemas, frontend/, .github/, docs/

## Cursor İpucu
Bu dosyayı `@` ile ekleyip tek görev ver; Agent modunda küçük adımlarla ilerle, her adımda diff'i oku ve `make lint test` çalıştır.
