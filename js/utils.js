/**
 * Utilitários compartilhados: datas, dias úteis, feriados nacionais, moeda e máscaras
 */

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCurrency(value) {
  const num = Number(value) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function parseNumber(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  const cleaned = String(raw)
    .replace(/R\$\s?/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return 0;

  // Se contém vírgula, assume padrão brasileiro (1.234,56)
  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const n = parseFloat(normalized);
    return Number.isFinite(n) ? n : 0;
  }
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBR(isoDate) {
  if (!isoDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate).trim());
  if (!match) return String(isoDate);
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatStamp(responsibleName) {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const name = (responsibleName || 'NÃO INFORMADO').trim().toUpperCase();
  return `${dd}/${mm}/${yy}, ${hh}:${min}, ${name}`;
}

/**
 * Calcula a data da Páscoa (algoritmo de Meeus/Jones/Butcher)
 */
function getEasterDate(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date, days) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Retorna Set com feriados nacionais brasileiros (YYYY-MM-DD) para o ano informado
 */
export function getNationalHolidays(year) {
  const holidays = new Set([
    `${year}-01-01`, // Confraternização Universal
    `${year}-04-21`, // Tiradentes
    `${year}-05-01`, // Dia do Trabalho
    `${year}-09-07`, // Independência do Brasil
    `${year}-10-12`, // Nossa Senhora Aparecida
    `${year}-11-02`, // Finados
    `${year}-11-15`, // Proclamação da República
    `${year}-11-20`, // Dia Nacional de Zumbi e da Consciência Negra
    `${year}-12-25`, // Natal
  ]);

  const easter = getEasterDate(year);
  holidays.add(toISODate(addDays(easter, -48))); // Segunda de Carnaval
  holidays.add(toISODate(addDays(easter, -47))); // Terça de Carnaval
  holidays.add(toISODate(addDays(easter, -2)));  // Sexta-feira Santa
  holidays.add(toISODate(addDays(easter, 60)));  // Corpus Christi

  return holidays;
}

/**
 * Soma N dias úteis a partir de uma data ISO (YYYY-MM-DD),
 * ignorando sábados, domingos e feriados nacionais brasileiros.
 */
export function addBusinessDays(isoDate, businessDays) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
  if (!match) return '';

  let current = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const holidayCache = new Map();
  let remaining = businessDays;

  while (remaining > 0) {
    current = addDays(current, 1);
    const dayOfWeek = current.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    const year = current.getFullYear();
    if (!holidayCache.has(year)) {
      holidayCache.set(year, getNationalHolidays(year));
    }
    if (holidayCache.get(year).has(toISODate(current))) continue;

    remaining -= 1;
  }

  return toISODate(current);
}

/**
 * Aplica máscara de CPF (11 dígitos) ou CNPJ (14 dígitos)
 */
export function maskCpfCnpj(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

export function isValidCPF(raw) {
  const cpf = String(raw || '').replace(/\D/g, '');
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(cpf[i]) * (10 - i);
  let d1 = (sum * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(cpf[i]) * (11 - i);
  let d2 = (sum * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === Number(cpf[10]);
}

export function isValidCNPJ(raw) {
  const cnpj = String(raw || '').replace(/\D/g, '');
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;

  const calcDigit = (base, weights) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += Number(base[i]) * weights[i];
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const d1 = calcDigit(cnpj, w1);
  if (d1 !== Number(cnpj[12])) return false;
  const d2 = calcDigit(cnpj, w2);
  return d2 === Number(cnpj[13]);
}

export function isValidCpfCnpj(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11) return isValidCPF(digits);
  if (digits.length === 14) return isValidCNPJ(digits);
  return false;
}

/**
 * Máscara monetária progressiva: 15000 -> R$ 150,00 | 1500000 -> R$ 15.000,00
 */
export function maskCurrencyValue(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 13);
  if (!digits || Number(digits) === 0) return '';
  const cents = Number(digits) / 100;
  return formatCurrency(cents);
}

export function attachCurrencyMask(inputEl, onChange = null) {
  if (!inputEl) return;
  inputEl.setAttribute('inputmode', 'numeric');
  disableBrowserAutofill(inputEl);

  if (inputEl.value) {
    const num = parseNumber(inputEl.value);
    inputEl.value = num > 0 ? formatCurrency(num) : '';
  }

  const moveCaretToEnd = () => {
    try {
      const len = inputEl.value.length;
      inputEl.setSelectionRange(len, len);
    } catch {
      // ignora inputs que não suportam selectionRange
    }
  };

  inputEl.addEventListener('focus', () => {
    setTimeout(moveCaretToEnd, 0);
  });

  inputEl.addEventListener('click', moveCaretToEnd);

  inputEl.addEventListener('input', () => {
    inputEl.value = maskCurrencyValue(inputEl.value);
    moveCaretToEnd();
    if (typeof onChange === 'function') onChange();
  });
}

export function disableBrowserAutofill(inputEl) {
  if (!inputEl) return;
  inputEl.setAttribute('autocomplete', 'off');
  inputEl.setAttribute('autocorrect', 'off');
  inputEl.setAttribute('autocapitalize', 'off');
  inputEl.setAttribute('spellcheck', 'false');
  inputEl.setAttribute('data-lpignore', 'true');
  inputEl.setAttribute('data-form-type', 'other');
}

/**
 * Converte automaticamente todo texto digitado em <input type="text"> / <textarea> para MAIÚSCULAS
 */
export function enableGlobalUppercase() {
  if (document.documentElement.dataset.uppercaseBound === '1') return;
  document.documentElement.dataset.uppercaseBound = '1';

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
    if (el instanceof HTMLInputElement && el.type && el.type !== 'text' && el.type !== 'search') return;
    if (el.readOnly || el.disabled) return;

    const upper = el.value.toUpperCase();
    if (el.value !== upper) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      el.value = upper;
      try {
        el.setSelectionRange(start, end);
      } catch {
        // ignora inputs sem suporte a selectionRange
      }
    }
  });
}

/**
 * Garante que ao focar/clicar em um campo da última linha do tbody, uma nova linha seja adicionada
 */
export function bindRowAutoExpand(tr, tbody, createRowFn) {
  tr.addEventListener('focusin', (e) => {
    if (e.target instanceof Element && e.target.closest('button')) return;
    if (tr === tbody.lastElementChild) {
      createRowFn();
    }
  });
}

export function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container no-print';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3600);
}

export function sanitizeFilenamePart(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

export function cleanFilenamePart(str, maxLen = 40) {
  return String(str || '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function formatDateFile(isoDate) {
  const br = formatDateBR(isoDate || todayISO());
  return br.replace(/\//g, '-');
}

/**
 * Pop-up moderno de confirmação (substitui window.confirm)
 */
export function showConfirmModal({
  title = 'Confirmar ação',
  message = 'Tem certeza que deseja continuar?',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  danger = true,
} = {}) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop no-print';
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" style="max-width:420px;">
        <div class="modal-header">
          <h3>${escapeHtml(title)}</h3>
        </div>
        <div class="modal-body">
          <p style="margin:0; font-size:0.94rem; color:var(--color-text); line-height:1.5;">
            ${escapeHtml(message)}
          </p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-primary' : 'btn-primary'}" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    function close(result) {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      resolve(result);
    }

    function onKey(e) {
      if (e.key === 'Escape') close(false);
    }

    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close(false);
    });
    backdrop.querySelector('[data-action="cancel"]').addEventListener('click', () => close(false));
    backdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => close(true));

    document.body.appendChild(backdrop);
    backdrop.querySelector('[data-action="confirm"]').focus();
  });
}
