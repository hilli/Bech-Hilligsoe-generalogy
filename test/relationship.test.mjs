import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findRelationship, relationshipLabel } from '../site/js/relationship.js';

// gf+gm -> dad, aunt; dad+mom -> me, sis; dad+stepmom -> halfbro;
// aunt+auntsHusband -> cousin -> cousinKid; fil -> wife; me+wife -> son;
// a 5-generation chain g5 -> g4 -> g3 -> g2 -> gf, where g4 also has g3bro;
// cousin+ex are divorced.
const people = {
  g5: 'M', g4: 'M', g3: 'F', g2: 'M', gf: 'M', gm: 'F', dad: 'M', mom: 'F', stepmom: 'F', aunt: 'F', auntsHusband: 'M',
  me: 'M', sis: 'F', halfbro: 'M', cousin: 'F', cousinKid: 'M', wife: 'F', fil: 'M', son: 'M', g3bro: 'M', ex: 'M',
};
const families = [
  { husb: 'g5', children: ['g4'] }, { husb: 'g4', children: ['g3', 'g3bro'] }, { wife: 'g3', children: ['g2'] },
  { husb: 'g2', children: ['gf'] },
  { husb: 'gf', wife: 'gm', children: ['dad', 'aunt'] },
  { husb: 'dad', wife: 'mom', children: ['me', 'sis'] },
  { husb: 'dad', wife: 'stepmom', children: ['halfbro'] },
  { husb: 'auntsHusband', wife: 'aunt', children: ['cousin'] },
  { wife: 'cousin', children: ['cousinKid'] },
  { husb: 'fil', children: ['wife'] },
  { husb: 'me', wife: 'wife', children: ['son'] },
  { husb: 'ex', wife: 'cousin', children: [], divorced: true },
];
const graph = {
  sex: (id) => people[id],
  parents: (id) => families.filter((f) => f.children.includes(id)).flatMap((f) => [f.husb, f.wife].filter(Boolean)),
  children: (id) => families.filter((f) => f.husb === id || f.wife === id).flatMap((f) => f.children),
  spouses: (id) => families
    .filter((f) => f.husb && f.wife && (f.husb === id || f.wife === id))
    .map((f) => ({ id: f.husb === id ? f.wife : f.husb, kind: 'married', divorced: f.divorced })),
};
const label = (a, b, lang, owner) => relationshipLabel(findRelationship(graph, a, b), graph, lang, owner);

test('names blood relationships in Danish and English', () => {
  const cases = [
    ['me', 'gf', 'farfar', 'paternal grandfather'],
    ['gf', 'me', 'sønnesøn', 'grandson'],
    ['me', 'g2', 'oldefar', 'great-grandfather'],
    ['me', 'g5', 'tip-tip-tipoldefar', '4× great-grandfather'],
    ['me', 'aunt', 'faster', 'aunt'],
    ['sis', 'son', 'brorsøn', 'nephew'],
    ['me', 'cousin', 'kusine', 'first cousin'],
    ['me', 'cousinKid', 'fætter, 1 generation forskudt', 'first cousin once removed'],
    ['me', 'halfbro', 'halvbror', 'half-brother'],
    ['gf', 'cousinKid', 'oldebarn', 'great-grandson'],
  ];
  for (const [a, b, da, en] of cases) {
    assert.equal(label(a, b, 'da'), da, `${a} -> ${b} (da)`);
    assert.equal(label(a, b, 'en'), en, `${a} -> ${b} (en)`);
  }
});

test('names relationships by marriage', () => {
  assert.equal(label('me', 'wife', 'da'), 'kone');
  assert.equal(label('me', 'fil', 'da'), 'svigerfar');
  assert.equal(label('fil', 'me', 'en'), 'son-in-law');
  assert.equal(label('me', 'auntsHusband', 'da'), 'gift med faster');
  assert.equal(label('me', 'auntsHusband', 'en'), 'aunt’s husband');
  assert.equal(label('halfbro', 'mom', 'en'), 'stepmother');
});

test('weaves the owner into the phrase where each language puts it', () => {
  const cases = [
    ['me', 'auntsHusband', 'gift med Oles faster', 'Ole’s aunt’s husband'],
    ['auntsHusband', 'me', 'Oles kones brorsøn', 'Ole’s wife’s nephew'],
    ['me', 'g3bro', 'bror til Oles tipoldemor', 'Ole’s 3× great-uncle'],
    ['me', 'ex', 'tidligere gift med Oles kusine', 'Ole’s first cousin’s former husband'],
    ['ex', 'me', 'Oles tidligere kones fætter', 'Ole’s former wife’s first cousin'],
  ];
  for (const [a, b, da, en] of cases) {
    assert.equal(label(a, b, 'da', 'Oles'), da, `${a} -> ${b} (da)`);
    assert.equal(label(a, b, 'en', 'Ole’s'), en, `${a} -> ${b} (en)`);
  }
  assert.equal(label('auntsHusband', 'me', 'da'), 'konens brorsøn');
  assert.equal(label('ex', 'me', 'da'), 'den tidligere kones fætter');
});

test('blood chain climbs to the common ancestor and back down', () => {
  const rel = findRelationship(graph, 'me', 'cousin');
  assert.deepEqual(rel.chain.map((c) => `${c.step}:${c.id}`), ['start:me', 'up:dad', 'up:gf', 'down:aunt', 'down:cousin']);
  assert.deepEqual(rel.ancestors.sort(), ['gf', 'gm']);
});
