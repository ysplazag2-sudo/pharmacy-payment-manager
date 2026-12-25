import * as XLSX from 'xlsx';
import {
  state,
  ensureMonthRecord,
  calculateMonthSummary,
  getRecordedMonthsSortedDesc,
  commitSavedSnapshot
} from './state.js';
import {
  getScheduledDateStr,
  getScheduleBadge,
  formatDateTimeKR,
  copyTextToClipboard,
  showToast
} from './utils.js';
import { renderInputView } from './views/inputView.js';

export function buildExportRows(ym) {
  const rec = ensureMonthRecord(ym);
  return state.suppliers.map((sup) => {
    const item = rec.items[sup.id] || { amount: 0, memo: '' };
    const scheduledDate = getScheduledDateStr(ym, sup, rec.cardApprovalDate);
    return {
      month: ym,
      category: sup.category,
      supplierName: sup.name,
      methodLabel: sup.method === 'card' ? '카드' : '현금',
      scheduledDate,
      amount: Number(item.amount) || 0,
      memo: item.memo || ''
    };
  });
}

/**
 * Save only to the app's local storage (commits newly entered or modified values).
 */
export function handleSaveLocalOnly() {
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  const stats = commitSavedSnapshot();
  renderInputView();
  if (stats.totalChanges > 0) {
    const msgParts = [];
    if (stats.added > 0) msgParts.push(`신규 ${stats.added}건`);
    if (stats.modified > 0) msgParts.push(`수정 ${stats.modified}건`);
    showToast(`${msgParts.join(' · ')}이 앱에 안전하게 저장되었습니다.`, 'success');
  } else {
    showToast('현재 입력값이 최신 상태로 저장되어 있습니다.', 'info');
  }
}

/**
 * Primary Save Action:
 * 1) Commits newly entered or modified values into persistent local storage.
 * 2) Immediately saves a multi-tab Google Sheets compatible file (.xlsx) to phone storage.
 */
export function handlePrimarySave() {
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  const stats = commitSavedSnapshot();
  renderInputView();
  const exportedFile = exportGoogleSheetXLSX(state.currentMonth, true);

  const changeText = stats.totalChanges > 0
    ? `신규 ${stats.added}건 · 수정 ${stats.modified}건 저장 완료`
    : '현재 입력값 저장 확인 완료';

  showToast(`${changeText} · 폰 저장소에 ${exportedFile} 저장됨`, 'success');
}

export function formatNumericRange(ws, startRow, endRow, cols) {
  for (let r = startRow; r <= endRow; r++) {
    cols.forEach((c) => {
      const cellRef = XLSX.utils.encode_cell({ r, c });
      if (ws[cellRef] && typeof ws[cellRef].v === 'number') {
        ws[cellRef].z = '#,##0';
      }
    });
  }
}

/**
 * Generates a multi-tab Google Sheets compatible Excel (.xlsx) file directly to phone storage.
 * Tabs included:
 *  1. 월별 결제 총액 (Monthly totals summary)
 *  2. 거래처별 결제내역 (Cross-month supplier ledger)
 *  3. Individual monthly tabs (e.g., 2026-11, 2026-10...)
 * Falls back seamlessly to UTF-8 CSV if export fails.
 */
