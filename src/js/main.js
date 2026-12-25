import '../styles/main.css';

import { loadState, updateSaveStatusUI, autoSaveOnExit } from './state.js';
import { closeModal } from './utils.js';
import { switchTab } from './navigation.js';
import {
  handleMonthChange,
  shiftMonth,
  handleApprovalDateChange,
  setFilter,
  setGroupBy,
  focusSupplierAmount,
  handleAmountInput,
  handleAmountBlur,
  handleAmountFocus,
  handleAmountKeydown,
  clearSupplierAmount,
  confirmClearCurrentMonth
} from './views/inputView.js';
import {
  selectSupplierMethod,
  handleSaveSupplier,
  startEditSupplier,
  resetSupplierEditor,
  quickToggleSupplierMethod,
  confirmDeleteSupplier,
  confirmResetSuppliers
} from './views/suppliersView.js';
import {
  setHistorySubTab,
  setSupplierHistoryCategory,
  handleSupplierHistorySearch,
  handleSupplierSelect,
  toggleSupplierHistoryExpand,
  loadMonthAndEdit
} from './views/historyView.js';
import {
  exportBackupJSON,
  triggerBackupImport,
  handleBackupFileSelect
} from './views/backupView.js';
import {
  handleSaveLocalOnly,
  handlePrimarySave,
  exportGoogleSheetXLSX,
  exportCurrentMonthCSV,
  exportAllHistoryCSV,
  copyCurrentMonthTSV
} from './export.js';
import {
  initInstallPromptListener,
  updateStandaloneUI,
  handleInstallButtonClick,
  triggerInstallOrShowGuide,
  registerPwaServiceWorker
} from './pwa.js';

// Expose handlers globally for inline HTML event attributes
Object.assign(window, {
  // Navigation & Modal
  switchTab,
  closeModal,
  // Input View
  handleMonthChange,
  shiftMonth,
  handleApprovalDateChange,
  setFilter,
  setGroupBy,
  focusSupplierAmount,
  handleAmountInput,
  handleAmountBlur,
  handleAmountFocus,
  handleAmountKeydown,
  clearSupplierAmount,
  confirmClearCurrentMonth,
  // Suppliers View
  selectSupplierMethod,
  handleSaveSupplier,
  startEditSupplier,
  resetSupplierEditor,
  quickToggleSupplierMethod,
  confirmDeleteSupplier,
  confirmResetSuppliers,
  // History View
  setHistorySubTab,
  setSupplierHistoryCategory,
  handleSupplierHistorySearch,
  handleSupplierSelect,
  toggleSupplierHistoryExpand,
  loadMonthAndEdit,
  // Backup View
  exportBackupJSON,
  triggerBackupImport,
  handleBackupFileSelect,
  // Export & Save
  handleSaveLocalOnly,
  handlePrimarySave,
  exportGoogleSheetXLSX,
  exportCurrentMonthCSV,
  exportAllHistoryCSV,
  copyCurrentMonthTSV,
  // PWA
  handleInstallButtonClick,
  triggerInstallOrShowGuide
});

// Register beforeinstallprompt listener as early as possible
initInstallPromptListener();

function initApp() {
  loadState();
  selectSupplierMethod('card');
  updateSaveStatusUI();
  updateStandaloneUI();
  registerPwaServiceWorker();
  switchTab('input');

  // Prevent link bounces outside standalone iOS container
  if (('standalone' in window.navigator) && window.navigator.standalone) {
    document.addEventListener('click', (event) => {
      let node = event.target;
      while (node && node.nodeName !== 'A' && node.nodeName !== 'HTML') {
        node = node.parentNode;
      }
      if (node && node.nodeName === 'A' && node.href && !node.target) {
        if (node.href.indexOf(document.location.host) !== -1) {
          event.preventDefault();
          document.location.href = node.href;
        }
      }
    }, false);
  }

  // Close modal on backdrop click
  const modalBackdrop = document.getElementById('custom-modal-backdrop');
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target.id === 'custom-modal-backdrop') closeModal();
    });
  }

  // 앱 종료, 홈 화면 나가기, 다른 앱 전환, 화면 꺼짐 시 자동 저장
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      autoSaveOnExit();
    } else if (document.visibilityState === 'visible') {
      updateSaveStatusUI();
      updateStandaloneUI();
    }
  });
  window.addEventListener('pagehide', autoSaveOnExit);
  window.addEventListener('beforeunload', autoSaveOnExit);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
