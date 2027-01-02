/* Satya · सटीकता · the measured agreement with an independent ephemeris (UMD, pure)
 *
 * Every astrology app claims accuracy. Almost none shows the number. This module
 * re-computes the same seven grahas and the ascendant with a second, independent
 * implementation of the same published theories (VSOP87 for the planets,
 * ELP-2000/82 for the Moon) and prints the difference in arcseconds.
 *
 * What is being compared, stated so it cannot be mistaken for something else:
 *   • every longitude is compared in the same frame: ecliptic and equinox of
 *     date with nutation included; the Sun also includes annual aberration on
 *     both sides, while the Moon and the five planets are compared without
 *     observer aberration on either side (light-time backdating is applied);
 *   • the ascendant is compared tropical-to-tropical, because an ayanamsa is a
 *     *model choice*, not a measurement — Satya's Lahiri value is printed
 *     elsewhere and is not part of this delta.
 *
 * The independent engine is Don Cross' astronomy-engine (MIT), vendored at
 * js/vendor/astronomy-engine.js so the comparison happens on the device, with
 * no network call. If it is absent the card says the measurement is unavailable
 * rather than printing a flattering zero.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  // In Node the npm package is used; in the browser the vendored UMD bundle
  // exposes window.Astronomy. Either may be missing, and the card must survive.
  const A = isNode
    ? (function () { try { return require('astronomy-engine'); } catch (err) { return null; } }())
    : (root.Astronomy || null);
  const api = factory(E, A);
  if (isNode) module.exports = api;
  else root.SatyaPrecision = api;
})(typeof self !== 'undefined' ? self : this, function (E, A) {
  'use strict';

  const D2R = Math.PI / 180;
  const R2D = 180 / Math.PI;

  /** The seven grahas a Vedic chart uses, in chart order. */
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

  const ENGINE_NAME = 'astronomy-engine 2.1.19 (VSOP87 / ELP-2000, independent implementation)';

  const mod = (x, m) => ((x % m) + m) % m;
  const wrap = (a, b) => mod(a - b + 540, 360) - 180;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Independent geocentric ecliptic longitude (degrees, tropical of date). */
  function theirs(name, time) {
    if (!A) return null;
    if (name === 'Sun') return A.SunPosition(time).elon;                 // apparent
    if (name === 'Moon') return A.EclipticGeoMoon(time).lon;             // geometric
    return A.Ecliptic(A.GeoVector(A.Body[name], time, false)).elon;       // geometric
  }

  /** Independent tropical ascendant from RAMC + true obliquity. */
  function theirsAscendant(time, latitude, longitudeEast) {
    if (!A) return null;
    const ramc = (A.SiderealTime(time) * 15 + longitudeEast) * D2R;
    const eps = A.e_tilt(time).tobl * D2R;   // tobl is degrees
    const phi = latitude * D2R;
    return mod(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * R2D, 360);
  }

  /**
   * Compare the chart's positions against the independent engine.
   * @param {object} chart result of SatyaEphemeris.buildChart
   * @param {{engine?:object}} [opts] inject the engine (tests); defaults to the vendored one
   */
  function compare(chart, opts) {
    const engine = (opts && Object.prototype.hasOwnProperty.call(opts, 'engine')) ? opts.engine : A;
    if (!chart || !isFinite(chart.jd)) return { unavailable: true, reason: 'no chart' };
    if (!engine || typeof engine.MakeTime !== 'function') {
      return { unavailable: true, reason: 'independent ephemeris not loaded' };
    }
    const ours = E.tropicalPositions(chart.jd);
    const time = engine.MakeTime(new Date(chart.utcMs));

    const rows = GRAHAS.map(name => {
      const mine = ours[name];
      const theirsLon = theirs.call(null, name, time);
      const delta = Math.abs(wrap(mine, theirsLon)) * 3600;
      return {
        name,
        ours: Math.round(mine * 1e6) / 1e6,
        theirs: Math.round(theirsLon * 1e6) / 1e6,
        deltaArcsec: Math.round(delta * 100) / 100
      };
    });

    const ascOurs = E.ascendantLongitude(chart.jd, chart.profile.latitude, chart.profile.longitude, 'Sayan');
    const ascTheirs = theirsAscendant(time, chart.profile.latitude, chart.profile.longitude);
    const ascDelta = Math.abs(wrap(ascOurs, ascTheirs)) * 3600;

    const deltas = rows.map(r => r.deltaArcsec);
    const max = Math.max.apply(null, deltas);
    const mean = deltas.reduce((s, d) => s + d, 0) / deltas.length;
    const worst = rows.reduce((a, b) => (b.deltaArcsec > a.deltaArcsec ? b : a));
    const grade = max < 1 ? 'sub-arcsecond'
      : max < 10 ? 'a few arcseconds'
        : max < 60 ? 'under an arcminute'
          : max < 3600 ? 'under a degree' : 'a degree or more';

    return {
      unavailable: false,
      engine: ENGINE_NAME,
      rows,
      lagna: {
        ours: Math.round(ascOurs * 1e6) / 1e6,
        theirs: Math.round(ascTheirs * 1e6) / 1e6,
        deltaArcsec: Math.round(ascDelta * 100) / 100
      },
      maxDeltaArcsec: Math.round(max * 100) / 100,
      meanDeltaArcsec: Math.round(mean * 100) / 100,
      worst: worst.name,
      grade,
      ayanamsa: chart.ayanamsa,
      ayanamsaSystem: chart.ayanamsaSystem,
      determinismHash: hash(JSON.stringify({
        rows: rows.map(r => [r.name, r.deltaArcsec]),
        lagna: Math.round(ascDelta * 100) / 100,
        engine: ENGINE_NAME
      })),
      note: 'Measured, not asserted: the same seven longitudes and the ascendant were recomputed with an independent VSOP87/ELP implementation on this device. Every longitude is in the ecliptic and equinox of date with nutation; the Sun includes annual aberration on both sides, the Moon and planets are compared without observer aberration on either side. The ascendant uses the same spherical horizon identity in both engines, so its delta checks sidereal time and obliquity agreement rather than two different theories. An ayanamsa is a model choice, not a measurement, so the delta is tropical and the ayanamsa is reported separately.'
    };
  }

  return { GRAHAS, ENGINE_NAME, compare, hash };
});
