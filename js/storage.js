/**
 * Gerenciador de armazenamento local (localStorage)
 * - Loja configurada
 * - Responsável pelas informações (carimbo de rodapé)
 * - Sugestões inteligentes com deduplicação
 * - Rascunhos automáticos dos formulários
 */

const KEYS = {
  STORE_ID: 'tt_store_id',
  RESPONSIBLE: 'tt_responsible_name',
  COPIES: 'tt_print_copies',
  FAXINA_COUNT: 'tt_faxina_count',
  GUIDE_SEEN: 'tt_onboarding_seen',
  SUGGESTIONS: 'tt_suggestions_v1',
  DRAFT_PREFIX: 'tt_draft_',
};

const DEFAULT_SUGGESTIONS = {
  suppliers: [],      // { nome, cnpj, banco, agencia, conta, chavePix }
  materials: [],      // { codigo, descricao }
  professionals: [],  // string[]
  operators: [],      // string[]
  drivers: [],        // string[]
  vehicles: [],       // string[]
  destinations: [],   // string[]
  responsibles: [],   // string[]
  transferDocs: [],   // string[]
  driverVehicles: {},       // { [driverLower]: vehicle }
  professionalDefaults: {}, // { [profLower]: { valor, refeicao } }
};

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getSavedStoreId() {
  return safeGet(KEYS.STORE_ID) || '';
}

export function saveStoreId(storeId) {
  safeSet(KEYS.STORE_ID, storeId || '');
}

export function getSavedResponsible() {
  return safeGet(KEYS.RESPONSIBLE) || '';
}

export function saveResponsible(name, { recordSuggestion = true } = {}) {
  const clean = String(name || '').trim();
  safeSet(KEYS.RESPONSIBLE, clean);
  if (clean && recordSuggestion) addSimpleSuggestion('responsibles', clean);
}

export function getSavedCopies() {
  const raw = safeGet(KEYS.COPIES);
  return raw === '2' ? 2 : 1;
}

export function saveCopies(count) {
  safeSet(KEYS.COPIES, Number(count) === 2 ? '2' : '1');
}

export function getSavedFaxinaCount() {
  const n = parseInt(safeGet(KEYS.FAXINA_COUNT) || '', 10);
  return Number.isFinite(n) && n >= 1 && n <= 6 ? n : 1;
}

export function saveFaxinaCount(count) {
  const n = parseInt(count, 10);
  const valid = Number.isFinite(n) && n >= 1 && n <= 6 ? n : 1;
  safeSet(KEYS.FAXINA_COUNT, String(valid));
}

export function hasSeenGuide() {
  return safeGet(KEYS.GUIDE_SEEN) === '1';
}

export function markGuideSeen() {
  safeSet(KEYS.GUIDE_SEEN, '1');
}

export function getAllSuggestions() {
  const base = structuredClone(DEFAULT_SUGGESTIONS);
  const raw = safeGet(KEYS.SUGGESTIONS);
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;

    for (const key of Object.keys(base)) {
      if (Array.isArray(base[key])) {
        if (Array.isArray(parsed[key])) base[key] = parsed[key];
      } else if (parsed[key] && typeof parsed[key] === 'object' && !Array.isArray(parsed[key])) {
        base[key] = parsed[key];
      }
    }
    return base;
  } catch {
    return base;
  }
}

function saveAllSuggestions(data) {
  safeSet(KEYS.SUGGESTIONS, JSON.stringify(data));
}

/**
 * Adiciona um fornecedor ao histórico sem duplicar (atualiza se nome ou CNPJ coincidir)
 */
export function saveSupplier(supplier) {
  const nome = String(supplier?.nome || '').trim();
  if (!nome) return;
  const cnpj = String(supplier?.cnpj || '').trim();
  const entry = {
    nome,
    cnpj,
    banco: String(supplier?.banco || '').trim(),
    agencia: String(supplier?.agencia || '').trim(),
    conta: String(supplier?.conta || '').trim(),
    chavePix: String(supplier?.chavePix || '').trim(),
  };

  const data = getAllSuggestions();
  const normName = nome.toLowerCase();
  const normCnpj = cnpj.replace(/\D/g, '');

  const idx = data.suppliers.findIndex((s) => {
    const sName = (s.nome || '').toLowerCase();
    const sCnpj = (s.cnpj || '').replace(/\D/g, '');
    return sName === normName || (normCnpj && sCnpj === normCnpj);
  });

  if (idx >= 0) {
    // Mescla mantendo dados bancários se o novo registro vier apenas com nome
    const prev = data.suppliers[idx];
    data.suppliers[idx] = {
      nome: entry.nome || prev.nome,
      cnpj: entry.cnpj || prev.cnpj,
      banco: entry.banco || prev.banco,
      agencia: entry.agencia || prev.agencia,
      conta: entry.conta || prev.conta,
      chavePix: entry.chavePix || prev.chavePix,
    };
  } else {
    data.suppliers.unshift(entry);
  }

  data.suppliers = data.suppliers.slice(0, 150);
  saveAllSuggestions(data);
}

