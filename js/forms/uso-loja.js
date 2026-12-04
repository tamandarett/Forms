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
  todayISO,
  formatDateBR,
  formatDateFile,
  disableBrowserAutofill,
  bindRowAutoExpand,
  showToast,
} from '../utils.js';

const FORM_ID = 'uso-loja';

const elTbody = document.getElementById('uso-tbody');

function forceUppercase(inputEl) {
  const start = inputEl.selectionStart;
  const end = inputEl.selectionEnd;
  const upper = inputEl.value.toUpperCase();
  if (inputEl.value !== upper) {
    inputEl.value = upper;
    try {
      inputEl.setSelectionRange(start, end);
    } catch {
      // ignora se o navegador não suportar selectionRange no tipo do input
    }
  }
}

function findDescriptionInTable(code, excludeTr) {
  const norm = String(code || '').trim().toUpperCase();
  if (!norm) return '';
  const rows = Array.from(elTbody.querySelectorAll('tr'));
  for (const row of rows) {
    if (row === excludeTr) continue;
    const c = row.querySelector('.mat-code').value.trim().toUpperCase();
    const d = row.querySelector('.mat-desc').value.trim().toUpperCase();
    if (c === norm && d) return d;
  }
  return '';
}

function hasDuplicateCodeInTable(code, excludeTr) {
  const norm = String(code || '').trim().toUpperCase();
  if (!norm) return false;
  return Array.from(elTbody.querySelectorAll('tr')).some(
    (row) => row !== excludeTr && row.querySelector('.mat-code').value.trim().toUpperCase() === norm
  );
}

function createItemRow(data = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="input mat-code" placeholder="Código" value="${escapeHtml((data.codigo || '').toUpperCase())}" /></td>
    <td><input type="text" class="input mat-desc" placeholder="Descrição do material" autocomplete="off" value="${escapeHtml((data.descricao || '').toUpperCase())}" /></td>
    <td><input type="number" class="input mat-qty" placeholder="QTD" min="1" step="1" inputmode="numeric" value="${escapeHtml(data.quantidade || '')}" /></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover item">&times;</button>
    </td>
  `;

  const inpCode = tr.querySelector('.mat-code');
  const inpDesc = tr.querySelector('.mat-desc');
  const inpQty = tr.querySelector('.mat-qty');

  disableBrowserAutofill(inpCode);
  disableBrowserAutofill(inpQty);

  const tryLearnMaterial = () => {
    const c = inpCode.value.trim().toUpperCase();
    const d = inpDesc.value.trim().toUpperCase();
    if (c && d) saveMaterial(c, d);
  };

  inpCode.addEventListener('input', () => {
    forceUppercase(inpCode);
    const found = findMaterialByCode(inpCode.value);
    if (found && found.descricao) {
      inpDesc.value = found.descricao.toUpperCase();
    } else {
      const tableDesc = findDescriptionInTable(inpCode.value, tr);
      if (tableDesc) inpDesc.value = tableDesc;
    }
    persistDraft();
  });

  inpCode.addEventListener('blur', () => {
    if (hasDuplicateCodeInTable(inpCode.value, tr)) {
      showToast('Atenção: este código já foi lançado em outra linha desta lista.', 'info');
    }
    tryLearnMaterial();
  });

  inpDesc.addEventListener('blur', tryLearnMaterial);

  attachAutocomplete(inpCode, {
    getItems: () => getAllSuggestions().materials,
    filterItem: (m, q) => !q || (m.codigo || '').toLowerCase().includes(q) || (m.descricao || '').toLowerCase().includes(q),
    renderItem: (m) => ({ title: (m.codigo || '').toUpperCase(), subtitle: (m.descricao || '').toUpperCase() }),
    onSelect: (m) => {
      inpCode.value = (m.codigo || '').toUpperCase();
      inpDesc.value = (m.descricao || '').toUpperCase();
      persistDraft();
      inpQty.focus();
    },
  });

  attachAutocomplete(inpDesc, {
    getItems: () => getAllSuggestions().materials,
    filterItem: (m, q) => !q || (m.descricao || '').toLowerCase().includes(q) || (m.codigo || '').toLowerCase().includes(q),
    renderItem: (m) => ({ title: (m.descricao || '').toUpperCase(), subtitle: `Código: ${(m.codigo || '').toUpperCase()}` }),
    onSelect: (m) => {
      inpCode.value = (m.codigo || '').toUpperCase();
      inpDesc.value = (m.descricao || '').toUpperCase();
      persistDraft();
      inpQty.focus();
    },
  });

  inpDesc.addEventListener('input', () => {
    forceUppercase(inpDesc);
    persistDraft();
  });
  inpQty.addEventListener('input', () => {
    const clean = inpQty.value.replace(/\D/g, '');
    if (inpQty.value !== clean) inpQty.value = clean;
    persistDraft();
  });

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
    codigo: tr.querySelector('.mat-code').value.trim().toUpperCase(),
    descricao: tr.querySelector('.mat-desc').value.trim().toUpperCase(),
    quantidade: tr.querySelector('.mat-qty').value.trim(),
  }));
}

function persistDraft() {
  saveDraft(FORM_ID, {
    items: readItems(),
  });
}

function restoreDraft() {
  const draft = loadDraft(FORM_ID);
  elTbody.innerHTML = '';

  if (draft) {
    const items = Array.isArray(draft.items) && draft.items.length ? draft.items : [{}, {}];
    items.forEach(createItemRow);
    while (elTbody.children.length < 2) createItemRow();
  } else {
    createItemRow();
    createItemRow();
  }
}

document.getElementById('btn-add-item').addEventListener('click', () => {
  createItemRow();
  persistDraft();
});

restoreDraft();

initFormPage({
  validate: () => {
    let valid = true;
    let hasBadQty = false;
    let hasMissingText = false;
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
        if (empty) {
          valid = false;
          hasMissingText = true;
        }
      });

      const qtyRaw = qty.value.trim();
      const qtyInt = parseInt(qtyRaw, 10);
      const badQty = !/^\d+$/.test(qtyRaw) || !Number.isFinite(qtyInt) || qtyInt < 1;
      qty.classList.toggle('is-invalid', badQty);
      if (badQty) {
        valid = false;
        hasBadQty = true;
      }
    });

    if (filledCount === 0 && rows[0]) {
      rows[0].querySelector('.mat-code').classList.add('is-invalid');
      rows[0].querySelector('.mat-desc').classList.add('is-invalid');
      rows[0].querySelector('.mat-qty').classList.add('is-invalid');
      valid = false;
      hasMissingText = true;
    }

    if (!valid) {
      if (hasBadQty && !hasMissingText) {
        showToast('A quantidade do item não pode estar zerada ou vazia.', 'error');
      } else if (hasBadQty) {
        showToast('A quantidade do item não pode estar zerada ou vazia. Preencha também Código e Descrição.', 'error');
      } else {
        showToast('Preencha pelo menos um material com Código, Descrição e Quantidade.', 'error');
      }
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
        dateValue: formatDateBR(todayISO()),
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
  getFilename: () => `Materiais de Uso Loja - ${formatDateFile(todayISO())}.pdf`,
  onClear: () => {
    clearDraft(FORM_ID);
    elTbody.innerHTML = '';
    createItemRow();
    createItemRow();
  },
});
