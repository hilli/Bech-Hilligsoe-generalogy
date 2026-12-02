// Converts a lineage-linked GEDCOM file (5.5.1 or 7.0) into the compact JSON
// model the static site reads. No dependencies; runs in Node.

const LINE_RE = /^\s*(\d+)\s+(?:(@[^@\s]+@)\s+)?(\S+)(?: (.*))?$/;

export function parseGedcom(text) {
  const records = [];
  const stack = [];
  for (const line of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const m = LINE_RE.exec(line);
    if (!m) continue;
    const level = Number(m[1]);
    const tag = m[3];
    const value = m[4] ?? '';
    if (tag === 'CONT' || tag === 'CONC') {
      const owner = stack[level - 1];
      if (owner) owner.value += (tag === 'CONT' ? '\n' : '') + value;
      continue;
    }
    const node = { tag, value, children: [] };
    if (m[2]) node.xref = m[2].slice(1, -1);
    if (level === 0) records.push(node);
    else if (stack[level - 1]) stack[level - 1].children.push(node);
    else continue;
    stack[level] = node;
    stack.length = level + 1;
  }
  return records;
}

const NONE = { children: [] };
const first = (node, tag) => (node ?? NONE).children.find((c) => c.tag === tag);
const all = (node, tag) => (node ?? NONE).children.filter((c) => c.tag === tag);
const pointer = (value) => {
  const m = /^@([^@]+)@$/.exec(value?.trim() ?? '');
  return m ? m[1] : null;
};
const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- dates

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const QUALIFIERS = {
  ABT: 'abt', ABOUT: 'abt', CA: 'abt', CIRCA: 'abt', EST: 'est', CAL: 'cal',
  BEF: 'bef', BEFORE: 'bef', AFT: 'aft', AFTER: 'aft',
};

const monthOf = (token) => {
  const i = MONTHS.indexOf(token.slice(0, 3).toUpperCase());
  return i < 0 ? null : i + 1;
};

const valid = (p) => ((p.m && (p.m < 1 || p.m > 12)) || (p.d && (p.d < 1 || p.d > 31)) ? null : p);

// Two-digit years pick the most recent century that is not in the future.
const expandYear = (y, currentYear) => {
  if (y.length !== 2) return Number(y);
  const n = 2000 + Number(y);
  return n > currentYear ? n - 100 : n;
};

function parseSimpleDate(s, currentYear) {
  s = clean(s);
  let m;
  if ((m = /^(\d{1,2}) ([A-Za-z]{3,})\.? (\d{3,4})$/.exec(s)) && monthOf(m[2])) {
    return valid({ y: +m[3], m: monthOf(m[2]), d: +m[1] });
  }
  if ((m = /^([A-Za-z]{3,})\.? (\d{3,4})$/.exec(s)) && monthOf(m[1])) return { y: +m[2], m: monthOf(m[1]) };
  if ((m = /^(\d{3,4})$/.exec(s))) return { y: +m[1] };
  // Numeric dates in this tree are Danish style: day/month/year.
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(s))) {
    let d = +m[1];
    let mo = +m[2];
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
    return valid({ y: expandYear(m[3], currentYear), m: mo, d });
  }
  if ((m = /^(\d{1,2})[/.-](\d{4})$/.exec(s))) return valid({ y: +m[2], m: +m[1] });
  return null;
}

export function parseDate(text, currentYear = new Date().getFullYear()) {
  const raw = clean(text);
  if (!raw) return null;
  let m;
  let q;
  let a;
  let b;
  if ((m = /^(?:BET|BETWEEN) (.+) AND (.+)$/i.exec(raw))) {
    q = 'bet';
    a = parseSimpleDate(m[1], currentYear);
    b = parseSimpleDate(m[2], currentYear);
  } else if ((m = /^FROM (.+) TO (.+)$/i.exec(raw))) {
    q = 'from';
    a = parseSimpleDate(m[1], currentYear);
    b = parseSimpleDate(m[2], currentYear);
  } else if ((m = /^(FROM|TO) (.+)$/i.exec(raw))) {
    q = m[1].toLowerCase();
    a = parseSimpleDate(m[2], currentYear);
  } else if ((m = /^([A-Za-z]+)\.? (.+)$/.exec(raw)) && QUALIFIERS[m[1].toUpperCase()]) {
    q = QUALIFIERS[m[1].toUpperCase()];
    a = parseSimpleDate(m[2], currentYear);
  } else {
    a = parseSimpleDate(raw, currentYear);
  }
  if (!a || b === null) return { text: raw };
  const date = { ...a, text: raw };
  if (q) date.q = q;
  if (b) date.to = b;
  return date;
}

