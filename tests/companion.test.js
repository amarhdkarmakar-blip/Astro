/**
 * Daily companion tests: Big Three (both zodiacs, ayanamsa gap printed),
 * the day plan (choghadiya/hora/Rahu Kaal merged into verdicts), the Moon's
 * exact contacts today (recomputed independently from the ephemeris), and
 * the day-plan calendar export.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const PP = require('../www/js/panchang-plus.js');
const C = require('../www/js/companion.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const AT = Date.UTC(2027, 0, 1, 3, 0); // 08:30 IST 2027-01-01
const mod = (x, m) => ((x % m) + m) % m;
const angDiff = (a, b) => Math.abs(mod(a - b + 540, 360) - 180);
const sidMoonAt = ms => mod(E.moonLongitude(E.julianDay(ms)) - E.ayanamsa(E.julianDay(ms), 'Lahiri'), 360);

/* ---------------- Big Three ---------------- */

test('companion: Big Three carries Sun, Moon and Lagna in both zodiacs', () => {
  const bt = C.bigThree(chart);
  assert.deepEqual(bt.points.map(p => p.key), ['sun', 'moon', 'lagna']);
  const [sun, moon, lagna] = bt.points;
  // sidereal longitudes are the chart's own
  assert.ok(angDiff(sun.longitude, chart.byName.Sun.longitude) < 0.01);
  assert.ok(angDiff(moon.longitude, chart.byName.Moon.longitude) < 0.01);
  assert.ok(angDiff(lagna.longitude, chart.ascendant) < 0.01);
  // tropical = sidereal + ayanamsa, for every point
  for (const p of bt.points) {
    const sid = p.sidereal.sign * 30 + p.sidereal.degreeInSign;
    const tro = p.tropical.sign * 30 + p.tropical.degreeInSign;
    assert.ok(Math.abs(mod(tro - sid, 360) - mod(bt.ayanamsa, 360)) < 0.02,
      `${p.key}: tropical-sidereal gap is the printed ayanamsa`);
    assert.equal(p.element, E.SIGNS[p.sidereal.sign].element);
    assert.equal(p.modality, E.SIGNS[p.sidereal.sign].modifier);
    assert.equal(p.ruler, E.SIGNS[p.sidereal.sign].lord);
  }
  // the sample chart: Taurus lagna, Pisces Moon in Revati
  assert.equal(lagna.sidereal.signName, 'Taurus');
  assert.equal(moon.sidereal.signName, 'Pisces');
  assert.deepEqual(moon.nakshatra, { name: 'Revati', lord: 'Mercury', pada: 1 });
  assert.equal(lagna.lagnaLord, 'Venus');
  assert.match(bt.note, new RegExp(String(bt.ayanamsa).replace('.', '\\.')));
});

test('companion: Big Three marks the Lagna provisional when the birth time is not exact', () => {
  const exact = C.bigThree(chart);
  assert.equal(exact.points[2].provisional, false);
  const unknown = C.bigThree(chart, { birthTimeCertainty: 'Unknown' });
  assert.equal(unknown.points[2].provisional, true);
  assert.equal(unknown.points[0].provisional, false, 'the Sun sign does not depend on the birth time');
  assert.match(C.bigThreeText(unknown, 'Aarav'), /provisional/);
});

test('companion: Big Three text is a complete, copyable reading', () => {
  const bt = C.bigThree(chart);
  const text = C.bigThreeText(bt, 'Aarav');
  assert.match(text, /Sun: .* sidereal · .* tropical/);
  assert.match(text, /Moon: .*Revati pada 1/);
  assert.match(text, /Lagna · Rising:/);
  assert.ok(text.includes(bt.determinismHash));
  assert.match(text, /ayanamsa/);
});

test('companion: Big Three is deterministic and chart-sensitive', () => {
  assert.equal(C.bigThree(chart).determinismHash, C.bigThree(chart).determinismHash);
  const other = E.buildChart(Object.assign({}, profile, { birthDateTime: '1990-11-02T22:15' }));
  assert.notEqual(C.bigThree(other).determinismHash, C.bigThree(chart).determinismHash);
});

/* ---------------- Day plan (synthetic day) ---------------- */

