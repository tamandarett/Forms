/**
 * Shell compartilhado entre a página inicial e todos os formulários:
 * - Cabeçalho institucional com indicação da loja e responsável
 * - Modal de boas-vindas no primeiro acesso (Loja + Responsável)
 * - Modal de Configurações (Loja, Responsável, Pasta de PDFs e Gerenciamento de Sugestões)
 */

import { STORES, getStoreById } from './config.js';
import {
  getSavedStoreId,
  saveStoreId,
  getSavedResponsible,
  saveResponsible,
  getAllSuggestions,
  removeSupplier,
  removeMaterial,
  removeSimpleSuggestion,
  clearAllSuggestions,
} from './storage.js';
import {
  supportsDirectoryPicker,
  getSavedDirectoryHandle,
  pickAndSaveDirectory,
  clearSavedDirectoryHandle,
} from './pdf-export.js';
import { escapeHtml, showToast, showConfirmModal } from './utils.js';

export function getActiveStore() {
  const id = getSavedStoreId();
  return getStoreById(id);
}

export function getActiveResponsible() {
  return getSavedResponsible();
}

export function initShell({ basePath = '', onSettingsUpdated = null } = {}) {
  const headerEl = document.getElementById('app-header');
  if (headerEl) {
    headerEl.innerHTML = `
      <div class="app-header-inner">
        <a href="${basePath}index.html" class="brand-link">
          <img src="${basePath}Logo/logo.png" alt="Tamandaré Tintas" class="brand-logo" />
          <span class="brand-divider"></span>
          <div>
            <div class="brand-title">Central de Formulários</div>
            <div class="brand-subtitle">Documentos Administrativos</div>
          </div>
        </a>
        <div class="header-actions">
          <div class="user-quick-box" title="Clique para editar seu nome rapidamente">
            <span class="user-quick-label">Usuário:</span>
            <input type="text" id="header-user-input" class="user-quick-input" placeholder="Seu nome" maxlength="60" autocomplete="off" />
          </div>
          <button type="button" class="store-pill" id="btn-open-settings" title="Configurações da loja, pasta PDF e sugestões">
            <span class="store-pill-dot"></span>
            <span id="header-store-label">Selecionar loja</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--color-text-secondary); margin-left:2px;">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  ensureSettingsModal();
  updateHeaderLabel();

  const userInput = document.getElementById('header-user-input');
  if (userInput) {
    userInput.addEventListener('input', () => {
      const val = userInput.value.trim();
      if (val) {
        saveResponsible(val);
        if (typeof onSettingsUpdated === 'function') onSettingsUpdated();
      }
    });
    userInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        userInput.blur();
      }
    });
    userInput.addEventListener('change', () => {
      const val = userInput.value.trim();
      if (val) {
        saveResponsible(val);
        showToast(`Usuário alterado para ${val.toUpperCase()}`, 'info');
        if (typeof onSettingsUpdated === 'function') onSettingsUpdated();
      } else {
        userInput.value = getActiveResponsible();
      }
    });
  }

  const btnOpen = document.getElementById('btn-open-settings');
  if (btnOpen) {
    btnOpen.addEventListener('click', () => openSettingsModal({ mandatory: false, onSaved: onSettingsUpdated }));
  }

  // Primeiro acesso: se não houver loja ou responsável cadastrado, abre modal obrigatório
  if (!getActiveStore() || !getActiveResponsible()) {
    openSettingsModal({ mandatory: true, onSaved: onSettingsUpdated });
  }
}

function updateHeaderLabel() {
  const label = document.getElementById('header-store-label');
  const userInput = document.getElementById('header-user-input');
  const store = getActiveStore();
  const resp = getActiveResponsible();

  if (label) {
    label.textContent = store ? store.shortName : 'Configurar loja';
  }
  if (userInput) {
    userInput.value = resp || '';
  }
}

function ensureSettingsModal() {
  if (document.getElementById('settings-modal-backdrop')) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'settings-modal-backdrop';
  backdrop.className = 'modal-backdrop hidden no-print';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="settings-modal-title">
      <div class="modal-header">
        <h3 id="settings-modal-title">Configurações da Unidade</h3>
        <button type="button" class="btn btn-ghost btn-sm" id="settings-btn-close">Fechar</button>
      </div>
      <div class="modal-body">
        <div id="settings-welcome-banner" class="info-banner hidden">
          <span>Bem-vindo! Para começar, selecione sua <strong>loja</strong> e informe o <strong>seu nome</strong> para o carimbo de identificação nos documentos.</span>
        </div>

        <div class="field">
          <label for="cfg-store">Unidade / Loja <span class="req">*</span></label>
          <select id="cfg-store" class="select">
            <option value="">Selecione a loja...</option>
            ${STORES.map((s) => `<option value="${s.id}">${escapeHtml(s.shortName)} — ${escapeHtml(s.fullName)}</option>`).join('')}
          </select>
        </div>

        <div class="field">
          <label for="cfg-responsible">Responsável pelas informações <span class="req">*</span></label>
          <input type="text" id="cfg-responsible" class="input" placeholder="Ex.: Junior" maxlength="60" />
          <span class="field-hint">Aparece no carimbo discreto do rodapé de todos os documentos (ex.: 30/11/26, 08:44, JUNIOR).</span>
        </div>

        <div class="field" id="cfg-folder-section">
          <label>Pasta padrão para salvar PDFs</label>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span id="cfg-folder-status" class="field-hint" style="flex:1; margin:0;">Nenhuma pasta selecionada</span>
            <button type="button" class="btn btn-secondary btn-sm" id="cfg-btn-pick-folder">Escolher pasta</button>
            <button type="button" class="btn btn-ghost btn-sm hidden" id="cfg-btn-clear-folder">Remover</button>
          </div>
          <span class="field-hint" id="cfg-folder-hint">Ao escolher uma pasta uma vez, os PDFs serão salvos nela automaticamente nos próximos documentos.</span>
        </div>

        <div class="field" id="cfg-suggestions-section">
          <label>Dados salvos (Preenchimento Inteligente)</label>
          <div style="display:flex; gap:8px; align-items:center; margin-bottom:6px; flex-wrap:wrap;">
            <select id="cfg-sug-category" class="select" style="flex:1;">
              <option value="suppliers">Fornecedores salvos</option>
              <option value="materials">Materiais (Código / Descrição)</option>
              <option value="professionals">Diaristas / Profissionais</option>
              <option value="operators">Operadores(as)</option>
              <option value="drivers">Motoristas / Viajantes</option>
              <option value="vehicles">Veículos</option>
              <option value="destinations">Destinos</option>
            </select>
            <button type="button" class="btn btn-danger-ghost btn-sm" id="cfg-btn-clear-all-sug">Limpar tudo</button>
          </div>
          <div id="cfg-sug-list" class="saved-list"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="settings-btn-cancel">Cancelar</button>
        <button type="button" class="btn btn-primary" id="settings-btn-save">Salvar configurações</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);
}

export async function openSettingsModal({ mandatory = false, onSaved = null } = {}) {
  const backdrop = document.getElementById('settings-modal-backdrop');
  const welcomeBanner = document.getElementById('settings-welcome-banner');
  const btnClose = document.getElementById('settings-btn-close');
  const btnCancel = document.getElementById('settings-btn-cancel');
  const btnSave = document.getElementById('settings-btn-save');
  const storeSelect = document.getElementById('cfg-store');
  const respInput = document.getElementById('cfg-responsible');
  const folderSection = document.getElementById('cfg-folder-section');
  const sugSection = document.getElementById('cfg-suggestions-section');
  const folderStatus = document.getElementById('cfg-folder-status');
  const btnPickFolder = document.getElementById('cfg-btn-pick-folder');
  const btnClearFolder = document.getElementById('cfg-btn-clear-folder');
  const sugCategory = document.getElementById('cfg-sug-category');
  const sugList = document.getElementById('cfg-sug-list');
  const btnClearAllSug = document.getElementById('cfg-btn-clear-all-sug');

  storeSelect.value = getSavedStoreId();
  respInput.value = getSavedResponsible();

  welcomeBanner.classList.toggle('hidden', !mandatory);
  btnClose.classList.toggle('hidden', mandatory);
  btnCancel.classList.toggle('hidden', mandatory);
  if (folderSection) folderSection.classList.toggle('hidden', mandatory);
  if (sugSection) sugSection.classList.toggle('hidden', mandatory);

  // Atualiza status da pasta de PDFs
  async function refreshFolderUI() {
    if (!supportsDirectoryPicker()) {
      btnPickFolder.classList.add('hidden');
      btnClearFolder.classList.add('hidden');
      folderStatus.textContent = 'Neste navegador os PDFs serão baixados automaticamente na pasta Downloads.';
      return;
    }
    btnPickFolder.classList.remove('hidden');
    const handle = await getSavedDirectoryHandle();
    if (handle) {
      folderStatus.textContent = `Pasta selecionada: "${handle.name}"`;
      btnClearFolder.classList.remove('hidden');
    } else {
      folderStatus.textContent = 'Nenhuma pasta selecionada (usará download padrão).';
      btnClearFolder.classList.add('hidden');
    }
  }

  function renderSuggestionsList() {
    const cat = sugCategory.value;
    const all = getAllSuggestions();
    const items = all[cat] || [];

    if (items.length === 0) {
      sugList.innerHTML = '<div class="saved-list-row" style="color:var(--color-text-secondary);">Nenhum registro salvo nesta categoria.</div>';
      return;
    }

    sugList.innerHTML = items
      .map((item, idx) => {
        let text = '';
        if (cat === 'suppliers') {
          text = `${item.nome}${item.cnpj ? ` (${item.cnpj})` : ''}`;
        } else if (cat === 'materials') {
          text = `${item.codigo} — ${item.descricao}`;
        } else {
          text = String(item);
        }
        return `
          <div class="saved-list-row">
            <span>${escapeHtml(text)}</span>
            <button type="button" class="btn btn-danger-ghost btn-sm" data-del-idx="${idx}">Remover</button>
          </div>
        `;
      })
      .join('');

    sugList.querySelectorAll('[data-del-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-del-idx'));
        if (cat === 'suppliers') removeSupplier(idx);
        else if (cat === 'materials') removeMaterial(idx);
        else removeSimpleSuggestion(cat, idx);
        renderSuggestionsList();
        showToast('Sugestão removida.', 'info');
      });
    });
  }

  await refreshFolderUI();
  renderSuggestionsList();

  sugCategory.onchange = renderSuggestionsList;

  btnPickFolder.onclick = async () => {
    try {
      const handle = await pickAndSaveDirectory();
      await refreshFolderUI();
      showToast(`Pasta "${handle.name}" definida com sucesso!`, 'success');
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        showToast('Não foi possível selecionar a pasta.', 'error');
      }
    }
  };

  btnClearFolder.onclick = async () => {
    await clearSavedDirectoryHandle();
    await refreshFolderUI();
    showToast('Pasta padrão removida.', 'info');
  };

  btnClearAllSug.onclick = async () => {
    const ok = await showConfirmModal({
      title: 'Limpar sugestões',
      message: 'Deseja apagar todas as sugestões salvas neste navegador? Essa ação não pode ser desfeita.',
      confirmText: 'Apagar tudo',
      cancelText: 'Cancelar',
    });
    if (ok) {
      clearAllSuggestions();
      renderSuggestionsList();
      showToast('Sugestões limpas.', 'info');
    }
  };

  function onKeyDown(e) {
    if (e.key === 'Escape' && !mandatory) {
      close();
    }
  }

  function close() {
    document.removeEventListener('keydown', onKeyDown);
    backdrop.classList.add('hidden');
  }

  document.addEventListener('keydown', onKeyDown);
  backdrop.onclick = (e) => {
    if (e.target === backdrop && !mandatory) {
      close();
    }
  };

  btnClose.onclick = close;
  btnCancel.onclick = close;

  btnSave.onclick = () => {
    const storeId = storeSelect.value;
    const responsible = respInput.value.trim();

    storeSelect.classList.toggle('is-invalid', !storeId);
    respInput.classList.toggle('is-invalid', !responsible);

    if (!storeId || !responsible) {
      showToast('Selecione a loja e informe o nome do responsável.', 'error');
      return;
    }

    saveStoreId(storeId);
    saveResponsible(responsible);
    updateHeaderLabel();
    close();
    showToast('Configurações salvas!', 'success');
    if (typeof onSaved === 'function') onSaved();
  };

  backdrop.classList.remove('hidden');
}