export function exportGoogleSheetXLSX(focusMonth = null, silentToast = false) {
  const targetMonth = focusMonth || state.currentMonth;
  const recordedMonths = getRecordedMonthsSortedDesc();
  const allMonths = Array.from(new Set([targetMonth, ...recordedMonths])).sort((a, b) => b.localeCompare(a));

  if (typeof XLSX === 'undefined') {
    exportMonthCSV(targetMonth);
    return `약국결제_${targetMonth}.csv`;
  }

  try {
    const wb = XLSX.utils.book_new();

    // --- TAB 1: 월별 결제 총액 ---
    const monthlyAOA = [
      ['결제월', '카드(27일 승인)', '카드(15일 결제)', '현금(말일 송금)', '월 결제 총액(원)', '입력 거래처 수', '최근 저장일시']
    ];
    let sumCard27 = 0;
    let sumCard15 = 0;
    let sumCash = 0;
    let sumGrand = 0;

    allMonths.forEach((ym) => {
      const s = calculateMonthSummary(ym);
      const rec = state.recordsByMonth[ym];
      sumCard27 += s.card27;
      sumCard15 += s.card15;
      sumCash += s.cash;
      sumGrand += s.total;
      monthlyAOA.push([
        ym,
        s.card27,
        s.card15,
        s.cash,
        s.total,
        s.enteredCount,
        formatDateTimeKR(rec?.lastSavedAt || rec?.updatedAt)
      ]);
    });

    monthlyAOA.push([]);
    monthlyAOA.push(['전체 누적 합계', sumCard27, sumCard15, sumCash, sumGrand, '', '']);

    const wsMonthly = XLSX.utils.aoa_to_sheet(monthlyAOA);
    wsMonthly['!cols'] = [
      { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 18 }
    ];
    formatNumericRange(wsMonthly, 1, monthlyAOA.length - 1, [1, 2, 3, 4]);
    XLSX.utils.book_append_sheet(wb, wsMonthly, '월별 결제 총액');

    // --- TAB 2: 거래처별 결제내역 (월간 크로스탭) ---
    const ascMonths = [...allMonths].reverse();
    const supHeader = ['분류', '거래처명', '결제수단', '결제일', ...ascMonths, '거래처 누적 합계(원)'];
    const supAOA = [supHeader];

    state.suppliers.forEach((sup) => {
      const badge = getScheduleBadge(sup);
      let rowSum = 0;
      const monthVals = ascMonths.map((ym) => {
        const amt = Number(state.recordsByMonth[ym]?.items?.[sup.id]?.amount) || 0;
        rowSum += amt;
        return amt;
      });
      supAOA.push([
        sup.category,
        sup.name,
        sup.method === 'card' ? '카드' : '현금',
        badge.shortLabel,
        ...monthVals,
        rowSum
      ]);
    });

    // Bottom total row per month
    const totalRow = ['합계', '월별 총액', '', ''];
    let grandTotalAll = 0;
    ascMonths.forEach((ym) => {
      const t = calculateMonthSummary(ym).total;
      grandTotalAll += t;
      totalRow.push(t);
    });
    totalRow.push(grandTotalAll);
    supAOA.push([]);
    supAOA.push(totalRow);

    const wsSupplier = XLSX.utils.aoa_to_sheet(supAOA);
    wsSupplier['!cols'] = [
      { wch: 18 }, { wch: 16 }, { wch: 10 }, { wch: 12 },
      ...ascMonths.map(() => ({ wch: 14 })),
      { wch: 18 }
    ];
    const supNumCols = [];
    for (let c = 4; c <= 4 + ascMonths.length; c++) supNumCols.push(c);
    formatNumericRange(wsSupplier, 1, supAOA.length - 1, supNumCols);
    XLSX.utils.book_append_sheet(wb, wsSupplier, '거래처별 결제내역');

    // --- TAB 3+: 각 월별 상세 시트 ---
    const detailMonths = focusMonth ? [focusMonth, ...allMonths.filter((m) => m !== focusMonth)] : allMonths;
    detailMonths.forEach((ym) => {
      const rows = buildExportRows(ym);
      const s = calculateMonthSummary(ym);
      const aoa = [
        ['결제월', '분류', '거래처명', '결제수단', '결제(승인)일', '결제금액(원)', '비고']
      ];
      rows.forEach((r) => {
        aoa.push([r.month, r.category, r.supplierName, r.methodLabel, r.scheduledDate, r.amount, r.memo]);
      });
      aoa.push([]);
      aoa.push([ym, '요약', '카드 (27일 승인)', '카드', '', s.card27, '']);
      aoa.push([ym, '요약', '카드 (15일 결제)', '카드', '', s.card15, '']);
      aoa.push([ym, '요약', '현금 (말일 송금)', '현금', '', s.cash, '']);
      aoa.push([ym, '합계', '총 결제금액', '전체', '', s.total, '']);

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [
        { wch: 11 }, { wch: 18 }, { wch: 16 }, { wch: 10 }, { wch: 14 }, { wch: 16 }, { wch: 16 }
      ];
      formatNumericRange(ws, 1, aoa.length - 1, [5]);
      // Sheet name max 31 chars, avoid invalid chars
      const safeTabName = ym.slice(0, 31);
      XLSX.utils.book_append_sheet(wb, ws, safeTabName);
    });

    const fileName = focusMonth ? `약국결제_${focusMonth}.xlsx` : '약국결제_통합.xlsx';
    XLSX.writeFile(wb, fileName);

    if (!silentToast) {
      showToast(`폰 저장소에 '${fileName}' 파일을 저장했습니다.`, 'success');
    }
    return fileName;
  } catch (err) {
    console.error('XLSX export error:', err);
    exportMonthCSV(targetMonth);
    return `약국결제_${targetMonth}.csv`;
  }
}

