/**
 * Synastry tests. Two things can go wrong in a chart-overlay page and both are
 * arithmetic, not taste: a contact must be a real separation within a stated
 * orb, and the shared-dasha timeline must tile the window with no gap and no
 * double counting. Everything else here is honesty checks — no invented score.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const C = require('../www/js/charts.js');
const S = require('../www/js/synastry.js');

const mk = (name, birthDateTime, lat, lon) => E.buildChart({
  name, birthDateTime, place: 'X', latitude: lat, longitude: lon,
  utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
});
const A = mk('Aarav', '1996-05-14T06:35', 20.2961, 85.8245);
const B = mk('Priya', '1998-11-02T14:20', 20.4625, 85.8830);
const FROM = Date.UTC(2026, 11, 31);

const res = S.compute(A, B, { from: FROM, years: 12 });

test('synastry: every cross contact is a real separation inside a stated orb', () => {
  assert.ok(res.cross.total > 0, 'two real charts have contacts');
  assert.equal(res.cross.pairs.length, res.cross.total);
  const seen = new Set();
  for (const p of res.cross.pairs) {
    const sep = C.separation(A.byName[p.aGraha].longitude, B.byName[p.bGraha].longitude);
    assert.equal(p.separation, Math.round(sep * 100) / 100, `${p.aGraha}-${p.bGraha} separation`);
    assert.ok(p.orb <= 8, 'no orb wider than the widest in the set');
    assert.equal(p.orb, Math.round(Math.abs(sep - p.angle) * 100) / 100, `${p.aGraha}-${p.bGraha} orb`);
    // the named aspect must be the nearest one, not just any that fits
    const nearest = C.ASPECT_SET.slice().sort((x, y) => Math.abs(sep - x.angle) - Math.abs(sep - y.angle))[0];
    assert.equal(p.angle, nearest.angle, `${p.aGraha}-${p.bGraha} picks the closest aspect`);
    const id = p.aGraha + '|' + p.bGraha;
    assert.ok(!seen.has(id), 'a pair appears once');
    seen.add(id);
  }
  // counts are the counts, not a vibe
  const sum = Object.values(res.cross.counts).reduce((a, b) => a + b, 0);
  assert.equal(sum, res.cross.total);
  assert.deepEqual(res.cross.pairs.map(p => p.orb), res.cross.pairs.map(p => p.orb).slice().sort((a, b) => a - b), 'sorted tightest first');
});

test('synastry: swapping the two charts mirrors the contacts, it does not change them', () => {
  const swapped = S.crossAspects(B, A);
  assert.equal(swapped.total, res.cross.total);
  const key = p => [p.aGraha, p.bGraha].join('|') + ':' + p.key + ':' + p.orb;
  const normal = res.cross.pairs.map(p => [p.bGraha, p.aGraha].join('|') + ':' + p.key + ':' + p.orb).sort();
  assert.deepEqual(swapped.pairs.map(key).sort(), normal);
  // each pair joins one graha of A to one of B, never a chart to itself
  for (const p of res.cross.pairs) {
    assert.ok(S.GRAHAS.includes(p.aGraha) && S.GRAHAS.includes(p.bGraha));
    assert.equal(p.from, 'A');
  }
  assert.equal(new Set(res.cross.pairs.map(p => p.aGraha + '@' + p.bGraha)).size, res.cross.pairs.length);
});

test('synastry: house overlays put each graha in exactly one of the other mansions', () => {
  const { overlay } = res;
  assert.equal(overlay.aInB.length, 9, 'nine grahas overlaid');
  assert.equal(overlay.bInA.length, 9);
  for (const row of overlay.aInB) {
    assert.ok(row.house >= 1 && row.house <= 12);
    const mine = A.byName[row.graha].longitude;
    assert.equal(row.house, C.houseOf(mine, B.ascendant), row.graha + ' house in the partner chart');
    const same = S.planetsOf(B).filter(q => q.sign === row.sign).map(q => q.name);
    assert.deepEqual(row.inSameSign, same, row.graha + ' sign-sharing grahas');
  }
  for (const row of overlay.bInA) {
    assert.equal(row.house, C.houseOf(B.byName[row.graha].longitude, A.ascendant));
  }
  assert.equal(overlay.sameAscendantSign, A.ascendantSign === B.ascendantSign);
});

test('synastry: the dasha window is tiled exactly, with no gap or double count', () => {
  const { dasha } = res;
  assert.ok(dasha.rows.length > 0);
  assert.equal(dasha.rows[0].start, dasha.from);
  assert.equal(dasha.rows[dasha.rows.length - 1].end, dasha.to);
  for (let i = 1; i < dasha.rows.length; i++) {
    assert.equal(dasha.rows[i].start, dasha.rows[i - 1].end, 'contiguous at row ' + i);
    assert.ok(dasha.rows[i].end > dasha.rows[i].start, 'no zero-length row');
  }
  const days = dasha.rows.reduce((t, r) => t + r.days, 0);
  assert.ok(Math.abs(days - Math.round((dasha.to - dasha.from) / 86400000)) <= 1, 'the days add up to the window');
  for (const r of dasha.rows) {
    assert.equal(r.shared, !!r.a && r.a === r.b);
    if (r.a) assert.ok(S.GRAHAS.includes(r.a), 'a lord is a graha');
  }
  const shared = dasha.rows.filter(r => r.shared).reduce((t, r) => t + r.days, 0);
  assert.equal(dasha.sharedDays, shared);
  assert.ok(dasha.sharedShare >= 0 && dasha.sharedShare <= 1);
  // each chart's own spans also cover the window
  for (const spans of [dasha.a, dasha.b]) {
    assert.equal(spans[0].start, dasha.from);
    assert.equal(spans[spans.length - 1].end, dasha.to);
  }
});

test('synastry: the page is deterministic and prints no score', () => {
  const again = S.compute(A, B, { from: FROM, years: 12 });
  assert.equal(again.determinismHash, res.determinismHash);
  assert.equal(again.cross.total, res.cross.total);
  assert.equal(JSON.stringify(again), JSON.stringify(res), 'same inputs, same page');
  // a different partner is a different page
  const C2 = mk('Other', '1990-01-01T09:00', 28.6139, 77.2090);
  assert.notEqual(S.compute(A, C2, { from: FROM, years: 12 }).determinismHash, res.determinismHash);
  // and there is no verdict hiding in the payload
  const keys = Object.keys(res).join(' ').toLowerCase();
  assert.doesNotMatch(keys, /score|percent|rating|verdict|compatib/);
  for (const n of res.notes) assert.ok(n.length > 40);
  assert.match(res.notes.join(' '), /no agreed scoring/i);
  assert.match(res.disclaimer, /not thereby a good match/i);
});

test('synastry: an unreliable partner birth time is still computed, not refused', () => {
  // birth time unknown means a noon chart; the overlay must still be arithmetically
  // consistent, because the Lagna (and therefore every house) is provisional
  const noon = mk('Noon', '1998-11-02T12:00', 20.4625, 85.8830);
  const r = S.compute(A, noon, { from: FROM, years: 1 });
  for (const row of r.overlay.aInB) assert.ok(row.house >= 1 && row.house <= 12);
  assert.ok(r.cross.total >= 0);
  assert.equal(r.dasha.years, 1);
  assert.ok(r.dasha.rows.length >= 1);
});
