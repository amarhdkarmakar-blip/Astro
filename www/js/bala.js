/* Satya · अष्टकवर्ग · Ashtakavarga (UMD, pure)
 *
 * Bhinnashtakavarga (per-graha bindu tables) and Sarvashtakavarga (the 337-point
 * total), from the tables in Brihat Parashara Hora Shastra, ch. 66–72
 * (Sharma/Santhanam recension) — the same tables used by Jagannatha Hora and
 * most Indian software. Each graha's own table always totals its classical
 * value (Sun 48, Moon 49, Mars 39, Mercury 54, Jupiter 56, Venus 52, Saturn 39),
 * which the module asserts, so a mistyped table cannot slip through.
 *
 * The two rows traditions disagree on are documented in TRADITION_NOTES below
 * and are NOT silently "corrected" — a reading should know which recension it used.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaBala = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Houses (1-based, counted from the contributor) that give a bindu. */
  const TABLES = {
    Sun: {
      Sun: [1, 2, 4, 7, 8, 9, 10, 11],
      Moon: [3, 6, 10, 11],
      Mars: [1, 2, 4, 7, 8, 9, 10, 11],
      Mercury: [3, 5, 6, 9, 10, 11, 12],
      Jupiter: [5, 6, 9, 11],
      Venus: [6, 7, 12],
      Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
      Lagna: [3, 4, 6, 10, 11, 12]
    },
    Moon: {
      Moon: [1, 3, 6, 7, 10, 11],
      Sun: [3, 6, 7, 8, 10, 11],
      Mars: [2, 3, 5, 6, 9, 10, 11],
      Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
      Jupiter: [1, 4, 7, 8, 10, 11, 12],
      Venus: [3, 4, 5, 7, 9, 10, 11],
      Saturn: [3, 5, 6, 11],
      Lagna: [3, 6, 10, 11]
    },
    Mars: {
      Mars: [1, 2, 4, 7, 8, 10, 11],
      Sun: [3, 5, 6, 10, 11],
      Moon: [3, 6, 11],
      Mercury: [3, 5, 6, 11],
      Jupiter: [6, 10, 11, 12],
      Venus: [6, 8, 11, 12],
      Saturn: [1, 4, 7, 8, 9, 10, 11],
      Lagna: [1, 3, 6, 10, 11]
    },
    Mercury: {
      Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
      Sun: [5, 6, 9, 11, 12],
      Moon: [2, 4, 6, 8, 10, 11],
      Mars: [1, 2, 4, 7, 8, 9, 10, 11],
      Jupiter: [6, 8, 11, 12],
      Venus: [1, 2, 3, 4, 5, 8, 9, 11],
      Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
      Lagna: [1, 2, 4, 6, 8, 10, 11]
    },
    Jupiter: {
      Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
      Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
      Moon: [2, 5, 7, 9, 11],
      Mars: [1, 2, 4, 7, 8, 10, 11],
      Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
      Venus: [2, 5, 6, 9, 10, 11],
      Saturn: [3, 5, 6, 12],
      Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11]
    },
    Venus: {
      Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
      Sun: [8, 11, 12],
      Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
      Mars: [3, 5, 6, 9, 11, 12],
      Mercury: [3, 5, 6, 9, 11],
      Jupiter: [5, 8, 9, 10, 11],
      Saturn: [3, 4, 5, 8, 9, 10, 11],
      Lagna: [1, 2, 3, 4, 5, 8, 9, 11]
    },
    Saturn: {
      Saturn: [3, 5, 6, 11],
      Sun: [1, 2, 4, 7, 8, 10, 11],
      Moon: [3, 6, 11],
      Mars: [3, 5, 6, 10, 11, 12],
      Mercury: [6, 8, 9, 10, 11, 12],
      Jupiter: [5, 6, 11, 12],
      Venus: [6, 11, 12],
      Lagna: [1, 3, 4, 6, 10, 11]
    }
  };

  /** Classical BAV totals — asserted at load so a table typo fails loudly. */
  const EXPECTED = { Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 };
  const SAV_TOTAL = 337;   // 48+49+39+54+56+52+39

  /** Contributors in classical order. */
  const CONTRIBUTORS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Lagna'];

  const SIGN_SHORT = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'];

  const TRADITION_NOTES = [
    'Brihat-jataka tradition gives the Moon 9 bindus from Jupiter and Venus 10 from itself; BPHS (Sharma/Santhanam) gives the rows used here.',
    'The Moon\'s 9th house from itself is scored by some recensions; this module follows BPHS as printed in the Santhanam translation.',
    'Rahu and Ketu have no ashtakavarga tables in the classical scheme and are excluded — any app claiming bindu scores for the nodes is using a modern extension.'
  ];

  /** Positions used as contributors: sign index of each graha plus the Lagna. */
  function contributors(chart) {
    const out = {};
    for (const name of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']) {
      const p = chart.byName[name];
      if (!p) throw new Error('Ashtakavarga needs a ' + name);
      out[name] = p.sign;
    }
    out.Lagna = chart.ascendantSign;
    return out;
  }

  /**
   * Bhinnashtakavarga for one graha: 12 bindus (0–8), one per sign.
   * @param {object} chart Ephemeris chart
   * @param {string} graha one of the seven
   */
  function bhinnashtakavarga(chart, graha) {
    const table = TABLES[graha];
    if (!table) throw new Error('No ashtakavarga table for ' + graha);
    const pos = contributors(chart);
    const bindus = new Array(12).fill(0);
    const detail = [];
    for (const from of CONTRIBUTORS) {
      const houses = table[from];
      const base = pos[from];
      for (const h of houses) {
        const sign = (base + h - 1) % 12;
        bindus[sign] += 1;
        detail.push({ from, house: h, sign });
      }
    }
    const total = bindus.reduce((a, b) => a + b, 0);
    if (total !== EXPECTED[graha]) {
      throw new Error('Ashtakavarga table for ' + graha + ' totals ' + total + ', expected ' + EXPECTED[graha]);
    }
    return {
      graha,
      bindus,
      total,
      average: Math.round(total / 12 * 100) / 100,
      ownSignBindus: bindus[chart.byName[graha].sign],
      ownSign: chart.byName[graha].signName,
      detail
    };
  }

  /**
   * Sarvashtakavarga: per-sign sum of the seven BAVs (always 337),
   * plus house-by-house strength from the Lagna.
   */
  function sarvashtakavarga(chart) {
    const bav = {};
    const sav = new Array(12).fill(0);
    for (const graha of Object.keys(TABLES)) {
      const b = bhinnashtakavarga(chart, graha);
      bav[graha] = b;
      b.bindus.forEach((v, i) => { sav[i] += v; });
    }
    const total = sav.reduce((a, b) => a + b, 0);
    if (total !== SAV_TOTAL) throw new Error('Sarvashtakavarga totals ' + total + ', expected ' + SAV_TOTAL);

    const houses = Array.from({ length: 12 }, (_, i) => {
      const sign = (chart.ascendantSign + i) % 12;
      return {
        house: i + 1,
        sign,
        signShort: SIGN_SHORT[sign],
        signName: chart.houses ? chart.houses[i].signName : null,
        points: sav[sign],
        band: band(sav[sign])
      };
    });

    const best = [...houses].sort((a, b) => b.points - a.points)[0];
    const worst = [...houses].sort((a, b) => a.points - b.points)[0];

    return {
      bav,
      sav,
      savBySign: sav.map((points, sign) => ({ sign, short: SIGN_SHORT[sign], points })),
      houses,
      total,
      average: Math.round(total / 12 * 100) / 100,
      best: { house: best.house, signShort: best.signShort, points: best.points },
      worst: { house: worst.house, signShort: worst.signShort, points: worst.points },
      notes: TRADITION_NOTES,
      determinismHash: hash(JSON.stringify({ asc: chart.ascendantSign, planets: Object.keys(bav).map(g => [g, chart.byName[g].sign]), sav }))
    };
  }

  /** Classical bindu bands: 30+ strong, 25–29 average, below 25 weak. */
  function band(points) {
    if (points >= 30) return 'strong';
    if (points >= 25) return 'average';
    return 'weak';
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Fail at load, not at midnight in a user's chart. */
  for (const graha of Object.keys(TABLES)) {
    let n = 0;
    for (const from of CONTRIBUTORS) n += TABLES[graha][from].length;
    if (n !== EXPECTED[graha]) throw new Error('Ashtakavarga table for ' + graha + ' has ' + n + ' places, expected ' + EXPECTED[graha]);
  }

  return { TABLES, EXPECTED, SAV_TOTAL, CONTRIBUTORS, TRADITION_NOTES, bhinnashtakavarga, sarvashtakavarga, band, hash };
});
