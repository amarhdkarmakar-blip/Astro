/* Sky Atlas: stereographic projection, star astrometry, ecliptic, SVG output. */
const test = require('node:test');
const assert = require('node:assert/strict');
const SKY = require('../www/js/sky.js');
const E = require('../www/js/ephemeris.js');
const MAP = require('../www/js/skymap.js');
const STARS = require('../www/js/vendor/bright-stars.js');
let Astronomy = null;
try { Astronomy = require('astronomy-engine'); } catch { Astronomy = null; }

const CUTTACK = { latitude: 20.4625, longitude: 85.883, zoneId: 'Asia/Kolkata', utcOffsetMinutes: 330, place: 'Cuttack' };
const AT = Date.UTC(2027, 0, 2, 18, 30); // midnight IST at Cuttack

test('skymap: stereographic projection maps zenith to centre and horizon to the rim', () => {
  const z = MAP.project(90, 0, 340);
  assert.equal(z.x, 170);
  assert.equal(z.y, 170);
  assert.equal(z.r, 0);
  // Looking UP: north at top, east at left, south at bottom, west at right.
  const n = MAP.project(0, 0, 340), e = MAP.project(0, 90, 340);
  const s = MAP.project(0, 180, 340), w = MAP.project(0, 270, 340);
  assert.ok(Math.abs(n.x - 170) < 1e-6 && n.y < 1, 'N at top rim');
  assert.ok(Math.abs(e.y - 170) < 1e-6 && e.x < 1, 'E at left rim');
  assert.ok(Math.abs(s.x - 170) < 1e-6 && s.y > 339, 'S at bottom rim');
  assert.ok(Math.abs(w.y - 170) < 1e-6 && w.x > 339, 'W at right rim');
  assert.ok(MAP.project(45, 0, 340).r < n.r, 'higher altitude is closer to zenith');
  assert.ok(!MAP.project(-10, 0, 340).inside, 'below the horizon is outside the dome');
});

test('skymap: equatorial-to-horizontal agrees with the Sky Lab transformation', () => {
  for (const at of [AT, Date.UTC(2027, 5, 21, 12, 0), Date.UTC(2028, 0, 15, 3, 0)]) {
    for (const loc of [CUTTACK, { latitude: -33.87, longitude: 151.21, utcOffsetMinutes: 600, place: 'Sydney' }]) {
      const ra = 101.29, dec = -16.72;
      const h = MAP.toHorizontal(ra, dec, at, loc);
      // SKY.horizontal takes ecliptic-of-date coordinates; rotate our equatorial
      // test vector into the ecliptic frame so the two transformations can be
      // compared directly.
      const jd = E.julianDay(at), jdTT = E.precise.toTT(jd);
      const eps = E.precise.trueObliquity(jdTT) * MAP.DEG;
      const x = Math.cos(dec * MAP.DEG) * Math.cos(ra * MAP.DEG);
      const y = Math.cos(dec * MAP.DEG) * Math.sin(ra * MAP.DEG);
      const z = Math.sin(dec * MAP.DEG);
      const lon = ((Math.atan2(y * Math.cos(eps) + z * Math.sin(eps), x) * MAP.RAD) % 360 + 360) % 360;
      const lat = Math.asin(-y * Math.sin(eps) + z * Math.cos(eps)) * MAP.RAD;
      const ref = SKY.horizontal({ lon, lat, distKm: 1e9, at, jd, jdTT }, at, loc, false);
      assert.ok(Math.abs(h.altitude - ref.altitude) < 0.002, 'altitude matches: ' + h.altitude + ' vs ' + ref.altitude);
      assert.ok(Math.abs(SKY.angleDelta(h.azimuth, ref.azimuth)) < 0.002, 'azimuth matches');
    }
  }
});

test('skymap: the bright-star dataset is real, finite and complete for its figures', () => {
  assert.ok(STARS.STARS.length >= 300);
  assert.ok(STARS.FIGURES.length >= 15);
  for (const [ra, dec, mag] of STARS.STARS) {
    // Regression: 26 rows once shipped as [null, null, mag] because a few
    // Gaia-sourced stars carry NaN proper motion, and `null >= 0` is true, so
    // an earlier version of this assertion passed on garbage.
    assert.ok(Number.isFinite(ra) && ra >= 0 && ra < 360, 'RA is a real degree: ' + ra);
    assert.ok(Number.isFinite(dec) && dec >= -90 && dec <= 90, 'Dec is a real degree: ' + dec);
    assert.ok(Number.isFinite(mag) && mag > -2 && mag < 7, 'magnitude is real: ' + mag);
  }
  for (const f of STARS.FIGURES) {
    assert.ok(f.lines.length >= 3, f.name);
    for (const [a, b] of f.lines) {
      assert.ok(a >= 0 && a < STARS.STARS.length && b >= 0 && b < STARS.STARS.length, f.name);
      assert.notEqual(a, b);
    }
  }
  const sirius = STARS.STARS.find(s => s[3] === 'Sirius');
  assert.ok(sirius, 'Sirius is labelled');
  assert.ok(Math.abs(sirius[0] - 101.28) < 0.1, 'RA close to Hipparcos 101.29°');
  assert.ok(Math.abs(sirius[1] + 16.72) < 0.1, 'Dec close to Hipparcos -16.72°');
  assert.equal(sirius[2], -1.46);
});

