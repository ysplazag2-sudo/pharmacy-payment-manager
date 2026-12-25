import { DEFAULT_SUPPLIERS } from '../constants.js';
import { state, persistSuppliers } from '../state.js';
import { getScheduleBadge, escapeHTML, showToast, openModal } from '../utils.js';

export function selectSupplierMethod(method) {
  document.getElementById('new-supplier-method').value = method;
  const cardBtn = document.getElementById('method-btn-card');
  const cashBtn = document.getElementById('method-btn-cash');

  if (method === 'card') {
    cardBtn.className = 'py-2 rounded-lg text-xs font-bold bg-blue-600 text-white shadow-xs transition';
    cashBtn.className = 'py-2 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-800 transition';
  } else {
    cashBtn.className = 'py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white shadow-xs transition';
    cardBtn.className = 'py-2 rounded-lg text-xs font-bold text-slate-500 hover:text-slate-800 transition';
  }

  populatePayDayOptions(method);
}

export function populatePayDayOptions(method, selectedValue = null) {
  const select = document.getElementById('new-supplier-payday');
  if (method === 'cash') {
    select.innerHTML = `
      <option value="last">말일 송금 (기본)</option>
      <option value="25">매월 25일</option>
      <option value="27">매월 27일</option>
      <option value="15">매월 15일</option>
      <option value="10">매월 10일</option>
      <option value="5">매월 5일</option>
    `;
    select.value = selectedValue ? String(selectedValue) : 'last';
  } else {
    select.innerHTML = `
      <option value="27">매월 27일 승인 (기본)</option>
      <option value="15">매월 15일 결제 (경동사 등)</option>
      <option value="25">매월 25일</option>
      <option value="20">매월 20일</option>
      <option value="10">매월 10일</option>
      <option value="last">말일 결제</option>
    `;
    select.value = selectedValue ? String(selectedValue) : '27';
  }
}

export function handleSaveSupplier(event) {
  event.preventDefault();
  const editId = document.getElementById('edit-supplier-id').value.trim();
  const name = document.getElementById('new-supplier-name').value.trim();
  const category = document.getElementById('new-supplier-category').value;
  const method = document.getElementById('new-supplier-method').value;
  const rawPayDay = document.getElementById('new-supplier-payday').value;
  const payDay = rawPayDay === 'last' ? 'last' : parseInt(rawPayDay, 10);

  if (!name) {
    showToast('거래처명을 입력해 주세요.', 'error');
    return;
  }

  if (editId) {
    const idx = state.suppliers.findIndex((s) => s.id === editId);
    if (idx >= 0) {
      state.suppliers[idx] = { ...state.suppliers[idx], name, category, method, payDay };
      showToast(`'${name}' 거래처 정보를 수정했습니다.`, 'success');
    }
  } else {
    const newSup = {
      id: 'sup_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name,
      category,
      method,
      payDay
    };
    state.suppliers.push(newSup);
    showToast(`'${name}' 거래처를 추가했습니다.`, 'success');
  }

  persistSuppliers();
  resetSupplierEditor();
  renderSuppliersManageView();
  document.getElementById('tab-supplier-count').textContent = state.suppliers.length;
  const countEl = document.getElementById('supplier-manage-count');
  if (countEl) countEl.textContent = state.suppliers.length;
}

