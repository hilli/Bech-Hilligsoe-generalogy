// Kinship computation and naming in Danish and English. Pure functions so the
// browser and the Node tests share them.
//
// A graph is { sex(id), parents(id), children(id), spouses(id) } where spouses
// returns [{ id, kind: 'married'|'partners'|'unknown', divorced? }].

function ancestry(g, id) {
  const dist = new Map([[id, 0]]);
  const prev = new Map();
  const queue = [id];
  while (queue.length) {
    const cur = queue.shift();
    for (const p of g.parents(cur)) {
      if (dist.has(p)) continue;
      dist.set(p, dist.get(cur) + 1);
      prev.set(p, cur);
      queue.push(p);
    }
  }
  return { dist, prev };
}

const descendPath = (prev, top) => {
  const path = [top];
  for (let cur = top; prev.has(cur); ) path.push((cur = prev.get(cur)));
  return path;
};

export function bloodRelationship(g, a, b) {
  if (a === b) return { kind: 'self', up: 0, down: 0, path: [a], chain: [{ id: a, step: 'start' }] };
  const A = ancestry(g, a);
  const B = ancestry(g, b);
  let best = null;
  for (const [id, up] of A.dist) {
    const down = B.dist.get(id);
    if (down === undefined) continue;
    const better = !best
      || up + down < best.up + best.down
      || (up + down === best.up + best.down && Math.abs(up - down) < Math.abs(best.up - best.down));
    if (better) best = { up, down, ancestors: [id] };
    else if (up === best.up && down === best.down) best.ancestors.push(id);
  }
  if (!best) return null;
  const lca = best.ancestors[0];
  const path = [...descendPath(A.prev, lca).reverse(), ...descendPath(B.prev, lca).slice(1)];
  const { up, down } = best;
  let half = false;
  if (up > 0 && down > 0) {
    const pa = g.parents(path[up - 1]);
    const pb = g.parents(path[up + 1]);
    half = pa.length === 2 && pb.length === 2 && pa.filter((x) => pb.includes(x)).length === 1;
  }
  const chain = path.map((id, i) => ({ id, step: i === 0 ? 'start' : i <= up ? 'up' : 'down' }));
  return { kind: 'blood', up, down, half, ancestors: best.ancestors, path, chain };
}

function shortestPath(g, a, b) {
  const prev = new Map([[a, null]]);
  const queue = [a];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === b) break;
    const next = [
      ...g.parents(cur).map((id) => [id, 'up']),
      ...g.children(cur).map((id) => [id, 'down']),
      ...g.spouses(cur).map((s) => [s.id, 'spouse']),
    ];
    for (const [id, step] of next) {
      if (prev.has(id)) continue;
      prev.set(id, { from: cur, step });
      queue.push(id);
    }
  }
  if (!prev.has(b)) return null;
  const chain = [];
  for (let id = b; id !== a; id = prev.get(id).from) chain.unshift({ id, step: prev.get(id).step });
  return [{ id: a, step: 'start' }, ...chain];
}

const distance = (r) => r.up + r.down;

export function findRelationship(g, a, b) {
  if (!a || !b) return null;
  const blood = bloodRelationship(g, a, b);
  if (blood) return blood;
  const union = g.spouses(a).find((s) => s.id === b);
  if (union) return { kind: 'spouse', union, chain: [{ id: a, step: 'start' }, { id: b, step: 'spouse' }] };

  let best = null;
  for (const s of g.spouses(a)) {
    const rel = bloodRelationship(g, s.id, b);
    if (rel && (!best || distance(rel) < distance(best.rel))) best = { via: 'spouse', spouse: s.id, union: s, rel };
  }
  for (const s of g.spouses(b)) {
    const rel = bloodRelationship(g, a, s.id);
    if (rel && (!best || distance(rel) < distance(best.rel))) best = { via: 'relative', spouse: s.id, union: s, rel };
  }
  if (best) {
    const chain = best.via === 'spouse'
      ? [{ id: a, step: 'start' }, { id: best.spouse, step: 'spouse' }, ...best.rel.chain.slice(1)]
      : [...best.rel.chain, { id: b, step: 'spouse' }];
    return { kind: 'inlaw', ...best, chain };
  }
  const chain = shortestPath(g, a, b);
  return chain ? { kind: 'path', chain } : { kind: 'none', chain: [] };
}

// ---------------------------------------------------------------- naming

const pick = (sex, m, f, u) => (sex === 'M' ? m : sex === 'F' ? f : u);
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

