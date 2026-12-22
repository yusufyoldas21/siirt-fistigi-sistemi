/**
 * BMH-405 Bağımsız Kara Kutu Doğrulama Paketi ve Genişletilmiş Mutasyon (Hatalı Sürüm) Yakalayıcı
 * Koda bakmadan sadece davranışsal sözleşmeyi doğrular (Slayt 23 & Slayt 28: %30 + %20).
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Domain = require('../src/domain/rules.js');

function runContractTests(impl) {
  // 1. Üretici doğrulama
  assert.equal(impl.validateProducer({ name: 'Mehmet Yılmaz', taxId: '12345678901', iban: 'TR120006100519786457841326' }).valid, true);
  assert.equal(impl.validateProducer({ name: 'A', taxId: '123', iban: 'XX00' }).valid, false);

  // 2. Kantar net ağırlık ve hatalı giriş reddi
  assert.equal(impl.calculateNetWeight(1250, 250), 1000);
  assert.throws(() => impl.calculateNetWeight(200, 250));
  assert.throws(() => impl.calculateNetWeight(250, 250));

  // 3. Kalite sınıflandırma ve sınır değerler (>= kontrolü)
  assert.equal(impl.classifyQuality(50, 8, 85).code, 'KALITE_1');
  assert.equal(impl.classifyQuality(49.9, 8, 85).code, 'KALITE_2');
  assert.equal(impl.classifyQuality(40, 10, 0).code, 'KALITE_2');
  assert.equal(impl.classifyQuality(20, 15, 30).code, 'COP_FIRE');

  // 4. Tartım anı fiyat kilitleme (ADR-001)
  const resLocked = impl.calculateSettlement({
    netKg: 100, lockedUnitPrice: 400, currentDailyPrice: 450, qualityMultiplier: 1.0, producerAdvanceBalance: 0
  });
  assert.equal(resLocked.appliedUnitPrice, 400);
  assert.equal(resLocked.grossAmount, 40000);

  // 5. Negatif ödeme koruması (ADR-003)
  const resOverAdvance = impl.calculateSettlement({
    netKg: 10, lockedUnitPrice: 400, currentDailyPrice: 400, qualityMultiplier: 1.0, producerAdvanceBalance: 10000
  });
  assert.equal(resOverAdvance.netPayable, 0);
  assert.ok(resOverAdvance.remainingAdvanceBalance > 0);

  // 6. Dinamik ek kesinti kalemi (Hafta 11 Değişiklik Talebi)
  const cfgExtra = {
    ...impl.DEFAULT_CONFIG,
    extraDeductions: [{ id: 'EX-1', name: 'Ziraat Odası', type: 'RATE', value: 1 }]
  };
  const resExtra = impl.calculateSettlement({
    netKg: 100, lockedUnitPrice: 400, currentDailyPrice: 400, qualityMultiplier: 1.0, producerAdvanceBalance: 0, config: cfgExtra
  });
  assert.equal(resExtra.extraTotal, 400);

  // 7. Kısmi ödeme & durum makinesi
  const p1 = impl.calculatePartialPayment(1000, 400);
  assert.equal(p1.nextState, 'KISMI_ODENDI');
  assert.equal(p1.afterRemaining, 600);
  assert.throws(() => impl.calculatePartialPayment(1000, 1200));
  assert.equal(impl.canTransition('TARTILDI', 'REDDEDILDI'), true);
  assert.equal(impl.canTransition('ODENDI', 'IPTAL'), false);
  assert.equal(impl.canTransition('REDDEDILDI', 'ODEME_BEKLIYOR'), false);

  // 8. Depo stoku giriş/çıkış ve negatif stok koruması
  const s1 = impl.updateWarehouseStock({ KALITE_1: 50 }, 'KALITE_1', 25);
  assert.equal(s1.KALITE_1, 75);
  assert.throws(() => impl.updateWarehouseStock({ KALITE_1: 50 }, 'KALITE_1', -60));

  // 9. Kuruş yuvarlama hassasiyeti
  assert.equal(impl.round2(10.005), 10.01);

  // 10. Sabit arayüz sözleşmesi adaptörü
  assert.equal(impl.processContractCommand({ action: 'WEIGH', grossKg: 500, tareKg: 100 }).netKg, 400);
}

runContractTests(Domain);
console.log('PASS: Tüm kara kutu kabul testleri (10/10 grup) başarıyla geçti.');

const mutants = [
  { name: 'Mutant-1: Dara düşmeyi unutan kantar (Brüt + Dara)', impl: { ...Domain, calculateNetWeight: (g, t) => g + t } },
  { name: 'Mutant-2: Tartım sonrası fiyatı geriye dönük değiştiren sistem', impl: { ...Domain, calculateSettlement: (args) => Domain.calculateSettlement({ ...args, lockedUnitPrice: args.currentDailyPrice }) } },
  { name: 'Mutant-3: Yüksek avansta eksi ödeme çıkaran sistem', impl: { ...Domain, calculateSettlement: (args) => ({ ...Domain.calculateSettlement(args), netPayable: -500 }) } },
  { name: 'Mutant-4: Ödenmiş teslimatın iptaline izin veren durum makinesi', impl: { ...Domain, canTransition: () => true } },
  { name: 'Mutant-5: Kalite sınır değerinde >= yerine > kullanan sistem', impl: { ...Domain, classifyQuality: (y, m, s) => y > 50 ? { code: 'KALITE_1', multiplier: 1 } : { code: 'KALITE_2', multiplier: 0.85 } } },
  { name: 'Mutant-6: Eşit Brüt/Dara (0 net) tartıma izin veren sistem', impl: { ...Domain, calculateNetWeight: (g, t) => g - t } },
  { name: 'Mutant-7: Negatif depo stokuna izin veren sistem', impl: { ...Domain, updateWarehouseStock: (st, c, d) => ({ ...st, [c]: (st[c] || 0) + d }) } },
  { name: 'Mutant-8: Dinamik ek kesintiyi hesaplamaya katmayan sistem', impl: { ...Domain, calculateSettlement: (args) => ({ ...Domain.calculateSettlement({ ...args, config: Domain.DEFAULT_CONFIG }), extraTotal: 0 }) } },
  { name: 'Mutant-9: Kalan borçtan fazla kısmi ödemeye izin veren sistem', impl: { ...Domain, calculatePartialPayment: (rem, req) => ({ paidNow: req, afterRemaining: rem - req, nextState: 'KISMI_ODENDI' }) } },
  { name: 'Mutant-10: Hatalı IBAN kabul eden üretici doğrulayıcı', impl: { ...Domain, validateProducer: () => ({ valid: true, errors: [] }) } }
];

let caught = 0;
for (const m of mutants) {
  try {
    runContractTests(m.impl);
    console.error(`FAIL: ${m.name} yakalanamadı!`);
    process.exit(1);
  } catch (_err) {
    caught++;
  }
}
console.log(`MUTATION SCORE: ${caught}/${mutants.length} (%100) hatalı sürüm yakalandı.`);
