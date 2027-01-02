/**
 * Deterministic question router tests: pure keyword routing, six scripts,
 * ambiguity reporting, determinism, and the UI receipt that shows its working.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Q = require('../www/js/question.js');

const TOPICS = ['career', 'marriage', 'finance', 'home', 'wellbeing'];
const parse = (q, fallback) => Q.parse(q, TOPICS, fallback || 'career');

test('question: routing is deterministic and prints the exact words it used', () => {
  const a = parse('When is my next career shift?');
  const b = parse('When is my next career shift?');
  assert.deepEqual(a, b, 'same question gives the same receipt');
  assert.equal(a.topic, 'career');
  assert.ok(a.matched.includes('career'));
  assert.ok(a.matched.includes('shift'));
  assert.equal(a.focus.id, 'timing');
  assert.match(a.parseHash, /^[0-9a-f]{8}$/);
  assert.equal(Q.hashOf('same'), Q.hashOf('same'));
  assert.notEqual(Q.hashOf('same'), Q.hashOf('different'));
  assert.match(a.explanation, /career/);
});

test('question: distinct topics route to distinct engines', () => {
  assert.equal(parse('Will my income grow in 2027?').topic, 'finance');
  assert.equal(parse('Should I marry this year?').topic, 'marriage');
  assert.equal(parse('Will I own a home and move?').topic, 'home');
  assert.equal(parse('How is my mind right now?').topic, 'wellbeing');
  assert.equal(parse('What does my chart say about my job?').topic, 'career');
});

test('question: timeframe and focus are noticed without inventing a forecast', () => {
  const y = parse('Will I get a promotion in 2028?');
  assert.equal(y.topic, 'career');
  assert.equal(y.timeframe.id, 'calendar_year');
  assert.equal(y.focus.id, 'yes_no');
  assert.equal(parse('this year').timeframe.id, 'year');
  assert.equal(parse('right now').timeframe.id, 'now');
  assert.equal(parse('next two years').timeframe.id, 'two_years');
  assert.equal(parse('what does my 7th house say?').focus.id, 'house');
  assert.equal(parse('a plain sentence').timeframe, null);
});

test('question: overlapping vocabulary is reported rather than hidden', () => {
  const p = parse('Will my salary and property grow?', 'career');
  assert.ok(p.ambiguous.length >= 1, 'overlapping topics are listed');
  assert.ok(p.ambiguous.every(a => a.matched.length > 0));
  // Latin matching uses word boundaries, so "network" is not "work".
  assert.equal(parse('network').topic, 'career');
  assert.deepEqual(parse('network').matched, []);
});

test('question: unrecognised questions fall back to the manual topic and say so', () => {
  const p = parse('xyzzy qwerty', 'wellbeing');
  assert.equal(p.topic, 'wellbeing');
  assert.equal(p.recognised, false);
  assert.deepEqual(p.matched, []);
  assert.match(p.explanation, /No topic keywords recognised/);
  assert.deepEqual(parse('').matched, []);
});

test('question: six scripts — English, Hindi, Odia, Tamil, Telugu, Bengali', () => {
  const cases = [
    ['क्या मुझे इस साल नौकरी मिलेगी?', 'career'],
    ['क्या मेरी शादी होगी?', 'marriage'],
    ['घर और परिवार के बारे में', 'home'],
    ['मानसिक शांति और नींद', 'wellbeing'],
    ['ଏହି ବର୍ଷ ମୋର ଚାକିରି ହେବ କି?', 'career'],
    ['ବିବାହ କେବେ ହେବ?', 'marriage'],
    ['ଟଙ୍କା ଓ ଆୟ', 'finance'],
    ['இந்த ஆண்டு திருமணம் எப்போது?', 'marriage'],
    ['வேலை மற்றும் பணி', 'career'],
    ['ఇల్లు మరియు కుటుంబం', 'home'],
    ['ఆదాయం ఎప్పుడు పెరుగుతుంది?', 'finance'],
    ['এই বছর চাকরি কবে হবে?', 'career'],
    ['মন ও ঘুমের কথা', 'wellbeing']
  ];
  for (const [text, expected] of cases) {
    assert.equal(parse(text).topic, expected, text);
  }
  // The lexicon covers all six scripts for every topic.
  const scripts = [/^[a-z ]+$/, /[\u0900-\u097F]/, /[\u0B00-\u0B7F]/, /[\u0B80-\u0BFF]/, /[\u0C00-\u0C7F]/, /[\u0980-\u09FF]/];
  for (const topic of TOPICS) {
    const blob = Q.LEXICON[topic].join(' ');
    for (const re of scripts) {
      assert.ok(Q.LEXICON[topic].some(w => re.test(w)), `${topic} has all six scripts`);
    }
  }
});

/* ---------------- UI integration ---------------- */
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch { JSDOM = null; }

const ROOT = path.join(__dirname, '..', 'www');
function boot() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  const typeIn = (sel, value) => {
    const el = doc.querySelector(sel);
    assert.ok(el, 'missing element: ' + sel);
    el.value = value;
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  click('[data-tab="ask"]');
  return { window, doc, click, typeIn, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('question UI: free text shows the parse receipt and routes the reading', () => {
    const { doc, click, typeIn, errors, screen } = boot();
    assert.match(screen(), /How Satya read your question/);
    typeIn('#questionInput', 'Will my income grow in 2027?');
    assert.match(doc.getElementById('parseReceipt').textContent, /income/);
    assert.match(doc.getElementById('parseReceipt').textContent, /calendar year 2027/);
    assert.match(doc.getElementById('parseReceipt').textContent, /No AI/);
    click('[data-action="generate"]');
    assert.match(screen(), /Money & stability/, 'question routed the engine to finance');
    assert.match(screen(), /Question routed to/);
    click('[data-action="verify-determinism"]');
    assert.match(screen(), /identical output hash/, 'routing did not break determinism');
    assert.deepEqual(errors, []);
  });

  test('question UI: a "when" question surfaces the dated claim first, and the ledger keeps the receipt', () => {
    const { doc, click, typeIn, errors, screen } = boot();
    typeIn('#questionInput', 'When is my next career shift?');
    click('[data-action="generate"]');
    assert.match(screen(), /timing claim shown first/);
    const firstClaim = doc.querySelector('.claim');
    assert.match(firstClaim.textContent, /BPHS-5\.2/, 'the dasha-window claim is first');
    click('[data-action="save-claims"]');
    const entries = JSON.parse(doc.defaultView.localStorage.getItem('satya.ledger.v1'));
    assert.ok(entries.some(e => e.question === 'When is my next career shift?' && e.parseHash && e.parsedTopic === 'career'),
      'saved claims carry the question and its deterministic parse hash');
    assert.match(screen(), /routed to Career/);
    assert.deepEqual(errors, []);
  });

  test('question UI: quick-ask chips and manual topic override both update the receipt', () => {
    const { doc, click, errors, screen } = boot();
    click('[data-action="quick-ask"]');
    assert.match(screen(), /Words matched/);
    click('[data-action="topic"][data-value="home"]');
    assert.match(doc.getElementById('parseReceipt').textContent, /Home & property/);
    assert.deepEqual(errors, []);
  });
}
