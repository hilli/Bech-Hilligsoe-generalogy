// Lifelines of everyone with dates on a shared time axis.
import { formatYear, possessive, t } from '../i18n.js';
import { displayName, esc, lifespan } from '../ui.js';

const HISTORY = [[1788], [1814], [1849], [1864], [1915], [1920], [1940, 1945]];
const OPEN_TAIL = 45;

export function mount(el, ctx, route) {
  const { store } = ctx;
  const now = new Date().getFullYear();
  const state = { scope: 'all', sort: 'born', history: true };

  const span = (p) => {
    const start = p.by ?? (p.dy ? p.dy - 50 : null);
    if (start == null) return null;
    if (p.dy) return { start, end: p.dy, kind: p.by ? 'closed' : 'unknown-start' };
    if (p.living) return { start, end: now, kind: 'living' };
    return { start, end: Math.min(start + OPEN_TAIL, now), kind: 'open' };
  };

  const render = () => {
    const homeId = ctx.home();
    const home = store.person(homeId);
    const direct = new Set([homeId, ...store.ancestors(homeId).keys()]);
    const rows = store.list
      .filter((p) => state.scope === 'all' || direct.has(p.id))
      .map((p) => ({ p, s: span(p) }));
    const dated = rows.filter((r) => r.s);
    const undated = rows.length - dated.length;
    dated.sort(state.sort === 'born'
      ? (a, b) => a.s.start - b.s.start || a.p.name.localeCompare(b.p.name, 'da')
      : (a, b) => (a.p.surname || '~').localeCompare(b.p.surname || '~', 'da') || a.s.start - b.s.start);
    const min = Math.floor(Math.min(...dated.map((r) => r.s.start)) / 50) * 50;
    const max = Math.ceil((now + 1) / 10) * 10;
    const pos = (y) => ((y - min) / (max - min)) * 100;
    const ticks = [];
    for (let y = min; y <= max; y += 50) ticks.push(`<span class="tl-tick" style="left:${pos(y)}%">${y}</span>`);
    const events = state.history ? HISTORY.filter(([y]) => y >= min) : [];
    const history = events.map(([y, end]) => `<div class="tl-history${end ? ' band' : ''}" style="left:${pos(y)}%;${end ? `width:${pos(end) - pos(y)}%` : ''}"></div>`).join('');
    const labels = events.map(([y, end]) => `<span class="tl-history-label" style="left:${pos(y)}%">${y}${end ? `–${String(end).slice(2)}` : ''} · ${esc(t(`history.${y}`))}</span>`).join('');

    const marriage = (p) => store.unions(p.id)
      .map((u) => u.family.events.find((e) => (e.tag === 'MARR' || e.tag === '_PRS') && e.date?.y))
      .filter(Boolean)
      .map((e) => `<span class="tl-dot" style="left:${pos(e.date.y)}%" title="${esc(t(`event.${e.tag}`))} ${e.date.y}"></span>`)
      .join('');

    el.innerHTML = `<header class="page-head">
      <h1 class="display">${t('timeline.title')}</h1>
      <p class="lead">${t('timeline.lead')}</p>
    </header>
    <div class="filters glass">
      <div class="seg" role="group">
        <button data-scope="all" aria-pressed="${state.scope === 'all'}">${t('timeline.all')}</button>
        <button data-scope="direct" aria-pressed="${state.scope === 'direct'}">${esc(t('timeline.direct', { name: possessive(home.given.split(' ')[0] || displayName(home)) }))}</button>
      </div>
      <div class="seg" role="group">
        <button data-sort="born" aria-pressed="${state.sort === 'born'}">${t('timeline.sort.born')}</button>
        <button data-sort="surname" aria-pressed="${state.sort === 'surname'}">${t('timeline.sort.surname')}</button>
      </div>
      <label class="toggle"><input type="checkbox" data-history ${state.history ? 'checked' : ''}><span>${t('timeline.history')}</span></label>
    </div>
    <div class="tl">
      <div class="tl-head"><span class="tl-name"></span><div class="tl-track tl-axis">${ticks.join('')}</div></div>
      <div class="tl-body">
        <div class="tl-overlay"><span class="tl-name"></span><div class="tl-track">${history}
          <div class="tl-now" style="left:${pos(now)}%"></div></div></div>
        ${labels ? `<div class="tl-lanes"><span class="tl-name"></span><div class="tl-track">${labels}</div></div>` : ''}
        ${dated.map(({ p, s }, i) => `<a class="tl-row" href="#/tree/${encodeURIComponent(p.id)}" title="${esc(`${displayName(p)} ${lifespan(store, p)}`)}">
          <span class="tl-name"><span class="tl-name-text">${esc(displayName(p))}</span><span class="tl-years">${esc(formatYear(store.birth(p)?.date) || '?')}</span></span>
          <span class="tl-track"><span class="tl-bar sex-${p.sex} kind-${s.kind}" style="left:${pos(s.start)}%;width:${Math.max(0.4, pos(s.end) - pos(s.start))}%;--i:${Math.min(i, 60)}"></span>${marriage(p)}</span>
        </a>`).join('')}
      </div>
    </div>
    ${undated ? `<p class="muted small">${t('timeline.undated', { n: undated })}</p>` : ''}`;

    el.querySelector('.filters').addEventListener('click', (e) => {
      const scope = e.target.closest('[data-scope]')?.dataset.scope;
      const sort = e.target.closest('[data-sort]')?.dataset.sort;
      if (scope) state.scope = scope;
      if (sort) state.sort = sort;
      if (scope || sort) render();
    });
    el.querySelector('[data-history]').addEventListener('change', (e) => {
      state.history = e.target.checked;
      render();
    });
    lanes.disconnect();
    if (el.querySelector('.tl-lanes')) lanes.observe(el.querySelector('.tl-axis'));
  };

  // Stack history labels into as few lanes as fit without overlapping. Labels that
  // would run off the right edge hang to the left of their line instead.
  const lanes = new ResizeObserver(() => {
    const track = el.querySelector('.tl-lanes .tl-track');
    if (!track) return;
    const limit = track.getBoundingClientRect().right;
    const rows = [];
    for (const label of track.children) {
      label.classList.remove('flip');
      const { left, width } = label.getBoundingClientRect();
      const flip = left + width > limit;
      label.classList.toggle('flip', flip);
      const [a, b] = flip ? [left - width, left] : [left, left + width];
      let lane = rows.findIndex((row) => row.every(([c, d]) => b + 8 < c || d + 8 < a));
      if (lane < 0) lane = rows.push([]) - 1;
      rows[lane].push([a, b]);
      label.style.setProperty('--lane', lane);
    }
    track.style.setProperty('--lanes', rows.length);
  });

  render();
  return { update: render, destroy: () => lanes.disconnect() };
}
