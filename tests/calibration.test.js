/* Calibration Lab: statistical honesty, SHA-256 seals and dossier verification. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const C = require('../www/js/calibration.js');

const claim = (i, opts) => Object.assign({
  id: 'c-' + i,
  createdAt: '2026-01-01T00:00:00.000Z',
  statement: 'Claim ' + i,
  topic: 'career',
  confidence: 'Moderate',
  window: { start: '2026-02-01', end: '2027-02-01' },
  evidence: [{ ruleId: 'BPHS-10.7', fact: '10th lord in 11th' }],
  status: 'pending',
  profileKey: '["1996-05-14T06:35",20.2961,85.8245,330,"Lahiri"]'
}, opts || {});

test('calibration: pure SHA-256 matches Node crypto across UTF-8 and empty input', () => {
  for (const s of ['', 'abc', 'Satya · कुंडली', 'a'.repeat(1000), JSON.stringify([1, 2, 3])]) {
    assert.equal(C.sha256(s), crypto.createHash('sha256').update(s, 'utf8').digest('hex'), JSON.stringify(s.slice(0, 20)));
  }
  assert.match(C.shortHash('satya'), /^[0-9a-f]{8}$/);
});

test('calibration: Wilson intervals are bounded, exact at n=0 and match hand-checkable values', () => {
  assert.deepEqual(C.wilson(0, 0).center, null);
  assert.equal(C.wilson(0, 0).high, 1);
  const w = C.wilson(3, 3);
  assert.ok(w.low > 0.4 && w.low < 0.5, '3/3 is not 100% certain: ' + w.low);
  assert.equal(w.high, 1);
  const half = C.wilson(1, 2);
  assert.ok(half.low < 0.2 && half.high > 0.8);
  assert.ok(Math.abs(C.wilson(50, 100).low - 0.402) < 0.002);
  assert.ok(Math.abs(C.wilson(50, 100).high - 0.598) < 0.002);
});

test('calibration: exact binomial two-sided p-values match known results', () => {
  assert.equal(C.binomialTwoSided(0, 0).pValue, 1);
  assert.equal(C.binomialTwoSided(3, 3).pValue, 0.25, '3/3 vs coin flip');
  assert.equal(C.binomialTwoSided(4, 4).pValue, 0.125, '4/4 vs coin flip');
  assert.equal(C.binomialTwoSided(5, 5).pValue, 0.0625, '5/5 vs coin flip');
  assert.equal(C.binomialTwoSided(6, 6).pValue, 0.03125, '6/6 vs coin flip');
  assert.ok(Math.abs(C.binomialTwoSided(0, 10).pValue - 0.001953125) < 1e-8, '0/10 two-sided');
  assert.equal(C.binomialTwoSided(50, 100).pValue, 1);
  // Symmetry
  assert.equal(C.binomialTwoSided(60, 100).pValue, C.binomialTwoSided(40, 100).pValue);
  // Normal approximation for huge ledgers stays in [0,1] with the exact option's method flag
  assert.equal(C.binomialTwoSided(6000, 10000).method, 'normal-approximation');
  assert.ok(C.binomialTwoSided(6000, 10000).pValue < 1e-10);
});

test('calibration: required sample size and detectable effect are honest about small data', () => {
  assert.equal(C.requiredSampleSize(0.10), 197, '197 resolved claims for 80% power to detect a 10-point effect');
  assert.ok(C.detectableEffect(3) > 0.8, 'three claims can only detect a huge effect');
  assert.ok(C.detectableEffect(197) <= 0.10);
});

test('calibration: Brier score, skill and log loss compare against no-skill baselines', () => {
  const perfect = [claim(1, { confidence: 'High', status: 'confirmed' }), claim(2, { confidence: 'High', status: 'confirmed' })];
  const s = C.scoring(perfect);
  assert.equal(s.n, 2);
  assert.equal(s.brier, 0.0025, '(1 - 0.95)^2');
  assert.ok(s.brierSkill > 0.98);
  assert.ok(s.logLoss > 0 && s.logLoss < 0.06);
  assert.equal(C.scoring([]).brier, null);
  // Unknown confidence is reported as unscored rather than silently assigned a score
  const unknown = [claim(1, { confidence: 'Unknown', status: 'confirmed' })];
  assert.equal(C.scoring(unknown).n, 0);
  assert.equal(C.scoring(unknown).unscored, 1);
});

test('calibration: rule shrinkage keeps small samples from topping the table', () => {
  const many = [];
  for (let i = 0; i < 20; i++) many.push(claim('m' + i, { status: 'confirmed', confidence: 'Moderate' }));
  for (let i = 0; i < 20; i++) many.push(claim('n' + i, { status: 'not_happened', confidence: 'Moderate' }));
  many.push(claim('tiny', { status: 'confirmed', confidence: 'Moderate', evidence: [{ ruleId: 'BPHS-1.1' }] }));
  const rules = C.ruleReliability(many);
  const tiny = rules.find(r => r.rule === 'BPHS-1.1');
  const big = rules.find(r => r.rule === 'BPHS-10.7');
  assert.equal(tiny.raw, 1);
  assert.equal(tiny.maturity, 'too few');
  assert.ok(tiny.low < big.low, 'the Wilson lower bound of 1/1 is far below 20/40');
  assert.equal(rules[0].rule, 'BPHS-10.7', 'a rule tested 40 times outranks one tested once');
});

test('calibration: integrity flags premature resolutions, unbounded windows and duplicates', () => {
  const list = [
    claim(1, { status: 'confirmed', resolvedAt: '2026-01-05T00:00:00.000Z' }),
    claim(2, { window: { start: '2026-02-01', end: '2035-02-01' } }),
    claim(3, { window: null }),
    claim(1, { statement: 'edited copy' })
  ];
  const rep = C.integrity(list);
  assert.equal(rep.duplicates, 1);
  assert.equal(rep.premature, 1);
  assert.equal(rep.unbounded, 1);
  assert.equal(rep.missingWindow, 1);
  assert.equal(rep.issues.length, 4);
  assert.match(rep.seal, /^[0-9a-f]{64}$/);
});

test('calibration: the ledger seal is order-independent and detects silent edits', () => {
  const a = [claim(1, { status: 'confirmed' }), claim(2, { status: 'not_happened' })];
  const b = [a[1], a[0]];
  assert.equal(C.seal(a), C.seal(b), 'sorting by id makes the seal stable');
  const d = C.dossier(a);
  assert.equal(C.verifyDossier(d).ok, true);
  const tampered = Object.assign({}, d, {
    entries: d.entries.map(e => e.id === 'c-1' ? Object.assign({}, e, { status: 'not_happened' }) : e)
  });
  const check = C.verifyDossier(tampered);
  assert.equal(check.ok, false);
  assert.match(check.reason, /SEAL MISMATCH/);
  assert.equal(C.verifyDossier({ entries: a }).ok, false, 'missing seal is rejected');
});

test('calibration: a full report is deterministic and never claims skill from tiny samples', () => {
  const list = [claim(1, { status: 'confirmed' }), claim(2, { status: 'confirmed' }), claim(3, { status: 'confirmed' })];
  const r1 = C.report(list), r2 = C.report(list.slice().reverse());
  assert.deepEqual(r1, r2);
  assert.equal(r1.resolved, 3);
  assert.equal(r1.accuracy, 1);
  assert.equal(r1.chance.pValue, 0.25);
  assert.match(r1.verdict, /Too few resolved claims/);
  assert.match(r1.verdict, /p = 0.25/);
  assert.equal(r1.bands.find(b => b.label === 'Moderate').interpretable, false);
  assert.equal(r1.integrity.seal, C.seal(list));
  assert.ok(r1.caveats.length >= 4);
  assert.equal(C.report([]).verdict, 'No outcomes recorded yet. The ledger has nothing to grade.');
});
