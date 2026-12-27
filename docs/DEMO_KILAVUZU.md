# ŞarjAI — 3 Tek-Tık Rehberli Demo Kılavuzu (`v1.0.0`)

ŞarjAI sunumu **%100 çevrimdışı (internetsiz ve harici API anahtarı gerektirmeden)** çalışacak biçimde tasarlanmıştır. Tüm fiziksel hesaplamalar (Menzil v1/v2, CC-CV `%80` tapering şarj eğrisi, doluluk regresyonu), çok kriterli DP rotalama, kural tabanlı XAI karar ajanı ve SQLite karar denetim günlüğü tohumlu (`seed=42`) deterministik simülatör üzerinde çalışır.

## 1. Hızlı Başlatma

```bash
# Geliştirme sunucularını tek komutla başlatın (Backend :8000 + Frontend :5173)
make dev          # Windows PowerShell: .\make.cmd dev

# Yalnızca uçtan uca 3 demo senaryosunu terminalde doğrulamak için:
python backend/scripts/run_guided_demo.py
```

Tarayıcıda `http://localhost:5173` adresini açtığınızda üst bölümde **"Rehberli Jüri & Sunum Demosu (3 Tek-Tık Senaryo)"** paneli yer alır.

---

## 2. Üç Rehberli Demo Senaryosu

### Senaryo 1 — Normal Koridor Seyri (`normal_cruise`)
- **Başlangıç:** `Seed 42` ile İstanbul–Ankara koridorunda 50 istasyon ve 5 elektrikli araç başlatılır (`Araç #1`).
- **Beklenen Çıktı:** `En Hızlı (fastest)` stratejisiyle ≥ 3 alternatif istasyon puanlanır, XAI panelinde karar özeti + aday tablosu + düşünme adımları açılır, SVG grafiklerde CC-CV `%80` tapering bükülme noktası ve koridor SoC/rakım izi gösterilir.

### Senaryo 2 — Bolu Dağı Kritik Batarya (`bolu_critical_battery`)
- **Anomali:** `Araç #2` için başlangıç rotası çıkarıldıktan sonra Bolu tırmanışı ve kar yağışı (`snow`) etkisiyle batarya `%14 SoC` kritik düzeyine düşürülür.
- **Beklenen Çıktı:** Ajan `En Güvenli (safe)` stratejiye geçerek hiçbir koridor segmentinde `%5 SoC` emniyet tabanının altına düşmeyen yeni şarj durağını **≤ 5 sn** içinde hesaplar; eski vs yeni plan süre/maliyet/güvenlik fark kartı ve denetim kaydı oluşur.

### Senaryo 3 — Hedef İstasyon Arızası & Anlık Replan (`target_station_fault_replan`)
- **Anomali:** `Araç #1` için önerilen birincil şarj istasyonunun tüm soketleri anlık olarak `faulted` (arızalı) duruma geçirilir.
- **Beklenen Çıktı:** Arızalı istasyon otomatik dışlanır, en yüksek bileşik puanlı alternatif istasyon **≤ 5 sn** içinde atanır, haritada eski rota (kesikli) ve yeni rota (düz) birlikte çizilir, olay SHA-256 bütünlük özetiyle SQLite denetim günlüğüne yazılır.

---

## 3. Denetim İzi ve Sefer Raporu İndirme

Her tek-tık senaryo sonrasında **"Karar Denetim Günlüğü ve Sefer Raporu"** panelinden:
1. **Adım İnceleme (Replay):** `Önceki / Sonraki` düğmeleriyle anomali ve replan kararlarını sırayla inceleyebilirsiniz.
2. **Dışa Aktarma:** `Sefer Raporunu İndir (.md)` veya `(.json)` düğmesiyle doğrulamalı sefer analiz raporunu indirebilirsiniz.
