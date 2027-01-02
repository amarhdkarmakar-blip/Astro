/**
 * Shadbala tests. The classical anchors are the values BPHS itself fixes:
 * exaltation gives a full rupa of uchcha bala, the seventh aspect is full,
 * naisargika bala is one rupa split seven ways, the midnight-strong grahas peak
 * at midnight. The chart anchors are what this engine produces, pinned so a
 * refactor that quietly moves a graha's strength fails here.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const S = require('../www/js/shadbala.js');

const chartOf = p => E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, p));
const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330 };
const close = (a, b, eps, label) => assert.ok(Math.abs(a - b) <= eps, `${label}: got ${a}, want ${b}`);

test('shadbala: exaltation and debilitation bound the uchcha bala', () => {
  close(S.uchchaBal('Sun', 10), 60, 1e-9, 'Sun at 10° Aries');
  close(S.uchchaBal('Sun', 190), 0, 1e-9, 'Sun at 10° Libra');
  close(S.uchchaBal('Moon', 33), 60, 1e-9, 'Moon at 3° Taurus');
  close(S.uchchaBal('Saturn', 55), 0, 1e-9, 'Saturn at 25° Aries');
  // 90° from the debilitation point = one rupa of 30
  close(S.uchchaBal('Jupiter', 275 + 90), 30, 1e-9, 'Jupiter a quadrant from debilitation');
});

test('shadbala: dig bala is full opposite the powerless point', () => {
  close(S.digBal('Sun', 270, 0), 60, 1e-9, 'Sun on the midheaven');
  close(S.digBal('Sun', 90, 0), 0, 1e-9, 'Sun at the nadir');
  close(S.digBal('Saturn', 180, 0), 60, 1e-9, 'Saturn on the descendant');
  close(S.digBal('Saturn', 0, 0), 0, 1e-9, 'Saturn on the ascendant');
  close(S.digBal('Moon', 90, 0), 60, 1e-9, 'Moon at the nadir');
  close(S.digBal('Jupiter', 0, 0), 60, 1e-9, 'Jupiter on the ascendant');
});

test('shadbala: kendradi, drekkana and ojayugma follow the classes', () => {
  for (const h of [1, 4, 7, 10]) assert.equal(S.kendradiBal(h), 60);
  for (const h of [2, 5, 8, 11]) assert.equal(S.kendradiBal(h), 30);
  for (const h of [3, 6, 9, 12]) assert.equal(S.kendradiBal(h), 15);
  assert.equal(S.drekkanaBal('Sun', 5).value, 15, 'Mars/Sun/Jupiter are male: first decanate');
  assert.equal(S.drekkanaBal('Sun', 15).value, 0, 'second decanate is female');
  assert.equal(S.drekkanaBal('Moon', 15).value, 15, 'Moon is female: second decanate');
  assert.equal(S.drekkanaBal('Mercury', 25).value, 15, 'Mercury is neuter: third decanate');
  assert.equal(S.drekkanaBal('Saturn', 5).value, 0);
  // Moon and Venus want even signs, the rest odd — in the rasi and the navamsa
  assert.equal(S.ojayugmaBal('Sun', 0, 0).value, 30);
  assert.equal(S.ojayugmaBal('Sun', 1, 5).value, 0);
  assert.equal(S.ojayugmaBal('Venus', 3, 7).value, 30);
  assert.equal(S.ojayugmaBal('Moon', 0, 7).value, 15);
});

test('shadbala: naisargika bala is one rupa split seven ways', () => {
  close(S.NAISARGIKA.Sun, 60, 1e-9, 'Sun');
  close(S.NAISARGIKA.Saturn, 60 / 7, 1e-9, 'Saturn');
  close(S.NAISARGIKA.Moon, 360 / 7, 1e-9, 'Moon');
  const total = S.PLANETS7.reduce((s, n) => s + S.NAISARGIKA[n], 0);
  close(total, 240, 1e-9, 'seven shares of four rupas');
});

test('shadbala: paksha bala splits the fortnight between benefics and malefics', () => {
  close(S.pakshaBal('Jupiter', 180, true).value, 60, 1e-9, 'benefic at full moon');
  close(S.pakshaBal('Jupiter', 0, true).value, 0, 1e-9, 'benefic at new moon');
  close(S.pakshaBal('Saturn', 180, true).value, 0, 1e-9, 'malefic at full moon');
  close(S.pakshaBal('Saturn', 0, true).value, 60, 1e-9, 'malefic at new moon');
  // the Moon changes side with the fortnight
  close(S.pakshaBal('Moon', 120, true).value, 40, 1e-9, 'waxing Moon is a benefic');
  close(S.pakshaBal('Moon', 120, false).value, 20, 1e-9, 'waning Moon is a malefic');
});

test('shadbala: nathonnata peaks at midnight or noon for the right grahas', () => {
  const noon = 720;                       // solar noon in local minutes
  close(S.nathonnataBal('Moon', 0, noon).value, 60, 1e-9, 'Moon at midnight');
  close(S.nathonnataBal('Sun', 0, noon).value, 0, 1e-9, 'Sun at midnight');
  close(S.nathonnataBal('Sun', 720, noon).value, 60, 1e-9, 'Sun at noon');
  close(S.nathonnataBal('Mars', 720, noon).value, 0, 1e-9, 'Mars at noon');
  close(S.nathonnataBal('Mercury', 0, noon).value, 60, 1e-9, 'Mercury always full');
  close(S.nathonnataBal('Mercury', 720, noon).value, 60, 1e-9, 'Mercury always full');
});

test('shadbala: tribhaga gives each third to one lord, and Jupiter always', () => {
  assert.equal(S.tribhagaBal('Mercury', 0, true), 60);
  assert.equal(S.tribhagaBal('Sun', 1, true), 60);
  assert.equal(S.tribhagaBal('Saturn', 2, true), 60);
  assert.equal(S.tribhagaBal('Mercury', 2, true), 0);
  assert.equal(S.tribhagaBal('Moon', 0, false), 60);
  assert.equal(S.tribhagaBal('Venus', 1, false), 60);
  assert.equal(S.tribhagaBal('Mars', 2, false), 60);
  for (const third of [0, 1, 2]) for (const day of [true, false]) assert.equal(S.tribhagaBal('Jupiter', third, day), 60);
});

test('shadbala: ayana bala follows the declination rule of 27.15-17', () => {
  close(S.ayanaBal('Sun', 23.45).value, 120, 1e-6, 'Sun at maximum northern declination, doubled');
  close(S.ayanaBal('Sun', -23.45).value, 0, 1e-6, 'Sun at maximum southern declination');
  close(S.ayanaBal('Moon', -23.45).value, 60, 1e-6, 'Moon is south-strong');
  close(S.ayanaBal('Moon', 23.45).value, 0, 1e-6, 'Moon north');
  close(S.ayanaBal('Saturn', -23.45).value, 60, 1e-6, 'Saturn is south-strong');
  close(S.ayanaBal('Mercury', 0).value, 30, 1e-6, 'Mercury is always plus');
  close(S.ayanaBal('Mercury', -20).value, S.ayanaBal('Mercury', 20).value, 1e-9, 'Mercury ignores the sign');
  close(S.ayanaBal('Venus', 0).value, 30, 1e-9, 'zero declination is half a rupa');
});

test('shadbala: drishti is the Parashari table with the three special aspects', () => {
  assert.equal(S.drishtiValue('Sun', 0, 6), 60, 'everyone aspects the 7th fully');
  assert.equal(S.drishtiValue('Sun', 0, 4), 30, 'a trine is half');
  assert.equal(S.drishtiValue('Sun', 0, 3), 45, 'the 4th is three quarters');
  assert.equal(S.drishtiValue('Sun', 0, 2), 15, 'the 3rd is a quarter');
  assert.equal(S.drishtiValue('Sun', 0, 5), 0, 'the 6th gets nothing');
  assert.equal(S.drishtiValue('Saturn', 0, 2), 60, "Saturn's special 3rd");
  assert.equal(S.drishtiValue('Saturn', 0, 9), 60, "Saturn's special 10th");
  assert.equal(S.drishtiValue('Mars', 0, 3), 60, "Mars's special 4th");
  assert.equal(S.drishtiValue('Mars', 0, 7), 60, "Mars's special 8th");
  assert.equal(S.drishtiValue('Jupiter', 0, 4), 60, "Jupiter's special 5th");
  assert.equal(S.drishtiValue('Jupiter', 0, 8), 60, "Jupiter's special 9th");
});

test('shadbala: drik bala can go negative and is not clamped', () => {
  // everything in the target's own sign: nobody aspects anybody
  const same = { Sun: 6, Moon: 6, Mars: 6, Mercury: 6, Jupiter: 6, Venus: 6, Saturn: 6 };
  assert.equal(S.drikBal('Moon', same, true).value, 0, 'no aspects, no drik bala');
  // malefics hitting the target from their strong places, benefics looking away
  // aspects count forward from the aspecting graha: Mars nine signs behind the
  // target sits in its 4th (special 60), Saturn ten behind in its 3rd, the Sun
  // opposite. The benefics stand where they aspect nothing.
  const crowded = { Moon: 0, Mars: 9, Saturn: 10, Sun: 6, Mercury: 1, Jupiter: 1, Venus: 1 };
  const d = S.drikBal('Moon', crowded, true);
  assert.ok(d.value < 0, 'malefic drishti outweighs benefic drishti: ' + d.value);
  assert.equal(d.quarter + d.whole, d.value);
  for (const row of d.rows) {
    assert.equal(row.drishti, S.drishtiValue(row.from, crowded[row.from], crowded.Moon));
    assert.ok(row.drishti > 0, 'only real aspects are listed');
  }
});

test('shadbala: the six heads add up to the total, and the minimum decides the rank', () => {
  const r = S.compute(chartOf(SAMPLE));
  assert.equal(r.planets.length, 7);
  for (const p of r.planets) {
    const c = p.components;
    const sum = c.sthana.total + c.dig + c.kala.total + c.cheshta + c.naisargika + c.drik;
    close(p.total, sum, 1e-9, p.name + ' total');
    close(p.rupas, p.total / 60, 1e-9, p.name + ' rupas');
    close(p.ratio, p.total / p.required, 1e-9, p.name + ' ratio');
    assert.equal(c.sthana.total, c.sthana.uchcha + c.sthana.saptavargaja + c.sthana.ojayugma + c.sthana.kendradi + c.sthana.drekkana);
    assert.equal(c.kala.total, c.kala.nathonnata + c.kala.paksha + c.kala.tribhaga + c.kala.lordTotal + c.kala.ayana + c.kala.yuddha);
    assert.equal(c.sthana.saptavargajaRows.length, 7, p.name + ' is scored in seven vargas');
    assert.deepEqual(c.sthana.saptavargajaRows.map(x => x.varga), ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30']);
    assert.ok(Object.keys(S.CLASS_VALUE).includes(c.sthana.saptavargajaRows[0].relation));
    // BPHS 27.18 double-counting guard: Sun and Moon report their cheshta, but it
    // is already inside Kala Bala, so it is not added twice.
    if (p.name === 'Sun' || p.name === 'Moon') {
      assert.equal(c.cheshta, 0);
      assert.ok(c.cheshtaReported >= 0);
    }
  }
  // the ranking is by ratio, not by raw total
  for (let i = 1; i < r.ranked.length; i++) assert.ok(r.ranked[i - 1].ratio >= r.ranked[i].ratio);
  assert.equal(r.strongest.name, r.ranked[0].name);
  assert.equal(r.weakest.name, r.ranked[6].name);
  assert.deepEqual(r.clearMinimum.concat(r.belowMinimum).sort(), S.PLANETS7.slice().sort());
});

test('shadbala: the sample chart lands on its known rupas', () => {
  const r = S.compute(chartOf(SAMPLE));
  const expected = { Sun: 9.98, Moon: 7.07, Mars: 8.85, Mercury: 8.32, Jupiter: 5.99, Venus: 7.86, Saturn: 6.52 };
  for (const p of r.planets) close(p.rupas, expected[p.name], 0.06, p.name + ' rupas');
  // Re-pinned when sidereal time was corrected to run on UT (it had run ΔT fast,
  // putting this Lagna 0.25° late). The rupas above did not need to move.
  assert.equal(r.determinismHash, 'cb526796');
  assert.deepEqual(r.ranked.map(p => p.name), ['Mars', 'Sun', 'Venus', 'Saturn', 'Mercury', 'Moon', 'Jupiter']);
  // the time factors this chart was scored from
  assert.equal(r.context.weekday, 'Tuesday');
  assert.equal(r.context.dinaLord, 'Mars');
  assert.equal(r.context.horaLord, 'Sun');
  assert.equal(r.context.isDay, true);
  assert.equal(r.context.third, 0);
  assert.equal(r.context.thirdLord, 'Mercury');
});

test('shadbala: the required minimums are the rupas BPHS sets', () => {
  const want = { Sun: 6.5, Moon: 6, Mars: 5, Mercury: 7, Jupiter: 6.5, Venus: 5.5, Saturn: 5 };
  for (const n of S.PLANETS7) close(S.REQUIRED[n] / 60, want[n], 1e-9, n);
  const r = S.compute(chartOf({ birthDateTime: '1988-11-02T23:15', latitude: 28.6139, longitude: 77.2090, utcOffsetMinutes: 330 }));
  for (const p of r.planets) close(p.requiredRupas, want[p.name], 1e-9, p.name + ' minimum');
});

test('shadbala: a night birth changes the day-strong grahas', () => {
  const night = S.compute(chartOf({ birthDateTime: '1988-11-02T23:15', latitude: 28.6139, longitude: 77.2090, utcOffsetMinutes: 330 }));
  assert.equal(night.context.isDay, false);
  assert.equal(night.context.weekday, 'Wednesday');
  const sun = night.planets.find(p => p.name === 'Sun');
  const moon = night.planets.find(p => p.name === 'Moon');
  assert.ok(sun.components.kala.nathonnata < 30, 'the Sun is weak at 23:15');
  assert.ok(moon.components.kala.nathonnata > 30, 'the Moon is strong at 23:15');
});

test('shadbala: same chart, same numbers — and it is fast', () => {
  const c = chartOf(SAMPLE);
  const a = S.compute(c);
  const b = S.compute(c);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.planets.map(p => p.total), b.planets.map(p => p.total));
  const t0 = Date.now();
  S.compute(chartOf({ birthDateTime: '2001-03-20T03:05', latitude: 51.5074, longitude: -0.1278, utcOffsetMinutes: 0 }));
  assert.ok(Date.now() - t0 < 3000, 'under three seconds on a phone');
});

test('shadbala: a polar birth still scores all seven grahas', () => {
  const r = S.compute(chartOf({ birthDateTime: '1990-12-21T23:30', latitude: 69.6, longitude: 18.9, utcOffsetMinutes: 60 }));
  assert.equal(r.context.polar, true);
  assert.equal(r.planets.length, 7);
  for (const p of r.planets) {
    assert.ok(isFinite(p.total) && p.total > 0, p.name + ' total is finite');
    assert.ok(isFinite(p.ratio));
  }
  assert.ok(r.context.varshaStart.endsWith('-04-13') || r.context.varshaStart.endsWith('-04-14'), 'the solar year starts at Mesha sankranti: ' + r.context.varshaStart);
});

test('shadbala: the notes say what the recension choice was', () => {
  assert.ok(S.NOTES.length >= 5);
  const joined = S.NOTES.join(' ');
  assert.match(joined, /27\.19/, 'the drik double-count is named');
  assert.match(joined, /yuddha|yudhdh|war/i, 'the planetary war is named');
  assert.match(joined, /Rahu/, 'the nodes are explained, not forgotten');
});
