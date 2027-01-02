/**
 * Sudarshana Chakra tests. The three rings start on the 1st house and run
 * through the same twelve signs; the three-ring reading is applicable only
 * when Lagna, Moon and Sun fall in three different signs; the annual dasha
 * moves one house a year from the birth date, and the months move through the
 * twelve houses from that year's house.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const CD = require('../www/js/chara-dasha.js');
const S = require('../www/js/sudarshana.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330 };
const chart = E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, SAMPLE));
const birth = Date.parse('1996-05-14T01:05:00Z');

function fake(lagna, moon, sun, extra) {
  // unlisted grahas sit in Aquarius (10): no special aspect of theirs reaches
  // Aries, Cancer or Libra, so the fixtures only show what each test places
  const far = { sign: 10, degreeInSign: 5 };
  const byName = {
    Sun: { sign: sun, degreeInSign: 10 },
    Moon: { sign: moon, degreeInSign: 10 },
    Mars: far, Mercury: far, Jupiter: far, Venus: far, Saturn: far, Rahu: far
  };
  Object.assign(byName, extra || {});
  return { ascendantSign: lagna, byName };
}

test('sudarshana: the three rings align on the 1st house and run through twelve signs', () => {
  const rows = S.rings(chart);
  assert.equal(rows.length, 12);
  const r = S.references(chart);
  assert.equal(rows[0].lagnaIndex, r.lagna);
  assert.equal(rows[0].moonIndex, r.moon);
  assert.equal(rows[0].sunIndex, r.sun);
  assert.equal(rows[11].lagnaIndex, (r.lagna + 11) % 12);
  assert.equal(new Set(rows.map(x => x.lagnaIndex)).size, 12, 'every sign once in each ring');
});

test('sudarshana: the three-ring reading is applicable only for three distinct signs', () => {
  assert.equal(S.applicability(fake(0, 4, 8)).applies, true);
  assert.equal(S.applicability(fake(0, 0, 8)).applies, false, 'Lagna and Moon share Aries');
  assert.equal(S.applicability(fake(0, 4, 4)).applies, false, 'Moon and Sun share a sign');
  assert.match(S.applicability(fake(0, 0, 8)).note, /does not apply/);
  assert.equal(S.chakra(fake(0, 0, 8)).applicability.applies, false, 'the card still shows the rings');
});

test('sudarshana: a sign with benefic occupants is supportive, with malefic testing, tied is mixed', () => {
  // the Moon sits in Leo here so it does not count in Cancer
  // Cancer (3): Jupiter there and Saturn there → one benefic, one malefic → mixed
  const mixed = fake(0, 4, 8, { Jupiter: { sign: 3, degreeInSign: 5 }, Saturn: { sign: 3, degreeInSign: 5 } });
  assert.equal(S.judgeSign(mixed, 3).verdict, 'mixed');
  // Cancer (3): Venus there alone → supportive
  const good = fake(0, 4, 8, { Venus: { sign: 3, degreeInSign: 5 } });
  assert.equal(S.judgeSign(good, 3).verdict, 'supportive');
  // Cancer (3): Mars there alone → testing
  const bad = fake(0, 4, 8, { Mars: { sign: 3, degreeInSign: 5 } });
  assert.equal(S.judgeSign(bad, 3).verdict, 'testing');
});

test('sudarshana: a special aspect counts — Saturn aspects the 3rd and 10th from itself', () => {
  // Saturn in Aries (0): offsets 2, 6, 9 → Gemini (2), Libra (6), Capricorn (9)
  const c = fake(0, 3, 8, { Saturn: { sign: 0, degreeInSign: 5 } });
  const inf = S.influences(c, 2).map(x => x.graha);
  assert.ok(inf.includes('Saturn'), 'Saturn aspects Gemini from Aries (3rd)');
  assert.ok(!S.influences(c, 1).map(x => x.graha).includes('Saturn'), 'not Taurus');
});

test('sudarshana: an empty, unaspected sign is read by its lord, and says so', () => {
  const c = fake(0, 4, 8, {});
  const empties = [];
  for (let sign = 0; sign < 12; sign++) {
    const j = S.judgeSign(c, sign);
    if (j.basis === 'lord') empties.push({ sign, j });
  }
  assert.ok(empties.length > 0, 'the fixture leaves at least one sign with no influence');
  for (const { j } of empties) {
    const nature = S.BENEFIC[j.lord] ? 'supportive' : S.MALEFIC[j.lord] ? 'testing' : 'mixed';
    assert.equal(j.verdict, nature, 'the verdict follows the lord: ' + j.lord);
    assert.equal(j.influences.length, 0);
  }
});

test('sudarshana: the annual dasha moves one house a year, from the birth date', () => {
  const r = S.references(chart);
  const y0 = S.dashaAt(chart, birth, birth + 1000);
  assert.equal(y0.age, 0);
  assert.equal(y0.lagna.yearHouse, 1);
  assert.equal(y0.lagna.yearSign, SIGN_OF(r.lagna));
  const y5 = S.dashaAt(chart, birth, birth + 5 * CD.YEAR_MS + 1000);
  assert.equal(y5.age, 5);
  assert.equal(y5.lagna.yearHouse, 6);
  assert.equal(y5.moon.yearHouse, 6);
  assert.equal(y5.sun.yearSign, SIGN_OF((r.sun + 5) % 12));
  // cycles every twelve years
  const y12 = S.dashaAt(chart, birth, birth + 12 * CD.YEAR_MS + 1000);
  assert.equal(y12.lagna.yearHouse, 1);
  assert.equal(S.dashaAt(chart, birth, birth - 5), null, 'nothing before birth');
});

test('sudarshana: months are antardashas that walk the twelve houses from the year house', () => {
  const r = S.references(chart);
  const t = birth + 3 * CD.YEAR_MS + (5.5 / 12) * CD.YEAR_MS;
  const d = S.dashaAt(chart, birth, t);
  assert.equal(d.age, 3);
  assert.equal(d.monthIndex, 6);
  // year house 4 (index 3), month 6 (offset 5) → house index 8 → house 9
  assert.equal(d.lagna.monthHouse, 9);
  assert.equal(d.lagna.monthSign, SIGN_OF((r.lagna + 8) % 12));
});

test('sudarshana: the chakra hash is deterministic and changes with the chart', () => {
  const a = S.chakra(chart).determinismHash;
  assert.equal(S.chakra(chart).determinismHash, a);
  assert.notEqual(S.chakra(fake(0, 4, 8)).determinismHash, S.chakra(fake(1, 4, 8)).determinismHash);
});

function SIGN_OF(i) { return CD.SIGN_NAMES[i]; }
