import { CATEGORIES } from '../constants.js';
import {
  state,
  ensureMonthRecord,
  getItemDiffStatus,
  calculateMonthSummary,
  persistPrefs,
  persistRecords,
  autoSaveOnExit
} from '../state.js';
import {
  getLastDayOfMonth,
  formatYearMonthKR,
  getPrevYearMonth,
  formatKRW,
  getDefaultApprovalDate,
  getScheduledDateStr,
  getScheduleBadge,
  wonToManString,
  parseManToWon,
  escapeHTML,
  showToast,
  openModal
} from '../utils.js';

export function handleMonthChange(newYm) {
  if (!newYm) return;
  state.currentMonth = newYm;
  ensureMonthRecord(newYm);
  persistPrefs();
  renderInputView();
}

export function shiftMonth(delta) {
  const [y, m] = state.currentMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const nextYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  handleMonthChange(nextYm);
}

export function handleApprovalDateChange(dateStr) {
  const rec = ensureMonthRecord(state.currentMonth);
  rec.cardApprovalDate = dateStr || getDefaultApprovalDate(state.currentMonth);
  persistRecords();
  renderInputView();
}

export function setFilter(filterKey) {
  state.filterType = filterKey;
  renderInputView();
}

export function setGroupBy(mode) {
  state.groupBy = mode;
  persistPrefs();
  renderInputView();
}

/**
 * Updates only summary numbers & group subtotals without touching input focus!
 */
export function updateSummariesOnly() {
  const s = calculateMonthSummary(state.currentMonth);
  document.getElementById('summary-total').textContent = `${formatKRW(s.total)}원`;
  document.getElementById('summary-card27').textContent = `${formatKRW(s.card27)}원`;
  document.getElementById('summary-card15').textContent = `${formatKRW(s.card15)}원`;
  document.getElementById('summary-cash').textContent = `${formatKRW(s.cash)}원`;
  document.getElementById('summary-entered-count').textContent = `${s.enteredCount}건 입력`;
  document.getElementById('bottom-total').textContent = `${formatKRW(s.total)}원`;

  // Update per-group subtotal badges
  document.querySelectorAll('[data-group-subtotal]').forEach((el) => {
    const ids = (el.dataset.supplierIds || '').split(',').filter(Boolean);
    const rec = ensureMonthRecord(state.currentMonth);
    const sub = ids.reduce((acc, id) => acc + (Number(rec.items[id]?.amount) || 0), 0);
    el.textContent = `${formatKRW(sub)}원`;
  });
}

export function renderFilterPills() {
  const pills = [
    { key: 'all', label: '전체' },
    { key: '도매상', label: '도매상' },
    { key: '일반약 직거래처', label: '일반약 직거래' },
    { key: '기타 일반약·부외품', label: '기타·부외품' },
    { key: 'card27', label: '카드 27일' },
    { key: 'card15', label: '카드 15일' },
    { key: 'cash', label: '현금 말일' }
  ];

  const container = document.getElementById('filter-pills');
  container.innerHTML = pills.map((p) => {
    const active = state.filterType === p.key;
    return `
      <button
        type="button"
        onclick="setFilter('${p.key}')"
        class="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
          active
            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
        }"
      >${p.label}</button>
    `;
  }).join('');

  // Group toggle buttons
  const catBtn = document.getElementById('group-category-btn');
  const schBtn = document.getElementById('group-schedule-btn');
  catBtn.className = `px-2.5 py-1.5 rounded-lg transition ${state.groupBy === 'category' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`;
  schBtn.className = `px-2.5 py-1.5 rounded-lg transition ${state.groupBy === 'schedule' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`;
}

export function getFilteredSuppliers() {
  return state.suppliers.filter((sup) => {
    if (state.filterType === 'all') return true;
    if (CATEGORIES.includes(state.filterType)) return sup.category === state.filterType;
    if (state.filterType === 'cash') return sup.method === 'cash';
    if (state.filterType === 'card15') return sup.method === 'card' && Number(sup.payDay) === 15;
    if (state.filterType === 'card27') return sup.method === 'card' && Number(sup.payDay) !== 15;
    return true;
  });
}

