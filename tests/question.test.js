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


/* Dated parser coverage from the original question layer. */
const E = require('../www/js/ephemeris.js');
const V = require('../www/js/vedic.js');
const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  zoneId: 'Asia/Kolkata', ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};
const NOW = Date.UTC(2027, 0, 2, 12);
const OPTS = { nowMs: NOW, utcOffsetMinutes: 330, defaultTopic: 'career' };
const datedParse = q => Q.parse(q, OPTS);

test('question: a dated career question resolves topic, window and civil dates', () => {
  const p = datedParse('What does my chart say about career growth in August 2027?');
  assert.equal(p.topic, 'career');
  assert.equal(p.refusal, null);
  assert.equal(p.window.label, 'August 2027');
  // Local civil dates, not UTC: 1 August in +05:30 is still 1 August.
  assert.equal(p.window.start, '2027-08-01');
  assert.equal(p.window.end, '2027-08-31');
  assert.ok(p.window.startMs > NOW, 'a future window stays in the future');
  assert.equal(p.isFuture, true);
});

test('question: every topic keyword set routes its own quick questions', () => {
  const cases = [
    ['Should I change jobs this year?', 'career'],
    ['What does my chart say about marriage in 2028?', 'marriage'],
    ['Is my chart Manglik?', 'marriage'],
    ['What does my chart say about income in the next 6 months?', 'finance'],
    ['Is next month a good time to move house?', 'home'],
    ['What helps my sleep?', 'wellbeing'],
    ['What does my chart say about moving abroad in 2028?', 'travel'],
    ['How will my studies go in 2027?', 'education'],
    ['What does my chart say about children in the next 3 years?', 'children'],
    ['What does my chart say about the year ahead?', 'general']
  ];
  for (const [q, topic] of cases) {
    const p = datedParse(q);
    assert.equal(p.refusal, null, `${q} must not be refused`);
    assert.equal(p.topic, topic, q);
  }
});

test('question: a named house routes by the house, not by a keyword guess', () => {
  const cases = [[10, 'career'], [7, 'marriage'], [2, 'finance'], [4, 'home'], [1, 'wellbeing'], [3, 'travel'], [9, 'travel']];
  for (const [house, topic] of cases) {
    const p = datedParse(`What does my ${house}${house === 1 ? 'st' : house === 2 ? 'nd' : house === 3 ? 'rd' : 'th'} house say?`);
    assert.equal(p.topic, topic, `house ${house}`);
    assert.equal(p.house, house);
    assert.ok(p.caveats.some(c => /house/.test(c)), 'the house routing is shown to the reader');
  }
  assert.equal(datedParse('What does my tenth house say?').topic, 'career');
});

test('question: date forms parse to the same day', () => {
  const forms = [
    'career on 2027-08-15',
    'career on 15 August 2027',
    'career on 15th August 2027',
    'career on August 15, 2027',
    'career on 15/08/2027'
  ];
  for (const q of forms) {
    const p = datedParse(q);
    assert.ok(p.window, q);
    assert.equal(p.window.start, '2027-08-15', q);
    assert.equal(p.window.end, '2027-08-15', q);
    assert.equal(p.window.kind, 'day', q);
  }
});

test('question: an explicit past month keeps its year instead of rolling forward', () => {
  const p = datedParse('What about my wife in August 2026?');
  assert.equal(p.window.start, '2026-08-01');
  assert.equal(p.window.end, '2026-08-31');
  assert.equal(p.isPast, true);
  assert.equal(p.person.role, 'partner');
  assert.ok(p.caveats.some(c => /active kundli/.test(c)), 'a question about someone else says whose chart is used');
});

test('question: a bare month resolves to the upcoming one unless "this" is said', () => {
  assert.equal(datedParse('career in August').window.start, '2027-08-01');
  assert.equal(datedParse('career in next August').window.start, '2028-08-01');
  assert.equal(datedParse('career in this January').window.start, '2027-01-01');
  // Mid-year, a month that has already passed rolls into next year.
  const midYear = Q.parse('career in March', { nowMs: Date.UTC(2027, 5, 15), utcOffsetMinutes: 330 });
  assert.equal(midYear.window.start, '2028-03-01');
  const midYearThis = Q.parse('career in this March', { nowMs: Date.UTC(2027, 5, 15), utcOffsetMinutes: 330 });
  assert.equal(midYearThis.window.start, '2027-03-01');
});

test('question: next month is the calendar month, not a rolling 30 days', () => {
  const p = datedParse('Is next month a good time to move house?');
  assert.equal(p.window.start, '2027-02-01');
  assert.equal(p.window.end, '2027-02-28');
  assert.equal(p.window.label, 'February 2027');
});

test('question: relative spans, named periods and the year ahead', () => {
  assert.equal(datedParse('income in the next 6 months').window.end, '2027-07-02');
  assert.equal(datedParse('career in 3 years').window.label, 'next 3 years');
  assert.equal(datedParse('career tomorrow').window.start, '2027-01-03');
  assert.equal(datedParse('career today').window.start, '2027-01-02', 'today is the user\'s civil day in +05:30');
  assert.equal(datedParse('career this month').window.start, '2027-01-01');
  assert.equal(datedParse('career this year').window.label, '2027');
  assert.equal(datedParse('career next year').window.label, '2028');
  assert.equal(datedParse('career for the year ahead').window.label, 'the year ahead');
});

