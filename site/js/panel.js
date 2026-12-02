// Person details: life events, sources, notes and family.
import { eventLabel, formatDate, getLang, t } from './i18n.js';
import { relationshipLabel, stepLabel } from './relationship.js';
import { dateKey } from './store.js';
import { avatar, displayName, esc, icon, lifespan, linkify, personChip } from './ui.js';

const UNDATED = { BIRT: -3e9, CHR: -2e9, BAPM: -2e9, CONF: -1e9, DEAT: 3e9, BURI: 4e9, CREM: 4e9 };
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function lifeEvents(store, p) {
  const items = p.events.map((e) => ({ ...e }));
  for (const u of store.unions(p.id)) {
    for (const e of u.family.events) {
      if (['MARR', '_PRS', 'DIV', 'ENGA'].includes(e.tag) && (u.spouse || e.date || e.place)) items.push({ ...e, spouse: u.spouse });
    }
    for (const c of u.family.children) {
      const date = store.birth(store.person(c))?.date;
      if (date?.y) items.push({ tag: 'CHILD', date, child: c });
    }
  }
  const key = (e) => dateKey(e.date) ?? UNDATED[e.tag] ?? 2e9;
  return items.sort((a, b) => key(a) - key(b) || (UNDATED[a.tag] ?? 0) - (UNDATED[b.tag] ?? 0));
}

function eventItem(store, p, e, birth) {
  let title = esc(eventLabel(e.tag, e.type));
  if (e.tag === 'CHILD') {
    const c = store.person(e.child);
    title = t('person.childBorn', {
      rel: capitalize(stepLabel('down', c.sex, getLang())),
      name: `<a href="#/tree/${encodeURIComponent(c.id)}">${esc(displayName(c))}</a>`,
    });
  } else if (e.spouse) {
    const s = store.person(e.spouse);
    title += ` <a href="#/tree/${encodeURIComponent(s.id)}">${esc(displayName(s))}</a>`;
  } else if (e.value) {
    title += ` · ${esc(e.value)}`;
  }
  const age = e.tag === 'BIRT' ? null : store.age(birth, e.date);
  const place = store.place(e.place);
  const meta = [
    e.date ? esc(formatDate(e.date)) : e.tag === 'CHILD' ? '' : `<span class="muted">${t('person.dateUnknown')}</span>`,
    age > 0 || (age === 0 && e.tag === 'DEAT') ? esc(t(e.tag === 'DEAT' ? 'person.diedAge' : 'person.age', { n: age })) : '',
  ].filter(Boolean);
  const placeLink = place ? `<a class="ev-place" href="#/places/${encodeURIComponent(place.id)}">${icon('places')}<span>${esc(place.name)}</span></a>` : '';
  const notes = (e.notes ?? []).map((n) => `<p class="ev-note">${linkify(n)}</p>`).join('');
  const iconName = e.tag === 'CHILD' ? 'CHILD' : e.tag;
  return `<li class="ev ev-${esc(e.tag.replace('_', ''))}${e.tag === 'CHILD' ? ' ev-minor' : ''}">
    <span class="ev-icon">${icon(iconName)}</span>
    <div class="ev-body"><div class="ev-title">${title}</div>
    ${meta.length ? `<div class="ev-meta">${meta.join('<span class="dot">·</span>')}</div>` : ''}${placeLink}${notes}</div></li>`;
}

function relationBlock(store, ctx, p) {
  const homeId = ctx.home();
  const home = store.person(homeId);
  if (!home) return '';
  if (homeId === p.id) return `<div class="pp-relation is-you">${icon('star')}<span>${t('person.thisIsYou')}</span></div>`;
  const rel = store.relationship(homeId, p.id);
  const label = relationshipLabel(rel, store.graph, getLang());
  return `<a class="pp-relation" href="#/relation/${encodeURIComponent(homeId)}/${encodeURIComponent(p.id)}">
    <span class="pp-relation-label">${esc(t('person.relationTo', { name: home.given.split(' ')[0] || displayName(home) }))}</span>
    <strong>${esc(capitalize(label))}</strong><span class="pp-relation-how">${t('person.how')} →</span></a>`;
}

