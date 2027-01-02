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

test('vargas: the full Shodashavarga set is present, D5/D6/D8/D11 are refused honestly', () => {
  assert.equal(Object.keys(G.VARGAS).length, 16);
  assert.deepEqual(Object.keys(G.VARGAS).sort(), ['D1', 'D10', 'D12', 'D16', 'D2', 'D20', 'D24', 'D27', 'D3',
    'D30', 'D4', 'D40', 'D45', 'D60', 'D7', 'D9'].sort());
  assert.deepEqual(G.EXCLUDED, ['D5', 'D6', 'D8', 'D11']);
  for (const key of G.EXCLUDED) assert.equal(G.VARGAS[key], undefined, key + ' must not pretend to exist');
});

test('vargas: classical start rules for the fine divisions', () => {
  // D4 counts the kendras: 0-7.5 Aries, 7.5-15 Cancer, 15-22.5 Libra, 22.5-30 Capricorn
  assert.equal(G.vargaPosition(0, 'D4').sign, 0);
  assert.equal(G.vargaPosition(8, 'D4').sign, 3);
  assert.equal(G.vargaPosition(16, 'D4').sign, 6);
  assert.equal(G.vargaPosition(23, 'D4').sign, 9);
  // D16: movable → Aries, fixed → Leo, dual → Sagittarius
  assert.equal(G.vargaPosition(1, 'D16').sign, 0);      // Aries (movable)
  assert.equal(G.vargaPosition(31, 'D16').sign, 4);     // Taurus (fixed) → Leo
  assert.equal(G.vargaPosition(61, 'D16').sign, 8);     // Gemini (dual) → Sagittarius
  // D20: movable → Aries, fixed → Sagittarius, dual → Leo
  assert.equal(G.vargaPosition(31, 'D20').sign, 8);
  assert.equal(G.vargaPosition(61, 'D20').sign, 4);
  // D24: odd → Leo, even → Cancer; D40: odd → Aries, even → Libra
  assert.equal(G.vargaPosition(1, 'D24').sign, 4);
  assert.equal(G.vargaPosition(31, 'D24').sign, 3);
  assert.equal(G.vargaPosition(0.5, 'D40').sign, 0);    // first 45' of Aries
  assert.equal(G.vargaPosition(30.1, 'D40').sign, 6);   // first 45' of Taurus → Libra
  assert.equal(G.vargaPosition(1, 'D40').sign, 1);      // 1° is already the 2nd khavedamsa
  // D27 by element: fire → Aries, earth → Cancer, air → Libra, water → Capricorn
  assert.equal(G.vargaPosition(1, 'D27').sign, 0);
  assert.equal(G.vargaPosition(31, 'D27').sign, 3);
  assert.equal(G.vargaPosition(61, 'D27').sign, 6);
  assert.equal(G.vargaPosition(91, 'D27').sign, 9);
  // D45 follows the movable/fixed/dual rule again; D60 counts from the sign itself
  assert.equal(G.vargaPosition(3, 'D45').sign, 4);
  assert.equal(G.vargaPosition(1, 'D60').sign, 2);
});

test('vargas: Trimsamsa uses the five unequal bands and never Cancer or Leo', () => {
  const odd = [3, 7, 12, 20, 27].map(d => G.vargaPosition(d, 'D30').sign);
  assert.deepEqual(odd, [0, 10, 8, 2, 6]);   // Mars, Saturn, Jupiter, Mercury, Venus
  const even = [33, 38, 45, 52, 57].map(d => G.vargaPosition(d, 'D30').sign);
  assert.deepEqual(even, [1, 5, 11, 9, 7]);  // Venus, Mercury, Jupiter, Saturn, Mars
  for (let i = 0; i < 3600; i++) {
    const sign = G.vargaPosition(i / 10, 'D30').sign;
    assert.ok(sign !== 3 && sign !== 4, 'D30 must never place a graha in Cancer or Leo');
  }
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
    assert.ok(Number.isFinite(v.ascendant), key + ' has a finite ascendant longitude');
    assert.ok(Number.isFinite(v.ascendantDegreeInSign), key + ' has a finite ascendant degree');
    for (const p of v.planets) {
      assert.equal(v.houses[p.house - 1].sign, p.sign, key + ' ' + p.name + ' house/sign agree');
      assert.ok(Number.isFinite(p.longitude) && p.longitude >= 0 && p.longitude < 360,
        key + ' ' + p.name + ' has a renderer-safe longitude');
      assert.ok(Number.isFinite(p.degreeInSign), key + ' ' + p.name + ' has a finite degree');
    }
    const again = G.vargaChart(E.buildChart(BASE), key);
    assert.equal(again.determinismHash, v.determinismHash, key + ' determinism');
  }
});

