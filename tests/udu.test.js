/**
 * Udu (nakshatra) dasha tests — the conditional pair, Ashtottari and
 * Shodashottari. Fixed by the tradition: the 108/116-year totals, the
 * nakshatra-to-lord groups, and the proportional balance at birth.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const U = require('../www/js/udu.js');

const SAMPLE = { birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330 };
const chart = E.buildChart(Object.assign({ ayanamsa: 'Lahiri' }, SAMPLE));
const NOW = Date.UTC(2026, 11, 31);
const close = (a, b, eps, label) => assert.ok(Math.abs(a - b) <= eps, `${label}: got ${a}, want ${b}`);

test('udu: the two schemes total 108 and 116 years', () => {
  const sum = y => Object.values(y).reduce((s, v) => s + v, 0);
  assert.equal(sum(U.ASHTOTTARI.years), 108);
  assert.equal(sum(U.SHODASHOTTARI.years), 116);
  assert.equal(U.ASHTOTTARI.order.length, 8);
  assert.equal(U.SHODASHOTTARI.order.length, 8);
  assert.ok(!U.ASHTOTTARI.order.includes('Ketu'), 'Ashtottari has no Ketu');
  assert.ok(!U.SHODASHOTTARI.order.includes('Rahu'), 'Shodashottari has no Rahu');
  assert.deepEqual(U.ASHTOTTARI.order, ['Sun', 'Moon', 'Mars', 'Mercury', 'Saturn', 'Jupiter', 'Rahu', 'Venus']);
  assert.deepEqual(U.SHODASHOTTARI.order, ['Sun', 'Mars', 'Jupiter', 'Saturn', 'Ketu', 'Moon', 'Mercury', 'Venus']);
});

test('udu: Ashtottari groups the 24 nakshatras it uses, three per graha', () => {
  const used = new Set();
  for (const [lord, list] of Object.entries(U.ASHTOTTARI.groups)) {
    assert.equal(list.length, 3, lord + ' rules three nakshatras');
    for (const n of list) {
      assert.ok(!used.has(n), 'nakshatra ' + n + ' appears once');
      used.add(n);
      assert.equal(U.ashtottariLord(n), lord);
    }
  }
  assert.equal(used.size, 24);
  // Ashwini, Magha and Mula are outside the scheme
  for (const n of [0, 9, 18]) {
    assert.equal(U.ashtottariLord(n), null);
    assert.ok(U.ASHTOTTARI.excludedNakshatras.includes(n));
  }
  assert.equal(U.ashtottariLord(1), 'Venus', 'Bharani');
  assert.equal(U.ashtottariLord(5), 'Rahu', 'Ardra');
  assert.equal(U.ashtottariLord(26), 'Mercury', 'Revati');
});

test('udu: Shodashottari is counted from Pushya', () => {
  assert.equal(U.shodashottariLord(7), 'Sun', 'Pushya opens with the Sun');
  assert.equal(U.shodashottariLord(8), 'Mars', 'Ashlesha is the second from Pushya');
  assert.equal(U.shodashottariLord(9), 'Jupiter');
  assert.equal(U.shodashottariLord(10), 'Saturn', 'Anuradha is 4th from Pushya');
  assert.equal(U.shodashottariLord(26), 'Saturn', 'Revati is 20th from Pushya: 20 mod 8 = 4');
  // every nakshatra maps to one of the eight lords
  for (let n = 0; n < 27; n++) assert.ok(U.SHODASHOTTARI.order.includes(U.shodashottariLord(n)));
});

test('udu: the balance at birth is the unexpired part of the nakshatra', () => {
  // Moon at the very start of Ashwini: the full 7 years of Ketu remain
  const start = 0.0001;
  close(U.elapsedFraction(start), 0, 0.001, 'start of a nakshatra');
  close(U.elapsedFraction(360 / 27 - 0.0001), 1, 0.001, 'end of a nakshatra');
  assert.equal(U.nakshatraIndex(0.1), 0);
  assert.equal(U.nakshatraIndex(13.4), 1);
  assert.equal(U.nakshatraIndex(359.9), 26);
});

test('udu: periods run from birth, are contiguous, and cover a full cycle', () => {
  const u = U.compute(chart, NOW);
  const a = u.ashtottari;
  assert.equal(a.periods[0].start, chart.utcMs, 'the first period starts at birth');
  close(a.periods[0].years, a.balanceYears, 1e-9, 'the first period is the balance');
  for (let i = 1; i < a.periods.length; i++) {
    assert.equal(a.periods[i].start, a.periods[i - 1].end, 'no gaps');
    assert.equal(a.periods[i].years, U.ASHTOTTARI.years[a.periods[i].lord], 'full periods after the first');
  }
  // one full cycle of the eight lords equals 108 years of elapsed time. The
  // first period is a balance, so the cycle is measured from the second period
  // to the first repetition of its lord.
  assert.equal(a.periods[9].lord, a.periods[1].lord, 'the sequence repeats after eight lords');
  const span = (a.periods[9].start - a.periods[1].start) / (365.2425 * 86400000);
  close(span, 108, 1e-6, 'Ashtottari cycle');
  const s = u.shodashottari;
  assert.equal(s.periods[0].start, chart.utcMs);
  for (let i = 1; i < s.periods.length; i++) assert.equal(s.periods[i].start, s.periods[i - 1].end);
});

test('udu: the sample chart lands on its known Ashtottari and Shodashottari', () => {
  const u = U.compute(chart, NOW);
  assert.equal(u.moonNakshatra, 'Revati');
  assert.equal(u.ashtottari.startLord, 'Mercury');
  close(u.ashtottari.balanceYears, 14.6615, 0.001, 'Ashtottari balance');
  assert.equal(u.ashtottari.verdict.key, 'applies');
  assert.deepEqual(u.ashtottari.tests.map(t => t.met), [true, true]);
  assert.equal(u.ashtottari.current.lord, 'Jupiter', 'Ashtottari mahadasha in 2026');
  assert.equal(u.ashtottari.current.antara.lord, 'Venus');
  assert.equal(u.shodashottari.startLord, 'Saturn');
  close(u.shodashottari.balanceYears, 12.0742, 0.001, 'Shodashottari balance');
  assert.equal(u.shodashottari.verdict.key, 'no');
  assert.equal(u.determinismHash, 'd136937d');
  assert.deepEqual(u.applicable, ['Ashtottari']);
});

test('udu: eligibility is tested item by item, not collapsed', () => {
  const u = U.compute(chart, NOW);
  for (const d of [u.ashtottari, u.shodashottari]) {
    assert.equal(d.tests.length, 2);
    for (const t of d.tests) {
      assert.equal(typeof t.met, 'boolean');
      assert.ok(t.label.length > 10, 'a test says what it tests');
      assert.ok(t.detail.length > 5, 'and prints the fact that decided it');
    }
  }
  // the positional test is 4 from the lagna lord here, and Rahu is not in the lagna
  assert.ok(/4 from the lagna lord/.test(u.ashtottari.tests[0].detail));
  // a synthetic day-of-Krishna birth meets the second Ashtottari test
  assert.equal(U.ashtottariTests(chart, { isDay: true, paksha: 'Krishna' })[1].met, true);
  assert.equal(U.ashtottariTests(chart, { isDay: true, paksha: 'Shukla' })[1].met, false);
  assert.equal(U.ashtottariTests(chart, { isDay: false, paksha: 'Shukla' })[1].met, true);
  // Shodashottari's two tests are mutually exclusive by construction
  const s = U.shodashottariTests(chart, { isDay: true, paksha: 'Krishna' });
  assert.equal(s.length, 2);
  assert.equal(U.verdictOf([{ met: true }, { met: true }]).key, 'applies');
  assert.equal(U.verdictOf([{ met: true }, { met: false }]).key, 'partial');
  assert.equal(U.verdictOf([{ met: false }, { met: false }]).key, 'no');
});

test('udu: deterministic and explained', () => {
  const a = U.compute(chart, NOW), b = U.compute(chart, NOW);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.ashtottari.periods.map(p => p.lord), b.ashtottari.periods.map(p => p.lord));
  const joined = U.NOTES.join(' ');
  assert.match(joined, /disputed/i);
  assert.match(joined, /Krittikadi/);
  assert.match(joined, /Vimshottari/);
});
