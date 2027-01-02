'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../www/js/dome.js');
const E = require('../www/js/ephemeris.js');
const S = require('../www/js/sky.js');

const LOC = { latitude: 20.2961, longitude: 85.8245, zoneId: 'Asia/Kolkata', utcOffsetMinutes: 330, place: 'Bhubaneswar' };
const NOON_IST = Date.UTC(2027, 0, 2, 6, 30); // 12:00 local
const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

test('projection: zenith is the centre, horizon is the rim, North is up and East is left', () => {
  const R = 100;
  const zen = D.project(90, 0, 200, 200, R);
  assert.equal(zen.r, 0); assert.equal(zen.x, 200); assert.equal(zen.y, 200);
  const north = D.project(0, 0, 200, 200, R);
  assert.equal(north.r, 100); assert.ok(north.y < 200, 'north is up (smaller y)');
  const east = D.project(0, 90, 200, 200, R);
  assert.ok(east.x < 200, 'east is left (smaller x)');
  const south = D.project(0, 180, 200, 200, R);
  assert.ok(south.y > 200, 'south is down');
});

test('projection: altitude 30 and 60 give the standard stereographic radii', () => {
  const R = 100;
  assert.ok(Math.abs(D.project(30, 0, 0, 0, R).r - R * Math.tan(30 * Math.PI / 180)) < 0.02);
  assert.ok(Math.abs(D.project(60, 0, 0, 0, R).r - R * Math.tan(15 * Math.PI / 180)) < 0.02);
});

test('below-horizon points are plotted outside the horizon circle, never inside the sky', () => {
  const below = D.project(-10, 45, 200, 200, 100);
  assert.equal(below.aboveHorizon, false);
  assert.ok(below.r > 100);
});

test('dome Sun agrees with the Sky Lab snapshot to well under 0.05 degrees', () => {
  const d = D.dome(NOON_IST, LOC);
  const snap = S.snapshot(NOON_IST, LOC);
  const sunSnap = snap.bodies.find(b => b.name === 'Sun');
  const sunDome = d.bodies.find(b => b.name === 'Sun');
  assert.ok(Math.abs(sunDome.altitude - sunSnap.altitude) < 0.05, `alt ${sunDome.altitude} vs ${sunSnap.altitude}`);
  assert.ok(Math.abs(sunDome.azimuth - sunSnap.azimuth) < 0.05, `az ${sunDome.azimuth} vs ${sunSnap.azimuth}`);
});

test('dome Sun rise and set match the NOAA panchang sunrise/sunset within 2 minutes', () => {
  const p = E.panchangForDate('2027-01-02', LOC.latitude, LOC.longitude, LOC.utcOffsetMinutes, 'Lahiri');
  const r = D.riseSet(NOON_IST, LOC, 'Sun');
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  assert.ok(Math.abs(toMin(r.rise.local.time) - toMin(p.sunrise)) <= 2, `${r.rise.local.time} vs ${p.sunrise}`);
  assert.ok(Math.abs(toMin(r.set.local.time) - toMin(p.sunset)) <= 2, `${r.set.local.time} vs ${p.sunset}`);
});

test('dome is deterministic: identical instant and place give identical hash and SVG', () => {
  const a = D.dome(NOON_IST, LOC), b = D.dome(NOON_IST, LOC);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.equal(D.svg(a), D.svg(b));
});

test('dome changes with time, and the hash moves with it', () => {
  const a = D.dome(NOON_IST, LOC), b = D.dome(NOON_IST + 6 * 3600000, LOC);
  assert.notEqual(a.determinismHash, b.determinismHash);
});

test('twilight classes follow the Sun altitude bands', () => {
  assert.equal(D.twilightFor(10), 'day');
  assert.equal(D.twilightFor(-3), 'civil');
  assert.equal(D.twilightFor(-9), 'nautical');
  assert.equal(D.twilightFor(-15), 'astronomical');
  assert.equal(D.twilightFor(-30), 'night');
});

test('natal overlay: birth grahas appear as diamonds with sidereal sign labels', () => {
  const chart = E.buildChart(PROFILE);
  const d = D.dome(NOON_IST, LOC, { natal: chart });
  assert.equal(d.natal.length, 10, 'nine grahas plus lagna');
  assert.ok(d.natal.some(n => n.name === 'Lagna'));
  const svg = D.svg(d, { showNatal: true });
  assert.ok(svg.includes('class="dome-natal"'));
  assert.ok(!/NaN|undefined/.test(svg));
});

test('SVG is self-contained: no scripts, no external references, all text escaped', () => {
  const d = D.dome(NOON_IST, Object.assign({}, LOC, { place: '<img src=x onerror=alert(1)>' }));
  const svg = D.svg(d);
  assert.ok(!/<script/i.test(svg));
  assert.ok(!/(href|src)\s*=\s*["\']?(https?:|\/\/)/i.test(svg), 'no external references');
  assert.ok(!svg.includes('<img'), 'place name is escaped');
});

test('riseSet returns null crossings instead of inventing a time in polar night', () => {
  const polar = Object.assign({}, LOC, { latitude: 82, longitude: 0, utcOffsetMinutes: 0 });
  const winter = Date.UTC(2027, 0, 2, 12);
  const r = D.riseSet(winter, polar, 'Sun');
  assert.equal(r.rise, null);
  assert.equal(r.set, null);
});

test('rahu and ketu are opposite and flagged as mean nodes', () => {
  const d = D.dome(NOON_IST, LOC);
  const ra = d.bodies.find(b => b.name === 'Rahu'), ke = d.bodies.find(b => b.name === 'Ketu');
  assert.ok(ra.meanNode && ke.meanNode);
  assert.ok(Math.abs(((ra.longitude - ke.longitude) % 360 + 360) % 360 - 180) < 0.01);
});
