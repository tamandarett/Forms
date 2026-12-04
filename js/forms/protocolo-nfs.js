import { initFormPage, renderDocHeader, renderDocStamp } from '../form-base.js';
import {
  getAllSuggestions,
  saveSupplier,
  saveDraft,
  loadDraft,
  clearDraft,
} from '../storage.js';
import { attachAutocomplete } from '../autocomplete.js';
import {
  escapeHtml,
  formatCurrency,
  parseNumber,
  todayISO,
  formatDateBR,
  formatDateFile,
  attachCurrencyMask,
  disableBrowserAutofill,
  bindRowAutoExpand,
  showToast,
} from '../utils.js';

const FORM_ID = 'protocolo-nfs';

const elDate = document.getElementById('nfs-date');
const elNfsTbody = document.getElementById('nfs-tbody');
const elLancadasTbody = document.getElementById('lancadas-tbody');
const elBoletosTbody = document.getElementById('boletos-tbody');

const toggleLancadas = document.getElementById('toggle-lancadas');
const sectionLancadas = document.getElementById('section-lancadas');
const btnAddLancada = document.getElementById('btn-add-lancada');

const toggleBoletos = document.getElementById('toggle-boletos');
const sectionBoletos = document.getElementById('section-boletos');
const btnAddBoleto = document.getElementById('btn-add-boleto');

function createNfRow(data = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="input nf-num" placeholder="Nº NF" value="${escapeHtml(data.nf || '')}" /></td>
    <td><input type="text" class="input nf-forn" placeholder="Fornecedor" autocomplete="off" value="${escapeHtml(data.fornecedor || '')}" /></td>
    <td class="checkbox-cell"><input type="checkbox" class="nf-pix" ${data.pix ? 'checked' : ''} /></td>
    <td class="checkbox-cell"><input type="checkbox" class="nf-boleto" ${data.boleto ? 'checked' : ''} /></td>
    <td class="checkbox-cell"><input type="checkbox" class="nf-frete" ${data.frete ? 'checked' : ''} /></td>
    <td><input type="text" class="input nf-oc" placeholder="Nº O.C" value="${escapeHtml(data.oc || '')}" /></td>
    <td><input type="text" class="input nf-val" placeholder="R$ 0,00" value="${escapeHtml(data.valor || '')}" /></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover linha">&times;</button>
    </td>
  `;

  const nfInput = tr.querySelector('.nf-num');
  const fornInput = tr.querySelector('.nf-forn');
  const pixCheck = tr.querySelector('.nf-pix');
  const boletoCheck = tr.querySelector('.nf-boleto');
  const ocInput = tr.querySelector('.nf-oc');
  const valInput = tr.querySelector('.nf-val');

  disableBrowserAutofill(nfInput);
  disableBrowserAutofill(ocInput);
  attachCurrencyMask(valInput, persistDraft);

  // PIX e Boleto são mutuamente exclusivos
  pixCheck.addEventListener('change', () => {
    if (pixCheck.checked) boletoCheck.checked = false;
    persistDraft();
  });
  boletoCheck.addEventListener('change', () => {
    if (boletoCheck.checked) pixCheck.checked = false;
    persistDraft();
  });

  attachAutocomplete(fornInput, {
    getItems: () => getAllSuggestions().suppliers,
    filterItem: (s, q) => !q || (s.nome || '').toLowerCase().includes(q),
    renderItem: (s) => ({ title: s.nome, subtitle: s.cnpj || '' }),
    onSelect: (s) => {
      fornInput.value = s.nome || '';
      persistDraft();
    },
  });

  [nfInput, fornInput, ocInput].forEach((inp) => inp.addEventListener('input', persistDraft));
  [nfInput, fornInput].forEach((inp) =>
    inp.addEventListener('blur', () => checkDuplicateNfRow(tr))
  );
  tr.querySelector('.nf-frete').addEventListener('change', persistDraft);

  tr.querySelector('.btn-del-row').addEventListener('click', () => {
    if (elNfsTbody.children.length <= 2) {
      nfInput.value = '';
      fornInput.value = '';
      pixCheck.checked = false;
      boletoCheck.checked = false;
      tr.querySelector('.nf-frete').checked = false;
      ocInput.value = '';
      valInput.value = '';
      [nfInput, fornInput, valInput].forEach((inp) => inp.classList.remove('is-invalid'));
      refreshDuplicateHighlights();
      persistDraft();
      return;
    }
    tr.remove();
    refreshDuplicateHighlights();
    persistDraft();
  });

  bindRowAutoExpand(tr, elNfsTbody, () => createNfRow());
  elNfsTbody.appendChild(tr);
}

function createSimpleSubRow(tbody, data = {}, placeholderDesc = 'Descrição / Fornecedor') {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="input sub-nf" placeholder="Nº NF" value="${escapeHtml(data.nf || '')}" /></td>
    <td><input type="text" class="input sub-desc" placeholder="${escapeHtml(placeholderDesc)}" autocomplete="off" value="${escapeHtml(data.desc || '')}" /></td>
    <td><input type="text" class="input sub-val" placeholder="R$ 0,00" value="${escapeHtml(data.valor || '')}" /></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover linha">&times;</button>
    </td>
  `;

  const nfInput = tr.querySelector('.sub-nf');
  const descInput = tr.querySelector('.sub-desc');
  const valInput = tr.querySelector('.sub-val');

  disableBrowserAutofill(nfInput);
  attachCurrencyMask(valInput, persistDraft);

  attachAutocomplete(descInput, {
    getItems: () => getAllSuggestions().suppliers,
    filterItem: (s, q) => !q || (s.nome || '').toLowerCase().includes(q),
    renderItem: (s) => ({ title: s.nome, subtitle: s.cnpj || '' }),
    onSelect: (s) => {
      descInput.value = s.nome || '';
      persistDraft();
    },
  });

  [nfInput, descInput].forEach((inp) => inp.addEventListener('input', persistDraft));
  tr.querySelector('.btn-del-row').addEventListener('click', () => {
    if (tbody.children.length <= 2) {
      nfInput.value = '';
      descInput.value = '';
      valInput.value = '';
      persistDraft();
      return;
    }
    tr.remove();
    persistDraft();
  });

  bindRowAutoExpand(tr, tbody, () => createSimpleSubRow(tbody, {}, placeholderDesc));
  tbody.appendChild(tr);
}

