/**
 * Jaimini Chara Karaka tests. The rule is fixed by the school: grahas ranked by
 * degrees *within* the sign, highest first, Atmakaraka down to Darakaraka.
 * Rahu is the one genuine recension dispute, so both schemes are computed and
 * pinned here rather than one being silently chosen. Karakamsa is the
 * Atmakaraka's navamsa sign, measured from the D9 ascendant.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const J = require('../www/js/jaimini.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330 };
const chart = E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, SAMPLE));

test('jaimini: the seven grahas are ranked by degree-in-sign, descending', () => {
  const j = J.charaKarakas(chart);
  assert.equal(j.karakas.length, 7);
  const advanced = j.karakas.map(k => k.advanced);
  for (let i = 1; i < advanced.length; i++) {
    assert.ok(advanced[i - 1] >= advanced[i], 'rank ' + i + ' does not exceed the one above');
  }
  // the ranking matches the chart's own degree-in-sign values
  const expectOrder = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']
    .slice()
    .sort((a, b) => chart.byName[b].degreeInSign - chart.byName[a].degreeInSign);
  assert.deepEqual(j.karakas.map(k => k.name), expectOrder);
  // every graha appears exactly once
  assert.equal(new Set(j.karakas.map(k => k.name)).size, 7);
});

test('jaimini: sample chart pins — Sun is Atmakaraka in Aries', () => {
  const j = J.charaKarakas(chart);
  assert.equal(j.atmakaraka.name, 'Sun');
  assert.equal(j.atmakaraka.key, 'atma');
  assert.equal(j.atmakaraka.sign, 'Aries');
  assert.ok(Math.abs(j.atmakaraka.degreeInSign - 29.72) < 0.05,
    'Sun at 29.72° of Aries, got ' + j.atmakaraka.degreeInSign);
  assert.equal(j.karakas[6].key, 'dara');
  assert.equal(j.karakas[6].name, 'Mercury');
});

test('jaimini: karakamsa is the Atmakaraka navamsa sign, from the D9 Lagna', () => {
  const j = J.charaKarakas(chart);
  const akLong = chart.byName[j.atmakaraka.name].longitude;
  assert.equal(j.karakamsa.signIndex, E.d9Sign(akLong));
  assert.equal(j.karakamsa.sign, E.SIGNS[E.d9Sign(akLong)].name);
  const house = ((j.karakamsa.signIndex - chart.d9AscendantSign) % 12 + 12) % 12 + 1;
  assert.equal(j.karakamsa.houseFromD9Lagna, house);
  assert.equal(j.karakamsa.lord, E.SIGNS[j.karakamsa.signIndex].lord);
});

test('jaimini: admitting Rahu counts him backwards and re-ranks the tail', () => {
  const seven = J.charaKarakas(chart, { includeRahu: false });
  const eight = J.charaKarakas(chart, { includeRahu: true });
  assert.equal(seven.includeRahu, false);
  assert.equal(eight.includeRahu, true);
  const rahu = eight.karakas.find(k => k.name === 'Rahu');
  assert.ok(rahu, 'Rahu is ranked when admitted');
  assert.ok(Math.abs(rahu.advanced - (30 - chart.byName.Rahu.degreeInSign)) < 0.011,
    'Rahu advanced = 30 − degree-in-sign');
  assert.notEqual(seven.determinismHash, eight.determinismHash, 'the two recensions hash differently');
  // Sun leads under both schemes for this chart
  assert.equal(eight.atmakaraka.name, seven.atmakaraka.name);
});

test('jaimini: deterministic — same chart, same assignment, same hash', () => {
  const again = E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, SAMPLE));
  assert.equal(J.charaKarakas(again).determinismHash, J.charaKarakas(chart).determinismHash);
  assert.deepEqual(
    J.charaKarakas(again).karakas.map(k => k.name),
    J.charaKarakas(chart).karakas.map(k => k.name));
  assert.match(J.charaKarakas(chart).determinismHash, /^[0-9a-f]{8}$/);
});

test('jaimini: a missing chart is an error, not a silent empty reading', () => {
  assert.throws(() => J.charaKarakas(null), /chart is required/);
  assert.throws(() => J.charaKarakas({}), /chart is required/);
});

test('jaimini: retrograde flags ride along but never reorder the ranking', () => {
  const j = J.charaKarakas(chart);
  for (const k of j.karakas) {
    assert.equal(k.retrograde, !!chart.byName[k.name].retrograde, k.name + ' retrograde flag');
  }
  // ranks still follow degree-in-sign alone
  const sorted = j.karakas.slice().sort((a, b) => b.advanced - a.advanced).map(k => k.name);
  assert.deepEqual(j.karakas.map(k => k.name), sorted);
});
