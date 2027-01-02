/**
 * Evidence Lab tests: calibrated uncertainty and independent sky verification.
 *
 * Two promises are checked here:
 *   1. Small samples never report false certainty (Wilson + Jeffreys shrinkage).
 *   2. Dated astronomical claims are re-derived independently of the year-ahead
 *      engine, to the second, and wrong dates are caught rather than blessed.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const Y = require('../www/js/yearahead.js');
const EV = require('../www/js/evidence.js');

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  zoneId: 'Asia/Kolkata', ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};
const chart = E.buildChart(PROFILE);

/* --------------------------- confidence intervals --------------------------- */

test('evidence: Wilson interval stays inside [0,1] and refuses false certainty on 1/1', () => {
  for (const [k, n] of [[0, 0], [0, 1], [1, 1], [3, 10], [50, 100], [100, 100]]) {
    const iv = EV.wilson(k, n);
    assert.ok(iv.lower >= 0 && iv.upper <= 1, `${k}/${n} in range`);
    assert.ok(iv.lower <= (n ? k / n : 0.5) && iv.upper >= (n ? k / n : 0.5), `${k}/${n} brackets p`);
  }
  assert.ok(EV.wilson(1, 1).lower < 0.25, 'one hit has a wide lower bound');
  assert.ok(EV.wilson(50, 100).upper - EV.wilson(50, 100).lower <
    EV.wilson(5, 10).upper - EV.wilson(5, 10).lower, 'more data narrows the interval');
  assert.equal(EV.wilson(1, 0).lower, 0, 'invalid k is clamped');
});

test('evidence: Jeffreys posterior shrinks small samples toward 0.5', () => {
  assert.equal(EV.posterior(1, 1), 0.75);
  assert.equal(EV.posterior(0, 0), 0.5);
  assert.equal(EV.posterior(0, 1), 0.25);
  assert.ok(EV.posterior(9, 10) > EV.posterior(1, 1));
  assert.ok(EV.posterior(9, 10) < 0.9, 'even 9/10 is shrunk below the raw rate');
});

test('evidence: grades require both sample size and a narrow interval', () => {
  assert.equal(EV.grade(0, EV.wilson(0, 0)).key, 'none');
  assert.equal(EV.grade(1, EV.wilson(1, 1)).key, 'thin');
  assert.equal(EV.grade(10, EV.wilson(8, 10)).key, 'emerging');
  assert.equal(EV.grade(40, EV.wilson(30, 40)).key, 'substantial');
  assert.equal(EV.grade(150, EV.wilson(120, 150)).key, 'strong');
});

test('evidence: calibrate tallies by rule, topic and confidence with intervals', () => {
  const entries = [];
  for (let i = 0; i < 6; i++) entries.push({
    id: 'm' + i, status: i < 5 ? 'confirmed' : 'not_happened',
    topic: 'career', confidence: 'Moderate',
    evidence: [{ ruleId: 'BPHS-10.7' }]
  });
  for (let i = 0; i < 6; i++) entries.push({
    id: 'l' + i, status: i < 1 ? 'confirmed' : 'not_happened',
    topic: 'marriage', confidence: 'Low–moderate',
    evidence: [{ ruleId: 'BPHS-7.2' }]
  });
  entries.push({ id: 'p', status: 'pending', topic: 'career', evidence: [{ ruleId: 'BPHS-10.7' }] });

  const cal = EV.calibrate(entries);
  assert.equal(cal.total, 13);
  assert.equal(cal.resolved, 12);
  assert.equal(cal.correct, 6);
  assert.equal(cal.accuracy, 50);
  assert.equal(cal.pending, 1);
  assert.equal(cal.byRule.length, 2);
  assert.equal(cal.byRule[0].ruleId, 'BPHS-10.7');
  assert.equal(cal.byRule[0].total, 6);
  assert.ok(cal.byRule[1].observed < cal.byRule[0].observed, 'rules ranked by sample count');
  assert.ok(cal.byRule[1].interval.lower < cal.byRule[0].interval.lower, 'the weaker rule has a lower bound nearer zero');
  assert.equal(cal.byTopic.find(b => b.topic === 'career').total, 6);
  assert.ok(cal.calibration, 'two confidence bands with >=5 outcomes each');
  assert.ok(cal.calibration.gap > 0.5, 'moderate band outperformed low band');
  assert.match(cal.calibration.note, /higher-confidence/);
});

/* ------------------------------ parsing ------------------------------ */