export function renderPanel(store, ctx, id) {
  const p = store.person(id);
  if (!p) return '';
  const birth = store.birth(p)?.date;
  const events = lifeEvents(store, p);
  const parents = store.parents(p.id).map((pid) => personChip(store, store.person(pid))).join('');
  const siblings = store.siblings(p.id)
    .map((s) => personChip(store, store.person(s.id), { note: s.half ? t('person.half') : '' }))
    .join('');
  const unions = store.unions(p.id).map((u) => {
    const spouse = store.person(u.spouse);
    const marr = u.family.events.find((e) => e.tag === 'MARR' || e.tag === '_PRS');
    const note = marr?.date ? `${eventLabel(marr.tag)} ${formatDate(marr.date)}` : '';
    const kids = u.family.children.map((c) => personChip(store, store.person(c))).join('');
    return `<div class="union">
      ${spouse ? personChip(store, spouse, { note, cls: 'is-spouse' }) : `<div class="chip-person ghost">${t('person.unknownPartner')}</div>`}
      ${kids ? `<div class="union-kids"><span class="sublabel">${t('person.children')}</span><div class="chips">${kids}</div></div>` : ''}
    </div>`;
  }).join('');
  const alt = (p.altNames ?? []).map((n) => `<li>${esc(n.name)}${n.type ? ` <span class="muted">(${esc(t(`name.${n.type}`))})</span>` : ''}</li>`).join('');
  const notes = (p.notes ?? []).map((n) => `<div class="note">${linkify(n)}</div>`).join('');
  const isHome = ctx.home() === p.id;

  return `<article class="pp" data-id="${esc(p.id)}">
    <header class="pp-head">
      ${avatar(p, 'xl')}
      <div class="pp-title">
        <h2 class="pp-name">${esc(displayName(p))}</h2>
        <div class="pp-life">${esc(lifespan(store, p))}</div>
        <div class="pp-badges">
          ${p.occupation ? `<span class="badge">${esc(p.occupation)}</span>` : ''}
          ${p.living ? `<span class="badge badge-living">${t('person.living')}</span>` : ''}
          ${p.fsid ? `<a class="badge badge-link" href="https://www.familysearch.org/tree/person/details/${encodeURIComponent(p.fsid)}" target="_blank" rel="noopener">${icon('external')}FamilySearch</a>` : ''}
        </div>
      </div>
    </header>
    ${relationBlock(store, ctx, p)}
    <div class="pp-actions">
      ${isHome ? '' : `<button class="btn btn-soft" data-action="set-home" data-id="${esc(p.id)}">${icon('star')}${t('person.setMe')}</button>`}
      <a class="btn btn-soft" href="#/relation/${encodeURIComponent(ctx.home())}/${encodeURIComponent(p.id)}">${icon('relation')}${t('person.compare')}</a>
    </div>
    <section class="pp-section">
      <h3>${t('person.life')}</h3>
      ${events.length ? `<ol class="events">${events.map((e) => eventItem(store, p, e, birth)).join('')}</ol>` : `<p class="muted">${t('person.noEvents')}</p>`}
    </section>
    ${notes ? `<section class="pp-section"><h3>${t('person.notes')}</h3>${notes}</section>` : ''}
    <section class="pp-section">
      <h3>${t('person.family')}</h3>
      ${parents ? `<h4>${t('person.parents')}</h4><div class="chips">${parents}</div>` : ''}
      ${unions ? `<h4>${t('person.partner')}</h4>${unions}` : ''}
      ${siblings ? `<h4>${t('person.siblings')}</h4><div class="chips">${siblings}</div>` : ''}
    </section>
    ${alt ? `<section class="pp-section"><h3>${t('person.aka')}</h3><ul class="plain">${alt}</ul></section>` : ''}
  </article>`;
}
