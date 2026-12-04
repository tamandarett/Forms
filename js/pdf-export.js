/**
 * Exportação de PDF (html2canvas 1.4.1 + jsPDF 2.5.2 locais)
 * e salvamento em pasta local via File System Access API + IndexedDB,
 * com fallback automático para download convencional em navegadores sem suporte.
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
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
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
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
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
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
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
          // ignora erro de decode caso já decodificado
        }
      }
    })
  );
}

/**
 * Coleta coordenadas Y (em px relativos ao stage) onde é seguro quebrar página
 */
function collectSafeBreakPoints(stage) {
  const stageRect = stage.getBoundingClientRect();
  const selectors = 'tr, .faxina-receipt, .doc-grid, .doc-manual-footer, .doc-signature-row, .doc-stamp-footer';
  const points = new Set();
  stage.querySelectorAll(selectors).forEach((el) => {
    const r = el.getBoundingClientRect();
    const bottomY = Math.round(r.bottom - stageRect.top);
    if (bottomY > 0) points.add(bottomY);
  });
  return Array.from(points).sort((a, b) => a - b);
}

export async function generatePdfBlob(element) {
  const html2canvasFn = window.html2canvas;
  const JsPDFClass = window.jspdf && window.jspdf.jsPDF;

  if (typeof html2canvasFn !== 'function' || typeof JsPDFClass !== 'function') {
    throw new Error('Bibliotecas locais de geração de PDF não carregadas.');
  }

  const PAGE_W_PX = 794;   // 210mm @ 96dpi
  const PAGE_H_PX = 1122;  // 297mm @ 96dpi
  const SCALE = 2;

  const overlay = document.createElement('div');
  overlay.className = 'no-print';
  overlay.style.cssText =
    'position:fixed; inset:0; background:rgba(15,23,42,0.45); z-index:99998; display:flex; align-items:center; justify-content:center;';
  overlay.innerHTML =
    '<div style="background:#fff; padding:16px 24px; border-radius:10px; font-weight:600; color:#2D3748; box-shadow:0 10px 25px rgba(0,0,0,0.15);">Gerando PDF...</div>';

  // Stage em position:absolute fora do viewport (em fluxo normal de bloco, sem position:fixed)
  const stage = document.createElement('div');
  stage.className = 'no-print';
  stage.style.cssText = [
    'position:absolute',
    'left:-10000px',
    'top:0',
    `width:${PAGE_W_PX}px`,
    `min-height:${PAGE_H_PX}px`,
    'padding:38px 42px',
    'box-sizing:border-box',
    'background:#FFFFFF',
    'color:#1A202C',
    'display:flex',
    'flex-direction:column',
  ].join(';');
  stage.innerHTML = element.innerHTML;

  document.body.appendChild(stage);
  document.body.appendChild(overlay);

  try {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
        // ignore
      }
    }
    await waitForImages(stage);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const totalHeightPx = Math.max(stage.scrollHeight, PAGE_H_PX);
    const safeBreaks = collectSafeBreakPoints(stage);

    const canvas = await html2canvasFn(stage, {
      scale: SCALE,
      useCORS: true,
      logging: false,
      backgroundColor: '#FFFFFF',
      width: PAGE_W_PX,
      height: totalHeightPx,
      windowWidth: 1120,
    });

    if (!canvas || canvas.width === 0 || canvas.height === 0) {
      throw new Error('Canvas de PDF vazio.');
    }

    const pdf = new JsPDFClass({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
      compress: true,
    });

    // Caso caiba em 1 única página A4 (com 8px de tolerância)
    if (totalHeightPx <= PAGE_H_PX + 8) {
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
      return pdf.output('blob');
    }

    // Múltiplas páginas: fatiamento respeitando quebras seguras de linha
    const MARGIN_V_MM = 10;
    const USABLE_H_MM = 297 - MARGIN_V_MM * 2;
    const PX_PER_MM = PAGE_W_PX / 210;
    const maxSlicePx = Math.floor(USABLE_H_MM * PX_PER_MM);

    let yOffsetPx = 0;
    let pageIndex = 0;

    while (yOffsetPx < totalHeightPx - 4) {
      let targetEndPx = Math.min(yOffsetPx + maxSlicePx, totalHeightPx);

      if (targetEndPx < totalHeightPx) {
        // Procura o maior ponto de quebra seguro entre 60% e 100% da altura útil
        const minAcceptPx = yOffsetPx + Math.floor(maxSlicePx * 0.6);
        const candidates = safeBreaks.filter((p) => p > minAcceptPx && p <= targetEndPx);
        if (candidates.length > 0) {
          targetEndPx = candidates[candidates.length - 1] + 2;
        }
      }

      const sliceHeightPx = targetEndPx - yOffsetPx;
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = Math.round(sliceHeightPx * SCALE);

      const ctx = sliceCanvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        Math.round(yOffsetPx * SCALE),
        canvas.width,
        sliceCanvas.height,
        0,
        0,
        sliceCanvas.width,
        sliceCanvas.height
      );

      if (pageIndex > 0) pdf.addPage();
      const sliceMm = sliceHeightPx / PX_PER_MM;
      const sliceImg = sliceCanvas.toDataURL('image/jpeg', 0.95);
      pdf.addImage(sliceImg, 'JPEG', 0, MARGIN_V_MM, 210, sliceMm);

      yOffsetPx = targetEndPx;
      pageIndex += 1;
    }

    return pdf.output('blob');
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
 */
export async function exportPdfDocument(element, filename, { openPrint = true } = {}) {
  const result = { savedToFolder: false, downloaded: false, pdfGenerated: false };

  try {
    const blob = await generatePdfBlob(element);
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
        if (err && err.name === 'NotFoundError') {
          await clearSavedDirectoryHandle();
        }
        console.warn('Falha ao salvar na pasta autorizada, usando download:', err);
      }
    }

    if (!result.savedToFolder) {
      triggerDownloadBlob(blob, filename);
      result.downloaded = true;
      showToast(`PDF baixado: ${filename}`, 'success');
    }
  } catch (err) {
    console.error('Erro ao gerar PDF automaticamente:', err);
    showToast('Não foi possível gerar o arquivo PDF automaticamente. Você pode usar "Salvar como PDF" na janela de impressão.', 'error');
  }

  if (openPrint) {
    setTimeout(() => {
      window.print();
    }, 250);
  }

  return result;
}