// ---------------------------------------------------------------- places

const coordinate = (value) => {
  const m = /^([NSEW])?\s*(-?\d+(?:\.\d+)?)$/i.exec(value?.trim() ?? '');
  if (!m) return null;
  return /[SW]/i.test(m[1] ?? '') ? -Number(m[2]) : Number(m[2]);
};

function mapOf(node) {
  const map = first(node, 'MAP');
  if (!map) return null;
  const lat = coordinate(first(map, 'LATI')?.value);
  const lon = coordinate(first(map, 'LONG')?.value);
  return lat == null || lon == null ? null : { lat, lon };
}

const placeParts = (value) => (value ?? '').split(',').map(clean);
const placeName = (value) => placeParts(value).filter(Boolean).join(', ');

// ---------------------------------------------------------------- model

const INDI_EVENTS = new Set([
  'BIRT', 'CHR', 'BAPM', 'CONF', 'FCOM', 'ADOP', 'EDUC', 'GRAD', 'OCCU', 'RESI', 'CENS',
  'EMIG', 'IMMI', 'NATU', 'RETI', 'EVEN', 'DEAT', 'BURI', 'CREM', 'PROB', 'WILL',
]);
const FAM_EVENTS = new Set(['ENGA', 'MARB', 'MARR', '_PRS', 'DIV', 'ANUL', 'EVEN', 'RESI']);

const yearOf = (event) => event?.date?.y;
const dateKey = (date) => (date?.y ? date.y * 10000 + (date.m ?? 0) * 100 + (date.d ?? 0) : 0);

