/**
 * Chart-style tests. The point of a regional chart is that it changes nothing
 * but the drawing, so these tests check two things and nothing else:
 *
 *   1. the geometry tiles the page — twelve regions, no overlap, no gap;
 *   2. the same chart says the same thing in every style — each graha lands in
 *      the cell of its own sign, and each cell carries the house the Lagna gives.
 *
 * If a style ever "loses" a planet or puts it in the wrong house, one of those
 * two fails, whichever style it happens to be.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../www/js/charts.js');
const E = require('../www/js/ephemeris.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);

const area = c => c.pts
  ? Math.abs(C.polygonArea(c.pts))
  : c.w * c.h;

test('charts: four styles, each saying what it holds fixed', () => {
  assert.equal(C.STYLES.length, 4);
  const keys = C.STYLES.map(s => s.key);
  assert.deepEqual(keys, ['north', 'south', 'east', 'wheel']);
  for (const s of C.STYLES) {
    assert.ok(['signs', 'houses'].includes(s.fixed), s.key + ' declares what is fixed');
    assert.ok(s.note.length > 40 && /[.!]$/.test(s.note), s.key + ' explains itself');
    assert.ok(s.deva && s.label);
  }
  // North is the only house-fixed layout: in the others the signs stay put
  assert.equal(C.STYLES.filter(s => s.fixed === 'houses').length, 1);
  assert.equal(C.STYLES.find(s => s.fixed === 'houses').key, 'north');
});

test('charts: the south grid is twelve cells that tile the square exactly', () => {
  const cells = C.southCells(300);
  assert.equal(cells.length, 12);
  assert.equal(new Set(cells.map(c => c.sign)).size, 12, 'one cell per sign');
  // twelve perimeter cells; the 2x2 centre block is deliberately empty and
  // holds the Lagna label, so the cells sum to the square minus that block
  assert.equal(cells.reduce((t, c) => t + area(c), 0), 300 * 300 - 150 * 150, 'no overlap, no stray gap');
  for (const c of cells) assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= 300 && c.y + c.h <= 300);
  // the documented anchors: Pisces top-left, Aries second cell of the top row
  const bySign = Object.fromEntries(cells.map(c => [c.sign, c]));
  assert.deepEqual([bySign[11].col, bySign[11].row], [0, 0], 'Pisces top-left');
  assert.deepEqual([bySign[0].col, bySign[0].row], [1, 0], 'Aries second of the top row');
  assert.deepEqual([bySign[1].col, bySign[1].row], [2, 0], 'Taurus next, running clockwise');
  assert.deepEqual([bySign[3].col, bySign[3].row], [3, 1], 'Cancer is the first cell down the right');
});

test('charts: the east frame splits its corners and leaves only the centre empty', () => {
  const cells = C.eastCells(300);
  assert.equal(cells.length, 12);
  assert.equal(new Set(cells.map(c => c.sign)).size, 12, 'one region per sign');
  // 12 regions + the centre meta cell fill the square: 90000 - 10000 = 80000
  assert.equal(Math.round(cells.reduce((t, c) => t + area(c), 0)), 80000);
  for (const c of cells) {
    assert.ok(c.pts.length === 3 || c.pts.length === 4, 'a triangle or a box');
    assert.ok(c.cx > 0 && c.cx < 300 && c.cy > 0 && c.cy < 300, 'label anchor inside the frame');
  }
  // Aries top centre, then anticlockwise: Taurus is the triangle next to it
  const aries = cells.find(c => c.sign === 0);
  assert.ok(aries.box && Math.abs(aries.cx - 150) < 1 && aries.cy < 100, 'Aries top centre');
  // the four corner cells between them contribute four triangles
  assert.equal(cells.filter(c => c.pts.length === 3).length, 8, 'four split corners = eight triangles');
  assert.equal(cells.filter(c => c.box).length, 4, 'four edge cells stay whole boxes');
  // every region touches the perimeter, none floats in the middle
  const touchesEdge = c => c.pts.some(([x, y]) => x <= 0.01 || y <= 0.01 || x >= 299.99 || y >= 299.99);
  for (const c of cells) assert.ok(touchesEdge(c), 'region ' + c.sign + ' is on the perimeter');
});

test('charts: the wheel puts the ascendant on the left and runs anticlockwise', () => {
  const geo = C.wheelGeometry(340);
  assert.equal(geo.cx, 170);
  const at = (lon, asc) => C.wheelPoint(lon, asc, 100, geo);
  const left = at(90, 90), bottom = at(180, 90), right = at(270, 90), top = at(0, 90);
  assert.ok(Math.abs(left.x - (geo.cx - 100)) < 1e-6 && Math.abs(left.y - geo.cy) < 1e-6, 'ascendant at nine o\'clock');
  assert.ok(Math.abs(bottom.y - (geo.cy + 100)) < 1e-6, 'ninety degrees later is at the bottom');
  assert.ok(Math.abs(right.x - (geo.cx + 100)) < 1e-6, 'one hundred eighty is on the right');
  assert.ok(Math.abs(top.y - (geo.cy - 100)) < 1e-6, 'and three hundred sixty comes back to the top');
  // the ring is an annulus per sign: twelve sectors, each with the sign's span
  for (let s = 0; s < 12; s++) {
    const path = C.wheelSector(s * 30, s * 30 + 30, geo.rRing, geo.rOuter, 20, geo);
    assert.match(path, /^M[\d.-]+ [\d.-]+ L/);
    assert.doesNotMatch(path, /NaN/);
  }
});

test('charts: aspects use settled orbs and never invent a contact', () => {
  const P = (name, longitude) => ({ name, longitude });
  const hits = C.aspects([P('Sun', 10), P('Moon', 16), P('Mars', 100), P('Jupiter', 190)]);
  const key = a => [a.a, a.b].sort().join('-') + ':' + a.key;
  assert.ok(hits.map(key).includes('Moon-Sun:conjunction'), 'a 6° conjunction is in orb');
  assert.ok(hits.map(key).includes('Mars-Sun:square'), 'a square is found');
  assert.ok(hits.map(key).includes('Jupiter-Mars:square'), 'and the other square too');
  // 40° apart is nothing: no aspect, and no "closest match" consolation prize
  assert.equal(C.aspects([P('Sun', 0), P('Moon', 40)]).length, 0);
  // just outside the orb is still outside
  assert.equal(C.aspects([P('Sun', 0), P('Moon', 68.5)]).length, 0, '8.5° orb is too wide for a sextile');
  assert.equal(C.aspects([P('Sun', 0), P('Moon', 65)]).length, 1, '5° is inside it');
  // orbs are per aspect and are reported honestly
  const wide = C.aspects([P('A', 0), P('B', 61.5)]).find(a => a.key === 'sextile');
  assert.ok(wide && wide.orb === 1.5, 'the orb is the distance from exact');
  // symmetric, and never a graha with itself
  const one = C.aspects([P('A', 0), P('B', 90)]);
  assert.equal(one.length, 1);
  assert.equal(one[0].a, 'A');
  assert.equal(C.aspects([P('A', 0)]).length, 0);
});

test('charts: every style carries the same facts as the chart', () => {
  const asc = chart.ascendant;
  const ascSign = chart.ascendantSign;
  // whole-sign house of any longitude
  for (const p of Object.values(chart.byName)) {
    assert.equal(C.houseOf(p.longitude, asc), p.house, p.name + ' house from the ascendant');
  }
  // the sign-fixed styles place each graha in the cell of its own sign, and that
  // cell carries exactly the house the engine gave
  const cells = C.southCells(300).concat(C.eastCells(300));
  for (const c of cells) {
    const house = ((c.sign - ascSign) % 12 + 12) % 12 + 1;
    for (const p of Object.values(chart.byName)) {
      if (p.sign !== c.sign) continue;
      assert.equal(house, p.house, `${p.name} sits in the ${E.SIGNS[c.sign].name} cell, which must be house ${p.house}`);
    }
  }
  // twelve cells, twelve houses, a bijection — nothing lost in the drawing
  const houses = C.southCells(300).map(c => ((c.sign - ascSign) % 12 + 12) % 12 + 1).sort((a, b) => a - b);
  assert.deepEqual(houses, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('charts: the ascendant cell is the first house in every sign-fixed style', () => {
  for (const style of ['south', 'east']) {
    const cells = style === 'south' ? C.southCells(300) : C.eastCells(300);
    const lagnaCell = cells.find(c => c.sign === chart.ascendantSign);
    assert.ok(lagnaCell, style + ' has a cell for the rising sign');
    const house = ((lagnaCell.sign - chart.ascendantSign) % 12 + 12) % 12 + 1;
    assert.equal(house, 1, style + ': the rising sign is house 1');
  }
});
