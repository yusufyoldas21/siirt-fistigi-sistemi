# Sözlü Savunma Rehberi (Naur: Teoriye Sahip Olma)

Slayt 27 ve 28'e göre sözlü savunma notun **%20**'sini oluşturur ve *"o kısmı arkadaşım yaptı"* cevabı geçersizdir. İki/üç grup üyesinin de aşağıdaki sorulara net cevap verebilmesi gerekir:

1. **Belirtici vs. Doğrulayıcı Rolleri:**
   - Hafta 3–9 arasında Belirtici `SPECIFICATION.md` ve `ADR.md`'yi yazar; Doğrulayıcı koda bakmadan `blackbox_tests.mjs`'i yazar. Hafta 10'da roller değişir.
2. **"Tartımdan sonra fiyat değişirse ne olur?" sorusuna cevap:**
   - Sistemimizde ADR-001 gereği fiyat tartım/kalite onayı anında teslimata kilitlenir. Ancak kural motorundaki `pricePolicy` parametresi `AT_PAYMENT` yapılırsa ödeme anındaki güncel fiyattan da hesaplama yapılabilir.
3. **"Hafta 11'de yeni bir kesinti (örn. %1 Ziraat Odası payı) istenirse nerede değişiklik yaparsınız?"**
   - Sadece `src/domain/rules.js` içindeki `DEFAULT_CONFIG.deductionRates` yapılandırmasına ve `calculateSettlement` fonksiyonuna tek satır eklenir; UI ve test sözleşmesi bozulmaz.
4. **"Hatalı sürümleri (mutantları) testleriniz nasıl yakalıyor?"**
   - `tests/blackbox_tests.mjs` içindeki testler koda değil davranışa bakar (ör. `Net = Brüt - Dara` yerine `Brüt + Dara` yapan veya kesinti sonrası negatif ödeme üreten hatalı bir sürümü anında reddeder).