export function startEditSupplier(supplierId) {
  const sup = state.suppliers.find((s) => s.id === supplierId);
  if (!sup) return;
  document.getElementById('edit-supplier-id').value = sup.id;
  document.getElementById('new-supplier-name').value = sup.name;
  document.getElementById('new-supplier-category').value = sup.category;
  selectSupplierMethod(sup.method);
  populatePayDayOptions(sup.method, sup.payDay);

  document.getElementById('supplier-form-title').textContent = `거래처 수정: ${sup.name}`;
  document.getElementById('save-supplier-submit-btn').textContent = '수정 내용 저장';
  document.getElementById('cancel-edit-supplier-btn').classList.remove('hidden');
  document.getElementById('new-supplier-name').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function resetSupplierEditor() {
  document.getElementById('edit-supplier-id').value = '';
  document.getElementById('new-supplier-name').value = '';
  document.getElementById('new-supplier-category').value = '도매상';
  selectSupplierMethod('card');
  document.getElementById('supplier-form-title').textContent = '새 거래처 추가';
  document.getElementById('save-supplier-submit-btn').textContent = '+ 거래처 추가';
  document.getElementById('cancel-edit-supplier-btn').classList.add('hidden');
}

export function quickToggleSupplierMethod(supplierId) {
  const sup = state.suppliers.find((s) => s.id === supplierId);
  if (!sup) return;
  if (sup.method === 'card') {
    sup.method = 'cash';
    sup.payDay = 'last';
  } else {
    sup.method = 'card';
    sup.payDay = sup.name === '경동사' ? 15 : 27;
  }
  persistSuppliers();
  renderSuppliersManageView();
  showToast(`${sup.name}: ${sup.method === 'card' ? `카드(${sup.payDay}일)` : '현금(말일)'}로 변경됨`, 'info');
}

export function confirmDeleteSupplier(supplierId) {
  const sup = state.suppliers.find((s) => s.id === supplierId);
  if (!sup) return;
  openModal({
    title: '거래처 삭제',
    subtitle: sup.name,
    bodyHTML: `<p class="text-slate-600"><strong>${escapeHTML(sup.name)}</strong> 거래처를 목록에서 삭제하시겠습니까?</p>`,
    actions: [
      { label: '취소', className: 'px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200' },
      {
        label: '삭제',
        className: 'px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700',
        onClick: () => {
          state.suppliers = state.suppliers.filter((s) => s.id !== supplierId);
          persistSuppliers();
          renderSuppliersManageView();
          document.getElementById('tab-supplier-count').textContent = state.suppliers.length;
          const countEl = document.getElementById('supplier-manage-count');
          if (countEl) countEl.textContent = state.suppliers.length;
          showToast(`'${sup.name}' 거래처를 삭제했습니다.`, 'info');
        }
      }
    ]
  });
}

export function confirmResetSuppliers() {
  openModal({
    title: '기본 거래처 14곳 복원',
    subtitle: '초기 설정된 도매상·직거래처·부외품 목록으로 되돌립니다.',
    bodyHTML: '<p class="text-slate-600">직접 추가하거나 수정한 거래처 설정이 기본 14개 거래처(진양제약 포함)로 초기화됩니다.</p>',
    actions: [
      { label: '취소', className: 'px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200' },
      {
        label: '기본목록 복원',
        className: 'px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 text-white hover:bg-teal-700',
        onClick: () => {
          state.suppliers = structuredClone(DEFAULT_SUPPLIERS);
          persistSuppliers();
          renderSuppliersManageView();
          document.getElementById('tab-supplier-count').textContent = state.suppliers.length;
          const countEl = document.getElementById('supplier-manage-count');
          if (countEl) countEl.textContent = state.suppliers.length;
          showToast('기본 거래처 목록을 복원했습니다.', 'success');
        }
      }
    ]
  });
}

export function renderSuppliersManageView() {
  const listEl = document.getElementById('supplier-manage-list');
  const countEl = document.getElementById('supplier-manage-count');
  if (countEl) countEl.textContent = state.suppliers.length;
  if (state.suppliers.length === 0) {
    listEl.innerHTML = '<div class="p-8 text-center text-sm text-slate-500">등록된 거래처가 없습니다. 위 폼에서 거래처를 추가해 주세요.</div>';
    return;
  }

  listEl.innerHTML = state.suppliers.map((sup) => {
    const badge = getScheduleBadge(sup);
    return `
      <div class="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition">
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-sm font-bold text-slate-900">${escapeHTML(sup.name)}</span>
            <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">${escapeHTML(sup.category)}</span>
          </div>
          <div class="mt-1">
            <button
              type="button"
              onclick="quickToggleSupplierMethod('${sup.id}')"
              title="클릭하여 카드/현금 전환"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition hover:opacity-80 ${badge.cls}"
            >
              <span>${badge.label}</span>
              <svg class="w-3 h-3 opacity-60" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
            </button>
          </div>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onclick="startEditSupplier('${sup.id}')"
            class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
          >수정</button>
          <button
            type="button"
            onclick="confirmDeleteSupplier('${sup.id}')"
            class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 transition"
          >삭제</button>
        </div>
      </div>
    `;
  }).join('');
}
