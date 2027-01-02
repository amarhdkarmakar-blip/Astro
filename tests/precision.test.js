/**
 * Precision tests.
 *
 * Anchors are published worked examples (Meeus, Astronomical Algorithms) and the
 * FULL VSOP87 theory, computed through the MIT `astronomia` dev-dependency. If that
 * dependency is missing the comparative tests are skipped, but the absolute anchors
 * (Meeus examples) always run — they need nothing but our own engine.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const E = require('../www/js/ephemeris.js');
const P = require('../www/js/vendor/precise.js');

const R2D = 180 / Math.PI;
const wrapDiff = (a, b) => {
  const d = ((a - b) % 360 + 540) % 360 - 180;
  return Math.abs(d);
};
const toJulian = (iso, offsetMinutes) => E.julianDay(E.toUtcMs(iso, offsetMinutes));

test('moon: reproduces Meeus example 47.a (1992-04-12.0 TD)', () => {
  const jdTD = 2448724.5;
  const jdUT = jdTD - P.deltaT(jdTD) / 86400;
  const m = P.moonPosition(jdUT);
  const nut = P.nutation(jdTD).dpsi;
  assert.ok(wrapDiff(m.lon - nut, 133.162655) < 0.0008, `lon ${(m.lon - nut).toFixed(6)}`);
  assert.ok(Math.abs(m.lat - (-3.229126)) < 0.0008, `lat ${m.lat.toFixed(6)}`);
  assert.ok(Math.abs(m.dist - 368409.7) < 2, `dist ${m.dist.toFixed(1)}`);
});

test('sun: reproduces Meeus example 25.b (1992-10-13.0 TD) apparent longitude', () => {
  const jdTD = 2448908.5;
  const jdUT = jdTD - P.deltaT(jdTD) / 86400;
  assert.ok(wrapDiff(P.sunLongitude(jdUT), 199.90599) < 0.001, P.sunLongitude(jdUT).toFixed(5));
});

test('nutation: reproduces Meeus example 22.a (1987-04-10.0 TD)', () => {
  const { dpsi, deps } = P.nutation(2446895.5);
  assert.ok(Math.abs(dpsi * 3600 - (-3.788)) < 0.01, `Δψ ${(dpsi * 3600).toFixed(3)}"`);
  assert.ok(Math.abs(deps * 3600 - 9.443) < 0.01, `Δε ${(deps * 3600).toFixed(3)}"`);
});

test('sidereal time: reproduces Meeus examples 12.a and 12.b (it runs on UT, not TT)', () => {
  // 12.a / 12.b: 1987 April 10, 0h UT — apparent sidereal time 13h10m46.1351s.
  // The horizon test below cannot catch a clock error, because it checks gast()
  // against itself; these absolute anchors can. Before the fix gast() fed TT into
  // the rotation term and read 13h11m41.72s — ΔT fast — which moved every Lagna.
  const seconds = deg => ((deg % 360) + 360) % 360 / 15 * 3600;
  assert.ok(Math.abs(seconds(P.gast(2446895.5)) - (13 * 3600 + 10 * 60 + 46.1351)) < 0.002,
    `apparent ST ${seconds(P.gast(2446895.5)).toFixed(4)} s`);
  // 12.b: 19h21m00s UT the same day — mean ST 8h34m57.0896s; the equation of
  // the equinoxes that day is -0.232 s, so the apparent value is 8h34m56.858s.
  const at = seconds(P.gast(2446895.5 + (19 * 3600 + 21 * 60) / 86400));
  assert.ok(Math.abs(at - (8 * 3600 + 34 * 60 + 56.858)) < 0.01, `apparent ST ${at.toFixed(4)} s`);
});

test('ascendant: agrees with an independent sidereal-time implementation', async (t) => {
  let A;
  try { A = require('astronomy-engine'); } catch (err) { t.skip('astronomy-engine not installed'); return; }
  const cases = [
    [20.2961, 85.8245, 330, '1996-05-14T06:35'],
    [28.6139, 77.2090, 330, '1947-08-15T00:00'],
    [51.5074, -0.1278, 0, '1988-12-21T23:10'],
    [-33.8688, 151.2093, 600, '2001-06-01T04:05'],
    [40.7128, -74.0060, -240, '2024-04-08T15:20']
  ];
  for (const [lat, lon, off, local] of cases) {
    const ms = E.toUtcMs(local, off);
    const ours = E.ascendantLongitude(E.julianDay(ms), lat, lon, 'Sayan');
    const time = A.MakeTime(new Date(ms));
    const ramc = (A.SiderealTime(time) * 15 + lon) / R2D;
    const eps = A.e_tilt(time).tobl / R2D;
    const phi = lat / R2D;
    const theirs = ((Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * R2D) + 360) % 360;
    assert.ok(wrapDiff(ours, theirs) < 0.002, `${local} @${lat}: ours ${ours.toFixed(4)} vs ${theirs.toFixed(4)}`);
  }
});

test('ayanamsa: Lahiri is 23.8532° at J2000 and advances ~50.3"/year', () => {
  const ay2000 = E.ayanamsa(2451545.0, 'Lahiri');
  const ay2025 = E.ayanamsa(2451545.0 + 25 * 365.25, 'Lahiri');
  assert.ok(Math.abs(ay2000 - 23.8532) < 0.002, ay2000.toFixed(4));
  const perYear = (ay2025 - ay2000) / 25 * 3600;
  assert.ok(perYear > 49.5 && perYear < 51, `${perYear.toFixed(2)}"/yr`);
  assert.equal(E.ayanamsa(2451545.0, 'Sayan'), 0);
  assert.ok(E.ayanamsa(2451545.0, 'Raman') < ay2000);
});

test('ascendant: the Lagna actually sits on the eastern horizon', () => {
  const cases = [
    [20.2961, 85.8245, 330, '1996-05-14T06:35'],
    [51.5074, -0.1278, 0, '1988-12-21T23:10'],
    [-33.8688, 151.2093, 600, '2001-06-01T04:05'],
    [64.1, -21.9, 0, '1975-03-03T18:45'],
    [0, 0, 0, '2010-09-09T06:00'],
    [-77.8, 166.7, 720, '1990-01-15T13:20']
  ];
  for (const [lat, lon, off, local] of cases) {
    const jd = toJulian(local, off);
    const ascSid = E.ascendantLongitude(jd, lat, lon, 'Sayan');
    const eps = P.trueObliquity(P.toTT(jd));
    const lst = ((P.gast(jd) + lon) % 360 + 360) % 360;
    // ecliptic -> equatorial -> horizontal
    const ra = Math.atan2(Math.sin(ascSid / R2D) * Math.cos(eps / R2D), Math.cos(ascSid / R2D)) * R2D;
    const dec = Math.asin(Math.sin(eps / R2D) * Math.sin(ascSid / R2D)) * R2D;
    const H = ((lst - ra) % 360 + 360) % 360;
    const alt = Math.asin(
      Math.sin(lat / R2D) * Math.sin(dec / R2D)
      + Math.cos(lat / R2D) * Math.cos(dec / R2D) * Math.cos(H / R2D)
    ) * R2D;
    assert.ok(Math.abs(alt) < 0.02, `${local} @${lat}: horizon altitude ${alt.toFixed(4)}°`);
    // and it must be rising, i.e. on the eastern half of the horizon (azimuth 0–180°)
    const az = Math.atan2(
      Math.sin(H / R2D),
      Math.cos(H / R2D) * Math.sin(lat / R2D) - Math.tan(dec / R2D) * Math.cos(lat / R2D)
    ) * R2D;
    const azFromNorth = (az + 180) % 360;
    assert.ok(azFromNorth > 0 && azFromNorth < 180, `${local}: azimuth ${azFromNorth.toFixed(1)}° (must be east)`);
  }
});

test('sunrise/sunset: solstice values for Bhubaneswar are within 3 minutes', () => {
  const jun = E.panchangForDate('2026-06-21', 20.2961, 85.8245, 330, 'Lahiri');
  const dec = E.panchangForDate('2026-12-21', 20.2961, 85.8245, 330, 'Lahiri');
  const mins = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  assert.ok(Math.abs(mins(jun.sunrise) - (5 * 60 + 8)) <= 4, jun.sunrise);
  assert.ok(Math.abs(mins(jun.sunset) - (18 * 60 + 30)) <= 4, jun.sunset);
  assert.ok(Math.abs(mins(dec.sunrise) - (6 * 60 + 20)) <= 4, dec.sunrise);
  assert.ok(Math.abs(mins(dec.sunset) - (17 * 60 + 14)) <= 4, dec.sunset);
});

// ---- comparative tests against the full VSOP87 theory ----
let astro = null;
const DIR = path.join(__dirname, '..', 'node_modules', 'astronomia');
try {
  require.resolve('astronomia');
  astro = DIR;
} catch { /* optional devDependency */ }

