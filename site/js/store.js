// In-memory access to the converted tree with family navigation helpers.
import { findRelationship } from './relationship.js';

export const norm = (s) => String(s ?? '')
  .toLowerCase()
  .replace(/ø/g, 'oe').replace(/æ/g, 'ae').replace(/å/g, 'aa')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const dateKey = (date) => (date?.y ? date.y * 10000 + (date.m ?? 0) * 100 + (date.d ?? 0) : null);

export class Store {
  constructor(data) {
    this.meta = data.meta;
    this.people = new Map(Object.entries(data.people));
    this.families = new Map(Object.entries(data.families));
    this.places = new Map(Object.entries(data.places));
    this.list = [...this.people.values()];
    for (const p of this.list) {
      const birthPlace = this.place(this.birth(p)?.place)?.parts.find(Boolean);
      p.search = norm([p.name, ...(p.altNames ?? []).map((n) => n.name), p.occupation, p.by, p.dy, birthPlace].join(' '));
    }
    this.graph = {
      sex: (id) => this.person(id)?.sex ?? 'U',
      parents: (id) => this.parents(id),
      children: (id) => this.children(id),
      spouses: (id) => this.unions(id).filter((u) => u.spouse).map((u) => ({ id: u.spouse, kind: u.family.kind, divorced: u.family.divorced })),
    };
  }

  person(id) { return this.people.get(id); }
  family(id) { return this.families.get(id); }
  place(id) { return id ? this.places.get(id) : undefined; }

  parentFamily(id) {
    const fid = this.person(id)?.famc[0];
    return fid ? this.family(fid) : undefined;
  }

  father(id) { return this.parentFamily(id)?.husb; }
  mother(id) { return this.parentFamily(id)?.wife; }
  parents(id) { return [this.father(id), this.mother(id)].filter(Boolean); }

  unions(id) {
    return (this.person(id)?.fams ?? []).map((fid) => {
      const family = this.family(fid);
      return { family, spouse: family.husb === id ? family.wife : family.husb };
    });
  }

  children(id) { return this.unions(id).flatMap((u) => u.family.children); }

  siblings(id) {
    const result = new Map();
    for (const fid of this.person(id)?.famc ?? []) {
      for (const c of this.family(fid).children) if (c !== id) result.set(c, false);
    }
    for (const parent of this.parents(id)) {
      for (const c of this.children(parent)) if (c !== id && !result.has(c)) result.set(c, true);
    }
    return [...result].map(([sid, half]) => ({ id: sid, half })).sort((a, b) => (this.person(a.id).by ?? 9999) - (this.person(b.id).by ?? 9999));
  }

  event(p, ...tags) {
    const events = p?.events ?? [];
    for (const tag of tags) {
      const dated = events.find((e) => e.tag === tag && e.date?.y);
      if (dated) return dated;
    }
    return tags.map((tag) => events.find((e) => e.tag === tag)).find(Boolean);
  }

  birth(p) { return this.event(p, 'BIRT', 'CHR', 'BAPM'); }
  death(p) { return this.event(p, 'DEAT', 'BURI', 'CREM'); }

  // Age in whole years between two date objects, or null when unknown.
  age(from, to) {
    if (!from?.y || !to?.y) return null;
    let age = to.y - from.y;
    if (from.m && to.m && (to.m < from.m || (to.m === from.m && from.d && to.d && to.d < from.d))) age -= 1;
    return age >= 0 && age < 130 ? age : null;
  }

  search(query, limit = 8) {
    const tokens = norm(query).split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    return this.list
      .filter((p) => tokens.every((tok) => p.search.includes(tok)))
      .map((p) => {
        const name = norm(p.name);
        const words = name.split(/\s+/);
        const score = tokens.reduce((s, tok) => s + (name.startsWith(tok) ? 3 : words.some((w) => w.startsWith(tok)) ? 2 : 0), 0);
        return { p, score };
      })
      .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name, 'da'))
      .slice(0, limit)
      .map((r) => r.p);
  }

  relationship(a, b) { return findRelationship(this.graph, a, b); }

  // Map of ancestor id -> generations above `id`.
  ancestors(id) {
    const result = new Map();
    const queue = [[id, 0]];
    while (queue.length) {
      const [cur, gen] = queue.shift();
      for (const p of this.parents(cur)) {
        if (result.has(p)) continue;
        result.set(p, gen + 1);
        queue.push([p, gen + 1]);
      }
    }
    return result;
  }

  // Longest parent-to-child chain in the whole tree.
  generations() {
    if (this._generations) return this._generations;
    const memo = new Map();
    const depth = (id) => {
      if (memo.has(id)) return memo.get(id);
      memo.set(id, 1);
      const d = 1 + Math.max(0, ...this.children(id).map(depth));
      memo.set(id, d);
      return d;
    };
    this._generations = Math.max(...this.list.map((p) => depth(p.id)));
    return this._generations;
  }
}
