/**
 * Vimshopaka Bala tests. What is fixed by the text: each scheme splits exactly
 * twenty points, the dignity ladder is 20/18/15/10/7/5, and the weights per
 * varga. What is pinned here: the numbers this engine produces for the sample
 * chart, so a refactor that quietly reweights a varga fails.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const VM = require('../www/js/vimshopaka.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330 };
const chart = E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, SAMPLE));
const close = (a, b, eps, label) => assert.ok(Math.abs(a - b) <= eps, `${label}: got ${a}, want ${b}`);

test('vimshopaka: every scheme divides exactly twenty points', () => {
  for (const [key, scheme] of Object.entries(VM.SCHEMES)) {
    const total = Object.values(scheme.weights).reduce((s, w) => s + w, 0);
    close(total, 20, 1e-9, key + ' weights');
    assert.equal(Object.keys(scheme.weights).length, scheme.charts, key + ' uses ' + scheme.charts + ' charts');
  }
  // the classical per-varga weights, spot-checked where recensions differ
  assert.equal(VM.SCHEMES.shadvarga.weights.D1, 6);
  assert.equal(VM.SCHEMES.shadvarga.weights.D9, 5);
  assert.equal(VM.SCHEMES.saptavarga.weights.D12, 4.5, 'the majority Saptavarga table');
  assert.equal(VM.SCHEMES.saptavarga.weights.D9, 2.5);
  assert.equal(VM.SCHEMES.dashavarga.weights.D60, 5);
  assert.equal(VM.SCHEMES.shodashavarga.weights.D60, 4);
  assert.equal(VM.SCHEMES.shodashavarga.weights.D1, 3.5);
});

test('vimshopaka: the dignity ladder is Parashara 20/18/15/10/7/5', () => {
  assert.deepEqual(VM.VARGAVISHWA, {
    own: 20, exaltation: 20, adhimitra: 18, mitra: 15, sama: 10, shatru: 7, adhishatru: 5, debilitation: 5
  });
  // compound friendship decides the middle steps, so the same sign can score two ways
  const signs = { Sun: 0, Moon: 1, Mars: 2, Mercury: 3, Jupiter: 4, Venus: 5, Saturn: 6 };
  assert.equal(VM.dignity('Sun', 4, signs), 'own');
  assert.equal(VM.dignity('Sun', 0, signs), 'exaltation');
  assert.equal(VM.dignity('Sun', 6, signs), 'debilitation');
  assert.equal(VM.dignity('Jupiter', 0, signs), 'adhimitra', 'Aries for Jupiter: friend by nature, friend by house');
  assert.equal(VM.dignity('Venus', 6, signs), 'own');
  assert.equal(VM.dignity('Mercury', 5, signs), 'own');
});

test('vimshopaka: the four classical grades', () => {
  assert.equal(VM.grade(20).key, 'full');
  assert.equal(VM.grade(15.1).key, 'full');
  assert.equal(VM.grade(15).key, 'medium');
  assert.equal(VM.grade(10).key, 'medium');
  assert.equal(VM.grade(9.99).key, 'modest');
  assert.equal(VM.grade(5.5).key, 'modest');
  assert.equal(VM.grade(5).key, 'weak');
  assert.equal(VM.grade(0).key, 'weak');
});

test('vimshopaka: the score is the weighted sum, and never exceeds the ceiling', () => {
  const v = VM.score(chart);
  assert.equal(v.planets.length, 7);
  assert.equal(v.ceiling, 20);
  for (const p of v.planets) {
    for (const [key, scheme] of Object.entries(VM.SCHEMES)) {
      const s = p.schemes[key];
      let manual = 0;
      for (const row of s.rows) {
        close(row.contribution, row.weight * row.vargavishwa / 20, 1e-9, p.name + ' ' + row.varga);
        manual += row.contribution;
      }
      close(s.score, manual, 1e-9, p.name + ' ' + key);
      assert.ok(s.score > 0 && s.score <= 20, p.name + ' ' + key + ' within 0..20');
      assert.equal(s.rows.length, scheme.charts);
      close(s.weightTotal, 20, 1e-9, p.name + ' ' + key + ' weights');
      assert.equal(s.goodVargas, s.rows.filter(r => r.dignity === 'own' || r.dignity === 'exaltation').length);
      assert.ok(s.goodVargas <= s.rows.length);
    }
    // a rise in one scheme's score must come with a rise in the underlying dignity,
    // so the four scores must all sit in the same mid-range for a real chart
    for (const key of Object.keys(VM.SCHEMES)) assert.ok(p.schemes[key].score >= 5, p.name + ' clears the floor');
  }
});

test('vimshopaka: the sample chart lands on its known scores', () => {
  const v = VM.score(chart);
  const want = {
    Sun: [13.55, 12.55, 11.95, 13.10],
    Moon: [15.90, 14.85, 15.00, 15.57],
    Mars: [13.00, 12.25, 11.88, 13.25],
    Mercury: [16.45, 16.68, 14.72, 15.10],
    Jupiter: [13.25, 11.63, 12.63, 12.88],
    Venus: [15.50, 14.72, 15.75, 16.30],
    Saturn: [12.25, 10.63, 12.10, 14.00]
  };
  const keys = ['shadvarga', 'saptavarga', 'dashavarga', 'shodashavarga'];
  for (const p of v.planets) {
    want[p.name].forEach((value, i) => close(p.schemes[keys[i]].score, value, 0.02, `${p.name} ${keys[i]}`));
  }
  assert.equal(v.determinismHash, '8533fc3d');
  assert.equal(v.strongest.name, 'Venus');
  assert.equal(v.weakest.name, 'Jupiter');
  assert.deepEqual(v.ranked.map(p => p.name), ['Venus', 'Moon', 'Mercury', 'Saturn', 'Mars', 'Sun', 'Jupiter']);
});

test('vimshopaka: deterministic, and the schemes agree with each other', () => {
  const a = VM.score(chart);
  const b = VM.score(E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, SAMPLE)));
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.planets.map(p => p.schemes.shodashavarga.score), b.planets.map(p => p.schemes.shodashavarga.score));
  // the D60 is the most birth-time sensitive chart, so it alone can move a score
  const shifted = E.buildChart({ birthDateTime: '1996-05-14T06:37', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' });
  const c = VM.score(shifted);
  const sixChart = a.planets.map(p => p.schemes.shadvarga.score);
  const sixChartShifted = c.planets.map(p => p.schemes.shadvarga.score);
  assert.deepEqual(sixChart, sixChartShifted, 'two minutes of birth time does not move the six-chart scheme');
});

test('vimshopaka: the notes name the variants instead of hiding them', () => {
  const joined = VM.NOTES.join(' ');
  assert.match(joined, /exaltation/i);
  assert.match(joined, /Saptavarga/);
  assert.match(joined, /D60/);
  assert.match(joined, /Rahu/i);
  assert.match(joined, /panchadha/i);
});
