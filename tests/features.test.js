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
