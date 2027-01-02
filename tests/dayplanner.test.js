/**
 * Day planner + next-30-days (1.2) tests. The two screens every astrology
 * app is opened for — "when is the good/Rahu time today?" and "what happens
 * this month?" — must stay inside Satya's rules: every segment is a
 * panchang-plus window computed for the reader's place, every outlook line
 * is a dated fact from an existing engine, and nothing forecasts.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const PAN = require('../www/js/panchang-plus.js');
const DP = require('../www/js/dayplanner.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const DATE = '2027-01-02';
const LAT = 20.2961, LON = 85.8245, OFF = 330;
// 09:37 IST on DATE — inside that day's Rahu Kaal (09:07–10:29 at this place)
const IN_RAHU = Date.UTC(2027, 0, 2, 4, 7);
// 15:00 IST — inside the Amrit choghadiya (14:34–15:56)
const IN_AMRIT = Date.UTC(2027, 0, 2, 9, 30);

test('dayplanner: the day tiles sunrise to next sunrise with no gaps', () => {
  const plan = DP.planForDate(DATE, LAT, LON, OFF, 'Lahiri', IN_RAHU);
  const pan = PAN.panchangDay(DATE, LAT, LON, OFF, 'Lahiri', IN_RAHU);
  assert.equal(plan.segments.length, 16, '8 day + 8 night choghadiya segments');
  assert.ok(Math.abs(plan.segments[0].startMin - pan.sunriseMin) < 0.2, 'first segment starts at sunrise');
  for (let i = 1; i < plan.segments.length; i++) {
    assert.ok(Math.abs(plan.segments[i].startMin - plan.segments[i - 1].endMin) < 0.2,
      `segment ${i} starts where ${i - 1} ended`);
  }
  assert.ok(plan.segments[0].endMin > plan.segments[0].startMin, 'segments have positive length');
  assert.equal(plan.sunrise, pan.sunrise);
  assert.equal(plan.rahuKaal, pan.rahuKaal);
  assert.match(plan.determinismHash, /^[0-9a-f]{8}$/);
});

test('dayplanner: kaal windows flag the segments they fall in, and "good" keeps them out', () => {
  const plan = DP.planForDate(DATE, LAT, LON, OFF, 'Lahiri', IN_RAHU);
  const rahuSeg = plan.segments.find(s => s.flags.includes('Rahu Kaal'));
  assert.ok(rahuSeg, 'some segment carries the Rahu Kaal flag');
  assert.ok(plan.avoid.some(s => s.name === rahuSeg.name && s.start === rahuSeg.start), 'the Rahu segment is an avoid segment');
  for (const s of plan.goodToBegin) {
    assert.ok(s.quality === 'best' || s.quality === 'good', s.name + ' is best/good quality');
    assert.ok(!s.flags.includes('Rahu Kaal') && !s.flags.includes('Yamaganda'),
      s.name + ' overlaps neither Rahu Kaal nor Yamaganda');
  }
  // Abhijit (11:29–12:12 here) lands inside some segment and is labelled
  assert.ok(plan.segments.some(s => s.flags.includes('Abhijit')), 'Abhijit overlap is labelled, not hidden');
  // lenses are pure filters over the plan
  assert.equal(DP.lens(plan, 'all').length, 16);
  assert.ok(DP.lens(plan, 'good').length >= 1 && DP.lens(plan, 'good').length < 16);
  assert.ok(DP.lens(plan, 'avoid').length >= 1);
  assert.deepEqual(DP.lens(plan, 'good'), plan.goodToBegin);
});

test('dayplanner: "right now" is read off the same windows, not invented', () => {
  const inRahu = DP.planForDate(DATE, LAT, LON, OFF, 'Lahiri', IN_RAHU);
  assert.equal(inRahu.now.inRahuKaal, true, 'Rahu Kaal active at 09:37 IST');
  assert.ok(inRahu.now.segment && inRahu.now.segment.isNow, 'the segment containing now is marked');
  assert.ok(inRahu.now.hora && inRahu.now.hora.lord, 'a hora lord is running');
  const inAmrit = DP.planForDate(DATE, LAT, LON, OFF, 'Lahiri', IN_AMRIT);
  assert.equal(inAmrit.now.inRahuKaal, false);
  assert.equal(inAmrit.now.segment.name, 'Amrit');
  assert.equal(inAmrit.nextGood.name, 'Amrit', 'the running Amrit segment is the next good one');
  assert.equal(inAmrit.nextGood.isNow, true);
});

test('dayplanner: hash is stable for the same day and changes with the day', () => {
  const a = DP.planForDate(DATE, LAT, LON, OFF, 'Lahiri', IN_RAHU);
  const b = DP.planForDate(DATE, LAT, LON, OFF, 'Lahiri', IN_AMRIT);
  assert.equal(a.determinismHash, b.determinismHash, 'same date+place, same plan, regardless of the clock');
  const next = DP.planForDate('2027-01-03', LAT, LON, OFF, 'Lahiri', IN_RAHU);
  assert.notEqual(a.determinismHash, next.determinismHash);
});

test('dayplanner: a polar day says so instead of inventing windows', () => {
  const plan = DP.planDay({
    date: DATE, polar: 'day', sunrise: null, sunset: null, nextSunrise: null,
    weekday: 'Saturday', weekdayDeva: '', tithi: null, nakshatra: null,
    rahuKaal: null, kaal: null, choghadiya: null, hora: null
  }, { nowMs: IN_RAHU, utcOffsetMinutes: OFF });
  assert.equal(plan.polar, true);
  assert.deepEqual(plan.segments, []);
  assert.deepEqual(plan.goodToBegin, []);
  assert.equal(plan.now.segment, null);
});

test('dayplanner: outlook is sorted, deduplicated, in-window, and every line is a dated engine fact', () => {
  const from = Date.UTC(2027, 0, 2);
  const out = DP.outlook(chart, from, { days: 30, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF, ayanamsa: 'Lahiri' });
  assert.ok(out.events.length >= 12, 'a month of dated facts (Moon ingresses alone give ~13)');
  for (let i = 1; i < out.events.length; i++) {
    assert.ok(out.events[i].at >= out.events[i - 1].at, 'sorted by instant');
  }
  for (const e of out.events) {
    assert.ok(e.at >= from && e.at < from + 30 * 86400000, e.title + ' inside the window');
    assert.ok(e.title && e.source, e.kind + ' carries a title and its engine');
    assert.ok(['contact', 'ingress', 'station', 'dasha', 'festival', 'grahan'].includes(e.kind), 'known kind ' + e.kind);
  }
  const sum = Object.values(out.counts).reduce((a, n) => a + n, 0);
  assert.equal(sum, out.events.length, 'counts add up');
  // no two identical facts within a day
  for (let i = 0; i < out.events.length; i++) {
    for (let j = i + 1; j < out.events.length; j++) {
      const a = out.events[i], b = out.events[j];
      assert.ok(!(a.kind === b.kind && a.title === b.title && Math.abs(a.at - b.at) < 86400000),
        `duplicate ${a.title}`);
    }
  }
  assert.match(out.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(DP.outlook(chart, from, { days: 30, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF }).determinismHash,
    out.determinismHash, 'same chart, place and window → same hash');
});

test('dayplanner: outlook carries the checkable January facts (festival, Moon ingresses, a station)', () => {
  const out = DP.outlook(chart, Date.UTC(2027, 0, 2), { days: 30, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF });
  const byKind = k => out.events.filter(e => e.kind === k);
  const fest = byKind('festival').find(e => e.title === 'Makar Sankranti');
  assert.ok(fest && fest.date === '2027-01-14' && fest.allDay, 'Makar Sankranti on its computed date');
  const moonIn = byKind('ingress').filter(e => e.title.startsWith('Moon enters'));
  assert.ok(moonIn.length >= 10, 'the Moon changes sign through the month, each dated');
  for (const e of moonIn) assert.match(e.detail, /sidereal/, 'Moon ingress detail states the zodiac');
  const mars = byKind('station').find(e => /Mars turns retrograde/.test(e.title));
  assert.ok(mars, 'Mars station is in the window');
  assert.equal(mars.date, '2027-01-10', 'Mars station bisected to 10 Jan 2027 at this offset');
  assert.match(mars.detail, /Leo 16\.\d+° sidereal/, 'station longitude printed');
});

test('dayplanner: outlook includes dasha change dates read off the chart tiling', () => {
  // pick the first antardasha start after a fixed date from the chart itself,
  // then ask for the window that contains it — the outlook must name it
  const probe = Date.UTC(2027, 0, 1);
  let hit = null;
  for (const m of chart.dasha.major) {
    for (const a of m.antardashas || []) {
      if (a.start > probe && (!hit || a.start < hit.at)) hit = { maha: m.lord, antar: a.lord, at: Math.round(a.start) };
    }
  }
  assert.ok(hit, 'the sample chart has a next antardasha change');
  const out = DP.outlook(chart, hit.at - 5 * 86400000, { days: 30, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF });
  const ev = out.events.find(e => Math.abs(e.at - hit.at) < 2000);
  assert.ok(ev && ev.kind === 'dasha', 'the change date appears as a dasha event');
  assert.match(ev.title, new RegExp(hit.antar), 'the event names the incoming lord (' + hit.antar + ')');
});

test('dayplanner: grahan in the window is included with local visibility stated either way', () => {
  // the total solar eclipse of 12 Aug 2026
  const out = DP.outlook(chart, Date.UTC(2026, 7, 1), { days: 30, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF });
  const gr = out.events.filter(e => e.kind === 'grahan');
  assert.ok(gr.length >= 1, 'the August 2026 eclipse is in the outlook');
  assert.ok(gr[0].date === '2026-08-12' || gr[0].date === '2026-08-11', 'dated at the eclipse: ' + gr[0].date);
  assert.match(gr[0].detail, /visible from your place|not visible from your place/,
    'visibility at this place is stated, not implied');
});

test('dayplanner: the .ics export is valid, folded, reproducible, and updates instead of duplicating', () => {
  const out = DP.outlook(chart, Date.UTC(2027, 0, 2), { days: 30, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF });
  const ics = DP.toICS(out, { name: 'Aarav' });
  const ics2 = DP.toICS(out, { name: 'Aarav' });
  assert.equal(ics, ics2, 'byte-for-byte reproducible');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
  assert.ok(ics.includes('\r\n'), 'CRLF line endings');
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'folded to 75 octets: ' + line.slice(0, 40));
  }
  assert.match(ics, /DTSTART;VALUE=DATE:20270114/, 'the festival is an all-day event');
  assert.match(ics, /X-SATYA-HASH:[0-9a-f]{8}/);
  const uids = [...ics.matchAll(/^UID:(.+)$/gm)].map(m => m[1]);
  assert.equal(new Set(uids).size, uids.length, 'stable unique UIDs (re-export updates, never duplicates)');
  assert.equal(uids.length, out.events.length, 'one VEVENT per outlook fact');
  // escaping: commas, semicolons and newlines in a title cannot break the file
  const synthetic = {
    from: Date.UTC(2027, 0, 2), days: 30, determinismHash: 'deadbeef',
    events: [{ kind: 'festival', at: Date.UTC(2027, 0, 14), date: '2027-01-14', allDay: true, title: 'A, B; C', detail: 'line1\nline2', source: 'test' }]
  };
  const esc = DP.toICS(synthetic);
  assert.ok(esc.includes('A\\, B\\; C'), 'SUMMARY is escaped');
  assert.ok(!esc.includes('line1\nline2'), 'embedded newline folded into \\n');
});

test('dayplanner: share texts carry the hash and make no forecast', () => {
  const plan = DP.planForDate(DATE, LAT, LON, OFF, 'Lahiri', IN_RAHU);
  const ptxt = DP.plannerText(plan, { placeLabel: 'Bhubaneswar' });
  assert.match(ptxt, /Day planner|day planner/);
  assert.ok(ptxt.includes(plan.determinismHash));
  assert.match(ptxt, /Rahu Kaal/);
  const out = DP.outlook(chart, Date.UTC(2027, 0, 2), { days: 30, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF });
  const otxt = DP.outlookText(out, { limit: 5 });
  assert.match(otxt, /next 30 days, dated/);
  assert.ok(otxt.includes(out.determinismHash));
  assert.match(otxt, /not forecasts/i);
  const flat = (ptxt + ' ' + otxt + ' ' + JSON.stringify(out.notes) + ' ' + JSON.stringify(plan.notes)).toLowerCase();
  for (const banned of ['you will', 'lucky number', 'lucky colour', 'guaranteed', 'will definitely']) {
    assert.ok(!flat.includes(banned), 'no invented claim: ' + banned);
  }
});

test('dayplanner: a window longer than two months is clamped, and garbage input fails loudly', () => {
  const out = DP.outlook(chart, Date.UTC(2027, 0, 2), { days: 900, latitude: LAT, longitude: LON, utcOffsetMinutes: OFF });
  assert.equal(out.days, 62, 'days clamped to 62');
  assert.throws(() => DP.outlook(null, Date.now(), {}), /built chart/);
  assert.throws(() => DP.toICS(null), /outlook/);
});
