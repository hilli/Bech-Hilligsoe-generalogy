// Relationship finder: pick two people and walk the path between them.
import { getLang, possessive, t } from '../i18n.js';
import { createPicker } from '../picker.js';
import { relationshipLabel, stepLabel } from '../relationship.js';
import { avatar, displayName, esc, icon, personChip } from '../ui.js';

const STEP_ICON = { up: '↑', down: '↓', spouse: '⚭' };

function chainDiagram(store, chain) {
  const lang = getLang();
  let level = 0;
  const levels = chain.map((c) => {
    if (c.step === 'up') level += 1;
    else if (c.step === 'down') level -= 1;
    return level;
  });
  const top = Math.max(...levels);
  const rows = top - Math.min(...levels) + 1;
  const nodes = chain.map((c, i) => {
    const p = store.person(c.id);
    const label = i ? `${STEP_ICON[c.step]} ${stepLabel(c.step, p.sex, lang)}` : '';
    return `<div class="chain-node${i === 0 || i === chain.length - 1 ? ' is-end' : ''}" style="--col:${i + 1};--row:${top - levels[i] + 1};--i:${i}">
      <span class="chain-step">${esc(label)}</span>${personChip(store, p)}</div>`;
  }).join('');
  return `<div class="chain-scroll"><div class="chain" style="--cols:${chain.length};--rows:${rows}">
    <svg class="chain-lines" aria-hidden="true"></svg>${nodes}</div></div>`;
}

const narrow = matchMedia('(max-width: 759px)');

// Connects the person chips with lines once the grid has been laid out.
function drawLines(container, chain) {
  const grid = container.querySelector('.chain');
  const svg = container.querySelector('.chain-lines');
  if (!grid || !svg) return;
  const box = grid.getBoundingClientRect();
  // The narrow layout stacks the chain vertically, so lines join the avatars down the left.
  const vertical = narrow.matches;
  const centers = [...grid.querySelectorAll(vertical ? '.chain-node .avatar' : '.chain-node .chip-person')].map((c) => {
    const r = c.getBoundingClientRect();
    return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
  });
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  if (svg.dataset.drawn) svg.classList.add('static');
  svg.dataset.drawn = '1';
  svg.innerHTML = centers.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = centers[i];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const curve = vertical ? `C${x1},${my} ${x2},${my}` : `C${mx},${y1} ${mx},${y2}`;
    return `<path class="chain-line${chain[i + 1].step === 'spouse' ? ' is-spouse' : ''}" pathLength="1" style="--i:${i}"
      d="M${x1},${y1}${curve} ${x2},${y2}"/>`;
  }).join('');
}

const OWNER = '\u0001';

// Emphasises the relationship term, but not the name woven into it.
const emphasise = (label, owner) => label.split(OWNER)
  .map((part) => esc(part).replace(/\S(?:.*\S)?/s, (m) => `<em>${m}</em>`))
  .join(esc(owner));

function result(store, a, b) {
  if (!a || !b) return `<p class="empty-state muted">${t('relation.pick')}</p>`;
  if (a === b) return `<p class="empty-state muted">${t('relation.same')}</p>`;
  const rel = store.relationship(a, b);
  if (!rel || rel.kind === 'none') return `<p class="empty-state">${t('relation.none')}</p>`;
  const lang = getLang();
  const nameA = displayName(store.person(a));
  const nameB = displayName(store.person(b));
  let headline;
  let reverse = '';
  if (rel.kind === 'path') {
    headline = `<strong>${esc(nameB)}</strong> · <em>${esc(relationshipLabel(rel, store.graph, lang))}</em>`;
  } else {
    const term = emphasise(relationshipLabel(rel, store.graph, lang, OWNER), possessive(nameA));
    headline = t('relation.is', { b: `<strong>${esc(nameB)}</strong>`, term });
    const back = relationshipLabel(store.relationship(b, a), store.graph, lang, possessive(nameB));
    reverse = esc(t('relation.reverse', { a: nameA, term: back }));
  }
  const common = rel.kind === 'blood' && rel.up > 0 && rel.down > 0
    ? `<div class="common"><h3>${t('relation.common')}</h3><div class="chips">${rel.ancestors.map((id) => personChip(store, store.person(id))).join('')}</div></div>`
    : '';
  return `<div class="relation-result">
    <p class="relation-headline">${headline}</p>
    ${reverse ? `<p class="relation-reverse muted">${reverse}</p>` : ''}
    <p class="muted small">${esc(t('relation.steps', { n: rel.chain.length - 1 }))}</p>
    ${chainDiagram(store, rel.chain)}
    ${common}
  </div>`;
}

export function mount(el, ctx, route) {
  const { store } = ctx;
  const valid = (id) => (id && store.person(id) ? id : null);
  let a;
  let b;
  let pickers = [];
  let observer;

  const go = (na, nb) => {
    location.hash = `#/relation/${encodeURIComponent(na ?? '')}${nb ? `/${encodeURIComponent(nb)}` : ''}`;
  };

  const slot = (which, id) => {
    const p = id && store.person(id);
    return `<div class="relation-slot">
      <span class="field-label">${t(`relation.${which}`)}</span>
      <label class="field picker-field">${p ? avatar(p, 'sm') : icon('search')}
        <input type="search" data-slot="${which}" placeholder="${t('relation.pick')}" value="${p ? esc(displayName(p)) : ''}"></label>
    </div>`;
  };

  const render = () => {
    pickers.forEach((p) => p.destroy());
    observer?.disconnect();
    el.innerHTML = `<header class="page-head">
      <h1 class="display">${t('relation.title')}</h1>
      <p class="lead">${t('relation.lead')}</p>
    </header>
    <div class="relation-pickers glass">
      ${slot('a', a)}
      <button class="btn-icon swap" title="${t('relation.swap')}" aria-label="${t('relation.swap')}">${icon('swap')}</button>
      ${slot('b', b)}
    </div>
    <section class="relation-out">${result(store, a, b)}</section>`;

    pickers = [...el.querySelectorAll('input[data-slot]')].map((input) => {
      input.addEventListener('focus', () => input.select());
      return createPicker(input, {
        store,
        onPick: (p) => (input.dataset.slot === 'a' ? go(p.id, b) : go(a, p.id)),
      });
    });
    el.querySelector('.swap').addEventListener('click', () => b && go(b, a));
    if (a && !b) requestAnimationFrame(() => el.querySelector('input[data-slot=b]')?.focus());

    const rel = a && b && a !== b ? store.relationship(a, b) : null;
    const out = el.querySelector('.relation-out');
    if (rel?.chain?.length) {
      observer = new ResizeObserver(() => drawLines(out, rel.chain));
      observer.observe(out);
    }
  };

  const read = (r) => {
    a = valid(r.params[0]) ?? ctx.home();
    b = valid(r.params[1]);
  };

  read(route);
  render();
  return {
    update(r) {
      read(r);
      render();
    },
    destroy() {
      observer?.disconnect();
      pickers.forEach((p) => p.destroy());
    },
  };
}
