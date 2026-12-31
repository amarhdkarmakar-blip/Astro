/**
 * Year-ahead tests. The whole value of this module is that a date is exact and
 * reproducible: if a returned date does not put the transiting graha on the
 * stated degree, the feature is a horoscope, not a calculation.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const Y = require('../www/js/yearahead.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const FROM = Date.UTC(2026, 11, 31);
const year = Y.contacts(chart, { from: FROM, months: 12 });

const lonAt = (graha, ms) => Y.longitudeOf(graha, ms / 86400000 + 2440587.5, 'Lahiri');

test('yearahead: every contact puts the graha exactly on the stated degree', () => {
  assert.ok(year.contacts.length >= 8, 'a year has contacts: ' + year.contacts.length);
  for (const c of year.contacts) {
    const got = lonAt(c.graha, c.at);
    const err = Math.abs(((got - c.target + 540) % 360) - 180);
    assert.ok(err < 1e-4, `${c.graha} off by ${err}° at ${c.date}`);
    assert.equal(c.transitLongitude.toFixed(4), got.toFixed(4));
  }
});

test('yearahead: contacts are chronological, inside the window, and never duplicated', () => {
  const times = year.contacts.map(c => c.at);
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  for (const c of year.contacts) {
    assert.ok(c.at >= FROM && c.at <= year.to, c.date + ' inside the window');
  }
  for (let i = 1; i < year.contacts.length; i++) {
    const a = year.contacts[i - 1], b = year.contacts[i];
    const same = a.graha === b.graha && a.point === b.point && a.aspect === b.aspect;
    if (same) assert.ok(b.at - a.at > 2 * 86400000, 'no twin rows within two days');
  }
  assert.ok(year.contacts.every(c => ['conjunction', 'opposition', 'square'].includes(c.aspect)));
});

test('yearahead: retrograde crossings appear more than once, because they happen', () => {
  // Jupiter squares the natal Sun twice in this window: once going forward,
  // once after it turns around. A single-date almanac would hide the second.
  const jupSun = year.contacts.filter(c => c.graha === 'Jupiter' && c.point === 'sun' && c.aspect === 'square');
  assert.ok(jupSun.length >= 2, 'Jupiter returns to the same square: ' + jupSun.length);
  assert.ok(jupSun[0].retrograde !== jupSun[jupSun.length - 1].retrograde, 'one direct, one retrograde');
});

test('yearahead: ingresses land on the boundary of the sign they claim', () => {
  assert.ok(year.ingresses.length >= 4, 'ingresses in a year: ' + year.ingresses.length);
  for (const i of year.ingresses) {
    const lon = lonAt(i.graha, i.at);
    const sign = Math.floor(lon / 30);
    assert.ok(sign === i.toSign || sign === i.fromSign, `${i.graha} ${i.date} sits on a boundary`);
    // a sign boundary is any multiple of 30°; the crossing must sit on one
    const intoSign = ((lon % 30) + 30) % 30;
    const gap = Math.min(intoSign, 30 - intoSign);
    assert.ok(gap < 0.01, 'within 0.01° of a sign boundary: ' + gap);
    // and the direction the module reports must match the sky
    const ahead = ((lonAt(i.graha, i.at + 3600000) - lonAt(i.graha, i.at - 3600000) + 540) % 360) - 180;
    assert.equal(i.retrograde, ahead < 0, 'retrograde flag at ' + i.date);
    assert.notEqual(i.fromSign, i.toSign);
  }
  const saturn = year.ingresses.find(i => i.graha === 'Saturn' && !i.retrograde);
  assert.ok(saturn, 'Saturn changes sign in this window');
  assert.equal(saturn.toSignName, 'Aries', 'sidereal Saturn reaches Aries in 2027');
});

test('yearahead: the same chart and day give the same answer', () => {
  const again = Y.contacts(chart, { from: FROM, months: 12 });
  assert.equal(again.determinismHash, year.determinismHash);
  assert.match(year.determinismHash, /^[0-9a-f]{8}$/);
  const other = Y.contacts(E.buildChart(Object.assign({}, profile, { birthDateTime: '1996-05-14T06:36' })), { from: FROM, months: 12 });
  assert.notEqual(other.determinismHash, year.determinismHash);
  // a different summer start moves the window, so the list must change
  const later = Y.contacts(chart, { from: Date.UTC(2027, 6, 1), months: 12 });
  assert.notEqual(later.contacts.length + '|' + later.contacts[0].date,
    year.contacts.length + '|' + year.contacts[0].date);
});

test('yearahead: the notes keep interpretation out of the arithmetic', () => {
  assert.equal(year.notes.length, 3);
  assert.match(year.notes[0], /not a prediction/i);
  assert.match(year.notes[1], /retrograde/i);
  assert.match(year.notes[2], /orb/i);
});
