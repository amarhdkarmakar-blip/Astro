/**
 * Question understanding: the words in the Ask box must steer the reading.
 *
 * These tests guard the three properties the feature exists for:
 *   — a real question changes the reading (it is not a label any more);
 *   — the reading is still deterministic and still cites chart rules;
 *   — the parse is transparent, so a wrong read is visible and correctable.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const V = require('../www/js/vedic.js');
const QA = require('../www/js/qa.js');
const L = require('../www/js/ledger.js');

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};
const NOW = Date.UTC(2027, 0, 2, 12, 0, 0);

test('qa: a named house picks the topic that house belongs to', () => {
  const cases = [
    ['What does my 7th house say?', 'marriage'],
    ['What does Saturn in my 10th house mean?', 'career'],
    ['Tell me about my 2nd house and Venus', 'finance'],
    ['What does my 4th house hold?', 'home'],
    ['How is my 1st house?', 'wellbeing']
  ];
  for (const [q, topic] of cases) {
    const p = QA.parse(q, { topic: 'career' });
    assert.equal(p.topic, topic, q);
    assert.ok(p.houses.length >= 1, 'house extracted: ' + q);
    assert.equal(p.detectedTopic || p.inferred ? true : false, true, 'a focus was detected: ' + q);
  }
});

test('qa: area words pick the topic in every interface language', () => {
  const cases = [
    ['Will I change jobs this year?', 'career', 'en'],
    ['मेरा करियर कैसा होगा?', 'career', 'hi'],
    ['ମୋର ଚାକିରି କେମିତି ଅଛି?', 'career', 'od'],
    ['என் வேலை எப்படி இருக்கிறது?', 'career', 'ta'],
    ['నా ఉద్యోగం ఎలా ఉంది?', 'career', 'te'],
    ['আমার চাকরি কেমন আছে?', 'career', 'bn'],
    ['When will I get married?', 'marriage', 'en'],
    ['शादी कब होगी?', 'marriage', 'hi'],
    ['எப்போது திருமணம்?', 'marriage', 'ta'],
    ['Should I invest now?', 'finance', 'en'],
    ['क्या मुझे निवेश करना चाहिए?', 'finance', 'hi'],
    ['Will I own a home?', 'home', 'en'],
    ['क्या मेरा अपना घर होगा?', 'home', 'hi'],
    ['How is my health?', 'wellbeing', 'en'],
    ['मेरी सेहत कैसी है?', 'wellbeing', 'hi']
  ];
  for (const [q, topic, lang] of cases) {
    const p = QA.parse(q, { topic: 'career' });
    assert.equal(p.topic, topic, `${lang}: ${q}`);
    assert.equal(p.confidence, 'high', `confident read: ${lang} ${q}`);
  }
});

test('qa: house numbers read in English and in Indic digits and ordinals', () => {
  const cases = [
    ['What does my 7th house say?', [7]],
    ['What does Saturn in my 10th house mean?', [10]],
    ['Tell me about my 2nd house and Venus', [2]],
    ['मेरा 7वां भाव क्या कहता है?', [7]],
    ['আমার ৭ম ঘর কী বলে?', [7]],
    ['నా 10వ ఇల్లు ఏమి చెప్తుంది?', [10]],
    ['ମୋର ୪ତମ ଘର କୀ?', [4]],
    ['My 6th house and Mars', [6]],
    ['house 11 matters', [11]]
  ];
  for (const [q, houses] of cases) {
    const p = QA.parse(q, { topic: 'career' });
    assert.deepEqual(p.houses, houses, q);
  }
});

test('qa: a bhava phrase never reads as the home topic', () => {
  // "house" is an astrological bhava here, not a roof over your head.
  const p = QA.parse('What does my 7th house say?', { topic: 'career' });
  assert.equal(p.topic, 'marriage');
  assert.equal(p.topicHits.length, 0, 'no area keyword fired — the house number did the work');
  const bengali = QA.parse('আমার ৭ম ঘর কী বলে?', { topic: 'career' });
  assert.equal(bengali.topic, 'marriage');
  assert.equal(bengali.topicHits.length, 0, 'Bengali "my" (আমার) must not read as "mother" (মা)');
});

test('qa: grahas are found by name in every script', () => {
  const cases = [
    ['What does Saturn in my 10th house mean?', ['Saturn']],
    ['शनि मेरे 10वें भाव में है', ['Saturn']],
    ['என் 7வது வீட்டில் செவ்வாய்', ['Mars']],
    ['నా 10వ ఇల్లు శని ఏమి చెబుతుంది?', ['Saturn']],
    ['ମୋର ୭ତମ ଘରରେ ମଙ୍ଗଳ', ['Mars']],
    ['আমার ৭ম ঘরে শনি', ['Saturn']]
  ];
  for (const [q, planets] of cases) {
    const p = QA.parse(q, { topic: 'career' });
    assert.deepEqual(p.planets, planets, q);
  }
  // A weekday is not a graha: "गुरुवार" (Thursday) must not read as Jupiter.
  const thursday = QA.parse('गुरुवार को क्या होगा?', { topic: 'career' });
  assert.deepEqual(thursday.planets, [], 'Thursday is not Jupiter');
});

test('qa: time horizons are read, and "next year" moves the window', () => {
  const thisYear = QA.parse('Will I change jobs this year?', { topic: 'career', nowMs: NOW });
  assert.equal(thisYear.time.kind, 'this-year');
  assert.equal(thisYear.time.refMs, NOW);

  const nextYear = QA.parse('What about my career next year?', { topic: 'career', nowMs: NOW });
  assert.equal(nextYear.time.kind, 'next-year');
  assert.equal(new Date(nextYear.time.refMs).getUTCFullYear(), 2028);

  const months = QA.parse('Will my income grow in the next 6 months?', { topic: 'career', nowMs: NOW });
  assert.equal(months.time.kind, 'months');
  assert.equal(months.time.months, 6);

  const hindi = QA.parse('अगले साल करियर कैसा रहेगा?', { topic: 'career', nowMs: NOW });
  assert.equal(hindi.time.kind, 'next-year');

  const when = QA.parse('When will I get married?', { topic: 'marriage', nowMs: NOW });
  assert.equal(when.time.kind, 'when');
});

test('qa: the same question and chart give the same reading; a different question does not', () => {
  const c = E.buildChart(PROFILE);
  const a = QA.answer(c, 'What does my 7th house say about marriage?', { topic: 'career', nowMs: NOW });
  const b = QA.answer(c, 'What does my 7th house say about marriage?', { topic: 'career', nowMs: NOW });
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.claims, b.claims);

  const other = QA.answer(c, 'Will I change jobs this year?', { topic: 'career', nowMs: NOW });
  assert.notEqual(a.determinismHash, other.determinismHash, 'the question changes the reading');
  assert.equal(other.parsed.topic, 'career');
  assert.equal(a.parsed.topic, 'marriage');
});

test('qa: a reading is ledger-shaped and every claim cites a rule and a window', () => {
  const c = E.buildChart(PROFILE);
  const r = QA.answer(c, 'What does my 7th house say about marriage next year?', { topic: 'career', nowMs: NOW });
  assert.ok(r.claims.length >= 3);
  const ids = new Set();
  for (const cl of r.claims) {
    assert.ok(cl.statement && cl.statement.trim(), 'statement');
    assert.ok(cl.evidence && cl.evidence[0] && cl.evidence[0].ruleId, 'cited rule');
    assert.ok(cl.window && cl.window.start && cl.window.end, 'checkable window');
    assert.ok(cl.window.start <= cl.window.end, 'window ordered');
    assert.equal(cl.topic, r.parsed.topic);
    assert.equal(cl.question, 'What does my 7th house say about marriage next year?');
    assert.ok(!ids.has(cl.id), 'claim ids are unique');
    ids.add(cl.id);
  }
  // The ledger accepts them and the scorecard can grade them.
  const saved = L.addClaims(r.claims);
  assert.equal(saved.length, r.claims.length);
  assert.ok(r.determinismHash && /^[0-9a-f]{8}$/.test(r.determinismHash));
});

test('qa: focus findings state the chart exactly as it is', () => {
  const c = E.buildChart(PROFILE);
  const r = QA.answer(c, 'What does my 7th house say? And Saturn.', { topic: 'career', nowMs: NOW });
  assert.equal(r.focus.houses.length, 1);
  const h = r.focus.houses[0];
  assert.equal(h.house, 7);
  assert.equal(h.signName, c.houses[6].signName);
  assert.equal(h.lord, c.houses[6].lord);
  assert.equal(h.lordHouse, c.byName[c.houses[6].lord].house);
  assert.deepEqual(h.occupants, c.houses[6].planets);
  assert.match(h.statement, /7th house/);

  const saturn = r.focus.planets.find(g => g.planet === 'Saturn');
  assert.ok(saturn, 'Saturn focus present');
  assert.equal(saturn.house, c.byName.Saturn.house);
  assert.equal(saturn.signName, c.byName.Saturn.signName);
  assert.deepEqual(saturn.ruledHouses, c.houses.filter(x => x.lord === 'Saturn').map(x => x.house));
});

test('qa: an empty or gibberish question still yields an honest reading', () => {
  const c = E.buildChart(PROFILE);
  for (const q of ['', '   ', 'asdf qwer']) {
    const r = QA.answer(c, q, { topic: 'wellbeing', nowMs: NOW });
    assert.equal(r.parsed.topic, 'wellbeing', 'falls back to the selected topic');
    assert.equal(r.parsed.confidence, 'low');
    assert.match(r.parsed.summary, /no specific area detected/);
    assert.ok(r.claims.length >= 2);
    assert.ok(r.determinismHash);
  }
});

test('qa: a missing chart is an error, not a silent empty reading', () => {
  assert.throws(() => QA.answer(null, 'What does my 7th house say?', { nowMs: NOW }), /chart/i);
  assert.throws(() => QA.answer({}, 'What does my 7th house say?', { nowMs: NOW }), /chart/i);
});

test('qa: the answer is a shareable receipt that carries its hash and the question', () => {
  const S = require('../www/js/share.js');
  const c = E.buildChart(PROFILE);
  const q = 'What does my 7th house say about marriage next year?';
  const r = QA.answer(c, q, { topic: 'career', nowMs: NOW });
  const model = S.readingReceipt(r);
  assert.equal(model.refLabel, 'Determinism hash');
  assert.equal(model.refValue, r.determinismHash);
  assert.equal(model.title, 'Marriage & partnerships');
  assert.match(model.subtitle, /7th house/);
  assert.match(model.block, /BPHS-/, 'the cited claims are in the receipt body');
  const rows = Object.fromEntries(model.rows);
  assert.match(rows['We read your question'], /7th house/);
  assert.equal(model.seal, 'high');
  const text = S.modelToText(model);
  assert.match(text, new RegExp('Determinism hash: ' + r.determinismHash));
  assert.match(text, new RegExp(q));
});

test('qa: the focus window is re-picked over the named houses, not the topic default', () => {
  const c = E.buildChart(PROFILE);
  // A 7th-house question under the career tab must time itself from the 7th
  // house, not from the career houses.
  const focused = QA.answer(c, 'What does my 7th house say?', { topic: 'career', nowMs: NOW });
  const plain = QA.answer(c, 'career', { topic: 'career', nowMs: NOW });
  assert.equal(focused.window.dasha, V.windowFor(c, [...new Set(V.TOPICS.career.houses.concat([7]))], NOW).dasha);
  assert.notEqual(focused.determinismHash, plain.determinismHash);
});

/* ------------------------------------------------------------------ *
 * UI: the Ask screen shows the parse, and the flow still ends in the
 * Ledger. Boots the real index.html exactly as tests/ui.test.js does.
 * ------------------------------------------------------------------ */
