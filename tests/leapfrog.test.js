/**
 * Satya 1.2 "leapfrog" tests: ask-in-your-own-words routing, the Today-in-order
 * checklist + live sky pill, the compatibility share card, and one-tap
 * birthplace / unknown-birth-time onboarding.
 *
 * The routing promises are the product ("say how you understood me, then let
 * the same engine answer"), so the pure tests pin: routing is deterministic,
 * unclear questions route nowhere instead of guessing, single words match on
 * boundaries only, and routing to a topic produces the identical reading as
 * picking that topic by hand. The share-card tests pin the card to the match
 * result verbatim, names escaped. UI tests boot the real index.html.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const E = require('../www/js/ephemeris.js');
const V = require('../www/js/vedic.js');
const M = require('../www/js/match.js');
const ASK = require('../www/js/askguide.js');
const SHC = require('../www/js/sharecard.js');

let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch { JSDOM = null; }
const skipUi = JSDOM ? false : 'jsdom not installed — run npm install';

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const NOW = Date.UTC(2027, 0, 2);

/* ---------------- askguide: pure routing ---------------- */

test('askguide: plain questions route to their topic with the words that matched', () => {
  const cases = [
    ['When will I get married?', 'marriage'],
    ['Should I change jobs this year?', 'career'],
    ['Will my income grow and should I invest?', 'finance'],
    ['Will I own a home?', 'home'],
    ['How is my mind and sleep?', 'wellbeing'],
    ['kab milega paisa?', 'finance'],
    ['meri shaadi kab hogi?', 'marriage'],
    ['मुझे नौकरी कब मिलेगी?', 'career'],
    ['मेरा विवाह कब होगा?', 'marriage']
  ];
  for (const [q, topic] of cases) {
    const r = ASK.classify(q);
    assert.equal(r.topic, topic, q);
    assert.ok(r.matchedTerms.length > 0, q + ' names its evidence');
    assert.ok(r.topicLabel.length > 0, q + ' has a label');
  }
});

test('askguide: timing, decision and year flags are read off the words', () => {
  const t = ASK.classify('When might marriage happen in 2028?');
  assert.equal(t.timing, true);
  assert.equal(t.year, 2028);
  const d = ASK.classify('Should I change jobs this year?');
  assert.equal(d.decision, true);
  assert.equal(d.timing, true);
  const m = ASK.classify('How is my mind right now?', { birthTimeCertainty: 'Unknown' });
  assert.equal(m.moment, true);
  assert.equal(m.suggestPrashna, true, 'moment question + unsettled time suggests Prashna');
  const exact = ASK.classify('How is my mind right now?', { birthTimeCertainty: 'Exact' });
  assert.equal(exact.suggestPrashna, false, 'a settled birth time does not need the suggestion');
});

test('askguide: an unclear question routes nowhere rather than guessing', () => {
  const r = ASK.classify('What is the weather like today?');
  assert.equal(r.topic, null);
  assert.equal(r.confidence, 'unclear');
  assert.match(ASK.explain(r), /will not guess/);
  assert.equal(ASK.classify('').topic, null);
  assert.equal(ASK.classify(null).topic, null);
});

test('askguide: single words match on boundaries, so substrings cannot route', () => {
  // "work" inside "networking" must not fire the career term.
  assert.equal(ASK.classify('networking events this week').topic, null);
  assert.equal(ASK.classify('my artwork portfolio').topic, null);
});

test('askguide: routing is deterministic and ties break by the fixed order', () => {
  const q = 'my partner and my job both changed';
  const a = ASK.classify(q), b = ASK.classify(q);
  assert.equal(a.hash, b.hash);
  assert.deepEqual({ ...a, hash: '' }, { ...b, hash: '' });
  // Equal scores: marriage precedes career in TOPIC_ORDER, every time.
  const tie = ASK.classify('job and shaadi');
  assert.equal(tie.topic, 'marriage');
  assert.ok(tie.alternatives.includes('career'), 'the losing topic is named, not hidden');
});

test('askguide: explain() says how the question was understood, with its terms', () => {
  const r = ASK.classify('Should I change jobs this year?');
  const s = ASK.explain(r);
  assert.match(s, /Read as Career & vocation/);
  assert.match(s, /change jobs/);
  assert.match(s, /decision/);
  assert.match(s, /override/);
});

test('askguide: routing to a topic yields the identical reading as tapping it', () => {
  const q = 'Should I change jobs this year?';
  const routed = ASK.classify(q).topic;
  assert.equal(routed, 'career');
  const viaRoute = V.interpret(chart, routed, q, NOW);
  const viaTap = V.interpret(chart, 'career', q, NOW);
  assert.equal(viaRoute.determinismHash, viaTap.determinismHash);
  assert.equal(viaRoute.topicLabel, 'Career & vocation');
});