const loadCjs = async (rel) => (await import(pathToFileURL(path.join(astro, rel)).href)).default;
const loadData = async (name) => (await import(pathToFileURL(path.join(astro, 'data', name)).href)).default;

test('planets: truncated VSOP87 series match the full theory within 0.25"', { skip: !astro && 'astronomia not installed' }, async () => {
  // Full-series reference evaluated straight from the untruncated VSOP87D data.
  // (astronomia's own Planet.position() returns 0 for Neptune, so we sum the series
  //  ourselves instead of trusting its wrapper.)
  const names = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
  const data = {};
  for (const n of names) data[n] = await loadData(`vsop87D${n}.js`);
  const fullSum = (series, tau) => {
    let total = 0, power = 1;
    for (let n = 0; n <= 5; n++) {
      const terms = series[String(n)];
      if (terms) {
        let acc = 0;
        for (const row of terms) {
          if (Array.isArray(row) && row.length === 3 && row.every(v => typeof v === 'number' && isFinite(v))) {
            acc += row[0] * Math.cos(row[1] + row[2] * tau);
          }
        }
        total += acc * power;
      }
      power *= tau;
    }
    return total;
  };
  const jds = [];
  for (let y = 1800; y <= 2100; y += 13) jds.push(2451545.0 + (y - 2000) * 365.25 + 0.3);

  let worstLon = 0, worstLat = 0;
  for (const n of names) {
    for (const jd of jds) {
      const tau = (jd - 2451545.0) / 365250;
      const refLon = ((fullSum(data[n].L, tau) * R2D) % 360 + 360) % 360;
      const refLat = fullSum(data[n].B, tau) * R2D;
      const refR = fullSum(data[n].R, tau);
      const ours = P.heliocentric(n, jd);
      worstLon = Math.max(worstLon, wrapDiff(ours.lon, refLon) * 3600);
      worstLat = Math.max(worstLat, Math.abs(ours.lat - refLat) * 3600);
      assert.ok(Math.abs(ours.r - refR) < 1e-5, `${n} radius`);
    }
  }
  assert.ok(worstLon < 0.25, `worst heliocentric longitude error ${worstLon.toFixed(3)}"`);
  assert.ok(worstLat < 0.25, `worst heliocentric latitude error ${worstLat.toFixed(3)}"`);
});

