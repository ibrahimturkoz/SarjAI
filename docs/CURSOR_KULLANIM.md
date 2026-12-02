# Cursor ile Çalışma Rehberi (Token Dostu)

## Kurulum (Faz 0, ~15 dk)
1. Projeyi Cursor'da aç. Kurallar `.cursor/rules/*.mdc` içinde otomatik yüklenir (`.cursorrules` yedek olarak durur).
2. Ayarlardan `.env` dosyasını indekslemeden hariç tut (`.cursorignore`).

## Her Oturumda
1. Branch'e geç: `git checkout phase/N-ad`.
2. Yeni sohbet aç (eski sohbet bağlamı şişirir = token israfı).
3. Bağlam olarak yalnızca şunları ekle: `@docs/CONTEXT.md` `@docs/phases/phase-N.md` ve dokunulacak 1–3 dosya.
4. **Tek görev** ver. Örnek: "Faz 1: araç batarya tüketimi fonksiyonunu yaz, seed'li, testiyle."
5. Önce **Plan/Ask** modunda yaklaşımı gör, sonra **Agent** modunda uygulat.
6. Diff'i oku, `make lint test` çalıştır, küçük commit at (Conventional Commits).
7. Bitince `docs/CONTEXT.md` güncelle.

## Cursor'a Güvenmeden Önce Kontrol Et
- Sır veya anahtar yazılmış mı? CORS `*` var mı?
- Girdi doğrulaması ve hata durumları eklenmiş mi?
- Bağımlılık gerçekten var mı (uydurma paket adı)? Lockfile güncel mi?
- Dosya 300 satırı aştı mı? Gereksiz kod eklenmiş mi?

## Neden Daha Hızlı, Neden Yine de 3 Hafta?
Cursor iskelet, bileşen, test ve boilerplate'i hızlandırır. Hata ayıklama, entegrasyon, güvenlik incelemesi ve demo provası ise sizin zamanınızı alır; bu yüzden 62 saat + tampon planlandı.
