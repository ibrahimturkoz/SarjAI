# Antigravity ile Çalışma Rehberi (Token Dostu ve Güvenli)

## Kurulum (Faz 0, ~15 dk)
1. Projeyi Antigravity'de aç. Kurallar otomatik yüklenir: kökteki `AGENTS.md` (her zaman aktif) ve `.agents/rules/*.md`.
2. Workflow'lar `.agent/workflows/` altında (`start-phase`, `finish-phase`); ajan panelinde `/` ile çağrılır. Görünmüyorsa Customizations menüsünden Workflows sekmesini kontrol et.
3. **Güvenlik ayarları (önemli):** terminal komut politikasını "onay iste" (request review) olarak bırak, otomatik çalıştırma modunu açma; tarayıcı ajanı için izin listesini dar tut; ajanın `.gitignore`'daki dosyalara erişimini kapalı tut.

## Her Oturumda
1. Branch'e geç: `git checkout phase/N-ad` (veya `/start-phase`).
2. Her görev için **yeni konuşma** aç (uzun konuşma = token israfı).
3. Bağlam olarak yalnızca `docs/CONTEXT.md`, `docs/phases/phase-N.md` ve dokunulacak 1–3 dosyayı belirt.
4. **Tek görev** ver. Örnek: "Faz 1: araç batarya tüketimi fonksiyonunu yaz, seed'li, testiyle."
5. Büyük işlerde **Planning** modu kullan, implementation plan'ı oku ve onayla; küçük düzeltmelerde **Fast** modu yeterli.
6. Ajan bitirince walkthrough/diff'i oku, `make lint test` çalıştır, küçük commit at.
7. Bitince `docs/CONTEXT.md` güncelle (veya `/finish-phase`).

## Ajan Çıktısına Güvenmeden Önce
- Sır veya anahtar yazılmış mı? CORS `*` var mı?
- Girdi doğrulaması ve hata durumları eklenmiş mi?
- Bağımlılık gerçekten var mı (uydurma paket adı)? Lockfile güncel mi?
- Dosya 300 satırı aştı mı? Gereksiz kod veya fazla dosya eklenmiş mi?
- Ajan faz dışına taşmış mı? (Aynı anda birden fazla ajan çalıştırıyorsan her biri ayrı branch/dosya kümesinde olsun.)

## UI Doğrulama
Frontend fazlarında (2, 5, 6) tarayıcı ajanından dashboard'u açıp 3 demo senaryosunu denemesini ve ekran görüntüsü almasını isteyebilirsin; sonuç Faz 6'daki prova ve ekran kaydı için yedek olur.

## Neden Daha Hızlı, Neden Yine de 3 Hafta?
Ajan tabanlı IDE iskelet, bileşen, test ve boilerplate'i hızlandırır. Hata ayıklama, entegrasyon, güvenlik incelemesi ve demo provası ise sizin zamanınızı alır; bu yüzden ~62 saat + 1 hafta tampon planlandı.