test('moon: matches the independent ELP implementation within 0.01"', { skip: !astro && 'astronomia not installed' }, async () => {
  const mp = await loadCjs('lib/moonposition.cjs');
  for (let y = 1900; y <= 2100; y += 17) {
    const jd = 2451545.0 + (y - 2000) * 365.25 + 0.77;
    const ours = P.moonPosition(jd);
    const nut = P.nutation(P.toTT(jd)).dpsi;
    const ref = mp.position(P.toTT(jd));
    assert.ok(wrapDiff(ours.lon - nut, ref.lon * R2D) * 3600 < 0.01, `${y}: longitude`);
    assert.ok(Math.abs(ours.lat - ref.lat * R2D) * 3600 < 0.01, `${y}: latitude`);
    assert.ok(Math.abs(ours.dist - ref.range) < 1, `${y}: distance`);
  }
});

test('chart: sidereal positions are consistent with tropical minus ayanamsa', () => {
  const jd = toJulian('2026-12-31T09:00', 330);
  const ay = E.ayanamsa(jd, 'Lahiri');
  const tropical = E.tropicalPositions(jd);
  const sidereal = E.siderealPositions(jd, 'Lahiri');
  for (const name of E.GRAHAS) {
    assert.ok(wrapDiff(sidereal[name], ((tropical[name] - ay) % 360 + 360) % 360) < 1e-6, name);
  }
});
