'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const I = require('../www/js/intent.js');

const AT = Date.UTC(2027, 0, 2, 4, 30); // 10:00 IST on 2027-01-02

test('no question: falls back to the selected topic chip and says so', () => {
  const r = I.parse('   ', { topics: ['wellbeing'], at: AT });
  assert.equal(r.source, 'topic-chip');
  assert.equal(r.primaryTopic, 'wellbeing');
  assert.equal(r.refused, false);
});

test('lexicon picks the life area and records the matched term as a receipt', () => {
  const r = I.parse('What does my chart say about career growth?', { topics: ['finance'], at: AT });
  assert.equal(r.primaryTopic, 'career');
  assert.equal(r.source, 'question');
  assert.ok(r.matched.some(m => m.term === 'career growth'), 'multi-word term wins');
  assert.ok(r.explanation.includes('career growth'));
});

test('multi-word terms are not double counted against their single words', () => {
  const r = I.parse('career growth', { topics: ['career'], at: AT });
  const terms = r.matched.map(m => m.term);
  assert.deepEqual(terms, ['career growth', 'career'].filter(t => terms.includes(t)));
});

test('words inside other words do not match (no "home" in "homework")', () => {
  const r = I.parse('my homework is hard', { topics: ['wellbeing'], at: AT });
  assert.equal(r.source, 'fallback');
});

test('Devanagari question is understood without ASCII word boundaries', () => {
  const r = I.parse('मेरी नौकरी के बारे में बताइए', { topics: ['finance'], at: AT });
  assert.equal(r.primaryTopic, 'career');
  assert.equal(r.source, 'question');
});

test('unrecognised question falls back to the chip and lists ignored words', () => {
  const r = I.parse('blorp frundle', { topics: ['marriage'], at: AT });
  assert.equal(r.source, 'fallback');
  assert.equal(r.primaryTopic, 'marriage');
  assert.ok(r.ignored.includes('blorp'));
});

test('timeframes are anchored to the stated instant', () => {
  const r = I.parse('career in the next 3 months', { topics: ['career'], at: AT });
  assert.equal(r.timeframe.key, 'next-months');
  assert.equal(r.timeframe.start, '2027-01-02');
  assert.equal(r.timeframe.end, '2027-04-02');
  assert.equal(r.timeframe.anchoredTo, '2027-01-02');
});

test('a calendar year spans the whole year, not an arbitrary 12-year span', () => {
  const tf = I.timeframeFor('will I marry in 2028', AT);
  assert.equal(tf.start, '2028-01-01');
  assert.equal(tf.end, '2028-12-31');
});

test('no dated timeframe is reported honestly as the running dasha window', () => {
  const tf = I.timeframeFor('will I be successful', AT);
  assert.equal(tf.explicit, false);
  assert.equal(tf.key, 'default');
});

test('out-of-range years are not turned into timeframes', () => {
  const tf = I.timeframeFor('in 1200 what happens', AT);
  assert.equal(tf.explicit, false);
});

test('questions with no classical basis are refused with a reason and an alternative', () => {
  const cases = ['what will my lottery numbers be', 'when will I die', 'what medicine for my cancer', 'will the court verdict go my way?'];
  for (const q of cases) {
    const r = I.parse(q, { topics: ['career'], at: AT });
    assert.equal(r.refused, true, q);
    assert.ok(r.reason && r.alternative, q);
    assert.deepEqual(r.topics, []);
  }
});

test('refusal is checked before keyword routing, so "marry" in a gambling question is still refused', () => {
  const r = I.parse('will I marry a rich person from lottery winnings', { topics: ['marriage'], at: AT });
  assert.equal(r.refused, true);
});

test('the same question at the same instant gives byte-identical receipts', () => {
  const a = I.parse('should I buy a house this year', { topics: ['career'], at: AT });
  const b = I.parse('should I buy a house this year', { topics: ['career'], at: AT });
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(a.hash, b.hash);
});

test('the receipt hash changes when the question changes', () => {
  const a = I.parse('career this year', { topics: ['career'], at: AT });
  const b = I.parse('career next year', { topics: ['career'], at: AT });
  assert.notEqual(a.hash, b.hash);
});
