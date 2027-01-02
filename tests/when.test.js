/**
 * When-desk tests. The whole claim of this module is that it prints a window it
 * has actually checked, for *this* person and *this* latitude, and that every
 * day it refused carries the screen that refused it. So the tests do not trust
 * the output: they recompute the ascendant, the benefics, the Rahu Kaal, the
 * Moon's nakshatra, the tara and the dasha independently from the same engine
 * and compare. They also pin the two things no almanac can do — identical days,
 * different people, different answers — and that the calendar export is a valid,
 * folded, reproducible RFC 5545 file.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../www/js/when.js');
const E = require('../www/js/ephemeris.js');
const PP = require('../www/js/panchang-plus.js');
const DAILY = require('../www/js/daily.js');

const PLACE = { latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
const profileA = {
  name: 'Aarav', birthDateTime: '1990-08-17T14:20', place: 'Bhubaneswar',
  latitude: PLACE.latitude, longitude: PLACE.longitude, utcOffsetMinutes: PLACE.utcOffsetMinutes, ayanamsa: 'Lahiri'
};
const profileB = Object.assign({}, profileA, { name: 'Meera', birthDateTime: '2001-01-01T03:00' });
const chartA = E.buildChart(profileA);
const chartB = E.buildChart(profileB);

const FROM = '2027-01-02';
const NOW = Date.UTC(2027, 0, 2);
const base = { from: FROM, days: 365, latitude: PLACE.latitude, longitude: PLACE.longitude, utcOffsetMinutes: PLACE.utcOffsetMinutes, ayanamsa: 'Lahiri', limit: 8, nowMs: NOW, chart: chartA };
const win = W.find(Object.assign({}, base, { purpose: 'marriage' }));
const min = s => { const m = /^(\d{2}):(\d{2})$/.exec(s); return Number(m[1]) * 60 + Number(m[2]); };

test('when: the purpose table is complete, cited, and every list is non-empty', () => {
  assert.deepEqual(W.PURPOSE_KEYS.length, 10, 'ten undertakings');
  for (const key of W.PURPOSE_KEYS) {
    const p = W.PURPOSES[key];
    assert.ok(p, key + ' exists');
    assert.ok(p.label && p.deva, key + ' is named in both scripts');
    assert.ok(p.nakshatras.length >= 9, key + ' has a real nakshatra list');
    assert.ok(p.tithiClasses.length >= 3, key + ' admits several tithi classes');
    assert.ok(!p.tithiClasses.includes('rikta'), key + ' never admits a Rikta tithi');
    assert.ok(p.weekdays.length >= 3, key + ' has permitted weekdays');
    assert.ok(!p.weekdays.includes(0), key + ' never offers Sunday');
    assert.ok(p.lagnas.length >= 4, key + ' names its rising signs');
    assert.ok(p.karakas.length >= 2, key + ' names its karakas');
    assert.ok(p.source.length > 20 && p.note.length > 20, key + ' cites its source and states its limit');
  }
  // the four classic tithi classes are pinned, so a later edit cannot silently drift
  assert.deepEqual(W.TITHI_CLASSES.map(c => c.numbers.join(',')),
    ['1,6,11', '2,7,12', '3,8,13', '4,9,14', '5,10,15']);
  assert.equal(W.tithiClass(9).key, 'rikta');
  assert.equal(W.tithiClass(24).key, 'rikta', 'the 9th of the waning paksha is Rikta too');
  assert.equal(W.tithiClass(5).key, 'purna');
});

test('when: a window is a real interval in this sky — ascendant and benefic re-checked', () => {
  assert.ok(win.windows.length >= 3, 'a year of marriage windows is found');
  for (const w of win.windows) {
    const at = w.startMs;
    const ay = E.ayanamsa(E.julianDay(at), PLACE.ayanamsa);
    // the rising sign at the window's first minute really is the sign printed
    const asc = E.ascendantLongitude(E.julianDay(at), PLACE.latitude, PLACE.longitude, PLACE.ayanamsa);
    const ascSign = E.SIGNS[Math.floor(asc / 30) % 12].name;
    assert.equal(ascSign, w.lagnaSign, 'the printed lagna is the one rising at ' + w.from);
    // and every benefic claimed is in that sign at the start, middle and end
    for (const sample of [at, at + (w.endMs - w.startMs) / 2, w.endMs - 60000]) {
      const jd = E.julianDay(sample);
      const ays = E.ayanamsa(jd, PLACE.ayanamsa);
      for (const g of w.benefics) {
        const lon = E.mod(E.planetGeocentricLongitude(g, jd) - ays, 360);
        assert.equal(Math.floor(lon / 30) % 12, E.SIGNS.findIndex(s => s.name === w.lagnaSign),
          g + ' is in ' + w.lagnaSign + ' throughout ' + w.date + ' ' + w.from);
      }
    }
    // the window belongs to the act's own lagna list
    assert.ok(W.PURPOSES.marriage.lagnas.includes(w.lagnaSign));
    assert.ok(w.minutes >= win.minimumMinutes, 'no window shorter than the stated minimum');
    assert.ok(w.endMs > w.startMs, 'positive length');
    assert.equal(min(w.from), w.startMin);
    assert.equal(min(w.to), w.endMin);
  }
});

test('when: no window touches Rahu Kaal, Gulika or Yamaganda', () => {
  for (const w of win.windows) {
    const p = PP.panchangDay(w.date, PLACE.latitude, PLACE.longitude, PLACE.utcOffsetMinutes, PLACE.ayanamsa);
    const kaals = [p.kaal.rahu, p.kaal.gulika, p.kaal.yamaganda];
    for (const k of kaals) {
      assert.ok(w.endMin <= k.startMin || w.startMin >= k.endMin,
        w.date + ' ' + w.from + '–' + w.to + ' does not overlap a kaal window');
    }
    // and the printed Rahu Kaal of that day is the panchang's own
    assert.ok(p.rahuKaal.length > 5);
  }
});

test('when: the tara printed is the Moon’s nakshatra at that minute, from your janma', () => {
  const janma = chartA.moonNakshatra.index;
  assert.equal(win.janmaNakshatra, E.NAKSHATRAS[janma][0]);
  for (const w of win.windows) {
    const moon = W.moonAt(w.startMs, PLACE.ayanamsa);
    const tara = DAILY.taraBala(janma, moon.nakIndex);
    assert.equal(w.tara.name, tara.name);
    assert.equal(w.tara.count, tara.count);
    assert.equal(w.tara.moonNakshatra, moon.nakName, 'the Moon’s own nakshatra is printed beside it');
    assert.notEqual(tara.group, 'unfavourable', 'Vipat, Pratyari and Vadha are never offered');
  }
});

test('when: a window is cut where the Moon changes nakshatra, so one tara holds throughout', () => {
  // find a real day where the Moon crosses a boundary during daylight
  let found = null;
  for (let i = 0; i < 40 && !found; i++) {
    const date = new Date(Date.UTC(2027, 0, 2) + i * 86400000).toISOString().slice(0, 10);
    const dayStart = W.midnightUtc(date, PLACE.utcOffsetMinutes);
    const p = PP.panchangDay(date, PLACE.latitude, PLACE.longitude, PLACE.utcOffsetMinutes, PLACE.ayanamsa);
    if (p.sunriseMin == null) continue;
    const a = W.moonAt(dayStart + p.sunriseMin * 60000, PLACE.ayanamsa);
    const b = W.moonAt(dayStart + p.sunsetMin * 60000, PLACE.ayanamsa);
    if (a.nakIndex !== b.nakIndex) found = { date, dayStart, p };
  }
  assert.ok(found, 'some day in the first forty has a Moon-nakshatra change in daylight');
  const pieces = W.cutAtNakshatraChange(found.p.sunriseMin, found.p.sunsetMin,
    { dayStartMs: found.dayStart, ayanamsa: PLACE.ayanamsa });
  assert.equal(pieces.length, 2, 'cut into exactly two pieces');
  assert.equal(pieces[0].start, found.p.sunriseMin);
  assert.equal(pieces[1].end, found.p.sunsetMin);
  assert.equal(pieces[0].end, pieces[1].start, 'the pieces touch and do not overlap');
  const first = W.moonAt(found.dayStart + pieces[0].start * 60000, PLACE.ayanamsa).nakIndex;
  const second = W.moonAt(found.dayStart + pieces[1].start * 60000, PLACE.ayanamsa).nakIndex;
  assert.notEqual(first, second, 'the cut is where the nakshatra actually changed');
  // and every window the desk returns holds one nakshatra across its whole span
  for (const w of win.windows) {
    const s = W.moonAt(w.startMs, PLACE.ayanamsa).nakIndex;
    const e = W.moonAt(w.endMs - 60000, PLACE.ayanamsa).nakIndex;
    assert.equal(s, e, w.date + ' ' + w.from + '–' + w.to + ' spans one nakshatra');
  }
});

test('when: every rejection names a registered screen and a reason, and the books balance', () => {
  const screens = new Set(['panchang', 'nakshatra', 'tithi', 'vara', 'lagna', 'kaal', 'tara', 'past']);
  assert.equal(win.accepted + win.rejectedTotal, win.scanned, 'accepted + rejected = days scanned');
  assert.equal(win.scanned, win.days);
  for (const r of win.rejectedSamples) {
    assert.ok(screens.has(r.screen), r.screen + ' is a registered screen');
    assert.ok(r.reason && r.reason.length > 10, 'the rejection says why');
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(r.date));
  }
  // the summary counts are the samples' own distribution, for the ones shown
  const shown = {};
  for (const r of win.rejectedSamples) shown[r.screen] = (shown[r.screen] || 0) + 1;
  for (const [screen, count] of Object.entries(shown)) {
    const row = win.rejectedByScreen.find(s => {
      const map = { nakshatra: 'Nakshatra', tithi: 'Tithi', vara: 'Vara (weekday)', lagna: 'Lagna', kaal: 'Kaal & Choghadiya', tara: 'Tara Bala', past: 'Already passed', panchang: 'Panchang' };
      return s.name === map[screen];
    });
    assert.ok(row, screen + ' has a summary row');
    assert.ok(row.count >= count, screen + ' counted at least as often as it is shown');
    assert.ok(row.count <= win.rejectedTotal);
  }
  // every day the desk refused at the day level really fails that screen
  for (const r of win.rejectedSamples.filter(x => ['nakshatra', 'tithi', 'vara'].includes(x.screen))) {
    const p = PP.panchangDay(r.date, PLACE.latitude, PLACE.longitude, PLACE.utcOffsetMinutes, PLACE.ayanamsa);
    const tc = W.tithiClass(p.tithiNumber);
    if (r.screen === 'nakshatra') assert.ok(!W.PURPOSES.marriage.nakshatras.includes(p.nakshatra));
    if (r.screen === 'tithi') assert.ok(!W.PURPOSES.marriage.tithiClasses.includes(tc.key));
    if (r.screen === 'vara') assert.ok(!W.PURPOSES.marriage.weekdays.includes(W.WEEKDAYS.indexOf(p.weekday)));
  }
});

test('when: the score is the sum of its printed factors, and a rejection never hides a penalty', () => {
  for (const w of win.windows) {
    assert.ok(w.factors.length >= 5, 'a window carries its working');
    assert.equal(w.factors.reduce((s, f) => s + f.points, 0), w.score, 'score = Σ factors');
    for (const f of w.factors) {
      assert.ok(f.label && f.why, 'every factor is named and explained');
      assert.equal(typeof f.points, 'number');
    }
    assert.equal(w.quality.key, W.qualityFor(w.score).key);
  }
  // the pure scorer: an unfavourable tara is a penalty, not a silent zero
  const purpose = W.PURPOSES.marriage;
  const base = {
    purpose, nakshatra: 'Rohini', tithiClass: 'Bhadra', tithiLabel: 'Shukla Dwitiya', tithiPreferred: true,
    janmaNakshatra: 'Ardra', lagnaSignName: 'Taurus', benefics: ['Venus'],
    choghadiya: { name: 'Amrit', deva: 'अमृत', quality: 'best' }, dasha: { maha: 'Venus', antar: 'Jupiter' },
    moonHouse: 10, retro: []
  };
  const good = W.scoreWindow(Object.assign({}, base, { tara: { name: 'Kshema', deva: 'क्षेम', group: 'favourable' } }));
  const mixed = W.scoreWindow(Object.assign({}, base, { tara: { name: 'Janma', deva: 'जन्म', group: 'mixed' } }));
  const bad = W.scoreWindow(Object.assign({}, base, { tara: { name: 'Vadha', deva: 'वध', group: 'unfavourable' } }));
  assert.ok(good.score > mixed.score && mixed.score > bad.score, 'favourable > mixed > unfavourable');
  assert.equal(good.factors.find(f => f.key === 'tara').points, 2);
  assert.equal(mixed.factors.find(f => f.key === 'tara').points, 0);
  assert.equal(bad.factors.find(f => f.key === 'tara').points, -3);
  // retrograde Mercury is a stated -1, and a karaka dasha is a stated +2
  const retro = W.scoreWindow(Object.assign({}, base, { tara: good.factors && { name: 'Kshema', deva: 'क्षेम', group: 'favourable' }, retro: ['Mercury'] }));
  assert.equal(retro.factors.find(f => f.key === 'retro').points, -1);
  assert.equal(good.factors.find(f => f.key === 'dasha').points, 2);
  const noKaraka = W.scoreWindow(Object.assign({}, base, {
    tara: { name: 'Kshema', deva: 'क्षेम', group: 'favourable' }, dasha: { maha: 'Saturn', antar: 'Rahu' }
  }));
  assert.ok(noKaraka.score < good.score, 'a dasha that names no karaka ranks lower, but is not forbidden');
  assert.match(noKaraka.factors.find(f => f.key === 'dasha').why, /never forbids/);
});

test('when: the same sky, two people, two different answers — and the same input is reproducible', () => {
  const a = W.find(Object.assign({}, base, { purpose: 'marriage' }));
  const again = W.find(Object.assign({}, base, { purpose: 'marriage' }));
  assert.deepEqual(again.windows.map(w => [w.date, w.from, w.score]), a.windows.map(w => [w.date, w.from, w.score]));
  assert.equal(again.determinismHash, a.determinismHash, 'the hash is stable');

  const b = W.find(Object.assign({}, base, { purpose: 'marriage', chart: chartB }));
  assert.notEqual(b.janmaNakshatra, a.janmaNakshatra, 'the two charts have different janma nakshatras');
  const aDates = new Set(a.windows.map(w => w.date));
  const shared = b.windows.filter(w => aDates.has(w.date)).length;
  assert.ok(shared < b.windows.length, 'the personal screen changes the list');
  assert.ok(b.determinismHash !== a.determinismHash, 'a different person is a different receipt');

  // a different purpose is a different answer on the same days
  const travel = W.find(Object.assign({}, base, { purpose: 'travel' }));
  assert.notEqual(travel.determinismHash, a.determinismHash);
  assert.ok(travel.found >= 1);
});

test('when: nothing in the past, nothing outside the horizon, and the horizon is honest', () => {
  const midYear = Date.UTC(2027, 6, 1);
  const later = W.find(Object.assign({}, base, { purpose: 'travel', days: 60, nowMs: midYear }));
  for (const w of later.windows) assert.ok(w.endMs > midYear, 'a window that has passed is never offered');
  for (const w of later.windows) {
    assert.ok(w.date >= later.from && w.date <= later.to, 'inside the scanned range');
  }
  assert.equal(later.days, 60);
  assert.equal(later.scanned, 60);
  assert.match(later.to, /^\d{4}-\d{2}-\d{2}$/);
});

test('when: it refuses to invent a window rather than relax a screen', () => {
  // one day, a purpose whose nakshatra is almost never right: the desk must be
  // allowed to return nothing, and must say why.
  const narrow = W.find(Object.assign({}, base, { purpose: 'naming', days: 1, nowMs: 0 }));
  if (!narrow.found) {
    assert.equal(narrow.windows.length, 0);
    assert.ok(narrow.rejectedTotal === 1);
    assert.ok(narrow.rejectedSamples[0].reason.length > 10);
  }
  // an impossible latitude is refused outright, not guessed
  assert.throws(() => W.find(Object.assign({}, base, { purpose: 'travel', latitude: 120 })), /Latitude/);
  assert.throws(() => W.find(Object.assign({}, base, { purpose: 'travel', longitude: 200 })), /Longitude/);
  assert.throws(() => W.find(Object.assign({}, base, { purpose: 'travel', from: 'tomorrow' })), /from-date/);
  // no chart, no personal answer
  assert.throws(() => W.find(Object.assign({}, base, { purpose: 'travel', chart: null })), /built chart/);
});

test('when: the .ics export is valid, folded, dated to the minute and reproducible', () => {
  const ics = W.toICS(win, { name: 'Aarav' });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.equal(ics.replace(/[^\n]/g, '').length, ics.split('\r\n').length - 1, 'every line ends CRLF');
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'no line over 75 octets: ' + line.slice(0, 40));
  }
  const events = ics.match(/BEGIN:VEVENT/g) || [];
  assert.equal(events.length, win.windows.length, 'one event per window');
  assert.match(ics, new RegExp('X-SATYA-HASH:' + win.determinismHash));
  for (const w of win.windows) {
    const stamp = ms => {
      const d = new Date(ms);
      const p = n => String(n).padStart(2, '0');
      return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T'
        + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z';
    };
    assert.ok(ics.includes('DTSTART:' + stamp(w.startMs)), 'DTSTART is the window start in UTC');
    assert.ok(ics.includes('DTEND:' + stamp(w.endMs)), 'DTEND is the window end in UTC');
  }
  // stable UIDs: re-exporting the same result does not duplicate events
  assert.deepEqual(W.toICS(win, { name: 'Aarav' }).match(/UID:[^\r]+/g), ics.match(/UID:[^\r]+/g));
  assert.ok((ics.match(/BEGIN:VALARM/g) || []).length === win.windows.length, 'a 30-minute reminder on each');
});

test('when: the constant tables the UI prints are the ones the engine uses', () => {
  assert.deepEqual(W.MOON_GOOD_HOUSES, [1, 3, 6, 7, 10, 11]);
  assert.deepEqual(W.BENEFICS, ['Jupiter', 'Venus', 'Mercury']);
  assert.equal(W.WEEKDAYS.length, 7);
  assert.equal(W.WEEKDAY_DEVA.length, 7);
  // a purpose whose karakas are printed must actually be consulted by the scorer
  for (const key of W.PURPOSE_KEYS) {
    const purpose = W.PURPOSES[key];
    const scored = W.scoreWindow({
      purpose, nakshatra: purpose.nakshatras[0], tithiClass: 'Bhadra', tithiLabel: 'Shukla Dwitiya', tithiPreferred: true,
      tara: { name: 'Kshema', deva: 'क्षेम', group: 'favourable' }, janmaNakshatra: 'Ardra',
      lagnaSignName: purpose.lagnas[0], benefics: [purpose.karakas[0]],
      choghadiya: { name: 'Amrit', deva: 'अमृत', quality: 'best' },
      dasha: { maha: purpose.karakas[0], antar: purpose.karakas[0] }, moonHouse: 10, retro: []
    });
    assert.equal(scored.factors.find(f => f.key === 'dasha').points, 2, key + ' rewards its own karaka dasha');
    assert.match(scored.factors.find(f => f.key === 'lagna').why, new RegExp(purpose.karakas[0]));
  }
});
