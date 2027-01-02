/**
 * Journal tests: one entry per day (upsert), mood validation, streak
 * counting from real consecutive dates, and erase-all clearing the journal.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../www/js/ledger.js');

const store = new Map();
global.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};

test('journal: add, upsert same day, validate mood and date', () => {
  L.clearJournal();
  L.addJournal({ date: '2027-01-01', mood: 'Steady', note: 'first' });
  assert.equal(L.getJournal().length, 1);
  assert.equal(L.journalFor('2027-01-01').mood, 'Steady');
  // same day upserts, does not duplicate
  L.addJournal({ date: '2027-01-01', mood: 'Bright', note: 'updated' });
  assert.equal(L.getJournal().length, 1);
  assert.equal(L.journalFor('2027-01-01').mood, 'Bright');
  assert.equal(L.journalFor('2027-01-01').note, 'updated');
  // unknown mood falls back to Steady; bad date is ignored
  L.addJournal({ date: '2027-01-02', mood: 'Ecstatic', note: '' });
  assert.equal(L.journalFor('2027-01-02').mood, 'Steady');
  L.addJournal({ date: 'not-a-date', mood: 'Steady', note: '' });
  L.addJournal({ date: '2027-02-30', mood: 'Steady', note: '' });
  assert.equal(L.getJournal().length, 2, 'impossible calendar dates are ignored');
  // notes are capped
  L.addJournal({ date: '2027-01-03', mood: 'Quiet', note: 'x'.repeat(900) });
  assert.ok(L.journalFor('2027-01-03').note.length <= 500);
  L.clearJournal();
  assert.equal(L.getJournal().length, 0);
});

test('journal: streak counts consecutive days ending today or yesterday', () => {
  L.clearJournal();
  assert.equal(L.streak('2027-01-05'), 0, 'no entries, no streak');
  L.addJournal({ date: '2027-01-03', mood: 'Steady', note: '' });
  L.addJournal({ date: '2027-01-04', mood: 'Steady', note: '' });
  L.addJournal({ date: '2027-01-05', mood: 'Steady', note: '' });
  assert.equal(L.streak('2027-01-05'), 3, 'three consecutive days ending today');
  assert.equal(L.streak('2027-01-06'), 3, 'yesterday still counts before today is logged');
  L.addJournal({ date: '2027-01-01', mood: 'Steady', note: '' });
  assert.equal(L.streak('2027-01-05'), 3, 'a gap breaks the run (Jan 2 missing)');
  L.addJournal({ date: '2027-01-02', mood: 'Steady', note: '' });
  assert.equal(L.streak('2027-01-05'), 5, 'filling the gap extends the streak');
  L.removeJournal('2027-01-04');
  assert.equal(L.streak('2027-01-05'), 1, 'removing the middle breaks it again');
  L.clearJournal();
});

test('journal: backup import merges valid check-ins and rejects bad records', () => {
  L.clearJournal();
  const result = L.importJournal(JSON.stringify({ journal: [
    { date: '2027-01-01', mood: 'Bright', note: 'from backup' },
    { date: '2027-01-02', mood: 'Quiet', note: 'second' },
    { date: '2027-02-30', mood: 'Steady', note: 'bad date' },
    { date: '2027-01-03', mood: 'Not a mood', note: 'bad mood' }
  ] }));
  assert.equal(result.added, 2);
  assert.equal(result.rejected, 2);
  assert.equal(L.journalFor('2027-01-01').note, 'from backup');
  assert.equal(L.getJournal().length, 2);
  // importing the same backup again updates, rather than duplicates
  const again = L.importJournal(JSON.stringify({ journal: [{ date: '2027-01-01', mood: 'Steady', note: 'updated' }] }));
  assert.equal(again.added, 0);
  assert.equal(L.getJournal().length, 2);
  assert.equal(L.journalFor('2027-01-01').mood, 'Steady');
  L.clearJournal();
});

test('journal: erase-all clears the journal with everything else', () => {
  L.addJournal({ date: '2027-01-01', mood: 'Steady', note: 'x' });
  L.saveProfile({ name: 'Test' });
  assert.ok(L.getJournal().length === 1 && L.getProfile());
  L.eraseAll();
  assert.equal(L.getJournal().length, 0, 'journal erased');
  assert.equal(L.getProfile(), null, 'profile erased');
});