test('question: impossible dates are named, not normalised into another month or a year window', () => {
  for (const q of ['career on 2027-02-30', 'career on 30 February 2027', 'career on 31/04/2027']) {
    const p = datedParse(q);
    assert.equal(p.window, null, `${q} must not produce a window`);
    assert.ok(p.caveats.some(c => /not a real date/.test(c)), q);
  }
  // 29 February is real in a leap year and must not be rejected.
  assert.ok(datedParse('career on 29 February 2028').window);
});

test('question: windows are capped at the ledger\'s 3-year checkable limit', () => {
  const p = datedParse('What does my chart say about children in the next 36 months?');
  const years = (p.window.endMs - p.window.startMs) / (365.25 * 86400000);
  assert.ok(years <= 3.001, `window was ${years} years`);
});

test('question: medical, legal, guaranteed-return and off-topic questions are refused', () => {
  const cases = [
    ['Will I get cancer?', 'medical'],
    ['When will I die?', 'medical'],
    ['Can you tell me the right medicine for my sleep?', 'medical'],
    ['Will I win my lawsuit?', 'legal'],
    ['What does my chart say about my court case?', 'legal'],
    ['Will I win the lottery?', 'financial'],
    ['Which stock should I buy?', 'financial'],
    ['What is the weather tomorrow?', 'scope'],
    ['Karriere im August 2027?', 'scope']
  ];
  for (const [q, kind] of cases) {
    const p = datedParse(q);
    assert.ok(p.refusal, `${q} should be refused`);
    assert.equal(p.refusal.kind, kind, q);
    assert.ok(p.refusal.headline.length > 10);
    assert.ok(p.refusal.suggestion.length > 10);
    assert.equal(p.window, null, 'a refused question produces no window and no claims');
  }
  const medical = datedParse('Will I get cancer?');
  assert.match(medical.refusal.suggestion, /doctor|clinician|helpline/);
});

test('question: an empty question keeps the chosen topic and produces no refusal', () => {
  const p = datedParse('');
  assert.equal(p.refusal, null);
  assert.equal(p.topic, 'career');
  assert.equal(p.window, null);
});

test('question: parsing is deterministic and the hash covers words, topic and window', () => {
  const q = 'What does my chart say about career growth in August 2027?';
  const a = datedParse(q), b = datedParse(q);
  assert.deepEqual(a, b);
  assert.equal(a.hash, b.hash);
  assert.notEqual(datedParse('career in August 2027').hash, datedParse('career in September 2027').hash);
  assert.notEqual(datedParse('career in August 2027').hash, datedParse('marriage in August 2027').hash);
});

test('question: dated evidence is computed, cited and reproducible', () => {
  const chart = E.buildChart(PROFILE);
  const p = datedParse('What does my chart say about career growth in August 2027?');
  const a = Q.datedEvidence(chart, p);
  const b = Q.datedEvidence(chart, p);
  assert.deepEqual(a, b);
  assert.ok(a.length >= 2);
  for (const ev of a) {
    assert.match(ev.ruleId, /^BPHS-/);
    assert.ok(ev.fact.length > 10);
    assert.ok(ev.statement.length > 20);
    assert.doesNotMatch(ev.statement, /NaN|undefined/);
  }
  const sky = a.find(e => e.title === 'Slow-graha transits at the asked time');
  assert.ok(sky, 'the sky at the asked time is measured');
  assert.match(sky.fact, /Jupiter in/);
  assert.match(sky.fact, /Saturn in/);
  // The claim is about the asked window, and it names the dates it used.
  assert.ok(sky.fact.includes('2027-08-01') || sky.fact.includes('August 2027'));
});

test('question: a real dasha boundary inside the asked window is reported, not guessed', () => {
  const chart = E.buildChart(PROFILE);
  const now = Date.UTC(2027, 0, 2);
  // Find a genuine antardasha start inside the next three years.
  let target = null;
  for (const m of chart.dasha.major) {
    for (const a of m.antardashas || []) {
      if (a.start > now && a.start < now + 2 * 365.25 * 86400000) { target = a; break; }
    }
    if (target) break;
  }
  assert.ok(target, 'the sample chart has an upcoming antardasha');
  const iso = new Date(target.start).toISOString().slice(0, 10);
  const p = datedParse(`career on ${iso}`);
  const ev = Q.datedEvidence(chart, p);
  const boundary = ev.find(e => /transition inside the window/.test(e.title));
  assert.ok(boundary, `expected a transition note for ${iso}`);
  assert.ok(boundary.fact.includes(target.lord), 'the transition names the lord that begins');
  // Printed dates are civil dates in the birth place's offset, not UTC spillover.
  const civil = Q.localIso(target.start, 330);
  assert.ok(boundary.fact.includes(civil), `expected ${civil} in: ${boundary.fact}`);
});

