// Person search combobox, used by the header search and the relation pickers.
import { t } from './i18n.js';
import { avatar, displayName, esc, lifespan } from './ui.js';

let uid = 0;

export function createPicker(input, { store, onPick, limit = 8 }) {
  const list = document.createElement('div');
  list.className = 'picker-list';
  list.id = `picker-${++uid}`;
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  input.after(list);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  input.autocomplete = 'off';
  input.spellcheck = false;

  let items = [];
  let active = -1;

  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };

  const paint = () => {
    if (!input.value.trim()) return close();
    list.innerHTML = items.length
      ? items.map((p, i) => `<div class="picker-option${i === active ? ' active' : ''}" role="option" id="${list.id}-${i}" data-id="${esc(p.id)}" aria-selected="${i === active}">
          ${avatar(p, 'sm')}<span class="chip-text"><span class="chip-name">${esc(displayName(p))}</span><span class="chip-meta">${esc(lifespan(store, p))}</span></span></div>`).join('')
      : `<div class="picker-empty">${t('search.none')}</div>`;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (active >= 0) {
      input.setAttribute('aria-activedescendant', `${list.id}-${active}`);
      list.children[active]?.scrollIntoView({ block: 'nearest' });
    }
  };

  const choose = (id) => {
    close();
    onPick(store.person(id));
  };

  const onInput = () => {
    items = store.search(input.value, limit);
    active = items.length ? 0 : -1;
    paint();
  };

  input.addEventListener('input', onInput);
  input.addEventListener('focus', () => input.value.trim() && onInput());
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      paint();
    } else if (e.key === 'Enter' && active >= 0 && !list.hidden) {
      e.preventDefault();
      choose(items[active].id);
    } else if (e.key === 'Escape') {
      if (list.hidden) input.blur();
      close();
    }
  });
  // Keep focus in the input while clicking an option.
  list.addEventListener('pointerdown', (e) => e.preventDefault());
  list.addEventListener('click', (e) => {
    const option = e.target.closest('[data-id]');
    if (option) choose(option.dataset.id);
  });

  return { close, destroy: () => list.remove() };
}
