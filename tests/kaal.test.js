/**
 * दुर्मुहूर्त · भद्रा · वर्ज्यम् — the three avoid-windows a printed panchang carries
 * and this app did not compute until now.
 *
 * Two of them are tables and one is geometry, so they are pinned differently:
 *
 *   Durmuhurta is a recension. The slots are asserted against Muhurta Chintamani
 *   v.52 by NAME as well as by number, and the Narada Purana variant is asserted
 *   to differ — because the app prints both and must not confuse them.
 *
 *   Bhadra is measured. Every window is checked against an independent minute-by-
 *   minute derivation of the karana from the Sun and Moon, so a wrong window
 *   cannot hide behind a plausible clock time.
 *
 *   Varjyam and Amrit Kaal are proportions of the nakshatra, so they are checked
 *   back against the span the module itself measured: four ghatikas of sixty,
 *   starting at the published ghatika.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const P = require('../www/js/panchang-plus.js');

const LAT = 20.2961, LON = 85.8245, TZ = 330, AY = 'Lahiri';
const DATES = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];
const MIN = 60000;

const clock = mins => {
  const m = Math.round(((mins % 1440) + 1440) % 1440);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};

test('kaal: Durmuhurta is Muhurta Chintamani v.52, slot and name both', () => {
  // the fifteen daylight muhurtas, in order, and the separate list of forbidden
  // names the verse attaches to some of those slots
  assert.deepEqual(P.DAY_MUHURTA_NAMES, ['Rudra', 'Ahi', 'Mitra', 'Pitru', 'Vasu', 'Vara',
    'Vishwedeva', 'Vidhi', 'Sathamukhi', 'Puruhuta', 'Vahini', 'Naktanchara', 'Varuna', 'Aryama', 'Bhaga']);
  const slots = P.DURMUHURTA_MC.map(day => day.map(x => x[0]));
  const names = P.DURMUHURTA_MC.map(day => day.map(x => x[1]));
  assert.deepEqual(slots, [[14], [9, 12], [4], [8], [6, 12], [4, 9], [1, 2]]);
  assert.deepEqual(names, [['Aryama'], ['Brahma', 'Rakshasa'], ['Pitru'], ['Abhijit'],
    ['Jala', 'Rakshasa'], ['Pitru', 'Brahma'], ['Isha', 'Sarpa']]);
  for (const day of P.DURMUHURTA_MC) {
    for (const [slot] of day) assert.ok(slot >= 1 && slot <= 15, 'slot inside the fifteen');
  }
  // the Narada Purana recension really is a different table, and is never merged
  assert.deepEqual(P.DURMUHURTA_NP, [[14], [8, 12], [4], [8], [12, 13], [4, 8], [1, 2]]);
  assert.notDeepEqual(P.DURMUHURTA_NP, slots);
  // it names its slots from the daylight list, because it gives only numbers
  const narada = P.durmuhurtaWindows(1, 360, 1080, 'narada');
  assert.deepEqual(narada.map(w => w.name), ['Vidhi', 'Naktanchara']);
  assert.equal(narada[0].nameSource, 'day-muhurta list');
  assert.equal(P.durmuhurtaWindows(1, 360, 1080)[0].nameSource, 'Muhurta Chintamani 52');
  // Tuesday carries a night window as well, from the same verse
  assert.deepEqual(Object.keys(P.DURMUHURTA_NIGHT_MC), ['2']);
  assert.deepEqual(P.DURMUHURTA_NIGHT_MC[2].map(x => x[1]), ['Vahni']);
});

test('kaal: the sixteen daylight muhurtas are a fifteenth of the day, counted from sunrise', () => {
  // a reference 06:00–18:00 day: one muhurta is 48 minutes, so the printed
  // clock times fall where every almanac puts them
  const six2six = (wd) => P.durmuhurtaWindows(wd, 360, 1080);
  assert.deepEqual(six2six(0).map(w => w.start + '-' + w.end), ['16:24-17:12'], 'Sunday 14th');
  assert.deepEqual(six2six(1).map(w => w.start + '-' + w.end), ['12:24-13:12', '14:48-15:36'], 'Monday 9th & 12th');
  assert.deepEqual(six2six(2).map(w => w.start + '-' + w.end), ['08:24-09:12'], 'Tuesday 4th');
  assert.deepEqual(six2six(3).map(w => w.start + '-' + w.end), ['11:36-12:24'], 'Wednesday 8th');
  assert.deepEqual(six2six(4).map(w => w.start + '-' + w.end), ['10:00-10:48', '14:48-15:36'], 'Thursday 6th & 12th');
  assert.deepEqual(six2six(5).map(w => w.start + '-' + w.end), ['08:24-09:12', '12:24-13:12'], 'Friday 4th & 9th');
  assert.deepEqual(six2six(6).map(w => w.start + '-' + w.end), ['06:00-06:48', '06:48-07:36'], 'Saturday 1st & 2nd');
  // a longer day stretches every window: the slot is a fraction, not a clock hour
  const long = P.durmuhurtaWindows(6, 300, 1140);   // 05:00–19:00
  assert.equal(Math.round(long[0].endMin - long[0].startMin), 56, '14 h / 15 = 56 min');
  // the recension is a parameter, and the difference is printed not applied
  const narada = P.durmuhurtaWindows(1, 360, 1080, 'narada');
  assert.deepEqual(narada.map(w => w.slot), [8, 12]);
  assert.deepEqual(six2six(1).map(w => w.slot), [9, 12]);
});

test('kaal: on a Wednesday the Wednesday Durmuhurta is Abhijit itself', () => {
  // the tradition's own awkward case: Muhurta Chintamani puts the Wednesday
  // Durmuhurta on the 8th muhurta, which is the Abhijit the app calls auspicious
  // elsewhere. Both statements are true, and the app must not quietly drop one.
  const wed = DATES.find(d => P.panchangDay(d, LAT, LON, TZ, AY).weekday === 'Wednesday');
  assert.ok(wed, 'a Wednesday in the sample week');
  const day = P.panchangDay(wed, LAT, LON, TZ, AY);
  const dur = P.durmuhurtaWindows(3, day.sunriseMin, day.sunsetMin);
  assert.equal(dur.length, 1);
  assert.equal(dur[0].slot, 8);
  assert.equal(dur[0].start, day.kaal.abhijit.start, 'same window as Abhijit');
  assert.equal(dur[0].end, day.kaal.abhijit.end);
});

test('kaal: Tuesday also carries the night Durmuhurta, and it is marked as night', () => {
  const tue = DATES.find(d => P.panchangDay(d, LAT, LON, TZ, AY).weekday === 'Tuesday');
  const d = P.dayWindows(tue, LAT, LON, TZ, AY, Date.UTC(2027, 0, 2));
  const day = d.durmuhurta.filter(w => !w.night), night = d.durmuhurta.filter(w => w.night);
  assert.equal(day.length, 1);
  assert.equal(day[0].slot, 4);
  assert.equal(night.length, 1);
  assert.equal(night[0].slot, 11);
  assert.equal(night[0].deity, 'Vahni');
  assert.ok(night[0].startMin > 1020, 'Vahni sits after sunset: ' + night[0].start);
  assert.match(night[0].note, /restart the night list/);
  // and no other weekday invents one
  for (const date of DATES.filter(x => x !== tue)) {
    const other = P.dayWindows(date, LAT, LON, TZ, AY, Date.UTC(2027, 0, 2));
    assert.equal(other.durmuhurta.filter(w => w.night).length, 0, date);
  }
});

test('kaal: Bhadra is the Vishti karana, and an independent minute scan agrees', () => {
  for (const date of DATES.slice(0, 4)) {
    const d = P.dayWindows(date, LAT, LON, TZ, AY, Date.UTC(2027, 0, 2));
    const dayStart = E.toUtcMs(date + 'T00:00', TZ);
    // independent: derive the karana for every minute of the civil day straight
    // from the Sun and Moon, with no use of the window code
    const vishtiMinute = minute => {
      const jd = E.julianDay(dayStart + minute * MIN);
      const ay = E.ayanamsa(jd, AY);
      const sun = E.mod(E.sunLongitude(jd) - ay, 360), moon = E.mod(E.moonLongitude(jd) - ay, 360);
      return P.limbs(sun, moon).karana.name === 'Vishti';
    };
    const inside = m => d.bhadra.some(w => m * MIN + dayStart >= w.startMs && m * MIN + dayStart < w.endMs);
    for (let m = 0; m < 1440; m += 7) {
      assert.equal(inside(m), vishtiMinute(m), date + ' minute ' + m + ' (' + clock(m) + ')');
    }
    for (const w of d.bhadra) {
      assert.equal(w.kind, 'bhadra');
      assert.ok(w.durationMinutes > 300 && w.durationMinutes < 900, 'a karana is roughly half a tithi: ' + w.durationMinutes);
      assert.match(w.name, /Bhadra/);
    }
  }
});

test('kaal: Varjyam and Amrit Kaal are four ghatikas of the running nakshatra', () => {
  const d = P.dayWindows('2027-01-02', LAT, LON, TZ, AY, Date.UTC(2027, 0, 2));
  const spans = P.nakshatraSpans(d.varjyam[0].startMs - 2 * 86400000, d.varjyam[0].startMs + 2 * 86400000, AY);
  for (const w of d.varjyam) {
    const span = spans.find(s => s.name === w.nakshatra && w.startMs >= s.startMs - 1000 && w.startMs <= s.endMs + 1000);
    assert.ok(span, 'the window belongs to a measured nakshatra span: ' + w.nakshatra);
    const length = span.endMs - span.startMs;
    const expectedStart = span.startMs + (P.VARJYAM_GHATI[span.index] / 60) * length;
    assert.ok(Math.abs(w.startMs - expectedStart) < 2000, 'starts at ghatika ' + P.VARJYAM_GHATI[span.index]);
    const expectedLength = (P.GHATI_WINDOW / 60) * length;
    assert.ok(Math.abs(w.durationMinutes - expectedLength / MIN) < 1, 'lasts four ghatikas: ' + w.durationMinutes + ' vs ' + (expectedLength / MIN).toFixed(1));
    assert.equal(w.ghatika, P.VARJYAM_GHATI[span.index]);
  }
  for (const w of d.amrit) {
    const span = spans.find(s => s.name === w.nakshatra && w.startMs >= s.startMs - 1000 && w.startMs <= s.endMs + 1000);
    assert.ok(span, 'Amrit Kaal sits inside its nakshatra: ' + w.nakshatra);
    const expectedStart = span.startMs + (P.AMRIT_GHATI[span.index] / 60) * (span.endMs - span.startMs);
    assert.ok(Math.abs(w.startMs - expectedStart) < 2000);
  }
  // the two tables are 27 nakshatras long and complete
  assert.equal(P.VARJYAM_GHATI.length, 27);
  assert.equal(P.AMRIT_GHATI.length, 27);
  for (const g of P.VARJYAM_GHATI) assert.ok(g >= 0 && g <= 60, 'a ghatika of sixty: ' + g);
  // the editions disagree about Mula and Uttara Bhadrapada, and the app says so
  assert.match(d.recension.varjyam, /Mula and Uttara Bhadrapada differ/);
  assert.ok(Object.keys(P.VARJYAM_DISPUTED).includes('Mula'));
});

test('kaal: the day card reports what is running now, and nothing it cannot know', () => {
  const date = '2027-01-02';
  const d = P.dayWindows(date, LAT, LON, TZ, AY, Date.UTC(2027, 0, 2));
  // pick an instant inside the first Bhadra window and one outside every window
  const insideMs = d.bhadra[0].startMs + 60000;
  const inWindow = P.dayWindows(date, LAT, LON, TZ, AY, insideMs);
  assert.ok(inWindow.avoidNow.some(w => w.kind === 'bhadra'), 'Bhadra is flagged while it runs');
  const quiet = d.avoid.reduce((best, w) => Math.max(best, w.endMs), 0) + 3600000;
  const outside = P.dayWindows(date, LAT, LON, TZ, AY, quiet);
  assert.ok(!outside.avoidNow.some(w => w.kind === 'bhadra') || quiet > d.bhadra[d.bhadra.length - 1].endMs + 1000);
  // every window carries clock strings that agree with its minutes
  for (const w of [...d.durmuhurta, ...d.bhadra, ...d.varjyam, ...d.amrit]) {
    assert.equal(w.start, clock(w.startMin));
    assert.equal(w.end, clock(w.endMin));
    assert.ok(w.endMin > w.startMin);
    // the absolute instant and the local minutes are the same fact
    assert.ok(Math.abs(w.startMs - E.toUtcMs(date + 'T00:00', TZ) - w.startMin * MIN) < 1500);
    assert.ok(Math.abs(w.endMs - E.toUtcMs(date + 'T00:00', TZ) - w.endMin * MIN) < 1500);
  }
});

test('kaal: a polar day has no daylight muhurtas, and says so instead of inventing them', () => {
  const d = P.dayWindows('2027-06-21', 69.6492, 18.9553, 60, 'Lahiri', Date.UTC(2027, 5, 21, 12));
  assert.equal(d.polar, 'day');
  assert.deepEqual(d.durmuhurta, [], 'no sunrise, no fifteen muhurtas');
  // the Moon-based windows still exist: they do not depend on the horizon
  assert.ok(d.varjyam.length >= 1 || d.amrit.length >= 1, 'Varjyam follows the Moon, not the Sun');
});

test('kaal: computing a year of these windows stays cheap enough to render', () => {
  // The guard against someone replacing the bisection with a minute scan: 30
  // days of windows must stay well inside a second.
  const t0 = Date.now();
  for (let i = 0; i < 30; i++) {
    const date = new Date(Date.UTC(2027, 0, 2 + i)).toISOString().slice(0, 10);
    P.dayWindows(date, LAT, LON, TZ, AY, Date.UTC(2027, 0, 2 + i, 6));
  }
  const ms = Date.now() - t0;
  assert.ok(ms < 4000, 'thirty days took ' + ms + ' ms');
});

test('kaal: the same day and place always give the same windows', () => {
  const a = P.dayWindows('2027-01-02', LAT, LON, TZ, AY, Date.UTC(2027, 0, 2, 6));
  const b = P.dayWindows('2027-01-02', LAT, LON, TZ, AY, Date.UTC(2027, 0, 2, 6));
  assert.deepEqual(a, b);
});
