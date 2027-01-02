/* Satya · सुदर्शन चक्र · Sudarshana Chakra (UMD, pure)
 *
 * The Sudarshana Chakra (BPHS ch. 74) reads one chart through three rings at
 * once: the inner ring counts houses from the Lagna, the middle from the Moon,
 * the outer from the Sun. All three rings start on the 1st house.
 *
 * Satya states the classical preconditions rather than hiding them:
 *   • the three-ring reading is applicable only when the Lagna, the Moon and
 *     the Sun fall in three different signs; otherwise the Rasi chart is read
 *     alone and the card says so;
 *   • the annual dasha gives one year per house, cycling through the twelve
 *     houses of each ring from the birth date; within a year, each month is
 *     an antardasha that moves through the twelve houses again.
 *
 * House judgment is arithmetic with the judgment printed beside it:
 *   • a sign's influences are its occupants (the nine grahas) and the grahas
 *     whose aspect falls on it (7th for all; Mars 4th/8th; Jupiter 5th/9th;
 *     Saturn 3rd/10th);
 *   • benefics are Jupiter, Venus and the Moon; malefics are the Sun, Mars,
 *     Saturn, Rahu and Ketu; Mercury is counted as neutral and left out;
 *   • majority rule: more benefic influence = supportive, more malefic =
 *     testing, equal = mixed; an empty, unaspected sign is read by the nature
 *     of its lord instead, and the card says that it did.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const CD = isNode ? require('./chara-dasha.js') : root.SatyaCharaDasha;
  const api = factory(E, CD);
  if (isNode) module.exports = api;
  else root.SatyaSudarshana = api;
})(typeof self !== 'undefined' ? self : this, function (E, CD) {
  'use strict';

  const SIGN_NAMES = CD.SIGN_NAMES;
  const SIGN_LORDS = CD.SIGN_LORDS;
  const OCCUPANTS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const BENEFIC = { Jupiter: 1, Venus: 1, Moon: 1 };
  const MALEFIC = { Sun: 1, Mars: 1, Saturn: 1, Rahu: 1, Ketu: 1 };
  // special aspects, as offsets from the graha's own sign (7th = offset 6)
  const ASPECT_OFFSETS = { Mars: [3, 6, 7], Jupiter: [4, 6, 8], Saturn: [2, 6, 9] };
  const YEAR_MS = CD.YEAR_MS;

  const mod12 = n => ((n % 12) + 12) % 12;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function signOf(chart, name) {
    if (name === 'Ketu') return mod12(chart.byName.Rahu.sign + 6);
    return chart.byName[name].sign;
  }

  /** The three reference signs the chakra is built on. */
  function references(chart) {
    return {
      lagna: chart.ascendantSign,
      moon: chart.byName.Moon.sign,
      sun: chart.byName.Sun.sign
    };
  }

  /** Whether the three-ring reading applies (three different signs). */
  function applicability(chart) {
    const r = references(chart);
    const distinct = new Set([r.lagna, r.moon, r.sun]).size;
    return {
      applies: distinct === 3,
      distinctSigns: distinct,
      note: distinct === 3
        ? 'Lagna, Moon and Sun are in three different signs, so the three-ring reading applies.'
        : 'Two or more of the Lagna, Moon and Sun share a sign, so the three-ring reading does not apply. The Rasi chart is read alone.'
    };
  }

  /** The twelve houses of each ring, each house with its three signs. */
  function rings(chart) {
    const r = references(chart);
    const rows = [];
    for (let h = 0; h < 12; h++) {
      rows.push({
        house: h + 1,
        lagna: mod12(r.lagna + h),
        moon: mod12(r.moon + h),
        sun: mod12(r.sun + h)
      });
    }
    return rows.map(row => ({
      house: row.house,
      lagnaSign: SIGN_NAMES[row.lagna], moonSign: SIGN_NAMES[row.moon], sunSign: SIGN_NAMES[row.sun],
      lagnaIndex: row.lagna, moonIndex: row.moon, sunIndex: row.sun
    }));
  }

  /** Which grahas influence a sign, by occupation or by special aspect. */
  function influences(chart, sign) {
    const list = [];
    for (const g of OCCUPANTS) {
      const gs = signOf(chart, g);
      if (gs === sign) list.push({ graha: g, how: 'occupies' });
      const offsets = ASPECT_OFFSETS[g] || [6];
      if (offsets.some(o => mod12(gs + o) === sign) && gs !== sign) list.push({ graha: g, how: 'aspects' });
    }
    return list;
  }

  /**
   * Judge one house of one ring. Returns a verdict with the counts shown, so
   * the card can print why, and the lord is used only when nothing acts on
   * the sign.
   */
  function judgeSign(chart, sign) {
    const inf = influences(chart, sign);
    const benefic = inf.filter(x => BENEFIC[x.graha]);
    const malefic = inf.filter(x => MALEFIC[x.graha]);
    const b = benefic.length, m = malefic.length;
    if (b === 0 && m === 0) {
      const lord = SIGN_LORDS[sign][0];
      const lordSign = signOf(chart, lord);
      const nature = BENEFIC[lord] ? 'supportive' : MALEFIC[lord] ? 'testing' : 'mixed';
      return { verdict: nature, basis: 'lord', lord, lordSign: SIGN_NAMES[lordSign], benefic: 0, malefic: 0, influences: [] };
    }
    const verdict = b > m ? 'supportive' : m > b ? 'testing' : 'mixed';
    return { verdict, basis: 'majority', benefic: b, malefic: m, influences: inf };
  }

  /** The full chakra: rings, verdicts per house, and the applicability note. */
  function chakra(chart) {
    const app = applicability(chart);
    const houses = rings(chart).map(row => ({
      ...row,
      judgement: {
        lagna: judgeSign(chart, row.lagnaIndex),
        moon: judgeSign(chart, row.moonIndex),
        sun: judgeSign(chart, row.sunIndex)
      }
    }));
    const base = JSON.stringify(houses.map(h => [h.lagnaIndex, h.moonIndex, h.sunIndex]));
    return {
      applicability: app,
      houses,
      determinismHash: hash(base + '|' + app.distinctSigns)
    };
  }

  /**
   * The annual dasha: year n of life (n from 0) is the house of each ring that
   * is n mod 12 houses from its start; within a year the twelve months are
   * antardashas that move through the twelve houses from that year's house.
   */
  function dashaAt(chart, birthUtcMs, utcMs) {
    const r = references(chart);
    const elapsed = utcMs - birthUtcMs;
    if (elapsed < 0) return null;
    const yearIndex = Math.floor(elapsed / YEAR_MS);
    const yearStart = birthUtcMs + yearIndex * YEAR_MS;
    const frac = (utcMs - yearStart) / YEAR_MS;
    const monthIndex = Math.min(11, Math.floor(frac * 12));
    const monthStart = yearStart + (monthIndex / 12) * YEAR_MS;
    const yh = yearIndex % 12;
    const mh = (yh + monthIndex) % 12;
    const ring = ref => ({
      yearHouse: yh + 1,
      yearSign: SIGN_NAMES[mod12(ref + yh)],
      monthHouse: mh + 1,
      monthSign: SIGN_NAMES[mod12(ref + mh)]
    });
    return {
      age: yearIndex,
      yearStart,
      monthStart,
      monthIndex: monthIndex + 1,
      lagna: ring(r.lagna),
      moon: ring(r.moon),
      sun: ring(r.sun),
      applies: applicability(chart).applies
    };
  }

  return { references, applicability, rings, influences, judgeSign, chakra, dashaAt, hash, ASPECT_OFFSETS, BENEFIC, MALEFIC };
});