test('askguide: follow-ups exist for every topic and fall back safely', () => {
  for (const t of ASK.TOPIC_ORDER) {
    const f = ASK.followUps(t);
    assert.equal(f.length, 3, t);
    assert.ok(f.every(s => typeof s === 'string' && s.length > 3));
  }
  assert.deepEqual(ASK.followUps('nope'), ASK.followUps('career'));
});

/* ---------------- compatibility share card ---------------- */

test('matchcard: prints the computed score, verdict, eight kootas and hash verbatim', () => {
  const partner = E.buildChart({ ...profile, name: 'Diya', birthDateTime: '1998-01-10T10:00', place: 'Cuttack', latitude: 20.4625, longitude: 85.883 });
  const r = M.ashtakoota(chart, partner);
  const svg = SHC.matchCardSvg(r);
  assert.match(svg, new RegExp(`${r.total}`));
  assert.ok(svg.includes('/36 gunas'));
  assert.ok(svg.includes(r.verdict));
  assert.ok(svg.includes(r.determinismHash), 'receipt hash on the card');
  for (const k of r.kootas) {
    assert.ok(svg.includes(k.title), k.title + ' printed');
    assert.ok(svg.includes(`${k.points}/${k.max}`), `${k.title} points printed`);
  }
  assert.ok(svg.includes(r.boy.signName) && svg.includes(r.girl.signName), 'both Moons named');
  assert.ok(svg.includes(r.manglik.boy.label.split('(')[0].trim()), 'Manglik wording carried over');
});

test('matchcard: deterministic, escapes names, and refuses a missing result', () => {
  const evil = E.buildChart({ ...profile, name: '<script>alert(1)</script>', birthDateTime: '1998-01-10T10:00' });
  const r = M.ashtakoota(chart, evil);
  const a = SHC.matchCardSvg(r), b = SHC.matchCardSvg(r);
  assert.equal(a, b);
  assert.ok(!a.includes('<script>alert'), 'a name is not markup');
  assert.throws(() => SHC.matchCardSvg(null), /match result/);
  assert.throws(() => SHC.matchCardSvg({}), /match result/);
});

/* ---------------- UI: today order, live pill, ask flow, onboarding ---------------- */

const HTML = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
const SCRIPTS = [...HTML.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);