function syntheticPanchang() {
  const names = ['Amrit', 'Shubh', 'Labh', 'Char', 'Udveg', 'Kaal', 'Rog', 'Char'];
  const quality = { Amrit: 'best', Shubh: 'good', Labh: 'good', Char: 'neutral', Udveg: 'avoid', Kaal: 'avoid', Rog: 'avoid' };
  const mk = (start, namesList) => namesList.map((name, i) => ({
    index: i + 1, name, deva: '', lord: 'Sun', quality: quality[name],
    startMin: start + i * 90, endMin: start + (i + 1) * 90,
    start: PP.toClock(start + i * 90), end: PP.toClock(start + (i + 1) * 90)
  }));
  const horas = Array.from({ length: 24 }, (_, i) => ({
    startMin: 360 + i * 60, endMin: 360 + (i + 1) * 60,
    start: PP.toClock(360 + i * 60), end: PP.toClock(360 + (i + 1) * 60),
    lord: C.GRAHAS[i % 7], name: C.GRAHAS[i % 7], day: i < 12
  }));
  return {
    date: '2027-01-01', sunrise: '06:00', sunset: '18:00',
    sunriseMin: 360, sunsetMin: 1080, nextSunriseMin: 1800,
    choghadiya: { day: mk(360, names), night: mk(1080, names.slice().reverse()) },
    hora: { list: horas },
    // Rahu Kaal sits exactly on the Amrit slot (06:00-07:30); Abhijit on Shubh.
    kaal: {
      rahu: { startMin: 360, endMin: 450, start: '06:00', end: '07:30' },
      abhijit: { startMin: 450, endMin: 540, start: '07:30', end: '09:00' }
    }
  };
}

test('companion: day plan tiles sunrise to next sunrise with no gaps', () => {
  const plan = C.dayPlan(syntheticPanchang(), { nowMin: 500, offsetMinutes: 330 });
  assert.equal(plan.segments.length, 16);
  assert.equal(plan.span.startMin, 360);
  assert.equal(plan.span.endMin, 1800);
  for (let i = 1; i < plan.segments.length; i++) {
    assert.equal(plan.segments[i].startMin, plan.segments[i - 1].endMin, `segment ${i} starts where ${i - 1} ended`);
  }
});

test('companion: day plan verdicts honour quality and the Rahu Kaal override', () => {
  const plan = C.dayPlan(syntheticPanchang(), { offsetMinutes: 330 });
  const byName = n => plan.segments.find(s => s.name === n);
  // Amrit is classically 'best' but sits inside Rahu Kaal here: downgraded, and the reason printed
  assert.equal(byName('Amrit').verdict, 'avoid');
  assert.equal(byName('Amrit').inRahuKaal, true);
  assert.ok(byName('Amrit').reasons.some(r => /Rahu Kaal/.test(r)));
  // clean good slots begin; the Abhijit overlap is flagged, not hidden
  assert.equal(byName('Shubh').verdict, 'begin');
  assert.equal(byName('Shubh').inAbhijit, true);
  assert.equal(byName('Labh').verdict, 'begin');
  // neutral stays routine; avoid qualities never begin
  assert.equal(plan.segments.filter(s => s.name === 'Char')[0].verdict, 'routine');
  assert.equal(byName('Kaal').verdict, 'avoid');
  assert.equal(byName('Rog').verdict, 'avoid');
  // every segment carries the hora lord running at its midpoint and its classical guidance
  for (const s of plan.segments) {
    assert.ok(s.horaLord, s.name + ' has a hora lord');
    assert.ok(s.guidance.length > 10, s.name + ' has guidance');
    assert.ok(s.verdictLabel.length > 0);
  }
});

