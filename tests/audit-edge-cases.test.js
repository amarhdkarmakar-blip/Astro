const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const P = require('../www/js/panchang-plus.js');
const G = require('../www/js/gochar.js');
const V = require('../www/js/vedic.js');
const TT = require('../www/js/timetravel.js');

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

test('validation: impossible civil dates and times are rejected, not normalized', () => {
  for (const value of [
    '2026-02-30T12:00', '2026-13-01T12:00', '2026-01-01T25:00',
    '2026-01-01T12:99', '2026-01-01T12:00:99'
  ]) {
    assert.throws(() => E.toUtcMs(value, 330), /Invalid local date\/time/, value);
    assert.throws(() => E.buildChart(Object.assign({}, PROFILE, { birthDateTime: value })),
      /Invalid local date\/time/, value);
  }
  assert.equal(new Date(E.toUtcMs('2024-02-29T23:59', 0)).toISOString(),
    '2024-02-29T23:59:00.000Z', 'a real leap-day birth remains valid');
});

test('panchang: weekday follows the local civil date at extreme UTC offsets', () => {
  // 2026-01-01 is Thursday. At UTC+14 and UTC-12, the corresponding UTC
  // noon falls on different UTC dates, so using getUTCDay() on noonUtc is wrong.
  for (const offset of [840, -720]) {
    const args = ['2026-01-01', 20.2961, 85.8245, offset, 'Lahiri'];
    assert.equal(E.panchangForDate(...args).weekday, 'Thursday', 'base panchang, offset ' + offset);
    assert.equal(P.panchangDay(...args).weekday, 'Thursday', 'full panchang, offset ' + offset);
  }
});

test('dasha: no period is invented before birth or after the stored horizon', () => {
  const chart = E.buildChart(PROFILE);
  assert.equal(E.dashaAt(chart.dasha, chart.utcMs - 1), null, 'before birth');

  const last = chart.dasha.major[chart.dasha.major.length - 1];
  const justAfter = last.end + 86400000;
  const next = E.dashaAt(chart.dasha, justAfter);
  const expectedLord = E.DASHA_ORDER[(E.DASHA_ORDER.indexOf(last.lord) + 1) % E.DASHA_ORDER.length];
  assert.equal(next.maha, expectedLord, 'the next mahadasha follows the sequence');
  assert.equal(next.antara, expectedLord, 'a new mahadasha starts with its own antardasha');
  assert.ok(next.mahaEnd > justAfter && next.antaraEnd > justAfter, 'the returned period contains the instant');

  const farFuture = E.dashaAt(chart.dasha, Date.UTC(2200, 0, 1));
  assert.ok(farFuture && farFuture.mahaEnd > Date.UTC(2200, 0, 1), 'far-future lookup is extended, not reused');

  const beforeBirthReading = V.interpret(chart, 'career', '', chart.utcMs - 1);
  assert.equal(beforeBirthReading.dasha, null, 'a reading does not invent a pre-birth dasha');
  assert.ok(beforeBirthReading.claims.every(c => !c.evidence[0].fact.includes('Current maha: null')),
    'no null dasha evidence is exported');
  const futureSnapshot = TT.explore(chart, Date.UTC(2200, 0, 1));
  assert.ok(futureSnapshot.dasha.maha && futureSnapshot.dasha.mahaEnd > futureSnapshot.at,
    'the time-travel view uses the extended period');
});

test('panchang: current and next slots use the local date across UTC midnight', () => {
  // Local 2026-01-02 10:00 at UTC+14 is still 2026-01-01 20:00 in UTC.
  const now = Date.UTC(2026, 0, 1, 20, 0);
  const args = ['2026-01-02', 0, 180, 840, 'Lahiri'];
  const day = P.panchangDay(...args, now);
  assert.ok(day.choghadiya.current, 'the current slot is found');
  assert.ok(day.choghadiya.current.startMin <= 600 && day.choghadiya.current.endMin > 600,
    'the current slot contains the local time');
  const next = P.nextGoodSlot(...args, now);
  assert.equal(next.date, '2026-01-02', 'the search does not use the UTC date');
  assert.ok(next.startMin > 600, 'a past slot is not offered as the next one');
});

test('varshphal: year lord uses the local weekday of the return', () => {
  const profile = Object.assign({}, PROFILE, { utcOffsetMinutes: 840 });
  const chart = E.buildChart(profile);
  const result = G.varshphal(chart, 1, profile);
  const localWeekday = new Date(result.at + profile.utcOffsetMinutes * 60000).getUTCDay();
  const lords = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  assert.equal(result.varsheshwara, lords[localWeekday]);
  assert.notEqual(localWeekday, new Date(result.at).getUTCDay(), 'this case crosses a UTC date boundary');
});
