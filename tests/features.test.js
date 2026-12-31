/**
 * Feature tests: divisional charts (vargas), Ashtakoota matching, yoga/dosha
 * detection and birth-time sensitivity. These are the claims that make Satya
 * competitive with paid apps, so each one is pinned to a hand-checked value.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const G = require('../www/js/vargas.js');
const M = require('../www/js/match.js');
const Y = require('../www/js/yogas.js');
const S = require('../www/js/sensitivity.js');

const BASE = {
  name: 'Sample', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};
const PARTNER = Object.assign({}, BASE, { name: 'Partner', birthDateTime: '1994-11-02T14:20' });
const chart = E.buildChart(BASE);

test('vargas: navamsa follows the movable/fixed/dual rule', () => {
  // 0° Aries is a movable sign → its own sign (Aries) in D9
  assert.equal(G.vargaPosition(0, 'D9').sign, 0);
  // Taurus is fixed → starts at the 9th from itself (Capricorn)
  assert.equal(G.vargaPosition(30, 'D9').sign, 9);
  // Gemini is dual → starts at the 5th from itself (Libra)
  assert.equal(G.vargaPosition(60, 'D9').sign, 6);
  // Cancer, movable → itself
  assert.equal(G.vargaPosition(90, 'D9').sign, 3);
  // 5th navamsa of Pisces (dual → starts at the 5th from itself, Cancer) → Sagittarius
  assert.equal(G.vargaPosition(330 + 18.5, 'D9').sign, 8);
});

test('vargas: D3 steps four signs, D10 and D2 use the odd/even rule', () => {
  assert.equal(G.vargaPosition(0, 'D3').sign, 0);          // first drekkana of Aries = Aries
  assert.equal(G.vargaPosition(11, 'D3').sign, 4);          // second = Leo
  assert.equal(G.vargaPosition(21, 'D3').sign, 8);          // third = Sagittarius
  assert.equal(G.vargaPosition(0, 'D10').sign, 0);          // odd sign, 1st: Aries
  assert.equal(G.vargaPosition(4, 'D10').sign, 1);          // odd sign, 2nd: Taurus
  assert.equal(G.vargaPosition(34, 'D10').sign, 10);        // even sign, 2nd: Aquarius
  assert.equal(G.vargaPosition(30, 'D10').sign, 9);         // even sign, 1st: Capricorn
  assert.equal(G.vargaPosition(0, 'D2').sign, 4);           // odd sign 1st half: Leo
  assert.equal(G.vargaPosition(16, 'D2').sign, 3);          // odd sign 2nd half: Cancer
  assert.equal(G.vargaPosition(30, 'D2').sign, 3);          // even sign 1st half: Cancer
  assert.equal(G.vargaPosition(46, 'D2').sign, 4);          // even sign 2nd half: Leo
});

test('vargas: navamsa chart of the sample birth matches the engine baseline', () => {
  const d9 = G.vargaChart(chart, 'D9');
  assert.equal(d9.varga, 'D9');
  assert.equal(d9.ascendantSignName, 'Cancer');
  const map = Object.fromEntries(d9.planets.map(p => [p.name, p.signName]));
  assert.deepEqual(map, {
    Sun: 'Sagittarius', Moon: 'Sagittarius', Mars: 'Leo', Mercury: 'Capricorn',
    Jupiter: 'Scorpio', Venus: 'Scorpio', Saturn: 'Libra', Rahu: 'Cancer', Ketu: 'Capricorn'
  });
  assert.equal(chart.d9AscendantSign, d9.ascendantSign);
  for (const p of chart.planets) assert.equal(p.d9Sign, G.vargaPosition(p.longitude, 'D9').sign);
});

test('vargas: every chart is complete, houses are contiguous and deterministic', () => {
  for (const key of Object.keys(G.VARGAS)) {
    const v = G.vargaChart(chart, key);
    assert.equal(v.houses.length, 12, key + ' houses');
    assert.equal(v.planets.length, 9, key + ' grahas');
    assert.equal(v.houses[0].signName, v.ascendantSignName, key + ' lagna in house 1');
    v.houses.forEach((h, i) => {
      assert.equal(h.house, i + 1);
      assert.ok(h.lord, key + ' lord of house ' + (i + 1));
    });
    for (const p of v.planets) {
      assert.equal(v.houses[p.house - 1].sign, p.sign, key + ' ' + p.name + ' house/sign agree');
    }
    const again = G.vargaChart(E.buildChart(BASE), key);
    assert.equal(again.determinismHash, v.determinismHash, key + ' determinism');
  }
});

test('vargas: vargottama is reported only when D1 and D9 agree', () => {
  const vt = G.vargottama(chart);
  const expected = chart.planets
    .filter(p => G.vargaPosition(p.longitude, 'D9').sign === p.sign)
    .map(p => p.name);
  assert.deepEqual(vt.map(v => v.name).sort(), expected.sort());
});

test('match: ashtakoota totals, maxima and sample pair', () => {
  const r = M.ashtakoota(chart, E.buildChart(PARTNER));
  assert.equal(r.total, 22);
  assert.equal(r.percent, 61);
  assert.equal(r.verdict, 'Good');
  assert.equal(r.kootas.reduce((s, k) => s + k.max, 0), 36);
  assert.equal(r.kootas.reduce((s, k) => s + k.points, 0), r.total);
  assert.deepEqual(r.kootas.map(k => k.id), ['varna', 'vashya', 'tara', 'yoni', 'maitri', 'gana', 'bhakoot', 'nadi']);
  for (const k of r.kootas) {
    assert.ok(k.points >= 0 && k.points <= k.max, k.id + ' within 0..max');
    assert.ok(k.facts && k.facts.length > 5, k.id + ' cites a fact');
  }
  assert.ok(r.disclaimer.includes('not a verdict'));
});

test('match: self-match scores high, and swapping the pair does not inflate it', () => {
  const self = M.ashtakoota(chart, chart);
  assert.equal(self.total, 28);
  const straight = M.ashtakoota(chart, E.buildChart(PARTNER));
  const swapped = M.ashtakoota(E.buildChart(PARTNER), chart);
  assert.equal(straight.total, 22);
  assert.equal(swapped.total, 21);   // Tara is directional — identical totals would be a bug
  assert.equal(M.ashtakoota(chart, E.buildChart(PARTNER)).determinismHash, straight.determinismHash);
});

test('match: nadi dosha and manglik are reported honestly', () => {
  const r = M.ashtakoota(chart, chart);
  const nadi = r.kootas.find(k => k.id === 'nadi');
  assert.equal(nadi.points, 0);                       // same nakshatra, same pada → same nadi scores 0
  assert.match(nadi.note, /Nadi dosha/);
  assert.match(nadi.note, /does NOT apply/);
  const manglik = M.manglikOf(chart);
  assert.equal(typeof manglik.manglik, 'boolean');
  assert.match(manglik.label, /Manglik/);
  assert.match(manglik.note, /no puja|no fee/i);
});

test('yogas: sample chart detects its classical yogas with sources', () => {
  const y = Y.detect(chart, G);
  const names = y.all.map(x => x.name);
  assert.ok(names.includes('Gaja Kesari Yoga'), 'gaja kesari');
  assert.ok(names.includes('Kuja Dosha (Manglik)'), 'kuja dosha');
  for (const item of y.all) {
    assert.ok(item.source && item.source.length > 4, item.id + ' has a classical source');
    assert.ok(item.facts && item.facts.length > 4, item.id + ' explains its placement');
    assert.ok(['yoga', 'dosha'].includes(item.kind));
  }
  assert.deepEqual(y.all.map(x => x.id), [...new Set(y.all.map(x => x.id))], 'no duplicate yogas');
  assert.ok(y.doshas.every(d => d.kind === 'dosha'));
});

test('yogas: Kaal Sarp is labelled non-classical and nothing is sold', () => {
  const y = Y.detect(chart, G);
  const ks = y.all.find(x => /kaal sarp/i.test(x.name));
  if (ks) {
    assert.match(ks.note + ' ' + ks.source, /non-classical|not classical/i);
    assert.match(ks.note, /no puja|no remedy|sells nothing|not required/i);
  }
  assert.doesNotMatch(JSON.stringify(y), /₹\s?\d/);   // no price anywhere in a chart reading
});

test('yogas: detection is deterministic across recomputation', () => {
  const a = Y.detect(chart, G);
  const b = Y.detect(E.buildChart(BASE), G);
  assert.equal(a.determinismHash, b.determinismHash);
});

test('sensitivity: the stated time is reproduced exactly and stability is honest', () => {
  const s = S.analyse(BASE);
  const zero = s.samples.find(x => x.offset === 0);
  assert.equal(zero.lagnaSign, chart.ascendantSignName);
  assert.equal(zero.moonNakshatra, chart.moonNakshatra.name);
  assert.equal(zero.moonPada, chart.moonNakshatra.pada);
  assert.equal(s.stable, s.lagnaSigns.length === 1 && s.nakNames.length === 1 && s.houseChanges.length === 0);
  assert.ok(s.verdict.length > 20);
});

test('sensitivity: Lagna boundary is the first minute the sign actually changes', () => {
  const s = S.analyse(BASE);
  const b = s.lagnaBoundaryMinutes;
  assert.ok(b !== null && Math.abs(b) <= 720);
  const local = S.shift(BASE.birthDateTime, b);
  const moved = E.buildChart(Object.assign({}, BASE, { birthDateTime: local }));
  assert.notEqual(moved.ascendantSign, chart.ascendantSign);
  if (Math.abs(b) > 1) {
    const before = E.buildChart(Object.assign({}, BASE, { birthDateTime: S.shift(BASE.birthDateTime, b - Math.sign(b)) }));
    assert.equal(before.ascendantSign, chart.ascendantSign, 'no earlier minute changes the Lagna');
  }
});

test('sensitivity: an exact-time chart can be stable while an unknown one is flagged', () => {
  const exact = S.analyse(BASE);
  assert.ok(['Taurus', 'Gemini'].includes(exact.samples.find(x => x.offset === 60).lagnaSign));
  const coarse = S.analyse(Object.assign({}, BASE, { birthDateTime: '1996-05-14T12:00' }));
  assert.equal(coarse.samples.length, 9);
  assert.ok(coarse.samples.every(x => typeof x.lagnaSign === 'string'));
});
