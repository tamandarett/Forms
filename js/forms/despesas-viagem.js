import { initFormPage, renderDocHeader, renderDocStamp } from '../form-base.js';
import {
  getAllSuggestions,
  addSimpleSuggestion,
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
  attachCurrencyMask,
  bindRowAutoExpand,
  showToast,
  sanitizeFilenamePart,
} from '../utils.js';

const FORM_ID = 'despesas-viagem';

const elName = document.getElementById('viagem-name');
const elDate = document.getElementById('viagem-date');
const elVehicle = document.getElementById('viagem-vehicle');
const elDest = document.getElementById('viagem-dest');
const elTbody = document.getElementById('viagem-tbody');

const elSumComb = document.getElementById('sum-comb');
const elSumToll = document.getElementById('sum-toll');
const elSumGeneral = document.getElementById('sum-general');

function addTollInput(tollStack, value = '') {
  const row = document.createElement('div');
  row.className = 'toll-row';
  row.innerHTML = `
    <input type="text" class="input exp-toll-item" placeholder="R$ 0,00" value="${escapeHtml(value)}" />
    <button type="button" class="btn btn-danger-ghost btn-sm btn-del-toll" title="Remover pedágio" style="padding:4px 7px;">&times;</button>
  `;

  const inp = row.querySelector('.exp-toll-item');
  attachCurrencyMask(inp, () => {
    recalculate();
    persistDraft();
  });

  row.querySelector('.btn-del-toll').addEventListener('click', () => {
    const allTolls = tollStack.querySelectorAll('.toll-row');
    if (allTolls.length <= 1) {
      inp.value = '';
    } else {
      row.remove();
    }
    recalculate();
    persistDraft();
  });

  const addBtn = tollStack.querySelector('.toll-add-btn');
  tollStack.insertBefore(row, addBtn);
}

