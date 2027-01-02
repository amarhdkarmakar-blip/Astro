/**
 * UI click-through tests for Sky Dome and the Evidence Lab (jsdom).
 * Boots index.html with exactly the scripts the page loads, so a missing
 * <script> tag or offline-cache entry fails here as it would in the APK.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch { JSDOM = null; }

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
  // Pin the clock: the dome is drawn for "now", so a minute boundary landing
  // between two renders would change its hash and make the toggle-back
  // assertion flaky. A fixed instant also makes the test replayable.
  window.Date.now = () => Date.UTC(2027, 0, 2, 8, 30, 0);
  if (opts && opts.storage) for (const [k, v] of Object.entries(opts.storage)) {
    window.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  const startTab = (opts && opts.tab) || 'chart';
  if (startTab !== 'today') click(`[data-tab="${startTab}"]`);
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('evidence-ui: the Sky tab draws a real horizon dome with a natal cusp overlay', () => {
    const { doc, click, errors, screen } = boot();
    click('[data-tab="sky"]');
    assert.ok(doc.querySelector('#sky-dome svg.sky-dome'), 'dome SVG is rendered');
    assert.match(screen(), /The sky above you/);
    assert.match(screen(), /azimuthal equidistant/);
    assert.match(screen(), /hash [0-9a-f]{8}/);
    const first = doc.querySelector('#sky-dome svg.sky-dome').outerHTML;
    click('[data-action="dome-overlay"]');
    assert.notEqual(doc.querySelector('#sky-dome svg.sky-dome').outerHTML, first, 'overlay toggles the SVG');
    assert.match(screen(), /Natal cusps off/);
    click('[data-action="dome-overlay"]');
    assert.equal(doc.querySelector('#sky-dome svg.sky-dome').outerHTML, first, 'toggling back restores it');
    const hashBefore = /hash ([0-9a-f]{8})/.exec(screen())[1];
    click('[data-action="dome-step"][data-hours="3"]');
    const hashAfter = /hash ([0-9a-f]{8})/.exec(screen())[1];
    assert.notEqual(hashAfter, hashBefore, 'scrubbing time recomputes the dome');
    click('[data-action="dome-step"][data-hours="0"]');
    assert.match(screen(), /hash [0-9a-f]{8}/);
    assert.deepEqual(errors, []);
  });

  test('evidence-ui: the Evidence Lab never calls a single hit an accuracy rate', () => {
    const { click, errors, screen } = boot({ tab: 'ledger' });
    const text = screen();
    assert.match(text, /Evidence Lab/);
    assert.match(text, /Wilson 95% · Jeffreys prior/);
    assert.equal(/No data/.test(text), true, 'an empty ledger says there is no data');
    assert.match(text, /—\s*Observed/);
    assert.match(text, /Sky Witness/);
    assert.deepEqual(errors, []);
  });

  test('evidence-ui: seeded outcomes show shrunk estimates, intervals and confidence calibration', () => {
    const entries = [];
    for (let i = 0; i < 6; i++) entries.push({
      id: 'c' + i, statement: 'Claim ' + i, status: i < 5 ? 'confirmed' : 'not_happened',
      topic: 'career', confidence: 'Moderate',
      evidence: [{ ruleId: 'BPHS-10.7', fact: '10th lord in 11th' }],
      window: { start: '2026-01-01', end: '2026-12-31' }, createdAt: '2026-01-01T00:00:00Z'
    });
    for (let i = 0; i < 6; i++) entries.push({
      id: 'l' + i, statement: 'Claim L' + i, status: i < 1 ? 'confirmed' : 'not_happened',
      topic: 'marriage', confidence: 'Low–moderate',
      evidence: [{ ruleId: 'BPHS-7.2', fact: '7th lord' }],
      window: { start: '2026-01-01', end: '2026-12-31' }, createdAt: '2026-01-01T00:00:00Z'
    });
    const { click, errors, screen } = boot({ tab: 'ledger', storage: { 'satya.ledger.v1': entries } });
    const text = screen();
    assert.match(text, /Confidence calibration/);
    assert.match(text, /Moderate\s*83%/);
    assert.match(text, /Low–moderate\s*17%/);
    assert.match(text, /higher-confidence claims have held up more often/);
    assert.match(text, /BPHS-10\.7/);
    assert.match(text, /95% interval/);
    assert.match(text, /Shrunk estimate/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('evidence-ui: Sky Witness proves a real date, rejects a wrong date and audits the year', () => {
    const { doc, click, errors, screen } = boot({ tab: 'ledger' });
    click('[data-action="witness-sample"]');
    assert.match(screen(), /confirmed/);
    assert.match(screen(), /Measured instant/);
    assert.match(screen(), /Independent 6-hour scan/);
    assert.match(screen(), /Hash [0-9a-f]{8}/);

    const input = doc.getElementById('witnessInput');
    input.value = 'Saturn conjunct Moon on 2027-02-27';
    click('[data-action="witness-verify"]');
    assert.match(screen(), /off by days/);

    click('[data-action="witness-audit"]');
    assert.match(screen(), /agreed within 1 second/);
    assert.match(screen(), /max \d+ ms/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('evidence-ui: a Year Ahead row can be verified directly in the Evidence Lab', () => {
    const { click, errors, screen } = boot({ tab: 'more' });
    click('[data-action="witness-contact"][data-index="0"]');
    assert.equal(screen().includes('Sky Witness'), true, 'lands on the Evidence Lab');
    assert.match(screen(), /confirmed/);
    assert.deepEqual(errors, []);
  });

  test('evidence-ui: global search finds both new tools', () => {
    const { doc, click, errors } = boot();
    click('#searchBtn');
    const input = doc.getElementById('searchInput');
    input.value = 'sky dome';
    input.dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }));
    assert.match(doc.getElementById('searchResults').textContent, /Sky Dome/);
    input.value = 'wilson interval';
    input.dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }));
    assert.match(doc.getElementById('searchResults').textContent, /Evidence Lab/);
    assert.deepEqual(errors, []);
  });
}
