import { CATEGORIES } from '../constants.js';
import {
  state,
  calculateMonthSummary,
  getRecordedMonthsSortedDesc,
  persistPrefs
} from '../state.js';
import {
  formatYearMonthKR,
  formatDateTimeKR,
  formatKRW,
  getScheduledDateStr,
  getScheduleBadge,
  escapeHTML,
  showToast
} from '../utils.js';
import { switchTab } from '../navigation.js';

export function setHistorySubTab(sub) {
  state.historySubTab = sub;
  renderHistoryView();
}

export function setSupplierHistoryCategory(cat) {
  state.supplierHistoryCat = cat;
  renderSupplierHistoryPanel();
}

export function handleSupplierHistorySearch(q) {
  state.supplierHistorySearch = (q || '').trim().toLowerCase();
  renderSupplierHistoryPanel();
}

export function handleSupplierSelect(supId) {
  state.supplierHistorySelected = supId || 'all';
  if (supId !== 'all') {
    // 선택된 거래처의 월별 상세를 즉시 펼침 상태로 설정
    state.expandedSuppliers[supId] = true;
  }
  renderSupplierHistoryPanel();
}

export function toggleSupplierHistoryExpand(supplierId) {
  state.expandedSuppliers[supplierId] = !state.expandedSuppliers[supplierId];
  renderSupplierHistoryPanel();
}

export function renderHistoryView() {
  const months = getRecordedMonthsSortedDesc();

  // Update sub-tab buttons
  const monthlyBtn = document.getElementById('subtab-monthly-btn');
  const supplierBtn = document.getElementById('subtab-supplier-btn');
  const isMonthly = state.historySubTab === 'monthly';

  monthlyBtn.className = `py-2 rounded-lg transition ${isMonthly ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`;
  supplierBtn.className = `py-2 rounded-lg transition ${!isMonthly ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`;

  document.getElementById('history-monthly-panel').classList.toggle('hidden', !isMonthly);
  document.getElementById('history-supplier-panel').classList.toggle('hidden', isMonthly);

  // Cumulative KPIs across all recorded months
  let grandTotal = 0;
  months.forEach((ym) => {
    grandTotal += calculateMonthSummary(ym).total;
  });
  const avgMonthly = months.length > 0 ? Math.round(grandTotal / months.length) : 0;

  document.getElementById('history-summary-kpis').innerHTML = `
    <div class="rounded-xl bg-slate-900 text-white p-3">
      <div class="text-[11px] text-slate-300">누적 결제 총액</div>
      <div class="text-sm sm:text-base font-bold tabular-nums mt-0.5 truncate">${formatKRW(grandTotal)}원</div>
    </div>
    <div class="rounded-xl bg-teal-50 border border-teal-200/80 p-3">
      <div class="text-[11px] text-teal-700 font-semibold">월 평균 결제액</div>
      <div class="text-sm sm:text-base font-bold text-teal-950 tabular-nums mt-0.5 truncate">${formatKRW(avgMonthly)}원</div>
    </div>
    <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
      <div class="text-[11px] text-slate-500 font-semibold">기록된 기간</div>
      <div class="text-sm sm:text-base font-bold text-slate-900 tabular-nums mt-0.5">${months.length}개월</div>
    </div>
  `;

  if (isMonthly) {
    renderMonthlyHistoryPanel(months);
  } else {
    renderSupplierHistoryPanel(months);
  }
}

