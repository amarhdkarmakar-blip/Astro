/**
 * Birth-time rectification tests.
 *
 * The ground-truth test is the important one: events are generated from a
 * known chart (dates when the house-lord of the true Lagna ran as antara
 * lord), the declared birth time is then shifted 45 minutes into the wrong
 * Lagna, and the module must recover the true Lagna from the events alone.
 * That is the whole promise of the feature, pinned.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const DSH = require('../www/js/dasha.js');
const R = require('../www/js/rectify.js');

const TRUE = { name: 'T', birthDateTime: '1996-05-14T06:35', latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, birthTimeCertainty: '±1 hour' };
const trueChart = E.buildChart(TRUE);

/** First mid-month date (local) from `fromYear` when `wantLord` runs as antara. */
function antaraDate(timeline, wantLord, fromYear) {
  for (let y = fromYear; y < fromYear + 30; y++) {
    for (let m = 0; m < 12; m++) {
      const ms = Date.UTC(y, m, 15, 6, 0) - 330 * 60000;
      if (ms <= timeline.birthUtcMs) continue;
      const maha = DSH.mahadashaAt(timeline, ms);
      const a = DSH.subPeriods(maha.lord, maha.start, maha.end).find(p => ms >= p.start && ms < p.end);
      if (a && a.lord === wantLord) return new Date(ms + 330 * 60000).toISOString().slice(0, 10);
    }
  }
  return null;
}

/**
 * Events generated from the true chart: a date in a 7th-lord antara (Mars for
 * Taurus Lagna) and a date in a 5th-lord antara (Mercury). The 7th and 5th
 * lords are Lagna-dependent, so only the true Lagna can score antara hits.
 */
function groundTruthEvents() {
  const tl = DSH.birthTimeline(trueChart.byName.Moon.longitude, trueChart.utcMs);
  const lagna = trueChart.ascendantSign;
  const lord7 = E.SIGNS[(lagna + 6) % 12].lord;
  const lord5 = E.SIGNS[(lagna + 4) % 12].lord;
  const marriage = antaraDate(tl, lord7, 2018);
  const child = antaraDate(tl, lord5, 2022);
  assert.ok(marriage && child, 'ground-truth event dates generated');
  return [
    { kind: 'marriage', date: marriage },
    { kind: 'childbirth', date: child }
  ];
}

test('rectify: significators are the house lord plus the natural karakas', () => {
  const sigs = R.significators(trueChart, 'marriage');
  assert.ok(sigs.includes('Venus') && sigs.includes('Jupiter'), 'karakas present');
  const lord7 = E.SIGNS[(trueChart.ascendantSign + 6) % 12].lord;
  assert.ok(sigs.includes(lord7), '7th lord present: ' + lord7);
  assert.deepEqual(R.significators(trueChart, 'nonsense'), []);
  assert.deepEqual(R.significators(null, 'marriage'), []);
});

test('rectify: an Exact birth time has nothing to rectify', () => {
  const r = R.analyse(Object.assign({}, TRUE, { birthTimeCertainty: 'Exact' }), groundTruthEvents());
  assert.equal(r.status, 'exact');
  assert.equal(r.segments.length, 0);
});

test('rectify: unusable events are refused, and counted', () => {
  const r = R.analyse(TRUE, [{ kind: 'marriage', date: 'not-a-date' }, { kind: 'bogus', date: '2020-01-01' }]);
  assert.equal(r.status, 'no-events');
  assert.equal(r.dropped, 2);
  // an event dated before the birth cannot be scored against any candidate
  const r2 = R.analyse(TRUE, [{ kind: 'marriage', date: '1990-01-01' }]);
  assert.equal(r2.status, 'no-events');
  assert.equal(r2.dropped, 1);
});

test('rectify: ground truth — events recover the true Lagna from a wrong declared time', () => {
  const events = groundTruthEvents();
  // declared centre 45 minutes late: inside the next Lagna sign
  const declared = Object.assign({}, TRUE, { birthDateTime: '1996-05-14T07:20' });
  const declaredChart = E.buildChart(declared);
  assert.notEqual(declaredChart.ascendantSign, trueChart.ascendantSign,
    'the shifted declaration really is in the wrong Lagna');
  const r = R.analyse(declared, events);
  assert.equal(r.status, 'ok');
  assert.equal(r.best.signIndex, trueChart.ascendantSign, 'the true Lagna wins');
  assert.equal(r.best.score, r.maxScore, 'the true Lagna scores full antara hits');
  assert.equal(r.best.antaraHits, events.length);
  assert.equal(r.verdict, 'clear');
  // every segment is ranked by score, then by distance from the declaration
  for (let i = 1; i < r.segments.length; i++) {
    const a = r.segments[i - 1], b = r.segments[i];
    assert.ok(a.score > b.score || (a.score === b.score && a.distanceMin <= b.distanceMin),
      'segments are in ranking order');
  }
});

test('rectify: Unknown searches the whole day and still finds the true Lagna among the best', () => {
  const events = groundTruthEvents();
  const r = R.analyse(Object.assign({}, TRUE, { birthTimeCertainty: 'Unknown' }), events);
  assert.equal(r.status, 'ok');
  assert.ok(r.segments.length >= 10, 'most of the twelve Lagnas appear: ' + r.segments.length);
  assert.equal(r.stepMinutes, 4);
  const truth = r.segments.find(s => s.signIndex === trueChart.ascendantSign);
  assert.ok(truth, 'the true Lagna is among the day\u2019s candidates');
  assert.equal(truth.score, r.topScore, 'and it is among the best-scoring windows');
});

test('rectify: deterministic — same inputs, same ranking, same hash', () => {
  const events = groundTruthEvents();
  const a = R.analyse(TRUE, events);
  const b = R.analyse(TRUE, events);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.segments.map(s => s.signIndex), b.segments.map(s => s.signIndex));
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
  const other = R.analyse(TRUE, events.slice(0, 1));
  assert.notEqual(other.determinismHash, a.determinismHash);
});
