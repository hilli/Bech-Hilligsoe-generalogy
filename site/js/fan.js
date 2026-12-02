// Ancestor fan chart rendered as SVG annular sectors.
import { formatYear } from './i18n.js';
import { esc } from './ui.js';

const HALF_SPAN = 125;
const R0 = 92;
const ringWidth = (g) => (g <= 3 ? 86 : g <= 5 ? 118 : 100);
const HUES_1 = [212, 342];
const HUES_2 = [205, 168, 28, 330];

const rad = (deg) => (deg * Math.PI) / 180;
const n1 = (n) => Math.round(n * 10) / 10;
const pt = (r, a) => [n1(r * Math.sin(rad(a))), n1(-r * Math.cos(rad(a)))];

function sector(r1, r2, a1, a2) {
  const large = a2 - a1 > 180 ? 1 : 0;
  const [x1, y1] = pt(r2, a1);
  const [x2, y2] = pt(r2, a2);
  const [x3, y3] = pt(r1, a2);
  const [x4, y4] = pt(r1, a1);
  return `M${x1},${y1}A${r2},${r2} 0 ${large} 1 ${x2},${y2}L${x3},${y3}A${r1},${r1} 0 ${large} 0 ${x4},${y4}Z`;
}

const arc = (r, a1, a2, reverse) => {
  const [sx, sy] = pt(r, reverse ? a2 : a1);
  const [ex, ey] = pt(r, reverse ? a1 : a2);
  return `M${sx},${sy}A${r},${r} 0 0 ${reverse ? 0 : 1} ${ex},${ey}`;
};

const clip = (s, max) => (s.length <= max ? s : `${s.slice(0, Math.max(1, max - 1))}…`);

function fitName(p, maxChars) {
  if (p.name.length <= maxChars) return p.name;
  const first = p.given.split(/\s+/)[0] ?? '';
  const short = `${first} ${p.surname}`.trim();
  if (short.length <= maxChars) return short;
  return clip(first || p.name, maxChars);
}

const years = (store, p) => {
  const b = formatYear(store.birth(p)?.date);
  const d = formatYear(store.death(p)?.date);
  return b || d ? `${b}–${d}` : '';
};

let uid = 0;

// Returns { svg, radius, bottom } for a fan of `depth` ancestor generations.
export function fanSvg(store, focus, { depth = 6, labels = true, cls = '' } = {}) {
  const prefix = `fan${++uid}`;
  const defs = [];
  const cells = [];
  const texts = [];
  let level = [focus];
  let r1 = R0;
  for (let g = 1; g <= depth; g++) {
    const r2 = r1 + ringWidth(g);
    const slots = 2 ** g;
    const step = (2 * HALF_SPAN) / slots;
    const next = [];
    for (let j = 0; j < slots; j++) {
      const child = level[j >> 1];
      const id = child ? (j % 2 ? store.mother(child) : store.father(child)) : null;
      next.push(id ?? null);
      if (!child) continue;
      const a1 = -HALF_SPAN + j * step;
      const a2 = a1 + step;
      const d = sector(r1, r2, a1 + 0.25, a2 - 0.25);
      if (!id) {
        cells.push(`<path class="fan-cell fan-empty" d="${d}" style="--g:${g}"/>`);
        continue;
      }
      const p = store.person(id);
      const hue = g === 1 ? HUES_1[j] : HUES_2[j >> (g - 2)];
      cells.push(`<path class="fan-cell" d="${d}" data-id="${esc(id)}" style="--h:${hue};--g:${g}" tabindex="-1"><title>${esc(p.name)} ${esc(years(store, p))}</title></path>`);
      if (!labels) continue;
      const mid = (a1 + a2) / 2;
      const midR = (r1 + r2) / 2;
      const yrs = years(store, p);
      if (g <= 3) {
        const reverse = Math.abs(mid) > 100;
        const len = midR * rad(step) * 0.88;
        const size = g === 1 ? 13 : g === 2 ? 12.5 : 11.5;
        const name = fitName(p, Math.floor(len / (size * 0.56)));
        const nameR = midR + (reverse ? -7 : 7);
        const yearR = midR + (reverse ? 11 : -11);
        defs.push(`<path id="${prefix}-${g}-${j}n" d="${arc(nameR, a1, a2, reverse)}"/>`, `<path id="${prefix}-${g}-${j}y" d="${arc(yearR, a1, a2, reverse)}"/>`);
        texts.push(`<text class="fan-label" style="--g:${g};font-size:${size}px"><textPath href="#${prefix}-${g}-${j}n" startOffset="50%">${esc(name)}</textPath></text>`);
        if (yrs) texts.push(`<text class="fan-label fan-years" style="--g:${g}"><textPath href="#${prefix}-${g}-${j}y" startOffset="50%">${esc(yrs)}</textPath></text>`);
      } else {
        const size = g <= 5 ? 10.5 : 9;
        const name = fitName(p, Math.floor((ringWidth(g) - 12) / (size * 0.56)));
        const [x, y] = pt(midR, mid);
        const rot = n1(mid > 0 ? mid - 90 : mid + 90);
        const twoLines = yrs && midR * rad(step) > size * 2.6;
        texts.push(`<text class="fan-label" style="--g:${g};font-size:${size}px" transform="rotate(${rot} ${x} ${y})" x="${x}" y="${y}">${twoLines
          ? `<tspan x="${x}" dy="-0.15em">${esc(name)}</tspan><tspan class="fan-years" x="${x}" dy="1.15em">${esc(yrs)}</tspan>`
          : `<tspan x="${x}" dy="0.35em">${esc(name)}</tspan>`}</text>`);
      }
    }
    level = next;
    r1 = r2;
  }
  const radius = r1 + 4;
  const bottom = Math.max(R0, pt(radius, HALF_SPAN)[1]) + 4;
  const p = store.person(focus);
  const first = p.given.split(/\s+/)[0] || p.name;
  const center = `<g class="fan-center" data-id="${esc(focus)}">
    <circle r="${R0 - 6}" class="sex-${p.sex}"/>
    ${labels ? `<text class="fan-center-name" y="-8">${esc(clip(first, 14))}</text>
    <text class="fan-center-sub" y="12">${esc(clip(p.surname, 16))}</text>
    <text class="fan-years" y="31">${esc(years(store, p))}</text>` : ''}
  </g>`;
  const svg = `<svg class="fan ${cls}" viewBox="${-radius} ${-radius} ${radius * 2} ${radius + bottom}" width="${radius * 2}" height="${radius + bottom}" role="img" aria-label="${esc(p.name)}">
    <defs>${defs.join('')}</defs><g class="fan-cells">${cells.join('')}</g><g class="fan-texts">${texts.join('')}</g>${center}</svg>`;
  return { svg, radius, bottom };
}
