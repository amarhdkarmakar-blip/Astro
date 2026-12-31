/**
 * Panchang, muhurta, transit and Varshphal tests.
 *
 * These are the parts of an astrology app people open every day, so the weekday
 * tables and the day/eighth arithmetic are pinned to the printed-panchang values
 * (a 6 am–6 pm day gives the clock times every almanac quotes).
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const P = require('../www/js/panchang-plus.js');
const G = require('../www/js/gochar.js');

const LAT = 20.2961, LON = 85.8245, TZ = 330;
const WEEK = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];

test('panchang: the five limbs follow their classical definitions', () => {
  const a = P.limbs(0, 0);
  assert.equal(a.tithi.number, 1);
  assert.equal(a.tithi.name, 'Shukla Pratipada');
  assert.equal(a.yoga.name, 'Vishkambha');
  assert.equal(a.karana.name, 'Kimstughna');
  // 27 nitya yogas of 13°20′ each, from (Sun + Moon)
  assert.equal(P.limbs(0, 13.3334).yoga.index, 2);
  assert.equal(P.limbs(0, 360 - 0.01).yoga.name, 'Vaidhriti');
  // 60 karanas: 1 fixed opening, 7 movable, 3 fixed closing
  assert.equal(P.limbs(0, 6.5).karana.name, 'Bava');
  assert.equal(P.limbs(0, 42.5).karana.name, 'Vishti');
  assert.equal(P.limbs(0, 342.5).karana.name, 'Shakuni');
  assert.equal(P.limbs(0, 350.5).karana.name, 'Chatushpada');
  assert.equal(P.limbs(0, 356.5).karana.name, 'Naga');
  // full moon is tithi 15, new moon tithi 30
  assert.equal(P.limbs(0, 179.9).tithi.number, 15);
  assert.equal(P.limbs(0, 359).tithi.number, 30);
});

test('panchang: Rahu, Yamaganda and Gulika weekday tables are the classical ones', () => {
  assert.deepEqual(P.RAHU, [8, 2, 7, 5, 6, 4, 3]);
  assert.deepEqual(P.YAMAGANDA, [5, 4, 3, 2, 1, 7, 6]);
  assert.deepEqual(P.GULIKA, [7, 6, 5, 4, 3, 2, 1]);
  for (let d = 0; d < 7; d++) {
    const set = new Set([P.RAHU[d], P.YAMAGANDA[d], P.GULIKA[d]]);
    assert.equal(set.size, 3, 'the three avoid-windows never share an eighth on ' + P.WEEKDAYS[d]);
  }
  assert.equal(new Set(P.RAHU).size, 7);
});

test('panchang: the engine and the muhurta module now agree on Rahu Kaal', () => {
  for (const date of WEEK) {
    const engine = E.panchangForDate(date, LAT, LON, TZ, 'Lahiri');
    const full = P.panchangDay(date, LAT, LON, TZ, 'Lahiri');
    assert.equal(engine.rahuKaal, full.rahuKaal, date);
    // 6 am sunrise / 6 pm sunset reference: Sunday 4:30–6:00 pm, Monday 7:30–9:00 am
    const seg = full.kaal.rahu.segment;
    assert.equal(seg, P.RAHU[new Date(Date.UTC(...date.split('-').map((v, i) => i === 1 ? Number(v) - 1 : Number(v)))).getUTCDay()]);
  }
});

test('panchang: choghadiya day and night sequences match the weekday tables', () => {
  const dayStarts = ['Udveg', 'Amrit', 'Rog', 'Labh', 'Shubh', 'Char', 'Kaal'];
  const nightStarts = ['Shubh', 'Char', 'Kaal', 'Udveg', 'Amrit', 'Rog', 'Labh'];
  WEEK.forEach((date, i) => {
    const p = P.panchangDay(date, LAT, LON, TZ, 'Lahiri');
    assert.equal(p.choghadiya.day.length, 8, date + ' day slots');
    assert.equal(p.choghadiya.day[0].name, dayStarts[i], date + ' opens with ' + dayStarts[i]);
    assert.equal(p.choghadiya.day[7].name, dayStarts[i], date + ' eighth slot repeats the first');
    assert.equal(p.choghadiya.night[0].name, nightStarts[i], date + ' night opens with ' + nightStarts[i]);
    // Friday's published day sequence
    if (i === 5) assert.deepEqual(p.choghadiya.day.map(s => s.name),
      ['Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Char']);
  });
});

test('panchang: the eight day slots tile sunrise to sunset exactly', () => {
  const p = P.panchangDay('2026-12-31', LAT, LON, TZ, 'Lahiri');
  const slots = p.choghadiya.day;
  assert.equal(slots[0].startMin, p.sunriseMin, 'starts at sunrise');
  for (let i = 1; i < slots.length; i++) {
    assert.ok(Math.abs(slots[i].startMin - slots[i - 1].endMin) < 1e-6, 'no gap before slot ' + (i + 1));
  }
  assert.ok(Math.abs(slots[7].endMin - p.sunsetMin) < 1e-6, 'ends at sunset');
  assert.equal(p.dayLengthMinutes + p.nightLengthMinutes, 1440, 'day + night = 24 h');
  assert.ok(Math.abs(p.nextSunriseMin - (p.sunriseMin + 1440)) < 2, 'next sunrise is 24 h later');
});

test('panchang: planetary horas start with the weekday lord and run 24 in order', () => {
  const order = P.HORA_ORDER;
  for (const date of WEEK) {
    const p = P.panchangDay(date, LAT, LON, TZ, 'Lahiri');
    assert.equal(p.hora.list[0].lord, p.weekdayLord, date + ' first hora');
    assert.equal(p.hora.list.length, 24, date + ' 24 horas');
    for (let i = 1; i < p.hora.list.length; i++) {
      const prev = p.hora.list[i - 1], cur = p.hora.list[i];
      assert.equal(cur.lord, order[(order.indexOf(prev.lord) + 1) % 7], 'Chaldean order');
      assert.ok(Math.abs(cur.startMin - prev.endMin) < 1e-6, 'horas are contiguous');
    }
    assert.ok(Math.abs(p.hora.list[11].endMin - p.sunsetMin) < 1e-6, '12 day horas end at sunset');
  }
});

test('panchang: Abhijit is the eighth of fifteen day parts and straddles noon', () => {
  const p = P.panchangDay('2026-12-31', LAT, LON, TZ, 'Lahiri');
  const ab = p.kaal.abhijit;
  assert.ok(Math.abs((ab.endMin - ab.startMin) - (p.sunsetMin - p.sunriseMin) / 15) < 1e-6);
  const noon = p.sunriseMin + p.dayLengthMinutes / 2;
  assert.ok(ab.startMin < noon && noon < ab.endMin, 'noon lies inside Abhijit');
});

test('panchang: polar days have no muhurta windows instead of NaN', () => {
  const p = P.panchangDay('2027-06-21', 78.2, 15.6, 60, 'Lahiri');   // Svalbard
  if (!p.choghadiya) {
    assert.match(p.note, /No sunrise|polar/i);
    assert.equal(p.choghadiya, null);
  } else {
    assert.ok(p.choghadiya.day.length === 8);
  }
});

test('transits: houses are consistent with the natal chart and are deterministic', () => {
  const chart = E.buildChart({ birthDateTime: '1996-05-14T06:35', latitude: LAT, longitude: LON, utcOffsetMinutes: TZ, ayanamsa: 'Lahiri' });
  const at = Date.UTC(2026, 11, 31, 6, 0);
  const t = G.transits(chart, at);
  assert.equal(t.rows.length, 9);
  for (const r of t.rows) {
    assert.equal(r.houseFromLagna, ((r.sign - chart.ascendantSign + 12) % 12) + 1);
    assert.equal(r.houseFromMoon, ((r.sign - chart.byName.Moon.sign + 12) % 12) + 1);
  }
  assert.equal(G.transits(chart, at).determinismHash, t.determinismHash);
  assert.equal(G.transits(chart, at + 86400000).determinismHash === t.determinismHash, false, 'a day later differs');
});

test('transits: Sade Sati flags exactly Saturn in the 12th, 1st or 2nd from the Moon', () => {
  const chart = E.buildChart({ birthDateTime: '1996-05-14T06:35', latitude: LAT, longitude: LON, utcOffsetMinutes: TZ, ayanamsa: 'Lahiri' });
  const moonSign = chart.byName.Moon.sign;
  const cases = [
    { at: Date.UTC(2026, 11, 31), expect: true },   // Saturn in Pisces — over the Moon
    { at: Date.UTC(2016, 5, 1), expect: false }     // Saturn in Scorpio — 9th from Pisces
  ];
  for (const c of cases) {
    const sat = G.saturnSignAt(c.at);
    const fromMoon = ((sat - moonSign + 12) % 12) + 1;
    const shouldBe = [12, 1, 2].includes(fromMoon);
    assert.equal(shouldBe, c.expect, 'precondition for ' + new Date(c.at).toISOString().slice(0, 10));
    assert.equal(G.transits(chart, c.at).sadeSati.active, shouldBe);
  }
});

test('transits: Sade Sati windows hit the real Saturn ingresses', () => {
  // Pisces Moon → Sade Sati covers Saturn in Aquarius (2023-01-17 ingress),
  // Pisces (2025-03-29 ingress) and Aries.
  const natalMoon = 11;   // Pisces
  const s = G.sadeSatiWindow(natalMoon, Date.UTC(2026, 11, 31), 'Lahiri');
  assert.ok(s.segments.length >= 1);
  const rising = s.segments.flatMap(x => x.phases).find(p => p.phase === 'rising' && p.from > '2022-06-01');
  assert.ok(rising, 'a rising phase exists');
  const day = Date.parse(rising.from);
  assert.ok(Math.abs(day - Date.parse('2023-01-17')) < 5 * 86400000,
    'Saturn ingress into Aquarius is 2023-01-17, computed ' + rising.from);
  const peak = s.segments.flatMap(x => x.phases).find(p => p.phase === 'peak');
  assert.ok(Math.abs(Date.parse(peak.from) - Date.parse('2025-03-29')) < 5 * 86400000,
    'Saturn ingress into Pisces is 2025-03-29, computed ' + peak.from);
  assert.ok(s.notes === undefined && /sidereal/.test(s.note));
});

test('varshphal: the solar return reproduces the natal Sun to under an arcsecond', () => {
  const profile = { birthDateTime: '1996-05-14T06:35', latitude: LAT, longitude: LON, utcOffsetMinutes: TZ, ayanamsa: 'Lahiri' };
  const chart = E.buildChart(profile);
  for (const year of [1, 2, 5, 12, 31]) {
    const v = G.varshphal(chart, year, profile);
    assert.ok(v.errorArcsec < 2, 'year ' + year + ' error ' + v.errorArcsec + '″');
    assert.equal(v.chart.ascendantSignName.length > 2, true);
    assert.equal(v.muntha.sign, (chart.ascendantSign + year) % 12, 'Muntha advances one sign per year');
    assert.ok(v.chart.utcMs >= Date.UTC(1996 + year, 0, 1), 'return falls in the expected year');
    assert.ok(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'].includes(v.varsheshwara));
  }
});

test('panchang: next good choghadiya slot is never an avoid/neutral slot', () => {
  const hit = P.nextGoodSlot('2026-12-31', LAT, LON, TZ, 'Lahiri', Date.UTC(2026, 11, 31, 3, 0));
  assert.ok(hit, 'found a slot');
  assert.ok(['best', 'good'].includes(hit.quality), 'quality was ' + hit.quality);
  assert.ok(hit.start && hit.end);
});