function boot() {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(HTML, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  for (const src of SCRIPTS) window.eval(fs.readFileSync(path.join(__dirname, '..', 'www', src), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + (sel && sel.selector ? sel.selector : sel));
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    return el;
  };
  return { window, doc, click, screen: () => doc.getElementById('screen').textContent, errors };
}

test('ui 1.2: Today opens with the in-order checklist and a live sky pill', { skip: skipUi }, t => {
  const { window, doc, screen, click, errors } = boot();
  t.after(() => window.close());
  click('[data-tab="today"]');
  assert.match(screen(), /Today, in order/, 'checklist card present');
  assert.ok(doc.querySelectorAll('.order-row').length >= 4, 'at least four sequenced rows');
  assert.match(screen(), /Checked in|Check in/, 'check-in row first');
  assert.match(screen(), /Ledger|due/, 'ledger row present');
  const pill = doc.getElementById('liveSkyPill');
  assert.ok(pill, 'live sky pill exists in the top bar');
  assert.match(pill.textContent, /☾/, 'pill shows the Moon');
  assert.notEqual(pill.style.display, 'none', 'pill is visible with a computed sky');
  // The checklist is sequenced facts: tapping a row jumps, it does not predict.
  click('.order-row');
  assert.deepEqual(errors, []);
});

test('ui 1.2: Ask understands a typed question, routes it, then generates — override wins', { skip: skipUi }, t => {
  const { window, doc, screen, click, errors } = boot();
  t.after(() => window.close());
  click('[data-tab="ask"]');
  const input = doc.getElementById('questionInput');
  assert.ok(input, 'own-words textarea present');
  input.value = 'Should I change jobs this year?';
  click('[data-action="understand-ask"]');
  assert.match(screen(), /How Satya understood you/, 'routing is shown, not silent');
  assert.match(screen(), /Read as Career & vocation/, 'routed to career');
  const careerBtn = doc.querySelector('[data-action="topic"][data-value="career"]');
  assert.ok(careerBtn.classList.contains('primary'), 'career chip is the active one after routing');
  click('[data-action="generate"]');
  assert.match(screen(), /Your evidence-backed reading/, 'reading generated');
  assert.ok(doc.querySelector('[data-action="copy-reading"]'), 'copy-reading action offered');
  // Override: tap Marriage, regenerate — the manual tap must win over the words.
  click('[data-action="topic"][data-value="marriage"]');
  click('[data-action="generate"]');
  assert.match(screen(), /marriage/i, 'manual override produced the marriage reading');
  assert.match(screen(), /worded|overrode the routed topic/i, 'override is disclosed');
  assert.deepEqual(errors, []);
});

test('ui 1.2: profile sheet — one-tap birthplace and unknown-birth-time toggle', { skip: skipUi }, t => {
  const { window, doc, click, errors } = boot();
  t.after(() => window.close());
  click('[data-tab="chart"]');
  click('[data-action="edit-profile"]');
  const sheetText = doc.getElementById('sheet').textContent;
  assert.match(sheetText, /Popular birthplaces/, 'quick-pick row present');
  assert.match(sheetText, /don't know my birth time/i, 'unknown-time option present');
  click('[data-action="popular-place"][data-value="Cuttack"]');
  assert.equal(doc.querySelector('#profileForm [name="placeName"]').value, 'Cuttack', 'chip fills the place name');
  assert.ok(Number(doc.getElementById('lat').value) > 20 && Number(doc.getElementById('lat').value) < 21, 'chip fills coordinates');
  const unknown = doc.getElementById('unknownTime');
  unknown.checked = true;
  unknown.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal(doc.querySelector('#profileForm [name="time"]').disabled, true, 'time field disables');
  assert.equal(doc.querySelector('#profileForm [name="birthTimeCertainty"]').value, 'Unknown', 'certainty becomes Unknown');
  assert.deepEqual(errors, []);
});

test('ui 1.2: Match result offers the compatibility share card', { skip: skipUi }, t => {
  const { window, doc, screen, click, errors } = boot();
  t.after(() => window.close());
  click('[data-tab="match"]');
  const form = doc.getElementById('matchForm');
  assert.ok(form, 'match form present');
  form.querySelector('[name="name"]').value = 'Diya';
  form.querySelector('[name="date"]').value = '1998-01-10';
  form.querySelector('[name="time"]').value = '10:00';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(screen(), /\/36 gunas/, 'match computed');
  assert.ok(doc.querySelector('[data-action="match-share"]'), 'share-card action offered with the result');
  assert.ok(doc.querySelector('[data-action="match-copy"]'), 'copy receipt offered too');
  click('[data-action="match-share"]');
  const sheet = doc.getElementById('sheet');
  assert.match(sheet.textContent, /compatibility card/i, 'preview sheet opens');
  assert.ok(sheet.querySelector('svg'), 'card preview is drawn');
  assert.ok(sheet.querySelector('[data-action="match-share-download"]'), 'download offered');
  assert.deepEqual(errors, []);
});

test('ui 1.2: Match draws the overlay, composite and Davison as wheels', { skip: skipUi }, t => {
  const { window, doc, screen, click, errors } = boot();
  t.after(() => window.close());
  click('[data-tab="match"]');
  const form = doc.getElementById('matchForm');
  form.querySelector('[name="name"]').value = 'Diya';
  form.querySelector('[name="date"]').value = '1998-01-10';
  form.querySelector('[name="time"]').value = '10:00';
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(screen(), /\/36 gunas/, 'match computed');
  const legend = doc.querySelector('.syn-legend');
  assert.ok(legend, 'overlay wheel legend present');
  assert.match(legend.textContent, /inner/, 'native ring named');
  assert.match(legend.textContent, /outer/, 'partner ring named');
  assert.match(screen(), /Chords are the cross-aspects/, 'wheel explains its chords');
  assert.ok(doc.querySelectorAll('.aspect').length > 0, 'cross-aspect chords drawn on the overlay wheel');
  const wheelTitle = doc.querySelector('svg[x]') || doc.querySelector('#screen svg[aria-label*="overlay wheel"]');
  assert.ok(wheelTitle, 'overlay wheel svg present');
  // Composite and Davison now draw as sidereal wheels with their own aspects.
  click('[data-action="overlay-kind"][data-value="composite"]');
  assert.match(screen(), /midpoints/, 'composite kind selected');
  let wheel = doc.querySelector('#screen svg[viewBox="0 0 340 340"]');
  assert.ok(wheel, 'composite wheel drawn');
  click('[data-action="overlay-kind"][data-value="davison"]');
  wheel = doc.querySelector('#screen svg[viewBox="0 0 340 340"]');
  assert.ok(wheel, 'davison wheel drawn');
  assert.match(screen(), /real chart cast/, 'davison note still printed');
  assert.deepEqual(errors, []);
});
