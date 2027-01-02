/* Janma-naam: the 108 naming syllables, the janma-pada rule, verdicts. */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const NAM = require('../www/js/naming.js');

const SAMPLE = { name: 'Aarav', birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
const DAY = 86400000;

// Minimal chart-shaped object: forChart/checkName read only these fields.
function fakeChart(nakIndex, pada, signIndex, signName) {
  return {
    moonNakshatra: { index: nakIndex, name: NAM.NAK_NAMES[nakIndex], lord: 'Test', pada },
    byName: { Moon: { sign: signIndex, signName } }
  };
}
// Rohini (idx 3), pada 2 = "va", Moon in Taurus (sign 1).
const ROHINI2 = fakeChart(3, 2, 1, 'Taurus');

test('naming: the table is the ephemeris nakshatra order, 27 x 4 = 108', () => {
  assert.deepEqual(NAM.NAK_NAMES, E.NAKSHATRAS.map(n => n[0]));
  const table = NAM.table();
  assert.equal(table.length, 27);
  let cells = 0;
  for (const row of table) {
    assert.equal(row.syllables.length, 4, row.nakshatra);
    for (const s of row.syllables) { assert.ok(s.roman && s.deva, row.nakshatra); cells++; }
  }
  assert.equal(cells, 108);
});

test('naming: forChart reads the janma nakshatra, pada and birth syllable off a real chart', () => {
  const chart = E.buildChart(SAMPLE);
  const f = NAM.forChart(chart);
  // 14 May 1996 06:35 Bhubaneswar: Moon in Revati pada 1, Pisces.
  assert.equal(f.nakshatra, chart.moonNakshatra.name);
  assert.equal(f.pada, chart.moonNakshatra.pada);
  assert.equal(f.nakshatraIndex, chart.moonNakshatra.index);
  assert.equal(f.birthSyllable.roman, NAM.SYLLABLES[f.nakshatraIndex].roman[f.pada - 1]);
  assert.equal(f.syllables.filter(x => x.isBirth).length, 1);
  assert.equal(f.moonSign, chart.byName.Moon.signName);
  assert.equal(f.determinismHash, NAM.hash(f.nakshatraIndex + ':' + f.pada + ':' + f.birthSyllable.roman));
  assert.equal(NAM.forChart(chart).determinismHash, f.determinismHash, 'deterministic');
  assert.throws(() => NAM.forChart({}), /built chart/);
});

test('naming: verdict janma-pada when the name starts with the birth syllable', () => {
  const out = NAM.checkName('Varun', ROHINI2);
  assert.equal(out.verdict, 'janma-pada');
  assert.equal(out.syllable, 'va');
});

test('naming: verdict same-nakshatra for another pada of the janma nakshatra', () => {
  const out = NAM.checkName('Omkar', ROHINI2);
  assert.equal(out.syllable, 'o');
  assert.equal(out.verdict, 'same-nakshatra');
});

test('naming: verdict same-rashi for a syllable in the Moon sign but another nakshatra', () => {
  // Krittika pada 4 ("e") sits in Taurus, Rohini's sign.
  assert.equal(NAM.signOfPada(2, 4), 1);
  const out = NAM.checkName('Esha', ROHINI2);
  assert.equal(out.syllable, 'e');
  assert.equal(out.verdict, 'same-rashi');
});

test('naming: verdict other-nakshatra is a spelling fact, not a warning', () => {
  const out = NAM.checkName('Advait', ROHINI2); // Krittika pada 1, Aries
  assert.equal(out.verdict, 'other-nakshatra');
  assert.match(out.note, /spelling fact, not a warning/);
});

test('naming: Devanagari names are read by their first akshara', () => {
  const out = NAM.checkName('वरुण', ROHINI2);
  assert.equal(out.script, 'deva');
  assert.equal(out.syllable, 'वा');
  assert.equal(out.verdict, 'janma-pada');
});

test('naming: roman spellings fold (ee~i, oo~u, aa~a, w~v) and the fold is the stated one', () => {
  assert.equal(NAM.firstSyllableRoman('Eecha').syllable, 'i');
  assert.equal(NAM.firstSyllableRoman('Uday').syllable, 'u');       // oo-fold sibling
  assert.equal(NAM.firstSyllableRoman('Aarav').syllable, 'a');      // aa -> a
  assert.equal(NAM.firstSyllableRoman('Wani').syllable, 'va');      // w -> v, Rohini pada 2
  assert.equal(NAM.firstSyllableRoman('Himanshu').syllable, 'he');  // stated hi~he alias
  assert.equal(NAM.FOLD('eecha'), 'icha');
});

test('naming: a first syllable outside the table, and an uncovered script, are unknown — never guessed', () => {
  const z = NAM.checkName('Zara', ROHINI2);
  assert.equal(z.syllable, null);
  assert.equal(z.verdict, 'unknown');
  const odia = NAM.checkName('ଅରୁଣ', ROHINI2);
  assert.equal(odia.script, 'other');
  assert.equal(odia.verdict, 'unknown');
  assert.match(odia.note, /Transliterate/);
});

test('naming: duplicate syllables in the printed tradition stay duplicates', () => {
  // Uttara Phalguni pada 1 ("te", टे) and pada 3 ("te", ते) share a roman
  // syllable; both must be reported, neither tidied away.
  const m = NAM.romanMatches('te');
  assert.ok(m.some(x => x.nakshatra === 'Uttara Phalguni' && x.pada === 1));
  assert.ok(m.some(x => x.nakshatra === 'Uttara Phalguni' && x.pada === 3));
});

test('naming: the full check adds the numerology cross-check against the real chart', () => {
  const chart = E.buildChart(SAMPLE);
  const out = NAM.checkNameFull('Aarav', chart);
  assert.equal(out.verdict, 'other-nakshatra');
  assert.ok(out.numerology, 'roman name gets a number');
  assert.equal(out.numerology.graha, 'Ketu'); // Pythagorean 7, printed working in numerology.js
  assert.match(out.numerology.chartLine, /house/);
  assert.equal(out.determinismHash, NAM.checkNameFull('Aarav', chart).determinismHash, 'deterministic');
  // Devanagari spelling: no invented transliteration, no number.
  assert.equal(NAM.checkNameFull('आरव', chart).numerology, null);
});

test('naming: every printed syllable round-trips through its own matcher', () => {
  for (const row of NAM.table()) {
    for (const s of row.syllables) {
      assert.ok(NAM.romanMatches(NAM.FOLD(s.roman) === s.roman ? s.roman : s.roman).length >= 1, s.roman);
      assert.ok(NAM.devaMatches(s.deva).length >= 1, s.deva);
    }
  }
});
