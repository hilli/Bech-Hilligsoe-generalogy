// App shell: hash routing with view transitions, search, language, theme and PWA.
import { getLang, setLang, t } from './i18n.js';
import { createPicker } from './picker.js';
import { Store } from './store.js';
import { esc, icon, LOGO } from './ui.js';
import * as home from './views/home.js';
import * as people from './views/people.js';
import * as places from './views/places.js';
import * as relation from './views/relation.js';
import * as timeline from './views/timeline.js';
import * as tree from './views/tree.js';

const VIEWS = { home, tree, people, relation, timeline, places };
const ORDER = Object.keys(VIEWS);
const NAV_ICONS = { home: 'home', tree: 'tree', people: 'people', relation: 'relation', timeline: 'timeline', places: 'places' };
const root = document.documentElement;
const viewEl = document.getElementById('view');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const darkScheme = matchMedia('(prefers-color-scheme: dark)');

let store;
let current = null;
let hero = null;
let lastTree = null;

export function parseRoute(hash = location.hash) {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: VIEWS[parts[0]] ? parts[0] : 'home', params: parts.slice(1), query: new URLSearchParams(query) };
}

const ctx = {
  get store() { return store; },
  home() {
    const id = localStorage.getItem('home');
    return id && store.person(id) ? id : store.meta.root;
  },
  setHome(id) {
    localStorage.setItem('home', id);
    current?.instance.update(parseRoute());
  },
  hero: () => hero,
  setLastTree(id) { lastTree = id; updateNavLinks(); },
  // Updates the query string without triggering a navigation.
  setQuery(params) {
    const [path] = location.hash.split('?');
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    history.replaceState(history.state, '', `${path || '#/'}${qs ? `?${qs}` : ''}`);
  },
  toast,
};

// Runs a DOM update inside a view transition when supported.
function transition(update, kind = 'nav', dir = '') {
  if (!document.startViewTransition || reduceMotion.matches) {
    update();
    return null;
  }
  root.dataset.vt = kind;
  if (dir) root.dataset.dir = dir;
  const vt = document.startViewTransition(update);
  vt.finished.finally(() => {
    delete root.dataset.vt;
    delete root.dataset.dir;
    for (const el of document.querySelectorAll('[style*="view-transition-name"]')) el.style.viewTransitionName = '';
    hero = null;
  });
  return vt;
}

function mountView(route) {
  current?.instance.destroy?.();
  viewEl.replaceChildren();
  viewEl.className = `view view-${route.name}`;
  current = { name: route.name, instance: VIEWS[route.name].mount(viewEl, ctx, route) };
  updateNav();
}

function render(route, animate = true) {
  if (current?.name === route.name) {
    current.instance.update(route);
    return;
  }
  const dir = current ? (ORDER.indexOf(route.name) >= ORDER.indexOf(current.name) ? 'forward' : 'back') : '';
  const swap = () => {
    mountView(route);
    window.scrollTo(0, 0);
  };
  if (animate) transition(swap, 'nav', dir);
  else swap();
  if (!document.startViewTransition) hero = null;
}

// ------------------------------------------------------------------ chrome

function navHref(name) {
  if (name === 'tree') return `#/tree/${encodeURIComponent(lastTree ?? (store ? ctx.home() : ''))}`;
  return name === 'home' ? '#/' : `#/${name}`;
}

function renderChrome() {
  const links = (cls) => ORDER.map((name) => `<a class="${cls}" href="${navHref(name)}" data-nav="${name}">
    <span class="nav-pill" aria-hidden="true"></span>${icon(NAV_ICONS[name])}<span class="nav-label">${t(`nav.${name}`)}</span></a>`).join('');
  document.getElementById('nav').innerHTML = links('nav-link');
  document.getElementById('tabbar').innerHTML = links('tab-link');
  document.getElementById('brand').innerHTML = `${LOGO}<span class="brand-text"><span class="brand-name">Bech · Hilligsøe</span><span class="brand-sub">${t('brand.sub')}</span></span>`;
  const search = document.getElementById('search-input');
  search.placeholder = t('search.placeholder');
  search.setAttribute('aria-label', t('search.open'));
  const langSwitch = document.getElementById('lang-switch');
  langSwitch.setAttribute('aria-label', t('lang.label'));
  for (const b of langSwitch.children) b.setAttribute('aria-pressed', b.dataset.lang === getLang());
  const installBtn = document.getElementById('install-btn');
  installBtn.innerHTML = `${icon('install')}<span>${t('install')}</span>`;
  document.getElementById('search-toggle').setAttribute('aria-label', t('search.open'));
  document.title = t('home.title');
  updateThemeButton();
  updateNav();
}

function updateNavLinks() {
  for (const a of document.querySelectorAll('[data-nav]')) a.href = navHref(a.dataset.nav);
}

