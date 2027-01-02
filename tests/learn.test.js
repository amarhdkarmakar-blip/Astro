/**
 * Learn hub tests: coverage (every category populated, 27 nakshatras),
 * deterministic ranked search, and the no-fear / no-remedy boundary.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const LEARN = require('../www/js/learn.js');

test('learn: every category is populated and the hub is large', () => {
  const cats = LEARN.categories();
  assert.equal(cats.length, 8);
  for (const c of cats) assert.ok(c.count >= 5, c.id + ' has entries: ' + c.count);
  assert.ok(LEARN.ENTRIES.length >= 80, 'the hub covers the shelf: ' + LEARN.ENTRIES.length);
  assert.equal(LEARN.byCategory('nakshatras').length, 27, 'all 27 nakshatras');
  assert.equal(LEARN.byCategory('grahas').length, 9, 'all 9 grahas');
  assert.equal(LEARN.byCategory('signs').length, 12, 'all 12 signs');
  assert.equal(LEARN.byCategory('houses').length, 12, 'all 12 houses');
  assert.equal(LEARN.entry('sign-aries').deva, 'मेष');
  assert.equal(LEARN.entry('nak-26').deva, 'रेवती');
});

test('learn: every entry carries a summary and a source', () => {
  for (const e of LEARN.ENTRIES) {
    assert.ok(e.id && e.title && e.cat, 'identity: ' + e.id);
    assert.ok(e.summary && e.summary.length > 40, 'a real summary: ' + e.id);
    assert.ok(e.source && e.source.length > 3, 'a source: ' + e.id);
  }
  // ids are unique
  assert.equal(new Set(LEARN.ENTRIES.map(e => e.id)).size, LEARN.ENTRIES.length);
});

test('learn: search finds grahas, houses, nakshatras and concepts, ranked', () => {
  const saturn = LEARN.search('saturn');
  assert.ok(saturn.length >= 1);
  assert.equal(saturn[0].title, 'Saturn', 'exact title first');
  assert.equal(LEARN.search('house 10')[0].id, 'house-10', 'multi-word search ranks the exact house first');
  assert.ok(LEARN.search('house 10').some(e => e.id === 'house-10'), 'house 10 found');
  assert.ok(LEARN.search('Revati').some(e => e.title === 'Revati'), 'nakshatra found');
  assert.ok(LEARN.search('ayanamsa').some(e => e.title === 'Ayanamsa'), 'concept found');
  assert.ok(LEARN.search('dasha').length >= 5, 'dasha search is broad');
  assert.deepEqual(LEARN.search('zzzz-no-such-term'), [], 'no match is empty, not invented');
  // deterministic: same query, same order
  assert.deepEqual(LEARN.search('moon').map(e => e.id), LEARN.search('moon').map(e => e.id));
  // empty query returns the whole hub (browsing)
  assert.equal(LEARN.search('').length, LEARN.ENTRIES.length);
});

test('learn: entry lookup and category filtering agree', () => {
  assert.equal(LEARN.entry('graha-saturn').title, 'Saturn');
  assert.equal(LEARN.entry('nope'), null);
  for (const e of LEARN.byCategory('yogas')) assert.equal(e.cat, 'yogas');
  assert.ok(LEARN.byCategory('yogas').some(e => e.title.includes('Manglik')), 'manglik entry exists');
});

test('learn: the hub sells nothing and frightens nobody', () => {
  const flat = JSON.stringify(LEARN.ENTRIES).toLowerCase();
  for (const banned of ['buy a gemstone', 'book a puja', 'pay for', 'unlock', '₹', 'curse you', 'you will die']) {
    assert.ok(!flat.includes(banned), 'no ' + banned + ' in the hub');
  }
  // disputed traditions are labelled as disputed
  assert.match(flat, /not in bphs/);
  assert.match(flat, /dispute/);
});
