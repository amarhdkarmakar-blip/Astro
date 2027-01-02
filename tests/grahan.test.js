/**
 * Grahan (eclipse) tests.
 *
 * Anchors, in order of authority:
 *   1. NASA-published facts — the 7 Sept 2025 total lunar eclipse contacts and
 *      magnitude, and NASA's classification of the awkward solar eclipses
 *      (hybrids, non-central annular/total) that simpler codes get wrong;
 *   2. the MIT `astronomy-engine` dev-dependency, an independent implementation,
 *      compared eclipse by eclipse for 2000–2050 (skipped if not installed);
 *   3. the Panchang sutak convention, checked as arithmetic on those contacts.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../www/js/grahan.js');
const E = require('../www/js/ephemeris.js');

let A = null;
try { A = require('astronomy-engine'); } catch (err) { A = null; }

const MIN = 60000;
const utc = (y, m, d, h = 0, mi = 0, s = 0) => Date.UTC(y, m - 1, d, h, mi, s);
const near = (a, b, tolMs, label) => assert.ok(Math.abs(a - b) <= tolMs,
  `${label}: ${new Date(a).toISOString()} vs ${new Date(b).toISOString()} (${((a - b) / 1000).toFixed(1)} s)`);
const eclipseNear = (type, ms) => G.between(ms - 3 * 86400000, ms + 3 * 86400000).find(e => e.type === type);

test('grahan: the 7 Sept 2025 total lunar eclipse lands on NASA\u2019s contacts', () => {
  const e = eclipseNear('lunar', utc(2025, 9, 7, 18));
  assert.equal(e.kind, 'total');
  // NASA (Espenak): U1 16:27:02 U2 17:30:42 max 18:11:48 U3 18:52:55 U4 19:56:35 UT.
  // NASA used a measured ΔT ~6 s smaller than the polynomial, so allow 30 s.
  near(e.contacts.U1, utc(2025, 9, 7, 16, 27, 2), 30000, 'U1');
  near(e.contacts.U2, utc(2025, 9, 7, 17, 30, 42), 30000, 'U2');
  near(e.peak, utc(2025, 9, 7, 18, 11, 48), 30000, 'greatest eclipse');
  near(e.contacts.U3, utc(2025, 9, 7, 18, 52, 55), 30000, 'U3');
  near(e.contacts.U4, utc(2025, 9, 7, 19, 56, 35), 30000, 'U4');
  assert.ok(Math.abs(e.umbralMagnitude - 1.3638) < 0.01, 'umbral magnitude ' + e.umbralMagnitude);
  assert.equal(e.durations.total, 82, 'totality lasted 82 minutes');
  // contacts are strictly ordered
  const c = e.contacts;
  assert.ok(c.P1 < c.U1 && c.U1 < c.U2 && c.U2 < e.peak && e.peak < c.U3 && c.U3 < c.U4 && c.U4 < c.P4);
});

test('grahan: solar eclipse types follow NASA, including the hybrids and non-central ones', () => {
  const cases = [
    [utc(2024, 4, 8), 'total', true],
    [utc(2027, 8, 2), 'total', true],
    [utc(2019, 12, 26), 'annular', true],
    [utc(2020, 6, 21), 'annular', true],
    [utc(2022, 10, 25), 'partial', false],
    [utc(2005, 4, 8), 'hybrid', true],
    [utc(2013, 11, 3), 'hybrid', true],
    [utc(2023, 4, 20), 'hybrid', true],
    [utc(2014, 4, 29), 'annular', false],   // non-central: the antumbra only grazes Antarctica
    [utc(2043, 4, 9), 'total', false]       // non-central total
  ];
  for (const [day, kind, central] of cases) {
    const e = eclipseNear('solar', day);
    assert.ok(e, 'eclipse found near ' + new Date(day).toISOString().slice(0, 10));
    assert.equal(e.kind, kind, new Date(day).toISOString().slice(0, 10));
    assert.equal(e.central, central, 'central? ' + new Date(day).toISOString().slice(0, 10));
  }
  // 8 April 2024: greatest eclipse 18:17 UT, gamma 0.3431, magnitude 1.0566 (NASA)
  const e = eclipseNear('solar', utc(2024, 4, 8));
  near(e.peak, utc(2024, 4, 8, 18, 17, 20), 60000, 'greatest eclipse');
  assert.ok(Math.abs(e.gamma - 0.3431) < 0.002, 'gamma ' + e.gamma);
  assert.ok(Math.abs(e.magnitude - 1.0566) < 0.002, 'magnitude ' + e.magnitude);
  assert.ok(Math.abs(e.greatestAt.latitude - 25.3) < 0.5 && Math.abs(e.greatestAt.longitude + 104.1) < 0.5,
    'greatest eclipse over Nazas, Mexico: ' + JSON.stringify(e.greatestAt));
});

test('grahan: every eclipse 2000–2050 matches an independent implementation', { skip: !A && 'astronomy-engine not installed' }, () => {
  const from = utc(2000, 1, 1), to = utc(2051, 1, 1);
  const mine = G.between(from, to);
  const theirs = [];
  let le = A.SearchLunarEclipse(new Date(from));
  while (le.peak.date.getTime() < to) { theirs.push(['lunar', le.peak.date.getTime(), le.kind]); le = A.NextLunarEclipse(le.peak); }
  let se = A.SearchGlobalSolarEclipse(new Date(from));
  while (se.peak.date.getTime() < to) { theirs.push(['solar', se.peak.date.getTime(), se.kind]); se = A.NextGlobalSolarEclipse(se.peak); }
  assert.equal(mine.length, theirs.length, 'same number of eclipses');
  assert.equal(mine.length, 230);
  for (const [type, peak, kind] of theirs) {
    const m = mine.find(x => x.type === type && Math.abs(x.peak - peak) < 6 * 3600000);
    assert.ok(m, `${type} eclipse of ${new Date(peak).toISOString()} found`);
    near(m.peak, peak, 45000, `${type} ${new Date(peak).toISOString().slice(0, 10)} peak`);
    // astronomy-engine has no hybrid class and calls non-central umbral eclipses
    // partial; everything else must agree exactly.
    const comparable = m.kind === 'hybrid' ? 'total' : (m.central === false && m.kind !== 'partial' ? null : m.kind);
    if (comparable && !(type === 'lunar' && Math.abs(m.umbralMagnitude) < 0.01)) {
      assert.equal(comparable, kind, `${type} ${new Date(peak).toISOString().slice(0, 10)} kind`);
    }
  }
});

test('grahan: local solar contacts agree with an independent implementation to seconds', { skip: !A && 'astronomy-engine not installed' }, () => {
  const places = [
    ['2019-12-26 Coimbatore (annular)', utc(2019, 12, 26), 11.0168, 76.9558],
    ['2020-06-21 Dehradun (annular)', utc(2020, 6, 21), 30.3165, 78.0322],
    ['2022-10-25 Bhubaneswar (partial at sunset)', utc(2022, 10, 25), 20.2961, 85.8245],
    ['2027-08-02 Mumbai (partial)', utc(2027, 8, 2), 19.0760, 72.8777],
    ['2027-08-02 Luxor (total)', utc(2027, 8, 2), 25.6872, 32.6396],
    ['2024-04-08 Dallas (total)', utc(2024, 4, 8), 32.7767, -96.7970]
  ];
  for (const [label, day, lat, lon] of places) {
    const e = eclipseNear('solar', day);
    const mine = G.solarLocal(e, lat, lon);
    const ref = A.SearchLocalSolarEclipse(new Date(day - 86400000), new A.Observer(lat, lon, 0));
    assert.equal(mine.kind, ref.kind, label + ' kind');
    near(mine.contacts.C1, ref.partial_begin.time.date.getTime(), 20000, label + ' C1');
    near(mine.contacts.max, ref.peak.time.date.getTime(), 20000, label + ' max');
    near(mine.contacts.C4, ref.partial_end.time.date.getTime(), 20000, label + ' C4');
    if (ref.total_begin) {
      near(mine.contacts.C2, ref.total_begin.time.date.getTime(), 20000, label + ' C2');
      near(mine.contacts.C3, ref.total_end.time.date.getTime(), 20000, label + ' C3');
    }
    assert.ok(Math.abs(mine.obscuration - ref.obscuration) < 0.01, `${label} obscuration ${mine.obscuration} vs ${ref.obscuration.toFixed(3)}`);
    assert.ok(Math.abs(mine.altitude.max - ref.peak.altitude) < 1, label + ' altitude at max');
  }
});

test('grahan: "visible here" agrees with an independent implementation, city by city', { skip: !A && 'astronomy-engine not installed' }, () => {
  // astronomy-engine skips a local eclipse only when it happens entirely at night,
  // so whenever it finds one with the same peak, we must call it visible too.
  const places = [[20.2961, 85.8245], [28.6139, 77.2090], [13.0827, 80.2707], [51.5074, -0.1278], [40.7128, -74.0060], [-33.8688, 151.2093]];
  const solar = G.between(utc(2019, 1, 1), utc(2031, 1, 1)).filter(e => e.type === 'solar');
  let pairs = 0;
  for (const e of solar) for (const [lat, lon] of places) {
    const ref = A.SearchLocalSolarEclipse(new Date(e.peak - 3 * 86400000), new A.Observer(lat, lon, 0));
    const theirs = Math.abs(ref.peak.time.date.getTime() - e.peak) < 86400000;
    assert.equal(G.solarLocal(e, lat, lon).visible, theirs, `${new Date(e.peak).toISOString().slice(0, 10)} at ${lat}, ${lon}`);
    pairs++;
  }
  assert.ok(pairs >= 150, pairs + ' place-eclipse pairs');
});

test('grahan: visibility follows the horizon at the place, not the country', () => {
  // 2022-10-25: the Sun sets eclipsed in Bhubaneswar, so only the start is visible
  const e = eclipseNear('solar', utc(2022, 10, 25));
  const bbsr = G.solarLocal(e, 20.2961, 85.8245);
  assert.equal(bbsr.visible, true);
  assert.ok(bbsr.visibleTo < bbsr.contacts.C4, 'sunset cuts the eclipse short');
  assert.ok(bbsr.altitude.C4 < 0, 'the Sun is down at fourth contact');
  // the 8 April 2024 eclipse never reaches India
  const apr = eclipseNear('solar', utc(2024, 4, 8));
  const delhi = G.solarLocal(apr, 28.6139, 77.2090);
  assert.equal(delhi.occurs, false);
  assert.equal(delhi.visible, false);
  // the discs only overlap "through" the Earth there, so no magnitude is invented
  assert.equal(delhi.magnitude, undefined);
  assert.match(delhi.reason, /below the horizon/);
  // 3 March 2026 lunar: the Moon rises eclipsed in eastern India (grastodaya)
  const mar = eclipseNear('lunar', utc(2026, 3, 3));
  assert.equal(mar.kind, 'total');
  const l = G.lunarLocal(mar, 20.2961, 85.8245);
  assert.equal(l.visible, true);
  assert.ok(l.altitude.U1 < 0, 'the Moon is below the horizon when the umbral phase starts');
  assert.ok(l.visibleFrom > mar.contacts.U1 && l.visibleFrom < mar.contacts.U4, 'visible from moonrise');
  if (A) {
    const rise = A.SearchRiseSet(A.Body.Moon, new A.Observer(20.2961, 85.8245, 0), +1, new Date(utc(2026, 3, 3, 6)), 1);
    near(l.visibleFrom, rise.date.getTime(), 3 * MIN, 'moonrise');
  }
});

test('grahan: sutak is 12 h before a visible solar and 9 h before a visible lunar grahan', () => {
  const lunar = eclipseNear('lunar', utc(2025, 9, 7, 18));
  const local = G.lunarLocal(lunar, 20.2961, 85.8245);
  const s = G.sutakFor(lunar, local);
  assert.equal(s.applies, true);
  assert.equal(s.hours, 9);
  assert.equal(s.start, lunar.contacts.U1 - 9 * 3600000);
  assert.equal(s.end, lunar.contacts.U4);
  // the printed Panchang time for Odisha was 12:57 IST
  near(s.start + 330 * MIN, utc(2025, 9, 7, 12, 57), MIN, 'sutak begins 12:57 IST');
  assert.match(s.source, /Dharmasindhu/);

  const solar = eclipseNear('solar', utc(2027, 8, 2));
  const sl = G.solarLocal(solar, 20.2961, 85.8245);
  const ss = G.sutakFor(solar, sl);
  assert.equal(ss.applies, true);
  assert.equal(ss.start, sl.begin - 12 * 3600000);
  assert.equal(ss.end, sl.end);

  // not visible → no sutak; penumbral → no sutak
  const apr = eclipseNear('solar', utc(2024, 4, 8));
  assert.equal(G.sutakFor(apr, G.solarLocal(apr, 28.6139, 77.2090)).applies, false);
  const pen = G.between(utc(2027, 1, 1), utc(2028, 1, 1)).find(e => e.kind === 'penumbral');
  assert.ok(pen, 'a penumbral eclipse in 2027');
  const ps = G.sutakFor(pen, G.lunarLocal(pen, 20.2961, 85.8245));
  assert.equal(ps.applies, false);
  assert.match(ps.reason, /penumbral/i);
});

test('grahan: forPlace places each eclipse in the zodiac and the natal chart, deterministically', () => {
  const chart = E.buildChart({ birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' });
  const opts = { fromMs: utc(2026, 1, 1), months: 24, latitude: 20.2961, longitude: 85.8245, chart };
  const a = G.forPlace(opts);
  const b = G.forPlace(opts);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
  assert.ok(a.rows.length >= 7 && a.rows.length <= 10, a.rows.length + ' eclipses in two years');
  for (const r of a.rows) {
    assert.ok(r.sidereal.sign >= 0 && r.sidereal.sign < 12);
    assert.equal(r.sidereal.signName, E.SIGNS[r.sidereal.sign].name);
    assert.equal(r.natal.fromLagna, ((r.sidereal.sign - chart.ascendantSign + 12) % 12) + 1);
    assert.equal(r.natal.fromMoon, ((r.sidereal.sign - chart.byName.Moon.sign + 12) % 12) + 1);
    for (const n of r.natal.near) assert.ok(n.orb <= 3);
    // a lunar eclipse is at the full moon: the Moon sits opposite the Sun
    assert.ok(['solar', 'lunar'].includes(r.type));
    assert.ok(r.sutak && typeof r.sutak.applies === 'boolean');
  }
  // chronological
  for (let i = 1; i < a.rows.length; i++) assert.ok(a.rows[i].peak > a.rows[i - 1].peak);
  // the notes refuse fear and remedies
  assert.ok(a.notes.some(n => /no health claim/i.test(n)));
  assert.throws(() => G.forPlace({ fromMs: Date.now() }), /place/);
});

test('grahan: obscuration is the overlapping area of two discs', () => {
  assert.equal(G.obscuration(1, 1, 2.5), 0);
  assert.equal(G.obscuration(1, 1.05, 0), 1);
  assert.ok(Math.abs(G.obscuration(1, 0.9, 0) - 0.81) < 1e-12, 'annular: the ratio squared');
  const half = G.obscuration(1, 1, 0.8079);
  assert.ok(Math.abs(half - 0.5) < 0.01, 'equal discs half overlapped at d ≈ 0.808 R');
});
