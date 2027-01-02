/**
 * Glance tests: the 30-second summary must be a measurement, not a new
 * prediction engine. These tests pin that every row is a chart fact, the
 * Moon-phase arithmetic hits its four quarters exactly, and the right-now
 * windows answer from the panchang object alone (no sky needed).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const GL = require('../www/js/glance.js');
const PP = require('../www/js/panchang-plus.js');
const SH = require('../www/js/shadbala.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const NOW = Date.UTC(2027, 0, 2, 6, 0); // 11:30 IST

test('glance: the summary rows are the chart facts, each with its source', () => {
  const g = GL.summarize(chart, { nowMs: NOW, certainty: 'Exact' });
  const byId = Object.fromEntries(g.rows.map(r => [r.id, r]));
  assert.match(byId.lagna.value, /^Taurus /);
  assert.match(byId.lagna.detail, /Lagna lord Venus \(शुक्र\) in Gemini, house 2/);
  assert.match(byId.moon.value, /Pisces · Revati pada 1/);
  assert.match(byId.sun.value, /^Aries 29°/, 'sidereal Sun for 14 May sits late in Aries');
  // the running dasha in Jan 2027 for this chart is Venus/Rahu
  assert.equal(byId.dasha.value, 'Venus / Rahu');
  assert.ok(byId.dasha.detail.includes('2038-01-10'), 'mahadasha end date is the table’s own');
  for (const r of g.rows) assert.ok(r.source, r.id + ' names its engine');
  assert.equal(byId.certainty, undefined, 'an Exact birth time earns no warning row');
});

test('glance: an uncertain birth time is a visible row, not a footnote', () => {
  const g = GL.summarize(chart, { nowMs: NOW, certainty: 'Unknown' });
  const row = g.rows.find(r => r.id === 'certainty');
  assert.ok(row && row.tone === 'warn', 'Unknown time → provisional warning row');
  assert.match(row.value, /Unknown — houses provisional/);
});

test('glance: strongest-graha and yoga rows come from their engines verbatim', () => {
  const shadbala = SH.compute(chart);
  const g = GL.summarize(chart, {
    nowMs: NOW, shadbala, certainty: 'Exact',
    yogas: { yogas: [{ name: 'Gaja Kesari Yoga' }], doshas: [{ name: 'Kuja Dosha (Manglik)' }] },
    saturnFromMoon: 5
  });
  const byId = Object.fromEntries(g.rows.map(r => [r.id, r]));
  assert.equal(byId.strongest.value, `मंगल ${shadbala.strongest.name} — ${Math.round(shadbala.strongest.total * 100) / 100} rupas`);
  assert.match(byId.yogas.value, /1 yoga · 1 dosha/);
  assert.match(byId.yogas.detail, /Gaja Kesari Yoga/);
  assert.match(byId.sadesati.value, /5th from the Moon/, 'no Sade Sati when Saturn is elsewhere');
  const sade = GL.summarize(chart, { nowMs: NOW, transitLabels: [{ id: 'sade-sati-peak', name: 'Sade Sati — peak (over the Moon)' }] });
  assert.match(sade.rows.find(r => r.id === 'sadesati').value, /peak/);
});

test('glance: the dasha row agrees with the ephemeris dasha engine', () => {
  const engine = E.dashaAt(chart.dasha, NOW);
  const mine = GL.dashaRunning(chart, NOW);
  assert.equal(mine.maha, engine.maha);
  assert.equal(mine.antara, engine.antara);
  assert.equal(mine.mahaEnd, engine.mahaEnd);
});

test('glance: deterministic — same chart, same card, same hash', () => {
  const a = GL.summarize(chart, { nowMs: NOW });
  const b = GL.summarize(E.buildChart(profile), { nowMs: NOW });
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.rows, b.rows);
});

test('glance: no row forecasts, sells or frightens — the house rule holds here too', () => {
  const g = GL.summarize(chart, {
    nowMs: NOW, shadbala: SH.compute(chart), certainty: 'Unknown',
    yogas: { yogas: [{ name: 'Gaja Kesari Yoga' }], doshas: [{ name: 'Kuja Dosha (Manglik)' }] }
  });
  const text = g.rows.map(r => r.value + ' ' + r.detail).join(' ');
  assert.doesNotMatch(text, /will (face|happen|be)|guaranteed|gemstone|puja|remedy|lucky number|pay/i);
  assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
});

test('moonPhase: new, quarters and full land exactly where the geometry says', () => {
  const sun = 100;
  assert.deepEqual([GL.moonPhase(sun, sun).name, GL.moonPhase(sun, sun).illumination], ['New Moon', 0]);
  const fq = GL.moonPhase(sun, sun + 90);
  assert.equal(fq.name, 'First Quarter'); assert.equal(fq.illumination, 50); assert.equal(fq.waxing, true);
  const full = GL.moonPhase(sun, sun + 180);
  assert.equal(full.name, 'Full Moon'); assert.equal(full.illumination, 100);
  const lq = GL.moonPhase(sun, sun + 270);
  assert.equal(lq.name, 'Last Quarter'); assert.equal(lq.waxing, false);
  assert.ok(GL.moonPhase(sun, sun + 45).ageDays > 3 && GL.moonPhase(sun, sun + 45).ageDays < 4.5,
    '45° of elongation is ~3.7 days of Moon age');
});

test('moonPhaseSvg: a drawn Moon with no NaN, mirrored between waxing and waning', () => {
  const wax = GL.moonPhaseSvg(GL.moonPhase(0, 60), 92, 't1');
  const wan = GL.moonPhaseSvg(GL.moonPhase(0, 300), 92, 't2');
  for (const svg of [wax, wan]) {
    assert.match(svg, /^<svg/);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    assert.match(svg, /Waxing|Waning/);
  }
  const litPath = s => (s.match(/<path d="([^"]+)"/) || [])[1];
  assert.ok(litPath(wax) && litPath(wan) && litPath(wax) !== litPath(wan),
    'the lit limb flips sides across the month');
});

const syntheticDay = {
  sunriseMin: 360, sunsetMin: 1080, polar: false,
  choghadiya: {
    day: [
      { name: 'Udveg', deva: 'उद्वेग', quality: 'avoid', start: '06:00', end: '07:30', startMin: 360, endMin: 450 },
      { name: 'Shubh', deva: 'शुभ', quality: 'good', start: '07:30', end: '09:00', startMin: 450, endMin: 540 },
      { name: 'Amrit', deva: 'अमृत', quality: 'best', start: '09:00', end: '10:30', startMin: 540, endMin: 630 }
    ],
    night: [
      { name: 'Labh', deva: 'लाभ', quality: 'good', start: '19:00', end: '20:30', startMin: 1140, endMin: 1230 }
    ]
  },
  hora: { list: [
    { name: 'Sun', lord: 'Sun', start: '06:00', end: '07:00', startMin: 360, endMin: 420, day: true },
    { name: 'Venus', lord: 'Venus', start: '07:00', end: '08:00', startMin: 420, endMin: 480, day: true }
  ] },
  kaal: {
    rahu: { start: '07:30', end: '09:00', startMin: 450, endMin: 540 },
    yamaganda: { start: '12:00', end: '13:30', startMin: 720, endMin: 810 },
    gulika: { start: '15:00', end: '16:30', startMin: 900, endMin: 990 },
    abhijit: { start: '11:30', end: '12:12', startMin: 690, endMin: 732 }
  }
};

test('todayWindows: at 07:50 the hora, choghadiya and Rahu Kaal answers are all read correctly', () => {
  const w = GL.todayWindows(syntheticDay, 470);
  assert.equal(w.hora.lord, 'Venus');
  assert.equal(w.choghadiya.name, 'Shubh');
  assert.equal(w.inRahuKaal, true);
  assert.equal(w.inAbhijit, false);
  assert.equal(w.nextGood.name, 'Amrit', 'the next good window after 07:50 is Amrit at 09:00');
  assert.equal(w.nextGood.when, 'today');
});

test('todayWindows: before sunrise it says so instead of inventing a hora', () => {
  const w = GL.todayWindows(syntheticDay, 180); // 03:00, before the 06:00 sunrise
  assert.equal(w.beforeSunrise, true);
  assert.equal(w.hora, null);
  assert.equal(w.choghadiya, null);
  assert.equal(w.nextGood.name, 'Shubh', 'the morning’s first good window is still the honest answer');
});

test('todayWindows: on a real computed day the midday answers exist and are sane', () => {
  const noonUtc = E.toUtcMs('2026-05-14T12:00', 330);
  const day = PP.panchangDay('2026-05-14', 20.2961, 85.8245, 330, 'Lahiri', noonUtc);
  const w = GL.todayWindows(day, 720); // local noon
  assert.ok(w.hora && w.hora.lord, 'a hora is running at noon');
  assert.ok(w.choghadiya && w.choghadiya.name, 'a choghadiya is running at noon');
  assert.ok(['best', 'good', 'neutral', 'avoid'].includes(w.choghadiya.quality));
  assert.equal(typeof w.inRahuKaal, 'boolean');
  assert.equal(GL.localMinutes(Date.UTC(2027, 0, 2, 6, 0), 330), 690, '06:00 UTC is 11:30 in IST');
});
