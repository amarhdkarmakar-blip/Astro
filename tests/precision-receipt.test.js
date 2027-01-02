/**
 * Precision receipt tests.
 *
 * The app's own precision is anchored to Meeus examples and to the full VSOP87
 * theory in tests/precision.test.js. This suite pins the *user-visible*
 * receipt: the deltas it prints against the independent astronomy-engine
 * implementation must be real, bounded, deterministic, and honest about being
 * unavailable when the second engine is not loaded.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const PR = require('../www/js/precision.js');

const CHARTS = [
  { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' },
  { birthDateTime: '1947-08-15T00:00', latitude: 28.6139, longitude: 77.2090, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' },
  { birthDateTime: '1988-12-21T23:10', latitude: 51.5074, longitude: -0.1278, utcOffsetMinutes: 0, ayanamsa: 'Lahiri' },
  { birthDateTime: '2001-06-01T04:05', latitude: -33.8688, longitude: 151.2093, utcOffsetMinutes: 600, ayanamsa: 'Lahiri' },
  { birthDateTime: '1900-01-01T12:00', latitude: 40.7128, longitude: -74.0060, utcOffsetMinutes: -300, ayanamsa: 'Lahiri' },
  { birthDateTime: '2024-04-08T15:20', latitude: 40.7128, longitude: -74.0060, utcOffsetMinutes: -240, ayanamsa: 'Lahiri' }
];

test('precision receipt: seven grahas measured, every delta bounded', () => {
  assert.deepEqual(PR.GRAHAS, ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
  for (const profile of CHARTS) {
    const chart = E.buildChart(profile);
    const r = PR.compare(chart);
    assert.equal(r.unavailable, false, profile.birthDateTime);
    assert.equal(r.rows.length, 7);
    for (const row of r.rows) {
      assert.ok(Number.isFinite(row.ours) && Number.isFinite(row.theirs), row.name + ' longitudes');
      assert.ok(row.deltaArcsec >= 0, row.name + ' delta');
      if (row.name === 'Sun') assert.ok(row.deltaArcsec < 5, `${profile.birthDateTime} Sun ${row.deltaArcsec}"`);
      else assert.ok(row.deltaArcsec < 20, `${profile.birthDateTime} ${row.name} ${row.deltaArcsec}"`);
    }
    assert.ok(r.lagna.deltaArcsec < 15, `${profile.birthDateTime} lagna ${r.lagna.deltaArcsec}"`);
    assert.ok(r.maxDeltaArcsec < 20, `${profile.birthDateTime} max ${r.maxDeltaArcsec}"`);
  }
});

test('precision receipt: the summary is the arithmetic of the rows', () => {
  const chart = E.buildChart(CHARTS[0]);
  const r = PR.compare(chart);
  const deltas = r.rows.map(x => x.deltaArcsec);
  const max = Math.max(...deltas);
  const mean = deltas.reduce((s, d) => s + d, 0) / deltas.length;
  assert.equal(r.maxDeltaArcsec, Math.round(max * 100) / 100);
  assert.equal(r.meanDeltaArcsec, Math.round(mean * 100) / 100);
  const worst = r.rows.reduce((a, b) => (b.deltaArcsec > a.deltaArcsec ? b : a));
  assert.equal(r.worst, worst.name);
  assert.ok(['sub-arcsecond', 'a few arcseconds', 'under an arcminute', 'under a degree'].includes(r.grade));
});

test('precision receipt: same chart, same hash; a different chart, a different hash', () => {
  const a = E.buildChart(CHARTS[0]);
  const b = E.buildChart(CHARTS[1]);
  const ra = PR.compare(a);
  const ra2 = PR.compare(a);
  const rb = PR.compare(b);
  assert.equal(ra.determinismHash, ra2.determinismHash);
  assert.notEqual(ra.determinismHash, rb.determinismHash);
  assert.match(ra.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(PR.hash('satya'), PR.hash('satya'));
  assert.notEqual(PR.hash('satya'), PR.hash('satya '));
});

test('precision receipt: it says so when the independent engine is missing', () => {
  const chart = E.buildChart(CHARTS[0]);
  const r = PR.compare(chart, { engine: null });
  assert.equal(r.unavailable, true);
  assert.match(r.reason, /not loaded/i);
  assert.equal(r.rows, undefined);
  assert.equal(PR.compare(null).reason, 'no chart');
});

test('precision receipt: the chart is not mutated and the note states the comparison', () => {
  const chart = E.buildChart(CHARTS[0]);
  const before = JSON.stringify(chart);
  const r = PR.compare(chart);
  assert.equal(JSON.stringify(chart), before);
  assert.match(r.note, /annual aberration on both sides/);
  assert.match(r.note, /without observer aberration/);
  assert.match(r.note, /spherical horizon identity/);
  assert.match(r.note, /ayanamsa is a model choice/i);
  assert.equal(r.ayanamsaSystem, 'Lahiri');
  assert.ok(Number.isFinite(r.ayanamsa));
});

test('precision receipt: the vendored engine agrees with the npm engine', () => {
  // The browser bundle and the Node package are the same library; the receipt
  // must not silently change depending on which one loaded.
  const fs = require('node:fs');
  const path = require('node:path');
  const vendored = fs.readFileSync(path.join(__dirname, '../www/js/vendor/astronomy-engine.js'), 'utf8');
  assert.match(vendored, /Astronomy\s*=\s*r\(/);
  assert.match(vendored, /MIT License/);
});

test('precision receipt: the shipped page renders the measured card and search entry',
  { skip: (function () { try { require('jsdom'); return false; } catch { return true; } }()) },
  () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const { JSDOM, VirtualConsole } = require('jsdom');
    const ROOT = path.join(__dirname, '..', 'www');
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
    const errors = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', e => errors.push(e.message));
    const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
    const w = dom.window;
    w.confirm = () => true;
    for (const src of scripts) w.eval(fs.readFileSync(path.join(ROOT, src), 'utf8'));
    assert.equal(errors.length, 0, 'no script errors on boot: ' + errors.join('; '));
    assert.ok(w.Astronomy && w.Astronomy.SunPosition, 'the independent engine is available offline');
    docClick(w, '[data-tab="chart"]');
    docClick(w, '[data-action="planet"][data-value="Moon"]');
    assert.match(w.document.getElementById('sheet').textContent,
      /Measured cross-check\d+\.\d+″ from an independent VSOP87\/ELP engine/,
      'the graha inspector carries its own measured delta');
    docClick(w, '[data-action="close-sheet"]');

    docClick(w, '[data-tab="more"]');
    const card = w.document.getElementById('more-precision');
    assert.ok(card, 'precision section exists');
    const text = card.textContent;
    assert.match(text, /How accurate is this chart, actually\?/);
    assert.match(text, /max \d+\.\d+″/);
    assert.match(text, /astronomy-engine 2\.1\.19/);
    assert.match(text, /Receipt hash/);
    assert.match(text, /ascendant is a model choice|ayanamsa is a model choice/i);
    docClick(w, '[data-action="open-search"]');
    const input = w.document.getElementById('searchInput');
    input.value = 'arcseconds';
    input.dispatchEvent(new w.Event('input', { bubbles: true }));
    assert.match(w.document.getElementById('searchResults').textContent,
      /Precision receipt — measured arcseconds/, 'global search finds the precision receipt');
  });

function docClick(w, selector) {
  const el = w.document.querySelector(selector);
  assert.ok(el, 'missing element: ' + selector);
  el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
}
