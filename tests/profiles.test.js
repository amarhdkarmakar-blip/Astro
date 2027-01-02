/**
 * Family kundlis (www/js/profiles.js): migration from the single-profile
 * era, active-mirror agreement with satya.profile.v1, add/switch/copy/
 * delete semantics, and erasure. Uses a fake localStorage so the module's
 * real storage paths run unchanged.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

function freshEnv(seedMirror) {
  const store = new Map();
  const fake = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  global.localStorage = fake;
  if (seedMirror) fake.setItem('satya.profile.v1', JSON.stringify(seedMirror));
  delete require.cache[require.resolve('../www/js/profiles.js')];
  delete require.cache[require.resolve('../www/js/ledger.js')];
  return { store, PROF: require('../www/js/profiles.js'), L: require('../www/js/ledger.js') };
}

const base = over => Object.assign({
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
}, over || {});

test('profiles: a pre-profiles install migrates its saved chart, asking nothing', () => {
  const { PROF } = freshEnv(base());
  const list = PROF.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Aarav');
  assert.equal(PROF.active().name, 'Aarav');
  // idempotent: syncing again does not duplicate the migrated kundli
  PROF.syncFromMirror(); PROF.syncFromMirror();
  assert.equal(PROF.list().length, 1);
});

test('profiles: empty device stays empty (no sample chart is invented or saved)', () => {
  const { PROF } = freshEnv(null);
  assert.deepEqual(PROF.list(), []);
  assert.equal(PROF.active(), null);
  assert.equal(PROF.activeId(), null);
});

test('profiles: setActive mirrors the plain profile to satya.profile.v1', () => {
  const { PROF, L } = freshEnv(null);
  const a = PROF.add(base());
  const b = PROF.add(base({ name: 'Priya', birthDateTime: '1998-01-02T03:04', place: 'Cuttack' }));
  PROF.setActive(b.id);
  const mirror = L.getProfile();
  assert.equal(mirror.name, 'Priya');
  assert.equal(mirror.id, undefined, 'the mirror is the plain profile older readers expect — no collection id');
  assert.equal(PROF.active().name, 'Priya');
  PROF.setActive(a.id);
  assert.equal(L.getProfile().name, 'Aarav');
});

test('profiles: update of the active kundli re-mirrors; update of an inactive one does not switch', () => {
  const { PROF, L } = freshEnv(null);
  const a = PROF.add(base());
  const b = PROF.add(base({ name: 'Priya' }));
  PROF.setActive(a.id);
  PROF.update(b.id, base({ name: 'Priya Sharma' }));
  assert.equal(PROF.get(b.id).name, 'Priya Sharma');
  assert.equal(L.getProfile().name, 'Aarav', 'editing a non-active kundli must not hijack the screen');
  PROF.update(a.id, base({ name: 'Aarav Kumar' }));
  assert.equal(L.getProfile().name, 'Aarav Kumar', 'editing the active kundli updates the mirror');
});

test('profiles: duplicate copies under a marked name with its own id', () => {
  const { PROF } = freshEnv(null);
  const a = PROF.add(base());
  const copy = PROF.duplicate(a.id);
  assert.ok(copy.id && copy.id !== a.id);
  assert.equal(copy.name, 'Aarav (copy)');
  assert.equal(copy.birthDateTime, a.birthDateTime);
  assert.equal(PROF.list().length, 2);
  assert.equal(PROF.active().name, 'Aarav', 'copying must not switch the active kundli');
});

test('profiles: deleting the active kundli promotes the next; deleting the last is refused', () => {
  const { PROF, L } = freshEnv(null);
  const a = PROF.add(base());
  const b = PROF.add(base({ name: 'Priya' }));
  PROF.setActive(b.id);
  const res = PROF.removeEntry(b.id);
  assert.equal(res.removed, true);
  assert.equal(PROF.active().name, 'Aarav');
  assert.equal(L.getProfile().name, 'Aarav', 'mirror follows the promoted kundli');
  const last = PROF.removeEntry(a.id);
  assert.equal(last.removed, false);
  assert.equal(PROF.list().length, 1);
});

test('profiles: removeEntry of a non-active kundli leaves the active chart alone', () => {
  const { PROF, L } = freshEnv(null);
  const a = PROF.add(base());
  const b = PROF.add(base({ name: 'Priya' }));
  PROF.setActive(a.id);
  PROF.removeEntry(b.id);
  assert.equal(PROF.active().name, 'Aarav');
  assert.equal(L.getProfile().name, 'Aarav');
});

test('profiles: invalid profiles are refused, never stored', () => {
  const { PROF } = freshEnv(null);
  assert.equal(PROF.add(base({ latitude: 999 })), null);
  assert.equal(PROF.add(base({ birthDateTime: 'not-a-date' })), null);
  assert.equal(PROF.add(base({ name: '  ' })), null);
  assert.deepEqual(PROF.list(), []);
});

test('profiles: a hand-edited mirror wins at boot sync (the reseeded-profile path)', () => {
  const { PROF, store } = freshEnv(base());
  PROF.list(); // migrate
  // someone (a backup restore, another build) rewrites the mirror directly
  store.set('satya.profile.v1', JSON.stringify(base({ name: 'Someone Else', birthDateTime: '1971-02-03T22:45' })));
  PROF.syncFromMirror();
  assert.equal(PROF.active().name, 'Someone Else');
  assert.equal(PROF.list().length, 1, 'the active entry was updated in place, not duplicated');
});

test('profiles: replaceAll restores a collection and drops invalid entries', () => {
  const { PROF } = freshEnv(null);
  const a = PROF.add(base());
  const b = PROF.add(base({ name: 'Priya' }));
  const rr = PROF.replaceAll([a, b, base({ name: 'Bad', latitude: 999 })], b.id);
  assert.equal(rr.restored, 2);
  assert.equal(PROF.active().name, 'Priya');
  assert.equal(PROF.list().length, 2);
});

test('profiles: ledger eraseAll wipes the collection too — one wipe owns every personal key', () => {
  const { PROF, L, store } = freshEnv(base());
  PROF.list();
  PROF.add(base({ name: 'Priya' }));
  store.set('satya.todayPlace.v1', JSON.stringify({ latitude: 1, longitude: 2, utcOffsetMinutes: 0 }));
  store.set('satya.rashiSign.v1', '3');
  store.set('satya.rashiBasis.v1', 'Sun');
  L.eraseAll();
  assert.equal(store.has('satya.profiles.v1'), false);
  assert.equal(store.has('satya.activeProfileId.v1'), false);
  assert.equal(store.has('satya.todayPlace.v1'), false);
  assert.equal(store.has('satya.rashiSign.v1'), false, 'pinned sign wiped too');
  assert.equal(store.has('satya.rashiBasis.v1'), false, 'pinned basis wiped too');
  assert.equal(store.has('satya.profile.v1'), false);
});

test('profiles: determinism — the same stored bytes give the same active kundli', () => {
  const { PROF, store } = freshEnv(null);
  PROF.add(base());
  const bytes = store.get('satya.profiles.v1');
  const again = freshEnv(null);
  again.store.set('satya.profiles.v1', bytes);
  again.store.set('satya.activeProfileId.v1', store.get('satya.activeProfileId.v1'));
  assert.deepEqual(again.PROF.active(), PROF.active());
});
