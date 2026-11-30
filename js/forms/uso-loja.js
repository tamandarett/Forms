import { initFormPage, renderDocHeader, renderDocStamp } from '../form-base.js';
import {
  getAllSuggestions,
  saveMaterial,
  findMaterialByCode,
  addSimpleSuggestion,
  saveDraft,
  loadDraft,
  clearDraft,
} from '../storage.js';
import { attachAutocomplete } from '../autocomplete.js';
import {
  escapeHtml,
  parseNumber,
  todayISO,
  formatDateBR,
  showToast,
} from '../utils.js';

const FORM_ID = 'uso-loja';

const elStore = document.getElementById('uso-store');
const elDate = document.getElementById('uso-date');
const elResp = document.getElementById('uso-resp');
const elTbody = document.getElementById('uso-tbody');

function createItemRow(data = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="input mat-code" placeholder="Código" autocomplete="off" value="${escapeHtml(data.codigo || '')}" /></td>
    <td><input type="text" class="input mat-desc" placeholder="Descrição do material" autocomplete="off" value="${escapeHtml(data.descricao || '')}" /></td>
    <td><input type="number" class="input mat-qty" placeholder="1" min="0.01" step="any" value="${escapeHtml(data.quantidade || '')}" /></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover item">&times;</button>
    </td>
  `;

  const inpCode = tr.querySelector('.mat-code');
  const inpDesc = tr.querySelector('.mat-desc');
  const inpQty = tr.querySelector('.mat-qty');

  // Ao digitar o código exato já salvo, preenche a descrição automaticamente
  inpCode.addEventListener('input', () => {
    const found = findMaterialByCode(inpCode.value);
    if (found && !inpDesc.value.trim()) {
      inpDesc.value = found.descricao;
    } else if (found) {
      // Se o código mudou para outro existente, atualiza a descrição automaticamente
      inpDesc.value = found.descricao;
    }
    persistDraft();
  });

  attachAutocomplete(inpCode, {
    getItems: () => getAllSuggestions().materials,
    filterItem: (m, q) => !q || (m.codigo || '').toLowerCase().includes(q) || (m.descricao || '').toLowerCase().includes(q),
    renderItem: (m) => ({ title: m.codigo, subtitle: m.descricao }),
    onSelect: (m) => {
      inpCode.value = m.codigo;
      inpDesc.value = m.descricao;
      persistDraft();
      inpQty.focus();
    },
  });

  attachAutocomplete(inpDesc, {
    getItems: () => getAllSuggestions().materials,
    filterItem: (m, q) => !q || (m.descricao || '').toLowerCase().includes(q) || (m.codigo || '').toLowerCase().includes(q),
    renderItem: (m) => ({ title: m.descricao, subtitle: `Código: ${m.codigo}` }),
    onSelect: (m) => {
      inpCode.value = m.codigo;
      inpDesc.value = m.descricao;
      persistDraft();
      inpQty.focus();
    },
  });

  [inpDesc, inpQty].forEach((el) => el.addEventListener('input', persistDraft));

  tr.querySelector('.btn-del-row').addEventListener('click', () => {
    if (elTbody.children.length <= 1) {
      showToast('Mantenha pelo menos um item na lista.', 'info');
      return;
    }
    tr.remove();
    persistDraft();
  });

  elTbody.appendChild(tr);
}

function readItems() {
  return Array.from(elTbody.querySelectorAll('tr')).map((tr) => ({
    codigo: tr.querySelector('.mat-code').value.trim(),
    descricao: tr.querySelector('.mat-desc').value.trim(),
    quantidade: tr.querySelector('.mat-qty').value.trim(),
  }));
}

function persistDraft() {
  saveDraft(FORM_ID, {
    date: elDate.value,
    resp: elResp.value,
    items: readItems(),
  });
}

function restoreDraft() {
  const draft = loadDraft(FORM_ID);
  elTbody.innerHTML = '';

  if (draft) {
    elDate.value = draft.date || todayISO();
    elResp.value = draft.resp || '';
    const items = Array.isArray(draft.items) && draft.items.length ? draft.items : [{}];
    items.forEach(createItemRow);
  } else {
    elDate.value = todayISO();
    createItemRow();
  }
}

[elDate, elResp].forEach((el) => el.addEventListener('input', persistDraft));
document.getElementById('btn-add-item').addEventListener('click', () => {
  createItemRow();
  persistDraft();
});

attachAutocomplete(elResp, {
  getItems: () => getAllSuggestions().responsibles,
  filterItem: (item, q) => !q || item.toLowerCase().includes(q),
  renderItem: (item) => ({ title: item }),
  onSelect: (item) => {
    elResp.value = item;
    persistDraft();
  },
});

restoreDraft();

initFormPage({
  onStoreChange: (store) => {
    elStore.value = store ? store.fullName : '';
  },
  validate: () => {
    let valid = true;
    [elDate, elResp].forEach((el) => {
      const empty = !el.value.trim();
      el.classList.toggle('is-invalid', empty);
      if (empty) valid = false;
    });

    Array.from(elTbody.querySelectorAll('tr')).forEach((tr) => {
      const code = tr.querySelector('.mat-code');
      const desc = tr.querySelector('.mat-desc');
      const qty = tr.querySelector('.mat-qty');

      [code, desc].forEach((inp) => {
        const empty = !inp.value.trim();
        inp.classList.toggle('is-invalid', empty);
        if (empty) valid = false;
      });

      const badQty = !qty.value.trim() || parseNumber(qty.value) <= 0;
      qty.classList.toggle('is-invalid', badQty);
      if (badQty) valid = false;
    });

    if (!valid) {
      showToast('Preencha Data, Responsável e todos os itens (Código, Descrição e Quantidade).', 'error');
    }
    return valid;
  },
  onBeforeExport: () => {
    addSimpleSuggestion('responsibles', elResp.value);
    readItems().forEach((item) => {
      saveMaterial(item.codigo, item.descricao);
    });
  },
  renderDocument: (store) => {
    const items = readItems();
    const rowsHtml = items
      .map(
        (item) => `
        <tr>
          <td>${escapeHtml(item.codigo)}</td>
          <td>${escapeHtml(item.descricao)}</td>
          <td class="text-center">${escapeHtml(item.quantidade)}</td>
        </tr>
      `
      )
      .join('');

    return `
      ${renderDocHeader({
        title: 'MATERIAIS DE USO LOJA',
        storeFullName: store.fullName,
        dateLabel: 'Data',
        dateValue: formatDateBR(elDate.value),
      })}

      <table class="doc-grid">
        <tr>
          <th style="width:60%;">Loja</th>
          <th style="width:40%;">Responsável</th>
        </tr>
        <tr>
          <td>${escapeHtml(store.fullName)}</td>
          <td>${escapeHtml(elResp.value.trim())}</td>
        </tr>
      </table>

      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:20%;">Código</th>
            <th>Descrição</th>
            <th class="text-center" style="width:16%;">Quantidade</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      ${renderDocStamp()}
    `;
  },
  getFilename: (store) => `Materiais_Uso_Loja_${store.slug}_${elDate.value || todayISO()}.pdf`,
  onClear: () => {
    clearDraft(FORM_ID);
    elDate.value = todayISO();
    elResp.value = '';
    elResp.classList.remove('is-invalid');
    elTbody.innerHTML = '';
    createItemRow();
  },
});
