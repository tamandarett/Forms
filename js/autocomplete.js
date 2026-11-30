/**
 * Componente reutilizável de Autocomplete para preenchimento inteligente
 */

export function attachAutocomplete(inputEl, { getItems, filterItem, renderItem, onSelect }) {
  if (!inputEl) return;

  // Garante que o pai tenha position relative para posicionar o dropdown
  const parent = inputEl.parentElement;
  if (parent && getComputedStyle(parent).position === 'static') {
    parent.style.position = 'relative';
  }

  let listEl = null;
  let currentItems = [];
  let activeIndex = -1;

  function close() {
    if (listEl) {
      listEl.remove();
      listEl = null;
    }
    activeIndex = -1;
  }

  function selectIndex(idx) {
    const item = currentItems[idx];
    if (!item) return;
    onSelect(item);
    close();
  }

  function render() {
    const query = inputEl.value.trim().toLowerCase();
    const all = getItems() || [];
    currentItems = all.filter((item) => filterItem(item, query)).slice(0, 8);

    if (currentItems.length === 0) {
      close();
      return;
    }

    if (!listEl) {
      listEl = document.createElement('div');
      listEl.className = 'autocomplete-list';
      parent.appendChild(listEl);
    }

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

  inputEl.addEventListener('focus', render);
  inputEl.addEventListener('input', render);
  inputEl.addEventListener('blur', () => {
    setTimeout(close, 140);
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