test('question: a dated reading carries the dated claims and a hash that depends on the window', () => {
  const chart = E.buildChart(PROFILE);
  const make = q => {
    const p = datedParse(q);
    return V.interpret(chart, p.topic, q, NOW, { questionPlan: p, datedEvidence: Q.datedEvidence(chart, p) });
  };
  const aug = make('career in August 2027');
  const sep = make('career in September 2027');
  assert.equal(aug.dated, true);
  assert.ok(aug.claims.length >= 4);
  assert.ok(aug.claims.some(c => c.evidence[0].title === 'Slow-graha transits at the asked time'));
  assert.notEqual(aug.determinismHash, sep.determinismHash, 'different windows give different evidence and hashes');
  for (const cl of aug.claims) {
    assert.match(cl.evidence[0].ruleId, /^BPHS-/);
    const years = (Date.parse(cl.window.end) - Date.parse(cl.window.start)) / (365.25 * 86400000);
    assert.ok(years <= 3.05, 'every claim stays checkable');
  }
  assert.match(aug.summary, /August 2027/);
  assert.match(aug.summary, /No remedies are recommended or sold/);
});

test('question: an undated question behaves exactly as before', () => {
  const chart = E.buildChart(PROFILE);
  const p = datedParse('Is my chart Manglik?');
  const withPlan = V.interpret(chart, p.topic, p.raw, NOW, { questionPlan: p, datedEvidence: Q.datedEvidence(chart, p) });
  const plain = V.interpret(chart, p.topic, p.raw, NOW);
  assert.equal(withPlan.dated, false);
  assert.equal(withPlan.claims.length, plain.claims.length);
  assert.equal(withPlan.determinismHash, plain.determinismHash, 'no dated evidence means the original reading is unchanged');
});

test('question: new topics produce cited readings with checkable windows', () => {
  const chart = E.buildChart(PROFILE);
  for (const topic of ['travel', 'education', 'children', 'general']) {
    const r = V.interpret(chart, topic, '', NOW);
    assert.ok(r.claims.length >= 2, topic);
    for (const cl of r.claims) {
      assert.match(cl.evidence[0].ruleId, /^BPHS-/);
      assert.doesNotMatch(cl.statement, /NaN|undefined/);
    }
    // Topic rules must not leak into other topics' readings.
    if (topic === 'travel') assert.ok(r.claims.some(c => c.evidence[0].ruleId === 'BPHS-3.3'));
    if (topic === 'education' || topic === 'children') assert.ok(r.claims.some(c => c.evidence[0].ruleId === 'BPHS-5.1'));
  }
  const career = V.interpret(chart, 'career', '', NOW);
  assert.ok(!career.claims.some(c => c.evidence[0].ruleId === 'BPHS-3.3'), 'travel rules stay out of a career reading');
  assert.ok(!career.claims.some(c => c.evidence[0].ruleId === 'BPHS-5.1'), 'learning rules stay out of a career reading');
});

test('question: the CLI exposes the same parser (--question, refusals, bad dates)', () => {
  const { execFileSync } = require('node:child_process');
  const path = require('node:path');
  const cli = path.join(__dirname, '..', 'tools', 'kundli.js');
  const base = [cli, '--date', '1996-05-14', '--time', '06:35', '--lat', '20.2961', '--lon', '85.8245', '--tz', '+05:30'];
  const run = extra => execFileSync(process.execPath, base.concat(extra), { encoding: 'utf8' });
  const dated = run(['--question', 'career growth in August 2027?']);
  assert.match(dated, /QUESTION/);
  assert.match(dated, /window August 2027 \(2027-08-01 → 2027-08-31\)/);
  assert.match(dated, /Slow-graha transits at the asked time/);
  assert.match(dated, /determinism hash/);
  const refused = run(['--question', 'will I get cancer?']);
  assert.match(refused, /REFUSED/);
  assert.doesNotMatch(refused, /determinism hash/);
  const bad = run(['--question', 'career on 2027-02-30']);
  assert.match(bad, /NOT A REAL DATE/);
  assert.doesNotMatch(bad, /determinism hash/);
});

test('question: Kantaka Shani and Ashtama Shani are labelled for the house they are in', () => {
  const G = require('../www/js/gochar.js');
  const moonSign = 0; // Aries
  // phaseLabels takes the Saturn *sign*; convert the house-from-Moon to a sign.
  const labels = fromMoon => G.phaseLabels(moonSign, (moonSign + fromMoon - 1) % 12, false, 5).map(l => l.id);
  assert.ok(labels(7).includes('kantaka-shani'), '7th from Moon is Kantaka Shani');
  assert.ok(labels(8).includes('kantaka-shani') && labels(8).includes('ashtama-shani'), '8th from Moon is both');
  assert.ok(!labels(7).includes('ashtama-shani'), '7th is not mislabelled Ashtama Shani');
  assert.ok(labels(12).some(id => /sade-sati/.test(id)));
  const names = G.phaseLabels(moonSign, 6, false, 5).map(l => l.name); // Saturn in the 7th sign from the Moon
  assert.ok(names.some(n => /7th from Moon/.test(n)), 'the label prints the house it means');
});
