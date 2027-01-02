/**
 * UI tests for the two trust-and-sky upgrades: the offline all-sky chart
 * (Sky Atlas) and the Calibration & Evidence Lab on the Prediction Ledger.
 * Boots the real index.html in jsdom, exactly as ui.test.js does.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('atlas/calibration UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const ASSETS = [...HTML.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);

function boot(opts) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(HTML, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  const downloads = [];
  window.URL.createObjectURL = blob => { downloads.push(blob); return 'blob:test'; };
  window.URL.revokeObjectURL = () => {};
  if (opts && opts.storage) for (const [k, v] of Object.entries(opts.storage)) {
    window.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }
  for (const f of ASSETS) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  const screen = () => doc.getElementById('screen').textContent;
  click(`[data-tab="${(opts && opts.tab) || 'sky'}"]`);
  return { window, doc, click, errors, screen, downloads };
}

const claim = (i, extra) => Object.assign({
  id: 'ui-claim-' + i,
  createdAt: '2025-01-0' + ((i % 9) + 1) + 'T00:00:00.000Z',
  statement: 'Career claim number ' + i,
  topic: 'career',
  confidence: 'Moderate',
  window: { start: '2025-02-01', end: '2025-12-01' },
  evidence: [{ ruleId: 'BPHS-10.7', fact: '10th lord in the 11th' }],
  status: 'pending',
  profileKey: '["1996-05-14T06:35",20.2961,85.8245,330,"Lahiri"]'
}, extra || {});

if (JSDOM) {
  test('sky atlas UI: the Sky tab draws a real all-sky chart with layers you can toggle', () => {
    const { doc, click, errors, screen } = boot({ tab: 'sky' });
    assert.ok(doc.querySelector('.sky-atlas-svg'), 'the dome is rendered as SVG');
    const svg = doc.querySelector('.sky-atlas-svg');
    assert.ok(svg.querySelectorAll('.sky-stars circle').length >= 20, 'real stars are plotted');
    assert.ok(svg.querySelectorAll('.sky-figures line').length >= 4, 'constellation lines are drawn');
    assert.match(screen(), /All-sky chart/);
    assert.match(screen(), /east is on the left/);
    assert.match(screen(), /Gaia DR3/);
    assert.match(screen(), /Chart hash [0-9a-f]{8}/);

    // Layers toggle off and the DOM actually changes.
    const before = doc.querySelectorAll('.sky-figures line').length;
    click('[data-action="sky-layer"][data-value="figures"]');
    assert.equal(doc.querySelectorAll('.sky-figures').length, 0, 'constellations hidden');
    assert.equal(doc.querySelector('[data-action="sky-layer"][data-value="figures"]').getAttribute('aria-pressed'), 'false');
    click('[data-action="sky-layer"][data-value="figures"]');
    assert.equal(doc.querySelectorAll('.sky-figures line').length, before, 'and restored');

    click('[data-action="sky-layer"][data-value="grid"]');
    assert.equal(doc.querySelectorAll('.sky-grid').length, 0);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('sky atlas UI: measuring another moment redraws the dome, deterministically', () => {
    const { doc, click, errors, screen } = boot({ tab: 'sky' });
    const hashOf = () => (screen().match(/Chart hash ([0-9a-f]{8})/) || [])[1];
    const first = hashOf();
    assert.ok(first);
    const input = doc.getElementById('labAtInput');
    assert.ok(input, 'the atlas shares Sky Lab’s moment');
    input.value = '2027-08-11T03:20';
    click('[data-action="lab-cast"]');
    const second = hashOf();
    assert.notEqual(first, second, 'a different instant draws a different sky');
    // Same moment again gives the same drawing: nothing random, nothing clock-based.
    const again = doc.getElementById('labAtInput');
    again.value = '2027-08-11T03:20';
    click('[data-action="lab-cast"]');
    assert.equal(hashOf(), second);
    assert.deepEqual(errors, []);
  });

  test('calibration UI: the Ledger tab grades itself and refuses to flatter an empty ledger', () => {
    const { errors, screen } = boot({ tab: 'ledger' });
    assert.match(screen(), /Calibration & seals/);
    assert.match(screen(), /No outcomes recorded yet/);
    assert.match(screen(), /nothing to grade|no outcomes yet/i);
    assert.match(screen(), /Brier score/);
    assert.match(screen(), /95% Wilson interval/);
    assert.match(screen(), /Export evidence dossier/);
    assert.match(screen(), /What this can and cannot prove/);
    assert.doesNotMatch(screen(), /NaN|undefined|%null/);
    assert.deepEqual(errors, []);
  });

  test('calibration UI: a seeded ledger shows an interval, a p-value and a clean integrity check', () => {
    const entries = [];
    for (let i = 0; i < 6; i++) entries.push(claim(i, { status: 'confirmed', confidence: 'High' }));
    for (let i = 6; i < 10; i++) entries.push(claim(i, { status: 'not_happened', confidence: 'Low' }));
    const { doc, errors, screen } = boot({ tab: 'ledger', storage: { 'satya.ledger.v1': entries } });
    assert.match(screen(), /6\/10 resolved|6 of 10|6 resolved/i);
    assert.match(screen(), /60\.0%/);
    assert.match(screen(), /p vs coin flip/);
    assert.match(screen(), /points toward|needed before a 10-point edge/);
    // The High band was right 6/6 and the Low band wrong 0/4 — both must show.
    assert.match(screen(), /6\/6/);
    assert.match(screen(), /0\/4/);
    assert.match(screen(), /Integrity check clean/);
    assert.ok(doc.querySelector('#calibration-lab'), 'the lab is addressable');
    assert.doesNotMatch(screen(), /NaN|undefined/);
    assert.deepEqual(errors, []);
  });

  test('calibration UI: a tampered ledger is called out, not silently graded', () => {
    const entries = [
      claim(1, { status: 'confirmed', resolvedAt: '2024-01-05T00:00:00.000Z' }), // before its window
      claim(2, { window: null }),
      claim(2)
    ];
    const { errors, screen } = boot({ tab: 'ledger', storage: { 'satya.ledger.v1': entries } });
    assert.match(screen(), /Ledger integrity/);
    assert.match(screen(), /duplicate claim ID/);
    assert.match(screen(), /before their window opened/);
    assert.match(screen(), /no checkable date window/);
    assert.deepEqual(errors, []);
  });

  test('calibration UI: the dossier exports sealed JSON, and verification accepts only an intact copy', () => {
    const entries = [claim(1, { status: 'confirmed' }), claim(2, { status: 'not_happened' })];
    const { window, doc, click, errors, downloads } = boot({ tab: 'ledger', storage: { 'satya.ledger.v1': entries } });
    click('[data-action="dossier-export"]');
    assert.equal(downloads.length, 1, 'a dossier blob was produced');

    const CALIB = window.SatyaCalibration;
    const sealed = JSON.parse(JSON.stringify(CALIB.dossier(entries)));
    assert.equal(CALIB.verifyDossier(sealed).ok, true);

    // Paste it into the verify sheet: the seal check passes.
    click('[data-action="dossier-verify"]');
    const form = doc.getElementById('dossierForm');
    assert.ok(form, 'verify sheet opens');
    form.querySelector('textarea').value = JSON.stringify(sealed);
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    const out = doc.getElementById('dossierResult');
    assert.match(out.textContent, /Seal verified/);
    assert.match(out.textContent, /holds exactly this ledger|holds a different ledger/);

    // Flip one outcome: the seal check must fail, loudly.
    const tampered = JSON.parse(JSON.stringify(sealed));
    tampered.entries[0].status = tampered.entries[0].status === 'confirmed' ? 'not_happened' : 'confirmed';
    form.querySelector('textarea').value = JSON.stringify(tampered);
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.match(out.textContent, /SEAL MISMATCH/);
    assert.doesNotMatch(out.textContent, /Seal verified/);

    // Garbage input is refused without throwing.
    form.querySelector('textarea').value = 'not json at all';
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.match(out.textContent, /Not JSON/);
    assert.deepEqual(errors, []);
  });

  test('calibration UI: resolving a claim updates the grade immediately', () => {
    const entries = [claim(1, { status: 'pending' }), claim(2, { status: 'pending' })];
    const { doc, click, errors, screen } = boot({ tab: 'ledger', storage: { 'satya.ledger.v1': entries } });
    assert.match(screen(), /No outcomes recorded yet/);
    click('[data-action="resolve"][data-id="ui-claim-1"][data-status="confirmed"]');
    assert.match(screen(), /1 resolved/);
    click('[data-action="resolve"][data-id="ui-claim-2"][data-status="not_happened"]');
    assert.match(screen(), /2 resolved/);
    assert.match(screen(), /50\.0%/);
    assert.deepEqual(errors, []);
    assert.ok(doc.querySelector('.sky-atlas-svg') === null);
  });
}
