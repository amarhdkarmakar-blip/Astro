/**
 * Ashtakavarga gochara tests: the natal bindu tables scoring a transit sky.
 * The classical rule is fixed — a graha's own BAV bindus in its transiting
 * sign, read below 4 / exactly 4 / above 4 — and Rahu/Ketu carry no BAV table
 * at all. Every row is checked against the sarvashtakavarga tables themselves,
 * so the card can never drift from the Chart tab's Ashtakavarga.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const BAL = require('../www/js/bala.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

const natal = () => {
  const chart = E.buildChart(SAMPLE);
  const sav = BAL.sarvashtakavarga(chart);
  return { chart, sav };
};

test('gochara: every row reads the natal tables it claims to read', () => {
  const { chart, sav } = natal();
  const signs = Object.fromEntries(chart.planets.map(p => [p.name, p.sign]));
  const g = BAL.gocharBindus(chart, sav, signs);
  assert.equal(g.rows.length, 9, 'nine grahas, one row each');
  for (const r of g.rows) {
    assert.equal(r.sign, signs[r.graha], r.graha + ' transiting sign');
    assert.equal(r.savPoints, sav.sav[r.sign], r.graha + ' SAV points');
    assert.equal(r.savBand, BAL.band(r.savPoints), r.graha + ' SAV band matches the Chart-tab bands');
    if (sav.bav[r.graha]) {
      assert.equal(r.bindus, sav.bav[r.graha].bindus[r.sign], r.graha + ' BAV bindus');
      assert.equal(r.excluded, false);
      assert.ok(r.verdict, 'has a verdict');
    } else {
      assert.equal(r.excluded, true, 'Rahu/Ketu have no BAV table');
      assert.equal(r.bindus, null);
      assert.match(r.exclusionReason, /excluded/);
    }
  }
});

test('gochara: the verdict bands are the classical <4 / =4 / >4 rule', () => {
  const { chart, sav } = natal();
  const signs = Object.fromEntries(chart.planets.map(p => [p.name, p.sign]));
  const g = BAL.gocharBindus(chart, sav, signs);
  for (const r of g.rows) {
    if (r.excluded) continue;
    if (r.bindus < 4) assert.equal(r.verdict.tone, 'below');
    else if (r.bindus === 4) assert.equal(r.verdict.tone, 'neutral');
    else assert.equal(r.verdict.tone, 'above');
  }
  // The summary lists are exactly the rows in those tones.
  const toneOf = name => g.rows.find(r => r.graha === name).verdict.tone;
  for (const name of g.favourable) assert.equal(toneOf(name), 'above');
  for (const name of g.neutral) assert.equal(toneOf(name), 'neutral');
  for (const name of g.unfavourable) assert.equal(toneOf(name), 'below');
  const scored = g.rows.filter(r => !r.excluded).length;
  assert.equal(g.favourable.length + g.neutral.length + g.unfavourable.length, scored, 'every scored graha appears exactly once');
  assert.ok(![...g.favourable, ...g.neutral, ...g.unfavourable].some(n => n === 'Rahu' || n === 'Ketu'), 'Rahu/Ketu never get a verdict');
});

test('gochara: changing the transit sky changes the verdicts and the hash', () => {
  const { chart, sav } = natal();
  const now = Object.fromEntries(chart.planets.map(p => [p.name, p.sign]));
  const shifted = { ...now, Moon: (now.Moon + 1) % 12 };
  const a = BAL.gocharBindus(chart, sav, now);
  const b = BAL.gocharBindus(chart, sav, shifted);
  assert.notEqual(a.determinismHash, b.determinismHash);
  assert.equal(a.moon.bindus, sav.bav.Moon.bindus[now.Moon]);
  assert.equal(b.moon.bindus, sav.bav.Moon.bindus[shifted.Moon]);
  assert.equal(a.determinismHash, BAL.gocharBindus(chart, sav, now).determinismHash, 'deterministic');
});

test('gochara: natal-positions transit is a valid, reproducible snapshot', () => {
  // Feeding a chart its own positions is the degenerate "transit at birth"
  // case; it must compute cleanly and total 337 SAV points across the rows.
  const { chart, sav } = natal();
  const g = BAL.gocharBindus(chart, sav, Object.fromEntries(chart.planets.map(p => [p.name, p.sign])));
  assert.equal(sav.total, 337);
  assert.ok(g.moon && g.saturn, 'Moon and Saturn rows are named for the card');
});

test('gochara: bad input fails loudly', () => {
  const { chart, sav } = natal();
  const signs = Object.fromEntries(chart.planets.map(p => [p.name, p.sign]));
  assert.throws(() => BAL.gocharBindus(chart, sav, null), /needs transit signs/);
  assert.throws(() => BAL.gocharBindus(chart, sav, { ...signs, Moon: 12 }), /bad transit sign/);
  assert.throws(() => BAL.gocharBindus(chart, { sav: [1, 2] }, signs), /needs a chart and its Sarvashtakavarga/);
});
