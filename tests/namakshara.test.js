/**
 * Name-syllable (janma-akshara) tests. The table is classical data other
 * apps print as paragraphs; here it is asserted as 108 rows that must tile
 * the zodiac exactly, agree with the ephemeris nakshatra/pada arithmetic,
 * and report every candidate a spelling allows instead of forcing one.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../www/js/namakshara.js');
const E = require('../www/js/ephemeris.js');

const SAMPLE = {
  birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245,
  utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(SAMPLE, Date.UTC(1996, 4, 14, 0, 35));

test('namakshara: 108 padas, four per nakshatra, each with deva and latin syllables', () => {
  assert.equal(N.TABLE.length, 108);
  for (let i = 0; i < 27; i++) {
    const rows = N.byNakshatra(i);
    assert.equal(rows.length, 4, E.NAKSHATRAS[i][0]);
    rows.forEach((r, p) => {
      assert.equal(r.nakshatra, E.NAKSHATRAS[i][0]);
      assert.equal(r.pada, p + 1);
      assert.ok(r.deva && r.latin, r.nakshatra + ' pada ' + (p + 1));
      assert.equal(r.index, i * 4 + p);
      assert.ok(Array.isArray(r.aliases));
    });
  }
  assert.match(N.TABLE_HASH, /^[0-9a-f]{8}$/);
  assert.throws(() => N.byNakshatra(27), /0\.\.26/);
});

test('namakshara: every pada tiles the ephemeris nakshatra, pada and sign at its midpoint', () => {
  for (const r of N.TABLE) {
    const mid = r.longitudeStart + 360 / 108 / 2;
    const nak = E.nakshatraFor(mid);
    assert.equal(nak.index, r.nakshatraIndex, r.nakshatra + ' pada ' + r.pada);
    assert.equal(nak.pada, r.pada, r.nakshatra + ' pada ' + r.pada);
    assert.equal(Math.floor(mid / 30) % 12, r.sign, r.nakshatra + ' pada ' + r.pada + ' sign');
    assert.equal(r.signName, E.SIGNS[r.sign].name);
    assert.equal(r.signLord, E.SIGNS[r.sign].lord);
  }
  // Boundary padas open the sign they begin in, not the one ending there.
  assert.equal(N.TABLE[8].signName, 'Aries', 'Krittika pada 1 (A) is Aries');
  assert.equal(N.TABLE[9].signName, 'Taurus', 'Krittika pada 2 opens Taurus');
  assert.equal(N.TABLE[63].signName, 'Scorpio', 'Vishakha pada 4 (To) is Scorpio');
  assert.equal(N.TABLE[104].latin, 'De', 'Revati pada 1');
  assert.equal(N.TABLE[107].latin, 'Chi', 'Revati pada 4');
});

test('namakshara: forLongitude and forMoon agree with the chart Moon', () => {
  assert.equal(N.forLongitude(0).latin, 'Chu');
  assert.equal(N.forLongitude(359.99).latin, 'Chi');
  assert.throws(() => N.forLongitude(NaN), /finite/);
  // the sample chart's Moon is Revati pada 1, Pisces — its syllable is De
  assert.deepEqual([chart.moonNakshatra.name, chart.moonNakshatra.pada], ['Revati', 1]);
  const byChart = N.forMoon(chart);
  assert.deepEqual([byChart.latin, byChart.deva, byChart.signName], ['De', 'दे', 'Pisces']);
  assert.equal(N.forMoon(chart.moonNakshatra).index, byChart.index);
  assert.equal(N.forMoon(chart.byName.Moon).index, byChart.index);
  assert.throws(() => N.forMoon({}), /forMoon/);
});

test('namakshara: exact lookup resolves a name to its pada, longest syllable first', () => {
  const one = name => N.lookupName(name).matches;
  assert.deepEqual(one('Charu').map(m => [m.nakshatra, m.pada]), [['Revati', 3]]);
  assert.deepEqual(one('Vaibhav').map(m => [m.nakshatra, m.pada]), [['Rohini', 2]]);
  assert.deepEqual(one('Leela').map(m => [m.nakshatra, m.pada]), [['Bharani', 3]]);
  assert.deepEqual(one('Aarav').map(m => [m.nakshatra, m.pada]), [['Krittika', 1]]);
  assert.equal(N.lookupName('Charu').tier, 'exact');
  // diacritics are stripped, not treated as different letters
  assert.deepEqual(one('Rādhā').map(m => [m.nakshatra, m.pada]), [['Chitra', 3]]);
  assert.equal(N.lookupName('charu').key, 'charu');
});

test('namakshara: ambiguous spellings list every candidate instead of forcing one', () => {
  // 'Ta' is Purva Phalguni pada 2 and Swati pada 4
  assert.deepEqual(N.lookupName('Tara').matches.map(m => m.nakshatra + ' ' + m.pada),
    ['Purva Phalguni 2', 'Swati 4']);
  // roman 'Dha' is two different Devanagari syllables in Purva Ashadha
  const dha = N.lookupName('Dhanush').matches;
  assert.deepEqual(dha.map(m => m.pada), [2, 4]);
  assert.deepEqual(dha.map(m => m.deva), ['धा', 'ढा'], 'ध versus ढ, kept distinct');
  assert.notEqual(dha[0].deva, dha[1].deva);
  // 'Na' exists in Hasta, Anuradha (canonical) and Ardra / Uttara Bhadrapada (alias)
  const naomi = N.lookupName('Naomi').matches.map(m => m.nakshatra + ' ' + m.pada);
  assert.ok(naomi.includes('Hasta 3') && naomi.includes('Anuradha 1'), naomi.join(', '));
});

test('namakshara: regional aliases match as labelled variants, and can win on length', () => {
  // 'Bi' is not canonical (Rohini 3 is Vi); the Bengali spelling is an alias
  const bina = N.lookupName('Bina');
  assert.equal(bina.tier, 'alias');
  assert.deepEqual(bina.matches.map(m => [m.nakshatra, m.pada]), [['Rohini', 3]]);
  assert.match(bina.note, /regional/);
  // 'Bhee' (Mula 4, alias) is longer than canonical 'Bhe' (Uttara Ashadha 1)
  const bheema = N.lookupName('Bheema');
  assert.deepEqual(bheema.matches.map(m => [m.nakshatra, m.pada]), [['Mula', 4]]);
  // 'Ji' is canonical for Uttara Ashadha 4 and an alias for Shravana 1: both listed
  assert.deepEqual(N.lookupName('Jiya').matches.map(m => m.nakshatra + ' ' + m.pada).sort(),
    ['Shravana 1', 'Uttara Ashadha 4']);
});

test('namakshara: Devanagari names match the Devanagari column', () => {
  assert.deepEqual(N.lookupName('चारु').matches.map(m => m.nakshatra + ' ' + m.pada), ['Revati 3']);
  assert.deepEqual(N.lookupName('चूड़ामणि').matches.map(m => m.nakshatra + ' ' + m.pada), ['Ashwini 1']);
  assert.equal(N.lookupName('चारु').script, 'devanagari');
});

test('namakshara: names with no classical syllable, and empty input, say so plainly', () => {
  for (const name of ['Xavier', 'Krishna']) {
    const r = N.lookupName(name);
    assert.equal(r.tier, 'none', name);
    assert.deepEqual(r.matches, []);
    assert.match(r.note, /no classical name syllable/i);
  }
  const empty = N.lookupName('   ');
  assert.equal(empty.tier, 'none');
  assert.match(empty.note, /Enter a name/);
  const short = N.lookupName('Z');
  assert.equal(short.tier, 'none');
  assert.match(short.note, /cannot settle|no classical/i);
});

test('namakshara: checking a name against the birth Moon uses the chart pada', () => {
  const deepa = N.checkNameForMoon(chart, 'Deepa'); // De = Revati pada 1, the sample Moon
  assert.equal(deepa.matchesBirthPada, true);
  assert.equal(deepa.expected.latin, 'De');
  // 'De' is also Ashlesha pada 3 (Cancer), so the name is genuinely
  // ambiguous: sameSign is false even though the birth pada is listed.
  assert.equal(deepa.sameSign, false);
  const charu = N.checkNameForMoon(chart, 'Charu'); // Cha = Revati pada 3
  assert.equal(charu.matchesBirthPada, false);
  assert.equal(charu.sameSign, true, 'same nakshatra and sign, different pada');
  const xavier = N.checkNameForMoon(chart, 'Xavier');
  assert.equal(xavier.matchesBirthPada, false);
  assert.deepEqual(xavier.lookup.matches, []);
  // the profile-name path used by the card's second button
  assert.equal(N.checkNameForMoon(chart, chart.profile && 'Deepika').matchesBirthPada, true);
});

test('namakshara: signFromName returns one sign, several signs, or none — honestly', () => {
  assert.deepEqual(N.signFromName('Charu').signs.map(s => s.signName), ['Pisces']);
  assert.deepEqual(N.signFromName('Tara').signs.map(s => s.signName).sort(), ['Leo', 'Libra']);
  assert.deepEqual(N.signFromName('Xavier').signs, []);
  // every sign a name can claim is a real sign with a real lord
  for (const s of N.signFromName('Naomi').signs) {
    assert.equal(E.SIGNS[s.sign].name, s.signName);
  }
});

test('namakshara: notes admit the regional variants and the shared romanisation', () => {
  const notes = N.NOTES.join(' ');
  assert.match(notes, /Bengali, Tamil and Kerala/);
  assert.match(notes, /"Dha"/);
  assert.match(notes, /does not generate names/);
});

test('namakshara: the Learn hub carries the pada syllables for each nakshatra', () => {
  const LEARN = require('../www/js/learn.js');
  const revati = LEARN.entry('nak-26');
  assert.match(revati.summary, /दे De/, 'Revati entry prints its syllables');
  assert.match(revati.summary, /Pisces/);
  assert.ok(LEARN.search('Chu').some(e => e.id === 'nak-0'), 'syllable search finds Ashwini');
  assert.ok(LEARN.search('syllable').length >= 27, 'every nakshatra entry is findable by syllable');
});
