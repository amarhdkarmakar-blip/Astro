/**
 * UI smoke tests: boots index.html in jsdom, drives every tab and the risky flows
 * (profile validation, ledger resolve/import, audit, wipe) and fails on any
 * uncaught error or leaked HTML entity.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');
const ASSETS = ['js/vendor/astro-data.js', 'js/vendor/precise.js', 'js/ephemeris.js', 'js/vedic.js', 'js/ledger.js', 'js/app.js'];

function boot() {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), {
    url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc
  });
  const { window } = dom;
  window.confirm = () => true;
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  for (const f of ASSETS) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('ui: every tab renders without throwing', () => {
    const { doc, click, errors, screen } = boot();
    assert.match(screen(), /Birth profile/);
    assert.match(screen(), /Graha positions/);
    for (const tab of ['ask', 'ledger', 'audit', 'more', 'chart']) click(`[data-tab="${tab}"]`);
    assert.match(screen(), /Birth profile/);
    assert.deepEqual(errors, []);
  });

  test('ui: chart interactions (style, degrees, all 12 houses, reset)', () => {
    const { doc, click, errors, screen } = boot();
    click('[data-action="style"][data-value="south"]');
    assert.match(screen(), /South Indian/);
    click('[data-action="toggle-degrees"]');
    for (let h = 1; h <= 12; h++) {
      const el = doc.querySelector(`[data-action="select-house"][data-house="${h}"]`);
      assert.ok(el, 'house slot ' + h);
      click(el);
      assert.match(screen(), new RegExp(`House ${h} `));
    }
    click('[data-action="reset-rotate"]');
    assert.match(screen(), /House 1 /);
    assert.deepEqual(errors, []);
  });

  test('ui: profile names with markup are escaped, never rendered as HTML', () => {
    const { doc, window, click, screen } = boot();
    click('[data-action="edit-profile"]');
    const form = doc.getElementById('profileForm');
    form.querySelector('[name="name"]').value = '<img src=x onerror=alert(1)>A & B';
    form.querySelector('[name="date"]').value = '2000-02-29';
    form.querySelector('[name="time"]').value = '23:59';
    form.requestSubmit();
    assert.match(screen(), /2000-02-29/);
    const chip = doc.getElementById('profileChip');
    assert.ok(!chip.textContent.includes('&amp;'), 'chip must not show HTML entities');
    assert.equal(doc.querySelectorAll('#screen img').length, 0, 'markup must not become DOM');
    assert.deepEqual(window.SatyaLedger.getProfile().name.includes('<img'), true);
  });

  test('ui: unknown birth time falls back to 12:00 and stays labelled Unknown', () => {
    const { doc, window, click } = boot();
    click('[data-action="edit-profile"]');
    const form = doc.getElementById('profileForm');
    form.querySelector('[name="date"]').value = '1988-11-02';
    form.querySelector('[name="time"]').value = '';
    form.requestSubmit();
    const saved = window.SatyaLedger.getProfile();
    assert.equal(saved.birthDateTime, '1988-11-02T12:00');
    assert.equal(saved.birthTimeCertainty, 'Unknown');
  });

  test('ui: invalid coordinates are rejected and the old chart survives', () => {
    const { doc, window, click } = boot();
    const before = window.SatyaLedger.getProfile();
    click('[data-action="edit-profile"]');
    const form = doc.getElementById('profileForm');
    form.querySelector('[name="latitude"]').value = '999';
    form.requestSubmit();
    assert.equal(window.SatyaLedger.getProfile(), before, 'profile must not change');
    assert.match(doc.getElementById('toast').textContent, /Latitude/);
  });

  test('ui: reading, determinism check, ledger resolve and audit flow', () => {
    const { doc, window, click, screen, errors } = boot();
    click('[data-tab="ask"]');
    click('[data-action="generate"]');
    assert.match(screen(), /evidence-backed reading/);
    assert.match(screen(), /BPHS-/);
    click('[data-action="verify-determinism"]');
    assert.match(screen(), /identical output hash/);
    click('[data-action="save-claims"]');
    assert.match(screen(), /Prediction Ledger/);
    const entries = window.SatyaLedger.getEntries();
    assert.ok(entries.length >= 3);
    click(`[data-action="resolve"][data-id="${entries[0].id}"][data-status="confirmed"]`);
    assert.equal(window.SatyaLedger.getEntries()[0].status, 'confirmed');
    click('[data-tab="audit"]');
    click('[data-action="sample-audit"]');
    click('[data-action="run-audit"]');
    assert.match(screen(), /Manipulation signals/);
    click('[data-tab="ledger"]');
    click('[data-action="export-ledger"]');   // must not throw without a real download
    click('[data-action="clear-ledger"]');
    assert.equal(window.SatyaLedger.getEntries().length, 0);
    assert.deepEqual(errors, []);
  });

  test('ui: bad import JSON is refused, good import is accepted', () => {
    const { doc, window, click, screen } = boot();
    click('[data-tab="ledger"]');
    click('[data-action="import-ledger"]');
    doc.getElementById('importForm').querySelector('[name="json"]').value = 'not json';
    doc.getElementById('importForm').requestSubmit();
    assert.equal(window.SatyaLedger.getEntries().length, 0);
    click('[data-action="import-ledger"]');
    doc.getElementById('importForm').querySelector('[name="json"]').value = JSON.stringify({
      app: 'Satya', entries: [{ id: 'imp-1', topic: 'career', statement: 'imported claim', evidence: [{ ruleId: 'BPHS-1', fact: 'f' }], window: { start: '2026-01-01', end: '2027-01-01' }, status: 'pending' }]
    });
    doc.getElementById('importForm').requestSubmit();
    assert.equal(window.SatyaLedger.getEntries().length, 1);
    assert.match(screen(), /imported claim/);
  });

  test('ui: erase everything resets profile and ledger', () => {
    const { doc, window, click } = boot();
    click('[data-tab="more"]');
    click('[data-action="wipe-all"]');
    assert.equal(window.SatyaLedger.getEntries().length, 0);
    assert.equal(window.localStorage.getItem('satya.profile.v1'), null);
  });
}
