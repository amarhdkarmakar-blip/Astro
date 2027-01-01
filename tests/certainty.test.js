/**
 * Certainty registry: which techniques need a birth time, measured by re-running
 * each one across the Lagnas the profile admits to. The registry is the app's
 * answer to "if my birth hour is wrong, what have I been reading?", so it is
 * pinned both ways — what breaks, and what the app should NOT needlessly hedge.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const C = require('../www/js/certainty.js');
const Y = require('../www/js/yogas.js');

const BASE = {
  name: 'Sample', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};
const prof = certainty => Object.assign({}, BASE, { birthTimeCertainty: certainty });
const chart = E.buildChart(BASE);

test('certainty: a settled birth time settles the whole registry', () => {
  const st = C.status(chart, prof('Exact'));
  assert.equal(st.certain, true);
  assert.equal(st.lagnaWindow.signs.length, 1);
  assert.deepEqual(st.blocked, [], 'nothing is withheld when the time is known');
  for (const t of st.techniques) assert.equal(t.verdict, 'settled', t.id);
  assert.equal(C.survivesLine(st), '', 'no need to reassure anyone');
});

test('certainty: the techniques that need no ascendant are the ones measured to need none', () => {
  // This is the reassuring half of the app's honesty, so it must be true rather
  // than merely claimed: renumber the Lagna and these must come back identical.
  const st = C.status(chart, prof('Unknown'));
  assert.equal(st.certain, false);
  assert.equal(st.lagnaWindow.signs.length, 12);
  for (const id of ['signs', 'vimshopaka', 'dasha']) {
    const t = st.techniques.find(x => x.id === id);
    assert.equal(t.lagna, false, id + ' declared Lagna-free');
    assert.equal(t.verdict, 'holds', id + ' verified identical across all 12 Lagnas');
    assert.equal(t.holdsIn, 12);
  }
  // independently: dasha really carries no ascendant anywhere in its output
  const renumbered = Y.chartWithLagna(chart, (chart.ascendantSign + 5) % 12);
  assert.deepEqual(renumbered.dasha, chart.dasha, 'dasha object survives a Lagna change');
});

test('certainty: Lagna-dependent techniques are flagged, and none is silently kept', () => {
  const st = C.status(chart, prof('Unknown'));
  const flagged = st.techniques.filter(t => st.blocked.includes(t.id)).map(t => t.id);
  for (const id of ['houses', 'yogas', 'manglik', 'kp']) {
    assert.ok(flagged.includes(id), id + ' is blocked when the time is unknown');
  }
  // and the measurement agrees with the flag: they genuinely differ across Lagnas
  for (const id of ['houses', 'manglik']) {
    const t = st.techniques.find(x => x.id === id);
    assert.ok(t.holdsIn < t.ofLagnas, id + ' does not reproduce across the window');
  }
});

test('certainty: ashtakavarga keeps its classical total but its shape moves', () => {
  const st = C.status(chart, prof('Unknown'));
  const sav = st.techniques.find(t => t.id === 'sav');
  assert.equal(sav.lagna, 'partly', 'the Lagna is the eighth contributor, not the whole table');
  assert.ok(sav.holdsIn < sav.ofLagnas, 'the per-sign distribution does move');
  // the invariant the app still promises: the total is classical whatever the Lagna
  const totals = new Set();
  for (let L = 0; L < 12; L++) totals.add(require('../www/js/bala.js').sarvashtakavarga(Y.chartWithLagna(chart, L)).total);
  assert.deepEqual([...totals], [337], '337 bindus is Lagna-independent');
});

test('certainty: heavy techniques report structurally instead of pretending to measure', () => {
  const st = C.status(chart, prof('Unknown'));
  for (const id of ['kp', 'shadbala']) {
    const t = st.techniques.find(x => x.id === id);
    assert.equal(t.measured, false, id + ' is not re-run twelve times on a phone');
    assert.equal(t.heavy, true);
    assert.equal(t.verdict, 'structural', 'and says so rather than showing a fake count');
    assert.equal(t.holdsIn, null);
  }
});

test('certainty: only KP is withheld outright, because nothing in it survives', () => {
  const st = C.status(chart, prof('Unknown'));
  const kp = C.gate(st, 'kp');
  assert.equal(kp.blocked, true);
  assert.match(kp.title, /Needs a birth time this profile does not have/);
  assert.match(kp.note, /12 Lagnas are still open/);
  assert.match(kp.note, /Nothing here has been invented to fill the gap/);
  // a partly-dependent table is annotated, not deleted — the user still wants it
  const sav = C.gate(st, 'sav');
  assert.equal(sav.blocked, false);
  assert.equal(sav.caution, true);
  assert.match(sav.note, /reproduces for \d+ of the 12 admissible Lagnas/, 'the caution carries its measurement');
  // an unaffected technique gets no notice at all
  assert.equal(C.gate(st, 'dasha').blocked, false);
  assert.equal(C.gate(st, 'dasha').caution, undefined, 'dasha is not even hedged');
  // an exact time unblocks everything
  assert.equal(C.gate(C.status(chart, prof('Exact')), 'kp').blocked, false);
});

test('certainty: the survives line names what an unknown hour does not damage', () => {
  const line = C.survivesLine(C.status(chart, prof('Unknown')));
  assert.match(line, /not counted from the ascendant/);
  assert.match(line, /vimshottari dasha sequence/);
  assert.match(line, /vimshopaka bala/);
  // it must not overpromise: degree-keyed techniques still move on the sky axis
  assert.match(line, /still shifts a little/);
});

test('certainty: the registry is deterministic and unknown techniques fail safe', () => {
  const a = C.status(chart, prof('±1 hour'));
  const b = C.status(E.buildChart(BASE), prof('±1 hour'));
  assert.deepEqual(a.techniques.map(t => [t.id, t.verdict, t.holdsIn]), b.techniques.map(t => [t.id, t.verdict, t.holdsIn]));
  assert.deepEqual(C.gate(a, 'does-not-exist'), { blocked: false, known: false });
});

test('certainty: a wider confidence never reports more certainty than a narrower one', () => {
  const n = c => C.status(chart, prof(c)).lagnaWindow.signs.length;
  assert.ok(n('Exact') <= n('±15 min') || n('±15 min') === 1);
  assert.ok(n('±15 min') <= n('±1 hour'), '15 min cannot admit more Lagnas than 1 hour');
  assert.ok(n('±1 hour') <= n('Unknown'));
  assert.equal(n('Unknown'), 12);
});