function updateNav() {
  for (const a of document.querySelectorAll('[data-nav]')) {
    const active = a.dataset.nav === current?.name;
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  updateNavLinks();
}

// ------------------------------------------------------------------ theme

const themePref = () => localStorage.getItem('theme') ?? 'auto';

function applyTheme() {
  const pref = themePref();
  const dark = pref === 'dark' || (pref === 'auto' && darkScheme.matches);
  root.dataset.scheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f1413' : '#f6f3ec');
  updateThemeButton();
}

function updateThemeButton() {
  const btn = document.getElementById('theme-btn');
  const toDark = root.dataset.scheme !== 'dark';
  btn.innerHTML = icon(toDark ? 'moon' : 'sun');
  btn.title = t(toDark ? 'theme.toDark' : 'theme.toLight');
  btn.setAttribute('aria-label', btn.title);
}

// Flip the visible scheme; flipping back to the system's scheme follows the system again.
function toggleTheme(e) {
  const next = root.dataset.scheme === 'dark' ? 'light' : 'dark';
  if (next === (darkScheme.matches ? 'dark' : 'light')) localStorage.removeItem('theme');
  else localStorage.setItem('theme', next);
  const vt = transition(applyTheme, 'theme');
  if (!vt) return;
  const x = e.clientX || innerWidth - 40;
  const y = e.clientY || 30;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  vt.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
    { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)', pseudoElement: '::view-transition-new(root)' },
  ));
}

// ------------------------------------------------------------------ toast & PWA

let toastTimer;
function toast(message, action) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(message)}</span>${action ? `<button class="btn btn-small">${esc(action.label)}</button>` : ''}`;
  el.querySelector('button')?.addEventListener('click', () => { action.run(); el.classList.remove('show'); });
  el.classList.add('show');
  clearTimeout(toastTimer);
  if (!action) toastTimer = setTimeout(() => el.classList.remove('show'), 4000);
}

function setupPwa() {
  const installBtn = document.getElementById('install-btn');
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    installBtn.hidden = true;
  });
  addEventListener('appinstalled', () => { installBtn.hidden = true; });

  if (!('serviceWorker' in navigator)) return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offerUpdate = (worker) => toast(t('update.ready'), {
      label: t('update.reload'),
      run: () => { reloading = true; worker.postMessage('skipWaiting'); },
    });
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state !== 'installed') return;
        if (navigator.serviceWorker.controller) offerUpdate(worker);
        else toast(t('offline.ready'));
      });
    });
  }).catch(() => {});
}

// ------------------------------------------------------------------ boot

function setupChromeEvents() {
  const search = document.getElementById('search-input');
  const header = document.querySelector('.topbar');
  createPicker(search, {
    store,
    onPick: (p) => {
      search.value = '';
      search.blur();
      header.classList.remove('search-open');
      location.hash = `#/tree/${encodeURIComponent(p.id)}`;
    },
  });
  search.addEventListener('blur', () => header.classList.remove('search-open'));
  document.getElementById('search-toggle').addEventListener('click', () => {
    header.classList.add('search-open');
    search.focus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    header.classList.add('search-open');
    search.focus();
  });

  document.getElementById('lang-switch').addEventListener('click', (e) => {
    const next = e.target.closest('[data-lang]')?.dataset.lang;
    if (!next || next === getLang()) return;
    transition(() => {
      setLang(next);
      renderChrome();
      mountView(parseRoute());
    }, 'lang');
  });
  document.getElementById('theme-btn').addEventListener('click', toggleTheme);
  darkScheme.addEventListener('change', applyTheme);

  // Morph the clicked person into the tree's focus card.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#/tree/"]');
    if (!link || current?.name === 'tree' || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const target = link.matches('[data-person]') ? link : link.querySelector('.avatar');
    if (!target) return;
    target.style.viewTransitionName = 'person-hero';
    hero = decodeURIComponent(link.getAttribute('href').slice('#/tree/'.length));
  }, true);

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="set-home"]');
    if (btn) ctx.setHome(btn.dataset.id);
  });

  addEventListener('hashchange', () => render(parseRoute()));
}

async function boot() {
  if (!document.startViewTransition) root.classList.add('no-vt');
  applyTheme();
  renderChrome();
  setupPwa();
  try {
    const res = await fetch('data/tree.json');
    if (!res.ok) throw new Error(res.statusText);
    store = new Store(await res.json());
  } catch {
    viewEl.innerHTML = `<section class="empty-state"><h1>${t('offline.title')}</h1><p>${t('offline.body')}</p>
      <button class="btn" onclick="location.reload()">${t('update.reload')}</button></section>`;
    return;
  }
  setupChromeEvents();
  render(parseRoute(), false);
  root.classList.add('ready');
}

boot();