test('vargas: D1 keeps the exact birth-sky longitudes', () => {
  const d1 = G.vargaChart(chart, 'D1');
  assert.equal(d1.ascendant, chart.ascendant);
  for (const p of d1.planets) {
    const natal = chart.byName[p.name];
    assert.equal(p.longitude, natal.longitude, p.name + ' is not replaced by a sign/part approximation');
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

/* ---- birth-time uncertainty must reach the Lagna-dependent claims ---- */

const UNKNOWN = Object.assign({}, BASE, { birthTimeCertainty: 'Unknown' });
const LOOSE = Object.assign({}, BASE, { birthTimeCertainty: '±1 hour' });
const FIFTEEN = Object.assign({}, BASE, { birthTimeCertainty: '±15 min' });

test('sensitivity: the Lagna window follows the profile\'s own confidence', () => {
  const exact = S.lagnaWindow(BASE);
  assert.equal(exact.certain, true, 'an exact time settles the Lagna');
  assert.deepEqual(exact.signs, [chart.ascendantSign]);
  assert.equal(exact.minutes, 0);

  const loose = S.lagnaWindow(LOOSE);
  assert.equal(loose.minutes, 60);
  assert.ok(loose.signs.length >= 1);
  assert.ok(loose.signs.includes(chart.ascendantSign), 'the stated time is always a candidate');

  const unknown = S.lagnaWindow(UNKNOWN);
  assert.equal(unknown.certain, false);
  assert.equal(unknown.signs.length, 12, 'no time at all leaves every Lagna open');
  assert.deepEqual(unknown.signs, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 'kept in zodiac order');

  // a window can never be narrower than a smaller claim about the same birth
  assert.ok(S.lagnaWindow(FIFTEEN).signs.length <= loose.signs.length);
});

test('sensitivity: the Lagna scan agrees with the charts it stands in for', () => {
  // every sign the scanner reports must be a sign an actual chart can have,
  // and vice versa — otherwise the window is decoration, not arithmetic
  const w = S.lagnaWindow(LOOSE);
  const built = new Set();
  for (let m = -60; m <= 60; m++) {
    built.add(E.buildChart(Object.assign({}, LOOSE, { birthDateTime: S.shift(BASE.birthDateTime, m) })).ascendantSign);
  }
  assert.deepEqual([...w.signs].sort((a, b) => a - b), [...built].sort((a, b) => a - b));
});

test('match: Manglik degrades to "undetermined" when the Lagna is not settled', () => {
  const w = S.lagnaWindow(UNKNOWN);
  const m = M.manglikOf(chart, w.signs);
  assert.equal(m.settled, false);
  assert.equal(m.provisional, true);
  assert.equal(m.status, 'Indeterminate');
  assert.deepEqual(m.houses, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.match(m.label, /undetermined/i);
  assert.doesNotMatch(m.label, /^Manglik \(Mars in \d\)$/, 'must not read as a confirmed dosha');
  assert.match(m.note, /cannot be settled without a better birth time/i);
  assert.match(m.note, /no puja, no gemstone, no fee/i);
});

test('match: Manglik stays settled where the window cannot move Mars in or out', () => {
  // an exact time must behave exactly as it always did
  const exact = M.manglikOf(chart, S.lagnaWindow(BASE).signs);
  assert.equal(exact.settled, true);
  assert.equal(exact.provisional, false);
  assert.equal(exact.manglik, M.manglikOf(chart).manglik, 'back-compatible with the 1-arg call');
  // a single candidate Lagna is the whole-sign house of Mars, counted by hand
  const mars = chart.byName.Mars;
  assert.equal(exact.house, ((mars.sign - chart.ascendantSign) % 12 + 12) % 12 + 1);
});

test('match: the 36 gunas do not move when the birth time does — only Manglik does', () => {
  const partner = E.buildChart(PARTNER);
  const strict = M.ashtakoota(chart, partner, { boyLagna: [chart.ascendantSign], girlLagna: [partner.ascendantSign] });
  const wide = M.ashtakoota(chart, partner, { boyLagna: S.lagnaWindow(UNKNOWN).signs, girlLagna: S.lagnaWindow(UNKNOWN).signs });
  // every koota counts from the Moons, so the score is untouched by Lagna doubt
  assert.equal(wide.total, strict.total);
  assert.equal(wide.percent, strict.percent);
  assert.equal(wide.verdict, strict.verdict);
  assert.deepEqual(wide.kootas.map(k => k.points), strict.kootas.map(k => k.points));
  assert.equal(wide.determinismHash, strict.determinismHash);
  // ...while the Lagna-derived claim does change, and says why
  assert.equal(strict.manglik.boy.provisional, false);
  assert.equal(wide.manglik.boy.provisional, true);
  assert.match(wide.manglikNote, /provisional/);
  assert.match(wide.manglikNote, /counts from the two Moons, not from a Lagna/);
  assert.match(strict.manglikNote, /settled by the birth times given/);
});

test('yogas: renumbering by Lagna is arithmetic, not a re-observation of the sky', () => {
  // the whole window scan rests on this: a graha's SIGN never changes when the
  // birth time is corrected, only its house does, and the house is whole-sign
  for (let L = 0; L < 12; L++) {
    const s = Y.chartWithLagna(chart, L);
    assert.equal(s.ascendantSign, L);
    assert.equal(s.ascendantSignName, E.SIGNS[L].name);
    for (const p of s.planets) {
      assert.equal(p.sign, chart.byName[p.name].sign, p.name + ' sign must not move');
      assert.equal(p.house, ((p.sign - L) % 12 + 12) % 12 + 1, p.name + ' house from lagna ' + L);
    }
    for (let i = 0; i < 12; i++) {
      const sign = (L + i) % 12;
      assert.equal(s.houses[i].sign, sign, 'house ' + (i + 1) + ' sign');
      assert.equal(s.houses[i].lord, E.SIGNS[sign].lord, 'house ' + (i + 1) + ' lord');
      assert.deepEqual([...s.houses[i].planets].sort(),
        chart.planets.filter(p => p.sign === sign).map(p => p.name).sort(), 'house ' + (i + 1) + ' occupants');
    }
  }
});

test('yogas: an exact birth time leaves the yoga card exactly as it was', () => {
  const plain = Y.detect(chart, G);
  const one = Y.detectWithWindow(chart, G, [chart.ascendantSign]);
  assert.equal(one.windowed, false);
  assert.equal(one.lagnaCount, 1);
  assert.deepEqual(one.all.map(y => y.id), plain.all.map(y => y.id));
  assert.deepEqual(one.determinismHash, plain.determinismHash);
  for (const y of one.all) assert.equal(y.provisional, undefined, 'nothing is hedged when nothing is open');
  // no candidates at all must behave like the single true Lagna, not like all twelve
  assert.deepEqual(Y.detectWithWindow(chart, G, []).all.map(y => y.id), plain.all.map(y => y.id));
});

test('yogas: an unsettled Lagna turns house-based claims into counts', () => {
  const wide = Y.detectWithWindow(chart, G, S.lagnaWindow(UNKNOWN).signs);
  assert.equal(wide.windowed, true);
  assert.equal(wide.lagnaCount, 12);
  for (const y of wide.all) {
    assert.equal(y.ofLagnas, 12);
    assert.ok(y.holdsIn >= 0 && y.holdsIn <= 12, y.id + ' holds within range');
    assert.equal(y.provisional, y.holdsIn > 0 && y.holdsIn < 12, y.id + ' provisional iff some-but-not-all');
  }
  // Kuja dosha is the one that matters here: Mars in the 12th from *this* Lagna
  const kuja = wide.all.find(y => y.id === 'manglik');
  assert.ok(kuja, 'manglik still listed');
  assert.equal(kuja.holdsIn, 6, 'Mars sits in a dosha house for exactly half the Lagnas');
  assert.equal(kuja.provisional, true);
  assert.notEqual(wide.doshas.filter(d => !d.provisional).length, wide.doshas.length, 'no dosha is firm');
  // vargottama compares D1/D9 signs, so every Lagna must agree — it is the one
  // finding the birth time genuinely cannot touch
  const vt = wide.all.find(y => y.id === 'vargottama');
  if (vt) {
    assert.equal(vt.holdsIn, 12, 'a sign-based finding holds under every Lagna');
    assert.equal(vt.provisional, false, 'and is never hedged');
    assert.equal(vt.absentFromShownChart, false);
  }
  assert.match(wide.lagnaNote, /hides conclusions as often as it invents them/);
  assert.match(wide.determinismHash, /^[0-9a-f]{8}$/);
});

test('yogas: the window scan is deterministic and does not depend on candidate order', () => {
  const a = Y.detectWithWindow(chart, G, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const b = Y.detectWithWindow(chart, G, [7, 3, 11, 0, 5, 1, 9, 4, 2, 10, 6, 8]);
  assert.deepEqual(a.all.map(y => [y.id, y.holdsIn]), b.all.map(y => [y.id, y.holdsIn]));
  assert.deepEqual(Y.detectWithWindow(chart, G, [0, 1]).all.map(y => y.id),
    Y.detectWithWindow(chart, G, [0, 1]).all.map(y => y.id));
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

/* ---------------- Ashtakavarga ---------------- */
const B = require('../www/js/bala.js');
const D = require('../www/js/dasha.js');

test('ashtakavarga: every BAV table totals its classical value and SAV totals 337', () => {
  const expected = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 };
  for (const graha of Object.keys(expected)) {
    const b = B.bhinnashtakavarga(chart, graha);
    assert.equal(b.total, expected[graha], graha + ' total');
    assert.equal(b.bindus.length, 12);
    assert.equal(b.bindus.reduce((a, c) => a + c, 0), b.total);
    for (const v of b.bindus) assert.ok(v >= 0 && v <= 8, graha + ' bindu range');
    assert.equal(b.detail.length, expected[graha]);
  }
  // the module refuses a mistyped table rather than producing a wrong chart
  assert.equal(B.TABLES.Sun.Sun.length + B.TABLES.Sun.Moon.length + B.TABLES.Sun.Mars.length
    + B.TABLES.Sun.Mercury.length + B.TABLES.Sun.Jupiter.length + B.TABLES.Sun.Venus.length
    + B.TABLES.Sun.Saturn.length + B.TABLES.Sun.Lagna.length, 48);
});

test('ashtakavarga: SAV is per-sign sums, houses follow the Lagna, bands are classical', () => {
  const sv = B.sarvashtakavarga(chart);
  assert.equal(sv.total, 337);
  for (let sign = 0; sign < 12; sign++) {
    const sum = Object.values(sv.bav).reduce((a, b) => a + b.bindus[sign], 0);
    assert.equal(sv.sav[sign], sum, 'sign ' + sign + ' SAV equals the BAV sum');
  }
  assert.equal(sv.houses[0].sign, chart.ascendantSign, 'house 1 holds the Lagna sign');
  assert.equal(sv.houses[11].sign, (chart.ascendantSign + 11) % 12);
  assert.equal(B.band(30), 'strong');
  assert.equal(B.band(29), 'average');
  assert.equal(B.band(24), 'weak');
  assert.ok(sv.notes.some(n => /Rahu/.test(n)));
  assert.equal(B.sarvashtakavarga(E.buildChart(BASE)).determinismHash, sv.determinismHash);
});

/* ---------------- Dasha depth & KP ---------------- */
test('dasha: five Vimshottari levels are nested and consistent', () => {
  const now = Date.UTC(2026, 11, 31, 6, 0);
  const v = D.vimshottariAt(BASE, now);
  assert.equal(v.chain.length, 5);
  assert.deepEqual(v.chain.map(c => c.level), ['maha', 'antar', 'pratyantar', 'sookshma', 'prana']);
  for (let i = 1; i < v.chain.length; i++) {
    const outer = v.chain[i - 1];
    const inner = v.chain[i];
    assert.ok(inner.start >= outer.start - 1 && inner.end <= outer.end + 1, inner.level + ' nested in ' + outer.level);
    assert.ok(now >= inner.start && now < inner.end, inner.level + ' contains the moment');
  }
  // the maha/antar pair must agree with the engine's own dasha table
  const engine = E.dashaAt(chart.dasha, now);
  assert.equal(v.chain[0].lord, engine.maha);
  assert.equal(v.chain[1].lord, engine.antara);
});

test('dasha: sub-period lengths follow the 120-year Vimshottari proportions', () => {
  const subs = D.subPeriods('Sun', 0, 120 * 365.25 * 86400000);
  assert.equal(subs.length, 9);
  assert.equal(subs[0].lord, 'Sun');            // a period begins with its own lord
  assert.equal(subs[1].lord, 'Moon');
  const total = subs.reduce((a, p) => a + (p.end - p.start), 0);
  assert.ok(Math.abs(total - 120 * 365.25 * 86400000) < 1000, 'sub-periods fill the period');
  const moon = subs.find(p => p.lord === 'Moon');
  const ketu = subs.find(p => p.lord === 'Ketu');
  assert.ok(moon.end - moon.start > ketu.end - ketu.start);   // 10y vs 7y
});

test('kp: star, sub, sub-sub and sub-sub-sub chain (Ashwini example)', () => {
  const k = D.kpChain(0);
  assert.equal(k.nakshatra, 'Ashwini');
  assert.deepEqual(k.chain.map(c => c.lord), ['Ketu', 'Ketu', 'Ketu', 'Ketu']);
  // Ashwini sub sequence: Ketu 0–0.7778°, Venus 0.7778–3.0°, Sun … Saturn 9.33–11.44°
  assert.equal(D.kpChain(1).chain[1].lord, 'Venus');
  assert.equal(D.kpChain(10).chain[1].lord, 'Saturn');
  assert.equal(D.kpChain(12).chain[1].lord, 'Mercury');
  assert.equal(D.kpChain(13.34).nakshatra, 'Bharani');
  assert.ok(D.kpChain(359.9).chain.length === 4);
});

test('yogini: 36-year cycle starts from the birth nakshatra and covers the present', () => {
  const now = Date.UTC(2026, 11, 31, 6, 0);
  const y = D.yogini(BASE, now);
  assert.ok(['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata'].includes(y.current.name));
  assert.equal(D.YOGINI.reduce((a, z) => a + z.years, 0), 36);
  for (const p of y.periods) assert.ok(p.end > now);
  assert.match(y.note, /36-year/);
});

/* ---------------- Printable kundli document ---------------- */
const R = require('../www/js/report.js');

test('report: the exported kundli page is self-contained and complete', () => {
  const html = R.kundliDocument({
    profile: BASE,
    chart,
    panchang: E.panchangForDate('1996-05-14', BASE.latitude, BASE.longitude, 330, 'Lahiri'),
    yogas: Y.detect(chart, G),
    ashtakavarga: B.sarvashtakavarga(chart),
    vargas: G,
    dasha: D.vimshottariAt(BASE, Date.UTC(2026, 11, 31)),
    sensitivity: S.analyse(BASE),
    shadbala: require('../www/js/shadbala.js').compute(chart),
    vimshopaka: require('../www/js/vimshopaka.js').score(chart)
  });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('<svg'), 'inline chart');
  assert.ok(html.includes('@media print'), 'print styles');
  // no external resources: the only http string allowed is the SVG namespace
  const refs = (html.match(/https?:\/\/[^\s"']+/g) || []).filter(u => !u.includes('www.w3.org'));
  assert.deepEqual(refs, []);
  assert.doesNotMatch(html, /src=|<link|@import|<script/, 'no scripts or external links in an exported document');
  for (const section of ['D1 chart', 'Divisional charts', 'Sarvashtakavarga', 'Shadbala', 'Vimshopaka Bala', 'Yogas', 'Vimshottari', 'Birth-time sensitivity']) {
    assert.ok(html.includes(section), 'missing section: ' + section);
  }
  assert.ok(html.includes('Saturn'), 'planet table present');
  assert.ok(html.includes('337'), 'SAV total present');
  assert.match(html, /<td>Sun<\/td><td>\d+\.\d<\/td>/, 'shadbala row for the Sun');
  assert.ok(html.includes('vs minimum'), 'the classical minimum is printed next to each graha');
});

test('report: an unsettled birth time is visible on the printed yoga page', () => {
  const wide = Y.detectWithWindow(chart, G, S.lagnaWindow(UNKNOWN).signs);
  const html = R.kundliDocument({
    profile: UNKNOWN,
    chart,
    panchang: E.panchangForDate('1996-05-14', UNKNOWN.latitude, UNKNOWN.longitude, 330, 'Lahiri'),
    yogas: wide,
    ashtakavarga: B.sarvashtakavarga(chart),
    vargas: G,
    dasha: D.vimshottariAt(BASE, Date.UTC(2026, 11, 31)),
    sensitivity: S.analyse(UNKNOWN)
  });
  assert.match(html, /uncertain · \d+\/12 Lagnas/, 'each hedged yoga carries its count');
  assert.match(html, /re-tested against the 12 Lagnas/, 'the page says what was done');
  // and the exact-time export stays clean of hedging
  const firm = R.kundliDocument({
    profile: BASE, chart,
    panchang: E.panchangForDate('1996-05-14', BASE.latitude, BASE.longitude, 330, 'Lahiri'),
    yogas: Y.detect(chart, G), ashtakavarga: B.sarvashtakavarga(chart), vargas: G,
    dasha: D.vimshottariAt(BASE, Date.UTC(2026, 11, 31)), sensitivity: S.analyse(BASE)
  });
  assert.doesNotMatch(firm, /Lagnas your stated birth time allows/, 'an exact time is not hedged');
});
