import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { convertGedcom } from '../tools/gedcom.mjs';
import { W, layoutHourglass } from '../site/js/layout.js';
import { Store } from '../site/js/store.js';

function storeOf(families) {
  const people = {};
  const person = (id) => (people[id] ??= { id, name: id, given: id, surname: '', sex: 'U', events: [], famc: [], fams: [] });
  const fams = {};
  families.forEach(({ husb, wife, children = [] }, i) => {
    const id = `F${i}`;
    fams[id] = { id, kind: 'married', husb, wife, children, events: [] };
    for (const p of [husb, wife].filter(Boolean)) person(p).fams.push(id);
    for (const c of children) person(c).famc.push(id);
  });
  return new Store({ meta: {}, people, families: fams, places: {} });
}

test('parents sit side by side when only one has known ancestors', () => {
  const store = storeOf([
    { husb: 'dad', wife: 'mom', children: ['me'] },
    { husb: 'gf', wife: 'gm', children: ['dad'] },
    { husb: 'ggf1', wife: 'ggm1', children: ['gf'] },
    { husb: 'ggf2', wife: 'ggm2', children: ['gm'] },
  ]);
  const x = Object.fromEntries(layoutHourglass(store, 'me', 3, 0).nodes.map((n) => [n.id, n.x]));
  assert.equal(x.mom - x.dad, W + 28);
  assert.equal(x.dad + x.mom, 0);
});

test('cards never overlap within a row for anyone in the tree', async () => {
  const ged = await readFile(new URL('../Hilligsoe.ged', import.meta.url), 'utf8');
  const store = new Store(convertGedcom(ged));
  for (const { id } of store.list) {
    const rows = Map.groupBy(layoutHourglass(store, id, 8, 6).nodes, (n) => n.y);
    for (const row of rows.values()) {
      const xs = row.map((n) => n.x).sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= W, `overlap around ${id}`);
    }
  }
});
