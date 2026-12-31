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
  assert.equal(year.notes.length, 4);
  assert.match(year.notes[0], /not a prediction/i);
  assert.match(year.notes[1], /retrograde/i);
  assert.match(year.notes[2], /orb/i);
  assert.match(year.notes[3], /activated/i);
});

test('yearahead: the dasha printed on a row is the one the dasha engine gives', () => {
  const D = require('../www/js/dasha.js');
  assert.ok(year.contacts.length > 0);
  for (const c of year.contacts) {
    const five = D.vimshottariAt(profile, c.at);
    assert.equal(c.maha, five.chain[0].lord, 'maha at ' + c.date);
    assert.equal(c.antar, five.chain[1].lord, 'antar at ' + c.date);
    // an "activated" row must name its reason, and every reason must involve the
    // period lord — no unattributed scoring
    assert.ok(Array.isArray(c.activation));
    assert.equal(c.activated, c.activation.length > 0);
    for (const why of c.activation) assert.match(why, /lord/);
    if (c.activated) {
      const namesPeriod = c.activation.some(w => /transiting/.test(w)) && (c.maha === c.graha || c.antar === c.graha);
      const ownsSign = c.activation.some(w => /owns the sign/.test(w));
      assert.ok(namesPeriod || ownsSign, 'activation must be earned: ' + c.date);
    }
  }
});

test('yearahead: the .ics export is valid, folded and reproducible', () => {
  const ics = Y.toICS(year, { name: 'Aarav', ayanamsa: 'Lahiri' });
  const lines = ics.split('\r\n');
  assert.ok(ics.endsWith('\r\n'), 'CRLF-terminated');
  assert.ok(!/[^\r]\n/.test(ics), 'bare LF is a syntax error in RFC 5545');
  for (const line of lines) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'line too long: ' + line.slice(0, 20));
    assert.ok(!/^\t/.test(line), 'continuation lines use a space, not a tab');
  }
  // balanced, one event per dated row
  const opens = lines.filter(l => l === 'BEGIN:VEVENT').length;
  const closes = lines.filter(l => l === 'END:VEVENT').length;
  assert.equal(opens, year.contacts.length + year.ingresses.length);
  assert.equal(opens, closes);
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.equal(lines[lines.length - 2], 'END:VCALENDAR');
  for (const need of ['VERSION:2.0', 'PRODID:', 'CALSCALE:GREGORIAN', 'X-SATYA-HASH:' + year.determinismHash]) {
    assert.ok(ics.includes(need), 'missing ' + need);
  }
  // every DTSTART must be the instant the contact was solved to, to the second
  const stamps = lines.filter(l => l.startsWith('DTSTART:')).map(l => l.slice(8));
  assert.equal(stamps.length, opens);
  // solved instants carry sub-second precision; a calendar entry does not, so
  // compare at the second the file actually stores
  const expected = year.contacts.concat(year.ingresses)
    .map(r => Math.floor(r.at / 1000) * 1000).sort((a, b) => a - b);
  const parsed = stamps.map(s => Date.parse(
    s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) + 'T'
    + s.slice(9, 11) + ':' + s.slice(11, 13) + ':' + s.slice(13, 15) + 'Z'
  )).sort((a, b) => a - b);
  assert.deepEqual(parsed, expected);
  // UIDs are stable, so re-exporting updates events instead of duplicating them
  const again = Y.toICS(year, { name: 'Aarav', ayanamsa: 'Lahiri' });
  assert.equal(again, ics, 'same input, same bytes');
  const uids = lines.filter(l => l.startsWith('UID:')).map(l => l.slice(4));
  assert.equal(new Set(uids).size, uids.length, 'unique UIDs');
  const other = Y.toICS(Y.contacts(chart, { from: FROM, months: 6 }), {});
  assert.ok(!other.includes(uids[0]), 'a shorter window is a different calendar, not a rename');
  // text is escaped, never raw, and nothing in the file is unprintable
  assert.ok(!ics.includes('\u0000'));
  assert.doesNotMatch(ics, /[\u0001-\u0008\u000b\u000c\u000e-\u001f]/);
  const nasty = JSON.parse(JSON.stringify(year));
  nasty.contacts[0].pointLabel = 'Moon, rising; once';
  nasty.contacts[0].graha = 'Mars\\test';
  const escaped = Y.toICS(nasty, {});
  assert.match(escaped, /Moon\\, rising\\; once/);
  assert.match(escaped, /Mars\\\\test/);
  // and a long, multi-byte summary still folds inside the octet budget
  const long = JSON.parse(JSON.stringify(year));
  long.contacts[0].summary = '\u0917\u0941\u0930\u0941 \u00b7 a deliberately long summary that has to fold more than once to stay legal \u00b7'
    + ' padded out with ASCII words so the fold happens on a code point boundary, not inside a character';
  const wrapped = Y.toICS(long, {});
  for (const line of wrapped.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'folded line over 75 octets');
  }
  assert.ok(!/\uFFFD/.test(wrapped));
});
