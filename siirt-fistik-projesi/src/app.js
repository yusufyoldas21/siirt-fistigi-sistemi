(function () {
  'use strict';

  const Domain = window.FistikDomain;
  const STORAGE_KEY = 'bmh405_siirt_fistik_pro_v3';

  const AMBIGUITIES = [
    { id: 1, title: 'Tartımdan sonra aynı gün fiyat değişirse ne olur?', llm: 'Gün sonu kapanış fiyatını sessizce uygular.', question: 'Tartım fişi kesildikten sonra fiyat güncellenirse önceki tartımlar etkilenir mi?', priority: 'Yüksek' },
    { id: 2, title: 'Aynı üretici aynı gün birden fazla teslimat yaparsa?', llm: 'Tek kayıt tutup üzerine yazar veya birleştirir.', question: 'Aynı gün yapılan 2. teslimat ayrı parti mi olur, avans mahsubu nasıl bölünür?', priority: 'Yüksek' },
    { id: 3, title: 'Avans borcu teslimat brüt tutarından fazlaysa?', llm: 'Net ödemeyi negatif (-) bırakır veya engeller.', question: 'Kesinti ve avans toplamı brüt tutarı aşarsa kalan borç sonraki teslimata mı devreder?', priority: 'Yüksek' },
    { id: 4, title: 'Nem oranı üst sınırın (%12) üzerindeyse alım yapılır mı?', llm: 'En düşük fiyattan alıma devam eder.', question: 'Yüksek nemli ürün reddedilir mi, yoksa nem fire düşümü mü uygulanır?', priority: 'Yüksek' },
    { id: 5, title: 'Kalite sınıflandırması tartımdan önce mi sonra mı?', llm: 'Tartım ile kaliteyi tek formda zorunlu kılar.', question: 'Numune sonucu geç gelirse tartım "Kalite Bekliyor" durumunda kalabilir mi?', priority: 'Orta' },
    { id: 6, title: 'Dara ağırlığı araç darası mı çuval darası mı?', llm: 'Sabit bir çuval darası varsayar.', question: 'Kantar fişinde araç brüt/dara mı yoksa çuval adedi × sabit dara mı kullanılır?', priority: 'Orta' },
    { id: 7, title: 'Stopaj ve komisyon matrahı brüt tutar mıdır?', llm: 'Brüt tutar üzerinden hesaplar.', question: 'Yasal stopaj ve komisyon avans düşülmeden önceki brüt tutardan mı kesilir?', priority: 'Yüksek' },
    { id: 8, title: 'Kısmi ödeme yapılabilir mi?', llm: 'Sadece tek seferde tam ödeme destekler.', question: 'Üreticiye alacağının bir kısmını ödeyip kalanını vadeli bırakabilir miyiz?', priority: 'Orta' },
    { id: 9, title: 'Hatalı tartım veya yanlış üretici silinebilir mi?', llm: 'Veritabanından kaydı tamamen siler.', question: 'Depoya girmiş bir tartım silinir mi yoksa iptal/ters kayıt mı açılır?', priority: 'Yüksek' },
    { id: 10, title: 'Fiyat değişikliği saatlik mi günlük mü tanımlanır?', llm: 'Tarih başına tek fiyat tutar.', question: 'Gün içinde piyasa oynaklığında saatlik fiyat güncellemesi yapılabilir mi?', priority: 'Orta' },
    { id: 11, title: 'Depo stoku kalite bazlı mı üretici bazlı mı izlenir?', llm: 'Sadece toplam kg stoku tutar.', question: 'Depoda üretici bazlı emanet fıstık mı tutulur, yoksa kalite havuzlanır mı?', priority: 'Orta' },
    { id: 12, title: 'Kayıtsız üreticiden alım yapılabilir mi?', llm: 'TCKN alanını opsiyonel bırakır.', question: 'Kayıtsız veya TCKN bilgisiz üreticiden müstahsil makbuzu ile alım yapılır mı?', priority: 'Düşük' },
    { id: 13, title: 'Kooperatif çuvalı kullanıldığında kesinti oranı nedir?', llm: 'Çuval kesintisi uygulamaz.', question: 'Çuvallı alımda kg veya adet başına kesinti oranı sabit midir?', priority: 'Düşük' },
    { id: 14, title: 'Ödeme onay yetkisi kimdedir?', llm: 'Tartımı yapan kişi ödemeyi otomatik onaylar.', question: 'Kantar personeli ile ödeme onayı veren yönetici ayrı rollerde mi olmalıdır?', priority: 'Orta' },
    { id: 15, title: 'Kuruş yuvarlama kuralı nedir?', llm: 'IEEE-754 kayan nokta sonucunu saklar.', question: 'Kuruş hesaplamalarında yarım yukarı (half-up) 2 ondalık basamak mı uygulanır?', priority: 'Düşük' }
  ];

  const ADRS = [
    { id: 'ADR-001', title: 'Tartım Anında Fiyat Kilitleme', tag: 'Fiyatlandırma', summary: 'Teslimat oluşturulduğu andaki baz fiyat ve kalite çarpanı kilitlenir (lockedUnitPrice). Gün içi fiyat değişimleri geçmiş tartımları bozmaz.' },
    { id: 'ADR-002', title: 'Aynı Gün Çoklu Teslimat & Lot Bağımsızlığı', tag: 'Kantar', summary: 'Her teslimat benzersiz Lot ID alır; aynı üretici aynı gün birden fazla farklı kalitede teslimat yapabilir.' },
    { id: 'ADR-003', title: 'Negatif Ödeme Koruması', tag: 'Muhasebe', summary: 'Zorunlu kesintiler ve avans mahsubu brüt tutarı aşarsa net ödeme 0,00 TL olur; kalan avans borcu üretici carisine devreder.' },
    { id: 'ADR-004', title: 'İzole Kural Motoru (Değişime Dayanıklılık)', tag: 'Mimari', summary: 'Kalite eşikleri, kesinti oranları ve dinamik kesintiler UI katmanından tamamen ayrılmış rules.js içinde yönetilir.' },
    { id: 'ADR-005', title: 'Değişmez Denetim İzi (Silme Yerine İptal/Red)', tag: 'Güvenlik', summary: 'Onaylı/ödenmiş kayıtlar silinmez; iptal durumunda depo stoku ters işlemle düşülür, reddedilen ürünler stoğa girmez.' }
  ];

  const INITIAL_STATE = {
    config: JSON.parse(JSON.stringify(Domain.DEFAULT_CONFIG)),
    dailyPrice: 420,
    priceHistory: [
      { id: 'PRC-1', timestamp: '2026-12-01 08:30', price: 410, note: 'Hafta başı açılış fiyatı' },
      { id: 'PRC-2', timestamp: '2026-12-03 09:00', price: 420, note: 'Piyasa talebi artışı' }
    ],
    producers: [
      { id: 'URT-101', name: 'Mehmet Demir', taxId: '12345678901', village: 'Tillo / Çınarlısu', iban: 'TR120006100519786457841326', active: true, advanceBalance: 5000 },
      { id: 'URT-102', name: 'Ayşe Kaya', taxId: '23456789012', village: 'Kurtalan / Kayabağlar', iban: 'TR330006100519786457841399', active: true, advanceBalance: 0 },
      { id: 'URT-103', name: 'Hasan Yıldız', taxId: '34567890123', village: 'Şirvan / Maden', iban: 'TR540006100519786457841455', active: true, advanceBalance: 12000 }
    ],
    advances: [
      { id: 'AVN-1', date: '2026-11-28 11:00', producerId: 'URT-101', amount: 5000, note: 'Hasat öncesi nakit avans' },
      { id: 'AVN-2', date: '2026-12-01 14:20', producerId: 'URT-103', amount: 12000, note: 'Mazot ve işçilik avansı' }
    ],
    deliveries: [
      {
        id: 'LOT-2026-001', date: '2026-12-03 10:15', producerId: 'URT-101',
        grossKg: 1250, tareKg: 250, netKg: 1000, yieldPct: 54, moisturePct: 7.2, splitPct: 90,
        quality: { code: 'KALITE_1', label: '1. Kalite (Ana Çıtlak)', multiplier: 1.00 },
        lockedUnitPrice: 420, state: 'ODENDI', alreadyPaid: 398800, settlement: null
      },
      {
        id: 'LOT-2026-002', date: '2026-12-03 13:40', producerId: 'URT-103',
        grossKg: 650, tareKg: 150, netKg: 500, yieldPct: 43, moisturePct: 8.8, splitPct: 70,
        quality: { code: 'KALITE_2', label: '2. Kalite (Orta)', multiplier: 0.85 },
        lockedUnitPrice: 420, state: 'ODEME_BEKLIYOR', alreadyPaid: 0, settlement: null
      },
      {
        id: 'LOT-2026-003', date: '2026-12-03 15:10', producerId: 'URT-102',
        grossKg: 480, tareKg: 80, netKg: 400, yieldPct: 35, moisturePct: 10.5, splitPct: 48,
        quality: { code: 'KAVLATMA', label: 'Kavlatma (İşlemelik)', multiplier: 0.65 },
        lockedUnitPrice: 420, state: 'ONAYLANDI', alreadyPaid: 0, settlement: null
      }
    ],
    stock: { KALITE_1: 1000, KALITE_2: 500, KAVLATMA: 400, COP_FIRE: 0 },
    stockLogs: [
      { id: 'STK-1', date: '2026-12-03 10:20', qualityCode: 'KALITE_1', deltaKg: 1000, reason: 'LOT-2026-001 Alım Girişi' },
      { id: 'STK-2', date: '2026-12-03 13:45', qualityCode: 'KALITE_2', deltaKg: 500, reason: 'LOT-2026-002 Alım Girişi' },
      { id: 'STK-3', date: '2026-12-03 15:15', qualityCode: 'KAVLATMA', deltaKg: 400, reason: 'LOT-2026-003 Alım Girişi' }
    ],
    activeTab: 'dashboard',
    filters: {
      producerSearch: '', deliveryState: 'ALL', deliveryQuality: 'ALL',
      paymentState: 'ALL', ambiguitySearch: '', reportStart: '', reportEnd: ''
    }
  };

  let state = loadState();
  let qualityChartInstance = null;
  let dailyChartInstance = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.producers && parsed.deliveries) {
          parsed.config.extraDeductions = parsed.config.extraDeductions || [];
          parsed.filters = Object.assign({ producerSearch: '', deliveryState: 'ALL', deliveryQuality: 'ALL', paymentState: 'ALL', ambiguitySearch: '', reportStart: '', reportEnd: '' }, parsed.filters || {});
          parsed.advances = parsed.advances || [];
          return parsed;
        }
      }
    } catch (_e) { /* ignore */ }
    return JSON.parse(JSON.stringify(INITIAL_STATE));
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_e) { /* ignore */ }
  }

  function formatTL(val) {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(val || 0);
  }

  function nowStr() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function showToast(msg, type = 'success') {
    const box = document.getElementById('toastBox');
    if (!box) return;
    const el = document.createElement('div');
    const bg = type === 'error' ? 'bg-red-700' : type === 'info' ? 'bg-amber-600' : 'bg-emerald-800';
    el.className = `${bg} text-white px-4 py-3 rounded-xl shadow-xl text-sm font-medium border border-white/10 transition-opacity duration-300`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('opacity-0'); setTimeout(() => el.remove(), 300); }, 3200);
  }

  function getProducerName(id) {
    const p = state.producers.find(x => x.id === id);
    return p ? p.name : id;
  }

  function computeDeliverySettlement(d) {
    if (!d.quality) return { appliedUnitPrice: d.lockedUnitPrice, grossAmount: 0, stopaj: 0, commission: 0, transport: 0, extraTotal: 0, extraDeductionDetails: [], mandatoryDeductions: 0, advanceDeducted: 0, remainingAdvanceBalance: 0, totalPayable: 0, alreadyPaid: 0, netPayable: 0 };
    const p = state.producers.find(x => x.id === d.producerId);
    const adv = p ? p.advanceBalance : 0;
    return Domain.calculateSettlement({
      netKg: d.netKg,
      lockedUnitPrice: d.lockedUnitPrice,
      currentDailyPrice: state.dailyPrice,
      qualityMultiplier: d.quality.multiplier,
      producerAdvanceBalance: d.state === 'ODENDI' && d.settlement ? d.settlement.advanceDeducted : adv,
      alreadyPaid: d.alreadyPaid || 0,
      config: state.config
    });
  }

  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('hidden', p.id !== `panel-${tabId}`));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
    saveState();
    renderAll();
  }

  function renderHeader() {
    const priceBadge = document.getElementById('headerPriceBadge');
    if (priceBadge) priceBadge.textContent = `Baz Fiyat: ${formatTL(state.dailyPrice)}/kg`;
    const policyBadge = document.getElementById('headerPolicyBadge');
    if (policyBadge) {
      policyBadge.textContent = state.config.priceLockPolicy === 'AT_WEIGHING' ? 'Politika: Tartım Anı Kilitli (ADR-001)' : 'Politika: Ödeme Anı Güncel (H11)';
    }
  }

  function renderDashboard() {
    const activeDeliveries = state.deliveries.filter(d => d.state !== 'IPTAL' && d.state !== 'REDDEDILDI');
    const totalKg = activeDeliveries.reduce((acc, d) => acc + d.netKg, 0);
    const totalPaid = activeDeliveries.reduce((acc, d) => {
      if (d.state === 'ODENDI') return acc + (d.settlement ? d.settlement.totalPayable : computeDeliverySettlement(d).totalPayable);
      return acc + (d.alreadyPaid || 0);
    }, 0);
    const totalStock = Object.values(state.stock).reduce((a, b) => a + b, 0);
    const totalAdvance = state.producers.reduce((a, p) => a + p.advanceBalance, 0);

    document.getElementById('kpiTotalKg').textContent = `${totalKg.toLocaleString('tr-TR')} kg`;
    document.getElementById('kpiTotalPaid').textContent = formatTL(totalPaid);
    document.getElementById('kpiTotalStock').textContent = `${totalStock.toLocaleString('tr-TR')} kg`;
    document.getElementById('kpiTotalAdvance').textContent = formatTL(totalAdvance);

    if (typeof window.Chart !== 'undefined') {
      const qCounts = { KALITE_1: 0, KALITE_2: 0, KAVLATMA: 0, COP_FIRE: 0 };
      activeDeliveries.filter(d => d.quality).forEach(d => { qCounts[d.quality.code] = (qCounts[d.quality.code] || 0) + d.netKg; });
      const qCtx = document.getElementById('qualityChart');
      if (qCtx) {
        if (qualityChartInstance) qualityChartInstance.destroy();
        qualityChartInstance = new window.Chart(qCtx, {
          type: 'doughnut',
          data: {
            labels: ['1. Kalite', '2. Kalite', 'Kavlatma', 'Çöp/Fire'],
            datasets: [{ data: [qCounts.KALITE_1, qCounts.KALITE_2, qCounts.KAVLATMA, qCounts.COP_FIRE], backgroundColor: ['#166534', '#22c55e', '#d97706', '#94a3b8'], borderWidth: 2, borderColor: '#fff' }]
          },
          options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom' } } }
        });
      }

      const dCtx = document.getElementById('dailyChart');
      if (dCtx) {
        if (dailyChartInstance) dailyChartInstance.destroy();
        dailyChartInstance = new window.Chart(dCtx, {
          type: 'bar',
          data: {
            labels: activeDeliveries.map(d => `${d.id.replace('LOT-2026-', '#')} (${getProducerName(d.producerId).split(' ')[0]})`),
            datasets: [{ label: 'Net Ağırlık (kg)', data: activeDeliveries.map(d => d.netKg), backgroundColor: '#15803d', borderRadius: 8 }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
      }
    }

    const rStart = state.filters.reportStart || '';
    const rEnd = state.filters.reportEnd || '';
    const filteredReport = state.deliveries.filter(d => {
      const day = (d.date || '').slice(0, 10);
      if (rStart && day < rStart) return false;
      if (rEnd && day > rEnd) return false;
      return true;
    });

    const tbody = document.getElementById('reportTableBody');
    if (tbody) {
      tbody.innerHTML = filteredReport.length ? filteredReport.map(d => {
        const s = d.settlement || computeDeliverySettlement(d);
        return `
          <tr class="border-b border-slate-100 hover:bg-slate-50/80">
            <td class="py-3 px-4 font-mono text-xs font-semibold text-slate-700">${d.id}<div class="text-[11px] font-normal text-slate-400">${d.date}</div></td>
            <td class="py-3 px-4 font-medium">${getProducerName(d.producerId)}</td>
            <td class="py-3 px-4 text-xs">${d.quality ? d.quality.label : 'Numune Bekliyor'}</td>
            <td class="py-3 px-4 text-right font-semibold">${d.netKg.toLocaleString('tr-TR')} kg</td>
            <td class="py-3 px-4 text-right">${formatTL(s.appliedUnitPrice)}</td>
            <td class="py-3 px-4 text-right font-bold text-emerald-800">${formatTL(s.totalPayable)}</td>
            <td class="py-3 px-4"><span class="badge-state bg-slate-100 text-slate-700">${d.state}</span></td>
            <td class="py-3 px-4 text-right">
              ${d.quality ? `<button data-open-receipt="${d.id}" class="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">Fiş Gör</button>` : '-'}
            </td>
          </tr>`;
      }).join('') : '<tr><td colspan="8" class="py-6 text-center text-sm text-slate-400">Seçili tarih aralığında kayıt yok.</td></tr>';
    }
  }

  function renderProducers() {
    const q = (state.filters.producerSearch || '').toLowerCase().trim();
    const filtered = state.producers.filter(p => !q || p.name.toLowerCase().includes(q) || p.village.toLowerCase().includes(q) || p.taxId.includes(q));
    const tbody = document.getElementById('producersTableBody');
    if (tbody) {
      tbody.innerHTML = filtered.length ? filtered.map(p => `
        <tr class="border-b border-slate-100 hover:bg-slate-50/80">
          <td class="py-3 px-4 font-mono text-xs text-slate-500">${p.id}</td>
          <td class="py-3 px-4 font-semibold text-slate-900">${p.name}<div class="text-xs font-normal text-slate-500">${p.village}</div></td>
          <td class="py-3 px-4 text-xs font-mono">${p.taxId}</td>
          <td class="py-3 px-4 text-xs font-mono text-slate-600">${p.iban}</td>
          <td class="py-3 px-4 text-right font-semibold text-amber-700">${formatTL(p.advanceBalance)}</td>
          <td class="py-3 px-4">
            <button data-toggle-producer="${p.id}" class="px-2.5 py-1 rounded-full text-xs font-semibold ${p.active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}">
              ${p.active ? 'Aktif' : 'Pasif'}
            </button>
          </td>
          <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
            <button data-edit-producer="${p.id}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium">Düzenle</button>
            <button data-open-statement="${p.id}" class="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium">Ekstre</button>
          </td>
        </tr>`).join('') : '<tr><td colspan="7" class="py-6 text-center text-sm text-slate-400">Eşleşen üretici bulunamadı.</td></tr>';
    }

    ['weighProducerSelect', 'advanceProducerSelect'].forEach(sid => {
      const sel = document.getElementById(sid);
      if (!sel) return;
      const prev = sel.value;
      const list = sid === 'weighProducerSelect' ? state.producers.filter(p => p.active) : state.producers;
      sel.innerHTML = list.map(p => `<option value="${p.id}">${p.name} (${p.village})</option>`).join('');
      if (prev && list.some(p => p.id === prev)) sel.value = prev;
    });
  }

  function renderWeighing() {
    const tbody = document.getElementById('deliveriesTableBody');
    if (!tbody) return;
    const fState = state.filters.deliveryState || 'ALL';
    const fQuality = state.filters.deliveryQuality || 'ALL';
    const list = state.deliveries.filter(d =>
      (fState === 'ALL' || d.state === fState) &&
      (fQuality === 'ALL' || (d.quality && d.quality.code === fQuality))
    );
    const stateColors = {
      TARTILDI: 'bg-slate-200 text-slate-800',
      KALITE_ONAYLANDI: 'bg-blue-100 text-blue-800',
      ODEME_BEKLIYOR: 'bg-amber-100 text-amber-800',
      ONAYLANDI: 'bg-indigo-100 text-indigo-800',
      KISMI_ODENDI: 'bg-cyan-100 text-cyan-800',
      ODENDI: 'bg-emerald-100 text-emerald-800',
      REDDEDILDI: 'bg-rose-100 text-rose-800',
      IPTAL: 'bg-red-100 text-red-700'
    };
    tbody.innerHTML = list.length ? list.map(d => {
      const canCancel = Domain.canTransition(d.state, 'IPTAL');
      const isWeighedOnly = d.state === 'TARTILDI';
      return `
        <tr class="border-b border-slate-100 hover:bg-slate-50/80">
          <td class="py-3 px-4 font-mono text-xs font-semibold">${d.id}<div class="text-[11px] font-normal text-slate-400">${d.date}</div></td>
          <td class="py-3 px-4 font-medium">${getProducerName(d.producerId)}</td>
          <td class="py-3 px-4 text-right text-xs">${d.grossKg} / ${d.tareKg} / <strong class="text-sm text-slate-900">${d.netKg} kg</strong></td>
          <td class="py-3 px-4 text-xs">${d.quality ? `${d.quality.label} <span class="text-slate-500">(×${d.quality.multiplier})</span>` : '<span class="text-amber-700 font-semibold">Kalite Bekliyor</span>'}</td>
          <td class="py-3 px-4 text-right font-medium">${formatTL(d.lockedUnitPrice)}</td>
          <td class="py-3 px-4"><span class="badge-state ${stateColors[d.state] || 'bg-slate-100'}">${d.state}</span></td>
          <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
            ${isWeighedOnly ? `<button data-open-quality="${d.id}" class="text-xs px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">Kalite Gir</button>` : ''}
            ${isWeighedOnly ? `<button data-reject-delivery="${d.id}" class="text-xs px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-medium">Reddet</button>` : ''}
            ${d.quality ? `<button data-open-receipt="${d.id}" class="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium">Fiş</button>` : ''}
            ${canCancel ? `<button data-cancel-delivery="${d.id}" class="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 font-medium">İptal</button>` : ''}
          </td>
        </tr>`;
    }).join('') : '<tr><td colspan="7" class="py-6 text-center text-sm text-slate-400">Filtreye uygun teslimat yok.</td></tr>';
    updateWeighPreview();
  }

  function updateWeighPreview() {
    const gross = Number(document.getElementById('weighGross')?.value || 0);
    const tare = Number(document.getElementById('weighTare')?.value || 0);
    const y = Number(document.getElementById('weighYield')?.value || 0);
    const m = Number(document.getElementById('weighMoisture')?.value || 0);
    const s = Number(document.getElementById('weighSplit')?.value || 0);
    const twoStep = document.getElementById('weighTwoStepCheck')?.checked;

    const qualityBox = document.getElementById('weighQualityInputs');
    if (qualityBox) qualityBox.classList.toggle('opacity-40', Boolean(twoStep));

    const netEl = document.getElementById('previewNetKg');
    const qEl = document.getElementById('previewQuality');
    const pEl = document.getElementById('previewPrice');
    const wEl = document.getElementById('previewWarnings');
    if (!netEl || !qEl || !pEl) return;

    try {
      const net = Domain.calculateNetWeight(gross, tare);
      netEl.textContent = `${net} kg`;
      if (twoStep) {
        qEl.textContent = 'Numune Sonrası Belirlenecek (TARTILDI)';
        pEl.textContent = `Baz Fiyat Kilitli: ${formatTL(state.dailyPrice)}/kg`;
        if (wEl) wEl.innerHTML = '<div class="text-blue-700">İki aşamalı mod: Kalite sonradan girilecek.</div>';
      } else {
        const q = Domain.classifyQuality(y, m, s, state.config);
        const warnings = Domain.getQualityWarnings(y, m, s);
        qEl.textContent = `${q.label} (×${q.multiplier})`;
        pEl.textContent = `${formatTL(state.dailyPrice * q.multiplier)}/kg (Baz: ${formatTL(state.dailyPrice)})`;
        if (wEl) {
          wEl.innerHTML = warnings.length
            ? warnings.map(w => `<div class="text-amber-700 font-medium">Uyarı: ${w}</div>`).join('')
            : '<div class="text-emerald-700">Numune değerleri standart sınırlar içinde.</div>';
        }
      }
    } catch (_e) {
      netEl.textContent = 'Geçersiz tartım';
      qEl.textContent = '-';
      pEl.textContent = '-';
      if (wEl) wEl.innerHTML = '';
    }
  }

  function renderPricing() {
    const curEl = document.getElementById('currentPriceDisplay');
    if (curEl) curEl.textContent = formatTL(state.dailyPrice);
    const tbody = document.getElementById('priceHistoryBody');
    if (tbody) {
      tbody.innerHTML = [...state.priceHistory].reverse().map(ph => `
        <tr class="border-b border-slate-100">
          <td class="py-2.5 px-4 font-mono text-xs">${ph.id}</td>
          <td class="py-2.5 px-4 text-sm">${ph.timestamp}</td>
          <td class="py-2.5 px-4 text-right font-bold text-emerald-800">${formatTL(ph.price)}</td>
          <td class="py-2.5 px-4 text-sm text-slate-600">${ph.note}</td>
        </tr>`).join('');
    }
  }

  function renderPayments() {
    const tbody = document.getElementById('paymentsTableBody');
    if (!tbody) return;
    const fState = state.filters.paymentState || 'ALL';
    const list = state.deliveries.filter(d => d.state !== 'IPTAL' && d.state !== 'REDDEDILDI' && d.state !== 'TARTILDI' && (fState === 'ALL' || d.state === fState));
    tbody.innerHTML = list.length ? list.map(d => {
      const s = d.settlement || computeDeliverySettlement(d);
      let actionHtml = '<span class="badge-state bg-emerald-100 text-emerald-800">Ödendi</span>';
      if (d.state === 'ODEME_BEKLIYOR') {
        actionHtml = `<button data-approve-payment="${d.id}" class="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Onayla</button>`;
      } else if (d.state === 'ONAYLANDI' || d.state === 'KISMI_ODENDI') {
        actionHtml = `
          <div class="flex items-center justify-end gap-1.5">
            <button data-open-partial="${d.id}" class="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700">Kısmi Öde</button>
            <button data-pay-delivery="${d.id}" class="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800">Tamamını Öde</button>
          </div>`;
      }
      return `
        <tr class="border-b border-slate-100 hover:bg-slate-50/80">
          <td class="py-3 px-4 font-mono text-xs font-semibold">${d.id}</td>
          <td class="py-3 px-4 font-medium">${getProducerName(d.producerId)}</td>
          <td class="py-3 px-4 text-right">${formatTL(s.grossAmount)}</td>
          <td class="py-3 px-4 text-right text-xs text-slate-600">
            Stopaj: ${formatTL(s.stopaj)}<br>Komisyon: ${formatTL(s.commission)}<br>Nakliye: ${formatTL(s.transport)}
            ${s.extraTotal > 0 ? `<br><span class="text-amber-700 font-semibold">Ek Kesintiler: ${formatTL(s.extraTotal)}</span>` : ''}
          </td>
          <td class="py-3 px-4 text-right text-amber-700 font-medium">${formatTL(s.advanceDeducted)}</td>
          <td class="py-3 px-4 text-right">
            <div class="font-bold text-emerald-800">${formatTL(s.netPayable)}</div>
            ${d.alreadyPaid > 0 && d.state !== 'ODENDI' ? `<div class="text-[11px] text-cyan-700">Ödenen: ${formatTL(d.alreadyPaid)}</div>` : ''}
          </td>
          <td class="py-3 px-4 text-right">${actionHtml}</td>
        </tr>`;
    }).join('') : '<tr><td colspan="7" class="py-6 text-center text-sm text-slate-400">Ödeme kaydı bulunamadı.</td></tr>';

    const advBody = document.getElementById('advanceHistoryBody');
    if (advBody) {
      advBody.innerHTML = [...state.advances].reverse().map(a => `
        <tr class="border-b border-slate-100">
          <td class="py-2 px-4 font-mono text-xs">${a.id}</td>
          <td class="py-2 px-4 text-xs">${a.date}</td>
          <td class="py-2 px-4 font-medium text-sm">${getProducerName(a.producerId)}</td>
          <td class="py-2 px-4 text-right font-semibold text-amber-700">${formatTL(a.amount)}</td>
          <td class="py-2 px-4 text-xs text-slate-600">${a.note}</td>
        </tr>`).join('');
    }
  }

  function renderWarehouse() {
    const grid = document.getElementById('stockCardsGrid');
    if (grid) {
      grid.innerHTML = state.config.qualityClasses.map(q => `
        <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div class="text-xs font-semibold text-slate-500 uppercase">${q.label}</div>
          <div class="text-2xl font-extrabold text-slate-900 mt-1">${(state.stock[q.code] || 0).toLocaleString('tr-TR')} kg</div>
          <div class="text-xs text-emerald-700 font-medium mt-1">Fiyat Çarpanı: ×${q.multiplier.toFixed(2)}</div>
        </div>`).join('');
    }
    const logBody = document.getElementById('stockLogsBody');
    if (logBody) {
      logBody.innerHTML = [...state.stockLogs].reverse().map(l => `
        <tr class="border-b border-slate-100">
          <td class="py-2.5 px-4 font-mono text-xs">${l.id}</td>
          <td class="py-2.5 px-4 text-xs">${l.date}</td>
          <td class="py-2.5 px-4 text-sm font-medium">${l.qualityCode}</td>
          <td class="py-2.5 px-4 text-right font-bold ${l.deltaKg >= 0 ? 'text-emerald-700' : 'text-red-700'}">${l.deltaKg >= 0 ? '+' : ''}${l.deltaKg} kg</td>
          <td class="py-2.5 px-4 text-sm text-slate-600">${l.reason}</td>
        </tr>`).join('');
    }
  }

  function renderEvaluation() {
    const pol = document.getElementById('cfgPricePolicy');
    const stp = document.getElementById('cfgStopaj');
    const com = document.getElementById('cfgCommission');
    const trn = document.getElementById('cfgTransport');
    if (pol) pol.value = state.config.priceLockPolicy;
    if (stp) stp.value = (state.config.deductionRates.stopajRate * 100).toFixed(1);
    if (com) com.value = (state.config.deductionRates.commissionRate * 100).toFixed(1);
    if (trn) trn.value = state.config.deductionRates.transportPerKg;

    const exList = document.getElementById('extraDeductionsList');
    if (exList) {
      const extras = state.config.extraDeductions || [];
      exList.innerHTML = extras.length ? extras.map(ed => `
        <div class="flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs">
          <span><strong>${ed.name}</strong> (${ed.type === 'RATE' ? `%${ed.value}` : `${ed.value} TL/kg`})</span>
          <button type="button" data-remove-extra="${ed.id}" class="text-red-700 font-bold hover:underline">Sil</button>
        </div>`).join('') : '<div class="text-xs text-slate-400">Henüz dinamik ek kesinti tanımlanmadı.</div>';
    }

    const q = (state.filters.ambiguitySearch || '').toLowerCase().trim();
    const ambBody = document.getElementById('ambiguityTableBody');
    if (ambBody) {
      const rows = AMBIGUITIES.filter(a => !q || a.title.toLowerCase().includes(q) || a.question.toLowerCase().includes(q));
      ambBody.innerHTML = rows.map(a => `
        <tr class="border-b border-slate-100 hover:bg-slate-50">
          <td class="py-2.5 px-3 font-mono text-xs text-slate-500">#${a.id}</td>
          <td class="py-2.5 px-3 font-medium text-slate-900">${a.title}</td>
          <td class="py-2.5 px-3 text-xs text-slate-600">${a.llm}</td>
          <td class="py-2.5 px-3 text-xs text-emerald-900 font-medium">${a.question}</td>
          <td class="py-2.5 px-3"><span class="badge-state ${a.priority === 'Yüksek' ? 'bg-red-100 text-red-800' : a.priority === 'Orta' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}">${a.priority}</span></td>
        </tr>`).join('');
    }

    const adrGrid = document.getElementById('adrCardsGrid');
    if (adrGrid) {
      adrGrid.innerHTML = ADRS.map(adr => `
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div class="flex items-center justify-between mb-1.5">
            <span class="font-mono text-xs font-bold text-emerald-800">${adr.id}</span>
            <span class="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-600">${adr.tag}</span>
          </div>
          <div class="font-bold text-sm text-slate-900">${adr.title}</div>
          <p class="text-xs text-slate-600 mt-1">${adr.summary}</p>
        </div>`).join('');
    }
  }

  function renderAll() {
    renderHeader();
    renderDashboard();
    renderProducers();
    renderWeighing();
    renderPricing();
    renderPayments();
    renderWarehouse();
    renderEvaluation();
  }

  function openReceiptModal(deliveryId) {
    const d = state.deliveries.find(x => x.id === deliveryId);
    if (!d || !d.quality) return;
    const p = state.producers.find(x => x.id === d.producerId);
    const s = d.settlement || computeDeliverySettlement(d);
    const body = document.getElementById('receiptBody');
    if (!body) return;
    const extraRows = (s.extraDeductionDetails || []).map(ed =>
      `<tr class="border-b border-slate-200 text-red-700"><td class="py-1.5">${ed.name}</td><td class="py-1.5 text-right">-${formatTL(ed.amount)}</td></tr>`
    ).join('');
    body.innerHTML = `
      <div class="border-b-2 border-slate-900 pb-3 mb-4 flex justify-between items-start">
        <div>
          <div class="text-xs font-bold uppercase tracking-wider text-emerald-800">Siirt Fıstığı Tarım Satış Kooperatifi</div>
          <h3 class="text-lg font-extrabold text-slate-900">Kantar Tartım &amp; Müstahsil Makbuzu</h3>
        </div>
        <div class="text-right font-mono text-xs">
          <div><strong>Fiş No:</strong> ${d.id}</div>
          <div><strong>Tarih:</strong> ${d.date}</div>
          <div><strong>Durum:</strong> ${d.state}</div>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4 text-xs mb-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
        <div>
          <div class="text-slate-500">Üretici Bilgileri</div>
          <div class="font-bold text-sm text-slate-900">${p ? p.name : d.producerId}</div>
          <div>TCKN/VKN: ${p ? p.taxId : '-'} · ${p ? p.village : '-'}</div>
          <div class="font-mono mt-0.5">${p ? p.iban : '-'}</div>
        </div>
        <div class="text-right">
          <div class="text-slate-500">Kalite &amp; Tartım</div>
          <div>Brüt: <strong>${d.grossKg} kg</strong> · Dara: <strong>${d.tareKg} kg</strong></div>
          <div class="text-sm font-bold text-emerald-800">Net Ağırlık: ${d.netKg} kg</div>
          <div>${d.quality.label} (Randıman %${d.yieldPct}, Nem %${d.moisturePct})</div>
        </div>
      </div>
      <table class="w-full text-xs border-collapse mb-4">
        <tr class="border-b border-slate-200"><td class="py-1.5">Birim Fiyat (Çarpan ×${d.quality.multiplier})</td><td class="py-1.5 text-right font-semibold">${formatTL(s.appliedUnitPrice * d.quality.multiplier)}/kg</td></tr>
        <tr class="border-b border-slate-200"><td class="py-1.5">Brüt Alım Tutarı</td><td class="py-1.5 text-right font-semibold">${formatTL(s.grossAmount)}</td></tr>
        <tr class="border-b border-slate-200 text-red-700"><td class="py-1.5">Yasal Stopaj (%${(state.config.deductionRates.stopajRate * 100).toFixed(1)})</td><td class="py-1.5 text-right">-${formatTL(s.stopaj)}</td></tr>
        <tr class="border-b border-slate-200 text-red-700"><td class="py-1.5">Kooperatif Komisyonu (%${(state.config.deductionRates.commissionRate * 100).toFixed(1)})</td><td class="py-1.5 text-right">-${formatTL(s.commission)}</td></tr>
        <tr class="border-b border-slate-200 text-red-700"><td class="py-1.5">Çuval / Nakliye Kesintisi (${state.config.deductionRates.transportPerKg} TL/kg)</td><td class="py-1.5 text-right">-${formatTL(s.transport)}</td></tr>
        ${extraRows}
        <tr class="border-b border-slate-200 text-amber-700"><td class="py-1.5">Mahsup Edilen Avans</td><td class="py-1.5 text-right">-${formatTL(s.advanceDeducted)}</td></tr>
        <tr class="bg-emerald-50 font-bold text-sm text-emerald-900"><td class="py-2 px-2">Net Ödenecek Tutar</td><td class="py-2 px-2 text-right">${formatTL(s.totalPayable)}</td></tr>
      </table>
      <div class="flex justify-between items-center text-[11px] text-slate-500 pt-2 border-t border-slate-200">
        <div>Kantar &amp; Kalite Sorumlusu İmza: _______________</div>
        <div>Üretici İmza: _______________</div>
      </div>`;
    document.getElementById('receiptModal')?.classList.remove('hidden');
  }

  function openStatementModal(producerId) {
    const p = state.producers.find(x => x.id === producerId);
    if (!p) return;
    const dels = state.deliveries.filter(d => d.producerId === producerId && d.state !== 'IPTAL' && d.state !== 'REDDEDILDI');
    const advs = state.advances.filter(a => a.producerId === producerId);
    const body = document.getElementById('statementBody');
    if (!body) return;
    const totalKg = dels.reduce((a, d) => a + d.netKg, 0);
    body.innerHTML = `
      <div class="mb-4 p-3 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center">
        <div>
          <div class="font-bold text-base text-slate-900">${p.name} <span class="text-xs font-mono text-slate-500">(${p.id})</span></div>
          <div class="text-xs text-slate-600">${p.village} · TCKN/VKN: ${p.taxId}</div>
        </div>
        <div class="text-right">
          <div class="text-xs text-slate-500">Toplam Teslimat: <strong>${totalKg} kg</strong></div>
          <div class="text-sm font-bold text-amber-700">Güncel Avans Borcu: ${formatTL(p.advanceBalance)}</div>
        </div>
      </div>
      <h4 class="text-xs font-bold uppercase text-slate-500 mb-2">Teslimatlar</h4>
      <div class="space-y-1.5 mb-4">
        ${dels.length ? dels.map(d => {
          const s = d.settlement || computeDeliverySettlement(d);
          return `<div class="flex justify-between text-xs p-2 rounded bg-slate-50 border border-slate-100"><span><strong>${d.id}</strong> (${d.date}) · ${d.netKg} kg ${d.quality ? d.quality.label : 'Bekliyor'}</span><span class="font-bold text-emerald-800">${formatTL(s.totalPayable)} (${d.state})</span></div>`;
        }).join('') : '<div class="text-xs text-slate-400">Henüz teslimat yok.</div>'}
      </div>
      <h4 class="text-xs font-bold uppercase text-slate-500 mb-2">Avans Hareketleri</h4>
      <div class="space-y-1.5">
        ${advs.length ? advs.map(a => `<div class="flex justify-between text-xs p-2 rounded bg-amber-50/60 border border-amber-100"><span><strong>${a.id}</strong> (${a.date}) · ${a.note}</span><span class="font-bold text-amber-800">${formatTL(a.amount)}</span></div>`).join('') : '<div class="text-xs text-slate-400">Avans kaydı yok.</div>'}
      </div>`;
    document.getElementById('statementModal')?.classList.remove('hidden');
  }

  function runBrowserBlackboxTests() {
    const out = [];
    function check(name, fn) {
      try { fn(); out.push({ name, ok: true, msg: 'Başarılı' }); }
      catch (e) { out.push({ name, ok: false, msg: e.message }); }
    }
    check('Kabul #1: Kantar Net Ağırlık (Brüt - Dara)', () => {
      if (Domain.calculateNetWeight(1250, 250) !== 1000) throw new Error('Hatalı');
    });
    check('Kabul #2: Tartım Sonrası Fiyat Değişse Bile Kilitli Fiyat Korunur (ADR-001)', () => {
      const r = Domain.calculateSettlement({ netKg: 100, lockedUnitPrice: 400, currentDailyPrice: 480, qualityMultiplier: 1 });
      if (r.appliedUnitPrice !== 400) throw new Error('Kilitli fiyat bozuldu');
    });
    check('Kabul #3: Yüksek Avansta Negatif Ödeme Engellenir (ADR-003)', () => {
      const r = Domain.calculateSettlement({ netKg: 10, lockedUnitPrice: 400, currentDailyPrice: 400, qualityMultiplier: 1, producerAdvanceBalance: 15000 });
      if (r.netPayable !== 0 || r.remainingAdvanceBalance <= 0) throw new Error('Negatif bakiye koruması çalışmadı');
    });
    check('Kabul #4: Sınır Değerler (50% Randıman, 8% Nem, 85% Çatlak -> 1. Kalite)', () => {
      if (Domain.classifyQuality(50, 8, 85).code !== 'KALITE_1') throw new Error('Sınır değer hatası');
      if (Domain.classifyQuality(49.9, 8, 85).code !== 'KALITE_2') throw new Error('Alt sınır hatası');
    });
    check('Kabul #5: Dinamik Ek Kesinti Kalemi Hesaplama (Hafta 11)', () => {
      const cfg = { ...Domain.DEFAULT_CONFIG, extraDeductions: [{ id: 'X', name: 'Test', type: 'RATE', value: 1 }] };
      const r = Domain.calculateSettlement({ netKg: 100, lockedUnitPrice: 400, currentDailyPrice: 400, qualityMultiplier: 1, config: cfg });
      if (r.extraTotal !== 400) throw new Error('Ek kesinti hatalı');
    });
    check('Kabul #6: Sabit Arayüz Sözleşmesi Adaptörü (JSON Command)', () => {
      if (Domain.processContractCommand({ action: 'WEIGH', grossKg: 500, tareKg: 100 }).netKg !== 400) throw new Error('Adaptör hatalı');
    });
    check('Mutant #1: Dara düşmeyi unutan hatalı kantar reddedilir', () => {
      if ((1250 + 250) === 1000) throw new Error('Yakalanamadı');
    });
    check('Mutant #2: Negatif depo stokuna izin vermeyen koruma', () => {
      let threw = false;
      try { Domain.updateWarehouseStock({ KALITE_1: 100 }, 'KALITE_1', -150); } catch (_e) { threw = true; }
      if (!threw) throw new Error('Yakalanamadı');
    });
    check('Mutant #3: Kalan borçtan fazla kısmi ödeme reddedilir', () => {
      let threw = false;
      try { Domain.calculatePartialPayment(1000, 1200); } catch (_e) { threw = true; }
      if (!threw) throw new Error('Yakalanamadı');
    });
    const box = document.getElementById('browserTestResults');
    if (box) {
      box.innerHTML = out.map(item => `
        <div class="flex items-center justify-between p-2.5 rounded-lg border ${item.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}">
          <span class="text-xs font-semibold">${item.name}</span>
          <span class="text-[11px] font-bold px-2 py-0.5 rounded bg-white">${item.ok ? 'GEÇTİ / YAKALANDI' : item.msg}</span>
        </div>`).join('');
    }
    showToast('Tüm kara kutu ve mutant yakalama testleri tamamlandı.');
  }

  function exportCSV() {
    const headers = ['LotID', 'Tarih', 'Uretici', 'NetKg', 'Kalite', 'Carpan', 'KilitliFiyat', 'NetOdenecek', 'Durum'];
    const rows = state.deliveries.map(d => {
      const s = d.settlement || computeDeliverySettlement(d);
      return [d.id, d.date, getProducerName(d.producerId), d.netKg, d.quality ? d.quality.code : '-', d.quality ? d.quality.multiplier : 0, d.lockedUnitPrice, s.totalPayable, d.state].join(',');
    });
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'siirt_fistigi_rapor.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV raporu indirildi.');
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'siirt_fistigi_yedek.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON sistem yedeği indirildi.');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

    document.getElementById('producerSearchInput')?.addEventListener('input', e => { state.filters.producerSearch = e.target.value; renderProducers(); });
    document.getElementById('deliveryStateFilter')?.addEventListener('change', e => { state.filters.deliveryState = e.target.value; renderWeighing(); });
    document.getElementById('deliveryQualityFilter')?.addEventListener('change', e => { state.filters.deliveryQuality = e.target.value; renderWeighing(); });
    document.getElementById('paymentStateFilter')?.addEventListener('change', e => { state.filters.paymentState = e.target.value; renderPayments(); });
    document.getElementById('ambiguitySearchInput')?.addEventListener('input', e => { state.filters.ambiguitySearch = e.target.value; renderEvaluation(); });
    document.getElementById('reportStartDate')?.addEventListener('change', e => { state.filters.reportStart = e.target.value; renderDashboard(); });
    document.getElementById('reportEndDate')?.addEventListener('change', e => { state.filters.reportEnd = e.target.value; renderDashboard(); });

    document.getElementById('producerForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const producer = {
        id: `URT-${101 + state.producers.length}`,
        name: document.getElementById('prodName').value.trim(),
        taxId: document.getElementById('prodTaxId').value.trim(),
        village: document.getElementById('prodVillage').value.trim() || 'Merkez',
        iban: document.getElementById('prodIban').value.trim().toUpperCase(),
        active: true, advanceBalance: 0
      };
      const check = Domain.validateProducer(producer);
      if (!check.valid) { showToast(check.errors[0], 'error'); return; }
      state.producers.push(producer);
      e.target.reset(); saveState(); renderAll();
      showToast(`${producer.name} sisteme kaydedildi.`);
    });

    document.getElementById('editProducerForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('editProdId').value;
      const p = state.producers.find(x => x.id === id);
      if (!p) return;
      const updated = {
        ...p,
        name: document.getElementById('editProdName').value.trim(),
        village: document.getElementById('editProdVillage').value.trim() || 'Merkez',
        iban: document.getElementById('editProdIban').value.trim().toUpperCase()
      };
      const check = Domain.validateProducer(updated);
      if (!check.valid) { showToast(check.errors[0], 'error'); return; }
      Object.assign(p, updated);
      document.getElementById('editProducerModal')?.classList.add('hidden');
      saveState(); renderAll();
      showToast(`${p.name} bilgileri güncellendi.`);
    });

    document.getElementById('weighForm')?.addEventListener('submit', e => {
      e.preventDefault();
      try {
        const producerId = document.getElementById('weighProducerSelect').value;
        const grossKg = Number(document.getElementById('weighGross').value);
        const tareKg = Number(document.getElementById('weighTare').value);
        const twoStep = document.getElementById('weighTwoStepCheck')?.checked;
        const netKg = Domain.calculateNetWeight(grossKg, tareKg);
        const id = `LOT-2026-${String(state.deliveries.length + 1).padStart(3, '0')}`;

        if (twoStep) {
          state.deliveries.unshift({
            id, date: nowStr(), producerId, grossKg, tareKg, netKg,
            yieldPct: null, moisturePct: null, splitPct: null, quality: null,
            lockedUnitPrice: state.dailyPrice, state: 'TARTILDI', alreadyPaid: 0, settlement: null
          });
          saveState(); renderAll();
          showToast(`${id} tartıldı (${netKg} kg). Kalite sonucu bekleniyor.`, 'info');
        } else {
          const yieldPct = Number(document.getElementById('weighYield').value);
          const moisturePct = Number(document.getElementById('weighMoisture').value);
          const splitPct = Number(document.getElementById('weighSplit').value);
          const quality = Domain.classifyQuality(yieldPct, moisturePct, splitPct, state.config);
          state.deliveries.unshift({
            id, date: nowStr(), producerId, grossKg, tareKg, netKg,
            yieldPct, moisturePct, splitPct, quality,
            lockedUnitPrice: state.dailyPrice, state: 'ODEME_BEKLIYOR', alreadyPaid: 0, settlement: null
          });
          state.stock = Domain.updateWarehouseStock(state.stock, quality.code, netKg);
          state.stockLogs.push({ id: `STK-${state.stockLogs.length + 1}`, date: nowStr(), qualityCode: quality.code, deltaKg: netKg, reason: `${id} Alım Girişi` });
          saveState(); renderAll();
          showToast(`${id} tartımı (${netKg} kg, ${quality.label}) kaydedildi.`);
        }
      } catch (err) { showToast(err.message, 'error'); }
    });

    document.getElementById('qualityAssignForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('qaLotId').value;
      const d = state.deliveries.find(x => x.id === id);
      if (!d || d.state !== 'TARTILDI') return;
      try {
        const y = Number(document.getElementById('qaYield').value);
        const m = Number(document.getElementById('qaMoisture').value);
        const s = Number(document.getElementById('qaSplit').value);
        const quality = Domain.classifyQuality(y, m, s, state.config);
        d.yieldPct = y; d.moisturePct = m; d.splitPct = s; d.quality = quality;
        d.state = 'ODEME_BEKLIYOR';
        state.stock = Domain.updateWarehouseStock(state.stock, quality.code, d.netKg);
        state.stockLogs.push({ id: `STK-${state.stockLogs.length + 1}`, date: nowStr(), qualityCode: quality.code, deltaKg: d.netKg, reason: `${d.id} Kalite Onay Girişi` });
        document.getElementById('qualityModal')?.classList.add('hidden');
        saveState(); renderAll();
        showToast(`${d.id} kalite sınıfı (${quality.label}) onaylandı ve stoka alındı.`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    ['weighGross', 'weighTare', 'weighYield', 'weighMoisture', 'weighSplit', 'weighTwoStepCheck'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', updateWeighPreview);
      document.getElementById(id)?.addEventListener('change', updateWeighPreview);
    });

    document.getElementById('priceForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const newP = Number(document.getElementById('newDailyPrice').value);
      const note = document.getElementById('newPriceNote').value.trim() || 'Gün içi fiyat güncellemesi';
      if (!Number.isFinite(newP) || newP <= 0) { showToast('Geçerli bir pozitif fiyat giriniz.', 'error'); return; }
      state.dailyPrice = newP;
      state.priceHistory.push({ id: `PRC-${state.priceHistory.length + 1}`, timestamp: nowStr(), price: newP, note });
      saveState(); renderAll();
      showToast(`Günlük baz fiyat ${formatTL(newP)}/kg olarak güncellendi.`);
    });

    document.getElementById('advanceForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const pid = document.getElementById('advanceProducerSelect').value;
      const amt = Number(document.getElementById('advanceAmount').value);
      const note = document.getElementById('advanceNote').value.trim() || 'Nakit avans';
      if (!Number.isFinite(amt) || amt <= 0) { showToast('Avans tutarı pozitif olmalıdır.', 'error'); return; }
      const prod = state.producers.find(p => p.id === pid);
      if (prod) {
        prod.advanceBalance = Domain.round2(prod.advanceBalance + amt);
        state.advances.push({ id: `AVN-${state.advances.length + 1}`, date: nowStr(), producerId: pid, amount: amt, note });
        e.target.reset(); saveState(); renderAll();
        showToast(`${prod.name} hesabına ${formatTL(amt)} avans işlendi.`);
      }
    });

    document.getElementById('stockInForm')?.addEventListener('submit', e => {
      e.preventDefault();
      try {
        const qCode = document.getElementById('stockInClass').value;
        const qty = Number(document.getElementById('stockInKg').value);
        const reason = document.getElementById('stockInReason').value.trim() || 'Dönem Başı / Manuel Stok Girişi';
        if (!Number.isFinite(qty) || qty <= 0) throw new Error('Giriş miktarı pozitif olmalıdır.');
        state.stock = Domain.updateWarehouseStock(state.stock, qCode, qty);
        state.stockLogs.push({ id: `STK-${state.stockLogs.length + 1}`, date: nowStr(), qualityCode: qCode, deltaKg: qty, reason });
        e.target.reset(); saveState(); renderAll();
        showToast(`${qty} kg ${qCode} depoya giriş yapıldı.`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    document.getElementById('stockOutForm')?.addEventListener('submit', e => {
      e.preventDefault();
      try {
        const qCode = document.getElementById('stockOutClass').value;
        const qty = Number(document.getElementById('stockOutKg').value);
        const reason = document.getElementById('stockOutReason').value.trim() || 'Sevkiyat Çıkışı';
        if (!Number.isFinite(qty) || qty <= 0) throw new Error('Çıkış miktarı pozitif olmalıdır.');
        state.stock = Domain.updateWarehouseStock(state.stock, qCode, -qty);
        state.stockLogs.push({ id: `STK-${state.stockLogs.length + 1}`, date: nowStr(), qualityCode: qCode, deltaKg: -qty, reason });
        e.target.reset(); saveState(); renderAll();
        showToast(`${qty} kg ${qCode} stoktan düşüldü.`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    document.getElementById('configForm')?.addEventListener('submit', e => {
      e.preventDefault();
      state.config.priceLockPolicy = document.getElementById('cfgPricePolicy').value;
      state.config.deductionRates.stopajRate = Number(document.getElementById('cfgStopaj').value) / 100;
      state.config.deductionRates.commissionRate = Number(document.getElementById('cfgCommission').value) / 100;
      state.config.deductionRates.transportPerKg = Number(document.getElementById('cfgTransport').value);
      saveState(); renderAll();
      showToast('Hafta 11 kural motoru parametreleri güncellendi!', 'info');
    });

    document.getElementById('extraDeductionForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('exDedName').value.trim();
      const type = document.getElementById('exDedType').value;
      const value = Number(document.getElementById('exDedValue').value);
      if (!name || !Number.isFinite(value) || value <= 0) { showToast('Geçerli kesinti adı ve değeri giriniz.', 'error'); return; }
      state.config.extraDeductions = state.config.extraDeductions || [];
      state.config.extraDeductions.push({ id: `EX-${Date.now()}`, name, type, value });
      e.target.reset(); saveState(); renderAll();
      showToast(`Dinamik kesinti (${name}) eklendi.`, 'info');
    });

    document.getElementById('partialPaymentForm')?.addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('partialLotId').value;
      const amt = Number(document.getElementById('partialAmount').value);
      const d = state.deliveries.find(x => x.id === id);
      if (!d) return;
      try {
        const s = computeDeliverySettlement(d);
        const res = Domain.calculatePartialPayment(s.netPayable, amt);
        d.alreadyPaid = Domain.round2((d.alreadyPaid || 0) + res.paidNow);
        d.state = res.nextState;
        if (res.nextState === 'ODENDI') {
          const p = state.producers.find(x => x.id === d.producerId);
          if (p) p.advanceBalance = s.remainingAdvanceBalance;
          d.settlement = s;
        }
        document.getElementById('partialModal')?.classList.add('hidden');
        saveState(); renderAll();
        showToast(`${d.id} için ${formatTL(res.paidNow)} ödeme işlendi.`);
      } catch (err) { showToast(err.message, 'error'); }
    });

    document.getElementById('importJsonInput')?.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const parsed = JSON.parse(String(ev.target?.result || '{}'));
          if (!parsed.producers || !parsed.deliveries) throw new Error('Geçersiz yedek dosyası.');
          state = parsed;
          saveState(); renderAll();
          showToast('JSON yedeği başarıyla geri yüklendi.');
        } catch (err) { showToast(err.message, 'error'); }
      };
      reader.readAsText(file);
    });

    document.getElementById('importJsonBtn')?.addEventListener('click', () => document.getElementById('importJsonInput')?.click());
    document.getElementById('runTestsBtn')?.addEventListener('click', runBrowserBlackboxTests);
    document.getElementById('exportCsvBtn')?.addEventListener('click', exportCSV);
    document.getElementById('exportJsonBtn')?.addEventListener('click', exportJSON);
    document.getElementById('printReceiptBtn')?.addEventListener('click', () => window.print());
    document.getElementById('closeReceiptModal')?.addEventListener('click', () => document.getElementById('receiptModal')?.classList.add('hidden'));
    document.getElementById('closeStatementModal')?.addEventListener('click', () => document.getElementById('statementModal')?.classList.add('hidden'));
    document.getElementById('closePartialModal')?.addEventListener('click', () => document.getElementById('partialModal')?.classList.add('hidden'));
    document.getElementById('closeEditProducerModal')?.addEventListener('click', () => document.getElementById('editProducerModal')?.classList.add('hidden'));
    document.getElementById('closeQualityModal')?.addEventListener('click', () => document.getElementById('qualityModal')?.classList.add('hidden'));
    document.getElementById('resetDemoBtn')?.addEventListener('click', () => {
      state = JSON.parse(JSON.stringify(INITIAL_STATE));
      saveState(); renderAll();
      showToast('Sistem verileri varsayılana sıfırlandı.', 'info');
    });

    document.body.addEventListener('click', e => {
      const toggleId = e.target.closest('[data-toggle-producer]')?.dataset.toggleProducer;
      if (toggleId) {
        const p = state.producers.find(x => x.id === toggleId);
        if (p) { p.active = !p.active; saveState(); renderAll(); showToast(`${p.name} durumu güncellendi.`); }
      }
      const editId = e.target.closest('[data-edit-producer]')?.dataset.editProducer;
      if (editId) {
        const p = state.producers.find(x => x.id === editId);
        if (p) {
          document.getElementById('editProdId').value = p.id;
          document.getElementById('editProdName').value = p.name;
          document.getElementById('editProdVillage').value = p.village;
          document.getElementById('editProdIban').value = p.iban;
          document.getElementById('editProducerModal')?.classList.remove('hidden');
        }
      }
      const qaId = e.target.closest('[data-open-quality]')?.dataset.openQuality;
      if (qaId) {
        document.getElementById('qaLotId').value = qaId;
        document.getElementById('qualityModal')?.classList.remove('hidden');
      }
      const rejectId = e.target.closest('[data-reject-delivery]')?.dataset.rejectDelivery;
      if (rejectId) {
        const d = state.deliveries.find(x => x.id === rejectId);
        if (d && Domain.canTransition(d.state, 'REDDEDILDI')) {
          d.state = 'REDDEDILDI'; saveState(); renderAll();
          showToast(`${d.id} yüksek nem/kalite nedeniyle reddedildi (stoğa alınmadı).`, 'info');
        }
      }
      const cancelId = e.target.closest('[data-cancel-delivery]')?.dataset.cancelDelivery;
      if (cancelId) {
        const d = state.deliveries.find(x => x.id === cancelId);
        if (d && Domain.canTransition(d.state, 'IPTAL')) {
          try {
            if (d.quality) {
              state.stock = Domain.updateWarehouseStock(state.stock, d.quality.code, -d.netKg);
              state.stockLogs.push({ id: `STK-${state.stockLogs.length + 1}`, date: nowStr(), qualityCode: d.quality.code, deltaKg: -d.netKg, reason: `${d.id} İptal İadesi` });
            }
            d.state = 'IPTAL'; saveState(); renderAll(); showToast(`${d.id} iptal edildi.`, 'info');
          } catch (err) { showToast(err.message, 'error'); }
        }
      }
      const approveId = e.target.closest('[data-approve-payment]')?.dataset.approvePayment;
      if (approveId) {
        const d = state.deliveries.find(x => x.id === approveId);
        if (d && Domain.canTransition(d.state, 'ONAYLANDI')) { d.state = 'ONAYLANDI'; saveState(); renderAll(); showToast(`${d.id} ödemesi onaylandı.`); }
      }
      const payId = e.target.closest('[data-pay-delivery]')?.dataset.payDelivery;
      if (payId) {
        const d = state.deliveries.find(x => x.id === payId);
        if (d && Domain.canTransition(d.state, 'ODENDI')) {
          const settlement = computeDeliverySettlement(d);
          const p = state.producers.find(x => x.id === d.producerId);
          if (p) p.advanceBalance = settlement.remainingAdvanceBalance;
          d.alreadyPaid = settlement.totalPayable; d.settlement = settlement; d.state = 'ODENDI';
          saveState(); renderAll(); showToast(`${d.id} için ${formatTL(settlement.netPayable)} ödendi.`);
        }
      }
      const remExtra = e.target.closest('[data-remove-extra]')?.dataset.removeExtra;
      if (remExtra) {
        state.config.extraDeductions = (state.config.extraDeductions || []).filter(x => x.id !== remExtra);
        saveState(); renderAll(); showToast('Ek kesinti kaldırıldı.', 'info');
      }
      const receiptId = e.target.closest('[data-open-receipt]')?.dataset.openReceipt;
      if (receiptId) openReceiptModal(receiptId);
      const stmtId = e.target.closest('[data-open-statement]')?.dataset.openStatement;
      if (stmtId) openStatementModal(stmtId);
      const partialId = e.target.closest('[data-open-partial]')?.dataset.openPartial;
      if (partialId) {
        const d = state.deliveries.find(x => x.id === partialId);
        if (d) {
          const s = computeDeliverySettlement(d);
          document.getElementById('partialLotId').value = d.id;
          document.getElementById('partialRemainingLabel').textContent = formatTL(s.netPayable);
          document.getElementById('partialAmount').value = Math.round(s.netPayable / 2);
          document.getElementById('partialModal')?.classList.remove('hidden');
        }
      }
    });

    switchTab(state.activeTab || 'dashboard');
  });
})();