test('evidence: parses dated contact and ingress claims in either word order', () => {
  assert.deepEqual(EV.parseClaim('Saturn conjunct Moon on 2027-02-25'),
    { kind: 'contact', graha: 'Saturn', aspect: 'conjunct', point: 'Moon', text: 'Saturn conjunct Moon on 2027-02-25' });
  const b = EV.parseClaim('Moon opposite Saturn 2027-08-05');
  assert.equal(b.graha, 'Moon');
  assert.equal(b.aspect, 'opposite');
  assert.equal(b.point, 'Saturn');
  assert.equal(EV.parseClaim('Jupiter enters Cancer on 2027-06-25').sign, 'Cancer');
  assert.equal(EV.parseClaim('Mars square Lagna on 2027-06-16').point, 'Lagna');
  assert.equal(EV.parseClaim('You will feel uncertain about money'), null);
  assert.equal(EV.parseClaim('Saturn conjunct Saturn on 2027-02-25'), null, 'self-contact is refused');
  assert.equal(EV.verify(chart, 'Saturn conjunct Moon').ok, false, 'undated claim is refused by the verifier');
});

/* --------------------------- sky verification --------------------------- */

test('evidence: cross-checks every year-ahead contact to within a second', () => {
  const y = Y.contacts(chart, { from: Date.now(), months: 12 });
  assert.ok(y.contacts.length >= 5, 'there are dated contacts to check');
  for (const row of y.contacts) {
    const v = EV.crossCheck(chart, row);
    assert.equal(v.ok, true, row.date);
    assert.equal(v.verdict, 'confirmed', row.date);
    assert.equal(v.agreesWithinSecond, true, `${row.date} delta ${v.deltaMilliseconds} ms`);
    assert.ok(v.deltaMilliseconds < 1000, `${row.date} delta ${v.deltaMilliseconds} ms`);
  }
});

test('evidence: verifies a true contact, catches a wrong date and reports no crossing', () => {
  const y = Y.contacts(chart, { from: Date.now(), months: 12 });
  const row = y.contacts.find(c => c.graha === 'Saturn' && c.point === 'moon') || y.contacts[0];
  const claim = `${row.graha} ${row.aspectLabel} ${row.pointLabel} on ${row.date}`;
  const good = EV.verify(chart, claim);
  assert.equal(good.ok, true);
  assert.equal(good.verdict, 'confirmed');
  assert.ok(Math.abs(good.offsetDays) <= 0.5);
  assert.ok(good.separationAtClaim < 0.1, 'within a few tenths of a degree at local noon');
  assert.equal(good.separationMin < 0.001, true, 'the solved crossing is exact');

  // Shift the claimed date by 2 days: the sky does not move to accommodate it.
  const shifted = new Date(Date.parse(row.date + 'T12:00:00Z') + 2 * 86400000).toISOString().slice(0, 10);
  const bad = EV.verify(chart, `${row.graha} ${row.aspectLabel} ${row.pointLabel} on ${shifted}`);
  assert.equal(bad.verdict, 'off_by_days');
  assert.ok(Math.abs(bad.offsetDays) > 1.5 && Math.abs(bad.offsetDays) < 2.5);
  assert.match(bad.note, /after|before/);

  // A claim 40 days away has no crossing in the ±3-day scan window.
  const far = new Date(Date.parse(row.date + 'T12:00:00Z') + 40 * 86400000).toISOString().slice(0, 10);
  const none = EV.verify(chart, `${row.graha} ${row.aspectLabel} ${row.pointLabel} on ${far}`);
  assert.equal(none.verdict, 'not_found');
  assert.equal(none.exactAt, null);
  assert.ok(none.separationAtClaim > 0.5, 'a measurable separation is printed');
});

test('evidence: verifies ingress dates independently and is deterministic', () => {
  const y = Y.contacts(chart, { from: Date.now(), months: 12 });
  const ingress = y.ingresses[0];
  const claim = `${ingress.graha} enters ${ingress.toSignName} on ${ingress.date}`;
  const v = EV.verify(chart, claim);
  assert.equal(v.ok, true);
  assert.equal(v.kind, 'ingress');
  assert.equal(v.verdict, 'confirmed');
  assert.ok(v.deltaMilliseconds === undefined && Math.abs(v.offsetDays) <= 0.5);
  assert.equal(EV.verify(chart, claim).determinismHash, v.determinismHash);
  assert.equal(EV.verify(chart, 'A challenging period awaits').ok, false);
});

test('evidence: every witness result carries a stable determinism hash', () => {
  const claim = 'Saturn conjunct Moon on 2027-02-25';
  const a = EV.verify(chart, claim, { utcOffsetMinutes: 330 });
  const b = EV.verify(chart, claim, { utcOffsetMinutes: 330 });
  assert.equal(a.determinismHash, b.determinismHash);
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
});