function readNfsRows() {
  return Array.from(elNfsTbody.querySelectorAll('tr')).map((tr) => ({
    nf: tr.querySelector('.nf-num').value.trim(),
    fornecedor: tr.querySelector('.nf-forn').value.trim(),
    pix: tr.querySelector('.nf-pix').checked,
    boleto: tr.querySelector('.nf-boleto').checked,
    frete: tr.querySelector('.nf-frete').checked,
    oc: tr.querySelector('.nf-oc').value.trim(),
    valor: tr.querySelector('.nf-val').value.trim(),
  }));
}

function readSubRows(tbody) {
  return Array.from(tbody.querySelectorAll('tr')).map((tr) => ({
    nf: tr.querySelector('.sub-nf').value.trim(),
    desc: tr.querySelector('.sub-desc').value.trim(),
    valor: tr.querySelector('.sub-val').value.trim(),
  }));
}

function syncOptionalVisibility() {
  const showL = toggleLancadas.checked;
  sectionLancadas.classList.toggle('hidden', !showL);
  btnAddLancada.classList.toggle('hidden', !showL);
  if (showL) {
    while (elLancadasTbody.children.length < 2) {
      createSimpleSubRow(elLancadasTbody, {}, 'Fornecedor / Descrição');
    }
  }

  const showB = toggleBoletos.checked;
  sectionBoletos.classList.toggle('hidden', !showB);
  btnAddBoleto.classList.toggle('hidden', !showB);
  if (showB) {
    while (elBoletosTbody.children.length < 2) {
      createSimpleSubRow(elBoletosTbody, {}, 'Fornecedor / Descrição do Boleto');
    }
  }
}

function persistDraft() {
  saveDraft(FORM_ID, {
    date: elDate.value,
    nfs: readNfsRows(),
    showLancadas: toggleLancadas.checked,
    lancadas: readSubRows(elLancadasTbody),
    showBoletos: toggleBoletos.checked,
    boletos: readSubRows(elBoletosTbody),
  });
}

