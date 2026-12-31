/* Satya · षड्बल · Shadbala, the six-fold strength (UMD, pure)
 *
 * Shadbala is the one strength measure a practising astrologer actually argues
 * with: every graha's total in rupas, its six sources, and whether it clears the
 * minimum BPHS sets for it. Satya computes it from its own chart, sunrise and
 * planetary hours, and prints the arithmetic instead of a verdict from nowhere.
 *
 * Recension: Brihat Parashara Hora Shastra ch. 27 (Sharma/Santhanam numbering),
 * with the Santanam-simplified Ayana Bala formula quoted in the notes to 27.15-17:
 *
 *   Sthana  = Uchcha + Saptavargaja + Ojayugma + Kendradi + Drekkana   (27.1-6)
 *   Dig     = arc from the planet's zero-point / 3                     (27.7)
 *   Kala    = Nathonnata + Paksha + Tribhaga + Varsha + Masa + Dina
 *             + Hora + Ayana (+ Yuddha)                                (27.8-17, 20)
 *   Cheshta = motional strength; Sun = his Ayana, Moon = her Paksha    (27.18, 24-25)
 *   Naisargika = 60/7 down from the Sun                                (27.14)
 *   Drik    = quarter of benefic drishti less quarter of malefic,
 *             plus the whole drishti of Mercury and Jupiter            (27.19)
 *
 * Two places where the printed recensions genuinely disagree are surfaced in
 * NOTES below and shown in the app rather than silently resolved:
 *   (a) Drik: 27.19 read literally counts Mercury and Jupiter twice (1/4 + 1).
 *   (b) Yuddha: 27.20 fixes the *effect* of a planetary war but not which
 *       planet wins; Satya names the war and does not score it.
 *
 * Everything here is pure: same chart + place -> same rupas, bit for bit.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const V = isNode ? require('./vargas.js') : root.SatyaVargas;
  const P = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const api = factory(E, V, P);
  if (isNode) module.exports = api;
  else root.SatyaShadbala = api;
})(typeof self !== 'undefined' ? self : this, function (E, V, P) {
  'use strict';

  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  const PLANETS7 = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि'
  };

  /** Naisargika (natural) bala: one rupa / 7, multiplied 1..7 from Saturn up. */
  const NAISARGIKA = {
    Sun: 60, Moon: 60 * 6 / 7, Venus: 60 * 5 / 7, Jupiter: 60 * 4 / 7,
    Mercury: 60 * 3 / 7, Mars: 60 * 2 / 7, Saturn: 60 / 7
  };

  /** BPHS 27.32-33 "Shad Bala Pindas" — the minimum total in virupas (rupas × 60). */
  const REQUIRED = { Sun: 390, Moon: 360, Mars: 300, Mercury: 420, Jupiter: 390, Venus: 330, Saturn: 300 };

  /** Deep exaltation and deep debilitation, sidereal degrees. */
  const EXALT = { Sun: 10, Moon: 33, Mars: 298, Mercury: 165, Jupiter: 95, Venus: 357, Saturn: 200 };
  const DEBIL = { Sun: 190, Moon: 213, Mars: 118, Mercury: 345, Jupiter: 275, Venus: 177, Saturn: 55 };

  const OWN = {
    Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5],
    Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10]
  };

  /** Moolatrikona: the first degrees of one sign are stronger than the rest of it. */
  const MOOLATRIKONA = {
    Sun: { sign: 4, from: 0, to: 20 }, Moon: { sign: 1, from: 4, to: 30 },
    Mars: { sign: 0, from: 0, to: 12 }, Mercury: { sign: 5, from: 16, to: 20 },
    Jupiter: { sign: 8, from: 0, to: 10 }, Venus: { sign: 6, from: 0, to: 15 },
    Saturn: { sign: 10, from: 0, to: 20 }
  };

  /** Dig bala zero-points, as an offset in degrees from the Lagna (BPHS 27.7). */
  const DIG_ZERO = { Sun: 90, Mars: 90, Jupiter: 180, Mercury: 180, Moon: 270, Venus: 270, Saturn: 0 };

  /** Drekkana (decanate) groups: BPHS 27.6 — first third male, second female, third neuter. */
  const DREKKANA_GROUP = {
    Sun: 'male', Mars: 'male', Jupiter: 'male',
    Moon: 'female', Venus: 'female',
    Mercury: 'neuter', Saturn: 'neuter'
  };

  /** Natural friendships, BPHS ch. 3 (Saturn's list is the strict one). */
  const NATURAL = {
    Sun: { friends: ['Moon', 'Mars', 'Jupiter'], enemies: ['Venus', 'Saturn'], neutral: ['Mercury'] },
    Moon: { friends: ['Sun', 'Mercury'], enemies: [], neutral: ['Mars', 'Jupiter', 'Venus', 'Saturn'] },
    Mars: { friends: ['Sun', 'Moon', 'Jupiter'], enemies: ['Mercury'], neutral: ['Venus', 'Saturn'] },
    Mercury: { friends: ['Sun', 'Venus'], enemies: ['Moon'], neutral: ['Mars', 'Jupiter', 'Saturn'] },
    Jupiter: { friends: ['Sun', 'Moon', 'Mars'], enemies: ['Mercury', 'Venus'], neutral: ['Saturn'] },
    Venus: { friends: ['Mercury', 'Saturn'], enemies: ['Sun', 'Moon'], neutral: ['Mars', 'Jupiter'] },
    Saturn: { friends: ['Mercury', 'Venus'], enemies: ['Sun', 'Moon', 'Mars'], neutral: ['Jupiter'] }
  };

  /** Saptavargaja dignity values, BPHS 27.3-4. */
  const CLASS_VALUE = { moolatrikona: 45, own: 30, adhimitra: 20, mitra: 15, sama: 10, shatru: 4, adhishatru: 2 };
  const SAPTAVARGA = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'];

  const BENEFICS = ['Jupiter', 'Venus', 'Mercury'];

  /** Mean heliocentric longitude and mean daily motion, J2000 + rate per century. */
  const MEAN_HELIO = {
    Mercury: [252.250324, 149472.674634], Venus: [181.979801, 58517.815676],
    Mars: [355.433000, 19140.299303], Jupiter: [34.351519, 3034.905660],
    Saturn: [50.077444, 1222.493619]
  };
  const MEAN_SUN = [280.466457, 36000.769827];

  const NOTES = [
    'Ayana Bala uses the simplified formula Santanam prints with BPHS 27.15-17: (23°27′ ± kranti) × 1.2793, plus for Sun, Mars, Jupiter and Venus in northern declination and for Moon and Saturn in southern, always plus for Mercury, and the Sun’s result doubled.',
    'Drik Bala follows 27.19 literally: a quarter of each benefic’s drishti is added, a quarter of each malefic’s subtracted, and then the whole drishti of Mercury and Jupiter is added on top — so those two count 1¼ times. Some editions drop the extra quarter; Satya does not, and says so.',
    'A graha yuddha (two starry planets within one degree) is named but not scored: 27.20 fixes what a war does to the winner and loser but not how the winner is decided, and the commentaries disagree.',
    'Cheshta Bala for the Sun is his Ayana Bala and for the Moon her Paksha Bala (27.18). Both are already inside Kala Bala, as the text intends; Satya keeps them rather than zeroing them, so totals here run higher than software that excludes them.',
    'Drishti is the sign-based Parashari table of 26.1-4 (¼ on the 3rd and 10th, ½ on the 5th and 9th, ¾ on the 4th and 8th, full on the 7th, with the special full aspects of Saturn, Mars and Jupiter). The degree-exact sphuta drishti of 26.6-12 is not used because the surviving recensions of that passage disagree with each other.',
    'Shadbala is defined for the seven grahas from the Sun to Saturn. Rahu and Ketu have no motion and no drishti in this scheme, so they are absent — not forgotten.'
  ];

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  /** Shorter arc between two longitudes, in degrees (0..180). */
  function arc(a, b) {
    const d = mod(a - b, 360);
    return d > 180 ? 360 - d : d;
  }

  // ---------------------------------------------------------------- sthana bala

  /** Uchcha Bala: 60 virupas at deep exaltation, 0 at deep debilitation. */
  function uchchaBal(name, longitude) {
    return arc(longitude, DEBIL[name]) / 3;
  }

  /** Composite (natural + temporary) friendship, read from the rasi chart. */
  function compositeRelation(name, other, signs) {
    if (other === name) return 'own';
    const nat = NATURAL[name];
    const natRel = nat.friends.includes(other) ? 'friend' : nat.enemies.includes(other) ? 'enemy' : 'neutral';
    const h = mod(signs[other] - signs[name], 12) + 1;
    const tempFriend = [2, 3, 4, 10, 11, 12].includes(h);
    if (natRel === 'friend') return tempFriend ? 'adhimitra' : 'sama';
    if (natRel === 'neutral') return tempFriend ? 'mitra' : 'shatru';
    return tempFriend ? 'sama' : 'adhishatru';
  }

  /** Moolatrikona check for D1 only — a varga sign has no degrees. */
  function moolatrikona(name, longitude) {
    const mt = MOOLATRIKONA[name];
    const sign = Math.floor(mod(longitude, 360) / 30);
    const deg = mod(longitude, 30);
    return sign === mt.sign && deg >= mt.from && deg < mt.to;
  }

  /**
   * Saptavargaja Bala: dignity across D1, D2, D3, D7, D9, D12 and D30.
   * @param {string} name
   * @param {number} longitude sidereal
   * @param {object} signs map planet -> rasi sign index (for temporary friendship)
   */
  function saptavargajaBal(name, longitude, signs) {
    const rows = [];
    let total = 0;
    for (const key of SAPTAVARGA) {
      const v = V.vargaPosition(longitude, key);
      let label;
      if (OWN[name].includes(v.sign)) {
        label = (key === 'D1' && moolatrikona(name, longitude)) ? 'moolatrikona' : 'own';
      } else {
        label = compositeRelation(name, V.SIGN_LORD[v.sign], signs);
      }
      const value = CLASS_VALUE[label];
      total += value;
      rows.push({ varga: key, sign: v.sign, signName: v.signName, lord: V.SIGN_LORD[v.sign], relation: label, value });
    }
    return { value: total, rows };
  }

  /** Ojayugma Bala: 15 for the right parity in the rasi, 15 more in the navamsa. */
  function ojayugmaBal(name, rasiSign, navamsaSign) {
    const wantsEven = name === 'Moon' || name === 'Venus';
    const good = s => (wantsEven ? s % 2 === 1 : s % 2 === 0);
    const rasi = good(rasiSign) ? 15 : 0;
    const nav = good(navamsaSign) ? 15 : 0;
    return { value: rasi + nav, rasi, navamsa: nav, wants: wantsEven ? 'even' : 'odd' };
  }

  /** Kendradi Bala: kendra 60, panaphara 30, apoklima 15. */
  function kendradiBal(house) {
    const h = mod(house - 1, 12) + 1;
    if ([1, 4, 7, 10].includes(h)) return 60;
    if ([2, 5, 8, 11].includes(h)) return 30;
    return 15;
  }

  /** Drekkana Bala: 15 when the decanate matches the planet's group. */
  function drekkanaBal(name, degreeInSign) {
    const part = Math.min(2, Math.floor(mod(degreeInSign, 30) / 10));
    const groupOf = ['male', 'female', 'neuter'][part];
    return { value: DREKKANA_GROUP[name] === groupOf ? 15 : 0, part: part + 1, group: groupOf };
  }

  // ------------------------------------------------------------------ dig bala

  /** Dig Bala: 60 exactly opposite the planet's powerless point (BPHS 27.7). */
  function digBal(name, longitude, ascendant) {
    const zero = mod(ascendant + DIG_ZERO[name], 360);
    return arc(longitude, zero) / 3;
  }

  // ----------------------------------------------------------------- kala bala

  /** Nathonnata Bala, BPHS 27.8-9, from apparent solar midnight. */
  function nathonnataBal(name, birthMinutes, solarNoonMinutes) {
    if (name === 'Mercury') return { value: 60, nata: null, unnata: null, mercuryFull: true };
    const solarMidnight = mod(solarNoonMinutes + 720, 1440);
    let d = Math.abs(mod(birthMinutes, 1440) - solarMidnight);
    d = Math.min(d, 1440 - d, 720);
    const nata = (720 - d) / 12;          // 60 at midnight, 0 at noon
    const nightStrong = ['Moon', 'Mars', 'Saturn'].includes(name);
    return { value: nightStrong ? nata : 60 - nata, nata, unnata: 60 - nata, mercuryFull: false };
  }

  /** Paksha Bala, BPHS 27.10-11: benefics grow with the Moon, malefics with the dark. */
  function pakshaBal(name, elongation, waxing) {
    const beneficValue = elongation / 3;
    const isBenefic = BENEFICS.includes(name) || (name === 'Moon' && waxing);
    return { value: isBenefic ? beneficValue : 60 - beneficValue, benefic: isBenefic };
  }

  /** Tribhaga Bala, BPHS 27.12: Jupiter always, everyone else in their third. */
  function tribhagaBal(name, third, isDay) {
    if (name === 'Jupiter') return 60;
    const dayLords = ['Mercury', 'Sun', 'Saturn'];
    const nightLords = ['Moon', 'Venus', 'Mars'];
    const lords = isDay ? dayLords : nightLords;
    return lords[third] === name ? 60 : 0;
  }

  /** Ayana Bala, BPHS 27.15-17 with Santanam's simplification: (23°27′ ± δ) × 1.2793. */
  function ayanaBal(name, declination) {
    const d = clamp(declination, -23.45, 23.45);
    let k;
    if (name === 'Mercury') k = 23.45 + Math.abs(d);
    else if (name === 'Moon' || name === 'Saturn') k = 23.45 - d;
    else k = 23.45 + d;
    const base = clamp(k, 0, 46.9) * (60 / 46.9);
    return { value: name === 'Sun' ? base * 2 : base, base, doubled: name === 'Sun', kranti: d };
  }

  /** Ecliptic → equatorial declination. */
  function declination(tropicalLongitude, latitude) {
    const T = 0;
    const eps = 23.4392911 - 0.0130042 * T;
    const D = Math.PI / 180;
    const s = Math.sin(latitude * D) * Math.cos(eps * D)
      + Math.cos(latitude * D) * Math.sin(eps * D) * Math.sin(tropicalLongitude * D);
    return Math.asin(clamp(s, -1, 1)) / D;
  }

  // --------------------------------------------------------------- cheshta bala

  function meanLongitude(jd, base, rate) {
    const T = E.julianCenturies(jd);
    return mod(base + rate * T, 360);
  }

  /**
   * Cheshta Bala from the cheshta kendra (BPHS 27.24-25): the seeghrochcha minus
   * the mean of the mean and true longitudes, over three.
   */
  function cheshtaBal(name, jd, trueLongitude, ayanamsaSystem) {
    const ay = E.ayanamsa(jd, ayanamsaSystem);
    const meanSun = mod(meanLongitude(jd, MEAN_SUN[0], MEAN_SUN[1]) - ay, 360);
    const el = MEAN_HELIO[name];
    const meanHelio = mod(meanLongitude(jd, el[0], el[1]) - ay, 360);
    const outer = ['Mars', 'Jupiter', 'Saturn'].includes(name);
    const seeghra = outer ? meanSun : meanHelio;
    const meanGeo = outer ? meanHelio : meanSun;
    const kendra = arc(seeghra, (meanGeo + trueLongitude) / 2);
    return { value: kendra / 3, kendra, seeghra, meanGeo };
  }

  // ------------------------------------------------------------------ drik bala

  /** Sign-based Parashari drishti, BPHS 26.1-4, in virupas (0..60). */
  function drishtiValue(aspector, fromSign, toSign) {
    const h = mod(toSign - fromSign, 12) + 1;
    const general = { 3: 15, 4: 45, 5: 30, 7: 60, 8: 45, 9: 30, 10: 15 };
    let v = general[h] || 0;
    if (aspector === 'Saturn' && (h === 3 || h === 10)) v = 60;
    if (aspector === 'Mars' && (h === 4 || h === 8)) v = 60;
    if (aspector === 'Jupiter' && (h === 5 || h === 9)) v = 60;
    return v;
  }

  /** Drik Bala, BPHS 27.19. */
  function drikBal(name, signs, waxing) {
    let quarter = 0;
    let whole = 0;
    const rows = [];
    for (const other of PLANETS7) {
      if (other === name) continue;
      const dr = drishtiValue(other, signs[other], signs[name]);
      if (!dr) continue;
      const benefic = BENEFICS.includes(other) || (other === 'Moon' && waxing);
      quarter += (benefic ? dr : -dr) / 4;
      if (other === 'Mercury' || other === 'Jupiter') whole += dr;
      rows.push({ from: other, drishti: dr, benefic });
    }
    return { value: quarter + whole, quarter, whole, rows };
  }

  // ----------------------------------------------------------- chart-wide inputs

  function prevDate(dateStr) {
    const ms = Date.parse(dateStr + 'T00:00:00Z') - 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }

  function weekdayOf(dateStr) {
    return new Date(dateStr + 'T12:00:00Z').getUTCDay();
  }

  function siderealSunSign(jd, ay) {
    return Math.floor(mod(E.sunLongitude(jd) - E.ayanamsa(jd, ay), 360) / 30);
  }

  /**
   * The instant the Sun last entered `targetSign` at or before jdEnd.
   * Scans backwards for a one-day window where the sign flips *into* the target,
   * then bisects that window — so a birth anywhere inside a solar month still
   * resolves to the month's true start, not to "yesterday".
   */
  function lastIngress(jdEnd, targetSign, ay, maxDays) {
    for (let d = 1; d <= maxDays; d++) {
      const lo = jdEnd - d, hi = lo + 1;
      if (siderealSunSign(hi, ay) !== targetSign) continue;
      if (siderealSunSign(lo, ay) === targetSign) continue;
      let a = lo, b = hi;
      for (let i = 0; i < 44; i++) {
        const mid = (a + b) / 2;
        if (siderealSunSign(mid, ay) === targetSign) b = mid; else a = mid;
      }
      return b;
    }
    return null;
  }

  /**
   * Full Shadbala for a chart.
   * @param {object} chart output of Ephemeris.buildChart
   */
  function compute(chart) {
    const p = chart.profile || {};
    const ay = chart.ayanamsaSystem || p.ayanamsa || 'Lahiri';
    const lat = Number(p.latitude), lon = Number(p.longitude), off = Number(p.utcOffsetMinutes) || 0;
    const localDate = (p.birthDateTime || '').slice(0, 10);
    const birthMin = (Number((p.birthDateTime || '').slice(11, 13)) || 0) * 60
      + (Number((p.birthDateTime || '').slice(14, 16)) || 0);

    const today = P.panchangDay(localDate, lat, lon, off, ay, null);
    const beforeSunrise = today.sunriseMin != null && birthMin < today.sunriseMin;
    const day = beforeSunrise ? P.panchangDay(prevDate(localDate), lat, lon, off, ay, null) : today;
    const birthAbs = birthMin + (beforeSunrise ? 1440 : 0);

    // ---- temporal context (sunrise, thirds, weekday, hora, month, year)
    const sunriseMin = day.sunriseMin, sunsetMin = day.sunsetMin, nextSunriseMin = day.nextSunriseMin;
    const polar = sunriseMin == null || sunsetMin == null;
    const noonMinutes = E.sunTimes(E.julianDay(E.toUtcMs((beforeSunrise ? prevDate(localDate) : localDate) + 'T12:00', off)),
      lat, lon, off).noon;
    const isDay = polar ? (birthMin >= 360 && birthMin < 1080) : (birthAbs >= sunriseMin && birthAbs < sunsetMin);
    let third = 0;
    if (polar) third = clamp(Math.floor(((birthMin + 1440 - 360) % 1440) / 240), 0, 2);
    else if (isDay) third = clamp(Math.floor(3 * (birthAbs - sunriseMin) / (sunsetMin - sunriseMin)), 0, 2);
    else {
      const nightStart = birthAbs >= sunsetMin ? sunsetMin : (day.sunriseMin != null ? day.sunriseMin : 1080);
      const nightEnd = nextSunriseMin != null ? nextSunriseMin : nightStart + 720;
      third = clamp(Math.floor(3 * (birthAbs - nightStart) / Math.max(1, nightEnd - nightStart)), 0, 2);
    }

    // Dina lord: the Hindu day runs sunrise to sunrise.
    const birthWeekday = beforeSunrise ? mod(weekdayOf(localDate) - 1, 7) : weekdayOf(localDate);
    const dinaLord = P.WEEKDAY_LORD[birthWeekday];

    // Hora lord: the planetary hour containing the birth moment.
    let horaLord = null;
    if (day.hora && day.hora.list) {
      const hit = day.hora.list.find(h => birthAbs >= h.startMin && birthAbs < h.endMin);
      if (hit) horaLord = hit.lord;
    }
    if (!horaLord) {
      const order = P.HORA_ORDER;
      const startIdx = order.indexOf(dinaLord);
      horaLord = order[mod(startIdx + Math.floor(((birthMin % 1440) + 1440) / 60), 7)];
    }

    const sunSignNow = siderealSunSign(chart.jd, ay);
    const masaJd = lastIngress(chart.jd, sunSignNow, ay, 40);
    const varshaJd = lastIngress(chart.jd, 0, ay, 400);
    const weekdayOfJd = jd => {
      const ms = (jd - 2440587.5) * 86400000 + off * 60000;
      return new Date(ms).getUTCDay();
    };
    const masaLord = masaJd == null ? null : P.WEEKDAY_LORD[weekdayOfJd(masaJd)];
    const varshaLord = varshaJd == null ? null : P.WEEKDAY_LORD[weekdayOfJd(varshaJd)];

    const lordPoints = {
      varsha: { lord: varshaLord, value: 15 },
      masa: { lord: masaLord, value: 30 },
      dina: { lord: dinaLord, value: 45 },
      hora: { lord: horaLord, value: 60 }
    };
    const lordTotal = name => Object.values(lordPoints).reduce((s, x) => s + (x.lord === name ? x.value : 0), 0);

    // ---- lunar phase
    const sunLon = chart.byName.Sun.longitude, moonLon = chart.byName.Moon.longitude;
    const elongation = arc(moonLon, sunLon);      // 0..180
    const waxing = mod(moonLon - sunLon, 360) < 180;

    // ---- signs, vargas, declinations
    const signs = {};
    PLANETS7.forEach(n => { signs[n] = Math.floor(chart.byName[n].longitude / 30); });

    const ayanaRows = {};
    for (const n of PLANETS7) {
      let lam, beta;
      if (n === 'Sun') { lam = E.sunLongitude(chart.jd); beta = 0; }
      else if (n === 'Moon') { const m = E.precise.moonPosition(chart.jd); lam = m.lon; beta = m.lat; }
      else { const g = E.planetGeocentricPosition(n, chart.jd); lam = g.lon; beta = g.lat; }
      const D = Math.PI / 180;
      const eps = 23.4392911;
      const sinDec = Math.sin(beta * D) * Math.cos(eps * D)
        + Math.cos(beta * D) * Math.sin(eps * D) * Math.sin(lam * D);
      ayanaRows[n] = Math.asin(clamp(sinDec, -1, 1)) / D;
    }

    // ---- planetary war (named, not scored)
    const wars = [];
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        const a = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'][i];
        const b = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'][j];
        const gap = arc(chart.byName[a].longitude, chart.byName[b].longitude);
        if (gap <= 1) wars.push({ a, b, gap: Number(gap.toFixed(3)) });
      }
    }

    // ---- per-planet assembly
    const planets = PLANETS7.map(name => {
      const pl = chart.byName[name];
      const lonP = pl.longitude;

      const uchcha = uchchaBal(name, lonP);
      const saptavargaja = saptavargajaBal(name, lonP, signs);
      const navamsaSign = V.vargaPosition(lonP, 'D9').sign;
      const ojayugma = ojayugmaBal(name, signs[name], navamsaSign);
      const house = mod(signs[name] - chart.ascendantSign, 12) + 1;
      const kendradi = kendradiBal(house);
      const drekkana = drekkanaBal(name, pl.degreeInSign);
      const sthana = uchcha + saptavargaja.value + ojayugma.value + kendradi + drekkana.value;

      const dig = digBal(name, lonP, chart.ascendant);

      const nathonnata = nathonnataBal(name, birthMin, noonMinutes);
      const paksha = pakshaBal(name, elongation, waxing);
      const tribhaga = tribhagaBal(name, third, isDay);
      const ayana = ayanaBal(name, ayanaRows[name]);
      const lords = lordTotal(name);
      const kala = nathonnata.value + paksha.value + tribhaga + lords + ayana.value;

      // BPHS 27.18: the Sun's cheshta IS his ayana bala and the Moon's IS her
      // paksha bala — both already counted inside Kala Bala. Satya reports the
      // figure and keeps it out of the total, so nothing is counted twice.
      const cheshtaReported = name === 'Sun' ? ayana.value
        : name === 'Moon' ? paksha.value
          : cheshtaBal(name, chart.jd, lonP, ay).value;
      const cheshta = (name === 'Sun' || name === 'Moon') ? 0 : cheshtaReported;

      const naisargika = NAISARGIKA[name];
      const drik = drikBal(name, signs, waxing);

      const total = sthana + dig + kala + cheshta + naisargika + drik.value;
      const required = REQUIRED[name];
      const ratio = total / required;

      return {
        name, deva: DEVA[name], house,
        total, rupas: total / 60, required, requiredRupas: required / 60, ratio,
        components: {
          sthana: {
            total: sthana, uchcha, saptavargaja: saptavargaja.value, saptavargajaRows: saptavargaja.rows,
            ojayugma: ojayugma.value, ojayugmaDetail: ojayugma, kendradi, drekkana: drekkana.value, drekkanaDetail: drekkana
          },
          dig,
          kala: {
            total: kala, nathonnata: nathonnata.value, paksha: paksha.value, tribhaga,
            lordTotal: lords, lords: lordPoints, ayana: ayana.value, ayanaDetail: ayana, yuddha: 0
          },
          cheshta, cheshtaReported,
          naisargika,
          drik: drik.value, drikDetail: drik
        }
      };
    });

    const ranked = planets.slice().sort((a, b) => b.ratio - a.ratio);
    ranked.forEach((p, i) => { p.rank = i + 1; });

    const signature = planets.map(p => `${p.name}:${p.total.toFixed(3)}`).join('|')
      + `|${elongation.toFixed(4)}|${third}|${isDay}|${horaLord}|${dinaLord}|${masaLord}|${varshaLord}`;

    return {
      planets,
      ranked,
      strongest: ranked[0],
      weakest: ranked[ranked.length - 1],
      clearMinimum: planets.filter(p => p.total >= p.required).map(p => p.name),
      belowMinimum: planets.filter(p => p.total < p.required).map(p => p.name),
      context: {
        localDate, birthMin, sunrise: sunriseMin == null ? null : P.toClock(sunriseMin),
        sunset: sunsetMin == null ? null : P.toClock(sunsetMin),
        isDay, third, thirdLords: isDay ? ['Mercury', 'Sun', 'Saturn'] : ['Moon', 'Venus', 'Mars'],
        thirdLord: tribhagaLord(third, isDay),
        elongation, waxing, paksha: waxing ? 'Shukla' : 'Krishna',
        weekday: P.WEEKDAYS[birthWeekday], dinaLord, horaLord, masaLord, varshaLord,
        masaStart: masaJd == null ? null : new Date((masaJd - 2440587.5) * 86400000 + off * 60000).toISOString().slice(0, 10),
        varshaStart: varshaJd == null ? null : new Date((varshaJd - 2440587.5) * 86400000 + off * 60000).toISOString().slice(0, 10),
        polar
      },
      wars,
      notes: NOTES,
      determinismHash: hash(signature)
    };
  }

  function tribhagaLord(third, isDay) {
    return (isDay ? ['Mercury', 'Sun', 'Saturn'] : ['Moon', 'Venus', 'Mars'])[third] || null;
  }

  return {
    PLANETS7, DEVA, NAISARGIKA, REQUIRED, EXALT, DEBIL, OWN, MOOLATRIKONA, DIG_ZERO,
    SAPTAVARGA, CLASS_VALUE, NOTES,
    uchchaBal, digBal, kendradiBal, drekkanaBal, ojayugmaBal, saptavargajaBal,
    pakshaBal, tribhagaBal, ayanaBal, nathonnataBal, drishtiValue, drikBal,
    cheshtaBal, declination, compositeRelation, compute, hash
  };
});
