import { initFormPage, renderDocStamp } from '../form-base.js';
import {
  getAllSuggestions,
  addSimpleSuggestion,
  saveProfessionalDefaults,
  getProfessionalDefaults,
  getSavedFaxinaCount,
  saveFaxinaCount,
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
  cleanFilenamePart,
  showToast,
} from '../utils.js';

const FORM_ID = 'pagamento-faxina';
clearDraft(FORM_ID);

const elCount = document.getElementById('fax-count');
const elContainer = document.getElementById('faxina-cards-container');
const btnReplicate = document.getElementById('btn-replicate-first');

function emptyReceipt() {
  return {
    data: '',
    profissional: '',
    valor: '',
    refeicao: '',
    operador: '',
  };
}

let receipts = Array.from({ length: 6 }, emptyReceipt);

function calcTotal(rec) {
  const hasVal = String(rec.valor || '').trim() !== '';
  const hasRef = String(rec.refeicao || '').trim() !== '';
  if (!hasVal && !hasRef) return null;
  return parseNumber(rec.valor) + parseNumber(rec.refeicao);
}

function renderEditorCards() {
  const count = Number(elCount.value) || 1;
  if (btnReplicate) {
    btnReplicate.classList.toggle('hidden', count <= 1);
  }
  while (receipts.length < count) receipts.push(emptyReceipt());

  elContainer.innerHTML = '';

  for (let i = 0; i < count; i++) {
    const rec = receipts[i];
    const total = calcTotal(rec);

    const card = document.createElement('div');
    card.style.cssText = 'border:1px solid var(--color-border); border-radius:var(--radius-sm); padding:16px; background:var(--color-surface-secondary);';
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <strong style="font-size:0.92rem;">Recibo #${i + 1}</strong>
        <span style="font-size:0.82rem; color:var(--color-text-secondary);">Total: <strong class="fax-card-total">${total !== null ? escapeHtml(formatCurrency(total)) : 'Em branco'}</strong></span>
      </div>
      <div class="form-grid">
        <div class="field col-4">
          <label>Data</label>
          <input type="date" class="input fax-data" value="${escapeHtml(rec.data)}" />
        </div>
        <div class="field col-8">
          <label>Profissional</label>
          <input type="text" class="input fax-prof" placeholder="Nome da diarista..." autocomplete="off" value="${escapeHtml(rec.profissional)}" />
        </div>
        <div class="field col-4">
          <label>Valor Diária (R$)</label>
          <input type="text" class="input fax-val" placeholder="R$ 0,00" value="${escapeHtml(rec.valor)}" />
        </div>
        <div class="field col-4">
          <label>Valor Refeição (R$)</label>
          <input type="text" class="input fax-ref" placeholder="R$ 0,00" value="${escapeHtml(rec.refeicao)}" />
        </div>
        <div class="field col-4">
          <label>Operador(a)</label>
          <input type="text" class="input fax-op" placeholder="Nome do operador(a)" autocomplete="off" value="${escapeHtml(rec.operador)}" />
        </div>
      </div>
    `;

    const inpData = card.querySelector('.fax-data');
    const inpProf = card.querySelector('.fax-prof');
    const inpVal = card.querySelector('.fax-val');
    const inpRef = card.querySelector('.fax-ref');
    const inpOp = card.querySelector('.fax-op');
    const lblTotal = card.querySelector('.fax-card-total');

    const update = () => {
      receipts[i] = {
        data: inpData.value,
        profissional: inpProf.value,
        valor: inpVal.value,
        refeicao: inpRef.value,
        operador: inpOp.value,
      };
      const t = calcTotal(receipts[i]);
      lblTotal.textContent = t !== null ? formatCurrency(t) : 'Em branco';
    };

    attachCurrencyMask(inpVal, update);
    attachCurrencyMask(inpRef, update);
    [inpData, inpProf, inpOp].forEach((el) => el.addEventListener('input', update));

    attachAutocomplete(inpProf, {
      getItems: () => getAllSuggestions().professionals,
      filterItem: (item, q) => !q || item.toLowerCase().includes(q),
      renderItem: (item) => {
        const defs = getProfessionalDefaults(item);
        const parts = [];
        if (defs?.valor) parts.push(`Diária: ${defs.valor}`);
        if (defs?.refeicao) parts.push(`Refeição: ${defs.refeicao}`);
        return { title: item, subtitle: parts.join(' • ') };
      },
      showOnFocus: true,
      onSelect: (item) => {
        inpProf.value = item;
        const defs = getProfessionalDefaults(item);
        if (defs) {
          inpVal.value = defs.valor || '';
          inpRef.value = defs.refeicao || '';
        }
        update();
      },
    });

    attachAutocomplete(inpOp, {
      getItems: () => getAllSuggestions().operators,
      filterItem: (item, q) => !q || item.toLowerCase().includes(q),
      renderItem: (item) => ({ title: item }),
      onSelect: (item) => {
        inpOp.value = item;
        update();
      },
    });

    elContainer.appendChild(card);
  }
}

elCount.addEventListener('change', () => {
  saveFaxinaCount(elCount.value);
  renderEditorCards();
});

btnReplicate.addEventListener('click', () => {
  const first = receipts[0] || emptyReceipt();
  const count = Number(elCount.value) || 1;
  for (let i = 1; i < count; i++) {
    receipts[i] = { ...first };
  }
  renderEditorCards();
  showToast('Dados do Recibo #1 replicados para todos os recibos da folha.', 'success');
});

elCount.value = String(getSavedFaxinaCount());
renderEditorCards();

initFormPage({
  allowMultipleCopies: false,
  validate: () => true, // Nenhum campo obrigatório
  onBeforeExport: () => {
    const count = Number(elCount.value) || 1;
    for (let i = 0; i < count; i++) {
      const r = receipts[i];
      if (r?.profissional?.trim()) {
        addSimpleSuggestion('professionals', r.profissional);
        if (r.valor?.trim() || r.refeicao?.trim()) {
          saveProfessionalDefaults(r.profissional, r.valor, r.refeicao);
        }
      }
      if (r?.operador?.trim()) addSimpleSuggestion('operators', r.operador);
    }
  },
  renderDocument: (store) => {
    const count = Number(elCount.value) || 1;
    const blocks = [];

    for (let i = 0; i < count; i++) {
      const r = receipts[i] || emptyReceipt();
      const total = calcTotal(r);
      const valText = String(r.valor || '').trim() ? formatCurrency(parseNumber(r.valor)) : '';
      const refText = String(r.refeicao || '').trim() ? formatCurrency(parseNumber(r.refeicao)) : '';
      const totalText = total !== null ? formatCurrency(total) : '';

      blocks.push(`
        <div class="faxina-receipt">
          <div class="faxina-receipt-head">
            <img src="../Logo/logo.png" alt="Tamandaré Tintas" />
            <span class="faxina-receipt-title">PAGAMENTO DE DIARISTA</span>
          </div>
          <table class="faxina-grid">
            <tr>
              <td class="faxina-lbl">LOJA:</td>
              <td class="faxina-val" colspan="2">${escapeHtml(store.fullName)}</td>
              <td class="faxina-lbl" style="width:12%;">DATA:</td>
              <td class="faxina-val" style="width:24%;">${r.data ? escapeHtml(formatDateBR(r.data)) : '____/____/________'}</td>
            </tr>
            <tr>
              <td class="faxina-lbl">PROFISSIONAL:</td>
              <td class="faxina-val" colspan="4">${escapeHtml(r.profissional.trim())}</td>
            </tr>
            <tr>
              <td class="faxina-lbl">VALOR:</td>
              <td class="faxina-val" style="width:22%;">${valText ? escapeHtml(valText) : 'R$'}</td>
              <td class="faxina-lbl" style="width:17%;">OPERADOR(A):</td>
              <td class="faxina-val" colspan="2">${escapeHtml(r.operador.trim())}</td>
            </tr>
            <tr>
              <td class="faxina-lbl">VALOR REFEIÇÃO:</td>
              <td class="faxina-val">${refText ? escapeHtml(refText) : 'R$'}</td>
              <td class="faxina-lbl" rowspan="2" style="vertical-align:middle;">ASS. DO RECEBEDOR(A):</td>
              <td class="faxina-val faxina-sign-box" colspan="2" rowspan="2"></td>
            </tr>
            <tr>
              <td class="faxina-lbl">VALOR TOTAL:</td>
              <td class="faxina-val"><strong>${totalText ? escapeHtml(totalText) : 'R$'}</strong></td>
            </tr>
          </table>
        </div>
        ${i < count - 1 ? '<div class="faxina-cut-line"></div>' : ''}
      `);
    }

    return `
      <div class="faxina-sheet-list">
        ${blocks.join('')}
      </div>
      ${renderDocStamp()}
    `;
  },
  getFilename: () => {
    const profPart = cleanFilenamePart(receipts[0]?.profissional, 30);
    const parts = ['Pagamento Diarista', profPart, formatDateFile(todayISO())].filter(Boolean);
    return `${parts.join(' - ')}.pdf`;
  },
  onClear: () => {
    clearDraft(FORM_ID);
    elCount.value = String(getSavedFaxinaCount());
    receipts = Array.from({ length: 6 }, emptyReceipt);
    renderEditorCards();
  },
});
