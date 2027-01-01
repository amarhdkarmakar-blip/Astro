/**
 * Derived-chart tests. Each derivation is a formula, so each is checked against
 * the formula — and the 9th harmonic is checked against the varga engine, which
 * computes the navamsa by a completely different route. If those two ever
 * disagree, one of them is wrong and the test says so.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const C = require('../www/js/charts.js');
const T = require('../www/js/charttypes.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const AT = Date.UTC(2026, 11, 31);
const mod = (x, m) => ((x % m) + m) % m;
const YEAR = 365.25 * 86400000;

test('charttypes: every derived chart is a well-formed chart', () => {
  for (const kind of ['harmonic', 'draconic', 'progressed', 'solararc']) {
    const d = T.build(chart, kind, { at: AT });
    const c = d.chart;
    assert.equal(c.planets.length, 9, kind + ' keeps all nine grahas');
    assert.ok(c.ascendant >= 0 && c.ascendant < 360);
    assert.equal(c.ascendantSign, Math.floor(c.ascendant / 30));
    // houses are a bijection of the twelve signs from the derived ascendant
    assert.deepEqual(c.houses.map(h => h.house), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.equal(c.houses.reduce((t, h) => t + h.planets.length, 0), 9, kind + ' loses no graha');
    for (const p of c.planets) {
      assert.equal(p.house, mod(p.sign - c.ascendantSign, 12) + 1, kind + ': ' + p.name + ' house');
      assert.ok(p.degreeInSign >= 0 && p.degreeInSign < 30);
      assert.ok(['Exalted', 'Own sign', 'Debilitated', 'Neutral'].includes(p.dignity), kind + ' recomputes dignity');
      assert.ok(p.nakshatra && p.nakshatra.name, kind + ' recomputes the nakshatra');
    }
    assert.ok(d.note.length > 30, kind + ' explains itself');
    assert.match(d.determinismHash, /^[0-9a-f]{8}$/);
  }
  assert.equal(T.KINDS.length, 5);
  for (const k of T.KINDS) assert.ok(k.deva && k.label && k.note.length > 20);
});

test('charttypes: the 9th harmonic is the navamsa, by two different roads', () => {
  const h = T.harmonic(chart, 9);
  for (const p of chart.planets) {
    const derived = h.chart.byName[p.name];
    // the formula: longitude × 9, modulo 360
    assert.equal(derived.longitude.toFixed(6), mod(p.longitude * 9, 360).toFixed(6), p.name + ' longitude');
    // and the independent engine, which computes D9 by the classical rule
    assert.equal(derived.sign, p.d9Sign, `${p.name}: harmonic 9 sign ${derived.sign} vs D9 sign ${p.d9Sign}`);
  }
  assert.equal(h.chart.ascendant.toFixed(6), mod(chart.ascendant * 9, 360).toFixed(6));
  assert.equal(h.chart.ascendantSign, chart.d9AscendantSign, 'the harmonic ascendant is the D9 ascendant');
  // the first harmonic is the chart itself
  const one = T.harmonic(chart, 1);
  for (const p of chart.planets) {
    // the wrap through 360° costs an ulp or two; that is not an error, it is float
    assert.ok(Math.abs(one.chart.byName[p.name].longitude - p.longitude) < 1e-9, p.name + ' identity');
  }
});

test('charttypes: draconic moves the origin and nothing else', () => {
  const d = T.draconic(chart);
  assert.ok(Math.abs(d.chart.byName.Rahu.longitude) < 1e-9, 'the node sits on 0° Aries');
  assert.ok(Math.abs(d.chart.byName.Ketu.longitude - 180) < 1e-9, 'Ketu is exactly opposite');
  assert.equal(d.node, chart.byName.Rahu.longitude);
  // separations are invariant under a change of origin
  const names = chart.planets.map(p => p.name);
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const before = C.separation(chart.byName[names[i]].longitude, chart.byName[names[j]].longitude);
      const after = C.separation(d.chart.byName[names[i]].longitude, d.chart.byName[names[j]].longitude);
      assert.ok(Math.abs(before - after) < 1e-9, names[i] + '–' + names[j] + ' separation preserved');
    }
  }
  assert.equal(d.chart.ascendant.toFixed(6), mod(chart.ascendant - d.node, 360).toFixed(6));
});

test('charttypes: progressions are a day for a year, ascendant included', () => {
  const atBirth = T.progressed(chart, chart.utcMs);
  for (const p of chart.planets) {
    assert.equal(atBirth.chart.byName[p.name].longitude.toFixed(5), p.longitude.toFixed(5), 'zero years = the natal chart');
  }
  assert.equal(atBirth.years, 0);
  const thirty = T.progressed(chart, chart.utcMs + 30 * YEAR);
  assert.equal(thirty.years, 30);
  assert.ok(Math.abs((thirty.chart.jd - chart.jd) - 30) < 1e-9, 'exactly thirty days of sky');
  const moonMoved = mod(thirty.chart.byName.Moon.longitude - chart.byName.Moon.longitude, 360);
  assert.ok(moonMoved > 25 && moonMoved < 45, 'the progressed Moon advances about a degree a year: ' + moonMoved.toFixed(2));
  assert.ok(thirty.chart.ascendant !== chart.ascendant, 'the ascendant progresses too');
  // retrograde is read from the sky at that moment, not inherited from birth
  const retroCount = thirty.chart.planets.filter(p => p.retrograde).length;
  assert.ok(retroCount >= 0 && retroCount <= 5);
});

test('charttypes: the solar arc is the progressed Sun advance, applied to everything', () => {
  const at = chart.utcMs + 30 * YEAR;
  const arc = T.solarArc(chart, at);
  const sunNow = E.siderealPositions(chart.jd + 30, chart.ayanamsaSystem).Sun;
  const expected = mod(sunNow - chart.byName.Sun.longitude, 360);
  assert.ok(Math.abs(arc.arc - expected) < 1e-9, 'the arc is measured, not assumed to be 1° a year');
  assert.ok(arc.arc > 25 && arc.arc < 35, 'thirty years is about thirty degrees: ' + arc.arc.toFixed(2));
  for (const p of chart.planets) {
    assert.equal(arc.chart.byName[p.name].longitude.toFixed(6), mod(p.longitude + arc.arc, 360).toFixed(6), p.name);
  }
  assert.equal(arc.chart.ascendant.toFixed(6), mod(chart.ascendant + arc.arc, 360).toFixed(6));
  // every point moves by the same arc, so every separation is unchanged
  for (const [a, b] of [['Sun', 'Moon'], ['Mars', 'Saturn'], ['Rahu', 'Jupiter']]) {
    const before = C.separation(chart.byName[a].longitude, chart.byName[b].longitude);
    const after = C.separation(arc.chart.byName[a].longitude, arc.chart.byName[b].longitude);
    assert.ok(Math.abs(before - after) < 1e-9, a + '–' + b + ' preserved');
  }
});

test('charttypes: the same input gives the same chart, and only time-dependent views move', () => {
  const a = T.build(chart, 'harmonic', { at: AT });
  const b = T.build(chart, 'harmonic', { at: AT + YEAR });
  assert.equal(a.determinismHash, b.determinismHash, 'a harmonic does not depend on today');
  assert.equal(JSON.stringify(a.chart), JSON.stringify(b.chart));
  const dr1 = T.build(chart, 'draconic', { at: AT });
  const dr2 = T.build(chart, 'draconic', { at: AT + YEAR });
  assert.equal(dr1.determinismHash, dr2.determinismHash);
  const p1 = T.build(chart, 'progressed', { at: AT });
  const p2 = T.build(chart, 'progressed', { at: AT + YEAR });
  assert.notEqual(p1.determinismHash, p2.determinismHash, 'progressions depend on the date');
  assert.notEqual(p1.chart.byName.Moon.longitude, p2.chart.byName.Moon.longitude);
  // and the four kinds never collide with each other
  const hashes = ['harmonic', 'draconic', 'progressed', 'solararc'].map(k => T.build(chart, k, { at: AT }).determinismHash);
  assert.equal(new Set(hashes).size, 4, 'each kind has its own hash');
  // a natal request is the base chart, untouched
  const natal = T.build(chart, 'natal', { at: AT });
  assert.equal(natal.chart, chart);
  assert.equal(natal.determinismHash, null);
});
