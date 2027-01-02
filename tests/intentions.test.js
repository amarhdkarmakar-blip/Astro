const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../www/js/ledger.js');

const store = new Map();
global.localStorage = {
  getItem: key => store.has(key) ? store.get(key) : null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: key => store.delete(key)
};

const PLAN = {
  topic: 'career',
  readingHash: '37ba8cc8',
  profileName: 'Aarav',
  profileKey: 'birth-profile-key',
  action: 'Apply for two roles that match my skills',
  evidence: 'I receive two interview invitations by the review date',
  reviewDate: '2027-02-01'
};

function reset() {
  L.clear();
  L.clearIntentions();
  L.clearJournal();
}

test('reading plans: validate real dates, useful text and future review windows', () => {
  reset();
  const plan = L.normaliseIntention({ ...PLAN, action: '  Apply   for two roles  ' });
  assert.equal(plan.action, 'Apply for two roles');
  assert.equal(plan.kind, 'reading-plan');
  assert.match(plan.id, /^plan-[0-9a-f]{8}$/);
  assert.equal(L.validIntentionDate('2027-02-30'), null);
  assert.equal(L.validIntentionDate('not-a-date'), null);
  assert.throws(() => L.normaliseIntention({ ...PLAN, action: 'x' }), /at least 3 characters/);
  assert.throws(() => L.normaliseIntention({ ...PLAN, evidence: '' }), /Observable evidence/);
  assert.throws(() => L.normaliseIntention({ ...PLAN, reviewDate: '2027-02-30' }), /real review date/);
  assert.throws(() => L.addIntention(PLAN, { today: '2027-02-02' }), /today or later/);
});

test('reading plans: saving is idempotent and never changes astrology accuracy', () => {
  reset();
  const first = L.addIntention(PLAN, { today: '2027-01-02', createdAt: '2027-01-02T00:00:00.000Z' });
  const again = L.addIntention(PLAN, { today: '2027-01-02', createdAt: '2027-01-03T00:00:00.000Z' });
  assert.equal(again.id, first.id);
  assert.equal(L.getIntentions().length, 1, 'the same reading plan is not duplicated');

  L.addClaims([{
    id: 'career-test', topic: 'career', statement: 'A testable classical claim.', status: 'confirmed',
    evidence: [{ ruleId: 'BPHS-10.7', fact: 'A chart fact.' }],
    window: { start: '2027-01-01', end: '2027-02-01' }, createdAt: '2027-01-01T00:00:00.000Z'
  }]);
  L.resolveIntention(first.id, 'completed', 'Both interview invitations arrived.');
  const score = L.scorecard();
  assert.equal(score.total, 1, 'only prediction claims enter the accuracy scorecard');
  assert.equal(score.correct, 1);
  assert.equal(L.getIntentions()[0].status, 'completed');
});

test('reading plans: outcomes require an honest observation and can be reopened', () => {
  reset();
  const plan = L.addIntention(PLAN, { today: '2027-01-02' });
  assert.throws(() => L.resolveIntention(plan.id, 'completed', ''), /short note/);
  L.resolveIntention(plan.id, 'not_completed', 'I did not apply before the review date.');
  assert.equal(L.getIntentions()[0].status, 'not_completed');
  assert.match(L.getIntentions()[0].resolutionNote, /did not apply/);
  L.resolveIntention(plan.id, 'pending');
  assert.equal(L.getIntentions()[0].status, 'pending');
  assert.equal(L.getIntentions()[0].resolutionNote, '');
  assert.equal(L.getIntentions()[0].resolvedAt, null);
  const before = L.getIntentions();
  L.resolveIntention(plan.id, 'invented-status', 'bad');
  assert.deepEqual(L.getIntentions(), before, 'unknown statuses are ignored');
});

test('reading plans: backup export, validated import, delete and one-tap erase', () => {
  reset();
  const plan = L.addIntention(PLAN, { today: '2027-01-02', createdAt: '2027-01-02T00:00:00.000Z' });
  const exported = JSON.parse(L.exportEntries());
  assert.equal(exported.intentions.length, 1);
  assert.equal(exported.intentions[0].id, plan.id);

  L.clearIntentions();
  const imported = L.importIntentions(JSON.stringify({ intentions: [
    exported.intentions[0],
    { ...PLAN, id: 'bad-plan', action: 'x' },
    { ...PLAN, id: 'bad-date-plan', reviewDate: '2027-02-30' }
  ] }));
  assert.equal(imported.added, 1);
  assert.equal(imported.rejected, 2);
  assert.equal(L.getIntentions().length, 1);
  const duplicate = L.importIntentions(JSON.stringify({ intentions: [exported.intentions[0]] }));
  assert.equal(duplicate.added, 0, 're-importing does not duplicate a plan');

  L.removeIntention(plan.id);
  assert.equal(L.getIntentions().length, 0);
  L.addIntention(PLAN, { today: '2027-01-02' });
  L.eraseAll();
  assert.equal(L.getIntentions().length, 0);
  assert.equal(store.has(L.INTENTIONS_KEY), false, 'erase-all removes the personal-data key itself');
});
