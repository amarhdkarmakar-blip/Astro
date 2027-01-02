/* Satya · चर दशा · Jaimini Chara Dasha (UMD, pure)
 *
 * Chara Dasha is Jaimini's main timing system: the mahadasha runs through
 * *signs*, not planets, and each sign's length is read from where its lord
 * sits. Satya implements the K.N. Rao convention, the one most calculators
 * agree on, and prints each rule it used so the reading can be checked:
 *
 *   • the first mahadasha is the Lagna sign; the sequence runs forward when
 *     the 9th sign from Lagna is a forward-group sign (Aries, Taurus, Gemini,
 *     Libra, Scorpio, Sagittarius), otherwise backward;
 *   • a sign's years are counted from that sign to its lord's sign, inclusive,
 *     minus one, in the sign's own group direction; a lord in its own sign
 *     gives 12 years;
 *   • Scorpio and Aquarius have two lords (Mars/Ketu, Saturn/Rahu): if one
 *     occupies the sign and the other does not, count to the occupied one;
 *     if both occupy it, 12 years; if neither, count to the lord with more
 *     companions in its sign, then the higher degree;
 *   • each mahadasha holds twelve equal antardashas, one per sign, starting
 *     from the sign after the mahadasha sign and ending on the mahadasha sign.
 *
 * One recension adds +1 / −1 years for an exalted or debilitated lord. Satya
 * does NOT apply it: the result carries `exaltationAdjustment` set to
 * "not applied" and the UI says so, rather than choosing a school silently.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaCharaDasha = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const SIGN_LORDS = [['Mars'], ['Venus'], ['Mercury'], ['Moon'], ['Sun'], ['Mercury'],
    ['Venus'], ['Mars', 'Ketu'], ['Jupiter'], ['Saturn'], ['Saturn', 'Rahu'], ['Jupiter']];
  // Group direction: +1 forward, −1 backward. Aries=0 … Pisces=11.
  const FORWARD = [true, true, true, false, false, false, true, true, true, false, false, false];
  const YEAR_DAYS = 365.25;
  const YEAR_MS = YEAR_DAYS * 86400000;

  const mod12 = n => ((n % 12) + 12) % 12;
  const dir = sign => (FORWARD[sign] ? 1 : -1);

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Sign index of a graha in the chart; Ketu is always opposite Rahu. */
  function signOf(chart, name) {
    if (name === 'Ketu') return mod12(chart.byName.Rahu.sign + 6);
    return chart.byName[name].sign;
  }
  function degreeOf(chart, name) {
    if (name === 'Ketu') return chart.byName.Rahu.degreeInSign;
    return chart.byName[name].degreeInSign;
  }

  /** Grahas (other than the lord itself) sitting in the same sign as `lordName`. */
  function companions(chart, lordName, sign) {
    return ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']
      .filter(n => n !== lordName && signOf(chart, n) === sign).length;
  }

  /** Years a sign contributes to the mahadasha, with the rule that produced them. */
  function signYears(chart, sign) {
    const lords = SIGN_LORDS[sign];
    const d = dir(sign);
    const distance = lord => {
      const to = signOf(chart, lord);
      if (to === sign) return 12;
      const steps = d * (to - sign);
      return mod12(steps); // inclusive count (steps + 1) minus one
    };
    if (lords.length === 1) {
      const y = distance(lords[0]);
      return { years: y, rule: lords[0] + (y === 12 ? ' in own sign: 12 years' : ' in ' + SIGN_NAMES[signOf(chart, lords[0])] + ': counted, minus one'), lord: lords[0] };
    }
    const occ = lords.filter(l => signOf(chart, l) === sign);
    if (occ.length === 2) return { years: 12, rule: 'both lords in sign: 12 years', lord: lords.join('/') };
    if (occ.length === 1) {
      const y = distance(occ[0]);
      return { years: y, rule: occ[0] + ' occupies the sign; counted to it', lord: occ[0] };
    }
    // neither occupies: the lord with more companions, then the higher degree
    const ranked = lords.slice().sort((a, b) =>
      (companions(chart, b, signOf(chart, b)) - companions(chart, a, signOf(chart, a))) ||
      (degreeOf(chart, b) - degreeOf(chart, a)));
    const pick = ranked[0];
    const y = distance(pick);
    return { years: y, rule: pick + ' chosen (more companions, then degree)', lord: pick };
  }

  /** The 12 signs with their years, for a chart's Lagna. */
  function sequence(chart) {
    const lagna = chart.ascendantSign;
    const forward = FORWARD[mod12(lagna + 8)];
    const d = forward ? 1 : -1;
    const rows = [];
    for (let i = 0; i < 12; i++) {
      const sign = mod12(lagna + d * i);
      const y = signYears(chart, sign);
      rows.push({ sign, signName: SIGN_NAMES[sign], years: y.years, rule: y.rule, lord: y.lord });
    }
    return { forward, direction: forward ? 'forward' : 'backward', rows };
  }

  /**
   * The full cycle from birth, with each mahadasha and its twelve antardashas.
   * Dates are computed from the birth instant at 365.25 days a year.
   */
  function compute(chart, birthUtcMs) {
    if (!chart || !chart.byName || typeof chart.ascendantSign !== 'number') {
      throw new Error('A birth chart is required');
    }
    const seq = sequence(chart);
    let cursor = birthUtcMs;
    const mahadashas = seq.rows.map(row => {
      const start = cursor;
      const end = start + row.years * YEAR_MS;
      cursor = end;
      const d = seq.forward ? 1 : -1;
      const antardashas = [];
      const each = row.years / 12;
      // one per sign, from the sign after the mahadasha sign, ending on it
      let t = start;
      for (let i = 1; i <= 12; i++) {
        const sign = mod12(row.sign + d * i);
        const s = t, e = t + each * YEAR_MS;
        antardashas.push({ sign, signName: SIGN_NAMES[sign], start: s, end: e, years: each });
        t = e;
      }
      return { sign: row.sign, signName: row.signName, years: row.years, rule: row.rule, lord: row.lord, start, end, antardashas };
    });
    const hashed = JSON.stringify(seq.rows.map(r => [r.sign, r.years]));
    return {
      system: 'Jaimini Chara Dasha',
      convention: 'K.N. Rao',
      lagnaSign: SIGN_NAMES[chart.ascendantSign],
      direction: seq.direction,
      exaltationAdjustment: 'not applied',
      totalYears: seq.rows.reduce((a, r) => a + r.years, 0),
      mahadashas,
      determinismHash: hash(hashed + '|' + birthUtcMs)
    };
  }

  /** The mahadasha and antardasha running at an instant, or null before birth / after the cycle. */
  function at(cycle, utcMs) {
    for (const md of cycle.mahadashas) {
      if (utcMs < md.start || utcMs >= md.end) continue;
      const ad = md.antardashas.find(a => utcMs >= a.start && utcMs < a.end) || md.antardashas[11];
      return { mahadasha: md, antardasha: ad };
    }
    return null;
  }

  return { SIGN_NAMES, SIGN_LORDS, FORWARD, signYears, sequence, compute, at, hash, YEAR_MS };
});
