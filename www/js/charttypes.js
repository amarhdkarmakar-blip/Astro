/* Satya · व्युत्पन्न कुंडली · derived charts (UMD, pure)
 *
 * A birth chart is one chart. The rest of the trade is arithmetic performed on
 * it, and every astrology program in the world ships some of that arithmetic
 * behind a menu. This module does four of the classic derivations, and each one
 * is stated as a formula rather than a mood:
 *
 *   harmonic(n)   each longitude multiplied by n, modulo 360. The 9th harmonic
 *                 of a longitude is, by construction, its navamsa sign — the
 *                 test asserts that against the varga engine, so this is not a
 *                 claim, it is the same rule written twice.
 *   draconic      every longitude measured from the true lunar node. Rahu lands
 *                 exactly on 0° Aries and all separations are preserved.
 *   progressed    the day-for-a-year method: the chart *cast* for birth + one
 *                 day per year elapsed, at the same clock time and place, so the
 *                 ascendant progresses too instead of being frozen.
 *   solarArc      one degree per year, measured properly: the arc is the
 *                 progressed Sun minus the natal Sun, and the whole chart moves
 *                 by exactly that amount.
 *
 * None of these is a prediction. They are different views of the same sky, and
 * the app says which view you are looking at on every card.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaChartTypes = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const mod = E.mod;
  const YEAR = 365.25 * 86400000;
  const GRAHAS = E.GRAHAS;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /**
   * Assemble a chart-shaped object from raw longitudes, so the same renderer,
   * the same houses and the same dignity rules are used for every view.
   */
  function assemble(base, longs, ascLon, opts) {
    const o = opts || {};
    const asc = mod(ascLon, 360);
    const ascSign = Math.floor(asc / 30);
    const planets = GRAHAS.filter(g => isFinite(longs[g])).map(g => {
      const lon = mod(longs[g], 360);
      const sign = Math.floor(lon / 30);
      const degInSign = mod(lon, 30);
      return {
        name: g, longitude: lon, sign, signName: E.SIGNS[sign].name, degreeInSign: degInSign,
        formattedDegree: `${String(Math.floor(degInSign)).padStart(2, '0')}°${String(Math.floor((degInSign % 1) * 60)).padStart(2, '0')}'`,
        house: mod(sign - ascSign, 12) + 1,
        retrograde: o.retro ? !!o.retro[g] : false,
        nakshatra: E.nakshatraFor(lon),
        d9Sign: E.d9Sign(lon),
        lordOf: E.SIGNS[sign].lord
      };
    });
    const byName = Object.fromEntries(planets.map(p => [p.name, p]));
    const houses = E.SIGNS.map((s, i) => ({
      house: i + 1,
      sign: mod(ascSign + i, 12),
      signName: E.SIGNS[mod(ascSign + i, 12)].name,
      lord: E.SIGNS[mod(ascSign + i, 12)].lord,
      planets: planets.filter(p => p.sign === mod(ascSign + i, 12)).map(p => p.name)
    }));
    // dignity has to be recomputed for a derived chart: a harmonic longitude is
    // in a different sign, so its dignity is a different dignity
    const exalted = { Sun: 0, Moon: 1, Mars: 2, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
    for (const p of planets) {
      if (exalted[p.name] === p.sign) p.dignity = 'Exalted';
      else if (E.SIGNS[p.sign].lord === p.name) p.dignity = 'Own sign';
      else if (exalted[p.name] === (p.sign + 6) % 12) p.dignity = 'Debilitated';
      else p.dignity = 'Neutral';
    }
    return {
      profile: base.profile,
      derived: o.kind || 'natal',
      utcMs: o.utcMs === undefined ? base.utcMs : o.utcMs,
      jd: o.jd === undefined ? base.jd : o.jd,
      ayanamsa: base.ayanamsa, ayanamsaSystem: base.ayanamsaSystem,
      ascendant: asc, ascendantDegreeInSign: mod(asc, 30),
      ascendantSign: ascSign, ascendantSignName: E.SIGNS[ascSign].name,
      lagnaLord: E.SIGNS[ascSign].lord,
      moonNakshatra: E.nakshatraFor(byName.Moon.longitude),
      planets, byName, houses,
      dasha: base.dasha,
      d9AscendantSign: E.d9Sign(asc),
      baseAscendant: base.ascendant
    };
  }

  /** H(n): multiply every longitude by n. H(1) is the chart itself. */
  function harmonic(base, n) {
    const k = Math.max(1, Math.round(Number(n) || 1));
    const longs = {};
    for (const g of GRAHAS) if (base.byName[g]) longs[g] = mod(base.byName[g].longitude * k, 360);
    const chart = assemble(base, longs, base.ascendant * k, { kind: 'harmonic', jd: base.jd });
    return {
      kind: 'harmonic', n: k, chart,
      note: k === 1
        ? 'The first harmonic is the birth chart itself.'
        : `Every longitude multiplied by ${k}, modulo 360°${k === 9 ? '. The 9th harmonic is the navamsa (D9) sign by construction — the same rule the varga engine uses' : ''}.`,
      determinismHash: hash(JSON.stringify({ kind: 'harmonic', asc: Math.round(base.ascendant * 1e6), n: k }))
    };
  }

  /** Draconic: measured from the true lunar node, so Rahu sits on 0° Aries. */
  function draconic(base) {
    const node = base.byName.Rahu.longitude;
    const longs = {};
    for (const g of GRAHAS) if (base.byName[g]) longs[g] = mod(base.byName[g].longitude - node, 360);
    const chart = assemble(base, longs, base.ascendant - node, { kind: 'draconic', jd: base.jd });
    return {
      kind: 'draconic', chart, node,
      note: 'Every longitude measured from the true node, which therefore sits on 0° Aries. Separations between grahas are unchanged; only the origin moved.',
      determinismHash: hash(JSON.stringify({ kind: 'draconic', asc: Math.round(base.ascendant * 1e6), node: Math.round(node * 1e6) }))
    };
  }

  /**
   * Secondary progressions: one day after birth stands for one year of life.
   * The chart is cast for that day at the same clock time and place, so the
   * ascendant progresses as well.
   */
  function progressed(base, atMs) {
    const at = isFinite(atMs) ? atMs : Date.now();
    const years = (at - base.utcMs) / YEAR;
    const jd = base.jd + years;
    const ay = base.ayanamsaSystem || 'Lahiri';
    const pos = E.siderealPositions(jd, ay);
    const retro = E.retrogradeFlags(jd, ay);
    const asc = E.ascendantLongitude(jd, base.profile.latitude, base.profile.longitude, ay);
    const chart = assemble(base, pos, asc, { kind: 'progressed', jd, retro, utcMs: base.utcMs + years * 86400000 });
    return {
      kind: 'progressed', chart, years: Math.round(years * 10000) / 10000, jd,
      note: `The chart cast for ${years.toFixed(2)} days after birth — one day for each year lived, the day-for-a-year method. The ascendant is progressed with it, not frozen at birth.`,
      determinismHash: hash(JSON.stringify({ kind: 'progressed', asc: Math.round(base.ascendant * 1e6), day: Math.floor(jd) }))
    };
  }

  /** Solar arc: the arc is the progressed Sun minus the natal Sun, applied to all. */
  function solarArc(base, atMs) {
    const at = isFinite(atMs) ? atMs : Date.now();
    const years = (at - base.utcMs) / YEAR;
    const jd = base.jd + years;
    const ay = base.ayanamsaSystem || 'Lahiri';
    const sunNow = E.siderealPositions(jd, ay).Sun;
    const arc = mod(sunNow - base.byName.Sun.longitude, 360);
    const longs = {};
    for (const g of GRAHAS) if (base.byName[g]) longs[g] = mod(base.byName[g].longitude + arc, 360);
    const chart = assemble(base, longs, base.ascendant + arc, { kind: 'solararc', jd });
    return {
      kind: 'solararc', chart, arc, years: Math.round(years * 10000) / 10000,
      note: `The whole chart advanced by ${arc.toFixed(3)}° — the distance the Sun has progressed in ${years.toFixed(2)} years, applied to every graha and to the ascendant.`,
      determinismHash: hash(JSON.stringify({ kind: 'solararc', asc: Math.round(base.ascendant * 1e6), day: Math.floor(jd) }))
    };
  }

  /** The four views, in the order the card offers them. */
  const KINDS = [
    { key: 'natal', label: 'Natal', deva: 'जन्म', note: 'The birth chart itself, unmodified.' },
    { key: 'harmonic', label: 'Harmonic 9', deva: 'नवांश', note: 'Longitudes multiplied by nine — the navamsa, by a different road.' },
    { key: 'draconic', label: 'Draconic', deva: 'द्राकोणी', note: 'Measured from the true node, centred on 0° Aries.' },
    { key: 'progressed', label: 'Progressed', deva: 'प्रगति', note: 'A day for a year, ascendant included.' },
    { key: 'solararc', label: 'Solar arc', deva: 'सूर्य चाप', note: 'The progressed Sun\u2019s advance, applied to everything.' }
  ];

  /** Build one view by key; unknown keys fall back to the natal chart. */
  function build(base, kind, opts) {
    const at = (opts && opts.at) || Date.now();
    switch (kind) {
      case 'harmonic': return harmonic(base, (opts && opts.n) || 9);
      case 'draconic': return draconic(base);
      case 'progressed': return progressed(base, at);
      case 'solararc': return solarArc(base, at);
      default: return { kind: 'natal', chart: base, note: KINDS[0].note, determinismHash: null };
    }
  }

  return { KINDS, assemble, harmonic, draconic, progressed, solarArc, build, hash };
});
