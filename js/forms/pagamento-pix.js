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
  addBusinessDays,
  maskCpfCnpj,
  isValidCpfCnpj,
  attachCurrencyMask,
  disableBrowserAutofill,
  showToast,
  sanitizeFilenamePart,
} from '../utils.js';

const FORM_ID = 'pagamento-pix';

const elReceiptDate = document.getElementById('pix-receipt-date');
const elDueDateDisplay = document.getElementById('pix-due-date-display');
const elSupplier = document.getElementById('pix-supplier');
const elCnpj = document.getElementById('pix-cnpj');
const elBank = document.getElementById('pix-bank');
const elAgency = document.getElementById('pix-agency');
const elAccount = document.getElementById('pix-account');
const elKey = document.getElementById('pix-key');
const elNf = document.getElementById('pix-nf');
const elValue = document.getElementById('pix-value');

disableBrowserAutofill(elNf);
attachCurrencyMask(elValue, persistDraft);

function getDueDateISO() {
  return addBusinessDays(elReceiptDate.value, 5);
}

function updateDueDateDisplay() {
  const due = getDueDateISO();
  elDueDateDisplay.textContent = due ? formatDateBR(due) : '--/--/----';
}

function persistDraft() {
  saveDraft(FORM_ID, {
    receiptDate: elReceiptDate.value,
    supplier: elSupplier.value,
    cnpj: elCnpj.value,
    bank: elBank.value,
    agency: elAgency.value,
    account: elAccount.value,
    key: elKey.value,
    nf: elNf.value,
    value: elValue.value,
  });
}

function restoreDraft() {
  const draft = loadDraft(FORM_ID);
  if (draft) {
    elReceiptDate.value = draft.receiptDate || todayISO();
    elSupplier.value = draft.supplier || '';
    elCnpj.value = draft.cnpj || '';
    elBank.value = draft.bank || '';
    elAgency.value = draft.agency || '';
    elAccount.value = draft.account || '';
    elKey.value = draft.key || '';
    elNf.value = draft.nf || '';
    const v = parseNumber(draft.value);
    elValue.value = v > 0 ? formatCurrency(v) : '';
  } else {
    elReceiptDate.value = todayISO();
  }
  updateDueDateDisplay();
}

elReceiptDate.addEventListener('input', () => {
  updateDueDateDisplay();
  persistDraft();
});

elCnpj.addEventListener('input', () => {
  elCnpj.value = maskCpfCnpj(elCnpj.value);
  persistDraft();
});

[elSupplier, elBank, elAgency, elAccount, elKey, elNf].forEach((el) => {
  el.addEventListener('input', persistDraft);
});

attachAutocomplete(elSupplier, {
  getItems: () => getAllSuggestions().suppliers,
  filterItem: (s, q) => !q || (s.nome || '').toLowerCase().includes(q) || (s.cnpj || '').includes(q),
  renderItem: (s) => ({
    title: s.nome,
    subtitle: [s.cnpj, s.banco ? `Banco: ${s.banco}` : '', s.chavePix ? `PIX: ${s.chavePix}` : ''].filter(Boolean).join(' • '),
  }),
  onSelect: (s) => {
    // Preenche apenas dados do fornecedor; nunca preenche Nº NF nem Valor
    elSupplier.value = s.nome || '';
    if (s.cnpj) elCnpj.value = s.cnpj;
    if (s.banco) elBank.value = s.banco;
    if (s.agencia) elAgency.value = s.agencia;
    if (s.conta) elAccount.value = s.conta;
    if (s.chavePix) elKey.value = s.chavePix;
    persistDraft();
  },
});

restoreDraft();

initFormPage({
  validate: () => {
    const required = [
      elReceiptDate,
      elSupplier,
      elCnpj,
      elBank,
      elAgency,
      elAccount,
      elKey,
      elNf,
      elValue,
    ];

    let valid = true;
    required.forEach((el) => {
      const empty = !el.value.trim();
      el.classList.toggle('is-invalid', empty);
      if (empty) valid = false;
    });

    if (elCnpj.value.trim() && !isValidCpfCnpj(elCnpj.value)) {
      elCnpj.classList.add('is-invalid');
      showToast('CNPJ ou CPF inválido. Verifique os dígitos informados.', 'error');
      return false;
    }

    if (parseNumber(elValue.value) <= 0) {
      elValue.classList.add('is-invalid');
      valid = false;
    }

    if (!valid) {
      showToast('Preencha todos os campos obrigatórios corretamente.', 'error');
    }
    return valid;
  },
  onBeforeExport: () => {
    saveSupplier({
      nome: elSupplier.value,
      cnpj: elCnpj.value,
      banco: elBank.value,
      agencia: elAgency.value,
      conta: elAccount.value,
      chavePix: elKey.value,
    });
  },
  renderDocument: (store) => {
    const dueISO = getDueDateISO();
    const numericVal = parseNumber(elValue.value);

    return `
      ${renderDocHeader({
        title: 'PAGAMENTO BANCÁRIO',
        storeFullName: store.fullName,
        dateLabel: 'Vencimento',
        dateValue: formatDateBR(dueISO),
      })}

      <table class="doc-grid">
        <tr>
          <th style="width:52%;">Fornecedor</th>
          <th style="width:28%;">CNPJ / CPF</th>
          <th style="width:20%;">Vencimento</th>
        </tr>
        <tr>
          <td>${escapeHtml(elSupplier.value.trim())}</td>
          <td>${escapeHtml(elCnpj.value.trim())}</td>
          <td><strong>${escapeHtml(formatDateBR(dueISO))}</strong></td>
        </tr>
      </table>

      <table class="doc-grid">
        <tr>
          <th style="width:40%;">Banco</th>
          <th style="width:30%;">Agência</th>
          <th style="width:30%;">Conta</th>
        </tr>
        <tr>
          <td>${escapeHtml(elBank.value.trim())}</td>
          <td>${escapeHtml(elAgency.value.trim())}</td>
          <td>${escapeHtml(elAccount.value.trim())}</td>
        </tr>
      </table>

      <table class="doc-grid">
        <tr>
          <th>Chave PIX</th>
        </tr>
        <tr>
          <td class="doc-pix-highlight">${escapeHtml(elKey.value.trim())}</td>
        </tr>
      </table>

      <table class="doc-grid">
        <tr>
          <th style="width:50%;">Nº Nota Fiscal</th>
          <th style="width:50%;">Data de Recebimento da NF</th>
        </tr>
        <tr>
          <td>${escapeHtml(elNf.value.trim())}</td>
          <td>${escapeHtml(formatDateBR(elReceiptDate.value))}</td>
        </tr>
      </table>

      <table class="doc-grid">
        <tr>
          <th>Valor do Pagamento</th>
        </tr>
        <tr>
          <td class="doc-value-highlight">${escapeHtml(formatCurrency(numericVal))}</td>
        </tr>
      </table>

      ${renderDocStamp()}
    `;
  },
  getFilename: (store) => {
    const datePart = elReceiptDate.value || todayISO();
    const nfPart = sanitizeFilenamePart(elNf.value) || 'NF';
    return `Pagamento_PIX_${store.slug}_${datePart}_${nfPart}.pdf`;
  },
  onClear: () => {
    clearDraft(FORM_ID);
    elReceiptDate.value = todayISO();
    [elSupplier, elCnpj, elBank, elAgency, elAccount, elKey, elNf, elValue].forEach((el) => {
      el.value = '';
      el.classList.remove('is-invalid');
    });
    updateDueDateDisplay();
  },
});