function refreshDuplicateHighlights() {
  const rows = Array.from(elNfsTbody.querySelectorAll('tr'));
  const counts = new Map();
  rows.forEach((r) => {
    const nf = r.querySelector('.nf-num').value.trim().toLowerCase();
    const forn = r.querySelector('.nf-forn').value.trim().toLowerCase();
    if (nf && forn) {
      const key = `${nf}||${forn}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  });
  rows.forEach((r) => {
    const nf = r.querySelector('.nf-num').value.trim().toLowerCase();
    const forn = r.querySelector('.nf-forn').value.trim().toLowerCase();
    const isDup = Boolean(nf && forn && (counts.get(`${nf}||${forn}`) || 0) > 1);
    r.style.backgroundColor = isDup ? '#FFFFF0' : '';
  });
}

function checkDuplicateNfRow(targetTr) {
  refreshDuplicateHighlights();
  if (targetTr.style.backgroundColor) {
    showToast(`Atenção: a NF ${targetTr.querySelector('.nf-num').value.trim()} deste fornecedor já foi lançada acima.`, 'info');
  }
}

function restoreDraft() {
  const draft = loadDraft(FORM_ID);
  elNfsTbody.innerHTML = '';
  elLancadasTbody.innerHTML = '';
  elBoletosTbody.innerHTML = '';

  // Data sempre travada na data atual do preenchimento
  elDate.value = todayISO();

  if (draft) {
    const nfs = Array.isArray(draft.nfs) && draft.nfs.length ? draft.nfs : [{}, {}];
    nfs.forEach(createNfRow);
    while (elNfsTbody.children.length < 2) createNfRow();

    toggleLancadas.checked = Boolean(draft.showLancadas);
    if (Array.isArray(draft.lancadas)) {
      draft.lancadas.forEach((r) => createSimpleSubRow(elLancadasTbody, r, 'Fornecedor / Descrição'));
    }

    toggleBoletos.checked = Boolean(draft.showBoletos);
    if (Array.isArray(draft.boletos)) {
      draft.boletos.forEach((r) => createSimpleSubRow(elBoletosTbody, r, 'Fornecedor / Descrição do Boleto'));
    }
  } else {
    createNfRow();
    createNfRow();
    toggleLancadas.checked = false;
    toggleBoletos.checked = false;
  }
  syncOptionalVisibility();
}

document.getElementById('btn-add-nf').addEventListener('click', () => {
  createNfRow();
  persistDraft();
});
btnAddLancada.addEventListener('click', () => {
  createSimpleSubRow(elLancadasTbody, {}, 'Fornecedor / Descrição');
  persistDraft();
});
btnAddBoleto.addEventListener('click', () => {
  createSimpleSubRow(elBoletosTbody, {}, 'Fornecedor / Descrição do Boleto');
  persistDraft();
});
toggleLancadas.addEventListener('change', () => {
  syncOptionalVisibility();
  persistDraft();
});
toggleBoletos.addEventListener('change', () => {
  syncOptionalVisibility();
  persistDraft();
});

restoreDraft();

function isNfRowEmpty(tr) {
  const nf = tr.querySelector('.nf-num').value.trim();
  const forn = tr.querySelector('.nf-forn').value.trim();
  const oc = tr.querySelector('.nf-oc').value.trim();
  const val = tr.querySelector('.nf-val').value.trim();
  const anyCheck =
    tr.querySelector('.nf-pix').checked ||
    tr.querySelector('.nf-boleto').checked ||
    tr.querySelector('.nf-frete').checked;
  return !nf && !forn && !oc && !val && !anyCheck;
}

initFormPage({
  validate: () => {
    let valid = true;
    if (!elDate.value) elDate.value = todayISO();

    const nfRows = Array.from(elNfsTbody.querySelectorAll('tr'));
    let filledCount = 0;

    nfRows.forEach((tr) => {
      const nf = tr.querySelector('.nf-num');
      const forn = tr.querySelector('.nf-forn');
      const val = tr.querySelector('.nf-val');

      if (isNfRowEmpty(tr)) {
        [nf, forn, val].forEach((inp) => inp.classList.remove('is-invalid'));
        return;
      }

      filledCount += 1;
      [nf, forn].forEach((inp) => {
        const empty = !inp.value.trim();
        inp.classList.toggle('is-invalid', empty);
        if (empty) valid = false;
      });
      const badVal = !val.value.trim() || parseNumber(val.value) <= 0;
      val.classList.toggle('is-invalid', badVal);
      if (badVal) valid = false;
    });

    if (filledCount === 0) {
      const firstTr = nfRows[0];
      if (firstTr) {
        firstTr.querySelector('.nf-num').classList.add('is-invalid');
        firstTr.querySelector('.nf-forn').classList.add('is-invalid');
        firstTr.querySelector('.nf-val').classList.add('is-invalid');
      }
      valid = false;
    }

    function validateSub(tbody, enabled) {
      if (!enabled) return;
      Array.from(tbody.querySelectorAll('tr')).forEach((tr) => {
        const nf = tr.querySelector('.sub-nf');
        const desc = tr.querySelector('.sub-desc');
        const val = tr.querySelector('.sub-val');
        const anyFilled = nf.value.trim() || desc.value.trim() || val.value.trim();
        if (!anyFilled) {
          [nf, desc, val].forEach((inp) => inp.classList.remove('is-invalid'));
          return;
        }
        [nf, desc].forEach((inp) => {
          const empty = !inp.value.trim();
          inp.classList.toggle('is-invalid', empty);
          if (empty) valid = false;
        });
        const badVal = !val.value.trim() || parseNumber(val.value) <= 0;
        val.classList.toggle('is-invalid', badVal);
        if (badVal) valid = false;
      });
    }

    validateSub(elLancadasTbody, toggleLancadas.checked);
    validateSub(elBoletosTbody, toggleBoletos.checked);

    if (!valid) {
      showToast('Verifique os campos obrigatórios destacados.', 'error');
    }
    return valid;
  },
  onBeforeExport: () => {
    readNfsRows().forEach((r) => {
      if (r.fornecedor) saveSupplier({ nome: r.fornecedor });
    });
  },
  renderDocument: (store) => {
    const nfs = readNfsRows().filter((r) => r.nf || r.fornecedor || r.valor || r.oc || r.pix || r.boleto || r.frete);
    const lancadas = toggleLancadas.checked
      ? readSubRows(elLancadasTbody).filter((r) => r.nf || r.desc || r.valor)
      : [];
    const boletos = toggleBoletos.checked
      ? readSubRows(elBoletosTbody).filter((r) => r.nf || r.desc || r.valor)
      : [];

    const nfsHtml = nfs
      .map(
        (r) => `
        <tr>
          <td>${escapeHtml(r.nf)}</td>
          <td>${escapeHtml(r.fornecedor)}</td>
          <td class="text-center">${r.pix ? 'SIM' : '--'}</td>
          <td class="text-center">${r.boleto ? 'SIM' : '--'}</td>
          <td class="text-center">${r.frete ? 'SIM' : '--'}</td>
          <td>${escapeHtml(r.oc || '-')}</td>
          <td class="text-right">${escapeHtml(formatCurrency(parseNumber(r.valor)))}</td>
        </tr>
      `
      )
      .join('');

    const lancadasSection = lancadas.length
      ? `
        <div class="doc-section-title">NF Lançadas</div>
        <table class="doc-table">
          <thead>
            <tr>
              <th style="width:16%;">Nº NF</th>
              <th>NF Lançadas</th>
              <th class="text-right" style="width:18%;">Valor</th>
            </tr>
          </thead>
          <tbody>
            ${lancadas
              .map(
                (r) => `
              <tr>
                <td>${escapeHtml(r.nf)}</td>
                <td>${escapeHtml(r.desc)}</td>
                <td class="text-right">${escapeHtml(formatCurrency(parseNumber(r.valor)))}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `
      : '';

    const boletosSection = boletos.length
      ? `
        <div class="doc-section-title">Boleto Avulso</div>
        <table class="doc-table">
          <thead>
            <tr>
              <th style="width:16%;">Nº NF</th>
              <th>Boleto Avulso</th>
              <th class="text-right" style="width:18%;">Valor</th>
            </tr>
          </thead>
          <tbody>
            ${boletos
              .map(
                (r) => `
              <tr>
                <td>${escapeHtml(r.nf)}</td>
                <td>${escapeHtml(r.desc)}</td>
                <td class="text-right">${escapeHtml(formatCurrency(parseNumber(r.valor)))}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `
      : '';

    return `
      ${renderDocHeader({
        title: 'NOTAS FISCAIS ENTRADA',
        storeFullName: store.fullName,
        dateLabel: 'Data',
        dateValue: formatDateBR(elDate.value),
      })}

      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:11%;">Nº NF</th>
            <th>Fornecedor</th>
            <th class="text-center" style="width:7%;">PIX</th>
            <th class="text-center" style="width:8%;">Boleto</th>
            <th class="text-center" style="width:8%;">Frete</th>
            <th style="width:12%;">Nº O.C</th>
            <th class="text-right" style="width:15%;">Valor</th>
          </tr>
        </thead>
        <tbody>
          ${nfsHtml}
        </tbody>
      </table>

      ${lancadasSection}
      ${boletosSection}

      <div class="doc-manual-footer">
        <div class="doc-manual-line">
          <strong>RECEBIDO:</strong>
          <span class="doc-blank-date"></span>
        </div>
        <div class="doc-manual-line">
          <span class="doc-checkbox-box">MANHÃ <span class="doc-box-square"></span></span>
          <span class="doc-checkbox-box">TARDE <span class="doc-box-square"></span></span>
        </div>
        <div class="doc-manual-line">
          <strong>DATA DE LANÇAMENTO:</strong>
          <span class="doc-blank-date"></span>
        </div>
        <div></div>
      </div>

      ${renderDocStamp()}
    `;
  },
  getFilename: () => `Protocolo NFs Entrada - ${formatDateFile(elDate.value || todayISO())}.pdf`,
  onClear: () => {
    clearDraft(FORM_ID);
    elDate.value = todayISO();
    elNfsTbody.innerHTML = '';
    elLancadasTbody.innerHTML = '';
    elBoletosTbody.innerHTML = '';
    toggleLancadas.checked = false;
    toggleBoletos.checked = false;
    createNfRow();
    createNfRow();
    syncOptionalVisibility();
  },
});
