# Sistem Spesifikasyonu ve Belirsizlik Analizi

## 1. Kapsam Diyagramı (Context Diagram)
```mermaid
flowchart LR
    U[Üretici] -->|Kimlik, IBAN, Fıstık Teslimatı| S((Siirt Fıstığı Alım & Ödeme Sistemi))
    S -->|Tartım Fişi, Hesap Ekstresi, Ödeme| U
    K[Kantar & Kalite Uzmanı] -->|Brüt/Dara Ağırlık, Randıman %, Nem %| S
    Y[Kooperatif Yöneticisi] -->|Günlük Fiyat, Avans Onayı, Rapor Talebi| S
    S -->|Günlük Alım & Stok Raporu, CSV/JSON| Y
    D[Depo Sorumlusu] -->|Lot Girişi, Sevkiyat / Fire Çıkışı| S
```

## 2. Sistemin 8 Ana Modülü ve Kabul Kriterleri
1. **Üretici Kaydı:** TCKN (11 hane) veya Vergi No (10 hane) doğrulaması, benzersiz üretici kodu, köy/bölge, IBAN (`TR` ile başlayan 26 karakter), aktif/pasif durumu. Pasif üreticiden yeni tartım alınamaz.
2. **Kantar Tartımı:** Brüt (kg) > Dara (kg) > 0 kuralı; `Net = Brüt - Dara`. Aynı üretici aynı gün birden fazla teslimat yapabilir (her teslimat bağımsız parti/lot numarası alır).
3. **Kalite Sınıflandırması:** Randıman (%), nem (%) ve çatlak/çıtlak oranına göre otomatik sınıf ataması:
   - **1. Kalite (Ana Çıtlak):** Randıman >= 50%, Nem <= 8%, Çatlak >= 85% (Çarpan: `1.00`)
   - **2. Kalite (Orta):** Randıman >= 40%, Nem <= 10% (Çarpan: `0.85`)
   - **Kavlatma (İşlemelik):** Randıman >= 30%, Nem <= 12% (Çarpan: `0.65`)
   - **Çöp / Fire:** Diğer tüm durumlar (Çarpan: `0.25`)
4. **Günlük Fiyat:** Tarih ve saat damgalı baz fiyat (TL/kg). **Tartım anında geçerli olan son fiyat** teslimata kilitlenir (bkz. ADR-001).
5. **Avans ve Kesintiler:** Üreticiye verilen nakit avanslar, çuval/nakliye kesintisi (kg başına sabit tutar veya %), kooperatif komisyonu (%) ve yasal stopaj (%). Ödeme anında toplam kesinti brüt alacağı aşarsa sistem eksi bakiye uyarısı verir ve fazla avansı sonraki teslimata devreder (bkz. ADR-003).
6. **Ödeme:** `Brüt Tutar = Net Kg * Kilitli Birim Fiyat * Kalite Çarpanı`. `Net Ödenecek = Brüt Tutar - (Stopaj + Komisyon + Nakliye + Mahsup Edilen Avans)`. Durum makinesi: `BEKLEMEDE -> ONAYLANDI -> ODENDI` veya `IPTAL`.
7. **Depo Stoku:** Onaylanan her tartım, kalite sınıfına göre depo stokuna parti (lot) olarak eklenir. Sevkiyat veya fire çıkışı stoktan düşülür; stok asla negatife düşemez.
8. **Raporlama:** Günlük toplam alım (kg & TL), kalite sınıfı dağılımı, üretici bazlı ekstre ve stok özeti; CSV/JSON dışa aktarım.

## 3. Belirsizlik Avı (En Az 15 Belirsizlik, LLM Varsayımı ve Müşteri Soruları)
Slayt 24, 31 ve 33 gereğince Problem Tanımı belgesindeki kritik belirsizlikler:

| # | Belirsizlik | LLM'in Sessizce Yapabileceği Varsayım | Müşteri Saati Sorusu (Öncelikli) | Öncelik |
|---|---|---|---|---|
| 1 | Tartımdan sonra aynı gün içinde günlük fiyat değişirse hangi fiyat geçerlidir? | Gün sonu kapanış fiyatını veya o anki aktif fiyatı sessizce uygular. | Tartım fişi kesildikten sonra fiyat güncellenirse önceki tartımlar etkilenir mi? | Yüksek |
| 2 | Aynı üretici aynı gün birden fazla teslimat yaparsa nasıl işlenir? | Günlük tek kayıt tutup üzerine yazar veya miktarları birleştirir. | Aynı gün yapılan 2. teslimat ayrı parti mi olur, avans mahsubu ikisine nasıl bölünür? | Yüksek |
| 3 | Üreticinin avans borcu teslimat tutarından fazlaysa ödeme ne olur? | Net ödemeyi negatif (-) bırakır veya işlemi tamamen engeller. | Kesinti ve avans toplamı brüt tutarı aşarsa kalan borç sonraki teslimata mı devreder? | Yüksek |
| 4 | Nem oranı belirlenen üst sınırın (örn. %12) üzerindeyse alım yapılır mı? | Yine de en düşük fiyattan alım yapar. | Yüksek nemli ürün reddedilir mi, yoksa nem fire düşümü mü uygulanır? | Yüksek |
| 5 | Kalite sınıflandırması tartımdan önce mi sonra mı yapılır? | Tartım ile kaliteyi tek formda zorunlu kılar. | Numune sonucu laboratuvardan geç gelirse tartım "Kalite Bekliyor" durumunda bekleyebilir mi? | Orta |
| 6 | Dara ağırlığı araç darası mı yoksa çuval darası mıdır? | Sabit bir çuval darası varsayar. | Kantar fişinde araç brüt/dara mı yoksa çuval adedi × sabit dara mı kullanılır? | Orta |
| 7 | Stopaj ve kooperatif komisyonu brüt tutardan mı, avans düşüldükten sonra mı hesaplanır? | Brüt tutar üzerinden hesaplar. | Yasal stopaj ve komisyon matrahı brüt alım tutarı mıdır? | Yüksek |
| 8 | Kısmi ödeme yapılabilir mi yoksa tek seferde tam ödeme mi zorunludur? | Sadece tek seferde tam ödeme destekler. | Üreticiye alacağının bir kısmını ödeyip kalanını vadeli bırakabilir miyiz? | Orta |
| 9 | Hatalı tartım veya yanlış üretici seçimi sonradan silinebilir mi? | Veritabanından kaydı tamamen siler (`DELETE`). | Kesilmiş ve depoya girmiş bir tartım silinir mi, yoksa iptal/ters kayıt mı açılır? | Yüksek |
| 10 | Fiyat değişikliği saatlik mi günlük mü tanımlanır? | Tarih başına tek fiyat (`YYYY-MM-DD`) tutar. | Gün içinde piyasa oynaklığında saatlik fiyat güncellemesi yapılabilir mi? | Orta |
| 11 | Depo stoku kalite sınıfına göre mi yoksa üretici bazında mı izlenir? | Sadece toplam kg stoku tutar. | Depoda üretici bazlı emanet fıstık mı tutulur, yoksa kalite sınıfına göre havuzlanır mı? | Orta |
| 12 | Üretici kaydında TCKN/Vergi No zorunlu mudur? | Opsiyonel serbest metin bırakır. | Kayıtsız veya TCKN'siz üreticiden müstahsil makbuzu ile alım yapılabilir mi? | Düşük |
| 13 | Çuvallı alımda çuval bedeli kesintisi kime aittir? | Kesinti uygulamaz. | Kooperatif çuvalı kullanıldığında kg veya adet başına kesinti oranı nedir? | Düşük |
| 14 | Ödeme onay yetkisi kimdedir? | Tartımı yapan kişi ödemeyi de otomatik onaylar. | Tartımı yapan personel ile ödeme onayı veren yönetici ayrı rollerde mi olmalıdır? | Orta |
| 15 | Yuvarlama kuralı (kuruş hassasiyeti) nedir? | IEEE-754 kayan nokta sonucunu doğrudan saklar. | Kuruş hesaplamalarında yarım yukarı (half-up) 2 ondalık basamak mı kullanılmalıdır? | Düşük |