export function exportCurrentMonthCSV() {
  exportMonthCSV(state.currentMonth);
}

export function exportMonthCSV(ym) {
  const rows = buildExportRows(ym);
  const s = calculateMonthSummary(ym);
  const headers = ['결제월', '분류', '거래처명', '결제수단', '결제(승인)일', '결제금액(원)', '비고'];

  const csvLines = [headers.join(',')];
  rows.forEach((r) => {
    csvLines.push([
      r.month,
      `"${r.category}"`,
      `"${r.supplierName}"`,
      r.methodLabel,
      r.scheduledDate,
      r.amount,
      `"${r.memo.replace(/"/g, '""')}"`
    ].join(','));
  });

  csvLines.push('');
  csvLines.push(`${ym},요약,카드(27일 승인),카드,,${s.card27},`);
  csvLines.push(`${ym},요약,카드(15일 결제),카드,,${s.card15},`);
  csvLines.push(`${ym},요약,현금(말일 송금),현금,,${s.cash},`);
  csvLines.push(`${ym},합계,총 결제금액,전체,,${s.total},`);

  // Add UTF-8 BOM so Excel and Google Sheets open Korean perfectly
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `약국결제_${ym}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast(`약국결제_${ym}.csv 파일을 다운로드했습니다.`, 'success');
}

export function exportAllHistoryCSV() {
  const months = Object.keys(state.recordsByMonth).sort();
  const headers = ['결제월', '분류', '거래처명', '결제수단', '결제(승인)일', '결제금액(원)', '비고'];
  const csvLines = [headers.join(',')];

  let count = 0;
  months.forEach((ym) => {
    const s = calculateMonthSummary(ym);
    if (s.total === 0) return;
    buildExportRows(ym).forEach((r) => {
      if (r.amount === 0) return;
      count++;
      csvLines.push([
        r.month,
        `"${r.category}"`,
        `"${r.supplierName}"`,
        r.methodLabel,
        r.scheduledDate,
        r.amount,
        `"${r.memo.replace(/"/g, '""')}"`
      ].join(','));
    });
  });

  if (count === 0) {
    showToast('내보낼 결제 내역이 없습니다.', 'info');
    return;
  }

  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = '약국결제_전체내역.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('전체 기간 약국결제 CSV를 다운로드했습니다.', 'success');
}

export function copyCurrentMonthTSV() {
  const rows = buildExportRows(state.currentMonth);
  const s = calculateMonthSummary(state.currentMonth);
  const headers = ['결제월', '분류', '거래처명', '결제수단', '결제(승인)일', '결제금액(원)'];
  const lines = [headers.join('\t')];
  rows.forEach((r) => {
    lines.push([r.month, r.category, r.supplierName, r.methodLabel, r.scheduledDate, r.amount].join('\t'));
  });
  lines.push(['', '', '', '', '', '']);
  lines.push([state.currentMonth, '요약', '카드 (27일 승인)', '카드', '', s.card27].join('\t'));
  lines.push([state.currentMonth, '요약', '카드 (15일 결제)', '카드', '', s.card15].join('\t'));
  lines.push([state.currentMonth, '요약', '현금 (말일 송금)', '현금', '', s.cash].join('\t'));
  lines.push([state.currentMonth, '합계', '총 결제금액', '전체', '', s.total].join('\t'));

  copyTextToClipboard(lines.join('\n'), '구글시트에 바로 붙여넣기 할 수 있도록 복사했습니다.');
}
