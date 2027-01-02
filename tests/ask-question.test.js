/* UI tests for the Ask tab's question layer: a typed question is parsed and
 * shown before the reading, dated questions produce dated measurements, and a
 * question a chart cannot answer is refused instead of generating prose. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('Ask question UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');

function boot(opts) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  if (opts && opts.storedProfile !== undefined) {
    window.localStorage.setItem('satya.profile.v1', JSON.stringify(opts.storedProfile));
  }
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  const type = (sel, value) => {
    const el = doc.querySelector(sel);
    assert.ok(el, 'missing field: ' + sel);
    el.value = value;
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  click('[data-tab="ask"]');
  return { window, doc, click, type, errors, screen: () => doc.getElementById('screen').textContent };
}

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  zoneId: 'Asia/Kolkata', ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

if (JSDOM) {
  test('ask ui: typing a dated question shows the parse, then computes dated evidence', () => {
    const { window, click, type, errors, screen } = boot({ storedProfile: PROFILE });
    type('#questionInput', 'What does my chart say about career growth in August 2027?');
    // The parse preview appears as the reader types, before any reading exists.
    assert.match(screen(), /How I read your question/);
    assert.match(screen(), /August 2027/);
    click('[data-action="generate"]');
    assert.match(screen(), /Your evidence-backed reading/);
    assert.match(screen(), /How I read your question/);
    assert.match(screen(), /August 2027/);
    assert.match(screen(), /Dated measurements/);
    assert.match(screen(), /Slow-graha transits at the asked time/);
    assert.match(screen(), /BPHS-3\.3/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    click('[data-action="verify-determinism"]');
    assert.match(screen(), /identical output hash/);
    click('[data-action="save-claims"]');
    assert.match(screen(), /Prediction Ledger/);
    const entries = window.SatyaLedger.getEntries();
    assert.ok(entries.length >= 4);
    assert.ok(entries.every(e => e.window && e.window.start <= e.window.end));
    assert.deepEqual(errors, []);
  });

  test('ask ui: a medical question is refused and generates no reading or claims', () => {
    const { window, click, type, errors, screen } = boot({ storedProfile: PROFILE });
    type('#questionInput', 'Will I get cancer?');
    click('[data-action="generate"]');
    assert.match(screen(), /Honest refusal/);
    assert.match(screen(), /will not answer medical questions/i);
    assert.match(screen(), /doctor/);
    assert.doesNotMatch(screen(), /Your evidence-backed reading/);
    assert.doesNotMatch(screen(), /Save \d+ claims to Ledger/);
    assert.equal(window.SatyaLedger.getEntries().length, 0, 'a refused question logs nothing');
    assert.deepEqual(errors, []);
  });

  test('ask ui: off-topic and impossible-date questions say so instead of guessing', () => {
    const { click, type, errors, screen } = boot({ storedProfile: PROFILE });
    type('#questionInput', 'What is the weather tomorrow?');
    click('[data-action="generate"]');
    assert.match(screen(), /outside what Satya can compute/);
    assert.doesNotMatch(screen(), /Your evidence-backed reading/);
    type('#questionInput', 'career on 2027-02-30');
    click('[data-action="generate"]');
    assert.match(screen(), /not a real date/);
    assert.doesNotMatch(screen(), /Your evidence-backed reading/);
    assert.deepEqual(errors, []);
  });

  test('ask ui: a quick-question chip answers in one tap with a dated window', () => {
    const { doc, click, errors, screen } = boot({ storedProfile: PROFILE });
    const chip = [...doc.querySelectorAll('[data-action="quick-ask"]')]
      .find(b => /career growth in/.test(b.dataset.value || ''));
    assert.ok(chip, 'the career topic offers a dated quick question');
    const asked = chip.dataset.value;
    const month = /in ([A-Z][a-z]+ \d{4})\?/.exec(asked);
    assert.ok(month, `the chip asks about a named month and year: ${asked}`);
    click(chip);
    assert.equal(doc.getElementById('questionInput').value, asked, 'the asked words are mirrored into the field');
    assert.match(screen(), /Your evidence-backed reading/);
    assert.match(screen(), new RegExp(month[1].replace(' ', '\\s+')));
    assert.match(screen(), /Slow-graha transits/);
    assert.deepEqual(errors, []);
  });

  test('ask ui: a question about someone else says which kundli is being read', () => {
    const { click, type, errors, screen } = boot({ storedProfile: PROFILE });
    type('#questionInput', 'What about my wife in 2028?');
    click('[data-action="generate"]');
    assert.match(screen(), /active kundli/);
    assert.match(screen(), /Switch profiles/);
    assert.deepEqual(errors, []);
  });

  test('ask ui: the search index reaches the dated-ask and refusal screens', () => {
    const { window, doc, click, errors } = boot({ storedProfile: PROFILE });
    click('#searchBtn');
    const input = doc.getElementById('searchInput');
    input.value = 'refuse medical';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    const hits = doc.getElementById('searchResults').textContent;
    assert.match(hits, /Honest refusals/);
    input.value = 'ask with a date';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.match(doc.getElementById('searchResults').textContent, /Ask with a date/);
    click('[data-tab="ask"]');
    assert.deepEqual(errors, []);
  });
}