test('companion: day plan reads "now" honestly, including before sunrise', () => {
  const pan = syntheticPanchang();
  const morning = C.dayPlan(pan, { nowMin: 500, offsetMinutes: 330 }); // 08:20, inside Shubh
  assert.equal(morning.segments[morning.nowIndex].name, 'Shubh');
  assert.equal(morning.segments[morning.nowIndex].status, 'now');
  assert.equal(morning.nextBegin.when, 'now');
  assert.equal(morning.nextBegin.inMinutes, 0);
  const early = C.dayPlan(pan, { nowMin: 500 - 200, offsetMinutes: 330 }); // 05:00, before sunrise
  assert.equal(early.beforeSunrisePlan, true);
  assert.equal(early.nowIndex, -1, 'yesterday\'s night is not guessed at');
  assert.ok(early.nextBegin.inMinutes > 0, 'countdown to the first begin window is positive');
  // 02:00 on the plan date itself is before its sunrise: tonight's
  // after-midnight slots (startMin > 1440) are upcoming, never fake-"now"
  const afterMidnight = C.dayPlan(pan, { nowMin: 120, offsetMinutes: 330 });
  assert.equal(afterMidnight.nowIndex, -1);
  assert.equal(afterMidnight.beforeSunrisePlan, true);
  assert.ok(afterMidnight.segments.filter(s => s.startMin >= 1440).every(s => s.status === 'upcoming'));
  // and span-minutes input (1740 = 05:00 next day) lands in the last slot
  const late = C.dayPlan(pan, { nowMin: 1740, offsetMinutes: 330 });
  assert.equal(late.nowIndex, 15);
});

test('companion: day plan degrades honestly on a polar/no-sunrise day', () => {
  const plan = C.dayPlan({ date: '2027-06-21', polar: 'day', choghadiya: null }, { offsetMinutes: 0 });
  assert.deepEqual(plan.segments, []);
  assert.equal(plan.polar, true);
  assert.match(plan.noPlanReason, /sunrise/);
  assert.ok(plan.determinismHash);
  assert.equal(C.dayPlan(null).segments.length, 0);
});

test('companion: day plan over a real panchang matches panchang-plus slot for slot', () => {
  const pan = PP.panchangDay('2027-01-01', 20.2961, 85.8245, 330, 'Lahiri', AT);
  const plan = C.dayPlan(pan, { nowMin: 510, offsetMinutes: 330 });
  assert.equal(plan.segments.length, 16);
  assert.equal(plan.span.startMin, Math.round(pan.sunriseMin));
  assert.equal(plan.span.endMin, Math.round(pan.nextSunriseMin));
  const expectedNames = pan.choghadiya.day.concat(pan.choghadiya.night).map(s => s.name);
  assert.deepEqual(plan.segments.map(s => s.name), expectedNames);
  // Friday's Rahu Kaal eighth is exactly one day slot; that slot must not be a "begin"
  const rahuSeg = plan.segments.find(s => s.inRahuKaal);
  assert.ok(rahuSeg, 'one segment overlaps Rahu Kaal');
  assert.equal(rahuSeg.verdict, 'avoid');
  assert.equal(C.dayPlan(pan, { nowMin: 510, offsetMinutes: 330 }).determinismHash, plan.determinismHash);
});

/* ---------------- Day plan calendar export ---------------- */

test('companion: plan ICS is valid, folded, reproducible and only carries begin windows', () => {
  const pan = PP.panchangDay('2027-01-01', 20.2961, 85.8245, 330, 'Lahiri', AT);
  const plan = C.dayPlan(pan, { nowMin: 510, offsetMinutes: 330 });
  const ics = C.planToICS(plan, { name: 'Aarav' });
  assert.equal(C.planToICS(plan, { name: 'Aarav' }), ics, 'same plan, same file');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'line folded to 75 octets: ' + line.slice(0, 40));
  }
  const events = (ics.match(/BEGIN:VEVENT/g) || []).length;
  assert.equal(events, plan.segments.filter(s => s.verdict === 'begin').length);
  assert.ok(events > 0);
  assert.match(ics, new RegExp('X-SATYA-HASH:' + plan.determinismHash));
  assert.match(ics, /UID:satya-plan-/);
  // first begin window starts where the plan says it does (local 07:44 at +05:30 = 02:14Z)
  const first = plan.segments.find(s => s.verdict === 'begin');
  const expectMs = E.toUtcMs('2027-01-01T00:00', 330) + first.startMin * 60000;
  assert.ok(ics.includes('DTSTART:' + new Date(expectMs).toISOString().replace(/[-:]/g, '').replace(/\..*$/, 'Z')),
    'DTSTART is the plan segment start in UTC');
});

test('companion: plan ICS for a no-plan day is an honest empty calendar', () => {
  const ics = C.planToICS(C.dayPlan({ date: '2027-06-21', polar: 'day', choghadiya: null }, { offsetMinutes: 0 }), {});
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.doesNotMatch(ics, /BEGIN:VEVENT/);
});

