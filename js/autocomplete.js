/**
 * Componente reutilizável de Autocomplete para preenchimento inteligente
 * Usa posicionamento fixed no body para não ser cortado por tabelas com overflow-x: auto.
 */

export function attachAutocomplete(inputEl, { getItems, filterItem, renderItem, onSelect, showOnFocus = false }) {
  if (!inputEl) return;

  let listEl = null;
  let currentItems = [];
  let activeIndex = -1;

  function positionList() {
    if (!listEl || !document.body.contains(inputEl)) {
      close();
      return;
    }
    const rect = inputEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      close();
      return;
    }
    listEl.style.position = 'fixed';
    listEl.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 220) - 8))}px`;
    listEl.style.width = `${Math.max(rect.width, 220)}px`;
    listEl.style.right = 'auto';
    listEl.style.marginTop = '0';

    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 190 && rect.top > 210) {
      listEl.style.top = 'auto';
      listEl.style.bottom = `${window.innerHeight - rect.top + 4}px`;
    } else {
      listEl.style.bottom = 'auto';
      listEl.style.top = `${rect.bottom + 4}px`;
    }
  }

  function close() {
    if (listEl) {
      listEl.remove();
      listEl = null;
    }
    activeIndex = -1;
    window.removeEventListener('scroll', positionList, true);
    window.removeEventListener('resize', positionList);
  }

  function selectIndex(idx) {
    const item = currentItems[idx];
    if (!item) return;
    onSelect(item);
    close();
  }

  function render() {
    const query = inputEl.value.trim().toLowerCase();
    if (!query && !showOnFocus) {
      close();
      return;
    }
    const all = getItems() || [];
    currentItems = all.filter((item) => filterItem(item, query)).slice(0, 8);

    if (currentItems.length === 0) {
      close();
      return;
    }

    if (!listEl) {
      listEl = document.createElement('div');
      listEl.className = 'autocomplete-list no-print';
      document.body.appendChild(listEl);
      window.addEventListener('scroll', positionList, true);
      window.addEventListener('resize', positionList);
    }

    positionList();
    listEl.innerHTML = '';
    activeIndex = -1;

    currentItems.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'autocomplete-item';
      const { title, subtitle } = renderItem(item);

      const titleEl = document.createElement('div');
      titleEl.className = 'autocomplete-item-title';
      titleEl.textContent = title;
      row.appendChild(titleEl);

      if (subtitle) {
        const subEl = document.createElement('div');
        subEl.className = 'autocomplete-item-sub';
        subEl.textContent = subtitle;
        row.appendChild(subEl);
      }

      row.addEventListener('mousedown', (e) => {
        e.preventDefault();
        selectIndex(idx);
      });

      listEl.appendChild(row);
    });
  }

  function updateActive() {
    if (!listEl) return;
    const rows = listEl.querySelectorAll('.autocomplete-item');
    rows.forEach((r, i) => r.classList.toggle('is-active', i === activeIndex));
  }

  if (showOnFocus) {
    inputEl.addEventListener('focus', render);
  }
  inputEl.addEventListener('input', render);
  inputEl.addEventListener('blur', () => {
    setTimeout(close, 150);
  });

  inputEl.addEventListener('keydown', (e) => {
    if (!listEl) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = Math.min(activeIndex + 1, currentItems.length - 1);
      updateActive();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      updateActive();
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      selectIndex(activeIndex);
    } else if (e.key === 'Escape') {
      close();
    }
  });
}
