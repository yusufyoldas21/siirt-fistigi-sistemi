# Mimari Karar Kayıtları (ADR)

## ADR-001: Tartım Anında Fiyat Kilitleme (Price Locking at Weighing)
- **Durum:** Kabul Edildi
- **Bağlam:** Günlük fiyatlar piyasa koşullarına göre gün içinde güncellenebilir.
- **Karar:** Her teslimat kaydı oluşturulduğu anda o an geçerli olan günlük baz fiyat ve kalite çarpanı teslimat kaydına kopyalanarak kilitlenir (`lockedUnitPrice`).
- **Gerekçe:** Tartımdan sonra fiyat değişse bile üreticiye verilen kantar fişindeki mutabakat bozulmaz; geçmiş ödemeler geriye dönük değişmez. (Hafta 11'de fiyat politikası değişirse `rules.js` içindeki `priceLockPolicy` parametresiyle değiştirilebilir.)

## ADR-002: Aynı Gün Çoklu Teslimat ve Parti (Lot) Bağımsızlığı
- **Durum:** Kabul Edildi
- **Bağlam:** Bir üretici aynı gün sabah ve öğleden sonra iki ayrı traktörle ürün getirebilir.
- **Karar:** Teslimatlar üretici+tarih birleşik anahtarıyla değil, benzersiz `deliveryId` (Parti/Lot ID) ile tutulur.
- **Gerekçe:** Her teslimatın nem/randıman kalitesi ve kantar saati farklı olabilir. Avans mahsubu ise üreticinin güncel açık avans bakiyesinden sırayla düşülür.

## ADR-003: Kesinti ve Avans Mahsubunda Negatif Ödeme Koruması
- **Durum:** Kabul Edildi
- **Bağlam:** Üreticinin önceki dönemden kalan yüksek avans borcu teslimat brüt tutarını aşabilir.
- **Karar:** `Net Ödenecek` tutar asla negatif olamaz (`>= 0`). Yasal kesintiler (stopaj, komisyon, nakliye) düşüldükten sonra kalan net alacak kadar avans mahsup edilir; kalan avans borcu üreticinin cari hesabında açık bakiye olarak kalır.
- **Gerekçe:** Sistemin üreticiye "eksi ödeme" fişi kesmesini önler ve muhasebe tutarlılığını korur.

## ADR-004: Değişime Dayanıklı İzole Kural Motoru (Policy Isolation)
- **Durum:** Kabul Edildi
- **Bağlam:** Brooks'un "Değişkenlik" zorluğu ve Hafta 11'de gelecek habersiz değişiklik talebi.
- **Karar:** Kalite eşikleri, kesinti oranları, fiyat kilitleme ve stok kuralları `src/domain/rules.js` içinde saf (pure) fonksiyonlar ve dışarıdan enjekte edilebilir `DEFAULT_CONFIG` nesnesi olarak izole edilmiştir.
- **Gerekçe:** Yeni bir kesinti türü, yeni kalite sınıfı veya stopaj oranı değişikliği geldiğinde UI veya diğer modüller kırılmadan tek noktadan güncellenebilir.

## ADR-005: Silme Yerine Durum Makinesi ile İptal (Immutable Audit Trail)
- **Durum:** Kabul Edildi
- **Bağlam:** Finansal ve stok kayıtlarında geriye dönük izlenebilirlik gereksinimi.
- **Karar:** Onaylanmış veya ödenmiş kayıtlar fiziksel olarak silinmez; `IPTAL` durumuna çekilir ve depo stoku ters işlemle güncellenir.
