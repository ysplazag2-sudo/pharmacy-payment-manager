/**
 * Utility Functions (Dates, Currency, Badges, HTML escaping, Clipboard, Toast, Modal)
 */
export function getTodayYearMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getLastDayOfMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function formatYearMonthKR(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  return `${y}년 ${parseInt(m, 10)}월`;
}

export function getPrevYearMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatDateTimeKR(isoStr) {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '-';
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${mo}-${da} ${hh}:${mm}`;
}

export function formatKRW(num) {
  const n = Number(num) || 0;
  return n.toLocaleString('ko-KR');
}

export function parseKRW(str) {
  if (typeof str === 'number') return Math.max(0, Math.floor(str));
  const digits = String(str || '').replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function getDefaultApprovalDate(ym) {
  return `${ym}-27`;
}

/**
 * Returns the scheduled payment/approval date string for a supplier in a given month.
 */
export function getScheduledDateStr(ym, supplier, cardApprovalDate) {
  const lastDay = getLastDayOfMonth(ym);
  if (supplier.method === 'cash') {
    if (supplier.payDay === 'last') {
      return `${ym}-${String(lastDay).padStart(2, '0')}`;
    }
    const day = Math.min(Number(supplier.payDay) || lastDay, lastDay);
    return `${ym}-${String(day).padStart(2, '0')}`;
  }
  // Card payment
  if (Number(supplier.payDay) === 27 && cardApprovalDate) {
    return cardApprovalDate;
  }
  if (supplier.payDay === 'last') {
    return `${ym}-${String(lastDay).padStart(2, '0')}`;
  }
  const day = Math.min(Number(supplier.payDay) || 27, lastDay);
  return `${ym}-${String(day).padStart(2, '0')}`;
}

/**
 * Returns human-friendly payment badge info for a supplier.
 */
export function getScheduleBadge(supplier) {
  if (supplier.method === 'cash') {
    const dayText = supplier.payDay === 'last' ? '말일 송금' : `${supplier.payDay}일 송금`;
    return {
      key: 'cash',
      label: `현금 · ${dayText}`,
      shortLabel: dayText,
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }
  if (Number(supplier.payDay) === 15) {
    return {
      key: 'card15',
      label: '카드 · 15일 결제',
      shortLabel: '카드 15일',
      cls: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  }
  const dayText = supplier.payDay === 'last' ? '말일 결제' : `${supplier.payDay}일 승인`;
  return {
    key: Number(supplier.payDay) === 27 ? 'card27' : 'cardOther',
    label: `카드 · ${dayText}`,
    shortLabel: `카드 ${supplier.payDay}일`,
    cls: 'bg-blue-50 text-blue-700 border-blue-200'
  };
}

/**
 * Convert won (원) to human readable Man-won (만원) input string.
 * e.g., 15000000 -> "1500", 105300 -> "10.53", 0 -> ""
 */
export function wonToManString(won) {
  const n = Number(won) || 0;
  if (n === 0) return '';
  const man = n / 10000;
  // Remove floating point inaccuracies like 10.530000000000001
  return String(Number(man.toFixed(4)));
}

/**
 * Convert user typed string (만원) to won (원 integer).
 * e.g., "1500" -> 15000000, "10.53" -> 105300
 */
export function parseManToWon(str) {
  if (!str) return 0;
  const cleaned = String(str).replace(/[^0-9.]/g, '');
  const num = parseFloat(cleaned);
  if (isNaN(num) || num <= 0) return 0;
  return Math.round(num * 10000);
}

export function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Copy text safely inside iframes using document.execCommand('copy').
 */
export function copyTextToClipboard(text, successMsg) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) {
      showToast(successMsg || '클립보드에 복사되었습니다.', 'success');
    } else {
      showToast('복사에 실패했습니다. 직접 선택해 복사해 주세요.', 'error');
    }
  } catch (err) {
    console.error('Copy error:', err);
    showToast('복사 중 오류가 발생했습니다.', 'error');
  }
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  const bgClass = type === 'success' ? 'bg-emerald-600 text-white shadow-emerald-200'
    : type === 'error' ? 'bg-rose-600 text-white shadow-rose-200'
    : 'bg-slate-900 text-white shadow-slate-200';

  toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg transition-all duration-300 transform -translate-y-2 opacity-0 ${bgClass}`;
  toast.textContent = message;
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove('-translate-y-2', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');
  });

  setTimeout(() => {
    toast.classList.remove('translate-y-0', 'opacity-100');
    toast.classList.add('-translate-y-2', 'opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 2600);
}

export function openModal({ title, subtitle, bodyHTML, actions }) {
  const backdrop = document.getElementById('custom-modal-backdrop');
  document.getElementById('modal-title').textContent = title || '안내';
  document.getElementById('modal-subtitle').textContent = subtitle || '';
  document.getElementById('modal-body').innerHTML = bodyHTML || '';

  const actionsContainer = document.getElementById('modal-actions');
  actionsContainer.innerHTML = '';

  (actions || []).forEach((act) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = act.className || 'px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700';
    btn.textContent = act.label;
    btn.onclick = () => {
      if (act.onClick) act.onClick();
      closeModal();
    };
    actionsContainer.appendChild(btn);
  });

  backdrop.classList.remove('hidden');
}

export function closeModal() {
  const backdrop = document.getElementById('custom-modal-backdrop');
  if (backdrop) backdrop.classList.add('hidden');
}
