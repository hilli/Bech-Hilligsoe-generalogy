// Searchable, filterable list of everyone in the tree.
import { getLang, t } from '../i18n.js';
import { norm } from '../store.js';
import { avatar, displayName, esc, icon, lifespan } from '../ui.js';

const SORTS = ['surname', 'given', 'born'];

function groupKey(p, sort) {
  if (sort === 'born') {
    if (!p.by) return '?';
    const decade = Math.floor(p.by / 10) * 10;
    return getLang() === 'da' ? `${decade}’erne` : `${decade}s`;
  }
  const name = (sort === 'given' ? p.given : p.surname)?.trim();
  if (!name) return '?';
  // Danish collation treats a leading "Aa" as "Å", so group it there too.
  return /^aa/i.test(name) ? 'Å' : name[0].toUpperCase();
}

function sorter(sort) {
  const cmp = (a, b) => a.localeCompare(b, 'da');
  const byName = (key, then) => (a, b) => !a[key] - !b[key] || cmp(a[key] ?? '', b[key] ?? '') || cmp(a[then] ?? '', b[then] ?? '');
  if (sort === 'born') return (a, b) => (a.by ?? 9999) - (b.by ?? 9999) || cmp(a.name, b.name);
  if (sort === 'given') return byName('given', 'surname');
  const bySurname = byName('surname', 'given');
  return (a, b) => bySurname(a, b) || (a.by ?? 0) - (b.by ?? 0);
}

function personCard(store, p, i) {
  const place = store.place(store.birth(p)?.place);
  const detail = [p.occupation, place?.parts.find(Boolean)].filter(Boolean).join(' · ');
  return `<a class="pcard sex-${p.sex}" href="#/tree/${encodeURIComponent(p.id)}" data-person="${esc(p.id)}" style="--i:${Math.min(i, 24)}">
    ${avatar(p)}<span class="pcard-text"><span class="pcard-name">${esc(displayName(p))}</span>
    <span class="pcard-life">${esc(lifespan(store, p))}</span>${detail ? `<span class="pcard-detail">${esc(detail)}</span>` : ''}</span></a>`;
}

export function mount(el, ctx, route) {
  const { store } = ctx;
  const surnames = [...new Set(store.list.map((p) => p.surname).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'da'));
  const state = {};

  const readRoute = (r) => {
    state.q = r.query.get('q') ?? '';
    state.sex = ['M', 'F'].includes(r.query.get('sex')) ? r.query.get('sex') : '';
    state.sort = SORTS.includes(r.query.get('sort')) ? r.query.get('sort') : 'surname';
    state.surname = r.query.get('surname') ?? '';
  };

  const shell = () => {
    el.innerHTML = `<header class="page-head">
      <h1 class="display">${t('people.title')}</h1>
      <p class="lead">${esc(t('people.lead', { n: store.list.length, s: surnames.length }))}</p>
    </header>
    <div class="filters glass">
      <label class="field grow">${icon('search')}<input type="search" name="q" placeholder="${t('people.filter')}" aria-label="${t('people.filter')}"></label>
      <div class="seg" role="group">
        <button data-sex="">${t('people.all')}</button><button data-sex="M">${t('people.men')}</button><button data-sex="F">${t('people.women')}</button>
      </div>
      <label class="field"><select name="surname" aria-label="${t('people.sort.surname')}"><option value="">${t('people.sort.surname')}: ${t('people.all').toLowerCase()}</option>
        ${surnames.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>
      <label class="field"><span class="field-label">${t('people.sort')}</span><select name="sort">
        ${SORTS.map((s) => `<option value="${s}">${t(`people.sort.${s}`)}</option>`).join('')}</select></label>
    </div>
    <p class="result-count muted" aria-live="polite"></p>
    <div class="people-groups"></div>`;
    el.querySelector('input[name=q]').value = state.q;
    el.querySelector('select[name=surname]').value = state.surname;
    el.querySelector('select[name=sort]').value = state.sort;

    el.querySelector('input[name=q]').addEventListener('input', (e) => { state.q = e.target.value; list(); });
    el.querySelector('select[name=surname]').addEventListener('change', (e) => { state.surname = e.target.value; list(); });
    el.querySelector('select[name=sort]').addEventListener('change', (e) => { state.sort = e.target.value; list(); });
    el.querySelector('.seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sex]');
      if (!b) return;
      state.sex = b.dataset.sex;
      list();
    });
    el.querySelector('.result-count').addEventListener('click', (e) => {
      if (!e.target.closest('[data-clear]')) return;
      Object.assign(state, { q: '', sex: '', surname: '' });
      el.querySelector('input[name=q]').value = '';
      el.querySelector('select[name=surname]').value = '';
      list();
    });
  };

  const list = () => {
    ctx.setQuery({ q: state.q, sex: state.sex, sort: state.sort === 'surname' ? '' : state.sort, surname: state.surname });
    for (const b of el.querySelectorAll('[data-sex]')) b.setAttribute('aria-pressed', String(b.dataset.sex === state.sex));
    const tokens = norm(state.q).split(/\s+/).filter(Boolean);
    const matches = store.list
      .filter((p) => (!state.sex || p.sex === state.sex)
        && (!state.surname || p.surname === state.surname)
        && tokens.every((tok) => p.search.includes(tok)))
      .sort(sorter(state.sort));
    const filtered = state.q || state.sex || state.surname;
    el.querySelector('.result-count').innerHTML = `${esc(t('people.showing', { n: matches.length, total: store.list.length }))}${filtered ? ` · <button class="link" data-clear>${t('people.clear')}</button>` : ''}`;
    const groups = new Map();
    for (const p of matches) {
      const k = groupKey(p, state.sort);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(p);
    }
    let i = 0;
    el.querySelector('.people-groups').innerHTML = matches.length
      ? [...groups].map(([k, ps]) => `<section class="people-group"><h2 class="group-head">${esc(k)}</h2>
          <div class="pgrid">${ps.map((p) => personCard(store, p, i++)).join('')}</div></section>`).join('')
      : `<p class="empty-state">${t('people.none')}</p>`;
  };

  readRoute(route);
  shell();
  list();

  return {
    update(r) {
      readRoute(r);
      shell();
      list();
    },
  };
}
