// Small rendering helpers shared by the views.
import { formatYear, t } from './i18n.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ICONS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  tree: '<rect x="9" y="3" width="6" height="5" rx="1.5"/><rect x="3" y="16" width="6" height="5" rx="1.5"/><rect x="15" y="16" width="6" height="5" rx="1.5"/><path d="M12 8v4M6 16v-4h12v4"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.2c2.8.3 5 2.3 5 5.3"/>',
  relation: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  timeline: '<path d="M4 6h9M8 12h12M4 18h7"/>',
  places: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  fan: '<path d="M3 18a9 9 0 0 1 18 0z"/><path d="M12 18 5.6 11.6M12 18l6.4-6.4M12 18V9"/>',
  install: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  BIRT: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  CHR: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  CONF: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  MARR: '<circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="m10 4 2 3 2-3"/>',
  DIV: '<circle cx="8.5" cy="12" r="5"/><circle cx="15.5" cy="12" r="5"/><path d="M4 20 20 4"/>',
  DEAT: '<path d="M12 3v18M7 8h10"/>',
  BURI: '<path d="M6 21V10a6 6 0 0 1 12 0v11z"/><path d="M4 21h16M12 9v6M9.5 11.5h5"/>',
  CHILD: '<circle cx="12" cy="7" r="3"/><path d="M6 21c0-4 2.7-7 6-7s6 3 6 7"/>',
  EVENT: '<circle cx="12" cy="12" r="3.5"/>',
};
ICONS.BAPM = ICONS.CHR;
ICONS._PRS = ICONS.MARR;
ICONS.CREM = ICONS.BURI;

export const icon = (name, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ICONS.EVENT}</svg>`;

export const LOGO = `<svg class="logo" viewBox="0 0 64 64" aria-hidden="true">
  <path d="M32 47V36M32 36H18V25M32 36h14V25M18 25h-6V14M18 25h6V14M46 25h-6V14M46 25h6V14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>
  <circle cx="12" cy="12" r="5" fill="currentColor"/><circle cx="24" cy="12" r="5" fill="currentColor"/>
  <circle cx="40" cy="12" r="5" fill="currentColor"/><circle cx="52" cy="12" r="5" fill="currentColor"/>
  <circle cx="18" cy="25" r="6" fill="currentColor"/><circle cx="46" cy="25" r="6" fill="currentColor"/>
  <circle cx="32" cy="50" r="8" fill="var(--accent-2)"/></svg>`;

export function initials(p) {
  const first = (p.given || p.name || '?').trim()[0] ?? '?';
  const last = (p.surname || '').trim()[0] ?? '';
  return (first + last).toUpperCase();
}

export const avatar = (p, size = '') => `<span class="avatar ${size} sex-${p.sex}" aria-hidden="true">${esc(initials(p))}</span>`;

export const displayName = (p) => p.name || t('unknown');

export function lifespan(store, p) {
  const b = formatYear(store.birth(p)?.date);
  const d = formatYear(store.death(p)?.date);
  const died = p.events.some((e) => ['DEAT', 'BURI', 'CREM'].includes(e.tag));
  if (b && d) return `${b} – ${d}`;
  if (b) return p.living ? `${b} –` : `${b} – ${died ? '†' : '?'}`;
  if (d) return `? – ${d}`;
  return died ? '†' : '';
}

export function personChip(store, p, { note = '', cls = '' } = {}) {
  if (!p) return '';
  const span = lifespan(store, p);
  return `<a class="chip-person ${cls}" href="#/tree/${encodeURIComponent(p.id)}" data-person="${esc(p.id)}">
    ${avatar(p, 'sm')}<span class="chip-text"><span class="chip-name">${esc(displayName(p))}</span>
    <span class="chip-meta">${esc([span, note].filter(Boolean).join(' · '))}</span></span></a>`;
}

const SOURCES = [
  [/(^|\.)sa\.dk$/, 'Rigsarkivet'],
  [/ancestry\./, 'Ancestry'],
  [/myheritage\./, 'MyHeritage'],
  [/familysearch\./, 'FamilySearch'],
];

export function sourceName(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return SOURCES.find(([re]) => re.test(host))?.[1] ?? host;
  } catch {
    return url;
  }
}

const URL_RE = /https?:\/\/[^\s<>"']+/g;

// Escapes text and turns URLs into labelled links that open in a new tab.
export function linkify(text) {
  // Links render as chips, so punctuation left dangling between them is noise.
  const gap = (s) => (/^[\s.,;:]*$/.test(s) ? ' ' : esc(s));
  let out = '';
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    const url = m[0].replace(/[.,;:)]+$/, '');
    out += gap(text.slice(last, m.index));
    out += `<a class="source-link" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(url)}">${icon('external')}${esc(sourceName(url))}</a>`;
    last = m.index + url.length;
  }
  return (out + gap(text.slice(last))).trim();
}

export const plural = (n, key) => t(key, { n: n.toLocaleString() });
