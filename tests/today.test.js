/**
 * Today-screen tests. The whole risk of a daily screen is that it drifts into
 * fortune-telling, so these tests pin the parts that can be checked: the
 * panchang is a real panchang, the sky is the sky at that instant, the "from
 * Moon" and "from Lagna" houses are the right houses, and the only things
 * reported as changes are things that actually changed.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const G = require('../www/js/gochar.js');
const T = require('../www/js/today.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const AT = Date.UTC(2027, 0, 1, 3, 0);          // 08:30 IST on 2027-01-01
const b = T.brief(chart, AT);
const mod = (x, m) => ((x % m) + m) % m;

test('today: the panchang is a real panchang, not a placeholder', () => {
  assert.equal(b.date, '2027-01-01', 'the local date follows the birth time zone');
  assert.equal(b.weekday, 5, 'Friday');
  assert.match(b.panchang.tithi, /^(Shukla|Krishna) \w+/);
  assert.ok(b.panchang.nakshatra && b.panchang.nakshatra !== '—');
  assert.ok(b.panchang.yoga && b.panchang.yoga.name);
  assert.ok(b.panchang.karana && b.panchang.karana.name);
  assert.match(b.panchang.sunrise, /^\d{2}:\d{2}$/);
  assert.match(b.panchang.sunset, /^\d{2}:\d{2}$/);
  assert.match(b.panchang.rahuKaal, /^\d{2}:\d{2} – \d{2}:\d{2}$/);
  // sunrise before sunset, and both inside the day
  const [sh, sm] = b.panchang.sunrise.split(':').map(Number);
  const [eh, em] = b.panchang.sunset.split(':').map(Number);
  assert.ok(sh * 60 + sm < eh * 60 + em, 'sunrise comes before sunset');
  // the tithi must agree with the Sun and Moon the engine reports
  const pos = E.siderealPositions(E.julianDay(AT), 'Lahiri');
  const diff = mod(pos.Moon - pos.Sun, 360);
  const expectedTithi = Math.floor(diff / 12) + 1;
  assert.equal(b.panchang.tithiNumber, expectedTithi, 'the tithi is the Moon-minus-Sun angle');
});

test('today: the sky is the sky at that instant, in the right houses', () => {
  assert.equal(b.sky.length, 9);
  const now = G.positionsAt(AT, 'Lahiri').positions;
  const moonSign = chart.byName.Moon.sign;
  for (const row of b.sky) {
    assert.equal(row.sign, now[row.graha].sign, row.graha + ' sign');
    assert.ok(row.degree >= 0 && row.degree < 30);
    assert.equal(row.fromMoon, mod(row.sign - moonSign, 12) + 1, row.graha + ' house from the Moon');
    assert.equal(row.fromLagna, mod(row.sign - chart.ascendantSign, 12) + 1, row.graha + ' house from the Lagna');
    assert.equal(row.retrograde, !!now[row.graha].retrograde);
  }
  // the Moon is where the Moon is, and its nakshatra follows from it
  assert.equal(b.moon.sign, now.Moon.sign);
  assert.equal(b.moon.nakshatra, E.nakshatraFor(now.Moon.longitude).name);
});

test('today: only real changes are reported, and the Moon is not treated as news', () => {
  const before = G.positionsAt(AT - 86400000, 'Lahiri').positions;
  const now = G.positionsAt(AT, 'Lahiri').positions;
  const expected = [];
  for (const g of T.GRAHAS) {
    if (g === 'Moon') continue;
    const movedSign = before[g].sign !== now[g].sign;
    const flipped = !!before[g].retrograde !== !!now[g].retrograde;
    if (movedSign || flipped) expected.push(g);
  }
  assert.deepEqual(b.changed.map(r => r.graha).sort(), expected.sort());
  for (const row of b.changed) {
    assert.ok(row.movedSign || row.flipped, 'a change row reports a change');
    assert.notEqual(row.graha, 'Moon');
  }
});

test('today: the changed window follows the last-visit instant when one is given', () => {
  const DAY = 86400000;
  // no visit given: the plain 24-hour window, exactly as before
  assert.equal(b.sinceIsVisit, false);
  assert.equal(b.windowHours, 24);
  assert.equal(b.since, AT - DAY);
  // a visit 40 days ago: the Sun travels ~40 degrees in 40 days, so it has
  // certainly changed sign and must be reported, in a visit-sized window
  const back = T.brief(chart, AT, AT - 40 * DAY);
  assert.equal(back.sinceIsVisit, true);
  assert.equal(back.since, AT - 40 * DAY);
  assert.equal(back.windowHours, 40 * 24);
  const sun = back.changed.find(r => r.graha === 'Sun');
  assert.ok(sun && sun.movedSign, 'the Sun changed sign in 40 days and is reported');
  // the window changes what is compared, never what the sky is
  assert.equal(back.determinismHash, b.determinismHash);
  // implausible instants fall back to 24 hours rather than widening forever
  assert.equal(T.brief(chart, AT, AT + DAY).sinceIsVisit, false, 'a future "visit" is ignored');
  assert.equal(T.brief(chart, AT, AT - 500 * DAY).sinceIsVisit, false, 'an absurdly old visit is ignored');
  assert.equal(T.brief(chart, AT, NaN).sinceIsVisit, false);
});

test('today: transit flags are the classical rules, or nothing', () => {
  const saturnSign = G.positionsAt(AT, 'Lahiri').positions.Saturn.sign;
  const jupiterSign = G.positionsAt(AT, 'Lahiri').positions.Jupiter.sign;
  const saturnRetro = !!G.positionsAt(AT, 'Lahiri').positions.Saturn.retrograde;
  const fromMoon = mod(saturnSign - chart.byName.Moon.sign, 12) + 1;
  const expected = G.phaseLabels(chart.byName.Moon.sign, saturnSign, saturnRetro, jupiterSign);
  assert.equal(b.labels.length, expected.length);
  for (let i = 0; i < expected.length; i++) {
    assert.equal(b.labels[i].id, expected[i].id);
    assert.equal(b.labels[i].name, expected[i].name);
  }
  // the Sade Sati label is earned by the house, not by a mood
  const sade = b.labels.find(l => l.id.startsWith('sade-sati'));
  if ([12, 1, 2].includes(fromMoon)) assert.ok(sade, 'Sade Sati is reported when Saturn really is in the 12th, 1st or 2nd');
  else assert.ok(!sade, 'and not reported otherwise');
});

test('today: the same day gives the same screen, a different day does not', () => {
  assert.match(b.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(T.brief(chart, AT).determinismHash, b.determinismHash);
  const later = T.brief(chart, AT + 86400000);
  assert.notEqual(later.determinismHash, b.determinismHash);
  assert.equal(later.date, '2027-01-02');
  // and the same instant at another place is a different panchang
  const other = E.buildChart(Object.assign({}, profile, { latitude: 28.6139, longitude: 77.209 }));
  const delhi = T.brief(other, AT);
  assert.notEqual(delhi.panchang.sunrise, b.panchang.sunrise, 'sunrise is local, not global');
});

test('today: the local date follows the offset, including across midnight', () => {
  // 2026-12-31T20:00Z is 2027-01-01 01:30 in India
  assert.equal(T.localDate(Date.UTC(2026, 11, 31, 20, 0), 330), '2027-01-01');
  assert.equal(T.localDate(Date.UTC(2026, 11, 31, 20, 0), 0), '2026-12-31');
  assert.equal(T.localDate(Date.UTC(2026, 11, 31, 20, 0), -300), '2026-12-31');
  assert.equal(T.localDate(Date.UTC(2026, 11, 31, 20, 0), 780), '2027-01-01');
});

test('today: moonPhase is the elongation identity, bucketed honestly', () => {
  // elongation 0 = new (0% lit), 90 = first quarter (50%), 180 = full (100%),
  // 270 = last quarter (50%); waxing below 180, waning above.
  const at = (elong) => T.moonPhase(10, 10 + elong);
  assert.deepEqual([at(0).illumination, at(0).name, at(0).waxing], [0, 'New Moon', true]);
  assert.deepEqual([at(90).illumination, at(90).name], [50, 'First quarter']);
  assert.deepEqual([at(180).illumination, at(180).name, at(180).waxing], [100, 'Full Moon', false]);
  assert.deepEqual([at(270).illumination, at(270).name, at(270).waxing], [50, 'Last quarter', false]);
  assert.equal(at(45).name, 'Waxing crescent');
  assert.equal(at(135).name, 'Waxing gibbous');
  assert.equal(at(225).name, 'Waning gibbous');
  assert.equal(at(315).name, 'Waning crescent');
  // illumination is symmetric and monotonic out to full — no invented shape
  assert.equal(at(60).illumination, at(300).illumination);
  assert.ok(at(120).illumination > at(60).illumination);
  assert.ok(at(179).illumination > 99);
});

test('today: moonPhaseAt agrees with the ephemeris sky at the same instant', () => {
  const ph = T.moonPhaseAt(AT, 'Lahiri');
  const pos = E.siderealPositions(E.julianDay(AT), 'Lahiri');
  const elong = mod(pos.Moon - pos.Sun, 360);
  assert.ok(Math.abs(ph.elongation - Math.round(elong * 100) / 100) < 0.6, 'elongation from the same sky, rounded');
  assert.ok(ph.illumination >= 0 && ph.illumination <= 100);
});

test('today: the screen refuses to predict', () => {
  const text = b.notes.join(' ');
  assert.match(text, /No sentence on this screen predicts/);
  assert.match(text, /whole-sign house/);
  assert.match(text, /not a mood/);
  // nothing in the payload claims an outcome for the day
  const flat = JSON.stringify(b).toLowerCase();
  for (const banned of ['"luck"', '"good day"', '"bad day"', '"forecast"', '"prediction"']) {
    assert.ok(!flat.includes(banned), 'no ' + banned + ' in the payload');
  }
});

test('today: the live strip measures this moment inside the local day', () => {
  assert.equal(b.live.localTime, '08:30', 'the local clock follows the birth time zone');
  assert.equal(b.live.segment, 'day');
  assert.ok(b.live.percent > 0 && b.live.percent < 100, 'daylight elapsed is a real percentage');
  assert.equal(b.live.endsAt, b.panchang.sunset, 'the day segment ends at this place\u2019s sunset');
  assert.ok(b.live.minutesToEnd > 0, 'and says how long is left');
  assert.ok(b.live.hora && b.live.hora.lord, 'the running hora is named');
  assert.ok(b.live.choghadiya && b.live.choghadiya.name && b.live.choghadiya.quality, 'the running choghadiya is named with its quality');
  assert.equal(b.live.rahuKaalActive, false, '08:30 is outside Friday\u2019s Rahu Kaal');
  assert.ok(b.live.moonPhase.illumination >= 0 && b.live.moonPhase.illumination <= 100);
  assert.ok(T.MOON_PHASES.includes(b.live.moonPhase.name));
});

test('today: moonPhase geometry is exact at the cardinal phases', () => {
  assert.deepEqual([T.moonPhase(10, 10).name, T.moonPhase(10, 10).illumination], ['New Moon', 0]);
  assert.deepEqual([T.moonPhase(10, 100).name, T.moonPhase(10, 100).illumination], ['First quarter', 50]);
  assert.deepEqual([T.moonPhase(10, 190).name, T.moonPhase(10, 190).illumination], ['Full Moon', 100]);
  const crescent = T.moonPhase(0, 45);
  assert.equal(crescent.name, 'Waxing crescent');
  assert.ok(crescent.illumination > 10 && crescent.illumination < 20, '45\u00b0 of elongation is mostly dark');
});

test('today: night and Rahu Kaal are measured, not guessed', () => {
  const night = T.brief(chart, Date.UTC(2027, 0, 1, 16, 0));   // 21:30 IST
  assert.equal(night.live.segment, 'night');
  assert.ok(night.live.percent != null && night.live.percent > 0, 'the night arc runs sunset \u2192 next sunrise');
  assert.equal(night.live.rahuKaalActive, false);
  // inside Friday\u2019s Rahu Kaal window for this place
  const rahu = b.panchang.kaal.rahu;
  const inside = Date.UTC(2027, 0, 1, 0, 0) + (rahu.startMin + 10 - 330) * 60000;
  assert.equal(T.brief(chart, inside).live.rahuKaalActive, true, 'Rahu Kaal is flagged only while it runs');
});
