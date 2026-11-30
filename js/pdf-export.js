/**
 * Exportação de PDF e salvamento em pasta local via File System Access API + IndexedDB
 * Com fallback automático para download convencional em navegadores sem suporte.
 */

import { showToast } from './utils.js';

const IDB_NAME = 'TamandareFormulariosDB';
const IDB_STORE = 'settings';
const DIR_HANDLE_KEY = 'pdfDirectoryHandle';

export function supportsDirectoryPicker() {
  return typeof window.showDirectoryPicker === 'function';
}

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getSavedDirectoryHandle() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(DIR_HANDLE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveDirectoryHandle(handle) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const req = tx.objectStore(IDB_STORE).put(handle, DIR_HANDLE_KEY);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

export async function clearSavedDirectoryHandle() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).delete(DIR_HANDLE_KEY);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

export async function pickAndSaveDirectory() {
  if (!supportsDirectoryPicker()) {
    throw new Error('Navegador não suporta seleção de pasta local.');
  }
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  await saveDirectoryHandle(handle);
  return handle;
}

async function ensureWritePermission(dirHandle) {
  if (!dirHandle) return false;
  const opts = { mode: 'readwrite' };
  if ((await dirHandle.queryPermission(opts)) === 'granted') return true;
  if ((await dirHandle.requestPermission(opts)) === 'granted') return true;
  return false;
}

async function waitForImages(root) {
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignora erro de decode se imagem já carregou
        }
      }
    })
  );
}

export async function generatePdfBlob(element, filename) {
  if (typeof window.html2pdf !== 'function') {
    throw new Error('Biblioteca de PDF não carregada.');
  }

  // Cria overlay + clone posicionado em (0,0) para evitar PDF em branco por scroll/overflow/display:none
  const overlay = document.createElement('div');
  overlay.className = 'no-print';
  overlay.style.cssText =
    'position:fixed; inset:0; background:rgba(15,23,42,0.45); z-index:99998; display:flex; align-items:center; justify-content:center;';
  overlay.innerHTML =
    '<div style="background:#fff; padding:16px 24px; border-radius:10px; font-weight:600; color:#2D3748; box-shadow:0 10px 25px rgba(0,0,0,0.15);">Gerando PDF...</div>';

  const stage = document.createElement('div');
  stage.className = 'no-print';
  stage.style.cssText =
    'position:fixed; top:0; left:0; width:194mm; background:#FFFFFF; color:#1A202C; padding:0; margin:0; z-index:99997; pointer-events:none;';
  stage.innerHTML = element.innerHTML;

  document.body.appendChild(stage);
  document.body.appendChild(overlay);

  try {
    await waitForImages(stage);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const opt = {
      margin: [8, 8, 8, 8],
      filename,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#FFFFFF',
        scrollX: 0,
        scrollY: 0,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] },
    };

    return await window.html2pdf().set(opt).from(stage).outputPdf('blob');
  } finally {
    overlay.remove();
    stage.remove();
  }
}

export function triggerDownloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Gera PDF, salva na pasta configurada (ou faz download) e opcionalmente abre impressão.
 * Retorna { savedToFolder: boolean, folderName?: string, downloaded: boolean }
 */
export async function exportPdfDocument(element, filename, { openPrint = true } = {}) {
  let result = { savedToFolder: false, downloaded: false, pdfGenerated: false };

  try {
    const blob = await generatePdfBlob(element, filename);
    result.pdfGenerated = true;

    const dirHandle = await getSavedDirectoryHandle();
    if (dirHandle && supportsDirectoryPicker()) {
      try {
        const granted = await ensureWritePermission(dirHandle);
        if (granted) {
          const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(blob);
          await writable.close();
          result.savedToFolder = true;
          result.folderName = dirHandle.name;
          showToast(`PDF salvo na pasta "${dirHandle.name}": ${filename}`, 'success');
        }
      } catch (err) {
        console.warn('Falha ao salvar na pasta autorizada, usando download:', err);
      }
    }

    if (!result.savedToFolder) {
      triggerDownloadBlob(blob, filename);
      result.downloaded = true;
      showToast(`PDF baixado: ${filename}`, 'success');
    }
  } catch (err) {
    console.warn('Erro ao gerar PDF automaticamente:', err);
    showToast('Não foi possível gerar o arquivo PDF automaticamente. Você pode usar "Salvar como PDF" na janela de impressão.', 'info');
  }

  if (openPrint) {
    setTimeout(() => {
      window.print();
    }, 250);
  }

  return result;
}
