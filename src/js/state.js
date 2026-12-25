import { STORAGE_KEYS, DEFAULT_SUPPLIERS } from './constants.js';
import { getTodayYearMonth, getDefaultApprovalDate, formatKRW, showToast } from './utils.js';

/**
 * Application State
 */
export const state = {
  activeTab: 'input',
  currentMonth: getTodayYearMonth(),
  filterType: 'all', // 'all' | category | 'card27' | 'card15' | 'cash'
  groupBy: 'category', // 'category' | 'schedule'
  historySubTab: 'monthly', // 'monthly' | 'supplier'
  supplierHistoryCat: 'all',
  supplierHistorySearch: '',
  supplierHistorySelected: 'all', // 'all' | supplierId
  expandedSuppliers: {},
  suppliers: [],
  recordsByMonth: {},
  savedSnapshot: {}
};

export function ensureMonthRecord(ym) {
  if (!state.recordsByMonth[ym]) {
    state.recordsByMonth[ym] = {
      cardApprovalDate: getDefaultApprovalDate(ym),
      items: {},
      updatedAt: null,
      lastSavedAt: null
    };
  }
  if (!state.recordsByMonth[ym].cardApprovalDate) {
    state.recordsByMonth[ym].cardApprovalDate = getDefaultApprovalDate(ym);
  }
  return state.recordsByMonth[ym];
}

/**
 * Compare a single supplier item against the last saved snapshot.
 * Returns 'new' | 'modified' | 'unchanged'.
 */
export function getItemDiffStatus(ym, supplierId) {
  const curItem = state.recordsByMonth[ym]?.items?.[supplierId] || { amount: 0 };
  const savedItem = state.savedSnapshot[ym]?.items?.[supplierId] || { amount: 0 };
  const curAmt = Number(curItem.amount) || 0;
  const savedAmt = Number(savedItem.amount) || 0;

  if (curAmt === savedAmt) return 'unchanged';
  if (savedAmt === 0 && curAmt > 0) return 'new';
  return 'modified';
}

/**
 * Returns count of newly entered and modified items for a specific month.
 */
export function getMonthChangeStats(ym) {
  let added = 0;
  let modified = 0;
  const curRec = state.recordsByMonth[ym];
  const savedRec = state.savedSnapshot[ym];

  const supplierIds = new Set([
    ...state.suppliers.map((s) => s.id),
    ...Object.keys(curRec?.items || {}),
    ...Object.keys(savedRec?.items || {})
  ]);

  supplierIds.forEach((id) => {
    const status = getItemDiffStatus(ym, id);
    if (status === 'new') added++;
    else if (status === 'modified') modified++;
  });

  const dateChanged = Boolean(
    curRec && savedRec && curRec.cardApprovalDate !== savedRec.cardApprovalDate
  );
  if (dateChanged && added === 0 && modified === 0) {
    modified = 1;
  }

  return { added, modified, totalChanges: added + modified };
}

export function getAllUnsavedChanges() {
  const allMonths = new Set([
    ...Object.keys(state.recordsByMonth),
    ...Object.keys(state.savedSnapshot)
  ]);
  let added = 0;
  let modified = 0;
  allMonths.forEach((ym) => {
    const st = getMonthChangeStats(ym);
    added += st.added;
    modified += st.modified;
  });
  return { added, modified, totalChanges: added + modified };
}

export function calculateMonthSummary(ym) {
  const rec = ensureMonthRecord(ym);
  let total = 0;
  let card27 = 0;
  let card15 = 0;
  let cash = 0;
  let enteredCount = 0;

  state.suppliers.forEach((sup) => {
    const item = rec.items[sup.id];
    const amt = item ? Number(item.amount) || 0 : 0;
    if (amt > 0) enteredCount++;
    total += amt;

    if (sup.method === 'cash') {
      cash += amt;
    } else if (Number(sup.payDay) === 15) {
      card15 += amt;
    } else {
      card27 += amt;
    }
  });

  return { total, card27, card15, cash, enteredCount };
}

export function getRecordedMonthsSortedDesc() {
  return Object.keys(state.recordsByMonth)
    .filter((ym) => calculateMonthSummary(ym).total > 0)
    .sort((a, b) => b.localeCompare(a));
}