export function convertGedcom(text, { root, currentYear = new Date().getFullYear() } = {}) {
  const records = parseGedcom(text);
  const notes = new Map();
  const coords = new Map();
  for (const r of records) {
    if (r.tag === 'NOTE' && r.xref) notes.set(r.xref, r.value.trim());
    if (r.tag === '_PLAC') {
      const map = mapOf(r);
      if (map) coords.set(placeName(r.value).toLowerCase(), map);
    }
  }

  const places = {};
  const placeIds = new Map();
  const placeRef = (node) => {
    const name = placeName(node?.value);
    if (!name) return undefined;
    const key = name.toLowerCase();
    if (!placeIds.has(key)) {
      const id = `p${placeIds.size + 1}`;
      placeIds.set(key, id);
      places[id] = { id, name, parts: placeParts(node.value) };
    }
    const place = places[placeIds.get(key)];
    const map = mapOf(node) ?? coords.get(key);
    if (map && place.lat == null) Object.assign(place, map);
    return place.id;
  };

  const noteTexts = (node) =>
    all(node, 'NOTE')
      .map((n) => (pointer(n.value) ? notes.get(pointer(n.value)) : n.value)?.trim())
      .filter(Boolean);

  const toEvent = (node) => {
    const event = { tag: node.tag };
    const value = clean(node.value);
    if (value && value !== 'Y') event.value = value;
    const type = clean(first(node, 'TYPE')?.value);
    if (type) event.type = type;
    const date = parseDate(first(node, 'DATE')?.value, currentYear);
    if (date) event.date = date;
    const place = placeRef(first(node, 'PLAC'));
    if (place) event.place = place;
    const n = noteTexts(node);
    if (n.length) event.notes = n;
    return event;
  };

  let updated = null;
  const trackChange = (node) => {
    const date = parseDate(first(first(node, 'CHAN'), 'DATE')?.value, currentYear);
    if (dateKey(date) > dateKey(updated)) updated = date;
  };

  const indis = records.filter((r) => r.tag === 'INDI' && r.xref);
  const fams = records.filter((r) => r.tag === 'FAM' && r.xref);
  const indiIds = new Set(indis.map((r) => r.xref));
  const famIds = new Set(fams.map((r) => r.xref));

  const people = {};
  for (const r of indis) {
    trackChange(r);
    const names = all(r, 'NAME').map((n) => {
      const value = n.value ?? '';
      return {
        full: clean(`${value.replace(/\//g, ' ')} ${first(n, 'NSFX')?.value ?? ''}`),
        given: clean(value.includes('/') ? value.split('/')[0] : first(n, 'GIVN')?.value ?? value),
        surname: clean(first(n, 'SURN')?.value ?? /\/([^/]*)\//.exec(value)?.[1]),
        type: clean(first(n, 'TYPE')?.value).toLowerCase(),
        prefix: clean(first(n, 'NPFX')?.value),
      };
    });
    const primary = names.find((n) => !n.type || n.type === 'birth') ?? names[0] ?? { full: '', given: '', surname: '' };
    const sex = clean(first(r, 'SEX')?.value);
    const person = {
      id: r.xref,
      name: primary.full,
      given: primary.given,
      surname: primary.surname,
      sex: sex === 'M' || sex === 'F' ? sex : 'U',
    };
    // MacFamilyTree stores titles/occupations ("Husmand", "Midwife") in NPFX.
    const occupation = names.map((n) => n.prefix).find(Boolean) ?? all(r, 'OCCU').map((c) => clean(c.value)).find(Boolean);
    if (occupation) person.occupation = occupation;
    const alt = names.filter((n) => n !== primary && n.full).map((n) => ({ name: n.full, type: n.type || undefined }));
    if (alt.length) person.altNames = alt;

    person.events = r.children.filter((c) => INDI_EVENTS.has(c.tag)).map(toEvent);
    const n = noteTexts(r);
    if (n.length) person.notes = n;
    person.famc = all(r, 'FAMC').map((c) => pointer(c.value)).filter((id) => famIds.has(id));
    person.fams = all(r, 'FAMS').map((c) => pointer(c.value)).filter((id) => famIds.has(id));
    const fsid = clean(first(r, '_FID')?.value);
    if (fsid) person.fsid = fsid;

    const birth = person.events.find((e) => e.tag === 'BIRT' && yearOf(e))
      ?? person.events.find((e) => ['CHR', 'BAPM'].includes(e.tag) && yearOf(e));
    const death = person.events.find((e) => e.tag === 'DEAT' && yearOf(e))
      ?? person.events.find((e) => ['BURI', 'CREM'].includes(e.tag) && yearOf(e));
    if (birth) person.by = yearOf(birth);
    if (death) person.dy = yearOf(death);
    const dead = person.events.some((e) => ['DEAT', 'BURI', 'CREM'].includes(e.tag));
    person.living = !dead && person.by != null && person.by > currentYear - 100;
    people[person.id] = person;
  }

  const families = {};
  for (const r of fams) {
    trackChange(r);
    const husb = pointer(first(r, 'HUSB')?.value);
    const wife = pointer(first(r, 'WIFE')?.value);
    const events = r.children.filter((c) => FAM_EVENTS.has(c.tag)).map(toEvent);
    const has = (tag) => events.some((e) => e.tag === tag);
    const family = {
      id: r.xref,
      kind: has('MARR') ? 'married' : has('_PRS') ? 'partners' : 'unknown',
      children: all(r, 'CHIL').map((c) => pointer(c.value)).filter((id) => indiIds.has(id)),
      events,
    };
    if (indiIds.has(husb)) family.husb = husb;
    if (indiIds.has(wife)) family.wife = wife;
    if (has('DIV')) family.divorced = true;
    const n = noteTexts(r);
    if (n.length) family.notes = n;
    families[family.id] = family;
  }

  const source = first(records.find((r) => r.tag === 'HEAD'), 'SOUR');
  const software = clean(`${first(source, 'NAME')?.value ?? ''} ${first(source, 'VERS')?.value ?? ''}`);
  return {
    meta: {
      software: software || undefined,
      updated: updated ?? undefined,
      root: root && people[root] ? root : pickRoot(people, families),
    },
    people,
    families,
    places,
  };
}

// Default focus: the person with the most recorded ancestors (youngest wins ties).
function pickRoot(people, families) {
  let best = null;
  for (const p of Object.values(people)) {
    const seen = new Set();
    const queue = [p.id];
    while (queue.length) {
      const id = queue.shift();
      for (const fid of people[id].famc) {
        for (const parent of [families[fid].husb, families[fid].wife]) {
          if (parent && !seen.has(parent)) {
            seen.add(parent);
            queue.push(parent);
          }
        }
      }
    }
    const score = [seen.size, p.by ?? -Infinity];
    if (!best || score[0] > best.score[0] || (score[0] === best.score[0] && score[1] > best.score[1])) {
      best = { id: p.id, score };
    }
  }
  return best?.id;
}
