import {
  state,
  calculateMonthSummary,
  getRecordedMonthsSortedDesc,
  persistSuppliers,
  persistPrefs,
  commitSavedSnapshot
} from '../state.js';
import { formatDateTimeKR, formatKRW, showToast, openModal } from '../utils.js';

export function renderBackupView() {
  const months = getRecordedMonthsSortedDesc();
  let grandTotal = 0;
  let latestSave = null;
  months.forEach((ym) => {
    grandTotal += calculateMonthSummary(ym).total;
    const ts = state.recordsByMonth[ym]?.lastSavedAt || state.recordsByMonth[ym]?.updatedAt;
    if (ts && (!latestSave || ts > latestSave)) latestSave = ts;
  });

  document.getElementById('backup-stats-box').innerHTML = `
    <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
      <div class="text-[11px] text-slate-500">등록 거래처</div>
      <div class="text-sm font-bold text-slate-900 mt-0.5">${state.suppliers.length}곳</div>
    </div>
    <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
      <div class="text-[11px] text-slate-500">저장된 월</div>
      <div class="text-sm font-bold text-slate-900 mt-0.5">${months.length}개월</div>
    </div>
    <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
      <div class="text-[11px] text-slate-500">누적 합계</div>
      <div class="text-sm font-bold text-teal-700 tabular-nums mt-0.5 truncate">${formatKRW(grandTotal)}원</div>
    </div>
    <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
      <div class="text-[11px] text-slate-500">최근 저장</div>
      <div class="text-xs font-bold text-slate-800 mt-1 truncate">${latestSave ? formatDateTimeKR(latestSave) : '기록 없음'}</div>
    </div>
  `;
}

export function exportBackupJSON() {
  commitSavedSnapshot();
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const payload = {
    app: '약국결제관리',
    version: 2,
    exportedAt: now.toISOString(),
    currentMonth: state.currentMonth,
    suppliers: state.suppliers,
    recordsByMonth: state.recordsByMonth,
    prefs: { groupBy: state.groupBy, lastMonth: state.currentMonth }
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `약국결제_백업_${ymd}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast(`백업 파일(약국결제_백업_${ymd}.json)을 저장했습니다.`, 'success');
}

export function triggerBackupImport() {
  const input = document.getElementById('backup-file-input');
  input.value = '';
  input.click();
}

export function handleBackupFileSelect(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || !Array.isArray(parsed.suppliers) || typeof parsed.recordsByMonth !== 'object') {
        throw new Error('올바른 약국결제 백업(.json) 파일이 아닙니다.');
      }

      const monthKeys = Object.keys(parsed.recordsByMonth).filter((ym) => {
        const items = parsed.recordsByMonth[ym]?.items || {};
        return Object.values(items).some((it) => Number(it?.amount) > 0);
      }).sort();

      openModal({
        title: '백업 데이터 불러오기 확인',
        subtitle: `백업 일시: ${formatDateTimeKR(parsed.exportedAt)}`,
        bodyHTML: `
          <div class="space-y-3 text-xs sm:text-sm text-slate-600">
            <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
              <div>• 포함된 거래처: <strong class="text-slate-900">${parsed.suppliers.length}곳</strong></div>
              <div>• 기록된 결제월: <strong class="text-slate-900">${monthKeys.length}개월</strong> ${monthKeys.length > 0 ? `(${monthKeys[0]} ~ ${monthKeys[monthKeys.length - 1]})` : ''}</div>
            </div>
            <p class="leading-relaxed">
              <strong>병합 복원</strong>은 현재 기기의 기록을 유지하면서 백업 데이터를 합치며, <strong>전체 덮어쓰기</strong>는 새 휴대폰으로 옮길 때 백업 파일 내용으로 완전히 교체합니다.
            </p>
          </div>
        `,
        actions: [
          { label: '취소', className: 'px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200' },
          {
            label: '병합 복원',
            className: 'px-3.5 py-2 rounded-xl text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100',
            onClick: () => applyBackupData(parsed, 'merge')
          },
          {
            label: '전체 덮어쓰기',
            className: 'px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white hover:bg-teal-700',
            onClick: () => applyBackupData(parsed, 'replace')
          }
        ]
      });
    } catch (err) {
      console.error('Backup parse error:', err);
      showToast(err.message || '백업 파일을 읽을 수 없습니다.', 'error');
    }
  };
  reader.readAsText(file, 'utf-8');
}

export function applyBackupData(parsed, mode) {
  if (mode === 'replace') {
    state.suppliers = parsed.suppliers;
    state.recordsByMonth = parsed.recordsByMonth;
    if (parsed.currentMonth) state.currentMonth = parsed.currentMonth;
  } else {
    // Merge suppliers by id
    const existingIds = new Set(state.suppliers.map((s) => s.id));
    parsed.suppliers.forEach((s) => {
      if (!existingIds.has(s.id)) {
        state.suppliers.push(s);
      }
    });
    // Merge monthly records
    Object.keys(parsed.recordsByMonth).forEach((ym) => {
      if (!state.recordsByMonth[ym]) {
        state.recordsByMonth[ym] = parsed.recordsByMonth[ym];
      } else {
        const target = state.recordsByMonth[ym];
        const src = parsed.recordsByMonth[ym];
        target.items = { ...(src.items || {}), ...(target.items || {}) };
        // If incoming has non-zero values where current is 0, keep incoming
        Object.keys(src.items || {}).forEach((supId) => {
          if ((Number(target.items[supId]?.amount) || 0) === 0 && (Number(src.items[supId]?.amount) || 0) > 0) {
            target.items[supId] = src.items[supId];
          }
        });
      }
    });
  }

  persistSuppliers();
  persistPrefs();
  commitSavedSnapshot();
  document.getElementById('tab-supplier-count').textContent = state.suppliers.length;
  renderBackupView();
  showToast(mode === 'replace' ? '백업 데이터로 전체 복원을 완료했습니다!' : '기존 데이터와 백업 데이터를 병합했습니다!', 'success');
}
