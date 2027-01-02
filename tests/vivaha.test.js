/**
 * Marriage muhurta tests. The value of this module is that it never asserts a
 * window it has not checked, so the tests recompute the checks independently:
 * the lagna sign from the ascendant function, the benefic from the ephemeris,
 * and the Rahu Kaal from the panchang of that same day.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../www/js/vivaha.js');
const E = require('../www/js/ephemeris.js');
const PP = require('../www/js/panchang-plus.js');

const OPT = { from: '2027-01-01', months: 3, latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
const res = V.windows(OPT);
const min = s => { const m = /^(\d{2}):(\d{2})$/.exec(s); return Number(m[1]) * 60 + Number(m[2]); };

test('vivaha: the classical rule tables, and the disputes are named not hidden', () => {
  assert.equal(V.NAKSHATRAS.length, 11);
  for (const n of ['Rohini', 'Mrigashira', 'Hasta', 'Swati', 'Anuradha', 'Uttara Ashadha', 'Revati']) {
    assert.ok(V.NAKSHATRAS.includes(n), n + ' is a vivaha nakshatra');
  }
  assert.deepEqual(V.RIKTA, [4, 9, 14]);
  assert.deepEqual(V.VARA_OK, [1, 3, 4, 5]);
  assert.deepEqual(V.BENEFICS, ['Jupiter', 'Venus', 'Mercury']);
  // every disputed entry carries a reason, not just a flag
  for (const [, reason] of Object.entries(V.DISPUTED_NAKSHATRAS)) assert.ok(reason.length > 40);
});

test('vivaha: each day screen fails for the reason it claims', () => {
  const monday = V.dayChecks({ nakshatra: 'Rohini', tithi: 'Shukla Panchami', tithiNumber: 5 }, 1);
  assert.deepEqual(monday.map(c => c.pass), [true, true, true]);
  // the 9th tithi is Riktā
  const rikta = V.dayChecks({ nakshatra: 'Rohini', tithi: 'Shukla Navami', tithiNumber: 9 }, 1);
  assert.equal(rikta[1].pass, false);
  // Amavasya is a Krishna 30th
  assert.equal(V.dayChecks({ nakshatra: 'Rohini', tithi: 'Krishna Amavasya', tithiNumber: 30 }, 1)[1].pass, false);
  // Tuesday and Sunday are out; Saturday is disputed, so it fails but explains itself
  assert.equal(V.dayChecks({ nakshatra: 'Rohini', tithi: 'Shukla Panchami', tithiNumber: 5 }, 2)[2].pass, false);
  assert.equal(V.dayChecks({ nakshatra: 'Rohini', tithi: 'Shukla Panchami', tithiNumber: 5 }, 0)[2].pass, false);
  const sat = V.dayChecks({ nakshatra: 'Rohini', tithi: 'Shukla Panchami', tithiNumber: 5 }, 6)[2];
  assert.equal(sat.pass, false);
  assert.match(sat.disputed, /Saturday/);
  // a nakshatra outside the eleven fails, and both disputed ones say why
  assert.equal(V.dayChecks({ nakshatra: 'Bharani', tithi: 'Shukla Panchami', tithiNumber: 5 }, 1)[0].pass, false);
  assert.match(V.dayChecks({ nakshatra: 'Mula', tithi: 'Shukla Panchami', tithiNumber: 5 }, 1)[0].disputed, /root/);
});

test('vivaha: the lagna runs are contiguous, inside the day, and really rise', () => {
  const runs = V.lagnaRuns('2027-01-01', OPT);
  assert.ok(runs.length >= 3, 'several signs rise in a day');
  for (let i = 1; i < runs.length; i++) {
    assert.equal(runs[i].startMin, runs[i - 1].endMin, 'runs touch, with no gap');
    assert.notEqual(runs[i].sign, runs[i - 1].sign, 'a run is one sign');
  }
  const p = PP.panchangDay('2027-01-01', OPT.latitude, OPT.longitude, OPT.utcOffsetMinutes, 'Lahiri');
  assert.ok(runs[0].startMin >= min(p.sunrise) - 1, 'the day starts at sunrise');
  assert.ok(runs[runs.length - 1].endMin <= min(p.sunset) + 31, 'and ends after sunset, not at midnight');
  // the sign claimed at a midpoint is the sign the ascendant function gives
  const midnightUtc = Date.UTC(2027, 0, 1) - OPT.utcOffsetMinutes * 60000;
  for (const run of runs) {
    const mid = Math.round((run.startMin + run.endMin) / 2);
    const asc = E.ascendantLongitude(E.julianDay(midnightUtc + mid * 60000), OPT.latitude, OPT.longitude, 'Lahiri');
    assert.equal(Math.floor(E.mod(asc, 360) / 30) % 12, run.sign, 'run at ' + mid + ' minutes');
  }
});

test('vivaha: every offered window re-checks against the sky it claims', () => {
  assert.ok(res.found > 0, 'three months contain usable days');
  assert.match(res.determinismHash, /^[0-9a-f]{8}$/);
  const midnightUtcOf = date => Date.parse(date + 'T00:00:00Z') - OPT.utcOffsetMinutes * 60000;
  for (const day of res.days) {
    assert.equal(day.checks.every(c => c.pass), true, day.date + ' passed every day screen');
    const p = PP.panchangDay(day.date, OPT.latitude, OPT.longitude, OPT.utcOffsetMinutes, 'Lahiri');
    assert.equal(day.nakshatra, p.nakshatra, day.date + ' nakshatra is the panchang one');
    const rahu = V.parseSpan(p.rahuKaal);
    for (const w of day.windows) {
      // inside daylight
      assert.ok(w.startMin >= min(p.sunrise), day.date + ' window starts after sunrise');
      assert.ok(w.endMin <= min(p.sunset) + 31, day.date + ' window ends before night');
      // clear of Rahu Kaal
      assert.ok(w.endMin <= rahu.start || w.startMin >= rahu.end, day.date + ' ' + w.from + ' is clear of Rahu Kaal');
      // and the benefic really is in the rising sign at the window's midpoint
      const mid = Math.round((w.startMin + w.endMin) / 2);
      const pos = E.siderealPositions(E.julianDay(midnightUtcOf(day.date) + mid * 60000), 'Lahiri');
      for (const g of w.benefics) {
        assert.equal(Math.floor(E.mod(pos[g], 360) / 30) % 12, w.lagnaSign, g + ' is in the ' + w.lagnaSignName + ' lagna');
      }
    }
  }
  // the same search twice is the same answer
  assert.equal(V.windows(OPT).determinismHash, res.determinismHash);
  // a different place at the same time gives different windows: this is computed, not a table
  const delhi = V.windows(Object.assign({}, OPT, { latitude: 28.6139, longitude: 77.209 }));
  assert.notEqual(delhi.determinismHash, res.determinismHash);
});

test('vivaha: the card states its own limits and never promises an outcome', () => {
  const text = JSON.stringify(res.notes).toLowerCase();
  assert.ok(text.includes('not a promise'), 'the notes say a muhurta is not a promise');
  assert.ok(res.rules.some(r => /daylight/i.test(r.name)), 'the daylight limit is printed as a rule');
  assert.ok(res.rules.some(r => /computed here/.test(r.source)), 'the lagna rule names itself as computed');
  for (const banned of ['you will', 'guaranteed', 'surely', 'destined']) {
    assert.equal(text.includes(banned), false, 'banned phrase: ' + banned);
  }
  assert.ok(res.rejected > res.found, 'most days are rejected, and the count is shown');
});

test('vivaha: Durmuhurta, Bhadra and Varjyam are rules, not footnotes', () => {
  // Added in 1.3.0: a marriage window inside a Vishti karana or a Durmuhurta is
  // not a window, and the card has to say which rules did the excluding.
  for (const name of ['Durmuhurta', 'Bhadra', 'Varjyam']) {
    const rule = res.rules.find(r => r.name === name);
    assert.ok(rule, name + ' is printed as a rule');
    assert.match(rule.rule, /No part of the window/);
    assert.ok(rule.source.length > 8, name + ' names its source');
  }
  const P = require('../www/js/panchang-plus.js');
  for (const day of res.days) {
    const p = P.panchangDay(day.date, OPT.latitude, OPT.longitude, OPT.utcOffsetMinutes, 'Lahiri');
    const dw = P.dayWindows(day.date, OPT.latitude, OPT.longitude, OPT.utcOffsetMinutes, 'Lahiri', null, p);
    for (const w of day.windows) {
      for (const avoid of dw.avoid) {
        const clash = w.startMin < avoid.endMin && w.endMin > avoid.startMin;
        assert.equal(clash, false, day.date + ' ' + w.from + '–' + w.to + ' overlaps ' + avoid.name);
      }
    }
  }
});