export function renderInputView() {
  const rec = ensureMonthRecord(state.currentMonth);
  document.getElementById('billing-month').value = state.currentMonth;
  document.getElementById('card-approval-date').value = rec.cardApprovalDate;
  document.getElementById('tab-supplier-count').textContent = state.suppliers.length;

  const lastDay = getLastDayOfMonth(state.currentMonth);
  document.getElementById('cash-lastday-display').textContent = `${state.currentMonth}-${String(lastDay).padStart(2, '0')} (말일)`;

  renderFilterPills();

  const filtered = getFilteredSuppliers();
  const groupsContainer = document.getElementById('supplier-form-groups');

  if (filtered.length === 0) {
    groupsContainer.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <p class="text-sm font-semibold text-slate-700">표시할 거래처가 없습니다.</p>
        <p class="text-xs text-slate-500 mt-1">필터를 '전체'로 바꾸거나 거래처 관리 탭에서 거래처를 추가해 주세요.</p>
      </div>
    `;
    updateSummariesOnly();
    return;
  }

  // Build grouped sections
  const sections = [];
  if (state.groupBy === 'category') {
    CATEGORIES.forEach((cat) => {
      const list = filtered.filter((s) => s.category === cat);
      if (list.length > 0) {
        sections.push({
          title: cat,
          subtitle: `${list.length}개 거래처`,
          accent: cat === '도매상' ? 'bg-teal-600' : cat === '일반약 직거래처' ? 'bg-blue-600' : 'bg-emerald-600',
          suppliers: list
        });
      }
    });
  } else {
    const card15List = filtered.filter((s) => s.method === 'card' && Number(s.payDay) === 15);
    const card27List = filtered.filter((s) => s.method === 'card' && Number(s.payDay) !== 15);
    const cashList = filtered.filter((s) => s.method === 'cash');
    if (card27List.length > 0) {
      sections.push({
        title: '카드 승인 (27일)',
        subtitle: `${card27List.length}개 거래처`,
        accent: 'bg-blue-600',
        suppliers: card27List
      });
    }
    if (card15List.length > 0) {
      sections.push({
        title: '카드 결제 (15일 · 경동사 등)',
        subtitle: `${card15List.length}개 거래처`,
        accent: 'bg-amber-500',
        suppliers: card15List
      });
    }
    if (cashList.length > 0) {
      sections.push({
        title: '현금 송금 (말일)',
        subtitle: `${cashList.length}개 거래처`,
        accent: 'bg-emerald-600',
        suppliers: cashList
      });
    }
  }

  const prevYm = getPrevYearMonth(state.currentMonth);
  const prevRec = state.recordsByMonth[prevYm];

  groupsContainer.innerHTML = sections.map((sec) => {
    const supIds = sec.suppliers.map((s) => s.id).join(',');
    const secSub = sec.suppliers.reduce((acc, s) => acc + (Number(rec.items[s.id]?.amount) || 0), 0);

    const rowsHTML = sec.suppliers.map((sup) => {
      const item = rec.items[sup.id] || { amount: 0, memo: '' };
      const prevAmt = Number(prevRec?.items?.[sup.id]?.amount) || 0;
      const diffStatus = getItemDiffStatus(state.currentMonth, sup.id);
      const badge = getScheduleBadge(sup);
      const schedDate = getScheduledDateStr(state.currentMonth, sup, rec.cardApprovalDate);
      const displayWon = item.amount > 0 ? formatKRW(item.amount) : '';
      const displayMan = wonToManString(item.amount);
      const wonSubText = item.amount > 0 ? `(${displayMan}만원 입력값)` : '';

      const diffBadgeHTML = diffStatus === 'new'
        ? `<span id="diff-badge-${sup.id}" class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">신규</span>`
        : diffStatus === 'modified'
        ? `<span id="diff-badge-${sup.id}" class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">수정됨</span>`
        : `<span id="diff-badge-${sup.id}" class="hidden"></span>`;

      return `
        <div
          class="supplier-row group relative bg-white rounded-xl border ${diffStatus !== 'unchanged' ? 'border-amber-300/90 bg-amber-50/15' : 'border-slate-200/90'} px-3.5 py-2.5 sm:py-3 transition cursor-text"
          onclick="focusSupplierAmount('${sup.id}', event)"
        >
          <div class="flex items-center justify-between gap-2.5 sm:gap-4">
            <!-- Left: Supplier Name + Category + Badges -->
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                  ${escapeHTML(sup.name)}
                </span>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}">
                  ${badge.label}
                </span>
                ${diffBadgeHTML}
              </div>
              <div class="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400 flex-wrap">
                <span>${escapeHTML(sup.category)}</span>
                <span>·</span>
                <span class="tabular-nums">${schedDate}</span>
                ${prevAmt > 0 ? `<span>·</span><span class="text-slate-500 tabular-nums">전월 ${formatKRW(prevAmt)}원</span>` : ''}
              </div>
            </div>

            <!-- Right: Converted Won input with real-time Man-won shorthand support -->
            <div class="flex flex-col items-end gap-0.5 shrink-0 w-40 sm:w-48">
              <div class="flex items-center gap-1 w-full">
                <div class="flex items-center rounded-xl border border-slate-200 bg-slate-50/80 focus-within:border-teal-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/20 px-2.5 py-1 transition flex-1 min-w-0">
                  <input
                    type="text"
                    inputmode="decimal"
                    autocomplete="off"
                    id="amt-input-${sup.id}"
                    data-supplier-input="${sup.id}"
                    value="${displayWon}"
                    placeholder="0"
                    onfocus="handleAmountFocus(this)"
                    onblur="handleAmountBlur('${sup.id}', this)"
                    oninput="handleAmountInput('${sup.id}', this)"
                    onkeydown="handleAmountKeydown(event, '${sup.id}')"
                    class="w-full text-right pr-1 py-0.5 bg-transparent text-base sm:text-lg font-bold tabular-nums text-slate-900 placeholder:text-slate-300 focus:outline-none transition"
                  />
                  <span id="unit-badge-${sup.id}" class="shrink-0 text-xs font-bold text-slate-500 pl-1 select-none whitespace-nowrap min-w-[24px] text-right">원</span>
                </div>
                <button
                  type="button"
                  id="clear-btn-${sup.id}"
                  onclick="clearSupplierAmount('${sup.id}', event)"
                  aria-label="금액 지우기"
                  class="${item.amount > 0 ? 'inline-flex' : 'hidden'} p-1 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <!-- Converted Won Label -->
              <div id="amt-won-${sup.id}" class="text-[11px] font-medium text-slate-400 tabular-nums truncate pr-1">
                ${wonSubText}
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="space-y-2">
        <div class="flex items-center justify-between px-1">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full ${sec.accent}"></span>
            <h2 class="text-sm font-bold text-slate-800">${escapeHTML(sec.title)}</h2>
            <span class="text-xs text-slate-400 font-medium">${escapeHTML(sec.subtitle)}</span>
          </div>
          <span
            data-group-subtotal="true"
            data-supplier-ids="${supIds}"
            class="text-xs sm:text-sm font-bold text-slate-700 tabular-nums"
          >${formatKRW(secSub)}원</span>
        </div>
        <div class="space-y-2">
          ${rowsHTML}
        </div>
      </div>
    `;
  }).join('');

  updateSummariesOnly();
}