export function loadState() {
  try {
    const savedSuppliers = localStorage.getItem(STORAGE_KEYS.SUPPLIERS);
    state.suppliers = savedSuppliers ? JSON.parse(savedSuppliers) : structuredClone(DEFAULT_SUPPLIERS);
    if (!Array.isArray(state.suppliers) || state.suppliers.length === 0) {
      state.suppliers = structuredClone(DEFAULT_SUPPLIERS);
    } else {
      // 기존 사용자 저장소에도 '진양제약'이 없으면 자동으로 반영
      if (!state.suppliers.some((s) => s.name === '진양제약' || s.id === 'sup_jinyang')) {
        state.suppliers.push({
          id: 'sup_jinyang',
          name: '진양제약',
          category: '일반약 직거래처',
          method: 'card',
          payDay: 27
        });
        localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(state.suppliers));
      }
    }
  } catch (e) {
    console.error('Failed to load suppliers:', e);
    state.suppliers = structuredClone(DEFAULT_SUPPLIERS);
  }

  try {
    const savedRecords = localStorage.getItem(STORAGE_KEYS.RECORDS);
    state.recordsByMonth = savedRecords ? JSON.parse(savedRecords) : {};
  } catch (e) {
    console.error('Failed to load records:', e);
    state.recordsByMonth = {};
  }

  try {
    const snap = localStorage.getItem(STORAGE_KEYS.SAVED_SNAPSHOT);
    state.savedSnapshot = snap ? JSON.parse(snap) : structuredClone(state.recordsByMonth);
  } catch (e) {
    state.savedSnapshot = structuredClone(state.recordsByMonth);
  }

  try {
    const prefs = JSON.parse(localStorage.getItem(STORAGE_KEYS.PREFS) || '{}');
    if (prefs.groupBy) state.groupBy = prefs.groupBy;
    if (prefs.lastMonth && /^\d{4}-\d{2}$/.test(prefs.lastMonth)) {
      state.currentMonth = prefs.lastMonth;
    }
  } catch (e) {
    console.error('Failed to load prefs:', e);
  }

  ensureMonthRecord(state.currentMonth);
}

export function persistPrefs() {
  try {
    localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify({
      groupBy: state.groupBy,
      lastMonth: state.currentMonth
    }));
  } catch (e) {}
}

export function persistSuppliers() {
  try {
    localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(state.suppliers));
  } catch (e) {
    showToast('거래처 저장 중 오류가 발생했습니다.', 'error');
  }
}

/**
 * Persists live draft edits so previously entered values are never lost even if app closes.
 */
export function persistRecords(silent = false) {
  try {
    const rec = ensureMonthRecord(state.currentMonth);
    rec.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(state.recordsByMonth));
    updateSaveStatusUI();
    if (!silent) {
      const indicator = document.getElementById('autosave-indicator');
      if (indicator) {
        const changes = getMonthChangeStats(state.currentMonth);
        if (changes.totalChanges > 0) {
          indicator.textContent = `변경 ${changes.totalChanges}건 (저장 대기)`;
        } else {
          indicator.textContent = '최신 저장 상태';
        }
      }
    }
  } catch (e) {
    console.error('Failed to persist records:', e);
  }
}

/**
 * Commits all newly entered or modified values as the saved baseline snapshot.
 */
export function commitSavedSnapshot() {
  const stats = getAllUnsavedChanges();
  const nowIso = new Date().toISOString();
  const rec = ensureMonthRecord(state.currentMonth);
  rec.lastSavedAt = nowIso;
  rec.updatedAt = nowIso;

  state.savedSnapshot = structuredClone(state.recordsByMonth);
  try {
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(state.recordsByMonth));
    localStorage.setItem(STORAGE_KEYS.SAVED_SNAPSHOT, JSON.stringify(state.savedSnapshot));
  } catch (e) {
    console.error('Failed to commit saved snapshot:', e);
  }
  updateSaveStatusUI();
  return stats;
}

export function updateSaveStatusUI() {
  const dot = document.getElementById('header-save-dot');
  const text = document.getElementById('header-save-text');
  const badge = document.getElementById('header-save-badge');
  const bottomBadge = document.getElementById('bottom-unsaved-badge');

  if (!dot || !text || !badge) return;

  const allChanges = getAllUnsavedChanges();
  if (allChanges.totalChanges > 0) {
    dot.className = 'w-2 h-2 rounded-full bg-amber-500 animate-pulse';
    text.textContent = `수정 ${allChanges.totalChanges}건`;
    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition shrink-0';
    if (bottomBadge) {
      const parts = [];
      if (allChanges.added > 0) parts.push(`신규 ${allChanges.added}`);
      if (allChanges.modified > 0) parts.push(`수정 ${allChanges.modified}`);
      bottomBadge.textContent = parts.join(' · ');
      bottomBadge.classList.remove('hidden');
    }
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
    text.textContent = '자동 저장됨';
    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition shrink-0';
    if (bottomBadge) bottomBadge.classList.add('hidden');
  }
}

/**
 * Automatic save when leaving the app (backgrounding, switching apps, closing tab/browser)
 */
export function autoSaveOnExit() {
  // 1. 입력 중인 칸이 있다면 먼저 원 단위 환산 및 포커스 해제 처리
  const activeEl = document.activeElement;
  if (activeEl && activeEl.dataset && activeEl.dataset.supplierInput) {
    const supId = activeEl.dataset.supplierInput;
    const rec = ensureMonthRecord(state.currentMonth);
    const won = Number(rec.items[supId]?.amount) || 0;
    activeEl.value = won > 0 ? formatKRW(won) : '';
  }

  // 2. 최신 입력 상태를 확정 스냅샷으로 영구 저장
  const rec = ensureMonthRecord(state.currentMonth);
  rec.lastSavedAt = new Date().toISOString();
  rec.updatedAt = rec.lastSavedAt;
  commitSavedSnapshot();
}
