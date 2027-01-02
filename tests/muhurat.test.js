/**
 * Muhurta search tests: every result must actually satisfy the printed rules,
 * the chosen window must avoid the three inauspicious kaals, and the search must
 * be deterministic and fast enough to run on a phone.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../www/js/muhurat.js');
const P = require('../www/js/panchang-plus.js');

const BASE = { fromDate: '2027-01-01', days: 60, latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };

test('muhurat: every returned day satisfies nakshatra, tithi and weekday rules', () => {
  for (const purpose of Object.keys(M.PURPOSES)) {
    const r = M.find(Object.assign({ purpose }, BASE));
    assert.ok(r.found > 0, purpose + ' finds at least one day in two months');
    const rules = M.PURPOSES[purpose];
    for (const day of r.all) {
      assert.ok(rules.nakshatras.includes(day.nakshatra), day.date + ' nakshatra ' + day.nakshatra);
      assert.ok(!rules.avoidWeekdays.includes(day.weekday), day.date + ' weekday ' + day.weekday);
      assert.ok(!M.AVOID_TITHIS.includes(((day.tithiNumber - 1) % 15) + 1), day.date + ' tithi');
      assert.ok(day.score >= 4);
    }
  }
});

test('muhurat: no returned tithi is Rikta or Amavasya', () => {
  const r = M.find(Object.assign({ purpose: 'business' }, BASE));
  for (const day of r.all) {
    assert.doesNotMatch(day.tithi, /Chaturthi|Shashthi|Ashtami|Navami|Chaturdashi|Amavasya/);
    assert.ok(M.GOOD_TITHIS.includes(((day.tithiNumber - 1) % 15) + 1), day.date + ' tithi ' + day.tithi);
  }
});

test('muhurat: the suggested window never overlaps Rahu Kaal, Gulika or Yamaganda', () => {
  const toMin = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  for (const purpose of ['marriage', 'griha', 'travel']) {
    const r = M.find(Object.assign({ purpose }, BASE));
    for (const day of r.all) {
      const p = P.panchangDay(day.date, BASE.latitude, BASE.longitude, BASE.utcOffsetMinutes, 'Lahiri');
      const slot = p.choghadiya.day.find(w => w.start === day.slot.start);
      assert.ok(slot, day.date + ' slot is a real choghadiya window');
      for (const kaal of [p.kaal.rahu, p.kaal.gulika, p.kaal.yamaganda]) {
        const overlap = slot.startMin < kaal.endMin && slot.endMin > kaal.startMin;
        assert.equal(overlap, false, day.date + ' slot overlaps an avoid window');
      }
      assert.ok(toMin(day.slot.end) > toMin(day.slot.start));
    }
  }
});

test('muhurat: results are deterministic and ordered by strength then date', () => {
  const a = M.find(Object.assign({ purpose: 'marriage' }, BASE));
  const b = M.find(Object.assign({ purpose: 'marriage' }, BASE));
  assert.equal(a.determinismHash, b.determinismHash);
  for (let i = 1; i < a.best.length; i++) {
    assert.ok(a.best[i - 1].score >= a.best[i].score, 'sorted by score');
    if (a.best[i - 1].score === a.best[i].score) assert.ok(a.best[i - 1].date < a.best[i].date);
  }
  assert.ok(a.best.length <= 6);
});

test('muhurat: a narrow window can honestly return nothing', () => {
  const r = M.find(Object.assign({ purpose: 'marriage' }, BASE, { fromDate: '2027-01-05', days: 1 }));
  assert.equal(typeof r.found, 'number');
  assert.ok(Array.isArray(r.best));
  if (r.found === 0) assert.match(r.note, /No fee|classical/);
});

test('muhurat: the search is fast enough for a phone (60 days)', () => {
  const t0 = Date.now();
  M.find(Object.assign({ purpose: 'study' }, BASE));
  const ms = Date.now() - t0;
  assert.ok(ms < 4000, 'took ' + ms + 'ms');
});

test('muhurat: an unknown purpose falls back instead of throwing', () => {
  const r = M.find(Object.assign({ purpose: 'nonsense' }, BASE));
  assert.equal(r.purpose, 'nonsense');
  assert.ok(r.found >= 0);
});

test('muhurat: every purpose list names real ephemeris nakshatras (spelling is behaviour)', () => {
  // A misspelled nakshatra in a list silently never matches a panchang day:
  // 'Dhanishtha' vs the ephemeris 'Dhanishta' did exactly that. Pin all lists.
  const E = require('../www/js/ephemeris.js');
  const nakNames = new Set(E.NAKSHATRAS.map(n => n[0]));
  for (const [key, p] of Object.entries(M.PURPOSES)) {
    for (const n of p.nakshatras) assert.ok(nakNames.has(n), key + ' misspells a nakshatra: ' + n);
  }
});

test('muhurat: baby and life-cycle ceremonies are first-class purposes with printed lists', () => {
  const E = require('../www/js/ephemeris.js');
  const nakNames = new Set(E.NAKSHATRAS.map(n => n[0]));
  for (const key of ['namkaran', 'annaprashan', 'mundan', 'upanayana']) {
    const p = M.PURPOSES[key];
    assert.ok(p, key + ' exists');
    assert.ok(p.label && p.deva, key + ' is labelled in English and Devanagari');
    assert.ok(p.nakshatras.length >= 8, key + ' prints a real list');
    for (const n of p.nakshatras) assert.ok(nakNames.has(n), key + ' names a real nakshatra: ' + n);
    assert.ok(Array.isArray(p.avoidWeekdays));
    assert.ok(p.note.length > 30, key + ' states its rule');
    const r = M.find(Object.assign({ purpose: key }, BASE));
    assert.ok(r.found > 0, key + ' finds days in two months');
    assert.equal(r.purposeLabel, p.label);
  }
  // the naming ceremony is the one tied to the name-syllable card in the UI note
  assert.match(M.PURPOSES['namkaran'].note, /name-syllable|pada/i);
});

test('muhurat: the slot offered never sits inside Durmuhurta, Bhadra or Varjyam', () => {
  // 1.3.0: the three windows a printed panchang carries are avoid-windows like
  // Rahu Kaal, and a "best time" that lands inside one is not a best time.
  const P = require('../www/js/panchang-plus.js');
  const r = M.find(Object.assign({ purpose: 'business' }, BASE));
  assert.ok(r.best.length > 0);
  for (const b of r.best) {
    const p = P.panchangDay(b.date, BASE.latitude, BASE.longitude, BASE.utcOffsetMinutes, 'Lahiri');
    const dw = P.dayWindows(b.date, BASE.latitude, BASE.longitude, BASE.utcOffsetMinutes, 'Lahiri', null, p);
    const slotStart = Number(b.slot.start.slice(0, 2)) * 60 + Number(b.slot.start.slice(3));
    const slotEnd = Number(b.slot.end.slice(0, 2)) * 60 + Number(b.slot.end.slice(3));
    for (const w of dw.avoid) {
      assert.equal(slotStart < w.endMin && slotEnd > w.startMin, false,
        b.date + ' slot ' + b.slot.start + '–' + b.slot.end + ' overlaps ' + w.name);
    }
    assert.ok(Array.isArray(b.avoid));
    for (const w of b.avoid) assert.ok(['durmuhurta', 'bhadra', 'varjyam'].includes(w.kind));
  }
  assert.match(r.note, /Durmuhurta, Bhadra and Varjyam/);
});
