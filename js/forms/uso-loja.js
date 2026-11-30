import { initFormPage, renderDocHeader, renderDocStamp } from '../form-base.js';
import {
  getAllSuggestions,
  saveMaterial,
  findMaterialByCode,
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
  disableBrowserAutofill,
  bindRowAutoExpand,
  showToast,
} from '../utils.js';

const FORM_ID = 'uso-loja';

const elDate = document.getElementById('uso-date');
const elTbody = document.getElementById('uso-tbody');

function createItemRow(data = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="input mat-code" placeholder="Código" value="${escapeHtml(data.codigo || '')}" /></td>
    <td><input type="text" class="input mat-desc" placeholder="Descrição do material" autocomplete="off" value="${escapeHtml(data.descricao || '')}" /></td>
    <td><input type="number" class="input mat-qty" placeholder="1" min="0.01" step="any" value="${escapeHtml(data.quantidade || '')}" /></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover item">&times;</button>
    </td>
  `;

  const inpCode = tr.querySelector('.mat-code');
  const inpDesc = tr.querySelector('.mat-desc');
  const inpQty = tr.querySelector('.mat-qty');

  disableBrowserAutofill(inpCode);
  disableBrowserAutofill(inpQty);

  inpCode.addEventListener('input', () => {
    const found = findMaterialByCode(inpCode.value);
    if (found) {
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
    if (elTbody.children.length <= 2) {
      inpCode.value = '';
      inpDesc.value = '';
      inpQty.value = '';
      persistDraft();
      return;
    }
    tr.remove();
    persistDraft();
  });

  bindRowAutoExpand(tr, elTbody, () => createItemRow());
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
    items: readItems(),
  });
}

function restoreDraft() {
  const draft = loadDraft(FORM_ID);
  elTbody.innerHTML = '';

  if (draft) {
    elDate.value = draft.date || todayISO();
    const items = Array.isArray(draft.items) && draft.items.length ? draft.items : [{}, {}];
    items.forEach(createItemRow);
    while (elTbody.children.length < 2) createItemRow();
  } else {
    elDate.value = todayISO();
    createItemRow();
    createItemRow();
  }
}

elDate.addEventListener('input', persistDraft);
document.getElementById('btn-add-item').addEventListener('click', () => {
  createItemRow();
  persistDraft();
});

restoreDraft();

initFormPage({
  validate: () => {
    let valid = true;
    const dateEmpty = !elDate.value.trim();
    elDate.classList.toggle('is-invalid', dateEmpty);
    if (dateEmpty) valid = false;

    const rows = Array.from(elTbody.querySelectorAll('tr'));
    let filledCount = 0;

    rows.forEach((tr) => {
      const code = tr.querySelector('.mat-code');
      const desc = tr.querySelector('.mat-desc');
      const qty = tr.querySelector('.mat-qty');

      const isEmpty = !code.value.trim() && !desc.value.trim() && !qty.value.trim();
      if (isEmpty) {
        [code, desc, qty].forEach((inp) => inp.classList.remove('is-invalid'));
        return;
      }

      filledCount += 1;
      [code, desc].forEach((inp) => {
        const empty = !inp.value.trim();
        inp.classList.toggle('is-invalid', empty);
        if (empty) valid = false;
      });

      const badQty = !qty.value.trim() || parseNumber(qty.value) <= 0;
      qty.classList.toggle('is-invalid', badQty);
      if (badQty) valid = false;
    });

    if (filledCount === 0 && rows[0]) {
      rows[0].querySelector('.mat-code').classList.add('is-invalid');
      rows[0].querySelector('.mat-desc').classList.add('is-invalid');
      rows[0].querySelector('.mat-qty').classList.add('is-invalid');
      valid = false;
    }

    if (!valid) {
      showToast('Preencha a Data e pelo menos um material (Código, Descrição e Quantidade).', 'error');
    }
    return valid;
  },
  onBeforeExport: () => {
    readItems().forEach((item) => {
      if (item.codigo && item.descricao) {
        saveMaterial(item.codigo, item.descricao);
      }
    });
  },
  renderDocument: (store) => {
    const items = readItems().filter((i) => i.codigo || i.descricao || i.quantidade);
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
    elTbody.innerHTML = '';
    createItemRow();
    createItemRow();
  },
});