export function renderMonthlyHistoryPanel(months) {
  const panel = document.getElementById('history-monthly-panel');
  if (months.length === 0) {
    panel.innerHTML = `
      <div class="bg-white rounded-2xl border border-dashed border-slate-200 p-8 text-center">
        <p class="text-sm font-semibold text-slate-700">아직 기록된 월별 결제 내역이 없습니다.</p>
        <p class="text-xs text-slate-500 mt-1">'결제 입력' 탭에서 거래처별 금액을 입력하고 저장해 주세요.</p>
      </div>
    `;
    return;
  }

  panel.innerHTML = months.map((ym) => {
    const s = calculateMonthSummary(ym);
    const rec = state.recordsByMonth[ym];
    const isCurrent = ym === state.currentMonth;
    const pctCard27 = s.total > 0 ? Math.round((s.card27 / s.total) * 100) : 0;
    const pctCard15 = s.total > 0 ? Math.round((s.card15 / s.total) * 100) : 0;
    const pctCash = Math.max(0, 100 - pctCard27 - pctCard15);

    return `
      <div class="rounded-2xl border ${isCurrent ? 'border-teal-300 bg-teal-50/25' : 'border-slate-200 bg-white'} p-4 shadow-xs space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-base font-bold text-slate-900">${formatYearMonthKR(ym)}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">${s.enteredCount}개 거래처</span>
              ${isCurrent ? '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800">현재 선택월</span>' : ''}
            </div>
            <div class="text-[11px] text-slate-400 mt-0.5">
              최근 저장: ${formatDateTimeKR(rec.lastSavedAt || rec.updatedAt)}
            </div>
          </div>
          <div class="text-left sm:text-right">
            <div class="text-[11px] text-slate-500">월 결제 총액</div>
            <div class="text-lg sm:text-xl font-extrabold text-slate-900 tabular-nums">${formatKRW(s.total)}원</div>
          </div>
        </div>

        <!-- Visual Payment Ratio Bar -->
        <div class="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
          <div style="width: ${pctCard27}%" class="bg-blue-500" title="카드 27일"></div>
          <div style="width: ${pctCard15}%" class="bg-amber-400" title="카드 15일"></div>
          <div style="width: ${pctCash}%" class="bg-emerald-500" title="현금 말일"></div>
        </div>

        <div class="grid grid-cols-3 gap-2 text-xs tabular-nums">
          <div class="rounded-xl bg-blue-50/70 px-2.5 py-2">
            <div class="text-[11px] text-blue-700 font-semibold">카드 27일</div>
            <div class="font-bold text-slate-900 mt-0.5 truncate">${formatKRW(s.card27)}원</div>
          </div>
          <div class="rounded-xl bg-amber-50/80 px-2.5 py-2">
            <div class="text-[11px] text-amber-700 font-semibold">카드 15일</div>
            <div class="font-bold text-slate-900 mt-0.5 truncate">${formatKRW(s.card15)}원</div>
          </div>
          <div class="rounded-xl bg-emerald-50/80 px-2.5 py-2">
            <div class="text-[11px] text-emerald-700 font-semibold">현금 말일</div>
            <div class="font-bold text-slate-900 mt-0.5 truncate">${formatKRW(s.cash)}원</div>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
          <button
            type="button"
            onclick="loadMonthAndEdit('${ym}')"
            class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
          >불러와서 수정</button>
          <button
            type="button"
            onclick="exportGoogleSheetXLSX('${ym}')"
            class="px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold transition"
          >이 월 시트(.xlsx) 저장</button>
        </div>
      </div>
    `;
  }).join('');
}