/**
 * Scroll the supplier row smoothly to the top of the viewport (below fixed header)
 * so that the mobile on-screen keyboard never obscures the input field.
 */
export function scrollToSupplierTop(element) {
  if (!element) return;
  const row = element.closest('.supplier-row') || element;
  const headerOffset = 115; // Top sticky header + navigation buffer
  const elementPosition = row.getBoundingClientRect().top;
  const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

  window.scrollTo({
    top: Math.max(0, offsetPosition),
    behavior: 'smooth'
  });
}

/**
 * Triggered when clicking anywhere on a supplier row
 */
export function focusSupplierAmount(supplierId, event) {
  if (event && (event.target.tagName === 'INPUT' || event.target.closest('button'))) {
    return;
  }
  const input = document.getElementById(`amt-input-${supplierId}`);
  if (input) {
    input.focus();
  }
}

/**
 * Live Man-won (만원) parsing to Won (원).
 * e.g., 1500 -> 15,000,000원 | 10.53 -> 105,300원
 */
export function handleAmountInput(supplierId, inputEl) {
  // Allow only numbers and single decimal point
  let val = inputEl.value.replace(/[^0-9.]/g, '');
  const parts = val.split('.');
  if (parts.length > 2) {
    val = parts[0] + '.' + parts.slice(1).join('');
  }
  if (inputEl.value !== val) {
    inputEl.value = val;
  }

  const won = parseManToWon(val);

  // Show/hide quick clear button
  const clearBtn = document.getElementById(`clear-btn-${supplierId}`);
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', won === 0);
    clearBtn.classList.toggle('inline-flex', won > 0);
  }

  // Update live converted won display prominently
  const wonEl = document.getElementById(`amt-won-${supplierId}`);
  if (wonEl) {
    wonEl.textContent = won > 0 ? `→ ${formatKRW(won)}원 환산` : '만원 단위 입력 (예: 1500)';
    wonEl.className = won > 0 ? 'text-[11px] font-bold text-teal-700 tabular-nums truncate pr-1' : 'text-[11px] font-medium text-slate-400 tabular-nums truncate pr-1';
  }

  // Persist in state
  const rec = ensureMonthRecord(state.currentMonth);
  if (!rec.items[supplierId]) {
    rec.items[supplierId] = { amount: 0, memo: '' };
  }
  rec.items[supplierId].amount = won;
  persistRecords();
  updateSummariesOnly();

  // Update live '신규' / '수정됨' badge without re-rendering input
  const diffEl = document.getElementById(`diff-badge-${supplierId}`);
  if (diffEl) {
    const status = getItemDiffStatus(state.currentMonth, supplierId);
    if (status === 'new') {
      diffEl.textContent = '신규';
      diffEl.className = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800';
    } else if (status === 'modified') {
      diffEl.textContent = '수정됨';
      diffEl.className = 'px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800';
    } else {
      diffEl.textContent = '';
      diffEl.className = 'hidden';
    }
  }
}

