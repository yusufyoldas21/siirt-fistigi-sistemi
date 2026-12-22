# Durum Makineleri (State Machines)

## 1. Teslimat ve Ödeme Yaşam Döngüsü
```mermaid
stateDiagram-v2
    [*] --> TARTILDI: Kantar tartımı (Brüt > Dara)
    TARTILDI --> KALITE_ONAYLANDI: Kalite sınıfı & fiyat kilitleme
    KALITE_ONAYLANDI --> ODEME_BEKLIYOR: Kesinti & avans hesabı
    ODEME_BEKLIYOR --> ONAYLANDI: Yönetici onayı
    ONAYLANDI --> ODENDI: Ödeme tamamlandı
    TARTILDI --> IPTAL: Hatalı tartım iptali
    KALITE_ONAYLANDI --> IPTAL: İptal (Depo stoku geri alınır)
    ODEME_BEKLIYOR --> IPTAL: İptal (Avans iade edilir)
```

## 2. Geçiş Kuralları (Invariants)
- `ODENDI` durumundaki bir teslimat `IPTAL` edilemez ve tutarı değiştirilemez.
- `KALITE_ONAYLANDI` aşamasına geçildiğinde depo stokuna ilgili kalite sınıfından `+NetKg` eklenir.
- `IPTAL` aşamasına geçildiğinde eğer daha önce stoka eklenmişse `-NetKg` düşülür.
