/**
 * Ask-anything routing tests: the free-text question router is deterministic,
 * multilingual, honest about fallbacks, and wired to the same twelve classical
 * areas the natal engine and Prashna read.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const A = require('../www/js/ask.js');
const E = require('../www/js/ephemeris.js');
const V = require('../www/js/vedic.js');
const P = require('../www/js/prashna.js');

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

test('ask: ordinary questions route to the classical area they belong to', () => {
  const cases = [
    ['Will I get a visa this year?', 'travel'],
    ['Should I change jobs this year?', 'career'],
    ['When might marriage happen?', 'marriage'],
    ['Will my income grow?', 'finance'],
    ['Will I own a home?', 'home'],
    ['How is my mind right now?', 'wellbeing'],
    ['Will I pass my exam?', 'education'],
    ['When will I have a baby?', 'children'],
    ['Will I settle abroad?', 'travel'],
    ['Is my meditation practice working?', 'spirituality'],
    ['Should I fight the court case?', 'legal'],
    ['Will my brother help me?', 'siblings'],
    ['What does my future hold?', 'general']
  ];
  for (const [question, topic] of cases) {
    const r = A.route(question);
    assert.equal(r.topic, topic, `${question} -> ${r.topic}`);
    assert.equal(r.fallback, false, question);
    assert.ok(r.matched.length >= 1, question + ' shows its matched words');
    assert.ok(r.score >= 1, question);
  }
});

test('ask: routing is deterministic, case/punctuation-insensitive and tie-stable', () => {
  assert.deepEqual(A.route('Will I get a VISA?'), A.route('will i get a visa'));
  assert.deepEqual(A.route('visa'), A.route('visa'));
  // Equal scores break by the printed preference order, never by object order.
  assert.equal(A.route('job visa').topic, 'career');
  assert.equal(A.route('visa job').topic, 'career');
});

test('ask: an unmatched question says so instead of inventing a topic', () => {
  for (const text of ['', '   ', 'xyzzy plugh', null, undefined]) {
    const r = A.route(text);
    assert.equal(r.topic, 'general');
    assert.equal(r.score, 0);
    assert.equal(r.fallback, true);
    assert.equal(r.confidence, 'Unclear');
    assert.deepEqual(r.matched, []);
  }
  assert.match(A.describe(A.route('xyzzy')).reason, /No topic matched/);
});

test('ask: the lexicon speaks beyond English', () => {
  const cases = [
    ['मुझे नौकरी कब मिलेगी?', 'career'],
    ['ବିବାହ କେବେ ହେବ?', 'marriage'],
    ['வெளிநாடு செல்ல முடியுமா?', 'travel'],
    ['వివాహం ఎప్పుడు జరుగుతుంది?', 'marriage'],
    ['চাকরি কবে পাব?', 'career']
  ];
  for (const [question, topic] of cases) {
    assert.equal(A.route(question).topic, topic, question);
  }
});

test('ask: every reading topic has a printed lexicon and a Prashna house', () => {
  assert.deepEqual(A.TOPIC_ORDER, Object.keys(V.TOPICS));
  for (const topic of A.TOPIC_ORDER) {
    const entries = A.LEXICON[topic];
    assert.ok(Array.isArray(entries) && entries.length >= 8, topic + ' lexicon');
    const seen = new Set();
    for (const entry of entries) {
      assert.ok([1, 2].includes(entry.w), topic + ' weight');
      assert.equal(typeof entry.k, 'string');
      assert.ok(entry.k.trim().length > 0, topic + ' keyword');
      const key = entry.k.trim().toLowerCase();
      assert.equal(seen.has(key), false, topic + ' duplicate keyword: ' + key);
      seen.add(key);
    }
    assert.ok(P.TOPIC_HOUSE[topic], topic + ' prashna house');
    assert.equal(P.TOPIC_HOUSE[topic].label, V.TOPICS[topic].label, topic + ' label parity');
    assert.equal(P.TOPIC_HOUSE[topic].house, V.TOPICS[topic].primary, topic + ' primary house parity');
  }
});

test('ask: a routed question produces a deterministic, rule-cited reading', () => {
  const chart = E.buildChart(PROFILE);
  const now = Date.UTC(2026, 11, 31);
  const question = 'Will I get a visa this year?';
  const routed = A.route(question);
  const a = V.interpret(chart, routed.topic, question, now);
  const b = V.interpret(chart, routed.topic, question, now);
  assert.equal(a.topic, 'travel');
  assert.equal(a.question, question, 'the user’s own words label the reading');
  assert.equal(a.determinismHash, b.determinismHash);
  assert.ok(a.claims.length >= 2);
  for (const claim of a.claims) {
    assert.equal(claim.topic, 'travel');
    assert.match(claim.evidence[0].ruleId, /^BPHS-/);
    assert.ok(claim.evidence[0].fact.length > 5);
  }
  assert.match(a.summary, /No remedies are recommended or sold/);
});
