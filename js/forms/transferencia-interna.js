import { STORES, getStoreById } from '../config.js';
import { initFormPage, renderDocHeader, renderDocStamp } from '../form-base.js';
import {
  getAllSuggestions,
  saveSupplier,
  addSimpleSuggestion,
  clearDraft,
} from '../storage.js';
import { attachAutocomplete } from '../autocomplete.js';
import {
  escapeHtml,
  formatCurrency,
  parseNumber,
  todayISO,
  formatDateBR,
  attachCurrencyMask,
  disableBrowserAutofill,
  bindRowAutoExpand,
  showToast,
} from '../utils.js';

const FORM_ID = 'transferencia-interna';
clearDraft(FORM_ID);

const elDest = document.getElementById('transf-dest');
const elTbody = document.getElementById('transf-tbody');

function populateDestinationOptions(activeStore) {
  const prevValue = elDest.value;
  const activeId = activeStore ? activeStore.id : '';
  const options = STORES.filter((s) => s.id !== activeId);

  elDest.innerHTML = `<option value="">Selecione a loja de destino...</option>` +
    options.map((s) => `<option value="${s.id}">${escapeHtml(s.shortName)} — ${escapeHtml(s.fullName)}</option>`).join('');

  if (prevValue && prevValue !== activeId) {
    elDest.value = prevValue;
  }
}

function renderRowFields(fieldsWrap, type, initial = {}) {
  fieldsWrap.innerHTML = '';

  const grid = document.createElement('div');
  grid.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; align-items:center;';

  if (type === 'Nota Fiscal') {
    grid.innerHTML = `
      <input type="text" class="input tr-nf" placeholder="Nº NF" style="width:110px;" value="${escapeHtml(initial.nf || '')}" />
      <input type="text" class="input tr-forn" placeholder="Fornecedor" autocomplete="off" style="flex:1; min-width:170px;" value="${escapeHtml(initial.fornecedor || '')}" />
      <input type="text" class="input tr-val" placeholder="Valor (R$)" style="width:135px;" value="${escapeHtml(initial.valor || '')}" />
    `;
    const nfInput = grid.querySelector('.tr-nf');
    const fornInput = grid.querySelector('.tr-forn');
    const valInput = grid.querySelector('.tr-val');
    disableBrowserAutofill(nfInput);
    attachCurrencyMask(valInput);
    attachAutocomplete(fornInput, {
      getItems: () => getAllSuggestions().suppliers,
      filterItem: (s, q) => !q || (s.nome || '').toLowerCase().includes(q),
      renderItem: (s) => ({ title: s.nome, subtitle: s.cnpj || '' }),
      onSelect: (s) => {
        fornInput.value = s.nome || '';
      },
    });
  } else if (type === 'Boleto') {
    grid.innerHTML = `
      <input type="text" class="input tr-forn" placeholder="Fornecedor" autocomplete="off" style="flex:1; min-width:210px;" value="${escapeHtml(initial.fornecedor || '')}" />
      <input type="text" class="input tr-val" placeholder="Valor (R$)" style="width:140px;" value="${escapeHtml(initial.valor || '')}" />
    `;
    const fornInput = grid.querySelector('.tr-forn');
    const valInput = grid.querySelector('.tr-val');
    attachCurrencyMask(valInput);
    attachAutocomplete(fornInput, {
      getItems: () => getAllSuggestions().suppliers,
      filterItem: (s, q) => !q || (s.nome || '').toLowerCase().includes(q),
      renderItem: (s) => ({ title: s.nome, subtitle: s.cnpj || '' }),
      onSelect: (s) => {
        fornInput.value = s.nome || '';
      },
    });
  } else {
    grid.innerHTML = `
      <input type="text" class="input tr-desc" placeholder="Descrição do documento" autocomplete="off" style="flex:1; min-width:210px;" value="${escapeHtml(initial.descricao || '')}" />
      <input type="text" class="input tr-val" placeholder="Valor (R$)" style="width:140px;" value="${escapeHtml(initial.valor || '')}" />
    `;
    const descInput = grid.querySelector('.tr-desc');
    const valInput = grid.querySelector('.tr-val');
    attachCurrencyMask(valInput);
    attachAutocomplete(descInput, {
      getItems: () => getAllSuggestions().transferDocs,
      filterItem: (item, q) => !q || item.toLowerCase().includes(q),
      renderItem: (item) => ({ title: item }),
      onSelect: (item) => {
        descInput.value = item;
      },
    });
  }

  fieldsWrap.appendChild(grid);
}

function readSingleRow(tr) {
  const type = tr.querySelector('.tr-type').value;
  const nf = tr.querySelector('.tr-nf')?.value.trim() || '';
  const fornecedor = tr.querySelector('.tr-forn')?.value.trim() || '';
  const descricao = tr.querySelector('.tr-desc')?.value.trim() || '';
  const valor = tr.querySelector('.tr-val')?.value.trim() || '';
  return { type, nf, fornecedor, descricao, valor };
}