function createExpenseRow(data = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="input exp-comb" placeholder="R$ 0,00" value="${escapeHtml(data.combustivel || '')}" /></td>
    <td><input type="text" class="input exp-maint" placeholder="R$ 0,00" value="${escapeHtml(data.manutencao || '')}" /></td>
    <td>
      <div class="toll-stack">
        <button type="button" class="btn btn-secondary btn-sm toll-add-btn">+ Pedágio</button>
      </div>
    </td>
    <td><input type="text" class="input exp-meal" placeholder="R$ 0,00" value="${escapeHtml(data.refeicao || '')}" /></td>
    <td><input type="text" class="input exp-other" placeholder="R$ 0,00" value="${escapeHtml(data.outros || '')}" /></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover linha">&times;</button>
    </td>
  `;

  const tollStack = tr.querySelector('.toll-stack');
  const tolls = Array.isArray(data.pedagios) && data.pedagios.length ? data.pedagios : [''];
  tolls.forEach((t) => addTollInput(tollStack, t));

  tr.querySelector('.toll-add-btn').addEventListener('click', () => {
    addTollInput(tollStack, '');
    const inputs = tollStack.querySelectorAll('.exp-toll-item');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  ['.exp-comb', '.exp-maint', '.exp-meal', '.exp-other'].forEach((sel) => {
    attachCurrencyMask(tr.querySelector(sel), () => {
      recalculate();
      persistDraft();
    });
  });

  tr.querySelector('.btn-del-row').addEventListener('click', () => {
    if (elTbody.children.length <= 2) {
      tr.querySelectorAll('input').forEach((inp) => (inp.value = ''));
      const extraTolls = tollStack.querySelectorAll('.toll-row');
      extraTolls.forEach((r, idx) => {
        if (idx > 0) r.remove();
      });
      recalculate();
      persistDraft();
      return;
    }
    tr.remove();
    recalculate();
    persistDraft();
  });

  bindRowAutoExpand(tr, elTbody, () => createExpenseRow());
  elTbody.appendChild(tr);
}

function readRows() {
  return Array.from(elTbody.querySelectorAll('tr')).map((tr) => {
    const combRaw = tr.querySelector('.exp-comb').value.trim();
    const maintRaw = tr.querySelector('.exp-maint').value.trim();
    const mealRaw = tr.querySelector('.exp-meal').value.trim();
    const otherRaw = tr.querySelector('.exp-other').value.trim();
    const tollRaws = Array.from(tr.querySelectorAll('.exp-toll-item')).map((inp) => inp.value.trim());
    const tollValues = tollRaws.map(parseNumber).filter((v) => v > 0);

    const combustivel = parseNumber(combRaw);
    const manutencao = parseNumber(maintRaw);
    const pedagio = tollValues.reduce((acc, v) => acc + v, 0);
    const refeicao = parseNumber(mealRaw);
    const outros = parseNumber(otherRaw);

    return {
      combRaw,
      maintRaw,
      tollRaws,
      tollValues,
      mealRaw,
      otherRaw,
      combustivel,
      manutencao,
      pedagio,
      refeicao,
      outros,
    };
  });
}

function recalculate() {
  const rows = readRows();
  let sumComb = 0;
  let sumMaint = 0;
  let sumToll = 0;
  let sumMeal = 0;
  let sumOther = 0;

  rows.forEach((r) => {
    sumComb += r.combustivel;
    sumMaint += r.manutencao;
    sumToll += r.pedagio;
    sumMeal += r.refeicao;
    sumOther += r.outros;
  });

  const general = sumComb + sumMaint + sumToll + sumMeal + sumOther;

  elSumComb.textContent = formatCurrency(sumComb);
  elSumToll.textContent = formatCurrency(sumToll);
  elSumGeneral.textContent = formatCurrency(general);

  return { rows, sumComb, sumMaint, sumToll, sumMeal, sumOther, general };
}

function persistDraft() {
  const rows = readRows().map((r) => ({
    combustivel: r.combRaw,
    manutencao: r.maintRaw,
    pedagios: r.tollRaws,
    refeicao: r.mealRaw,
    outros: r.otherRaw,
  }));

  saveDraft(FORM_ID, {
    name: elName.value,
    date: elDate.value,
    vehicle: elVehicle.value,
    dest: elDest.value,
    rows,
  });
}

function restoreDraft() {
  const draft = loadDraft(FORM_ID);
  elTbody.innerHTML = '';

  if (draft) {
    elName.value = draft.name || '';
    elDate.value = draft.date || todayISO();
    elVehicle.value = draft.vehicle || '';
    elDest.value = draft.dest || '';
    const rows = Array.isArray(draft.rows) && draft.rows.length ? draft.rows : [{}, {}];
    rows.forEach(createExpenseRow);
    while (elTbody.children.length < 2) createExpenseRow();
  } else {
    elDate.value = todayISO();
    createExpenseRow();
    createExpenseRow();
  }
  recalculate();
}

[elName, elDate, elVehicle, elDest].forEach((el) => el.addEventListener('input', persistDraft));
document.getElementById('btn-add-expense').addEventListener('click', () => {
  createExpenseRow();
  recalculate();
  persistDraft();
});

attachAutocomplete(elName, {
  getItems: () => getAllSuggestions().drivers,
  filterItem: (item, q) => !q || item.toLowerCase().includes(q),
  renderItem: (item) => ({ title: item }),
  onSelect: (item) => {
    elName.value = item;
    persistDraft();
  },
});

attachAutocomplete(elVehicle, {
  getItems: () => getAllSuggestions().vehicles,
  filterItem: (item, q) => !q || item.toLowerCase().includes(q),
  renderItem: (item) => ({ title: item }),
  onSelect: (item) => {
    elVehicle.value = item;
    persistDraft();
  },
});

attachAutocomplete(elDest, {
  getItems: () => getAllSuggestions().destinations,
  filterItem: (item, q) => !q || item.toLowerCase().includes(q),
  renderItem: (item) => ({ title: item }),
  onSelect: (item) => {
    elDest.value = item;
    persistDraft();
  },
});

restoreDraft();

initFormPage({
  validate: () => {
    let valid = true;
    [elName, elDate, elVehicle, elDest].forEach((el) => {
      const empty = !el.value.trim();
      el.classList.toggle('is-invalid', empty);
      if (empty) valid = false;
    });
    if (!valid) {
      showToast('Preencha Nome, Data, Veículo e Destino.', 'error');
    }
    return valid;
  },
  onBeforeExport: () => {
    addSimpleSuggestion('drivers', elName.value);
    addSimpleSuggestion('vehicles', elVehicle.value);
    addSimpleSuggestion('destinations', elDest.value);
  },
  renderDocument: (store) => {
    const totals = recalculate();
    const nonEmptyRows = totals.rows.filter(
      (r) => r.combustivel > 0 || r.manutencao > 0 || r.pedagio > 0 || r.refeicao > 0 || r.outros > 0
    );
    const displayRows = nonEmptyRows.length ? nonEmptyRows : totals.rows.slice(0, 1);

    const rowsHtml = displayRows
      .map((r) => {
        let tollCell = '-';
        if (r.pedagio > 0) {
          tollCell = escapeHtml(formatCurrency(r.pedagio));
          if (r.tollValues.length > 1) {
            const breakdown = r.tollValues.map((v) => escapeHtml(formatCurrency(v))).join(' + ');
            tollCell += `<div style="font-size:7.5pt; color:#718096;">(${breakdown})</div>`;
          }
        }

        return `
          <tr>
            <td class="text-right">${r.combustivel ? escapeHtml(formatCurrency(r.combustivel)) : '-'}</td>
            <td class="text-right">${r.manutencao ? escapeHtml(formatCurrency(r.manutencao)) : '-'}</td>
            <td class="text-right">${tollCell}</td>
            <td class="text-right">${r.refeicao ? escapeHtml(formatCurrency(r.refeicao)) : '-'}</td>
            <td class="text-right">${r.outros ? escapeHtml(formatCurrency(r.outros)) : '-'}</td>
          </tr>
        `;
      })
      .join('');

    return `
      ${renderDocHeader({
        title: 'RELATÓRIO DE DESPESAS DE VIAGENS',
        storeFullName: store.fullName,
        dateLabel: 'Data',
        dateValue: formatDateBR(elDate.value),
      })}

      <table class="doc-grid">
        <tr>
          <th style="width:45%;">Nome</th>
          <th style="width:27%;">Veículo</th>
          <th style="width:28%;">Destino</th>
        </tr>
        <tr>
          <td>${escapeHtml(elName.value.trim())}</td>
          <td>${escapeHtml(elVehicle.value.trim())}</td>
          <td>${escapeHtml(elDest.value.trim())}</td>
        </tr>
      </table>

      <table class="doc-table">
        <thead>
          <tr>
            <th class="text-right" style="width:20%;">Combustível</th>
            <th class="text-right" style="width:20%;">Manutenção</th>
            <th class="text-right" style="width:20%;">Pedágio</th>
            <th class="text-right" style="width:20%;">Refeição</th>
            <th class="text-right" style="width:20%;">Outros</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
        <tfoot>
          <tr>
            <td class="text-right">${escapeHtml(formatCurrency(totals.sumComb))}</td>
            <td class="text-right">${escapeHtml(formatCurrency(totals.sumMaint))}</td>
            <td class="text-right">${escapeHtml(formatCurrency(totals.sumToll))}</td>
            <td class="text-right">${escapeHtml(formatCurrency(totals.sumMeal))}</td>
            <td class="text-right">${escapeHtml(formatCurrency(totals.sumOther))}</td>
          </tr>
        </tfoot>
      </table>

      <table class="doc-grid" style="margin-top:8px;">
        <tr>
          <th style="width:70%;">Destino da Viagem</th>
          <th style="width:30%;" class="text-right">Total Geral</th>
        </tr>
        <tr>
          <td>${escapeHtml(elDest.value.trim())}</td>
          <td class="text-right doc-value-highlight">${escapeHtml(formatCurrency(totals.general))}</td>
        </tr>
      </table>

      <div class="doc-signature-row">
        <div class="doc-signature-block">
          <div class="doc-signature-line">Assinatura do Responsável / Viajante</div>
        </div>
      </div>

      ${renderDocStamp()}
    `;
  },
  getFilename: (store) => {
    const datePart = elDate.value || todayISO();
    const namePart = sanitizeFilenamePart(elName.value) || 'Viagem';
    return `Despesas_Viagem_${store.slug}_${datePart}_${namePart}.pdf`;
  },
  onClear: () => {
    clearDraft(FORM_ID);
    elDate.value = todayISO();
    [elName, elVehicle, elDest].forEach((el) => {
      el.value = '';
      el.classList.remove('is-invalid');
    });
    elTbody.innerHTML = '';
    createExpenseRow();
    createExpenseRow();
    recalculate();
  },
});
