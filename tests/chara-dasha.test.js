/**
 * Jaimini Chara Dasha tests. The K.N. Rao convention is pinned here: direction
 * from the 9th sign, years from the lord's sign minus one, 12 years when the
 * lord sits in its own sign, the co-lord rules, and twelve equal antardashas
 * per mahadasha. The exaltation adjustment is reported as not applied.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const CD = require('../www/js/chara-dasha.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330 };
const chart = E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, SAMPLE));
const birth = Date.parse('1996-05-14T01:05:00Z');

// a tiny fake chart so the rules can be checked by hand
function fake(lagna, placements) {
  const byName = {};
  for (const [name, sign] of Object.entries(placements)) {
    byName[name] = { sign, degreeInSign: 10 };
  }
  for (const n of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu']) {
    if (!byName[n]) byName[n] = { sign: 0, degreeInSign: 5 };
  }
  return { ascendantSign: lagna, byName };
}

test('chara dasha: forward for Aries/Taurus/Gemini/Libra/Scorpio/Sagittarius, backward otherwise', () => {
  assert.deepEqual(CD.FORWARD, [true, true, true, false, false, false, true, true, true, false, false, false]);
  // Lagna Aries: 9th sign is Sagittarius (forward group) → forward
  assert.equal(CD.sequence(fake(0, {})).direction, 'forward');
  // Lagna Taurus: 9th sign is Capricorn (backward group) → backward
  assert.equal(CD.sequence(fake(1, {})).direction, 'backward');
  const real = CD.sequence(chart);
  assert.equal(real.rows[0].sign, chart.ascendantSign, 'the first mahadasha is the Lagna sign');
});

test('chara dasha: a lord in its own sign gives 12 years', () => {
  // Aries is ruled by Mars; Mars in Aries
  const c = fake(0, { Mars: 0 });
  assert.equal(CD.signYears(c, 0).years, 12);
  assert.match(CD.signYears(c, 0).rule, /own sign/);
});

test('chara dasha: years are counted to the lord minus one, in the sign’s own direction', () => {
  // Aries (forward): lord Mars in Cancer (index 3): steps forward 3 → 3 years
  assert.equal(CD.signYears(fake(0, { Mars: 3 }), 0).years, 3);
  // Cancer (backward): lord Moon in Aries (index 0): backward steps from 3 to 0 = 3 → 3 years
  assert.equal(CD.signYears(fake(0, { Moon: 0 }), 3).years, 3);
  // Cancer (backward): lord Moon in Leo (index 4): backward steps from 3 to 4 = 11 → 11 years
  assert.equal(CD.signYears(fake(0, { Moon: 4 }), 3).years, 11);
});

test('chara dasha: Scorpio co-lords — the occupied one is counted to; both occupied gives 12', () => {
  // Scorpio (7, forward). Mars in Scorpio, Ketu not (Rahu elsewhere) → count to Mars, own sign → 12
  const a = fake(0, { Mars: 7, Rahu: 0 });
  assert.equal(CD.signYears(a, 7).years, 12);
  // Ketu occupies Scorpio (Rahu in Taurus 1), Mars in Aries (0): count to Ketu (sign 7) from 7 → own sign? Ketu is the occupant → 12
  const b = fake(0, { Mars: 0, Rahu: 1 });
  assert.equal(CD.signYears(b, 7).years, 12, 'Ketu occupies Scorpio: its own sign gives 12');
  // Both occupy: Mars in Scorpio, Rahu in Taurus gives Ketu in Scorpio (7) → both → 12
  const both = fake(0, { Mars: 7, Rahu: 1 });
  assert.equal(CD.signYears(both, 7).years, 12);
});

test('chara dasha: Aquarius co-lords — neither occupies, the lord with more companions is chosen', () => {
  // Aquarius (10, backward). Saturn in Leo (4), Rahu in Virgo (5) with one companion (Moon), Ketu goes to Pisces (11)
  const c = fake(0, { Saturn: 4, Rahu: 5, Moon: 5, Sun: 4, Mars: 4 });
  const y = CD.signYears(c, 10);
  // Saturn has companions Sun and Mars in Leo (2). Rahu: Moon in Virgo plus Ketu not counted → 1 companion.
  assert.equal(y.lord, 'Saturn');
  assert.match(y.rule, /more companions/);
});

test('chara dasha: the full cycle sums to the sum of the sign years and antardashas fill each mahadasha', () => {
  const cycle = CD.compute(chart, birth);
  assert.equal(cycle.mahadashas.length, 12);
  assert.equal(cycle.exaltationAdjustment, 'not applied', 'the recension adjustment is disclosed, not applied');
  const sum = cycle.mahadashas.reduce((a, m) => a + m.years, 0);
  assert.equal(cycle.totalYears, sum);
  for (const md of cycle.mahadashas) {
    assert.equal(md.antardashas.length, 12);
    assert.equal(md.antardashas[11].sign, md.sign, 'the antardashas end on the mahadasha sign');
    assert.equal(md.antardashas[0].sign, mod(md.sign + (cycle.direction === 'forward' ? 1 : -1)), 'and start from the sign after it');
    const last = md.antardashas[11];
    assert.ok(Math.abs(last.end - md.end) < 1000, 'the antardashas fill the mahadasha exactly');
  }
  // the mahadashas run back to back from birth
  for (let i = 1; i < cycle.mahadashas.length; i++) {
    assert.equal(cycle.mahadashas[i].start, cycle.mahadashas[i - 1].end);
  }
  assert.equal(cycle.mahadashas[0].start, birth);
});

function mod(n) { return ((n % 12) + 12) % 12; }

test('chara dasha: the running period is found by instant, and the hash is deterministic', () => {
  const cycle = CD.compute(chart, birth);
  const now = cycle.mahadashas[2].antardashas[5].start + 1000;
  const r = CD.at(cycle, now);
  assert.equal(r.mahadasha, cycle.mahadashas[2]);
  assert.equal(r.antardasha, cycle.mahadashas[2].antardashas[5]);
  assert.equal(CD.at(cycle, birth - 1), null, 'nothing before birth');
  assert.equal(CD.compute(chart, birth).determinismHash, cycle.determinismHash);
  assert.notEqual(CD.compute(chart, birth + 86400000).determinismHash, cycle.determinismHash);
});

test('chara dasha: refuses a missing chart', () => {
  assert.throws(() => CD.compute(null, birth));
});
