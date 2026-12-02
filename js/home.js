/**
 * Página inicial - Central de Formulários Tamandaré Tintas
 */

import { FORMS_CATALOG } from './config.js';
import { initShell, getActiveStore } from './shell.js';
import { escapeHtml } from './utils.js';

const ICONS = {
  'file-text': `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
  'qr-code': `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3z"/><path d="M20 14v7"/><path d="M14 20h3"/></svg>`,
  'receipt': `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>`,
  'car': `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`,
  'package': `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>`,
  'arrow-left-right': `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>`,
};

function updateStoreSubtitle() {
  const el = document.getElementById('home-store-info');
  if (!el) return;
  const store = getActiveStore();
  if (store) {
    el.innerHTML = `
      <span class="home-store-line">Unidade ativa: <strong class="active-store-highlight">${escapeHtml(store.fullName)}</strong></span>
      <span class="home-store-sub">Selecione o documento abaixo para preencher, gerar PDF e imprimir.</span>
    `;
  } else {
    el.innerHTML = `<span class="home-store-sub">Selecione o documento abaixo para preencher, gerar PDF e imprimir.</span>`;
  }
}

initShell({
  basePath: '',
  onSettingsUpdated: updateStoreSubtitle,
});

updateStoreSubtitle();

const grid = document.getElementById('forms-grid');
if (grid) {
  grid.innerHTML = FORMS_CATALOG.map(
    (form) => `
      <a href="${escapeHtml(form.href)}" class="form-card">
        <div class="form-card-header">
          <div class="form-card-icon">${ICONS[form.icon] || ''}</div>
          <span class="form-card-badge">${escapeHtml(form.category)}</span>
        </div>
        <div>
          <h2>${escapeHtml(form.title)}</h2>
          <p>${escapeHtml(form.description)}</p>
        </div>
        <div class="form-card-footer">
          <span>Preencher formulário</span>
          <span>&rarr;</span>
        </div>
      </a>
    `
  ).join('');
}
