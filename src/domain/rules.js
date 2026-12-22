/**
 * BMH-405 Dönem Projesi: Siirt Fıstığı Alım ve Üretici Ödeme Sistemi
 * Değişime Dayanıklı İş Kuralları Motoru (Domain Layer)
 * UI'dan tamamen bağımsızdır (ADR-004). Hem tarayıcıda hem Node.js'de çalışır.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FistikDomain = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DEFAULT_CONFIG = {
    priceLockPolicy: 'AT_WEIGHING', // 'AT_WEIGHING' (ADR-001) veya 'AT_PAYMENT'
    deductionRates: {
      stopajRate: 0.02,       // %2 yasal stopaj
      commissionRate: 0.015,  // %1.5 kooperatif komisyonu
      transportPerKg: 1.50    // kg başına 1.50 TL çuval/nakliye kesintisi
    },
    extraDeductions: [],      // Dinamik kesintiler: { id, name, type: 'RATE'|'FIXED_PER_KG', value }
    qualityClasses: [
      { code: 'KALITE_1', label: '1. Kalite (Ana Çıtlak)', minYield: 50, maxMoisture: 8, minSplit: 85, multiplier: 1.00 },
      { code: 'KALITE_2', label: '2. Kalite (Orta)',       minYield: 40, maxMoisture: 10, minSplit: 0, multiplier: 0.85 },
      { code: 'KAVLATMA', label: 'Kavlatma (İşlemelik)',   minYield: 30, maxMoisture: 12, minSplit: 0, multiplier: 0.65 },
      { code: 'COP_FIRE', label: 'Çöp / Fire',             minYield: 0,  maxMoisture: 100, minSplit: 0, multiplier: 0.25 }
    ]
  };

  function round2(num) {
    return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
  }

  function validateProducer(producer) {
    const errors = [];
    if (!producer || !producer.name || producer.name.trim().length < 2) {
      errors.push('Üretici adı en az 2 karakter olmalıdır.');
    }
    const taxId = String(producer?.taxId || '').trim();
    if (!/^\d{10,11}$/.test(taxId)) {
      errors.push('TCKN (11 hane) veya Vergi No (10 hane) geçerli olmalıdır.');
    }
    const iban = String(producer?.iban || '').replace(/\s+/g, '').toUpperCase();
    if (!/^TR\d{24}$/.test(iban)) {
      errors.push('IBAN TR ile başlamalı ve 26 karakter olmalıdır.');
    }
    return { valid: errors.length === 0, errors };
  }

  function calculateNetWeight(grossKg, tareKg) {
    const gross = Number(grossKg);
    const tare = Number(tareKg);
    if (!Number.isFinite(gross) || !Number.isFinite(tare) || gross <= 0 || tare < 0) {
      throw new Error('Geçersiz tartım değeri: Brüt > 0 ve Dara >= 0 olmalıdır.');
    }
    if (gross <= tare) {
      throw new Error('Brüt ağırlık dara ağırlığından büyük olmalıdır.');
    }
    return round2(gross - tare);
  }

  function classifyQuality(yieldPct, moisturePct, splitPct, config = DEFAULT_CONFIG) {
    const y = Number(yieldPct);
    const m = Number(moisturePct);
    const s = Number(splitPct);
    if ([y, m, s].some(v => !Number.isFinite(v) || v < 0 || v > 100)) {
      throw new Error('Kalite yüzdeleri 0 ile 100 arasında olmalıdır.');
    }
    for (const q of config.qualityClasses) {
      if (y >= q.minYield && m <= q.maxMoisture && s >= q.minSplit) {
        return { ...q };
      }
    }
    const fallback = config.qualityClasses[config.qualityClasses.length - 1];
    return { ...fallback };
  }

  function getQualityWarnings(yieldPct, moisturePct, splitPct) {
    const warnings = [];
    if (Number(moisturePct) > 12) warnings.push('Yüksek nem (%12 üzeri): Küf/bozulma riski, reddedilebilir veya kurutma gerekir.');
    if (Number(yieldPct) < 30) warnings.push('Düşük randıman (%30 altı): Çöp/Fire sınıfına yönlendirildi.');
    if (Number(splitPct) < 50) warnings.push('Düşük çıtlak oranı (%50 altı): Kavlatma işlemine uygundur.');
    return warnings;
  }

  function resolveUnitPrice(lockedPrice, currentDailyPrice, config = DEFAULT_CONFIG) {
    if (config.priceLockPolicy === 'AT_PAYMENT') {
      return Number(currentDailyPrice);
    }
    return Number(lockedPrice);
  }

  function calculateSettlement({
    netKg,
    lockedUnitPrice,
    currentDailyPrice,
    qualityMultiplier,
    producerAdvanceBalance = 0,
    alreadyPaid = 0,
    config = DEFAULT_CONFIG
  }) {
    const unitPrice = resolveUnitPrice(lockedUnitPrice, currentDailyPrice, config);
    if (netKg <= 0 || unitPrice <= 0 || qualityMultiplier <= 0) {
      throw new Error('Net ağırlık, birim fiyat ve kalite çarpanı pozitif olmalıdır.');
    }
    const grossAmount = round2(netKg * unitPrice * qualityMultiplier);
    const stopaj = round2(grossAmount * config.deductionRates.stopajRate);
    const commission = round2(grossAmount * config.deductionRates.commissionRate);
    const transport = round2(netKg * config.deductionRates.transportPerKg);

    const extraDeductionDetails = (config.extraDeductions || []).map(ed => {
      const amt = ed.type === 'FIXED_PER_KG'
        ? round2(netKg * Number(ed.value || 0))
        : round2(grossAmount * (Number(ed.value || 0) / 100));
      return { id: ed.id, name: ed.name, amount: amt };
    });
    const extraTotal = round2(extraDeductionDetails.reduce((a, b) => a + b.amount, 0));
    const mandatoryDeductions = round2(stopaj + commission + transport + extraTotal);

    const availableAfterMandatory = Math.max(0, round2(grossAmount - mandatoryDeductions));
    const advanceDeducted = round2(Math.min(Math.max(0, Number(producerAdvanceBalance)), availableAfterMandatory));
    const remainingAdvanceBalance = round2(Math.max(0, Number(producerAdvanceBalance) - advanceDeducted));
    const totalPayable = round2(Math.max(0, availableAfterMandatory - advanceDeducted));
    const paid = round2(Math.max(0, Number(alreadyPaid)));
    const netPayable = round2(Math.max(0, totalPayable - paid));

    return {
      appliedUnitPrice: unitPrice,
      grossAmount,
      stopaj,
      commission,
      transport,
      extraDeductionDetails,
      extraTotal,
      mandatoryDeductions,
      advanceDeducted,
      remainingAdvanceBalance,
      totalPayable,
      alreadyPaid: paid,
      netPayable
    };
  }

  function calculatePartialPayment(remainingPayable, requestedAmount) {
    const req = round2(Number(requestedAmount));
    const rem = round2(Number(remainingPayable));
    if (!Number.isFinite(req) || req <= 0) {
      throw new Error('Ödeme tutarı pozitif olmalıdır.');
    }
    if (req > rem) {
      throw new Error(`Ödeme tutarı kalan borcu (${rem} TL) aşamaz.`);
    }
    const afterRemaining = round2(rem - req);
    return {
      paidNow: req,
      afterRemaining,
      nextState: afterRemaining === 0 ? 'ODENDI' : 'KISMI_ODENDI'
    };
  }

  const ALLOWED_TRANSITIONS = {
    TARTILDI: ['KALITE_ONAYLANDI', 'ODEME_BEKLIYOR', 'REDDEDILDI', 'IPTAL'],
    KALITE_ONAYLANDI: ['ODEME_BEKLIYOR', 'REDDEDILDI', 'IPTAL'],
    ODEME_BEKLIYOR: ['ONAYLANDI', 'IPTAL'],
    ONAYLANDI: ['KISMI_ODENDI', 'ODENDI', 'IPTAL'],
    KISMI_ODENDI: ['KISMI_ODENDI', 'ODENDI'],
    ODENDI: [],
    REDDEDILDI: [],
    IPTAL: []
  };

  function canTransition(currentState, nextState) {
    return (ALLOWED_TRANSITIONS[currentState] || []).includes(nextState);
  }

  function updateWarehouseStock(currentStockByClass, qualityCode, deltaKg) {
    const current = Number(currentStockByClass[qualityCode] || 0);
    const next = round2(current + Number(deltaKg));
    if (next < 0) {
      throw new Error(`Depo stoku negatife düşemez (${qualityCode}: ${current} + ${deltaKg}).`);
    }
    return {
      ...currentStockByClass,
      [qualityCode]: next
    };
  }

  // Sabit Arayüz Sözleşmesi Adaptörü (Gizli test koşucuları için tek JSON giriş noktası)
  function processContractCommand(cmd) {
    if (!cmd || !cmd.action) throw new Error('Geçersiz komut: action alanı zorunludur.');
    switch (cmd.action) {
      case 'WEIGH':
        return { netKg: calculateNetWeight(cmd.grossKg, cmd.tareKg) };
      case 'CLASSIFY':
        return classifyQuality(cmd.yieldPct, cmd.moisturePct, cmd.splitPct, cmd.config || DEFAULT_CONFIG);
      case 'SETTLE':
        return calculateSettlement(cmd.payload);
      case 'STOCK_DELTA':
        return updateWarehouseStock(cmd.stock || {}, cmd.qualityCode, cmd.deltaKg);
      default:
        throw new Error(`Bilinmeyen komut: ${cmd.action}`);
    }
  }

  return {
    DEFAULT_CONFIG,
    round2,
    validateProducer,
    calculateNetWeight,
    classifyQuality,
    getQualityWarnings,
    resolveUnitPrice,
    calculateSettlement,
    calculatePartialPayment,
    ALLOWED_TRANSITIONS,
    canTransition,
    updateWarehouseStock,
    processContractCommand
  };
}));
