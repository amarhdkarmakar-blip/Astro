/**
 * Timeline + share-card tests. Both new surfaces draw the chart the app
 * already computed, so the tests pin the drawing to the data: timeline
 * segments tile the axis with widths equal to their real year lengths, the
 * NOW marker sits in the Venus mahadasha for the sample chart in Jan 2027,
 * and the share card prints every graha plus a stable receipt hash — with
 * all user text escaped, because a name is not markup.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const DTL = require('../www/js/dasha-timeline.js');
const SHC = require('../www/js/sharecard.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const NOW = Date.UTC(2027, 0, 2); // sample chart: Venus mahadasha (2018–2038)

test('timeline: segments tile the whole axis with no gaps or overlaps', () => {
  const t = DTL.timeline(chart, NOW);
  assert.ok(t.segments.length >= 8, 'the 120-year table is most of a life');
  for (let i = 1; i < t.segments.length; i++) {
    assert.equal(t.segments[i].start, t.segments[i - 1].end, `segment ${i} starts where ${i - 1} ends`);
  }
  assert.ok(Math.abs(t.segments[0].x) < 1e-9);
  const last = t.segments[t.segments.length - 1];
  assert.ok(Math.abs(last.x + last.w - 1) < 1e-9, 'segments fill the axis exactly');
});

test('timeline: widths are the real lengths — Venus really is 20 years wide', () => {
  const t = DTL.timeline(chart, NOW);
  const venus = t.segments.find(s => s.lord === 'Venus');
  assert.equal(venus.years, 20);
  const spanYears = t.span / (365.25 * 86400000);
  assert.ok(Math.abs(venus.w - 20 / spanYears) < 0.002, 'width fraction = 20 years of the span');
  const sun = t.segments.find(s => s.lord === 'Sun');
  assert.ok(sun.w < venus.w / 3, 'a 6-year Sun block is visibly narrower than Venus');
});

test('timeline: NOW and the antardasha row agree with the dasha engine', () => {
  const t = DTL.timeline(chart, NOW);
  const engine = E.dashaAt(chart.dasha, NOW);
  assert.equal(t.current.lord, engine.maha);
  assert.equal(t.currentAntar.lord, engine.antara);
  assert.equal(t.current.state, 'now');
  assert.ok(t.nowX > t.current.x && t.nowX < t.current.x + t.current.w, 'the marker is inside the current block');
  // antardashas tile the current mahadasha on the same scale
  assert.equal(t.antars[0].start, t.current.start);
  assert.equal(t.antars[t.antars.length - 1].end, t.current.end);
  for (let i = 1; i < t.antars.length; i++) assert.equal(t.antars[i].start, t.antars[i - 1].end);
  assert.ok(t.path.startsWith('Venus / '));
});

test('timeline svg: labelled NOW, decade axis, and no broken numbers', () => {
  const svg = DTL.svg(chart, NOW);
  assert.match(svg, /viewBox="0 0 720 \d+"/);
  assert.match(svg, /NOW · Venus \/ \w+/);
  assert.match(svg, />birth</);
  assert.match(svg, />10y</);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  // deterministic drawing: same inputs, same string
  assert.equal(svg, DTL.svg(E.buildChart(profile), NOW));
});

test('sharecard: the card carries every graha, the dasha and its receipt', () => {
  const svg = SHC.cardSvg(chart, {
    name: 'Aarav', birthLine: '1996-05-14 · 06:35', place: 'Bhubaneswar',
    dashaPath: 'Venus / Rahu', dashaTo: '2028-03-01', strongest: 'Mars (531 rupas)', ayanamsa: 'Lahiri'
  });
  assert.match(svg, /viewBox="0 0 1080 1350"/);
  assert.match(svg, /Aarav/);
  // 20.48° with sidereal time on UT (Meeus 12.a; astronomy-engine agrees), not 20.73°
  assert.match(svg, /Taurus 20\.5°/, 'Lagna tile');
  assert.match(svg, /Revati · pada 1/, 'Moon tile');
  for (const g of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
    assert.ok(svg.includes(g), g + ' is on the card');
  }
  assert.match(svg, /Venus \/ Rahu/, 'running dasha tile');
  assert.match(svg, /Receipt <tspan[^>]*>#([0-9a-f]{8})<\/tspan>/, 'an 8-hex receipt hash');
  assert.doesNotMatch(svg, /NaN|undefined|\[object Object\]/);
});

test('sharecard: receipt is stable for the same chart and moves with the birth time', () => {
  const a = SHC.chartHash(chart);
  assert.equal(a, SHC.chartHash(E.buildChart(profile)));
  const later = E.buildChart(Object.assign({}, profile, { birthDateTime: '1996-05-14T07:35' }));
  assert.notEqual(a, SHC.chartHash(later));
});

test('sharecard: user text is escaped — a name is never markup', () => {
  const evil = E.buildChart(Object.assign({}, profile, { name: '<script>alert(1)</script>' }));
  const svg = SHC.cardSvg(evil, { name: '<script>alert(1)</script>', place: '"><svg onload=x>' });
  assert.doesNotMatch(svg, /<script>alert/);
  assert.doesNotMatch(svg, /onload=x>/);
  assert.match(svg, /&lt;script&gt;/);
});