const EN = {
  great: (n) => (n <= 0 ? '' : n === 1 ? 'great-' : n === 2 ? 'great-great-' : `${n}× great-`),
  ancestor(n, sex, via) {
    if (n === 1) return pick(sex, 'father', 'mother', 'parent');
    const side = n === 2 && via !== 'U' ? pick(via, 'paternal ', 'maternal ', '') : '';
    return side + EN.great(n - 2) + pick(sex, 'grandfather', 'grandmother', 'grandparent');
  },
  descendant: (n, sex) => (n === 1 ? pick(sex, 'son', 'daughter', 'child') : EN.great(n - 2) + pick(sex, 'grandson', 'granddaughter', 'grandchild')),
  sibling: (sex, half) => (half ? 'half-' : '') + pick(sex, 'brother', 'sister', 'sibling'),
  uncle: (n, sex) => EN.great(n - 2) + pick(sex, 'uncle', 'aunt', 'uncle/aunt'),
  nephew: (n, sex) => (n === 2 ? pick(sex, 'nephew', 'niece', 'nephew/niece') : EN.great(n - 3) + pick(sex, 'grandnephew', 'grandniece', 'grandnephew/-niece')),
  cousin(up, down) {
    const degree = Math.min(up, down) - 1;
    const removed = Math.abs(up - down);
    const times = removed === 1 ? 'once' : removed === 2 ? 'twice' : `${removed} times`;
    return `${ORDINALS[degree - 1] ?? `${degree}th`} cousin${removed ? ` ${times} removed` : ''}`;
  },
  spouse(sex, union) {
    const term = union?.kind === 'partners' ? 'partner' : pick(sex, 'husband', 'wife', 'spouse');
    return union?.divorced ? `former ${term}` : term;
  },
  parentInLaw: (sex) => pick(sex, 'father-in-law', 'mother-in-law', 'parent-in-law'),
  childInLaw: (sex) => pick(sex, 'son-in-law', 'daughter-in-law', 'child-in-law'),
  siblingInLaw: (sex) => pick(sex, 'brother-in-law', 'sister-in-law', 'sibling-in-law'),
  stepChild: (sex) => pick(sex, 'stepson', 'stepdaughter', 'stepchild'),
  stepParent: (sex) => pick(sex, 'stepfather', 'stepmother', 'step-parent'),
  own: (owner, label) => (owner ? `${owner} ${label}` : label),
  ofSpouse: (spouseTerm, rel, owner) => EN.own(owner, `${spouseTerm}’s ${rel}`),
  spouseOf: (rel, spouseTerm, owner) => EN.own(owner, `${rel}’s ${spouseTerm}`),
  self: 'the same person',
  path: 'related by marriage',
  none: 'no known relationship',
};

const tips = (n) => 'tip-'.repeat(Math.max(0, n - 1)) + (n > 0 ? 'tip' : '');
const DA = {
  ancestor(n, sex, via) {
    if (n === 1) return pick(sex, 'far', 'mor', 'forælder');
    if (n === 2) {
      if (via === 'U' || sex === 'U') return pick(sex, 'bedstefar', 'bedstemor', 'bedsteforælder');
      return pick(via, 'far', 'mor') + pick(sex, 'far', 'mor');
    }
    return tips(n - 3) + pick(sex, 'oldefar', 'oldemor', 'oldeforælder');
  },
  descendant(n, sex, via) {
    if (n === 1) return pick(sex, 'søn', 'datter', 'barn');
    if (n === 2) return via === 'U' || sex === 'U' ? 'barnebarn' : pick(via, 'sønne', 'datter') + pick(sex, 'søn', 'datter');
    return `${tips(n - 3)}oldebarn`;
  },
  sibling: (sex, half) => (half ? 'halv' : '') + pick(sex, 'bror', 'søster', 'søskende'),
  uncle(n, sex, via, ancestorSex) {
    if (n === 2) {
      if (via === 'U' || sex === 'U') return pick(sex, 'onkel', 'tante', 'onkel/tante');
      return pick(via, pick(sex, 'farbror', 'faster'), pick(sex, 'morbror', 'moster'));
    }
    if (n === 3) return pick(sex, 'grandonkel', 'grandtante', 'grandonkel/-tante');
    return `${pick(sex, 'bror', 'søster', 'søskende')} til ${DA.ancestor(n - 1, ancestorSex)}`;
  },
  nephew(n, sex, sibling) {
    if (n === 2) {
      return sibling === 'U' || sex === 'U'
        ? pick(sex, 'nevø', 'niece', 'nevø/niece')
        : pick(sibling, 'bror', 'søster') + pick(sex, 'søn', 'datter');
    }
    if (n === 3) return pick(sex, 'grandnevø', 'grandniece', 'grandnevø/-niece');
    return `${pick(sibling, 'brors', 'søsters', 'søskendes')} ${DA.descendant(n - 1, sex, 'U')}`;
  },
  cousin(up, down, sex) {
    const degree = Math.min(up, down) - 1;
    const removed = Math.abs(up - down);
    const term = degree === 1 ? pick(sex, 'fætter', 'kusine', 'søskendebarn')
      : degree === 2 ? pick(sex, 'halvfætter', 'halvkusine', 'næstsøskendebarn')
        : degree === 3 ? 'tremmenning'
          : degree === 4 ? 'firmenning'
            : `${degree}.-grads ${pick(sex, 'fætter', 'kusine', 'fætter/kusine')}`;
    return removed ? `${term}, ${removed} generation${removed > 1 ? 'er' : ''} forskudt` : term;
  },
  spouse(sex, union) {
    const term = union?.kind === 'partners' ? 'partner' : pick(sex, 'mand', 'kone', 'ægtefælle');
    return union?.divorced ? `tidligere ${term}` : term;
  },
  parentInLaw: (sex) => pick(sex, 'svigerfar', 'svigermor', 'svigerforælder'),
  childInLaw: (sex) => pick(sex, 'svigersøn', 'svigerdatter', 'svigerbarn'),
  siblingInLaw: (sex) => pick(sex, 'svoger', 'svigerinde', 'svoger/svigerinde'),
  stepChild: (sex) => pick(sex, 'stedsøn', 'steddatter', 'stedbarn'),
  stepParent: (sex) => pick(sex, 'stedfar', 'stedmor', 'stedforælder'),
  // The owner's genitive belongs on the person the term is relative to:
  // "bror til Kirstens oldefar", not "Kirstens bror til oldefar".
  own(owner, label) {
    if (!owner) return label;
    const m = /^(\S+ til )(.+)$/.exec(label);
    return m ? `${m[1]}${owner} ${m[2]}` : `${owner} ${label}`;
  },
  ofSpouse(spouseTerm, rel, owner) {
    const genitive = owner ? `${owner} ${spouseTerm}s`
      : spouseTerm.startsWith('tidligere ') ? `den ${spouseTerm}s`
        : `${spouseTerm}${spouseTerm.endsWith('e') ? 'ns' : 'ens'}`;
    return DA.own(genitive, rel);
  },
  spouseOf(rel, spouseTerm, owner) {
    const link = spouseTerm.endsWith('partner') ? 'partner til' : 'gift med';
    return `${spouseTerm.startsWith('tidligere ') ? 'tidligere ' : ''}${link} ${DA.own(owner, rel)}`;
  },
  self: 'samme person',
  path: 'i familie gennem ægteskab',
  none: 'ingen kendt relation',
};

