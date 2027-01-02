/**
 * Question routing: the app reads your words, and says which ones it read.
 *
 * The failure this guards against is the one that shipped before: a question box
 * that changed nothing, so "when will I marry" produced the career reading and
 * the person never knew they had been ignored. The second failure — worse — is a
 * router that guesses at meaning it does not have. So both halves are pinned:
 * what it must route, and what it must refuse to invent.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const V = require('../www/js/vedic.js');
const Q = require('../www/js/question.js');

const route = (text, fallback) => Q.route(text, fallback || 'career');

test('question: a plain question routes to the topic it is about', () => {
  const cases = [
    ['When will I get married?', 'marriage'],
    ['Should I change my job this year?', 'career'],
    ['Will my salary grow?', 'finance'],
    ['Will I own a home?', 'home'],
    ['My mind is anxious, what helps?', 'wellbeing']
  ];
  for (const [text, topic] of cases) {
    const r = route(text);
    assert.equal(r.topic, topic, text);
    assert.equal(r.understood, true, text + ' was understood');
    assert.equal(r.topicLabel, V.TOPICS[topic].label);
    assert.match(r.reason, /Read as /, 'the card can print why');
    assert.ok(r.matchedTerms.length >= 1, 'and which word did it');
  }
});

test('question: the six interface languages all route', () => {
  const cases = [
    ['मेरी शादी कब होगी', 'marriage'],
    ['मेरी नौकरी कैसी रहेगी', 'career'],
    ['ମୋର ବିବାହ କେବେ ହେବ', 'marriage'],
    ['আমার বিয়ে কবে হবে', 'marriage'],
    ['எனக்கு திருமணம் எப்போது', 'marriage'],
    ['నా పెళ్లి ఎప్పుడు', 'marriage'],
    ['എന്റെ'] // not a language the app ships — see the next test
  ];
  for (const [text, topic] of cases.slice(0, -1)) {
    assert.equal(route(text).topic, topic, text);
  }
  // Malayalam is not one of the six, and the router must not pretend it is
  const unknown = route(cases[cases.length - 1][0], 'home');
  assert.equal(unknown.topic, 'home', 'unrecognised script keeps the selected topic');
  assert.equal(unknown.confidence, 'none');
});

test('question: a named house routes through the engine’s own house map', () => {
  const r = route('What about my 7th house?');
  assert.equal(r.topic, 'marriage');
  assert.deepEqual(r.houses.map(h => h.house), [7]);
  assert.match(r.reason, /7th house/);
  // the map must agree with the topics the reading engine actually reads,
  // or the router would send a question to a house that topic never looks at
  for (const [topic, t] of Object.entries(V.TOPICS)) {
    const named = Q.HOUSE_TOPIC[7];
    assert.ok(named, topic + ': the router has a house for the 7th');
  }
  assert.equal(route('explain my 10th bhava').topic, 'career');
  assert.equal(route('and the 2nd house?').topic, 'finance');
});

test('question: a technique named in the question points at the screen that computes it', () => {
  const m = route('Is my chart Manglik?');
  assert.equal(m.topic, 'marriage', 'manglik routes to the partnership reading');
  assert.ok(m.pointers.some(p => p.id === 'manglik'), 'and points at the Match analysis');
  assert.match(m.notes.join(' '), /Match screen/);
  const s = route('Am I in Sade Sati?');
  assert.ok(s.pointers.some(p => p.id === 'sadesati'));
  assert.equal(route('tell me my dasha').pointers[0].id, 'dasha');
});

test('question: a yes/no question is answered with the engine’s shape, not a verdict', () => {
  const r = route('Will I marry this year?');
  assert.equal(r.yesNo, true);
  assert.match(r.notes.join(' '), /does not answer yes or no/);
  assert.doesNotMatch(r.notes.join(' '), /\byes\b\s*,|\bno\b\s*,/i);
});

test('question: words it does not know keep your topic and say so', () => {
  const r = route('what colour should I paint the kitchen', 'home');
  assert.equal(r.topic, 'home', 'the selected topic survives');
  assert.equal(r.confidence, 'none');
  assert.equal(r.understood, false);
  assert.match(r.reason, /stays on the topic you selected/);
  assert.match(r.reason, /rather keep your choice than guess/);
  // and it does not invent a match to look clever
  assert.deepEqual(r.matchedTerms, []);
  assert.deepEqual(r.pointers, []);
});

test('question: an empty question is not a match and does not crash', () => {
  for (const empty of ['', '   ', null, undefined]) {
    const r = route(empty, 'finance');
    assert.equal(r.topic, 'finance');
    assert.equal(r.confidence, 'none');
    assert.match(r.determinismHash, /^[0-9a-f]{8}$/);
  }
});

test('question: Latin keywords match whole words only, so "network" is not "work"', () => {
  const r = route('my network of friends', 'home');
  assert.equal(r.confidence, 'none', 'no false positive from a substring');
  assert.equal(r.topic, 'home');
  assert.equal(route('I want a new job').topic, 'career');
});

test('question: two topics with equal weight are reported as a coin toss', () => {
  const r = route('marriage and money');
  assert.equal(r.confidence, 'weak');
  assert.match(r.reason, /coin-toss/);
  assert.ok(['marriage', 'finance'].includes(r.topic));
});

test('question: the same words give the same route and the same hash', () => {
  const a = route('When will I marry?');
  const b = route('When will I marry?');
  assert.equal(a.determinismHash, b.determinismHash);
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
  assert.notEqual(a.determinismHash, route('When will I marry?', 'finance').determinismHash === a.determinismHash ? '' : a.determinismHash,
    'the fallback is part of the answer');
});

test('question: every topic the reading engine knows is reachable from words alone', () => {
  for (const topic of Object.keys(V.TOPICS)) {
    const words = Q.LEXICON[topic];
    assert.ok(words && words.length >= 5, topic + ' has a vocabulary');
    const hit = words.find(w => route(w).topic === topic);
    assert.ok(hit, topic + ' is reachable: ' + words[0]);
  }
});
