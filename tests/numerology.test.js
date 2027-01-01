/**
 * Numerology tests. The whole claim of this module is that the arithmetic is
 * checkable, so the tests check it by hand: known letter values, known totals,
 * masters kept rather than hidden, and the chart cross-check reading the real
 * chart rather than a description of one.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../www/js/numerology.js');

test('numerology: the two letter tables are the classical ones', () => {
  assert.equal(Object.keys(N.PYTHAGOREAN).length, 26);
  assert.equal(Object.keys(N.CHALDEAN).length, 26);
  // Pythagorean cycles 1-9 three times, ending on 8 at Z
  for (const [i, ch] of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c, i) => [i, c])) {
    assert.equal(N.PYTHAGOREAN[ch], (i % 9) + 1, ch + ' pythagorean');
  }
  // Chaldean never assigns 9 to a letter — that is the defining rule
  assert.equal(Object.values(N.CHALDEAN).includes(9), false);
  // spot checks straight out of the Chaldean table
  assert.equal(N.CHALDEAN.F, 8);
  assert.equal(N.CHALDEAN.O, 7);
  assert.equal(N.CHALDEAN.U, 6);
  assert.equal(N.CHALDEAN.Z, 7);
});

test('numerology: reduction keeps its working, and masters are shown not swallowed', () => {
  assert.deepEqual(N.reduce(14).steps, [14, 5]);
  assert.equal(N.reduce(14).value, 5);
  assert.equal(N.reduce(9).value, 9, 'a single digit is already reduced');
  const master = N.reduce(29);                       // 29 -> 11 -> 2
  assert.deepEqual(master.steps, [29, 11, 2]);
  assert.equal(master.value, 2);
  assert.equal(master.master, 11);
  assert.equal(N.reduce(38).master, 11);             // 38 -> 11 -> 2
  assert.equal(N.reduce(1989).master, null, '1989 -> 27 -> 9 has no master in the chain');
  assert.equal(N.digitSum(1996), 25);
  assert.equal(N.digitSum(0), 0);
});

test('numerology: birth and destiny numbers, worked by hand', () => {
  const b = N.birth(14);
  assert.equal(b.total, 14);
  assert.equal(b.value, 5);
  assert.equal(b.graha, 'Mercury');
  assert.equal(b.weekday, 'Wednesday');
  assert.equal(N.birth(29).display, '11/2', 'a master is displayed as both');
  assert.equal(N.birth(29).value, 2);
  assert.equal(N.birth(1).graha, 'Sun');
  assert.equal(N.birth(8).graha, 'Saturn');
  assert.equal(N.birth(9).graha, 'Mars');

  // 1996-05-14: 1+9+9+6 = 25, 0+5 = 5, 1+4 = 5, total 35 -> 8
  const d = N.destiny('1996-05-14');
  assert.equal(d.total, 35);
  assert.equal(d.value, 8);
  assert.equal(d.graha, 'Saturn');
  assert.match(d.raw, /25 \+ 5 \+ 5/);
  assert.equal(N.destiny('1996'), null, 'an incomplete date is refused, not guessed');
});

test('numerology: a name total is checkable letter by letter', () => {
  // AMAR: A=1 M=4 A=1 R=9 = 15 -> 6
  const p = N.name('Amar');
  assert.equal(p.clean, 'AMAR');
  assert.equal(p.pythagorean.total, 15);
  assert.equal(p.pythagorean.value, 6);
  assert.deepEqual(p.pythagorean.letters.map(l => l.value), [1, 4, 1, 9]);
  // vowels A + A = 2, consonants M + R = 13 -> 4
  assert.equal(p.soulUrge.value, 2);
  assert.equal(p.personality.value, 4);
  // Chaldean agrees on the total here: A1 M4 A1 R2 = 8
  assert.equal(p.chaldean.total, 8);
  assert.equal(p.chaldean.value, 8);
  assert.equal(p.agree, false, 'the two tables disagree, and both are kept');
  // punctuation and spacing do not change the total
  assert.equal(N.name('  Amar! ').pythagorean.total, 15);
  // a name in another script is refused rather than transliterated
  const deva = N.name('अमर');
  assert.equal(deva.empty, true);
  assert.match(deva.note, /Latin/);
  assert.equal(N.name('').empty, true);
});

test('numerology: the cross-check reads the real chart, and the whole is deterministic', () => {
  const E = require('../www/js/ephemeris.js');
  const profile = {
    name: 'Amar', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
    latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
  };
  const chart = E.buildChart(profile);
  const r = N.full(profile, chart);
  assert.equal(r.birth.value, 5);
  assert.equal(r.destiny.value, 8);
  assert.equal(r.checks.length, 3, 'one check per number');
  for (const chk of r.checks) {
    const planet = chart.byName[chk.graha];
    assert.equal(chk.house, planet.house, chk.graha + ' uses the chart house');
    assert.equal(chk.signName, planet.signName);
    assert.match(chk.line, new RegExp(chk.graha + ' is in the \\d+'));
    assert.match(chk.line, /house from your Lagna/);
  }
  // Mercury really is in the 1st for this chart — the card must not invent it
  assert.equal(r.checks[0].graha, 'Mercury');
  assert.equal(r.checks[0].house, chart.byName.Mercury.house);
  assert.match(r.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(N.full(profile, chart).determinismHash, r.determinismHash);
  // same numbers, different spelling -> different hash
  assert.notEqual(N.full(Object.assign({}, profile, { name: 'Amar Kumar' }), chart).determinismHash, r.determinismHash);
  // and no number in the payload is prose about the future
  const text = JSON.stringify(r).toLowerCase();
  for (const banned of ['you will', 'lucky', 'predicts that', 'guaranteed']) {
    assert.equal(text.includes(banned), false, 'banned phrase: ' + banned);
  }
});
