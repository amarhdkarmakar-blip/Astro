/**
 * Falsifiable-claim contract tests: a claim is not just a window, it can carry
 * an observable test written before the outcome is known, plus a check date.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../www/js/ledger.js');

function freshStorage() {
  const data = new Map();
  global.localStorage = {
    getItem: k => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k)
  };
  return data;
}

test('ledger: setCriterion stores a concrete test, validates input and survives export/import', () => {
  freshStorage();
  L.eraseAll();
  L.addClaims([{
    id: 'career-test', topic: 'career', statement: 'A career shift becomes supported.',
    evidence: [{ ruleId: 'BPHS-10.7', fact: 'fact' }],
    window: { start: '2026-01-01', end: '2027-03-01' }, status: 'pending'
  }]);
  assert.equal(L.setCriterion('career-test', '', '2027-03-01'), null, 'empty test rejected');
  assert.equal(L.setCriterion('missing', 'Something measurable'), null, 'unknown claim rejected');
  const saved = L.setCriterion('career-test', '  I receive a written offer in my field  ', '2027-02-15');
  assert.equal(saved.criterion, 'I receive a written offer in my field');
  assert.equal(saved.checkDate, '2027-02-15');
  assert.ok(saved.criterionSetAt);
  const sc = L.scorecard();
  assert.equal(sc.withCriterion, 1);
  assert.equal(sc.pendingWithCriterion, 1);
  assert.equal(sc.overdue, 0);
  // Export / import round-trip keeps the contract.
  const backup = L.exportEntries();
  L.clear();
  assert.equal(L.importEntries(backup).added, 1);
  assert.equal(L.getEntries()[0].criterion, 'I receive a written offer in my field');
  assert.equal(L.getEntries()[0].checkDate, '2027-02-15');
  L.eraseAll();
});

test('ledger: a claim is due by its check date or its classical window, whichever ends first', () => {
  freshStorage();
  L.eraseAll();
  const base = { status: 'pending', window: { start: '2026-01-01', end: '2027-06-01' }, evidence: [] };
  L.addClaims([
    { ...base, id: 'early', checkDate: '2027-01-01' },
    { ...base, id: 'window', window: { start: '2026-01-01', end: '2026-12-01' } },
    { ...base, id: 'future', checkDate: '2028-01-01' }
  ]);
  const today = '2027-01-02';
  assert.equal(L.isDue(L.getEntries().find(e => e.id === 'early'), today), true);
  assert.equal(L.isDue(L.getEntries().find(e => e.id === 'window'), today), true);
  assert.equal(L.isDue(L.getEntries().find(e => e.id === 'future'), today), false);
  // A later review date cannot push the claim past its classical window.
  assert.equal(L.isDue({
    ...base, id: 'late-review', checkDate: '2028-01-01',
    window: { start: '2026-01-01', end: '2026-12-01' }
  }, today), true, 'the earlier classical window still wins');
  L.resolve('early', 'confirmed');
  assert.equal(L.isDue(L.getEntries().find(e => e.id === 'early'), today), false, 'resolved claims are never due');
  assert.equal(L.scorecard().overdue, 1);
  L.eraseAll();
});

/* ---------------- UI integration ---------------- */
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch { JSDOM = null; }

const ROOT = path.join(__dirname, '..', 'www');
function boot(storage) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  if (storage) for (const [k, v] of Object.entries(storage)) window.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('ledger UI: Define the test records a criterion and shows it on the claim and its receipt', () => {
    const claim = {
      id: 'career-criterion-1', topic: 'career', statement: 'Career indicators are active.',
      evidence: [{ ruleId: 'BPHS-10.7', fact: '10th lord in 11th' }],
      window: { start: '2027-01-01', end: '2028-01-01' },
      createdAt: '2027-01-01T00:00:00.000Z', status: 'pending'
    };
    const { window, doc, click, errors, screen } = boot({ 'satya.ledger.v1': [claim] });
    click('[data-tab="ledger"]');
    assert.match(screen(), /Make each claim testable/);
    assert.match(screen(), /0 of 1 claims have an explicit test/);
    click('[data-action="define-criterion"]');
    const form = doc.getElementById('criterionForm');
    assert.ok(form, 'the criterion form opens in a sheet');
    form.querySelector('[name="criterion"]').value = 'I get a written job offer before 1 Jan 2028';
    form.querySelector('[name="checkDate"]').value = '2028-01-01';
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.match(screen(), /Test you defined: I get a written job offer/);
    assert.match(screen(), /Check by <strong>2028-01-01<\/strong>|Check by 2028-01-01/);
    assert.match(screen(), /1 of 1 claims have an explicit test/);
    assert.deepEqual(errors, []);
    const receipt = window.SatyaShare.claimReceipt(window.SatyaLedger.getEntries()[0]);
    assert.ok(receipt.rows.some(r => r[0] === 'Test defined'), 'the shared receipt carries the test');
    assert.ok(receipt.rows.some(r => r[0] === 'Check on'));
  });
}
