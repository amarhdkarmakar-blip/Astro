/**
 * Special-lagna tests. BPHS ch. 5 fixes the anchors: Bhava Lagna advances one
 * sign per 5 ghatis from the Sun at sunrise, Hora Lagna per 2½ ghatis, Ghati
 * Lagna per ghati — all added to the Sun's longitude AT SUNRISE, not to the
 * natal Lagna. The Indu Lagna kalas are the classical table (Sun 30 … Saturn 1),
 * and the vedic day runs sunrise to sunrise, so a birth after midnight measures
 * from the previous morning's sunrise. Each rule is re-derived here from the
 * raw ephemeris, and the Indu Lagna is checked against worked examples from
 * the classical sources.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const S = require('../www/js/speciallagna.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
const mod = (x, m) => ((x % m) + m) % m;
const close = (a, b, eps, label) => assert.ok(Math.abs(a - b) <= eps, `${label}: got ${a}, want ${b}`);

test('indu lagna: the kala table and the count-from-Moon rule match worked examples', () => {
  // Worked example: Lagna Virgo, Moon Scorpio → 9th lords Venus (12) + Moon (16)
  // = 28, remainder 4 → Aquarius.
  const a = S.induLagnaSign(5, 7);
  assert.equal(a.lagnaNinthLord, 'Venus');
  assert.equal(a.moonNinthLord, 'Moon');
  assert.equal(a.total, 28);
  assert.equal(a.remainder, 4);
  assert.equal(a.sign, 10, 'Aquarius');
  // Aquarius Lagna, Libra Moon → Venus (12) + Mercury (8) = 20, remainder 8 → Taurus.
  const b = S.induLagnaSign(10, 6);
  assert.equal(b.lagnaNinthLord, 'Venus');
  assert.equal(b.moonNinthLord, 'Mercury');
  assert.equal(b.remainder, 8);
  assert.equal(b.sign, 1, 'Taurus');
  // A total divisible by 12 counts as 12 (not 0): Leo Lagna, Leo Moon →
  // Mars (6) + Mars (6) = 12 → twelve signs from Leo lands on Cancer.
  const c = S.induLagnaSign(4, 4);
  assert.equal(c.remainder, 12);
  assert.equal(c.sign, 3, 'Cancer');
  // Full sweep: every result is a valid sign, and the Moon's sign counts as 1
  // (remainder 1 → the Moon's own sign).
  for (let l = 0; l < 12; l++) {
    for (let m = 0; m < 12; m++) {
      const r = S.induLagnaSign(l, m);
      assert.ok(r.sign >= 0 && r.sign <= 11, 'sign in range');
      const expected = mod(m + (r.remainder - 1), 12);
      assert.equal(r.sign, expected, `count-from-Moon for lagna ${l}, moon ${m}`);
      assert.equal(r.total, r.lagnaKala + r.moonKala, 'kalas sum');
    }
  }
});

test('special lagnas: the sunrise anchor and elapsed ghatis are re-derivable', () => {
  const s = S.compute(SAMPLE);
  // Re-derive the sunrise instant from the raw ephemeris.
  const jd = E.julianDay(E.toUtcMs('1996-05-14T12:00', 330));
  const times = E.sunTimes(jd, SAMPLE.latitude, SAMPLE.longitude, 330);
  const sunriseUtc = E.toUtcMs('1996-05-14T00:00', 0) + (times.sunrise - 330) * 60000;
  const birthUtc = E.toUtcMs(SAMPLE.birthDateTime, 330);
  const elapsedMin = (birthUtc - sunriseUtc) / 60000;
  assert.equal(s.sunrise.vedicDate, '1996-05-14');
  assert.equal(s.sunrise.instantClock, `${String(Math.floor(times.sunrise / 60)).padStart(2, '0')}:${String(Math.round(times.sunrise) % 60).padStart(2, '0')}`);
  close(s.elapsed.minutes, elapsedMin, 1e-6, 'elapsed minutes');
  close(s.elapsed.ghatis, elapsedMin / 24, 0.005, 'elapsed ghatis (1 ghati = 24 min, shown to 2 dp)');
});

test('special lagnas: Bhava, Hora and Ghati advance from the Sun at sunrise', () => {
  const s = S.compute(SAMPLE);
  const jd = E.julianDay(E.toUtcMs('1996-05-14T12:00', 330));
  const times = E.sunTimes(jd, SAMPLE.latitude, SAMPLE.longitude, 330);
  const sunriseJd = E.julianDay(E.toUtcMs('1996-05-14T00:00', 0) + (times.sunrise - 330) * 60000);
  const sunAtSunrise = mod(E.sunLongitude(sunriseJd) - E.ayanamsa(sunriseJd, 'Lahiri'), 360);
  const elapsedMin = s.elapsed.minutes;
  close(s.bhava.longitude, mod(sunAtSunrise + 30 * elapsedMin / 120, 360), 1e-6, 'Bhava Lagna: 5 ghatis per sign');
  close(s.hora.longitude, mod(sunAtSunrise + 30 * elapsedMin / 60, 360), 1e-6, 'Hora Lagna: 2½ ghatis per sign');
  close(s.ghati.longitude, mod(sunAtSunrise + 30 * elapsedMin / 24, 360), 1e-6, 'Ghati Lagna: 1 ghati per sign');
  // The rates stand in an exact ratio, independent of the anchor.
  close(mod(s.hora.longitude - s.bhava.longitude, 360), mod(30 * elapsedMin / 120, 360), 1e-6, 'Hora runs twice as fast as Bhava');
  close(mod(s.ghati.longitude - s.hora.longitude, 360), mod(30 * elapsedMin * (1 / 24 - 1 / 60), 360), 1e-6, 'Ghati runs 2.4× Hora');
  // Not anchored to the natal Lagna: a different birth time in the same sign
  // must still move the Ghati Lagna 30° per 24 minutes — one hour = 2.5 signs = 75°.
  const s2 = S.compute({ ...SAMPLE, birthDateTime: '1996-05-14T07:35' });
  const dh = mod(s2.ghati.longitude - s.ghati.longitude, 360);
  close(dh, 75, 0.5, 'one hour later = 2.5 signs (75°) on the Ghati Lagna');
});

test('special lagnas: Chandra Lagna is a whole-sign house table from the Moon', () => {
  const s = S.compute(SAMPLE);
  const chart = E.buildChart(SAMPLE);
  const moonSign = chart.byName.Moon.sign;
  assert.equal(s.chandra.sign, moonSign);
  assert.equal(s.chandra.houses[0].sign, moonSign);
  for (const h of s.chandra.houses) {
    const expected = chart.planets.filter(p => p.sign === h.sign).map(p => p.name);
    assert.deepEqual([...h.planets].sort(), [...expected].sort(), 'H' + h.house + ' ' + h.signName);
    assert.equal(h.house, mod(h.sign - moonSign, 12) + 1);
  }
});

test('special lagnas: Indu Lagna lands per the chart\'s own ninth lords', () => {
  const s = S.compute(SAMPLE);
  const chart = E.buildChart(SAMPLE);
  const ninthFrom = sign => mod(sign + 8, 12);
  const lordOf = sign => E.SIGNS[sign].lord;
  const kala = lord => S.KALAS[lord];
  const total = kala(lordOf(ninthFrom(chart.ascendantSign))) + kala(lordOf(ninthFrom(chart.byName.Moon.sign)));
  const remainder = total % 12 || 12;
  assert.equal(s.indu.sign, mod(chart.byName.Moon.sign + remainder - 1, 12), 'counted from the Moon sign');
  assert.equal(s.indu.total, total);
  assert.equal(s.indu.houseFromLagna, mod(s.indu.sign - chart.ascendantSign, 12) + 1, 'its house from the Lagna');
  // The method signs are the 2nd, 10th and 11th from the Indu Lagna.
  assert.deepEqual(s.indu.methodSigns, [mod(s.indu.sign + 1, 12), mod(s.indu.sign + 9, 12), mod(s.indu.sign + 10, 12)]);
});

test('special lagnas: a birth after midnight measures from the previous sunrise', () => {
  const s = S.compute({ ...SAMPLE, birthDateTime: '1996-05-15T02:00' });
  assert.equal(s.sunrise.vedicDate, '1996-05-14', 'the vedic day of a 02:00 birth starts the previous morning');
  assert.ok(s.elapsed.minutes > 0 && s.elapsed.minutes < 1440, 'elapsed stays under one day');
  assert.match(s.elapsed.birthKind, /night/);
});

test('special lagnas: polar latitudes decline only the sunrise-anchored trio', () => {
  const s = S.compute({ ...SAMPLE, birthDateTime: '1996-06-21T12:00', latitude: 78.22, longitude: 15.65 });
  assert.ok(s.unavailable, 'sunrise-anchored lagnas decline honestly');
  assert.equal(s.bhava, undefined);
  assert.ok(s.indu && s.chandra, 'Indu and Chandra do not depend on sunrise');
});

test('special lagnas: deterministic, cited, and the omissions are stated', () => {
  const a = S.compute(SAMPLE);
  const b = S.compute(SAMPLE);
  assert.equal(a.determinismHash, b.determinismHash);
  const c = S.compute({ ...SAMPLE, birthDateTime: '1996-05-14T07:35' });
  assert.notEqual(a.determinismHash, c.determinismHash);
  assert.match(a.omission, /Pranapada/);
  assert.match(a.citation, /BPHS ch\. 5/);
});

test('special lagnas: bad profiles are rejected', () => {
  assert.throws(() => S.compute({ ...SAMPLE, longitude: 300 }), /Longitude/);
  assert.throws(() => S.compute(null), /required/);
});