let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch { /* jsdom is a devDependency; the engine tests above still run */ }

if (JSDOM) {
  const fs = require('node:fs');
  const path = require('node:path');
  const ROOT = path.join(__dirname, '..', 'www');

  function boot() {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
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
    return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
  }

  test('ui: the Ask screen reads the question live and shows the focus', () => {
    const { window, doc, click, errors, screen } = boot();
    click('[data-tab="ask"]');
    const input = doc.getElementById('questionInput');
    input.value = 'What does my 7th house say about marriage next year?';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    click('[data-action="understand-ask"]');
    assert.match(screen(), /Read as .*Marriage/i, 'the router shows how it read the question');

    click('[data-action="generate"]');
    assert.match(screen(), /What we looked at/);
    assert.match(screen(), /7th house/);
    assert.match(screen(), /next year/);
    assert.match(screen(), /BPHS-/);
    assert.match(screen(), /7th house \(/);

    click('[data-action="verify-determinism"]');
    assert.match(screen(), /identical output hash/);

    // The answer can be shared. (Clicking it in jsdom would hit the unimplemented
    // canvas 2D context, which is a jsdom limitation, not an app path — the
    // receipt model itself is asserted in the engine test above.)
    assert.ok(doc.querySelector('[data-action="share-reading"]'), 'the answer can be shared');

    click('[data-action="save-claims"]');
    const entries = window.SatyaLedger.getEntries();
    assert.ok(entries.length >= 3);
    assert.equal(entries[0].question, 'What does my 7th house say about marriage next year?');
    assert.deepEqual(errors, []);
  });

  test('ui: a quick-question chip fills the box and routes it', () => {
    const { doc, click, errors, screen } = boot();
    click('[data-tab="ask"]');
    const chip = doc.querySelector('[data-action="quick-ask"]');
    assert.ok(chip, 'a quick question is offered');
    click(chip);
    assert.equal(doc.getElementById('questionInput').value, chip.dataset.value, 'the chip fills the box');
    assert.match(doc.getElementById('askRouteLive').textContent, /Understood as|Chosen area|No topic words/, 'the chip is routed and shown');
    assert.deepEqual(errors, []);
  });

  test('ui: a question in Hindi drives a focused reading without errors', () => {
    const { window, doc, click, errors, screen } = boot();
    click('[data-tab="ask"]');
    const input = doc.getElementById('questionInput');
    input.value = 'मेरा 7वां भाव क्या कहता है?';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    click('[data-action="generate"]');
    assert.match(screen(), /marriage & partnerships/);
    assert.match(screen(), /BPHS-/);
    assert.deepEqual(errors, []);
  });
}
