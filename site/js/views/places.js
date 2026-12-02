// Places grouped by region, each listing what happened there.
import { eventLabel, formatDate, t } from '../i18n.js';
import { dateKey, norm } from '../store.js';
import { displayName, esc, icon } from '../ui.js';

const COUNTRIES = new Set(['Denmark', 'Danmark', 'Germany', 'Canada', 'Sweden', 'Norway', 'USA', 'United States']);

function region(place) {
  const parts = place.parts ?? [];
  const last = parts.at(-1);
  if (last === 'Denmark' || last === 'Danmark') return parts[2] || last;
  return parts.slice(1).filter(Boolean).at(-1) ?? '';
}

const shortName = (place) => place.parts.filter(Boolean).slice(0, 2).join(', ') || place.name;

function mapUrl(place) {
  if (place.lat != null && place.lon != null) return `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=13/${place.lat}/${place.lon}`;
  const parts = place.parts.filter(Boolean);
  if (parts.length < 2) return null;
  const query = COUNTRIES.has(parts.at(-1)) ? parts.join(', ') : `${parts[0]}, ${parts.at(-1)}, Danmark`;
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`;
}

function eventIndex(store) {
  const index = new Map();
  const add = (placeId, item) => {
    if (!placeId) return;
    if (!index.has(placeId)) index.set(placeId, []);
    index.get(placeId).push(item);
  };
  for (const p of store.list) for (const e of p.events) add(e.place, { e, people: [p.id] });
  for (const f of store.families.values()) {
    for (const e of f.events) add(e.place, { e, people: [f.husb, f.wife].filter(Boolean) });
  }
  for (const items of index.values()) items.sort((a, b) => (dateKey(a.e.date) ?? 1e9) - (dateKey(b.e.date) ?? 1e9));
  return index;
}

export function mount(el, ctx, route) {
  const { store } = ctx;
  const index = eventIndex(store);
  const places = [...store.places.values()]
    .filter((p) => index.has(p.id))
    .map((p) => ({ ...p, region: region(p), events: index.get(p.id), search: norm(p.name) }));
  const state = { q: '' };

  const placeHtml = (place, open) => {
    const map = mapUrl(place);
    const items = place.events.map(({ e, people }) => `<li>
      <span class="pl-date">${esc(e.date ? formatDate(e.date) : '–')}</span>
      <span class="pl-event">${esc(eventLabel(e.tag, e.type))}</span>
      <span class="pl-people">${people.map((id) => `<a href="#/tree/${encodeURIComponent(id)}" data-person="${esc(id)}">${esc(displayName(store.person(id)))}</a>`).join(' &amp; ')}</span>
    </li>`).join('');
    return `<details class="place" id="place-${esc(place.id)}"${open ? ' open' : ''}>
      <summary>${icon('places')}<span class="pl-name">${esc(shortName(place))}</span>
        <span class="pl-full muted">${esc(place.parts.filter(Boolean).slice(2).join(', '))}</span>
        <span class="pl-count">${esc(t('places.events', { n: place.events.length }))}</span></summary>
      <div class="pl-body">
        ${map ? `<a class="source-link" href="${esc(map)}" target="_blank" rel="noopener">${icon('external')}${t('places.map')}${place.lat != null ? ' · GPS' : ''}</a>` : ''}
        <ul class="plain pl-events">${items}</ul>
      </div>
    </details>`;
  };

  const list = (openId) => {
    const tokens = norm(state.q).split(/\s+/).filter(Boolean);
    const matches = places.filter((p) => tokens.every((tok) => p.search.includes(tok)));
    const groups = new Map();
    for (const p of matches) {
      const key = p.region || t('places.other');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }
    const total = (ps) => ps.reduce((s, p) => s + p.events.length, 0);
    const sorted = [...groups].sort((a, b) => total(b[1]) - total(a[1]));
    el.querySelector('.places-list').innerHTML = sorted.length
      ? sorted.map(([name, ps], gi) => `<section class="place-group" style="--i:${gi}">
          <h2 class="group-head">${esc(name)} <span class="muted">${esc(t('places.events', { n: total(ps) }))}</span></h2>
          ${ps.sort((a, b) => b.events.length - a.events.length || a.name.localeCompare(b.name, 'da')).map((p) => placeHtml(p, p.id === openId)).join('')}
        </section>`).join('')
      : `<p class="empty-state">${t('places.none')}</p>`;
  };

  const render = (r) => {
    el.innerHTML = `<header class="page-head">
      <h1 class="display">${t('places.title')}</h1>
      <p class="lead">${esc(t('places.lead', { n: places.length }))}</p>
    </header>
    <div class="filters glass">
      <label class="field grow">${icon('search')}<input type="search" placeholder="${t('places.filter')}" aria-label="${t('places.filter')}"></label>
    </div>
    <div class="places-list"></div>`;
    const input = el.querySelector('input');
    input.value = state.q;
    input.addEventListener('input', () => {
      state.q = input.value;
      list();
    });
    const openId = r.params[0];
    list(openId);
    const target = openId && el.querySelector(`#place-${CSS.escape(openId)}`);
    if (target) {
      target.classList.add('flash');
      requestAnimationFrame(() => target.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    }
  };

  render(route);
  return { update: render };
}