const LANGS = { en: EN, da: DA };

function bloodLabel(rel, g, L) {
  const { up, down, half, path } = rel;
  const sex = g.sex(path.at(-1));
  if (up === 0 && down === 0) return L.self;
  if (down === 0) return L.ancestor(up, sex, g.sex(path[1]));
  if (up === 0) return L.descendant(down, sex, g.sex(path[1]));
  const halfTag = (term) => (half ? (L === EN ? `half-${term}` : `${term} (halv)`) : term);
  if (up === 1 && down === 1) return L.sibling(sex, half);
  if (down === 1) return halfTag(L.uncle(up, sex, g.sex(path[1]), g.sex(path[up - 1])));
  if (up === 1) return halfTag(L.nephew(down, sex, g.sex(path[2])));
  return halfTag(L.cousin(up, down, sex));
}

// Describes b (the end of the chain) relative to a, e.g. "farfar". With an
// owner (a's name in possessive form) it reads as a phrase: "Kirstens farfar".
export function relationshipLabel(rel, g, lang = 'en', owner = '') {
  const L = LANGS[lang] ?? EN;
  if (!rel) return '';
  if (rel.kind === 'path') return L.path;
  if (rel.kind === 'none') return L.none;
  if (rel.kind === 'self') return L.self;
  if (rel.kind === 'blood') return L.own(owner, bloodLabel(rel, g, L));
  if (rel.kind === 'spouse') return L.own(owner, L.spouse(g.sex(rel.union.id), rel.union));
  const { up, down } = rel.rel;
  const sex = g.sex(rel.chain.at(-1).id);
  if (rel.via === 'spouse') {
    if (up === 1 && down === 0) return L.own(owner, L.parentInLaw(sex));
    if (up === 1 && down === 1) return L.own(owner, L.siblingInLaw(sex));
    if (up === 0 && down === 1) return L.own(owner, L.stepChild(sex));
    return L.ofSpouse(L.spouse(g.sex(rel.spouse), rel.union), bloodLabel(rel.rel, g, L), owner);
  }
  if (up === 0 && down === 1) return L.own(owner, L.childInLaw(sex));
  if (up === 1 && down === 1) return L.own(owner, L.siblingInLaw(sex));
  if (up === 1 && down === 0) return L.own(owner, L.stepParent(sex));
  return L.spouseOf(bloodLabel(rel.rel, g, L), L.spouse(sex, rel.union), owner);
}

// Label for one hop in a chain: what this person is to the previous one.
export function stepLabel(step, sex, lang = 'en') {
  const L = LANGS[lang] ?? EN;
  if (step === 'up') return L.ancestor(1, sex);
  if (step === 'down') return L.descendant(1, sex);
  if (step === 'spouse') return L.spouse(sex);
  return '';
}
