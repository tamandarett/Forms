/**
 * Helpers compartilhados pelas páginas de formulários (evita duplicação de lógica)
 */

import { initShell, getActiveStore, getActiveResponsible, openSettingsModal } from './shell.js';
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
}) {
  initShell({
    basePath: '../',
    onSettingsUpdated: () => {
      updateFormMetaStrip();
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
  const btnClear = document.getElementById('btn-clear');
  const btnReprint = document.getElementById('btn-reprint');
  const btnRedownload = document.getElementById('btn-redownload');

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
    printDocEl.innerHTML = renderDocument(store, getActiveResponsible());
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
    if (!ensureReady()) return;
    if (typeof validate === 'function' && !validate()) return;

    if (typeof onBeforeExport === 'function') {
      onBeforeExport();
    }

    refreshPreview();
    previewWrapper.classList.remove('hidden');

    const filename = getFilename(getActiveStore());
    btnFinalize.disabled = true;
    try {
      await exportPdfDocument(printDocEl, filename, { openPrint });
      if (btnReprint) btnReprint.classList.remove('hidden');
      if (btnRedownload) btnRedownload.classList.remove('hidden');
    } finally {
      btnFinalize.disabled = false;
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
