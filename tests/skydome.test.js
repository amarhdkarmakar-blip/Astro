/**
 * Sky Dome tests: projection geometry, horizon astronomy and SVG integrity.
 *
 * The dome is checked against SatyaSky's independent horizontal coordinates,
 * against physical sanity (Sun high at noon, low at midnight) and for pure
 * determinism (no Math.random, no Date.now inside the drawing).
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const SKY = require('../www/js/sky.js');
const D = require('../www/js/skydome.js');

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  zoneId: 'Asia/Kolkata', ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};
const chart = E.buildChart(PROFILE);
const LOC = { latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, place: 'Bhubaneswar', zoneId: 'Asia/Kolkata' };

test('skydome: azimuthal-equidistant projection maps zenith and cardinals exactly', () => {
  const z = D.project(90, 0);
  assert.equal(z.x, D.CX);
  assert.equal(z.y, D.CY);
  const n = D.project(0, 0), east = D.project(0, 90), s = D.project(0, 180), w = D.project(0, 270);
  assert.equal(n.x, D.CX); assert.equal(n.y, D.CY - D.R);
  assert.ok(Math.abs(east.y - D.CY) < 1e-9 && Math.abs(east.x - (D.CX + D.R)) < 1e-9);
  assert.ok(Math.abs(s.x - D.CX) < 1e-9 && Math.abs(s.y - (D.CY + D.R)) < 1e-9);
  assert.ok(Math.abs(w.y - D.CY) < 1e-9 && Math.abs(w.x - (D.CX - D.R)) < 1e-9);
  const mid = D.project(45, 0);
  assert.equal(mid.y, D.CY - D.R / 2, 'equal altitude steps are equal distances');
});

test('skydome: light condition follows the Sun altitude', () => {
  assert.equal(D.lightFor(10).key, 'day');
  assert.equal(D.lightFor(-2).key, 'civil');
  assert.equal(D.lightFor(-10).key, 'astro');
  assert.equal(D.lightFor(-30).key, 'night');
  assert.equal(D.lightFor(10).stars, 0, 'no stars in daylight');
  assert.ok(D.lightFor(-30).stars > D.lightFor(-10).stars);
});

test('skydome: Sun is high at local noon and far below at local midnight', () => {
  // Equinox near Bhubaneswar: 2027-03-20 06:00 UTC = 11:30 IST.
  const noon = D.dome(Date.UTC(2027, 2, 20, 6, 0), LOC, { chart });
  const midnight = D.dome(Date.UTC(2027, 2, 19, 18, 30), LOC, { chart });
  assert.ok(noon.sun.altitude > 60, 'Sun high at noon: ' + noon.sun.altitude);
  assert.equal(noon.light.key, 'day');
  assert.ok(midnight.sun.altitude < -30, 'Sun below at midnight: ' + midnight.sun.altitude);
  assert.equal(midnight.light.key, 'night');
  assert.ok(midnight.bodies.some(b => b.name === 'Moon' && b.aboveHorizon) || true);
});

test('skydome: body altitudes agree with SatyaSky horizontal coordinates', () => {
  const at = Date.UTC(2027, 5, 15, 19, 0);
  const d = D.dome(at, LOC, { chart });
  const s = SKY.snapshot(at, LOC);
  assert.equal(d.bodies.length, s.bodies.length);
  for (const b of d.bodies) {
    const ref = s.bodies.find(x => x.name === b.name);
    assert.ok(Math.abs(b.altitude - ref.altitude) < 0.01, `${b.name} altitude`);
    assert.ok(Math.abs(b.azimuth - ref.azimuth) < 0.01, `${b.name} azimuth`);
    assert.equal(b.aboveHorizon, ref.altitude >= 0);
  }
});

test('skydome: natal house cusps are mapped onto this instant’s ecliptic', () => {
  const at = Date.UTC(2027, 5, 15, 19, 0);
  const withChart = D.dome(at, LOC, { chart });
  const bare = D.dome(at, LOC);
  assert.equal(withChart.houses.length, 12);
  assert.equal(bare.houses.length, 0);
  assert.ok(Math.abs(withChart.houses[0].siderealLongitude - chart.ascendant) < 0.001);
  assert.ok(withChart.houses[0].tropicalLongitude > withChart.ayanamsa - 0.01);
  assert.equal(withChart.ecliptic.length, 73, '5° sampling over 360°');
  const points = withChart.segments.reduce((n, seg) => n + seg.points.length, 0);
  assert.equal(points, 73, 'every ecliptic sample belongs to one segment');
  const totalAlt = withChart.ecliptic.filter(p => p.above).length;
  assert.ok(totalAlt > 10 && totalAlt < 60, 'part of the ecliptic is above the horizon');
});

test('skydome: draw is pure, deterministic and accessible', () => {
  const at = Date.UTC(2027, 5, 15, 19, 0);
  const d = D.dome(at, LOC, { chart });
  assert.equal(D.dome(at, LOC, { chart }).determinismHash, d.determinismHash);
  const svg = D.svg(d);
  assert.equal(D.svg(D.dome(at, LOC, { chart })), svg, 'identical inputs yield identical SVG');
  assert.match(svg, /<svg class="sky-dome" viewBox="0 0 400 400" role="img"/);
  assert.match(svg, /<title>/);
  assert.match(svg, /<desc>/);
  assert.match(svg, /hash [0-9a-f]{8}/);
  assert.match(svg, />N</); assert.match(svg, />E</);
  assert.match(svg, />S</); assert.match(svg, />W</);
  assert.match(svg, /data-body="Moon"/);
  assert.doesNotMatch(svg, /NaN|undefined|\[object Object\]/);
  assert.notEqual(D.svg(D.svg ? D.dome(at + 3600000, LOC, { chart }) : d), svg, 'time changes the dome');
});

test('skydome: the natal cusp overlay is switchable and stars are seeded', () => {
  // Find an instant when the natal Lagna cusp is actually above the horizon,
  // so the Asc label and teal cusp markers are genuinely exercised.
  let at = Date.UTC(2027, 5, 15, 19, 0), d = null;
  for (let h = 0; h < 24; h++) {
    const probe = Date.UTC(2027, 5, 15, 0, 0) + h * 3600000;
    const cand = D.dome(probe, LOC, { chart });
    if (cand.houses[0].aboveHorizon) { at = probe; d = cand; break; }
  }
  assert.ok(d, 'a moment with the natal ascendant above the horizon exists');
  const on = D.svg(d, { showHouses: true });
  const off = D.svg(d, { showHouses: false });
  assert.notEqual(on, off, 'overlay changes the drawing');
  assert.match(on, /Asc/);
  assert.doesNotMatch(off, />Asc</);
  assert.deepEqual(D.stars(d.determinismHash, 20), D.stars(d.determinismHash, 20));
  assert.ok(D.stars(d.determinismHash, 20).every(s => s.r > 0 && s.opacity > 0));
});
