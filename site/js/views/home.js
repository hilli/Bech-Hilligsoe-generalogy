// Overview: hero with fan art, statistics, surnames and small curiosities.
import { formatDate, formatDayMonth, t } from '../i18n.js';
import { fanSvg } from '../fan.js';
import { avatar, displayName, esc, icon, lifespan, personChip } from '../ui.js';

const firstName = (p) => p.given.split(/\s+/)[0] ?? '';

function stats(store) {
  const years = store.list.map((p) => p.by).filter(Boolean);
  const surnames = new Map();
  for (const p of store.list) if (p.surname) surnames.set(p.surname, (surnames.get(p.surname) ?? 0) + 1);
  return {
    from: Math.min(...years),
    to: Math.max(...years),
    years,
    surnames: [...surnames].sort((a, b) => b[1] - a[1]),
  };
}

function decadeChart(years) {
  const counts = new Map();
  for (const y of years) counts.set(Math.floor(y / 10) * 10, (counts.get(Math.floor(y / 10) * 10) ?? 0) + 1);
  const first = Math.min(...counts.keys());
  const last = Math.max(...counts.keys());
  const max = Math.max(...counts.values());
  const bars = [];
  for (let d = first, i = 0; d <= last; d += 10, i++) {
    const n = counts.get(d) ?? 0;
    bars.push(`<div class="bar" style="--v:${n / max};--i:${i}" title="${d}–${d + 9}: ${n}">
      <span class="bar-fill"></span>${d % 50 === 0 ? `<span class="bar-label">${d}</span>` : ''}</div>`);
  }
  return `<div class="bars">${bars.join('')}</div>`;
}

function anniversaries(store) {
  const today = new Date();
  const tm = today.getMonth() + 1;
  const td = today.getDate();
  const dayOfYear = (m, d) => Math.floor((Date.UTC(2001, m - 1, d) - Date.UTC(2001, 0, 1)) / 864e5);
  const now = dayOfYear(tm, td);
  const items = [];
  for (const p of store.list) {
    for (const e of p.events) {
      if (!['BIRT', 'DEAT'].includes(e.tag) || !e.date?.d || !e.date.m || e.date.q) continue;
      const ahead = (dayOfYear(e.date.m, e.date.d) - now + 365) % 365;
      if (ahead <= 30) items.push({ p, e, ahead });
    }
  }
  items.sort((a, b) => a.ahead - b.ahead || a.e.date.y - b.e.date.y);
  return items.slice(0, 7).map(({ p, e, ahead }) => {
    const years = today.getFullYear() - e.date.y + (ahead && dayOfYear(e.date.m, e.date.d) < now ? 1 : 0);
    return `<li class="anniv${ahead === 0 ? ' is-today' : ''}">
      <span class="anniv-date">${icon('calendar')}${esc(ahead === 0 ? t('home.today') : formatDayMonth(e.date.m, e.date.d))}</span>
      <a href="#/tree/${encodeURIComponent(p.id)}" data-person="${esc(p.id)}">${esc(displayName(p))}</a>
      <span class="muted">${esc(`${t(`event.${e.tag}`).toLowerCase()} ${e.date.y} · ${t('home.birthday', { n: years })}`)}</span></li>`;
  }).join('');
}

function popularNames(store, sex) {
  const counts = new Map();
  for (const p of store.list) {
    const name = firstName(p);
    if (p.sex === sex && name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'da')).slice(0, 6);
  const max = top[0]?.[1] ?? 1;
  return top.map(([name, n], i) => `<li style="--v:${n / max};--i:${i}"><a href="#/people?q=${encodeURIComponent(name)}">${esc(name)}</a><span class="name-bar"></span><span class="muted">${n}</span></li>`).join('');
}

// The decorative hero fan uses whoever in the home person's direct line has
// the most known ancestors in the next five generations.
function fullestFan(store, homeId) {
  const known = (id) => [...store.ancestors(id).values()].filter((g) => g <= 5).length;
  let best = homeId;
  let most = known(homeId);
  for (const [id, gen] of store.ancestors(homeId)) {
    if (gen > 2) continue;
    const n = known(id);
    if (n > most) [best, most] = [id, n];
  }
  return best;
}

