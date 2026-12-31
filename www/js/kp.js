/* Satya · केपी · Krishnamurti Paddhati — sub-lords, cusps, significators (UMD, pure)
 *
 * KP (K. S. Krishnamurti, 1908–1972) takes the nakshatra division one step
 * further than Parashara. Each of the 27 nakshatras is 13°20' wide; the
 * nakshatra lord is the Vimshottari lord of that star, and the 13°20' is then
 * divided *inside* itself in the same 120-year proportions, starting from the
 * nakshatra's own lord. That inner division is the **sub-lord**, and it is
 * divided again the same way to give the **sub-sub-lord**.
 *
 * Nothing here is copied from a table: the sub-lord of any longitude is
 * arithmetic on the Vimshottari years — 7, 20, 6, 10, 7, 18, 16, 19, 17 —
 * applied twice. A nakshatra of 800' therefore splits into spans of
 * 46'40" (Ketu) … 133'20" (Venus), and the sub-sub splits the sub the same way.
 *
 * KP judges a house by its **cusp** rather than by a whole sign, so this module
 * also computes Placidus cusps from first principles: the 11th and 12th cusps
 * are the ecliptic degrees that have completed one third and two thirds of
 * their own diurnal semi-arc from the meridian, the 2nd and 3rd one third and
 * two thirds of their nocturnal semi-arc past the ascendant. The semi-arc
 * depends on the declination of the very degree we are solving for, so each
 * cusp is a fixed point found by iteration — 30 passes, converging to 1e-9°.
 * Above the polar circles a degree can stay above or below the horizon all day
 * and Placidus has no answer; Satya says so and falls back to whole-sign cusps
 * instead of printing a number it cannot defend.
 *
 * Significators follow the four classical KP groups:
 *   A  planets in the *star* of the occupants
 *   B  occupants of the house
 *   C  planets in the *star* of the owners
 *   D  owners of the sign on the cusp
 * Where KP practice is split — Rahu's and Ketu's ownership of Aquarius and
 * Scorpio — Satya uses the seven classical lords and says so.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const P = isNode ? require('./vendor/precise.js') : root.SatyaPrecise;
  const DSH = isNode ? require('./dasha.js') : root.SatyaDasha;
  const api = factory(E, P, DSH);
  if (isNode) module.exports = api;
  else root.SatyaKP = api;
})(typeof self !== 'undefined' ? self : this, function (E, P, DSH) {
  'use strict';

  const DEG = Math.PI / 180, RAD = 180 / Math.PI;
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const sin = d => Math.sin(d * DEG), cos = d => Math.cos(d * DEG), tan = d => Math.tan(d * DEG);
  const atan2 = (y, x) => mod(Math.atan2(y, x) * RAD, 360);

  const NAK_SPAN = 360 / 27;                    // 13°20' = 800'

  /** Graha names in Devanagari; signs and nakshatras are translated by i18n. */
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };

  const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const SIGN_LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
    'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];

  /**
   * Star → sub → sub-sub for any sidereal longitude.
   *
   * The proportional division lives in js/dasha.js (kpChain) and is the same
   * function the kundli chart prints, so the card can never disagree with the
   * chart about a planet's sub-lord. This is a thin shape change, not a second
   * implementation.
   */
  function subdivide(longitude) {
    const chain = DSH.kpChain(longitude);
    const [star, sub, subSub] = chain.chain;
    return {
      nakName: chain.nakshatra,
      pada: chain.pada,
      starLord: star.lord,
      subLord: sub.lord,
      subSubLord: subSub ? subSub.lord : sub.lord,
      starLordDeva: DEVA[star.lord],
      subLordDeva: DEVA[sub.lord],
      subSubLordDeva: DEVA[(subSub ? subSub.lord : sub.lord)],
      subStart: sub.start,
      subWidth: sub.end - sub.start,
      subFraction: (chain.longitude - sub.start) / (sub.end - sub.start),
      path: chain.path
    };
  }

  /** Tropical ecliptic longitude for a right ascension and declination. */
  function longitudeFrom(ra, dec, eps) {
    return atan2(sin(ra) * cos(eps) + tan(dec) * sin(eps), cos(ra));
  }

  /**
   * Placidus house cusps, sidereal.
   * @returns {{ok:boolean, cusps:Array<{house:number,longitude:number}>, mc:number,
   *            ramc:number, obliquity:number, note:string}}
   */
  function houseCusps(chart) {
    const profile = chart.profile || {};
    const lat = clamp(Number(profile.latitude) || 0, -89.9999, 89.9999);
    const lonEast = Number(profile.longitude) || 0;
    const jd = chart.jd;
    const jdTT = P.toTT(jd);
    const ramc = mod(P.gast(jd) + lonEast, 360);
    const eps = P.trueObliquity(jdTT);
    const ay = chart.ayanamsa;

    // Whole-sign fallback, used when a degree never crosses the horizon.
    const wholeSign = [];
    for (let i = 0; i < 12; i++) {
      wholeSign.push({ house: i + 1, longitude: mod(chart.ascendantSign * 30 + i * 30, 360), wholeSign: true });
    }

    const svg = deg => mod(deg - ay, 360);

    function solve(houseAngle) {
      // houseAngle(semiArc) -> hour angle east of the meridian, in degrees
      let lam = mod(ramc + houseAngle(90), 360);   // seed with a 90° semi-arc
      for (let pass = 0; pass < 30; pass++) {
        const dec = Math.asin(clamp(sin(eps) * sin(lam), -1, 1)) * RAD;
        // a degree that never rises (or never sets) has no Placidus cusp
        if (Math.abs(-tan(lat) * tan(dec)) > 1) return null;
        const semiArc = Math.acos(-tan(lat) * tan(dec)) * RAD;
        const ha = houseAngle(semiArc);
        const ra = ramc + ha;
        const next = longitudeFrom(ra, dec, eps);
        const jump = Math.abs(mod(next - lam + 180, 360) - 180);
        lam = next;
        if (jump < 1e-9) break;
      }
      return lam;
    }

    const mc = atan2(sin(ramc), cos(ramc) * cos(eps));
    const asc = atan2(cos(ramc), -(sin(ramc) * cos(eps) + tan(lat) * sin(eps)));

    const angles = {
      11: sa => sa / 3,
      12: sa => 2 * sa / 3,
      2: sa => sa + (180 - sa) / 3,
      3: sa => sa + 2 * (180 - sa) / 3
    };

    const tropical = { 1: asc, 10: mc };
    let ok = true;
    for (const house of [11, 12, 2, 3]) {
      const solved = solve(angles[house]);
      if (solved === null) { ok = false; break; }
      tropical[house] = solved;
    }
    if (!ok) {
      return {
        ok: false, cusps: wholeSign, mc: svg(mc), ramc, obliquity: eps,
        note: 'At this latitude the ecliptic degree for a Placidus cusp never crosses the horizon — the semi-arc is undefined. Satya falls back to whole-sign cusps and tells you, rather than printing an approximation with no meaning.'
      };
    }
    const opposite = { 4: 10, 5: 11, 6: 12, 7: 1, 8: 2, 9: 3 };
    for (const [house, from] of Object.entries(opposite)) tropical[house] = mod(tropical[from] + 180, 360);

    const cusps = [];
    for (let house = 1; house <= 12; house++) {
      const siderealLongitude = svg(tropical[house]);
      const sign = Math.floor(siderealLongitude / 30);
      cusps.push({
        house,
        longitude: siderealLongitude,
        sign,
        signName: SIGNS[sign],
        degreeInSign: mod(siderealLongitude, 30)
      });
    }
    return { ok: true, cusps, mc: svg(mc), ramc, obliquity: eps, note: 'Placidus cusps from the local apparent sidereal time and the true obliquity; each intermediate cusp is the fixed point of its own semi-arc, iterated to 1e-9°.' };
  }

  /** Which cusp-bounded house a longitude falls in. */
  function houseAt(longitude, cusps) {
    const l = mod(longitude, 360);
    for (let i = 0; i < 12; i++) {
      const from = cusps[i].longitude;
      const to = cusps[(i + 1) % 12].longitude;
      const span = mod(to - from, 360);
      const offset = mod(l - from, 360);
      if (offset < span) return i + 1;
    }
    return 12;
  }

  function weekdayLord(utcMs, profile) {
    const offset = Number(profile.utcOffsetMinutes) || 0;
    const localMs = utcMs + offset * 60000;
    const jd = utcMs / 86400000 + 2440587.5;
    const times = E.sunTimes(jd, profile.latitude, profile.longitude, offset);
    const minutesOfDay = mod(localMs, 86400000) / 60000;
    // the Hindu weekday runs sunrise to sunrise
    const dayShift = (times.sunrise !== null && minutesOfDay < times.sunrise) ? -1 : 0;
    const day = mod(new Date(localMs + dayShift * 86400000).getUTCDay(), 7);
    const lords = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
    return { lord: lords[day], sunrise: times.sunrise };
  }

  /**
   * Full KP analysis for a chart.
   * @param {object} chart  output of SatyaEphemeris.buildChart
   * @param {number} atMs   moment for the ruling planets (defaults to now)
   */
  function analyse(chart, atMs) {
    if (!chart || !chart.planets) throw new Error('KP needs a computed chart');
    const casa = houseCusps(chart);
    const cusps = casa.cusps;

    const cuspRows = cusps.map(c => {
      const sd = subdivide(c.longitude);
      return Object.assign({}, c, {
        starLord: sd.starLord, starLordDeva: sd.starLordDeva,
        subLord: sd.subLord, subLordDeva: sd.subLordDeva,
        subSubLord: sd.subSubLord, subSubLordDeva: sd.subSubLordDeva,
        signLord: SIGN_LORD[c.sign]
      });
    });

    const planetRows = chart.planets.map(p => {
      const sd = subdivide(p.longitude);
      return {
        name: p.name, deva: DEVA[p.name], longitude: p.longitude,
        signName: p.signName, degreeInSign: p.degreeInSign,
        house: casa.ok ? houseAt(p.longitude, cusps) : p.house,
        retrograde: !!p.retrograde,
        nakName: sd.nakName,
        starLord: sd.starLord, starLordDeva: sd.starLordDeva,
        subLord: sd.subLord, subLordDeva: sd.subLordDeva,
        subSubLord: sd.subSubLord, subSubLordDeva: sd.subSubLordDeva
      };
    });
    const byName = Object.fromEntries(planetRows.map(p => [p.name, p]));

    // --- significators, the four classical groups
    const occupants = house => planetRows.filter(p => p.house === house).map(p => p.name);
    const inStarOf = lord => planetRows.filter(p => p.starLord === lord).map(p => p.name);
    const uniq = list => [...new Set(list)];
    const significators = cuspRows.map(c => {
      const B = occupants(c.house);
      const D = [c.signLord];
      const A = uniq(B.flatMap(inStarOf)).filter(n => !B.includes(n));
      const C = uniq(D.flatMap(inStarOf)).filter(n => !D.includes(n) && !A.includes(n));
      return {
        house: c.house, signName: c.signName,
        A, B, C, D,
        note: B.length || A.length ? '' : 'no planet occupies this house or its stars — the cusp sub-lord carries the reading'
      };
    });

    // --- ruling planets for the moment
    const now = isFinite(atMs) ? atMs : Date.now();
    const jd = now / 86400000 + 2440587.5;
    const ay = chart.ayanamsaSystem || 'Lahiri';
    const pos = E.siderealPositions(jd, ay);
    const ascNow = E.ascendantLongitude(jd, chart.profile.latitude, chart.profile.longitude, ay);
    const moonSign = Math.floor(pos.Moon / 30);
    const lagnaSign = Math.floor(ascNow / 30);
    const moonStar = subdivide(pos.Moon);
    const lagnaStar = subdivide(ascNow);
    const day = weekdayLord(now, chart.profile);
    const ruling = {
      atMs: now,
      dayLord: day.lord,
      moonSignLord: SIGN_LORD[moonSign],
      moonStarLord: moonStar.starLord,
      lagnaSignLord: SIGN_LORD[lagnaSign],
      lagnaStarLord: lagnaStar.starLord,
      moon: { longitude: pos.Moon, signName: SIGNS[moonSign], nakName: moonStar.nakName },
      lagna: { longitude: ascNow, signName: SIGNS[lagnaSign], nakName: lagnaStar.nakName }
    };
    ruling.set = uniq([ruling.dayLord, ruling.moonSignLord, ruling.moonStarLord, ruling.lagnaSignLord, ruling.lagnaStarLord]);
    ruling.deva = Object.fromEntries(ruling.set.map(n => [n, DEVA[n]]));

    const result = {
      cusps: cuspRows,
      planets: planetRows,
      significators,
      ruling,
      placidus: { ok: casa.ok, note: casa.note, mc: casa.mc },
      notes: [
        'The sub-lord is not a new table: it is the Vimshottari 120-year proportion applied inside the nakshatra, then again inside the sub. 800 minutes of arc split as 46\'40" Ketu, 133\'20" Venus, 40\' Sun … in the order of the nakshatra lord — arithmetic anyone can re-run.',
        'KP reads a house from its cusp, so the house numbers here are Placidus, not the whole-sign houses used elsewhere in the app. A planet can therefore sit in a different house on this card than on the kundli chart, and that is expected, not a contradiction.',
        'Rahu and Ketu own no sign here: the four significator groups use the seven classical lords. Many KP practitioners give Rahu Aquarius and Ketu Scorpio; the disagreement is real, so Satya names the reading instead of hiding it.',
        'Ruling planets are the day lord, the Moon\'s sign and star lords, and the lagna\'s sign and star lords at the moment you look. They are meant for a moment, which is why this block changes while the natal tables do not.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      asc: Math.round(chart.ascendant * 1e6),
      cusps: cuspRows.map(c => [c.house, Math.round(c.longitude * 1e6)]),
      planets: planetRows.map(p => [p.name, Math.round(p.longitude * 1e6), p.subLord, p.subSubLord])
    }));
    return result;
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return {
    SIGNS, SIGN_LORD, DEVA, NAK_SPAN,
    subdivide, houseCusps, houseAt, analyse, hash
  };
});