/* ---------------- Moon today ---------------- */

test('companion: Moon contacts are exact — the Moon really is on the stated degree at the stated minute', () => {
  // 2027-01-03 at +05:30 carries a Moon opposition to the natal Sun (14:26 IST).
  const mc = C.moonContactsToday(chart, { atMs: Date.UTC(2027, 0, 3, 3, 0), offsetMinutes: 330 });
  assert.equal(mc.date, '2027-01-03');
  assert.ok(mc.contacts.length >= 1, 'at least the Sun opposition');
  const aspects = { conjunction: [0], sextile: [60, 300], square: [90, 270], trine: [120, 240], opposition: [180] };
  for (const c of mc.contacts) {
    assert.ok(c.at >= mc.startMs && c.at <= mc.endMs, 'contact inside the local day');
    const moonNow = sidMoonAt(c.at);
    assert.ok(angDiff(moonNow, c.exactLongitude) < 0.02,
      `${c.aspectLabel} ${c.point} at ${c.localTime}: Moon at ${moonNow.toFixed(3)} vs exact ${c.exactLongitude}`);
    const diff = mod(c.exactLongitude - c.natalLongitude, 360);
    assert.ok(aspects[c.aspect].some(a => Math.abs(mod(diff - a + 540, 360) - 180) < 0.02),
      `${c.point} ${c.aspect}: separation ${diff.toFixed(2)}° is the stated aspect`);
    if (c.aspect !== 'conjunction') {
      assert.ok(['Sun', 'Moon', 'Lagna'].includes(c.point), 'major aspects only to Sun/Moon/Lagna');
    }
    assert.match(c.localTime, /^\d{2}:\d{2}$/);
  }
  const times = mc.contacts.map(c => c.at);
  assert.deepEqual(times, times.slice().sort((a, b) => a - b), 'contacts are chronological');
});

test('companion: Moon path and sign ingress are the ephemeris sweep', () => {
  const mc = C.moonContactsToday(chart, { atMs: AT, offsetMinutes: 330 }); // 2027-01-01
  assert.ok(Math.abs(mc.path.sweepDegrees - mod(mc.path.endLongitude - mc.path.startLongitude, 360)) < 0.02);
  assert.ok(mc.path.sweepDegrees > 10 && mc.path.sweepDegrees < 16, 'a day of Moon travel');
  assert.equal(mc.path.startSignName, 'Virgo');
  assert.equal(mc.path.endSignName, 'Libra');
  assert.equal(mc.ingresses.length, 1);
  assert.equal(mc.ingresses[0].fromSignName, 'Virgo');
  assert.equal(mc.ingresses[0].toSignName, 'Libra');
  assert.ok(angDiff(sidMoonAt(mc.ingresses[0].at), 180) < 0.02, 'Moon is on the 180° boundary at the ingress minute');
});

test('companion: Moon contacts respect the local day at any offset and are deterministic', () => {
  for (const off of [330, -300, 840, -720]) {
    const mc = C.moonContactsToday(chart, { atMs: AT, offsetMinutes: off });
    assert.ok(mc.path.sweepDegrees > 5 && mc.path.sweepDegrees < 20, 'offset ' + off);
    for (const c of mc.contacts) assert.ok(c.at >= mc.startMs && c.at <= mc.endMs);
  }
  const a = C.moonContactsToday(chart, { atMs: AT, offsetMinutes: 330 });
  const b = C.moonContactsToday(chart, { atMs: AT, offsetMinutes: 330 });
  assert.deepEqual(a, b);
});

test('companion: a month of Moon contacts contains no duplicate (point, aspect) on a day', () => {
  let total = 0;
  for (let d = 0; d < 31; d++) {
    const mc = C.moonContactsToday(chart, { atMs: AT + d * 86400000, offsetMinutes: 330 });
    total += mc.contacts.length;
    const keys = mc.contacts.map(c => c.point + '|' + c.aspect + '|' + c.exactLongitude);
    assert.equal(new Set(keys).size, keys.length, mc.date + ' has no duplicate exact contacts');
  }
  // roughly one exact, checkable contact a day — sparse enough to mean something
  assert.ok(total >= 20 && total <= 45, '31 days produced ' + total + ' contacts');
});
