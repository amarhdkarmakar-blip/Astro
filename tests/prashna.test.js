/**
 * Prashna (horary) tests: the chart is the moment, every finding carries a rule
 * and a weight, the verdict is deterministic, and the stability check tells the
 * truth about how much the answer depends on the clock.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const P = require('../www/js/prashna.js');

const OPTS = {
  birthDateTime: '2026-12-31T11:45',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', topic: 'career', question: 'Should I take the new job?'
};

test('prashna: the cast chart is the moment of the question', () => {
  const r = P.cast(OPTS);
  const expected = E.buildChart({
    name: 'Prashna', birthDateTime: OPTS.birthDateTime, place: 'Prashna place',
    latitude: OPTS.latitude, longitude: OPTS.longitude,
    utcOffsetMinutes: OPTS.utcOffsetMinutes, ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
  });
  assert.equal(r.chart.utcMs, expected.utcMs);
  assert.equal(r.askedAt, OPTS.birthDateTime);
  assert.equal(r.lagna.sign, expected.ascendantSignName);
  assert.equal(r.moon.sign, expected.byName.Moon.signName);
});

test('prashna: every finding cites a source, states a fact and moves the score the way it claims', () => {
  const r = P.cast(OPTS);
  assert.ok(r.findings.length >= 4);
  for (const f of r.findings) {
    assert.match(f.source, /Prashna Marga|Shatpanchashika/);
    assert.ok(f.fact.length > 10, f.id + ' has a fact');
    assert.ok(f.statement.length > 10, f.id + ' states a conclusion');
    assert.ok(Number.isFinite(f.weight));
  }
  const total = r.findings.reduce((s, f) => s + f.weight, 0);
  assert.equal(r.score, Math.max(0, Math.min(100, 50 + total)));
  assert.ok(r.score >= 0 && r.score <= 100);
});

test('prashna: verdict wording is capped — never a certainty and never a sale', () => {
  const r = P.cast(OPTS);
  assert.ok(['Yes — conditions support it', 'Yes, but with effort and timing',
    'Mixed — the chart is not decisive', 'Unlikely as currently framed',
    'No — the chart opposes it'].includes(r.verdict));
  const text = JSON.stringify(r);
  assert.doesNotMatch(text, /guarantee|certainly will|100%|₹\s?\d/);
  assert.match(r.disclaimer, /separate tradition/);
  assert.match(r.disclaimer, /sells no remedy/);
});

test('prashna: the same moment always gives the same answer', () => {
  const a = P.cast(OPTS);
  const b = P.cast(OPTS);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.findings.map(f => f.weight), b.findings.map(f => f.weight));
  // a different minute is allowed to differ, but must still be a valid reading
  const c = P.cast(Object.assign({}, OPTS, { birthDateTime: '2026-12-31T11:46' }));
  assert.ok(c.score >= 0 && c.score <= 100);
});

test('prashna: the stability check brackets the score and reports honestly', () => {
  const r = P.cast(OPTS);
  assert.equal(r.stability.samples.length, 4);
  for (const s of r.stability.samples) {
    assert.ok(s.score >= 0 && s.score <= 100);
    assert.ok([-5, -1, 1, 5].includes(s.minutes));
  }
  const spread = Math.max(...r.stability.samples.map(s => Math.abs(s.score - r.score)));
  assert.equal(r.stability.stable, spread <= 5);
  assert.match(r.stability.note, spread <= 5 ? /holds across/ : /moves by up to/);
});

test('prashna: the topic changes which house rules the matter', () => {
  const career = P.cast(Object.assign({}, OPTS, { topic: 'career' }));
  const marriage = P.cast(Object.assign({}, OPTS, { topic: 'marriage' }));
  assert.equal(career.significator, career.chart.houses[9].lord);
  assert.equal(marriage.significator, marriage.chart.houses[6].lord);
  assert.notEqual(career.significator + career.topic, marriage.significator + marriage.topic);
  // an unknown topic falls back to career rather than throwing
  const odd = P.cast(Object.assign({}, OPTS, { topic: 'nonsense' }));
  assert.equal(odd.significator, career.significator);
});
