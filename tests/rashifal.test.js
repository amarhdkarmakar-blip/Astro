/**
 * Rashifal tests. A daily-sign feature is the easiest place in an astrology app
 * to start inventing, so these tests pin the three things that must not drift:
 * the classical table, the house arithmetic counted from each sign, and the fact
 * that the page states a classification rather than a forecast.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../www/js/rashifal.js');
const G = require('../www/js/gochar.js');
const E = require('../www/js/ephemeris.js');

const AT = Date.UTC(2027, 0, 1, 3, 0);
const mod = (x, m) => ((x % m) + m) % m;
const day = R.all(AT, { moonSign: 11 });

test('rashifal: the favourable-house table is the classical one, and says so', () => {
  const table = Object.fromEntries(day.table.map(t => [t.graha, t.houses]));
  // Phaladeepika 26 / the standard gochar table
  assert.deepEqual(table.Sun, [3, 6, 10, 11]);
  assert.deepEqual(table.Moon, [1, 3, 6, 7, 10, 11]);
  assert.deepEqual(table.Mars, [3, 6, 11]);
  assert.deepEqual(table.Mercury, [2, 4, 6, 8, 10, 11]);
  assert.deepEqual(table.Jupiter, [2, 5, 7, 9, 11]);
  assert.deepEqual(table.Venus, [1, 2, 3, 4, 5, 8, 9, 11, 12]);
  assert.deepEqual(table.Saturn, [3, 6, 11]);
  for (const t of day.table) {
    assert.ok(t.source && t.source.length > 8, t.graha + ' names its source');
    if (t.graha === 'Rahu' || t.graha === 'Ketu') assert.equal(t.disputed, true, t.graha + ' is marked disputed');
    assert.ok(t.houses.every(h => h >= 1 && h <= 12));
  }
});

test('rashifal: houses are counted from the sign, not from the ascendant', () => {
  const pos = G.positionsAt(AT, 'Lahiri').positions;
  for (const sign of day.signs) {
    for (const row of sign.rows) {
      assert.equal(row.house, mod(pos[row.graha].sign - sign.sign, 12) + 1, `${sign.signName}/${row.graha}`);
      assert.equal(row.favourable, R.FAVOURABLE[row.graha].houses.includes(row.house));
    }
    assert.equal(sign.favourable, sign.rows.filter(r => r.favourable).length);
    assert.equal(sign.disputedFavourable, sign.rows.filter(r => r.favourable && r.disputed).length);
  }
  // a concrete, independently checkable case: Sun in Sagittarius is the 9th
  // from Aries and therefore not in the Sun's favourable houses (3, 6, 10, 11)
  const aries = day.signs[0];
  const sun = aries.rows.find(r => r.graha === 'Sun');
  assert.equal(E.SIGNS[sun.sign].name, 'Sagittarius');
  assert.equal(sun.house, 9);
  assert.equal(sun.favourable, false);
});

test('rashifal: Sade Sati is a house, not a mood — and only three houses count', () => {
  for (const sign of day.signs) {
    const saturn = sign.rows.find(r => r.graha === 'Saturn');
    const expected = saturn.house === 12 ? 'rising' : saturn.house === 1 ? 'peak' : saturn.house === 2 ? 'setting' : null;
    assert.equal(sign.sadeSati, expected, sign.signName + ' (Saturn in the ' + saturn.house + 'th)');
    // exactly three signs can carry the flag, because Saturn is in one sign today
    assert.ok(/rising|peak|setting/.test(sign.tally) === !!expected);
  }
  assert.equal(day.signs.filter(s => s.sadeSati).length, 3, 'three signs share the transit');
});

test('rashifal: twelve distinct signs, ordinals, tallies and a stable hash', () => {
  assert.equal(day.signs.length, 12);
  assert.deepEqual(day.signs.map(s => s.signName), E.SIGNS.map(s => s.name));
  assert.equal(new Set(day.signs.map(s => s.favourable)).size > 1, true, 'the signs do not all read the same');
  for (const s of day.signs) {
    assert.match(s.tally, /^\d of 9 transits in the classically favourable houses/);
    assert.ok(s.signDeva && s.signDeva.length > 1);
  }
  assert.match(day.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(R.all(AT, { moonSign: 11 }).determinismHash, day.determinismHash, 'same day, same table');
  assert.notEqual(R.all(AT + 86400000, { moonSign: 11 }).determinismHash, day.determinismHash);
  // one sign's page agrees with the all-signs page
  const single = R.forSign(3, AT, { ayanamsa: 'Lahiri' });
  assert.equal(single.favourable, day.signs[3].favourable);
  assert.equal(single.sadeSati, day.signs[3].sadeSati);
});

test('rashifal: the page says what it is, and never what will happen', () => {
  const text = day.notes.join(' ') + ' ' + day.disclaimer;
  assert.match(text, /gochar/i);
  assert.match(text, /Phaladeepika/);
  assert.match(text, /disputed/);
  assert.match(text, /not a forecast|not prediction|classification, not/i);
  const flat = JSON.stringify(day).toLowerCase();
  for (const banned of ['you will', 'lucky number', 'lucky colour', 'lucky color', 'predicts that', 'guaranteed']) {
    assert.ok(!flat.includes(banned), 'no invented claim: ' + banned);
  }
});

test('rashifal 1.2: settled favourable keeps the disputed nodes out of the headline count', () => {
  for (const s of day.signs) {
    assert.equal(s.settledFavourable, s.rows.filter(r => r.favourable && !r.disputed).length, s.signName);
    assert.equal(s.settledFavourable + s.disputedFavourable, s.favourable, s.signName + ' adds up');
    assert.ok(s.settledFavourable <= 7, 'only seven settled grahas can be favourable');
  }
  const ov = R.overview(AT, { moonSign: 11 });
  assert.equal(ov.signs.length, 12);
  assert.deepEqual(ov.signs.map(s => s.signName), E.SIGNS.map(s => s.name), 'zodiac order, not a league table');
  assert.deepEqual(ov.signs.map(s => s.settledFavourable), day.signs.map(s => s.settledFavourable),
    'overview agrees with the full table');
  assert.equal(ov.signs.filter(s => s.sadeSati).length, 3, 'three signs carry Sade Sati today');
  assert.equal(ov.moonSign, 11);
  assert.match(ov.determinismHash, /^[0-9a-f]{8}$/);
});

test('rashifal 1.2: the share text names the basis, prints every row, and forecasts nothing', () => {
  const one = R.forSign(0, AT, { ayanamsa: 'Lahiri' });
  const text = R.shareText(one, { basis: 'Sun sign (as picked)' });
  assert.match(text, /Aries/);
  assert.match(text, /मेष/);
  assert.match(text, /Sun sign \(as picked\)/, 'a Sun-sign pick is labelled as one, never dressed as a Moon sign');
  assert.match(text, /Settled favourable: \d of 9/);
  assert.match(text, /disputed/);
  assert.match(text, /not a forecast/i);
  for (const g of R.GRAHAS) assert.ok(text.includes(g), 'row printed for ' + g);
  const flat = text.toLowerCase();
  for (const banned of ['you will', 'lucky number', 'lucky colour', 'guaranteed']) {
    assert.ok(!flat.includes(banned), 'no invented claim: ' + banned);
  }
  assert.throws(() => R.shareText(null, {}), /forSign/);
});