test('skymap: every star transform matches the independent astronomy-engine reference', { skip: Astronomy ? false : 'astronomy-engine not installed — run npm install' }, () => {
  // astronomy-engine's Horizon() takes right ascension in sidereal HOURS and
  // applies precession/nutation/refraction internally, so agreeing with it on
  // all 332 stars at three latitudes is a real cross-check of our own
  // GAST + spherical trigonometry, not a re-run of the same formula.
  const cases = [
    [CUTTACK, Date.UTC(2027, 0, 2, 18, 30)],
    [{ latitude: 64.13, longitude: -21.9, utcOffsetMinutes: 0, place: 'Reykjavik' }, Date.UTC(2027, 0, 2, 18, 30)],
    [{ latitude: -33.87, longitude: 151.21, utcOffsetMinutes: 600, place: 'Sydney' }, Date.UTC(2027, 6, 11, 2, 15)]
  ];
  let worstAlt = 0, worstAz = 0;
  for (const [loc, at] of cases) {
    const observer = new Astronomy.Observer(loc.latitude, loc.longitude, 0);
    const date = new Date(at);
    for (const [ra, dec] of STARS.STARS) {
      const mine = MAP.toHorizontal(ra, dec, at, loc);
      const ref = Astronomy.Horizon(date, observer, ra / 15, dec, null);
      const dAlt = Math.abs(ref.altitude - mine.altitude);
      worstAlt = Math.max(worstAlt, dAlt);
      // Azimuth is degenerate within a degree of the zenith, where the same
      // point has every azimuth at once.
      if (Math.abs(ref.altitude) < 85) {
        const dAz = Math.abs(SKY.angleDelta(ref.azimuth, mine.azimuth));
        worstAz = Math.max(worstAz, dAz);
      }
      assert.ok(dAlt < 0.02, 'altitude for RA ' + ra.toFixed(2) + ': ' + dAlt);
    }
  }
  assert.ok(worstAlt < 0.02, 'worst altitude disagreement ' + worstAlt.toFixed(4) + '°');
  assert.ok(worstAz < 0.05, 'worst azimuth disagreement ' + worstAz.toFixed(4) + '°');
});

test('skymap: the vernal equinox sits due south at meridian transit from Cuttack', () => {
  // At Greenwich sidereal time 0h on the equinox, RA 0h is on the meridian;
  // at longitude 85.883° east the local sidereal time is 85.883°, so instead
  // solve the instant when GST + lon = 0.
  const jd0 = E.julianDay(AT);
  let at = AT;
  for (let i = 0; i < 6; i++) {
    const gst = E.precise.gast(E.julianDay(at));
    at += SKY.angleDelta(0, gst + CUTTACK.longitude) * 86164.0905 / 360 * 1000;
  }
  const h = MAP.toHorizontal(0, 0, at, CUTTACK);
  assert.ok(Math.abs(h.altitude - (90 - CUTTACK.latitude)) < 0.02, 'culminating at 90 - latitude');
  assert.ok(Math.abs(h.azimuth - 180) < 0.02, 'due south for a northern observer');
  assert.ok(Number.isFinite(jd0));
});

test('skymap: a sky model is deterministic, place-aware and hash-stamped', () => {
  const a = MAP.build(AT, CUTTACK), b = MAP.build(AT, CUTTACK);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
  assert.notEqual(a.determinismHash, MAP.build(AT + 3600000, CUTTACK).determinismHash);
  assert.notEqual(a.determinismHash, MAP.build(AT, { latitude: -33.87, longitude: 151.21, utcOffsetMinutes: 600, place: 'Sydney' }).determinismHash);
  assert.equal(a.bodies.length, 7);
  assert.equal(a.stars.length, STARS.STARS.length);
  assert.ok(a.stars.some(s => s.above) && a.stars.some(s => !s.above));
  assert.ok(a.ecliptic.length > 80 && a.equator.length > 40);
  assert.ok(a.figures.length >= 3, 'some constellations are above the horizon');
});

test('skymap: SVG output is accessible, finite and reflects daylight vs night', () => {
  const night = MAP.build(AT, CUTTACK);
  const svg = MAP.renderSvg(night);
  assert.match(svg, /<svg class="sky-atlas-svg"/);
  assert.match(svg, /role="img"/);
  assert.match(svg, /<title/);
  assert.match(svg, /<desc/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  assert.match(svg, /sky-stars/);
  assert.match(svg, /sky-ecliptic/);
  assert.match(svg, /sky-compass/);
  // Noon local time at Cuttack: sun well above the horizon -> daylight wash.
  const noon = MAP.build(Date.UTC(2027, 0, 2, 6, 30), CUTTACK);
  assert.equal(noon.skyCondition, 'daylight');
  assert.ok(noon.bodies.find(b => b.name === 'Sun').aboveHorizon);
  assert.match(MAP.renderSvg(noon), /url\(#sky-[0-9a-f]{8}-day\)/);
  // Changing display toggles is a rendering choice, not a change to the facts.
  const plain = MAP.renderSvg(night, { figures: false, grid: false, ecliptic: false, labels: false });
  assert.doesNotMatch(plain, /sky-figures|sky-ecliptic|sky-grid/);
  assert.match(plain, /<title id="sky-[0-9a-f]{8}-t">/, 'the accessible chart title remains');
});
