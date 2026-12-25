import { state } from './state.js';
import { renderInputView } from './views/inputView.js';
import { renderSuppliersManageView } from './views/suppliersView.js';
import { renderHistoryView } from './views/historyView.js';
import { renderBackupView } from './views/backupView.js';

export function switchTab(tabName) {
  state.activeTab = tabName;
  ['input', 'suppliers', 'history', 'backup'].forEach((t) => {
    const view = document.getElementById(`view-${t}`);
    if (view) view.classList.toggle('hidden', t !== tabName);
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle('border-teal-600', isActive);
    btn.classList.toggle('text-teal-700', isActive);
    btn.classList.toggle('border-transparent', !isActive);
    btn.classList.toggle('text-slate-500', !isActive);
  });

  const bottomBar = document.getElementById('bottom-action-bar');
  if (bottomBar) {
    bottomBar.classList.toggle('hidden', tabName !== 'input');
  }

  if (tabName === 'input') renderInputView();
  if (tabName === 'suppliers') renderSuppliersManageView();
  if (tabName === 'history') renderHistoryView();
  if (tabName === 'backup') renderBackupView();
}