/**
 * Blur: format input value immediately into converted Won currency (e.g. 15,000,000)
 */
export function handleAmountBlur(supplierId, inputEl) {
  if (!inputEl) return;
  const rec = ensureMonthRecord(state.currentMonth);
  const won = Number(rec.items[supplierId]?.amount) || 0;

  // Immediately display as converted Won
  inputEl.value = won > 0 ? formatKRW(won) : '';

  // Reset unit badge to '원'
  const badge = document.getElementById(`unit-badge-${supplierId}`);
  if (badge) {
    badge.textContent = '원';
    badge.className = 'shrink-0 text-xs font-bold text-slate-500 pl-1 select-none whitespace-nowrap min-w-[24px] text-right';
  }

  // Update sub text
  const wonEl = document.getElementById(`amt-won-${supplierId}`);
  if (wonEl) {
    if (won > 0) {
      const manStr = wonToManString(won);
      wonEl.textContent = manStr ? `(${manStr}만원 입력값)` : '';
      wonEl.className = 'text-[11px] font-medium text-slate-400 tabular-nums truncate pr-1';
    } else {
      wonEl.textContent = '';
    }
  }

  // 입력칸 이탈 시 즉시 자동 저장 확정
  autoSaveOnExit();
}

/**
 * Focus: prepare for typing in 만원 shorthand, select text, and scroll to top
 */
export function handleAmountFocus(inputEl) {
  if (!inputEl) return;
  const supplierId = inputEl.dataset.supplierInput;
  const rec = ensureMonthRecord(state.currentMonth);
  const won = Number(rec.items[supplierId]?.amount) || 0;

  // Show shorthand 만원 for convenient re-typing
  inputEl.value = won > 0 ? wonToManString(won) : '';

  // Change badge to indicate 만원 input mode cleanly separated from input text
  const badge = document.getElementById(`unit-badge-${supplierId}`);
  if (badge) {
    badge.textContent = '만원';
    badge.className = 'shrink-0 text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded select-none whitespace-nowrap ml-1';
  }

  const wonEl = document.getElementById(`amt-won-${supplierId}`);
  if (wonEl) {
    wonEl.textContent = won > 0 ? `→ ${formatKRW(won)}원 환산` : '만원 단위 입력 (예: 1500)';
    wonEl.className = 'text-[11px] font-bold text-teal-700 tabular-nums truncate pr-1';
  }

  inputEl.select();

  // Scroll to top immediately and re-check after keyboard shows
  scrollToSupplierTop(inputEl);
  setTimeout(() => {
    scrollToSupplierTop(inputEl);
  }, 250);
}

/**
 * Pressing Enter immediately converts current field to Won and moves to the next supplier
 */
export function handleAmountKeydown(event, supplierId) {
  if (event.key === 'Enter') {
    event.preventDefault();
    const curInput = event.target;
    handleAmountBlur(supplierId, curInput);

    const inputs = Array.from(document.querySelectorAll('[data-supplier-input]'));
    const idx = inputs.findIndex((el) => el.dataset.supplierInput === supplierId);
    if (idx >= 0 && idx < inputs.length - 1) {
      const nextInput = inputs[idx + 1];
      nextInput.focus();
    } else {
      curInput.blur();
      showToast('마지막 거래처까지 입력했습니다. 저장 버튼을 눌러주세요.', 'info');
    }
  }
}

export function clearSupplierAmount(supplierId, event) {
  if (event) event.stopPropagation();
  const input = document.getElementById(`amt-input-${supplierId}`);
  if (input) {
    input.value = '';
    handleAmountInput(supplierId, input);
    handleAmountBlur(supplierId, input);
  }
}

export function confirmClearCurrentMonth() {
  openModal({
    title: `${formatYearMonthKR(state.currentMonth)} 금액 초기화`,
    subtitle: '현재 선택된 월의 입력 금액만 0원으로 초기화합니다.',
    bodyHTML: '<p class="text-slate-600">등록된 거래처 목록과 다른 월의 저장 내역은 유지됩니다. 계속하시겠습니까?</p>',
    actions: [
      { label: '취소', className: 'px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200' },
      {
        label: '초기화',
        className: 'px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700',
        onClick: () => {
          const rec = ensureMonthRecord(state.currentMonth);
          rec.items = {};
          persistRecords();
          renderInputView();
          showToast('현재 월 금액을 초기화했습니다. 저장 버튼을 눌러 확정하세요.', 'info');
        }
      }
    ]
  });
}
