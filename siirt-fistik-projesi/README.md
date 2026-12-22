# BMH-405 Yazılım Mühendisliği Dönem Projesi
## Siirt Fıstığı Alım ve Üretici Ödeme Sistemi

Bu proje, Siirt Üniversitesi Bilgisayar Mühendisliği **BMH-405 Yazılım Mühendisliği (Hafta 3)** dersinde tanımlanan **Spesifikasyon Güdümlü Döngü**, **Brooks'un Özsel Zorlukları** ve **Proje Değerlendirme Kriterleri** esas alınarak geliştirilmiştir.

### Klasör Yapısı (VS Code)
- `index.html` — Web uygulaması giriş noktası
- `src/styles.css` — Arayüz stilleri
- `src/domain/rules.js` — UI'dan tamamen ayrılmış, değişime dayanıklı iş kuralları motoru (UMD: hem tarayıcıda hem Node.js'de çalışır)
- `src/app.js` — 8 modülün arayüz ve durum yönetimi
- `docs/SPECIFICATION.md` — Kapsam diyagramı, 8 modül gereksinimleri, 15 belirsizlik + LLM varsayımları + müşteri soruları
- `docs/ADR.md` — Mimari Karar Kayıtları (ADR-001 .. ADR-005)
- `docs/STATE_MACHINES.md` — Teslimat ve Ödeme durum makineleri
- `docs/SAVUNMA_REHBERI.md` — Naur'un "teoriye sahip olma" ilkesine göre sözlü savunma rehberi
- `tests/blackbox_tests.mjs` — Koddan bağımsız kara kutu kabul testleri ve hatalı sürüm (mutant) yakalama testleri

### VS Code'da Çalıştırma
1. Klasörü VS Code ile açın (`File -> Open Folder`).
2. **Web Uygulamasını Çalıştırma:** `index.html` üzerinde sağ tıklayıp **Open with Live Server** seçin (veya doğrudan tarayıcıda açın).
3. **Kara Kutu ve Mutasyon Testlerini Çalıştırma:** VS Code terminalinde:
   ```bash
   node tests/blackbox_tests.mjs
   ```

### Değerlendirme Kriterleri Eşlemesi
- **%30 Gizli Kabul Testleri:** `docs/SPECIFICATION.md` içindeki belirsizlik analizi ve `tests/blackbox_tests.mjs` kabul senaryoları.
- **%15 Değişiklik Talebi:** `src/domain/rules.js` içindeki kural politikaları (Policy/Config) UI'a dokunmadan değiştirilebilir.
- **%20 Hatalı Sürümleri Yakalama:** `tests/blackbox_tests.mjs` içinde 4 adet bilerek bozulmuş sürümü (mutant) yakalayan testler.
- **%15 Spesifikasyon & Karar Kayıtları:** `docs/SPECIFICATION.md`, `docs/ADR.md`, `docs/STATE_MACHINES.md`.
- **%20 Sözlü Savunma:** `docs/SAVUNMA_REHBERI.md`.