export function removeSupplier(index) {
  const data = getAllSuggestions();
  data.suppliers.splice(index, 1);
  saveAllSuggestions(data);
}

/**
 * Salva material (Código <-> Descrição) sem duplicar por código
 */
export function saveMaterial(codigo, descricao) {
  const cod = String(codigo || '').trim();
  const desc = String(descricao || '').trim();
  if (!cod || !desc) return;

  const data = getAllSuggestions();
  const normCod = cod.toLowerCase();
  const idx = data.materials.findIndex((m) => (m.codigo || '').toLowerCase() === normCod);

  if (idx >= 0) {
    data.materials[idx] = { codigo: cod, descricao: desc };
  } else {
    data.materials.unshift({ codigo: cod, descricao: desc });
  }
  data.materials = data.materials.slice(0, 300);
  saveAllSuggestions(data);
}

export function findMaterialByCode(codigo) {
  const norm = String(codigo || '').trim().toLowerCase();
  if (!norm) return null;
  const { materials } = getAllSuggestions();
  return materials.find((m) => (m.codigo || '').toLowerCase() === norm) || null;
}

export function removeMaterial(index) {
  const data = getAllSuggestions();
  data.materials.splice(index, 1);
  saveAllSuggestions(data);
}

/**
 * Adiciona item simples (string) em uma lista de sugestões sem duplicar
 */
export function addSimpleSuggestion(listKey, value) {
  const clean = String(value || '').trim();
  if (!clean) return;
  const data = getAllSuggestions();
  if (!Array.isArray(data[listKey])) return;

  const norm = clean.toLowerCase();
  const existingIdx = data[listKey].findIndex((item) => item.toLowerCase() === norm);
  if (existingIdx >= 0) {
    data[listKey].splice(existingIdx, 1);
  }
  data[listKey].unshift(clean);
  data[listKey] = data[listKey].slice(0, 80);
  saveAllSuggestions(data);
}

export function removeSimpleSuggestion(listKey, index) {
  const data = getAllSuggestions();
  if (!Array.isArray(data[listKey])) return;
  const [removed] = data[listKey].splice(index, 1);
  if (removed) {
    const norm = String(removed).trim().toLowerCase();
    if (listKey === 'drivers' && data.driverVehicles) {
      delete data.driverVehicles[norm];
    } else if (listKey === 'professionals' && data.professionalDefaults) {
      delete data.professionalDefaults[norm];
    }
  }
  saveAllSuggestions(data);
}

export function clearAllSuggestions() {
  saveAllSuggestions(structuredClone(DEFAULT_SUGGESTIONS));
}

export function saveDriverVehicle(driverName, vehicleName) {
  const d = String(driverName || '').trim().toLowerCase();
  const v = String(vehicleName || '').trim();
  if (!d || !v) return;
  const data = getAllSuggestions();
  data.driverVehicles[d] = v;
  saveAllSuggestions(data);
}

export function getDriverVehicle(driverName) {
  const d = String(driverName || '').trim().toLowerCase();
  if (!d) return '';
  const data = getAllSuggestions();
  return data.driverVehicles[d] || '';
}

export function saveProfessionalDefaults(profName, valor, refeicao) {
  const p = String(profName || '').trim().toLowerCase();
  if (!p) return;
  const data = getAllSuggestions();
  data.professionalDefaults[p] = {
    valor: String(valor || '').trim(),
    refeicao: String(refeicao || '').trim(),
  };
  saveAllSuggestions(data);
}

export function getProfessionalDefaults(profName) {
  const p = String(profName || '').trim().toLowerCase();
  if (!p) return null;
  const data = getAllSuggestions();
  return data.professionalDefaults[p] || null;
}

export function saveDraft(formId, draftObj) {
  safeSet(KEYS.DRAFT_PREFIX + formId, JSON.stringify(draftObj));
}

export function loadDraft(formId) {
  const raw = safeGet(KEYS.DRAFT_PREFIX + formId);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearDraft(formId) {
  safeRemove(KEYS.DRAFT_PREFIX + formId);
}
