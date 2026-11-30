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
  showToast,
  sanitizeFilenamePart,
} from '../utils.js';

const FORM_ID = 'despesas-viagem';

const elStore = document.getElementById('viagem-store');
const elName = document.getElementById('viagem-name');
const elDate = document.getElementById('viagem-date');
const elVehicle = document.getElementById('viagem-vehicle');
const elDest = document.getElementById('viagem-dest');
const elTbody = document.getElementById('viagem-tbody');

const elSumComb = document.getElementById('sum-comb');
const elSumOthers = document.getElementById('sum-others');
const elSumGeneral = document.getElementById('sum-general');

function createExpenseRow(data = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="input exp-liters" placeholder="0" inputmode="decimal" value="${escapeHtml(data.litros || '')}" /></td>
    <td><input type="text" class="input exp-fuel-price" placeholder="0,00" inputmode="decimal" value="${escapeHtml(data.valorLitro || '')}" /></td>
    <td><div class="calculated-box exp-fuel-total" style="min-height:35px; padding:6px 9px; font-size:0.85rem;">R$ 0,00</div></td>
    <td><input type="text" class="input exp-maint" placeholder="0,00" inputmode="decimal" value="${escapeHtml(data.manutencao || '')}" /></td>
    <td><input type="text" class="input exp-toll" placeholder="0,00" inputmode="decimal" value="${escapeHtml(data.pedagio || '')}" /></td>
    <td><input type="text" class="input exp-meal" placeholder="0,00" inputmode="decimal" value="${escapeHtml(data.refeicao || '')}" /></td>
    <td><input type="text" class="input exp-other" placeholder="0,00" inputmode="decimal" value="${escapeHtml(data.outros || '')}" /></td>
    <td class="text-center">
      <button type="button" class="btn btn-danger-ghost btn-sm btn-del-row" title="Remover linha">&times;</button>
    </td>
  `;

  tr.querySelectorAll('input').forEach((inp) => {
    inp.addEventListener('input', () => {
      recalculate();
      persistDraft();
    });
  });

  tr.querySelector('.btn-del-row').addEventListener('click', () => {
    if (elTbody.children.length <= 1) {
      showToast('Mantenha pelo menos uma linha de despesa.', 'info');
      return;
    }
    tr.remove();
    recalculate();
    persistDraft();
  });

  elTbody.appendChild(tr);
}

function readRows() {
  return Array.from(elTbody.querySelectorAll('tr')).map((tr) => {
    const litrosRaw = tr.querySelector('.exp-liters').value.trim();
    const valorLitroRaw = tr.querySelector('.exp-fuel-price').value.trim();
    const maintRaw = tr.querySelector('.exp-maint').value.trim();
    const tollRaw = tr.querySelector('.exp-toll').value.trim();
    const mealRaw = tr.querySelector('.exp-meal').value.trim();
    const otherRaw = tr.querySelector('.exp-other').value.trim();

    const litros = parseNumber(litrosRaw);
    const valorLitro = parseNumber(valorLitroRaw);
    const totalComb = litros * valorLitro;
    const manutencao = parseNumber(maintRaw);
    const pedagio = parseNumber(tollRaw);
    const refeicao = parseNumber(mealRaw);
    const outros = parseNumber(otherRaw);

    return {
      litrosRaw,
      valorLitroRaw,
      maintRaw,
      tollRaw,
      mealRaw,
      otherRaw,
      litros,
      valorLitro,
      totalComb,
      manutencao,
      pedagio,
      refeicao,
      outros,
      tr,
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
    r.tr.querySelector('.exp-fuel-total').textContent = formatCurrency(r.totalComb);
    sumComb += r.totalComb;
    sumMaint += r.manutencao;
    sumToll += r.pedagio;
    sumMeal += r.refeicao;
    sumOther += r.outros;
  });

  const othersTotal = sumMaint + sumToll + sumMeal + sumOther;
  const general = sumComb + othersTotal;

  elSumComb.textContent = formatCurrency(sumComb);
  elSumOthers.textContent = formatCurrency(othersTotal);
  elSumGeneral.textContent = formatCurrency(general);

  return { rows, sumComb, sumMaint, sumToll, sumMeal, sumOther, general };
}

function persistDraft() {
  const rows = readRows().map((r) => ({
    litros: r.litrosRaw,
    valorLitro: r.valorLitroRaw,
    manutencao: r.maintRaw,
    pedagio: r.tollRaw,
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
    const rows = Array.isArray(draft.rows) && draft.rows.length ? draft.rows : [{}, {}, {}];
    rows.forEach(createExpenseRow);
  } else {
    elDate.value = todayISO();
    createExpenseRow();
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
  onStoreChange: (store) => {
    elStore.value = store ? store.fullName : '';
  },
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
      (r) => r.litros > 0 || r.valorLitro > 0 || r.manutencao > 0 || r.pedagio > 0 || r.refeicao > 0 || r.outros > 0
    );
    const displayRows = nonEmptyRows.length ? nonEmptyRows : totals.rows.slice(0, 1);

    const rowsHtml = displayRows
      .map(
        (r) => `
        <tr>
          <td class="text-right">${r.litros ? escapeHtml(r.litros.toLocaleString('pt-BR')) : '-'}</td>
          <td class="text-right">${r.valorLitro ? escapeHtml(formatCurrency(r.valorLitro)) : '-'}</td>
          <td class="text-right">${r.totalComb ? escapeHtml(formatCurrency(r.totalComb)) : '-'}</td>
          <td class="text-right">${r.manutencao ? escapeHtml(formatCurrency(r.manutencao)) : '-'}</td>
          <td class="text-right">${r.pedagio ? escapeHtml(formatCurrency(r.pedagio)) : '-'}</td>
          <td class="text-right">${r.refeicao ? escapeHtml(formatCurrency(r.refeicao)) : '-'}</td>
          <td class="text-right">${r.outros ? escapeHtml(formatCurrency(r.outros)) : '-'}</td>
        </tr>
      `
      )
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
            <th colspan="3" class="text-center">Combustível</th>
            <th rowspan="2" class="text-right" style="vertical-align:middle;">Manutenção</th>
            <th rowspan="2" class="text-right" style="vertical-align:middle;">Pedágio</th>
            <th rowspan="2" class="text-right" style="vertical-align:middle;">Refeição</th>
            <th rowspan="2" class="text-right" style="vertical-align:middle;">Outros</th>
          </tr>
          <tr>
            <th class="text-right">Litros</th>
            <th class="text-right">Valor</th>
            <th class="text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="2">Total por Categoria</td>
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
    createExpenseRow();
    recalculate();
  },
});
