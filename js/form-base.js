/**
 * Helpers compartilhados pelas páginas de formulários (evita duplicação de lógica)
 */

import { initShell, getActiveStore, getActiveResponsible, getActiveCopies, openSettingsModal } from './shell.js';
import { exportPdfDocument } from './pdf-export.js';
import { escapeHtml, formatStamp, showToast, showConfirmModal } from './utils.js';

export function renderDocHeader({ title, storeFullName, dateLabel = 'Data', dateValue = '' }) {
  return `
    <div class="doc-header">
      <div class="doc-header-logo">
        <img src="../Logo/logo.png" alt="Tamandaré Tintas" />
      </div>
      <div class="doc-header-center">
        <h1 class="doc-header-title">${escapeHtml(title)}</h1>
        <div class="doc-header-store">${escapeHtml(storeFullName)}</div>
      </div>
      <div class="doc-header-meta">
        ${dateValue ? `<strong>${escapeHtml(dateLabel)}</strong><span>${escapeHtml(dateValue)}</span>` : ''}
      </div>
    </div>
  `;
}

export function renderDocStamp() {
  const resp = getActiveResponsible();
  return `
    <div class="doc-stamp-footer">
      <span class="doc-stamp">${escapeHtml(formatStamp(resp))}</span>
    </div>
  `;
}

export function updateFormMetaStrip() {
  const strip = document.getElementById('form-meta-strip');
  if (!strip) return;
  const store = getActiveStore();
  const resp = getActiveResponsible();
  strip.innerHTML = `
    <span>Unidade: <strong>${escapeHtml(store ? store.fullName : 'Não configurada')}</strong></span>
    <span>Responsável: <strong>${escapeHtml(resp ? resp.toUpperCase() : 'Não informado')}</strong></span>
  `;
}

export function initFormPage({
  onStoreChange,
  validate,
  renderDocument,
  getFilename,
  onClear,
  onBeforeExport,
  allowMultipleCopies = true,
}) {
  let copiesSelect = document.getElementById('form-copies-select');
  let isExporting = false;

  initShell({
    basePath: '../',
    onSettingsUpdated: () => {
      updateFormMetaStrip();
      if (copiesSelect) copiesSelect.value = String(getActiveCopies());
      if (typeof onStoreChange === 'function') onStoreChange(getActiveStore());
      if (!previewWrapper.classList.contains('hidden')) {
        refreshPreview();
      }
    },
  });

  updateFormMetaStrip();
  if (typeof onStoreChange === 'function') {
    onStoreChange(getActiveStore());
  }

  const previewWrapper = document.getElementById('preview-wrapper');
  const printDocEl = document.getElementById('print-document');
  const btnPreview = document.getElementById('btn-preview');
  const btnFinalize = document.getElementById('btn-finalize');
  const btnReprint = document.getElementById('btn-reprint');
  const btnRedownload = document.getElementById('btn-redownload');

  // Injeta seletor individual de cópias (1 ou 2) na barra de ações quando permitido
  if (allowMultipleCopies && !copiesSelect && btnPreview && btnPreview.parentElement) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:inline-flex; align-items:center; gap:6px; font-size:0.85rem;';
    wrap.innerHTML = `
      <label for="form-copies-select" style="font-weight:600; color:var(--color-text-secondary);">Cópias:</label>
      <select id="form-copies-select" class="select" style="width:auto; padding:7px 10px; font-size:0.85rem;">
        <option value="1">1 cópia</option>
        <option value="2">2 cópias</option>
      </select>
    `;
    btnPreview.parentElement.insertBefore(wrap, btnPreview);
    copiesSelect = wrap.querySelector('#form-copies-select');
    copiesSelect.value = String(getActiveCopies());
    copiesSelect.addEventListener('change', () => {
      if (!previewWrapper.classList.contains('hidden')) {
        refreshPreview();
      }
    });
  }

  function ensureReady() {
    if (!getActiveStore() || !getActiveResponsible()) {
      showToast('Configure a loja e o responsável antes de continuar.', 'error');
      openSettingsModal({
        mandatory: true,
        onSaved: () => {
          if (typeof onStoreChange === 'function') onStoreChange(getActiveStore());
        },
      });
      return false;
    }
    return true;
  }

  function refreshPreview() {
    const store = getActiveStore();
    if (!store) return;
    const singleHtml = renderDocument(store, getActiveResponsible());
    const copies = allowMultipleCopies
      ? (copiesSelect ? Number(copiesSelect.value) : getActiveCopies())
      : 1;

    if (copies === 2) {
      printDocEl.innerHTML = `
        <div class="doc-two-copies">
          <div class="doc-copy-item">${singleHtml}</div>
          <div class="doc-cut-divider"></div>
          <div class="doc-copy-item">${singleHtml}</div>
        </div>
      `;
    } else {
      printDocEl.innerHTML = singleHtml;
    }
  }

  window.addEventListener('beforeprint', () => {
    if (getActiveStore()) {
      refreshPreview();
    }
  });

  if (btnPreview) {
    btnPreview.addEventListener('click', () => {
      if (!ensureReady()) return;
      if (typeof validate === 'function' && !validate()) return;
      refreshPreview();
      previewWrapper.classList.remove('hidden');
      previewWrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  async function runExport({ openPrint }) {
    if (isExporting) return;
    if (!ensureReady()) return;
    if (typeof validate === 'function' && !validate()) return;

    if (typeof onBeforeExport === 'function') {
      onBeforeExport();
    }

    refreshPreview();
    previewWrapper.classList.remove('hidden');

    const filename = getFilename(getActiveStore());
    isExporting = true;
    if (btnFinalize) btnFinalize.disabled = true;
    if (btnRedownload) btnRedownload.disabled = true;
    try {
      await exportPdfDocument(printDocEl, filename, { openPrint });
      if (btnReprint) btnReprint.classList.remove('hidden');
      if (btnRedownload) btnRedownload.classList.remove('hidden');
    } finally {
      isExporting = false;
      if (btnFinalize) btnFinalize.disabled = false;
      if (btnRedownload) btnRedownload.disabled = false;
    }
  }

  if (btnFinalize) {
    btnFinalize.addEventListener('click', () => runExport({ openPrint: true }));
  }

  if (btnRedownload) {
    btnRedownload.addEventListener('click', () => runExport({ openPrint: false }));
  }

  if (btnReprint) {
    btnReprint.addEventListener('click', () => {
      refreshPreview();
      window.print();
    });
  }

  const clearButtons = document.querySelectorAll('#btn-clear, #btn-clear-top');
  clearButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await showConfirmModal({
        title: 'Limpar formulário',
        message: 'Deseja limpar todos os campos preenchidos e iniciar um novo documento?',
        confirmText: 'Sim, limpar',
        cancelText: 'Voltar',
      });
      if (ok) {
        if (typeof onClear === 'function') onClear();
        previewWrapper.classList.add('hidden');
        if (btnReprint) btnReprint.classList.add('hidden');
        if (btnRedownload) btnRedownload.classList.add('hidden');
        showToast('Formulário limpo.', 'info');
      }
    });
  });

  return { refreshPreview };
}
