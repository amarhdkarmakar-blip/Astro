/* Satya · उडु दशा · the nakshatra dashas beyond Vimshottari (UMD, pure)
 *
 * "Udu" means nakshatra. Every dasha counted from the Moon's lunar mansion is
 * an udu dasha, and Vimshottari — already in js/dasha.js — is the one every
 * chart gets. The tradition keeps a second family: *conditional* nakshatra
 * dashas, used only when the chart meets a specific birth condition.
 *
 * Satya computes the two the classical texts pair together, because they are
 * the two whose period tables are unambiguous:
 *
 *   Ashtottari    108 years, 8 grahas (no Ketu), reckoned from the birth
 *                 nakshatra's own group:
 *                 Sun Krittika/U.Phalguni/U.Ashadha · Moon Rohini/Hasta/Shravana
 *                 Mars Mrigashira/Chitra/Dhanishta · Mercury Ashlesha/Jyeshtha/Revati
 *                 Saturn Pushya/Anuradha/U.Bhadrapada · Jupiter Punarvasu/Vishakha/P.Bhadrapada
 *                 Rahu Ardra/Swati/Shatabhisha · Venus Bharani/P.Phalguni/P.Ashadha
 *                 (Ashwini, Magha and Mula are not in the scheme at all.)
 *                 years: Sun 6, Moon 15, Mars 8, Mercury 17, Saturn 10, Jupiter 19,
 *                 Rahu 12, Venus 21 = 108
 *
 *   Shodashottari 116 years, 8 grahas (no Rahu), counted from Pushya:
 *                 Sun 11, Mars 12, Jupiter 13, Saturn 14, Ketu 15, Moon 16,
 *                 Mercury 17, Venus 18 = 116
 *
 * Eligibility is genuinely disputed, so Satya evaluates the tests separately
 * and prints each one with ✓ or ✗ instead of collapsing them into a verdict
 * that pretends the tradition agrees:
 *
 *   Ashtottari     Rahu in a kendra or trikona from the lagna lord (with Rahu
 *                  in the lagna excepted), and birth by day in Krishna paksha
 *                  or by night in Shukla paksha.
 *   Shodashottari  Krishna paksha with the lagna in the Moon's hora, or
 *                  Shukla paksha with the lagna in the Sun's hora.
 *
 * Balance at birth is the usual proportional rule: the fraction of the birth
 * nakshatra still ahead of the Moon × that lord's years.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const V = isNode ? require('./vargas.js') : root.SatyaVargas;
  const api = factory(E, V);
  if (isNode) module.exports = api;
  else root.SatyaUdu = api;
})(typeof self !== 'undefined' ? self : this, function (E, V) {
  'use strict';

  const mod = (a, n) => ((a % n) + n) % n;
  const DAYS_PER_YEAR = 365.2425;
  const YEAR_MS = DAYS_PER_YEAR * 86400000;
  const NAK_SPAN = 360 / 27;   // 13°20'

  const ASHTOTTARI = {
    key: 'ashtottari', label: 'Ashtottari', deva: 'अष्टोत्तरी', total: 108, count: 8,
    order: ['Sun', 'Moon', 'Mars', 'Mercury', 'Saturn', 'Jupiter', 'Rahu', 'Venus'],
    years: { Sun: 6, Moon: 15, Mars: 8, Mercury: 17, Saturn: 10, Jupiter: 19, Rahu: 12, Venus: 21 },
    groups: {
      Sun: [2, 11, 20], Moon: [3, 12, 21], Mars: [4, 13, 22], Mercury: [8, 17, 26],
      Saturn: [7, 16, 25], Jupiter: [6, 15, 24], Rahu: [5, 14, 23], Venus: [1, 10, 19]
    },
    excludedNakshatras: [0, 9, 18]
  };

  const SHODASHOTTARI = {
    key: 'shodashottari', label: 'Shodashottari', deva: 'षोडशोत्तरी', total: 116, count: 8,
    order: ['Sun', 'Mars', 'Jupiter', 'Saturn', 'Ketu', 'Moon', 'Mercury', 'Venus'],
    years: { Sun: 11, Mars: 12, Jupiter: 13, Saturn: 14, Ketu: 15, Moon: 16, Mercury: 17, Venus: 18 },
    startNakshatra: 7   // Pushya
  };

  const DEVA = {
    Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };

  const NOTES = [
    'Vimshottari is the udu dasha every chart gets, and it is already shown above. These are the conditional nakshatra dashas: the tradition uses them as a cross-check, for specific purposes, not as a replacement.',
    'Ashtottari has two counting variants — Krittikadi and Ardradi — which start the reckoning from Krittika or from Ardra depending on Rahu’s relationship with the lagna lord. Satya starts from the lord of the birth nakshatra, which is what the group table above encodes, and names the variant rather than hiding it.',
    'Eligibility is disputed. Careful practitioners treat the positional rule and the day/night-and-paksha rule as alternatives, as cumulative, or as a primary with a confirmation; the fraction of charts that qualify varies by a factor of three depending on which reading is used. Every test is printed so you can apply your own reading.',
    'Period lengths and the balance at birth are not disputed: the balance is the unexpired fraction of the birth nakshatra × that lord’s years, exactly as in Vimshottari.'
  ];

  function nakshatraIndex(longitude) {
    return Math.floor(mod(longitude, 360) / NAK_SPAN) % 27;
  }

  /** Fraction of the birth nakshatra already traversed by the Moon. */
  function elapsedFraction(longitude) {
    const into = mod(longitude, 360) % NAK_SPAN;
    return into / NAK_SPAN;
  }

  /** Ashtottari lord for a nakshatra index (null for Ashwini, Magha, Mula). */
  function ashtottariLord(nakIndex) {
    for (const lord of ASHTOTTARI.order) {
      if (ASHTOTTARI.groups[lord].includes(nakIndex)) return lord;
    }
    return null;
  }

  /** Shodashottari lord for a nakshatra index, counted from Pushya. */
  function shodashottariLord(nakIndex) {
    const fromPushya = mod(nakIndex - SHODASHOTTARI.startNakshatra, 27) + 1;   // Pushya = 1
    return SHODASHOTTARI.order[(fromPushya - 1) % 8];
  }

  /** Mahadasha sequence from the birth balance onwards. */
  function buildPeriods(scheme, startLord, balanceYears, birthMs, nowMs) {
    const idx = scheme.order.indexOf(startLord);
    const list = [];
    let cursor = birthMs;
    const firstEnd = cursor + balanceYears * YEAR_MS;
    list.push({ lord: startLord, years: balanceYears, fullYears: scheme.years[startLord], balance: true, start: cursor, end: firstEnd });
    cursor = firstEnd;
    const horizon = birthMs + (scheme.total * 1.15) * YEAR_MS;
    for (let i = 1; i < 40 && cursor < horizon; i++) {
      const lord = scheme.order[(idx + i) % scheme.order.length];
      const end = cursor + scheme.years[lord] * YEAR_MS;
      list.push({ lord, years: scheme.years[lord], fullYears: scheme.years[lord], balance: false, start: cursor, end });
      cursor = end;
    }
    const maha = list.find(p => nowMs >= p.start && nowMs < p.end) || list[0];
    const antara = withAntara(scheme, maha, nowMs);
    return { list, current: { lord: maha.lord, start: maha.start, end: maha.end, antara } };
  }

  /** Antardasha inside the current mahadasha: proportional, starting with the maha lord. */
  function withAntara(scheme, maha, nowMs) {
    if (!maha) return null;
    const span = maha.end - maha.start;
    const idx = scheme.order.indexOf(maha.lord);
    let cursor = maha.start;
    let found = null;
    for (let i = 0; i < scheme.order.length; i++) {
      const lord = scheme.order[(idx + i) % scheme.order.length];
      const len = span * scheme.years[lord] / scheme.total;
      const seg = { lord, start: cursor, end: cursor + len };
      if (!found && nowMs >= seg.start && nowMs < seg.end) found = seg;
      cursor += len;
    }
    return found || { lord: maha.lord, start: maha.start, end: maha.end };
  }

  /** Day or night, and paksha, at the birth moment. */
  function birthContext(chart) {
    const p = chart.profile || {};
    const off = Number(p.utcOffsetMinutes) || 0;
    const date = (p.birthDateTime || '').slice(0, 10);
    const birthMin = (Number((p.birthDateTime || '').slice(11, 13)) || 0) * 60
      + (Number((p.birthDateTime || '').slice(14, 16)) || 0);
    const noonJd = E.julianDay(E.toUtcMs(date + 'T12:00', off));
    const times = E.sunTimes(noonJd, p.latitude, p.longitude, off);
    const isDay = times.sunrise == null || times.sunset == null
      ? (birthMin >= 360 && birthMin < 1080)
      : (birthMin >= times.sunrise && birthMin < times.sunset);
    const sun = chart.byName.Sun.longitude, moon = chart.byName.Moon.longitude;
    const waxing = mod(moon - sun, 360) < 180;
    return {
      isDay, paksha: waxing ? 'Shukla' : 'Krishna',
      sunrise: times.sunrise == null ? null : E.mod(times.sunrise, 1440),
      sunset: times.sunset == null ? null : E.mod(times.sunset, 1440),
      polar: times.polar || null
    };
  }

  function fmtDate(ms) { return new Date(ms).toISOString().slice(0, 10); }

  /** Ashtottari eligibility, tested item by item. */
  function ashtottariTests(chart, ctx) {
    const lagnaLordSign = chart.byName[chart.lagnaLord].sign;
    const rahuSign = chart.byName.Rahu.sign;
    const fromLagnaLord = mod(rahuSign - lagnaLordSign, 12) + 1;
    const rahuHouse = chart.byName.Rahu.house;
    const positional = [1, 4, 5, 7, 9, 10].includes(fromLagnaLord) && rahuHouse !== 1;
    const timeRule = (ctx.isDay && ctx.paksha === 'Krishna') || (!ctx.isDay && ctx.paksha === 'Shukla');
    return [
      {
        key: 'positional', met: positional,
        label: `Rahu in a kendra or trikona from the lagna lord`,
        detail: `Rahu is ${fromLagnaLord} from the lagna lord (${chart.lagnaLord})${rahuHouse === 1 ? ', but in the lagna, which is excepted' : ''}`
      },
      {
        key: 'time', met: timeRule,
        label: 'Day birth in Krishna paksha, or night birth in Shukla paksha',
        detail: `${ctx.isDay ? 'Day' : 'Night'} birth in ${ctx.paksha} paksha`
      }
    ];
  }

  /** Shodashottari eligibility, tested item by item. */
  function shodashottariTests(chart, ctx) {
    const d2 = V.vargaPosition(chart.ascendant, 'D2').sign;   // 3 Cancer (Moon), 4 Leo (Sun)
    const moonHora = d2 === 3, sunHora = d2 === 4;
    const first = ctx.paksha === 'Krishna' && moonHora;
    const second = ctx.paksha === 'Shukla' && sunHora;
    return [
      {
        key: 'krishna-moon-hora', met: first,
        label: 'Krishna paksha with the lagna in the Moon’s hora',
        detail: `${ctx.paksha} paksha, D2 lagna ${V.SIGN_NAMES[d2]} (${moonHora ? "Moon's" : sunHora ? "Sun's" : 'no planet’s'} hora)`
      },
      {
        key: 'shukla-sun-hora', met: second,
        label: 'Shukla paksha with the lagna in the Sun’s hora',
        detail: `${ctx.paksha} paksha, D2 lagna ${V.SIGN_NAMES[d2]} (${sunHora ? "Sun's" : moonHora ? "Moon's" : 'no planet’s'} hora)`
      }
    ];
  }

  function verdictOf(tests) {
    const met = tests.filter(t => t.met).length;
    if (met === tests.length) return { key: 'applies', label: 'applies', deva: 'लागू' };
    if (met > 0) return { key: 'partial', label: 'partly applies', deva: 'आंशिक' };
    return { key: 'no', label: 'does not apply', deva: 'अलागू' };
  }

  /**
   * Both conditional dashas for a chart.
   * @param {object} chart output of Ephemeris.buildChart
   * @param {number} [nowMs]
   */
  function compute(chart, nowMs) {
    const now = nowMs == null ? Date.now() : nowMs;
    const moonLon = chart.byName.Moon.longitude;
    const nakIndex = nakshatraIndex(moonLon);
    const elapsed = elapsedFraction(moonLon);
    const nakName = E.NAKSHATRAS[nakIndex][0];
    const ctx = birthContext(chart);

    // ---- Ashtottari
    const aLord = ashtottariLord(nakIndex);
    const aTests = ashtottariTests(chart, ctx);
    const aScheme = aLord ? Object.assign({}, ASHTOTTARI, { key: 'ashtottari' }) : null;
    let ashtottari;
    if (aLord) {
      const years = ASHTOTTARI.years[aLord];
      const balance = (1 - elapsed) * years;
      const built = buildPeriods(aScheme, aLord, balance, chart.utcMs, now);
      ashtottari = {
        key: 'ashtottari', label: 'Ashtottari', deva: 'अष्टोत्तरी', total: 108,
        startLord: aLord, startLordDeva: DEVA[aLord],
        balanceYears: balance, elapsed,
        tests: aTests, verdict: verdictOf(aTests),
        periods: built.list, current: built.current,
        note: `${nakName} is ${aLord}’s nakshatra in this scheme, so Ashtottari opens with ${aLord} and ${balance.toFixed(2)} of its ${years} years remain at birth.`
      };
    } else {
      ashtottari = {
        key: 'ashtottari', label: 'Ashtottari', deva: 'अष्टोत्तरी', total: 108,
        startLord: null, tests: aTests, verdict: verdictOf(aTests), periods: [], current: null,
        note: `${nakName} is one of the three nakshatras Ashtottari does not use (Ashwini, Magha, Mula), so the scheme cannot be cast from this Moon.`
      };
    }

    // ---- Shodashottari
    const sLord = shodashottariLord(nakIndex);
    const sTests = shodashottariTests(chart, ctx);
    const sYears = SHODASHOTTARI.years[sLord];
    const sBalance = (1 - elapsed) * sYears;
    const sBuilt = buildPeriods(SHODASHOTTARI, sLord, sBalance, chart.utcMs, now);
    const fromPushya = mod(nakIndex - SHODASHOTTARI.startNakshatra, 27) + 1;
    const shodashottari = {
      key: 'shodashottari', label: 'Shodashottari', deva: 'षोडशोत्तरी', total: 116,
      startLord: sLord, startLordDeva: DEVA[sLord],
      balanceYears: sBalance, elapsed,
      tests: sTests, verdict: verdictOf(sTests),
      periods: sBuilt.list, current: sBuilt.current,
      note: `${nakName} is the ${fromPushya}${fromPushya === 1 ? 'st' : fromPushya === 2 ? 'nd' : fromPushya === 3 ? 'rd' : 'th'} nakshatra counted from Pushya, which gives ${sLord}; ${sBalance.toFixed(2)} of its ${sYears} years remain at birth.`
    };

    const signature = [ashtottari.startLord, ashtottari.balanceYears.toFixed(6),
      shodashottari.startLord, shodashottari.balanceYears.toFixed(6),
      ashtottari.verdict.key, shodashottari.verdict.key].join('|');

    return {
      moonNakshatra: nakName,
      moonNakshatraIndex: nakIndex,
      moonElapsed: elapsed,
      context: ctx,
      ashtottari,
      shodashottari,
      defaultDasha: 'Vimshottari (shown above) — the udu dasha every chart gets',
      applicable: [ashtottari, shodashottari].filter(d => d.verdict.key === 'applies').map(d => d.label),
      notes: NOTES,
      fmtDate,
      determinismHash: hash(signature)
    };
  }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  return {
    ASHTOTTARI, SHODASHOTTARI, DEVA, NOTES,
    nakshatraIndex, elapsedFraction, ashtottariLord, shodashottariLord,
    buildPeriods, birthContext, ashtottariTests, shodashottariTests, verdictOf, compute, fmtDate
  };
});
