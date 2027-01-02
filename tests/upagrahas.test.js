/**
 * Upagraha tests. The classical anchors are the arithmetic BPHS itself fixes:
 * the Sun-based chain is five printed steps whose self-check is Upaketu + 30°
 * returning to the Sun; the day-part tables are published in BPHS for all
 * seven weekdays, day and night, and are compared row by row; and every
 * kaala-vela point is the ascendant at a stated instant, recomputed here from
 * the raw ephemeris so the module cannot drift from its own working.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const U = require('../www/js/upagrahas.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
const mod = (x, m) => ((x % m) + m) % m;
const close = (a, b, eps, label) => assert.ok(Math.abs(a - b) <= eps, `${label}: got ${a}, want ${b}`);

const PUBLISHED_DAY = {
  0: ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', null],
  1: ['Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', null, 'Sun'],
  2: ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', null, 'Sun', 'Moon'],
  3: ['Mercury', 'Jupiter', 'Venus', 'Saturn', null, 'Sun', 'Moon', 'Mars'],
  4: ['Jupiter', 'Venus', 'Saturn', null, 'Sun', 'Moon', 'Mars', 'Mercury'],
  5: ['Venus', 'Saturn', null, 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter'],
  6: ['Saturn', null, 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus']
};
const PUBLISHED_NIGHT = {
  0: ['Jupiter', 'Venus', 'Saturn', null, 'Sun', 'Moon', 'Mars', 'Mercury'],
  1: ['Venus', 'Saturn', null, 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter'],
  2: ['Saturn', null, 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus'],
  3: ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', null],
  4: ['Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', null, 'Sun'],
  5: ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', null, 'Sun', 'Moon'],
  6: ['Mercury', 'Jupiter', 'Venus', 'Saturn', null, 'Sun', 'Moon', 'Mars']
};

test('upagraha: the Sun-based chain follows BPHS exactly', () => {
  const rows = U.sunBased(237.43);
  close(rows[0].longitude, mod(237.43 + U.SUN_OFFSET, 360), 1e-9, 'Dhuma = Sun + 133°20′');
  close(rows[0].longitude, 10.7633, 1e-4, 'worked example: Sun Scorpio 27.43° → Dhuma Aries 10.76°');
  close(rows[1].longitude, mod(360 - rows[0].longitude, 360), 1e-9, 'Vyatipata = 360° − Dhuma');
  close(rows[2].longitude, mod(rows[1].longitude + 180, 360), 1e-9, 'Parivesha = Vyatipata + 180°');
  close(rows[3].longitude, mod(360 - rows[2].longitude, 360), 1e-9, 'Indrachapa = 360° − Parivesha');
  close(rows[4].longitude, mod(rows[3].longitude + U.CHAPA_OFFSET, 360), 1e-9, 'Upaketu = Indrachapa + 16°40′');
  // BPHS's own self-check: add 30° to Upaketu and the count returns to the Sun.
  close(mod(rows[4].longitude + 30, 360), mod(237.43, 360), 1e-9, 'Upaketu + 30° = Sun');
  // The pairs are reflections about 0° Aries, i.e. opposite: Dhuma ↔ Indrachapa.
  close(mod(rows[0].longitude - rows[3].longitude, 360), 180, 1e-9, 'Dhuma opposite Indrachapa');
  close(mod(rows[1].longitude - rows[2].longitude, 360), 180, 1e-9, 'Vyatipata opposite Parivesha');
});

test('upagraha: the day and night part tables match BPHS for all seven weekdays', () => {
  for (const wd of [0, 1, 2, 3, 4, 5, 6]) {
    assert.deepEqual(U.partRulers(wd, 'day'), PUBLISHED_DAY[wd], 'day table weekday ' + wd);
    assert.deepEqual(U.partRulers(wd, 'night'), PUBLISHED_NIGHT[wd], 'night table weekday ' + wd);
  }
});

test('upagraha: a day birth cuts the daylight into Saturn-led parts', () => {
  const u = U.compute(SAMPLE);
  assert.equal(u.birthKind, 'day');
  assert.equal(u.vedicDate, '1996-05-14');
  assert.equal(u.weekday, 'Tuesday');
  assert.equal(u.parts.length, 8);
  // Parts tile the daylight exactly, in order, all equal.
  for (let i = 0; i < 8; i++) {
    assert.ok(u.parts[i].end > u.parts[i].start, 'part ' + (i + 1) + ' runs forward');
    if (i) close(u.parts[i].start, u.parts[i - 1].end, 1e-3, 'parts share boundaries');
  }
  const len = u.parts[0].end - u.parts[0].start;
  for (const p of u.parts) close(p.end - p.start, len, 1e-3, 'part length equal');
  assert.deepEqual(u.parts.map(p => p.lord), PUBLISHED_DAY[2], 'Tuesday day rulers');
  // The printed clocks agree with the instants they label (local clock time).
  const day0 = E.toUtcMs('1996-05-14T00:00', 0);
  for (const p of u.parts) {
    const label = m => { const t = Math.round(m / 60000 + 330); return `${String(Math.floor(((t % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((t % 1440) + 1440) % 1440 % 60).padStart(2, '0')}`; };
    assert.equal(p.startClock, label(p.start - day0), 'start clock of part ' + p.index);
    assert.equal(p.endClock, label(p.end - day0), 'end clock of part ' + p.index);
  }
});

test('upagraha: every kaala-vela point is the ascendant at its stated instant', () => {
  const u = U.compute(SAMPLE);
  const recompute = (utcMs) => E.ascendantLongitude(E.julianDay(utcMs), SAMPLE.latitude, SAMPLE.longitude, SAMPLE.ayanamsa);
  for (const r of u.timeBased) {
    const part = u.parts[r.part - 1];
    assert.equal(part.lord, r.ruler, r.name + ' uses ' + r.ruler + "'s part");
    const instant = r.mode === 'start' ? part.start : part.start + (part.end - part.start) / 2;
    close(r.longitude, recompute(instant), 1e-9, r.name + ' longitude');
    // Gulika at the middle, Mandi at the beginning of the SAME Saturn part.
    if (r.name === 'Gulika') assert.equal(r.mode, 'middle');
    if (r.name === 'Mandi') assert.equal(r.mode, 'start');
  }
  const gulika = u.timeBased.find(r => r.name === 'Gulika');
  const mandi = u.timeBased.find(r => r.name === 'Mandi');
  assert.equal(gulika.part, mandi.part, 'Gulika and Mandi share Saturn\'s part');
});

test('upagraha: houses are whole-sign from the natal lagna, conjunct lists are real', () => {
  const u = U.compute(SAMPLE);
  const chart = E.buildChart(SAMPLE);
  const all = [...u.sunBased, ...u.timeBased];
  assert.equal(all.length, 11, 'eleven points');
  for (const r of all) {
    const sign = Math.floor(mod(r.longitude ?? 0, 360) / 30);
    const house = mod(sign - chart.ascendantSign, 12) + 1;
    assert.equal(r.house, house, r.name + ' house');
    const inSign = chart.planets.filter(p => p.sign === sign).map(p => p.name);
    assert.deepEqual([...r.conjunct].sort(), [...inSign].sort(), r.name + ' conjunct grahas are the ones actually in its sign');
  }
});

test('upagraha: a night birth uses the night tables of the vedic day', () => {
  const u = U.compute({ ...SAMPLE, birthDateTime: '1996-05-14T22:00' });
  assert.equal(u.birthKind, 'night');
  assert.equal(u.vedicDate, '1996-05-14', 'a birth after sunset is still Tuesday\'s vedic day');
  assert.deepEqual(u.parts.map(p => p.lord), PUBLISHED_NIGHT[2], 'Tuesday NIGHT rulers');
  assert.equal(u.timeBased.find(r => r.name === 'Gulika').part, 1, 'Saturn rules the first night part on Tuesday');
  // The night runs from this sunset to the next sunrise (05:10 on the 15th).
  assert.equal(u.parts[0].startClock, '18:16');
  assert.equal(u.parts[7].endClock, '05:10');
});

test('upagraha: a birth after midnight belongs to the previous sunrise', () => {
  const u = U.compute({ ...SAMPLE, birthDateTime: '1996-05-15T02:00' });
  assert.equal(u.birthKind, 'night');
  assert.equal(u.vedicDate, '1996-05-14', 'the vedic day runs sunrise to sunrise');
  assert.equal(u.weekday, 'Tuesday', 'not Wednesday — the calendar date is not the vedic day');
  assert.deepEqual(u.parts.map(p => p.lord), PUBLISHED_NIGHT[2], 'Tuesday night rulers, not Wednesday\'s');
});

test('upagraha: polar latitudes decline the day-points honestly, keep the Sun-fixed five', () => {
  const u = U.compute({ ...SAMPLE, birthDateTime: '1996-06-21T12:00', latitude: 78.22, longitude: 15.65 });
  assert.ok(u.unavailable, 'midnight-sun latitude declines the day-portion points');
  assert.ok(u.sunBased && u.sunBased.length === 5, 'the Sun-fixed five still exist');
  assert.equal(u.timeBased, null);
});

test('upagraha: deterministic, and the hash moves when the birth moves', () => {
  const a = U.compute(SAMPLE);
  const b = U.compute(SAMPLE);
  assert.equal(a.determinismHash, b.determinismHash);
  const c = U.compute({ ...SAMPLE, birthDateTime: '1996-05-14T07:35' });
  assert.notEqual(a.determinismHash, c.determinismHash);
});

test('upagraha: bad profiles are rejected, not silently computed', () => {
  assert.throws(() => U.compute({ ...SAMPLE, latitude: 95 }), /Latitude/);
  assert.throws(() => U.compute(null), /required/);
});
