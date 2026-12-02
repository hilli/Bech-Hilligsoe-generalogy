// Interactive tree: animated hourglass chart, fan chart and a details panel.
import { t } from '../i18n.js';
import { fanSvg } from '../fan.js';
import { renderPanel } from '../panel.js';
import { H, W, layoutHourglass } from '../layout.js';
import { avatar, displayName, esc, icon, lifespan } from '../ui.js';

const LIMITS = { anc: [1, 8], desc: [0, 6], fan: [2, 8] };
const DEFAULTS = { anc: 3, desc: 3, fan: 6 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const desktop = matchMedia('(min-width: 900px)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function cardHtml(store, p, n) {
  const occupation = p.occupation ? `<span class="card-occ">${esc(p.occupation)}</span>` : '';
  return `${n.moreUp ? `<span class="card-more up" aria-hidden="true">${icon('up')}</span>` : ''}
    ${avatar(p)}<span class="card-text"><span class="card-name">${esc(displayName(p))}</span>
    <span class="card-life">${esc(lifespan(store, p))}</span>${occupation}</span>
    ${n.moreDown ? `<span class="card-more down" aria-hidden="true">${icon('down')}</span>` : ''}`;
}

const stepper = (kind) => `<div class="stepper" data-kind="${kind}">
  <span class="stepper-label">${t(kind === 'anc' ? 'tree.ancestors' : 'tree.descendants')}</span>
  <button data-step="-1" aria-label="−">${icon('minus')}</button><output></output><button data-step="1" aria-label="+">${icon('plus')}</button></div>`;

const zoomButton = (action, key, name) => `<button data-zoom="${action}" title="${t(key)}" aria-label="${t(key)}">${icon(name)}</button>`;

export function mount(el, ctx, route) {
  const { store } = ctx;
  const saved = (k) => clamp(Number(localStorage.getItem(`tree.${k}`) ?? DEFAULTS[k]) || DEFAULTS[k], ...LIMITS[k]);
  const state = {
    focus: null,
    mode: localStorage.getItem('tree.mode') === 'fan' ? 'fan' : 'hourglass',
    anc: saved('anc'),
    desc: saved('desc'),
    fan: saved('fan'),
    panel: localStorage.getItem('tree.panel') !== 'closed',
    expanded: false,
    cam: { x: 0, y: 0, k: 1 },
    cards: new Map(),
    bounds: null,
    moved: false,
    suppressClick: false,
  };

  el.innerHTML = `<div class="tree">
    <div class="tree-stage" tabindex="0" aria-label="${t('nav.tree')}">
      <div class="tree-world">
        <svg class="tree-edges" width="1" height="1" aria-hidden="true"></svg>
        <div class="tree-cards"></div>
        <div class="tree-fan"></div>
      </div>
    </div>
    <div class="tree-toolbar glass">
      <div class="seg" role="group">
        <button data-mode="hourglass">${icon('tree')}<span>${t('tree.hourglass')}</span></button>
        <button data-mode="fan">${icon('fan')}<span>${t('tree.fan')}</span></button>
      </div>
      ${stepper('anc')}${stepper('desc')}
    </div>
    <div class="tree-zoom glass">
      ${zoomButton('in', 'tree.zoomIn', 'plus')}${zoomButton('out', 'tree.zoomOut', 'minus')}
      ${zoomButton('fit', 'tree.fit', 'fit')}${zoomButton('center', 'tree.center', 'target')}${zoomButton('panel', 'tree.panel', 'panel')}
    </div>
    <aside class="tree-panel">
      <button class="sheet-handle" aria-label="${t('tree.panel')}"><span></span></button>
      <button class="panel-close btn-icon" aria-label="${t('person.close')}">${icon('close')}</button>
      <div class="panel-scroll"></div>
    </aside>
    <p class="tree-hint">${t('tree.hint')}</p>
  </div>`;

  const treeEl = el.querySelector('.tree');
  const stage = el.querySelector('.tree-stage');
  const world = el.querySelector('.tree-world');
  const edgesEl = el.querySelector('.tree-edges');
  const cardsEl = el.querySelector('.tree-cards');
  const fanEl = el.querySelector('.tree-fan');
  const panelEl = el.querySelector('.tree-panel');
  const panelScroll = el.querySelector('.panel-scroll');

  // ---------------------------------------------------------------- camera

  const applyCamera = (animate) => {
    world.classList.toggle('animate', Boolean(animate) && !reduceMotion.matches);
    world.style.transform = `translate(${state.cam.x}px, ${state.cam.y}px) scale(${state.cam.k})`;
  };

  // Visible area of the stage not covered by toolbars or the panel.
  const viewport = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const top = 64;
    if (!state.panel) return { w, h, top };
    if (desktop.matches) return { w: w - panelEl.offsetWidth - 24, h, top };
    return { w, h: h - (state.expanded ? h * 0.72 : 150), top };
  };
  const viewCenter = () => {
    const v = viewport();
    return [v.w / 2, v.top + (v.h - v.top) / 2];
  };

  // Fans fit whole. The hourglass zooms so its generations fit vertically,
  // keeping the focus centred horizontally since pedigrees grow very wide.
  const frame = (animate) => {
    const b = state.bounds;
    if (!b) return;
    const v = viewport();
    const [cx, cy] = viewCenter();
    const pad = 32;
    const availH = v.h - v.top - pad * 2;
    let k;
    let midX = 0;
    let midY = 0;
    if (state.mode === 'fan') {
      k = clamp(Math.min((v.w - pad * 2) / (b.maxX - b.minX), availH / (b.maxY - b.minY)), 0.3, 1.1);
      midX = (b.minX + b.maxX) / 2;
      midY = (b.minY + b.maxY) / 2;
    } else {
      // Fit every generation vertically and the immediate family horizontally.
      k = clamp(Math.min(availH / (b.maxY - b.minY), (v.w - pad * 2) / (2 * state.reach)), desktop.matches ? 0.62 : 0.5, defaultZoom());
      if ((b.maxY - b.minY) * k <= availH) midY = (b.minY + b.maxY) / 2;
    }
    state.cam = { x: cx - k * midX, y: cy - k * midY, k };
    state.moved = false;
    applyCamera(animate);
  };

  const zoomAt = (factor, sx, sy, animate) => {
    const k = clamp(state.cam.k * factor, 0.15, 2.2);
    const f = k / state.cam.k;
    state.cam.x = sx - (sx - state.cam.x) * f;
    state.cam.y = sy - (sy - state.cam.y) * f;
    state.cam.k = k;
    state.moved = true;
    applyCamera(animate);
  };
  const zoomCenter = (factor) => zoomAt(factor, ...viewCenter(), true);

  const fit = () => {
    const b = state.bounds;
    if (!b) return;
    const v = viewport();
    const pad = 28;
    const k = clamp(Math.min((v.w - pad * 2) / (b.maxX - b.minX), (v.h - v.top - pad) / (b.maxY - b.minY)), 0.15, 1.1);
    const [cx, cy] = viewCenter();
    state.cam.k = k;
    state.cam.x = cx - (k * (b.minX + b.maxX)) / 2;
    state.cam.y = cy - (k * (b.minY + b.maxY)) / 2;
    state.moved = true;
    applyCamera(true);
  };

  const defaultZoom = () => (desktop.matches ? 1 : 0.78);

  // ---------------------------------------------------------------- drawing

  const renderHourglass = (initial) => {
    const { nodes, edges } = layoutHourglass(store, state.focus, state.anc, state.desc);
    const next = new Map();
    const homeId = ctx.home();
    const heroId = ctx.hero();
    for (const n of nodes) {
      const p = store.person(n.id);
      let card = state.cards.get(n.key);
      const fresh = !card;
      if (fresh) {
        card = document.createElement('button');
        card.dataset.id = n.id;
        card.style.animationDelay = `${initial ? Math.abs(n.gen) * 80 : 200 + Math.abs(n.gen) * 60}ms`;
        card.addEventListener('animationend', () => card.classList.remove('entering'), { once: true });
        cardsEl.append(card);
      }
      card.innerHTML = cardHtml(store, p, n);
      card.className = `card sex-${p.sex} role-${n.role}${fresh || card.classList.contains('entering') ? ' entering' : ''}${n.id === homeId ? ' is-home' : ''}`;
      card.style.transform = `translate(${n.x - W / 2}px, ${n.y - H / 2}px)`;
      card.setAttribute('aria-label', `${displayName(p)}, ${lifespan(store, p)}`);
      if (n.role === 'focus') {
        card.setAttribute('aria-current', 'true');
        if (heroId === n.id) card.style.viewTransitionName = 'person-hero';
      } else card.removeAttribute('aria-current');
      next.set(n.key, card);
    }
    for (const [k, card] of state.cards) {
      if (next.has(k)) continue;
      card.classList.add('leaving');
      card.disabled = true;
      setTimeout(() => card.remove(), reduceMotion.matches ? 0 : 450);
    }
    state.cards = next;
    const sig = edges.map((e) => e.d).join();
    const base = initial ? 150 : 560;
    if (sig !== state.edgeSig) edgesEl.innerHTML = edges
      .map((e) => `<path class="edge edge-${e.kind}" d="${e.d}" pathLength="1" style="animation-delay:${base + Math.abs(e.gen) * 70}ms"/>`)
      .join('');
    state.edgeSig = sig;
    const xs = nodes.map((n) => n.x);
    const ys = nodes.map((n) => n.y);
    state.bounds = { minX: Math.min(...xs) - W / 2, maxX: Math.max(...xs) + W / 2, minY: Math.min(...ys) - H / 2, maxY: Math.max(...ys) + H / 2 };
    state.reach = Math.max(...nodes.filter((n) => Math.abs(n.gen) <= 1).map((n) => Math.abs(n.x))) + W / 2;
  };

  const renderFan = () => {
    const { svg, radius, bottom } = fanSvg(store, state.focus, { depth: state.fan });
    fanEl.innerHTML = svg;
    fanEl.style.transform = `translate(${-radius}px, ${-radius}px)`;
    state.bounds = { minX: -radius, maxX: radius, minY: -radius, maxY: bottom };
  };

  const draw = (initial = false) => {
    treeEl.dataset.mode = state.mode;
    for (const b of el.querySelectorAll('button[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
    for (const s of el.querySelectorAll('.stepper')) {
      const kind = s.dataset.kind === 'anc' && state.mode === 'fan' ? 'fan' : s.dataset.kind;
      s.querySelector('output').textContent = state[kind];
      s.hidden = state.mode === 'fan' && s.dataset.kind === 'desc';
    }
    if (state.mode === 'fan') renderFan();
    else renderHourglass(initial);
  };

  const renderPanelContent = () => {
    panelScroll.innerHTML = renderPanel(store, ctx, state.focus);
    panelScroll.scrollTop = 0;
  };

  const setPanel = (open) => {
    state.panel = open;
    localStorage.setItem('tree.panel', open ? 'open' : 'closed');
    treeEl.classList.toggle('panel-open', open);
    treeEl.classList.toggle('panel-expanded', open && state.expanded);
  };

  const setFocus = (id, initial = false) => {
    state.focus = id;
    state.expanded = false;
    setPanel(state.panel);
    ctx.setLastTree(id);
    draw(initial);
    renderPanelContent();
    frame(!initial);
  };

  const go = (id) => {
    if (id && id !== state.focus) location.hash = `#/tree/${encodeURIComponent(id)}`;
  };

  // ---------------------------------------------------------------- events

  el.querySelector('.tree-toolbar').addEventListener('click', (e) => {
    const modeBtn = e.target.closest('button[data-mode]');
    if (modeBtn) {
      if (modeBtn.dataset.mode === state.mode) return;
      state.mode = modeBtn.dataset.mode;
      localStorage.setItem('tree.mode', state.mode);
      draw(true);
      frame(true);
      return;
    }
    const stepBtn = e.target.closest('[data-step]');
    if (!stepBtn) return;
    const box = stepBtn.closest('.stepper');
    const kind = box.dataset.kind === 'anc' && state.mode === 'fan' ? 'fan' : box.dataset.kind;
    const value = clamp(state[kind] + Number(stepBtn.dataset.step), ...LIMITS[kind]);
    if (value === state[kind]) return;
    state[kind] = value;
    localStorage.setItem(`tree.${kind}`, value);
    draw();
    if (!state.moved || state.mode === 'fan') frame(true);
  });

  el.querySelector('.tree-zoom').addEventListener('click', (e) => {
    const action = e.target.closest('[data-zoom]')?.dataset.zoom;
    if (action === 'in') zoomCenter(1.25);
    else if (action === 'out') zoomCenter(0.8);
    else if (action === 'fit') fit();
    else if (action === 'center') frame(true);
    else if (action === 'panel') {
      setPanel(!state.panel);
      if (!state.moved) frame(true);
    }
  });

  el.querySelector('.sheet-handle').addEventListener('click', () => {
    state.expanded = !state.expanded;
    setPanel(true);
  });
  el.querySelector('.panel-close').addEventListener('click', () => {
    setPanel(false);
    if (!state.moved) frame(true);
  });

  stage.addEventListener('click', (e) => {
    if (state.suppressClick) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (!id) return;
    if (id !== state.focus) go(id);
    else {
      if (!desktop.matches) state.expanded = true;
      setPanel(true);
    }
  }, true);

  // Pan with one pointer, pinch-zoom with two.
  const pointers = new Map();
  let drag = null;
  let pinch = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: state.cam.x, cy: state.cam.y, moved: false };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      if (drag) drag.moved = true;
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const r = stage.getBoundingClientRect();
      state.cam.x += mx - pinch.mx;
      state.cam.y += my - pinch.my;
      zoomAt(dist / pinch.dist, mx - r.left, my - r.top, false);
      pinch = { dist, mx, my };
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('dragging');
    }
    if (!drag.moved) return;
    state.cam.x = drag.cx + dx;
    state.cam.y = drag.cy + dy;
    state.moved = true;
    applyCamera(false);
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size || !drag) return;
    if (drag.moved) {
      state.suppressClick = true;
      setTimeout(() => { state.suppressClick = false; }, 0);
    }
    drag = null;
    stage.classList.remove('dragging');
  };
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 16 : 1;
    if (e.ctrlKey || e.metaKey) {
      const r = stage.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * scale * 0.008), e.clientX - r.left, e.clientY - r.top, false);
      return;
    }
    state.cam.x -= e.deltaX * scale;
    state.cam.y -= e.deltaY * scale;
    state.moved = true;
    applyCamera(false);
  }, { passive: false });

  stage.addEventListener('keydown', (e) => {
    const id = state.focus;
    let next;
    if (e.key === 'ArrowUp') next = store.father(id) ?? store.mother(id);
    else if (e.key === 'ArrowDown') next = store.children(id)[0];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const row = [id, ...store.siblings(id).map((s) => s.id)]
        .sort((a, b) => (store.person(a).by ?? 9999) - (store.person(b).by ?? 9999));
      next = row[row.indexOf(id) + (e.key === 'ArrowLeft' ? -1 : 1)];
      if (!next && e.key === 'ArrowRight') next = store.unions(id).find((u) => u.spouse)?.spouse;
    } else if (e.key === '+' || e.key === '=') zoomCenter(1.25);
    else if (e.key === '-') zoomCenter(0.8);
    else if (e.key === '0') fit();
    else if (e.key === 'Enter' && e.target === stage) setPanel(!state.panel);
    else return;
    e.preventDefault();
    go(next);
  });

  const resize = new ResizeObserver(() => {
    if (!state.moved && state.focus) frame(false);
  });
  resize.observe(stage);

  const resolve = (r) => {
    const id = r.params[0];
    return id && store.person(id) ? id : ctx.home();
  };

  setFocus(resolve(route), true);
  requestAnimationFrame(() => stage.focus({ preventScroll: true }));

  return {
    update(r) {
      const id = resolve(r);
      if (id !== state.focus) {
        setFocus(id);
        return;
      }
      draw();
      renderPanelContent();
    },
    destroy() {
      resize.disconnect();
    },
  };
}
