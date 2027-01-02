/**
 * Voice-input UI tests. A microphone button that does nothing is worse than no
 * button, so this boots the real index.html, installs a fake speech engine on
 * the window, and checks the words actually arrive where the user needs them:
 * the global search box and the Ask question. It also checks the two failure
 * paths a phone will hit — no engine at all, and a refused microphone.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('voice UI tests (skipped: jsdom not installed)', () => {});
}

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
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    return el;
  };
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

/** A speech engine that can be driven from a test. */
function fakeEngine(state) {
  return function FakeRecognition() {
    state.instances.push(this);
    this.start = () => { this.started = true; };
    this.emit = (text, isFinal) => this.onresult({
      resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })]
    });
  };
}

if (JSDOM) {
  test('voice UI: dictating into the search box filters the index', () => {
    const { window, doc, click, errors } = boot();
    const state = { instances: [] };
    window.SpeechRecognition = fakeEngine(state);
    click('#searchBtn');
    click('[data-action="dictate-search"]');
    assert.equal(state.instances.length, 1, 'an engine session was opened');
    assert.equal(state.instances[0].started, true);
    const input = doc.getElementById('searchInput');
    state.instances[0].emit('sade sa', false);
    assert.equal(input.value, 'sade sa', 'interim words appear as you speak');
    state.instances[0].emit('sade sati', true);
    assert.equal(input.value, 'sade sati', 'the settled phrase stays in the box');
    assert.match(doc.getElementById('searchResults').textContent, /Sade Sati/i, 'the search actually re-ran');
    assert.deepEqual(errors, []);
  });

  test('voice UI: dictating a question fills the Ask field, which the reading then uses', () => {
    const { window, doc, click, errors } = boot();
    const state = { instances: [] };
    window.SpeechRecognition = fakeEngine(state);
    click('.tab[data-tab="ask"]');
    assert.match(doc.getElementById('screen').textContent, /browser's own speech engine/, 'the disclosure is on the card');
    click('[data-action="dictate-ask"]');
    assert.equal(state.instances.length, 1);
    state.instances[0].emit('Will my career change this year', true);
    assert.equal(doc.getElementById('questionInput').value, 'Will my career change this year');
    click('[data-action="generate"]');
    assert.match(doc.getElementById('screen').textContent, /Will my career change this year/,
      'the dictated question is carried into the ledger entry');
    assert.deepEqual(errors, []);
  });

  test('voice UI: without an engine the button explains itself instead of failing quietly', () => {
    const { window, doc, click } = boot();
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
    click('#searchBtn');
    click('[data-action="dictate-search"]');
    assert.match(doc.getElementById('toast').textContent, /no speech input/i, 'a plain message, with the keyboard offered');
    assert.deepEqual(doc.getElementById('toast').textContent.includes('Type'), true);
  });

  test('voice UI: a refused microphone is surfaced, and the button stops being busy', () => {
    const { window, doc, click } = boot();
    const state = { instances: [] };
    window.SpeechRecognition = fakeEngine(state);
    click('#searchBtn');
    click('[data-action="dictate-search"]');
    state.instances[0].onerror({ error: 'not-allowed' });
    assert.match(doc.getElementById('toast').textContent, /Microphone access was refused/);
    state.instances[0].onend();
    // the guard is released: a second tap opens a fresh session
    click('[data-action="dictate-search"]');
    assert.equal(state.instances.length, 2);
  });
}
