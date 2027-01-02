'use strict';
// Regression tests for the performance work: the single-graha helpers and the
// memoised ephemeris must return exactly what the full computation returns.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const P = require('../www/js/vendor/precise.js');

const DATES = [2451545.0, 2455000.5, 2458849.5, 2460000.25, 2462000.75];
const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

test('grahaLongitude is bit-identical to siderealPositions for every graha', () => {
  for (const jd of DATES) {
    for (const ay of ['Lahiri', 'Raman', 'KP']) {
      const full = E.siderealPositions(jd, ay);
      for (const g of GRAHAS) {
        assert.equal(E.grahaLongitude(g, jd, ay), full[g], `${g} at ${jd} (${ay})`);
      }
    }
  }
});

test('grahaRetrograde agrees with retrogradeFlags', () => {
  for (const jd of DATES) {
    const flags = E.retrogradeFlags(jd, 'Lahiri');
    for (const g of GRAHAS) {
      assert.equal(E.grahaRetrograde(g, jd, 'Lahiri'), !!flags[g], `${g} at ${jd}`);
    }
  }
});

test('memoised ephemeris returns the same numbers on repeat calls (cache hit)', () => {
  for (const jd of DATES) {
    const first = P.geocentric('Mars', jd).lon;
    const again = P.geocentric('Mars', jd).lon;
    assert.equal(again, first);
    assert.equal(P.sunLongitude(jd), P.sunLongitude(jd));
    assert.equal(P.moonPosition(jd).lon, P.moonPosition(jd).lon);
  }
});
