import { initFormPage, renderDocHeader, renderDocStamp } from '../form-base.js';
import {
  getAllSuggestions,
  saveSupplier,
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
  addBusinessDays,
  maskCpfCnpj,
  isValidCpfCnpj,
  attachCurrencyMask,
  disableBrowserAutofill,
  showToast,
  cleanFilenamePart,
} from '../utils.js';

const FORM_ID = 'pagamento-pix';
clearDraft(FORM_ID);

const elReceiptDate = document.getElementById('pix-receipt-date');
const elDueDateDisplay = document.getElementById('pix-due-date-display');
const elSupplier = document.getElementById('pix-supplier');
const elCnpj = document.getElementById('pix-cnpj');
const elBank = document.getElementById('pix-bank');
const elAgency = document.getElementById('pix-agency');
const elAccount = document.getElementById('pix-account');
const elKey = document.getElementById('pix-key');
const elSameCnpj = document.getElementById('pix-same-cnpj');
const elNf = document.getElementById('pix-nf');
const elValue = document.getElementById('pix-value');

disableBrowserAutofill(elNf);
attachCurrencyMask(elValue);

function getDueDateISO() {
  return addBusinessDays(elReceiptDate.value, 5);
}

function updateDueDateDisplay() {
  const due = getDueDateISO();
  elDueDateDisplay.textContent = due ? formatDateBR(due) : '--/--/----';
}

function checkReceiptDateWarning() {
  const val = elReceiptDate.value;
  if (!val) return;
  const year = Number(val.split('-')[0]);
  if (!year || year < 2000) return;
  const today = todayISO();
  if (val > today) {
    showToast('Atenção: a data de recebimento da NF está no futuro.', 'info');
    return;
  }
  const diffDays = (new Date(today) - new Date(val)) / (1000 * 60 * 60 * 24);
  if (diffDays > 30) {
    showToast('Atenção: a data de recebimento da NF tem mais de 30 dias.', 'info');
  }
}

elReceiptDate.value = todayISO();
updateDueDateDisplay();

elReceiptDate.addEventListener('input', updateDueDateDisplay);
elReceiptDate.addEventListener('change', checkReceiptDateWarning);

elCnpj.addEventListener('input', () => {
  elCnpj.value = maskCpfCnpj(elCnpj.value);
  if (elSameCnpj && elSameCnpj.checked) {
    elKey.value = elCnpj.value;
  }
});

if (elSameCnpj) {
  elSameCnpj.addEventListener('change', () => {
    if (elSameCnpj.checked) {
      elKey.value = elCnpj.value;
      elKey.classList.remove('is-invalid');
    }
  });
}

elKey.addEventListener('input', () => {
  if (elSameCnpj && elSameCnpj.checked && elKey.value !== elCnpj.value) {
    elSameCnpj.checked = false;
  }
});

attachAutocomplete(elSupplier, {
  getItems: () => getAllSuggestions().suppliers,
  filterItem: (s, q) => !q || (s.nome || '').toLowerCase().includes(q) || (s.cnpj || '').includes(q),
  renderItem: (s) => ({
    title: s.nome,
    subtitle: [s.cnpj, s.banco ? `Banco: ${s.banco}` : '', s.chavePix ? `PIX: ${s.chavePix}` : ''].filter(Boolean).join(' • '),
  }),
  onSelect: (s) => {
    // Sobrescreve todos os dados cadastrais do fornecedor selecionado; nunca altera Nº NF nem Valor
    elSupplier.value = s.nome || '';
    elCnpj.value = s.cnpj || '';
    elBank.value = s.banco || '';
    elAgency.value = s.agencia || '';
    elAccount.value = s.conta || '';
    elKey.value = s.chavePix || '';
    if (elSameCnpj) {
      elSameCnpj.checked = Boolean(s.cnpj && s.chavePix && s.cnpj === s.chavePix);
    }
    [elSupplier, elCnpj, elBank, elAgency, elAccount, elKey].forEach((el) =>
      el.classList.remove('is-invalid')
    );
  },
});

initFormPage({
  validate: () => {
    const hasPixKey = Boolean(elKey.value.trim());
    const hasBankData = Boolean(
      elBank.value.trim() || elAgency.value.trim() || elAccount.value.trim()
    );

    const required = [
      elReceiptDate,
      elSupplier,
      elCnpj,
      elNf,
      elValue,
    ];

    if (!hasPixKey && !hasBankData) {
      required.push(elKey);
      [elBank, elAgency, elAccount].forEach((el) => el.classList.remove('is-invalid'));
    } else if (!hasPixKey && hasBankData) {
      elKey.classList.remove('is-invalid');
      required.push(elBank, elAgency, elAccount);
    } else {
      [elKey, elBank, elAgency, elAccount].forEach((el) => el.classList.remove('is-invalid'));
    }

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
      if (!hasPixKey && !hasBankData) {
        showToast('Informe a Chave PIX ou preencha os Dados Bancários (Banco, Agência e Conta).', 'error');
      } else {
        showToast('Preencha todos os campos obrigatórios corretamente.', 'error');
      }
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
    const bank = elBank.value.trim();
    const agency = elAgency.value.trim();
    const account = elAccount.value.trim();
    const pixKey = elKey.value.trim();

    const hasBankData = Boolean(bank || agency || account);
    const hasPixKey = Boolean(pixKey);

    const bankHighlightClass = !hasPixKey && hasBankData ? 'class="doc-pix-highlight"' : '';

    const bankSection = hasBankData
      ? `
      <table class="doc-grid">
        <tr>
          <th style="width:40%;">Banco</th>
          <th style="width:30%;">Agência</th>
          <th style="width:30%;">Conta</th>
        </tr>
        <tr>
          <td ${bankHighlightClass}>${escapeHtml(bank || '—')}</td>
          <td ${bankHighlightClass}>${escapeHtml(agency || '—')}</td>
          <td ${bankHighlightClass}>${escapeHtml(account || '—')}</td>
        </tr>
      </table>
      `
      : '';

    const pixSection = hasPixKey
      ? `
      <table class="doc-grid">
        <tr>
          <th>Chave PIX</th>
        </tr>
        <tr>
          <td class="doc-pix-highlight">${escapeHtml(pixKey)}</td>
        </tr>
      </table>
      `
      : '';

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
          <td class="doc-pix-highlight">${escapeHtml(formatDateBR(dueISO))}</td>
        </tr>
      </table>

      ${bankSection}
      ${pixSection}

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
  getFilename: () => {
    const datePart = formatDateFile(elReceiptDate.value || todayISO());
    const fornPart = cleanFilenamePart(elSupplier.value, 30);
    const nfPart = cleanFilenamePart(elNf.value, 20);
    const parts = ['Pagamento PIX', fornPart, nfPart ? `NF ${nfPart}` : '', datePart].filter(Boolean);
    return `${parts.join(' - ')}.pdf`;
  },
  onClear: () => {
    clearDraft(FORM_ID);
    elReceiptDate.value = todayISO();
    if (elSameCnpj) elSameCnpj.checked = false;
    [elSupplier, elCnpj, elBank, elAgency, elAccount, elKey, elNf, elValue].forEach((el) => {
      el.value = '';
      el.classList.remove('is-invalid');
    });
    updateDueDateDisplay();
  },
});
