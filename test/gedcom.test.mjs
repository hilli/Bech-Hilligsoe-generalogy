import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertGedcom, parseDate, parseGedcom } from '../tools/gedcom.mjs';

test('parseGedcom handles CR line endings and joins CONT/CONC', () => {
  const [note] = parseGedcom('0 @N1@ NOTE\r1 CONT Census 1801:\r1 CONT Strandby\r1 CONC  sogn\r');
  assert.equal(note.xref, 'N1');
  assert.equal(note.value, '\nCensus 1801:\nStrandby sogn');
});

test('parseDate understands GEDCOM, qualified and Danish numeric dates', () => {
  const pick = ({ y, m, d, q, to }) => ({ y, m, d, q, to });
  assert.deepEqual(pick(parseDate('30 Mar 1862')), { y: 1862, m: 3, d: 30, q: undefined, to: undefined });
  assert.deepEqual(pick(parseDate('Abt 1760')), { y: 1760, m: undefined, d: undefined, q: 'abt', to: undefined });
  assert.deepEqual(pick(parseDate('Bet 1840 And 1845')), { y: 1840, m: undefined, d: undefined, q: 'bet', to: { y: 1845 } });
  assert.deepEqual(pick(parseDate('11/4/2013')), { y: 2013, m: 4, d: 11, q: undefined, to: undefined });
  assert.deepEqual(pick(parseDate('14/6/81', 2026)), { y: 1981, m: 6, d: 14, q: undefined, to: undefined });
  assert.deepEqual(pick(parseDate('14/6/21', 2026)), { y: 2021, m: 6, d: 14, q: undefined, to: undefined });
  assert.deepEqual(pick(parseDate('6/2017')), { y: 2017, m: 6, d: undefined, q: undefined, to: undefined });
  assert.deepEqual(parseDate('sometime in spring'), { text: 'sometime in spring' });
});

test('convertGedcom builds people, families, places and notes', () => {
  const ged = [
    '0 HEAD', '1 SOUR X', '2 NAME MacFamilyTree', '2 VERS 10.4',
    '0 @I1@ INDI', '1 NAME Laust Bonefeld /Hilligsøe/', '2 GIVN Laust', '2 SURN Hilligsøe', '2 NPFX Husmand', '1 SEX M',
    '1 BIRT', '2 DATE 11/4/2013', '2 PLAC Farsø, , Rinds, Viborg', '1 FAMC @F1@',
    '0 @I2@ INDI', '1 NAME Jens /Jensen/', '1 SEX M', '1 BIRT', '2 DATE 1777', '1 DEAT Y', '1 NOTE @N1@', '1 FAMS @F1@',
    '0 @I3@ INDI', '1 NAME Ane /Jensdatter/', '1 SEX F', '1 FAMS @F1@',
    '0 @F1@ FAM', '1 _PRS', '1 HUSB @I2@', '1 WIFE @I3@', '1 CHIL @I1@', '1 CHIL @I99@',
    '0 @N1@ NOTE', '1 CONT Blind.',
    '0 _PLAC Farsø, , Rinds, Viborg', '1 MAP', '2 LONG E9.339167', '2 LATI N56.772500',
    '0 TRLR',
  ].join('\r');
  const { meta, people, families, places } = convertGedcom(ged, { currentYear: 2026 });

  assert.equal(meta.software, 'MacFamilyTree 10.4');
  assert.equal(meta.root, 'I1');
  assert.deepEqual(
    { name: people.I1.name, given: people.I1.given, surname: people.I1.surname, occupation: people.I1.occupation, by: people.I1.by, living: people.I1.living },
    { name: 'Laust Bonefeld Hilligsøe', given: 'Laust Bonefeld', surname: 'Hilligsøe', occupation: 'Husmand', by: 2013, living: true },
  );
  assert.equal(people.I2.living, false);
  assert.deepEqual(people.I2.notes, ['Blind.']);
  assert.deepEqual(families.F1.children, ['I1'], 'dangling child pointers are dropped');
  assert.equal(families.F1.kind, 'partners');
  const place = places[people.I1.events[0].place];
  assert.deepEqual(place, { id: place.id, name: 'Farsø, Rinds, Viborg', parts: ['Farsø', '', 'Rinds', 'Viborg'], lat: 56.7725, lon: 9.339167 });
});