function render(store, ctx) {
  const s = stats(store);
  const homeId = ctx.home();
  const me = store.person(homeId);
  const artId = fullestFan(store, homeId);
  const art = fanSvg(store, artId, { depth: 5, labels: false, cls: 'fan-art' }).svg;
  const generations = store.generations();
  const maxSurname = s.surnames[0]?.[1] ?? 1;
  const cloud = s.surnames.slice(0, 36)
    .sort((a, b) => a[0].localeCompare(b[0], 'da'))
    .map(([name, n]) => `<a class="cloud-word" style="--w:${Math.sqrt(n / maxSurname)}" href="#/people?surname=${encodeURIComponent(name)}">${esc(name)}<sup>${n}</sup></a>`)
    .join('');
  const earliest = store.list.filter((p) => p.by).sort((a, b) => a.by - b.by).slice(0, 6);
  const longest = store.list
    .map((p) => ({ p, age: store.age(store.birth(p)?.date, store.death(p)?.date) }))
    .filter((x) => x.age != null)
    .sort((a, b) => b.age - a.age)
    .slice(0, 6);
  const upcoming = anniversaries(store);
  const statItems = [
    ['people', store.list.length],
    ['families', store.families.size],
    ['generations', generations],
    ['surnames', s.surnames.length],
    ['places', store.places.size],
    ['span', new Date().getFullYear() - s.from],
  ];
  const updated = store.meta.updated;

  return `<section class="hero">
    <div class="hero-text">
      <p class="kicker">${t('home.kicker')}</p>
      <h1 class="display">${t('home.title')}</h1>
      <p class="lead">${esc(t('home.lead', { people: store.list.length, generations, from: s.from }))}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#/tree/${encodeURIComponent(homeId)}">${icon('tree')}${t('home.explore')}</a>
        <a class="btn btn-ghost" href="#/people">${icon('people')}${t('home.browse')}</a>
      </div>
    </div>
    <a class="hero-art" href="#/tree/${encodeURIComponent(artId)}" aria-label="${esc(t('home.explore'))}">${art}</a>
  </section>

  <section class="stats">
    ${statItems.map(([key, n], i) => `<div class="stat" style="--i:${i}"><span class="stat-value" data-count="${n}">${n}</span><span class="stat-label">${t(`stat.${key}`)}</span></div>`).join('')}
  </section>

  <section class="grid-home">
    <article class="card-panel me-card">
      <h2>${t('home.me')}</h2>
      <a class="me" href="#/tree/${encodeURIComponent(homeId)}" data-person="${esc(homeId)}">
        ${avatar(me, 'lg')}<span><strong>${esc(displayName(me))}</strong><span class="muted">${esc(lifespan(store, me))}</span></span>
      </a>
      <p class="muted small">${t('home.meHint')}</p>
    </article>

    <article class="card-panel span-2">
      <h2>${t('home.surnames')}</h2>
      <div class="cloud">${cloud}</div>
    </article>

    <article class="card-panel span-2">
      <h2>${t('home.decades')}</h2>
      ${decadeChart(s.years)}
    </article>

    <article class="card-panel">
      <h2>${t('home.upcoming')}</h2>
      <ul class="plain anniv-list">${upcoming || `<li class="muted">–</li>`}</ul>
    </article>

    <article class="card-panel">
      <h2>${t('home.oldest')}</h2>
      <div class="chips stack">${earliest.map((p) => personChip(store, p)).join('')}</div>
    </article>

    <article class="card-panel">
      <h2>${t('home.longest')}</h2>
      <div class="chips stack">${longest.map(({ p, age }) => personChip(store, p, { note: t('years', { n: age }) })).join('')}</div>
    </article>

    <article class="card-panel">
      <h2>${t('home.names')}</h2>
      <div class="names">
        <div><h3>${t('home.men')}</h3><ol class="plain name-list sex-M">${popularNames(store, 'M')}</ol></div>
        <div><h3>${t('home.women')}</h3><ol class="plain name-list sex-F">${popularNames(store, 'F')}</ol></div>
      </div>
    </article>
  </section>

  <footer class="site-foot muted small">
    ${updated ? esc(t('home.updated', { date: formatDate(updated) })) : ''}${store.meta.software ? ` · ${esc(store.meta.software)}` : ''}
    · ${s.from}–${s.to}
  </footer>`;
}

// Counts the statistic numbers up from zero.
function countUp(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const node of el.querySelectorAll('[data-count]')) {
    const target = Number(node.dataset.count);
    const start = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 900);
      node.textContent = Math.round(target * (1 - (1 - k) ** 3)).toLocaleString();
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

export function mount(el, ctx) {
  const paint = (animate) => {
    el.innerHTML = render(ctx.store, ctx);
    el.querySelector('.hero-art').addEventListener('click', (e) => {
      const id = e.target.closest('[data-id]')?.dataset.id;
      if (id) {
        e.preventDefault();
        location.hash = `#/tree/${encodeURIComponent(id)}`;
      }
    });
    if (animate) countUp(el);
  };
  paint(true);
  return { update: () => paint(false) };
}