function createDocRow(data = {}) {
  const initialType = data.type || 'Nota Fiscal';
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>
      <select class="select tr-type">
        <option value="Nota Fiscal" ${initialType === 'Nota Fiscal' ? 'selected' : ''}>Nota Fiscal</option>
        <option value="Boleto" ${initialType === 'Boleto' ? 'selected' : ''}>Boleto</option>
        <option value="Documentos Diversos" ${initialType === 'Documentos Diversos' ? 'selected' : ''}>Documentos Diversos</option>
      </select>
    </td>
    <td class="tr-fields-cell"></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover linha">&times;</button>
    </td>
  `;

  const typeSelect = tr.querySelector('.tr-type');
  const fieldsCell = tr.querySelector('.tr-fields-cell');
  renderRowFields(fieldsCell, initialType, data);

  typeSelect.addEventListener('change', () => {
    const current = readSingleRow(tr);
    renderRowFields(fieldsCell, typeSelect.value, {
      nf: current.nf,
      fornecedor: current.fornecedor || current.descricao,
      descricao: current.descricao || current.fornecedor,
      valor: current.valor,
    });
  });

  tr.querySelector('.btn-del-row').addEventListener('click', () => {
    if (elTbody.children.length <= 2) {
      renderRowFields(fieldsCell, typeSelect.value, {});
      return;
    }
    tr.remove();
  });

  bindRowAutoExpand(tr, elTbody, () => createDocRow());
  elTbody.appendChild(tr);
}

function readAllRows() {
  return Array.from(elTbody.querySelectorAll('tr')).map(readSingleRow);
}

function isRowFilled(row) {
  return Boolean(row.nf || row.fornecedor || row.descricao || row.valor);
}

createDocRow();
createDocRow();

document.getElementById('btn-add-doc').addEventListener('click', () => {
  createDocRow();
});

elDest.addEventListener('change', () => {
  elDest.classList.remove('is-invalid');
});

initFormPage({
  allowMultipleCopies: false,
  onStoreChange: (store) => {
    populateDestinationOptions(store);
  },
  validate: () => {
    const destId = elDest.value;
    elDest.classList.toggle('is-invalid', !destId);
    if (!destId) {
      showToast('Selecione a loja de destino.', 'error');
      return false;
    }

    const filled = readAllRows().filter(isRowFilled);
    if (filled.length === 0) {
      showToast('Informe pelo menos um documento na relação de transferência.', 'error');
      return false;
    }

    return true;
  },
  onBeforeExport: () => {
    readAllRows().filter(isRowFilled).forEach((r) => {
      if (r.fornecedor) saveSupplier({ nome: r.fornecedor });
      if (r.descricao) addSimpleSuggestion('transferDocs', r.descricao);
    });
  },
  renderDocument: (store) => {
    const destStore = getStoreById(elDest.value);
    const items = readAllRows().filter(isRowFilled);

    const rowsHtml = items
      .map((r) => {
        let details = '';
        if (r.type === 'Nota Fiscal') {
          const parts = [];
          if (r.nf) parts.push(`NF ${escapeHtml(r.nf)}`);
          if (r.fornecedor) parts.push(escapeHtml(r.fornecedor));
          details = parts.join(' — ') || '—';
        } else if (r.type === 'Boleto') {
          details = r.fornecedor ? escapeHtml(r.fornecedor) : '—';
        } else {
          details = r.descricao ? escapeHtml(r.descricao) : '—';
        }

        const valNum = parseNumber(r.valor);
        const valText = r.valor && valNum > 0 ? escapeHtml(formatCurrency(valNum)) : '—';

        return `
          <tr>
            <td style="font-weight:600;">${escapeHtml(r.type)}</td>
            <td>${details}</td>
            <td class="text-right">${valText}</td>
          </tr>
        `;
      })
      .join('');

    return `
      ${renderDocHeader({
        title: 'RELAÇÃO DE TRANSFERÊNCIA INTERNA',
        storeFullName: '',
        dateLabel: 'Data',
        dateValue: formatDateBR(todayISO()),
      })}

      <div class="doc-transfer-route">
        <div class="doc-transfer-origin">
          Origem: <strong>${escapeHtml(store.fullName)}</strong>
        </div>
        <div class="doc-transfer-dest-box">
          <span class="doc-transfer-dest-label">Enviar para (Destino)</span>
          <span class="doc-transfer-dest-name">${escapeHtml(destStore ? destStore.shortName : '')}</span>
        </div>
      </div>

      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:24%;">Tipo</th>
            <th>Identificação / Descrição</th>
            <th class="text-right" style="width:18%;">Valor</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="doc-transfer-receipt">
        <div>
          <strong>Recebido por:</strong>
          <span class="doc-blank-name"></span>
        </div>
        <div>
          <strong>Data:</strong>
          <span class="doc-blank-date"></span>
        </div>
      </div>

      ${renderDocStamp()}
    `;
  },
  getFilename: (store) => {
    const destStore = getStoreById(elDest.value);
    const destSlug = destStore ? destStore.slug : 'Destino';
    return `Transferencia_Interna_${store.slug}_para_${destSlug}_${todayISO()}.pdf`;
  },
  onClear: () => {
    elDest.value = '';
    elDest.classList.remove('is-invalid');
    elTbody.innerHTML = '';
    createDocRow();
    createDocRow();
  },
});
