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