export function renderSupplierHistoryPanel(passedMonths) {
  const months = passedMonths || getRecordedMonthsSortedDesc();

  // Render category filter pills
  const pills = [
    { key: 'all', label: '전체' },
    { key: '도매상', label: '도매상' },
    { key: '일반약 직거래처', label: '일반약 직거래' },
    { key: '기타 일반약·부외품', label: '기타·부외품' }
  ];
  document.getElementById('supplier-history-cat-pills').innerHTML = pills.map((p) => {
    const active = state.supplierHistoryCat === p.key;
    return `
      <button
        type="button"
        onclick="setSupplierHistoryCategory('${p.key}')"
        class="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
          active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
        }"
      >${p.label}</button>
    `;
  }).join('');

  // Populate Combo Box (Select dropdown grouped by category)
  const selectEl = document.getElementById('supplier-history-select');
  if (selectEl) {
    let optionsHTML = '<option value="all">전체 거래처 (목록 보기)</option>';
    CATEGORIES.forEach((cat) => {
      const catSuppliers = state.suppliers.filter((s) => s.category === cat);
      if (catSuppliers.length > 0) {
        optionsHTML += `<optgroup label="[${cat}]">`;
        catSuppliers.forEach((s) => {
          const badge = getScheduleBadge(s);
          optionsHTML += `<option value="${s.id}">${escapeHTML(s.name)} (${badge.shortLabel})</option>`;
        });
        optionsHTML += `</optgroup>`;
      }
    });
    selectEl.innerHTML = optionsHTML;
    selectEl.value = state.supplierHistorySelected;
  }

  // '전체 보기로 복귀' 버튼 표시 여부
  const resetBtn = document.getElementById('supplier-history-reset-btn');
  if (resetBtn) {
    resetBtn.classList.toggle('hidden', state.supplierHistorySelected === 'all');
  }

  const listEl = document.getElementById('supplier-history-list');
  const filteredSuppliers = state.suppliers.filter((sup) => {
    if (state.supplierHistorySelected !== 'all' && sup.id !== state.supplierHistorySelected) return false;
    if (state.supplierHistoryCat !== 'all' && sup.category !== state.supplierHistoryCat) return false;
    if (state.supplierHistorySearch && !sup.name.toLowerCase().includes(state.supplierHistorySearch)) return false;
    return true;
  });

  if (filteredSuppliers.length === 0) {
    listEl.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500 space-y-2">
        <p>조건에 맞는 거래처가 없습니다.</p>
        <button
          type="button"
          onclick="handleSupplierSelect('all'); setSupplierHistoryCategory('all');"
          class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
        >전체 거래처 보기</button>
      </div>
    `;
    return;
  }

  listEl.innerHTML = filteredSuppliers.map((sup) => {
    const badge = getScheduleBadge(sup);
    const monthlyEntries = [];
    let supTotal = 0;

    months.forEach((ym) => {
      const rec = state.recordsByMonth[ym];
      const item = rec?.items?.[sup.id];
      const amt = Number(item?.amount) || 0;
      if (amt > 0) {
        supTotal += amt;
        monthlyEntries.push({
          ym,
          date: getScheduledDateStr(ym, sup, rec.cardApprovalDate),
          amount: amt
        });
      }
    });

    const avgAmt = monthlyEntries.length > 0 ? Math.round(supTotal / monthlyEntries.length) : 0;
    const isExpanded = Boolean(state.expandedSuppliers[sup.id]);

    const detailHTML = isExpanded
      ? (monthlyEntries.length > 0
          ? `
            <div class="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
              <div class="flex items-center justify-between text-[11px] text-slate-400 px-1">
                <span>월별 상세 결제내역 (월 평균 ${formatKRW(avgAmt)}원)</span>
                <span>터치 시 해당월 이동</span>
              </div>
              ${monthlyEntries.map((ent) => `
                <button
                  type="button"
                  onclick="loadMonthAndEdit('${ent.ym}')"
                  class="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-teal-50/70 transition text-left"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="text-xs font-bold text-slate-800">${formatYearMonthKR(ent.ym)}</span>
                    <span class="text-[11px] text-slate-400 tabular-nums">${ent.date}</span>
                  </div>
                  <span class="text-xs sm:text-sm font-bold text-slate-900 tabular-nums shrink-0">${formatKRW(ent.amount)}원</span>
                </button>
              `).join('')}
            </div>
          `
          : `<div class="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-400 text-center py-2">기록된 결제 내역이 없습니다.</div>`)
      : '';

    return `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 transition">
        <button
          type="button"
          onclick="toggleSupplierHistoryExpand('${sup.id}')"
          class="w-full flex items-center justify-between gap-3 text-left"
        >
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-sm sm:text-base font-bold text-slate-900">${escapeHTML(sup.name)}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}">${badge.label}</span>
            </div>
            <div class="text-xs text-slate-500 mt-1">
              ${escapeHTML(sup.category)} · 결제 기록 <strong>${monthlyEntries.length}개월</strong>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <div class="text-right">
              <div class="text-[11px] text-slate-400">누적 결제액</div>
              <div class="text-sm sm:text-base font-extrabold ${supTotal > 0 ? 'text-teal-700' : 'text-slate-400'} tabular-nums">${formatKRW(supTotal)}원</div>
            </div>
            <svg class="w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </button>
        ${detailHTML}
      </div>
    `;
  }).join('');
}

export function loadMonthAndEdit(ym) {
  state.currentMonth = ym;
  persistPrefs();
  switchTab('input');
  showToast(`${formatYearMonthKR(ym)} 내역을 불러왔습니다.`, 'info');
}
