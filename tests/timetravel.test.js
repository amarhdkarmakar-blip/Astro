/**
 * Sky-at-any-moment tests. The explorer's whole value is that it shows the
 * sky at a stated instant against the natal chart — so these tests pin:
 * positions equal the ephemeris at that instant, houses are counted right,
 * contacts respect the wheel's own orbs, the dasha printed is the one
 * running then (and none before birth), and the same instant always hashes
 * the same.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const G = require('../www/js/gochar.js');
const C = require('../www/js/charts.js');
const TT = require('../www/js/timetravel.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const AT = Date.UTC(2027, 0, 1, 3, 0);           // 08:30 IST on 2027-01-01
const s = TT.explore(chart, AT);
const mod = (x, m) => ((x % m) + m) % m;

test('timetravel: the sky is the ephemeris sky at that instant', () => {
  assert.equal(s.sky.length, 9);
  const pos = G.positionsAt(AT, 'Lahiri').positions;
  for (const row of s.sky) {
    assert.equal(row.sign, pos[row.graha].sign, row.graha + ' sign');
    assert.ok(row.degree >= 0 && row.degree < 30, row.graha + ' degree in sign');
    assert.equal(row.fromMoon, mod(row.sign - chart.byName.Moon.sign, 12) + 1, row.graha + ' from Moon');
    assert.equal(row.fromLagna, mod(row.sign - chart.ascendantSign, 12) + 1, row.graha + ' from Lagna');
    assert.equal(row.sameSignAsNatal, row.sign === chart.byName[row.graha].sign);
  }
  assert.equal(s.date, '2027-01-01', 'local date follows the profile offset');
  assert.equal(s.weekday, 5, 'Friday');
  // the sky's own lagna at that moment and place
  const asc = E.ascendantLongitude(E.julianDay(AT), profile.latitude, profile.longitude, 'Lahiri');
  assert.equal(s.skyAscendant.sign, Math.floor(mod(asc, 360) / 30));
  assert.ok(Math.abs(s.skyAscendant.longitude - mod(asc, 360)) < 0.01);
});

test('timetravel: contacts obey the wheel orbs and are tightest-first', () => {
  assert.ok(s.contacts.length > 0, 'some contacts at this instant');
  const byKey = Object.fromEntries(C.ASPECT_SET.map(a => [a.key, a]));
  for (let i = 0; i < s.contacts.length; i++) {
    const c = s.contacts[i];
    assert.ok(c.orb <= byKey[c.key].orb + 0.005, `${c.transit} ${c.key} ${c.natal} within its orb`);
    assert.ok(Math.abs(Math.abs(c.separation - c.angle) - c.orb) < 0.02, 'orb is the distance from exact');
    if (i > 0) assert.ok(c.orb >= s.contacts[i - 1].orb - 1e-9, 'sorted by orb');
    assert.equal(c.exact, c.orb < 1);
  }
  assert.equal(s.tightest, s.contacts[0]);
  // the contact list is reproducible from the raw positions alone
  const again = TT.contactsAt(chart, G.positionsAt(AT, 'Lahiri').positions);
  assert.deepEqual(again.map(c => [c.transit, c.natal, c.orb]), s.contacts.map(c => [c.transit, c.natal, c.orb]));
});

test('timetravel: the dasha and age are the ones at that instant — none before birth', () => {
  const d = E.dashaAt(chart.dasha, AT);
  assert.equal(s.beforeBirth, false);
  assert.equal(s.dasha.maha, d.maha);
  assert.equal(s.dasha.antara, d.antara);
  assert.ok(Math.abs(s.ageYears - ((AT - chart.utcMs) / (365.25 * 86400000))) < 0.01);

  const atBirth = TT.explore(chart, chart.utcMs);
  assert.equal(atBirth.ageYears, 0);
  assert.equal(atBirth.beforeBirth, false);

  const before = TT.explore(chart, chart.utcMs - 30 * 86400000);
  assert.equal(before.beforeBirth, true);
  assert.equal(before.dasha.maha, null, 'no dasha is invented before birth');
  assert.ok(before.ageYears < 0);
});

test('timetravel: panchang and Moon belong to that date', () => {
  assert.ok(s.panchang.tithi && s.panchang.nakshatra, 'panchang limbs present');
  assert.equal(s.panchang.date, '2027-01-01');
  const pos = G.positionsAt(AT, 'Lahiri').positions;
  const elong = mod(pos.Moon.longitude - pos.Sun.longitude, 360);
  assert.ok(Math.abs(s.moon.elongation - elong) < 0.01);
  assert.ok(s.moon.illumination >= 0 && s.moon.illumination <= 100);
  assert.equal(s.moon.nakshatra, E.nakshatraFor(pos.Moon.longitude).name);
});

test('timetravel: deterministic, and honest about what a snapshot is', () => {
  assert.equal(TT.explore(chart, AT).determinismHash, s.determinismHash, 'same instant, same hash');
  assert.notEqual(TT.explore(chart, AT + 7 * 86400000).determinismHash, s.determinismHash, 'a week later is a different sky');
  assert.match(s.determinismHash, /^[0-9a-f]{8}$/);
  const notes = s.notes.join(' ');
  assert.match(notes, /snapshot, not a forecast/i);
  assert.match(notes, /Moon moves about 13/);
  assert.doesNotMatch(JSON.stringify(s), /NaN|undefined|\[object Object\]/);
});
