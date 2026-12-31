/* Satya · दशा एवं उप-भाग · Vimshottari depth, Yogini dasha and KP sub-lords (UMD, pure)
 *
 * Most apps show mahadasha/antardasha and hide the rest behind a paywall.
 * Here the full five levels of Vimshottari are arithmetic from the birth Moon,
 * plus the classical 36-year Yogini cycle and the KP sub-lord chain.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(ephemeris);
  if (isNode) module.exports = api;
  else root.SatyaDasha = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const ORDER = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
  const YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
  const TOTAL = 120;
  const MS_YEAR = 365.25 * 86400000;
  const NAK_SPAN = 360 / 27;

  const YOGINI = [
    { name: 'Mangala', deva: 'मंगला', years: 1, lord: 'Moon' },
    { name: 'Pingala', deva: 'पिंगला', years: 2, lord: 'Sun' },
    { name: 'Dhanya', deva: 'धन्या', years: 3, lord: 'Jupiter' },
    { name: 'Bhramari', deva: 'भ्रामरी', years: 4, lord: 'Mars' },
    { name: 'Bhadrika', deva: 'भद्रिका', years: 5, lord: 'Mercury' },
    { name: 'Ulka', deva: 'उल्का', years: 6, lord: 'Saturn' },
    { name: 'Siddha', deva: 'सिद्धा', years: 7, lord: 'Venus' },
    { name: 'Sankata', deva: 'संकटा', years: 8, lord: 'Rahu' }
  ];

  /** Proportional sub-periods of one period: each lord gets its Vimshottari share. */
  function subPeriods(startLord, start, end) {
    const span = end - start;
    const i0 = ORDER.indexOf(startLord);
    let cursor = start;
    return ORDER.map((_, j) => {
      const lord = ORDER[(i0 + j) % ORDER.length];
      const len = span * YEARS[lord] / TOTAL;
      const s = cursor;
      cursor += len;
      return { lord, start: s, end: cursor };
    });
  }

  /** Absolute start of the first (partial) mahadasha. */
  function birthTimeline(moonLon, birthUtcMs) {
    const idx = Math.floor(moonLon / NAK_SPAN) % 27;
    const lord = E.NAKSHATRAS[idx][1];
    const into = moonLon - idx * NAK_SPAN;
    const firstYears = YEARS[lord] * (1 - into / NAK_SPAN);
    return { nakIndex: idx, nakName: E.NAKSHATRAS[idx][0], lord, firstYears, birthUtcMs };
  }

  /** Mahadasha containing (or following) utcMs. */
  function mahadashaAt(timeline, utcMs) {
    let cursor = timeline.birthUtcMs;
    let lord = timeline.lord;
    let years = timeline.firstYears;
    for (let i = 0; i < 40; i++) {
      const end = cursor + years * MS_YEAR;
      if (utcMs < end || i === 39) return { lord, start: cursor, end, years };
      cursor = end;
      lord = ORDER[(ORDER.indexOf(lord) + 1) % ORDER.length];
      years = YEARS[lord];
    }
    return null;
  }

  const LEVELS = ['maha', 'antar', 'pratyantar', 'sookshma', 'prana'];
  const LEVEL_DEVA = { maha: 'महादशा', antar: 'अंतर्दशा', pratyantar: 'प्रत्यंतर', sookshma: 'सूक्ष्म', prana: 'प्राण' };

  /**
   * Five levels of Vimshottari at a moment, with end dates — the depth that is
   * usually sold as an "advanced report".
   */
  function vimshottariAt(profile, utcMs) {
    const chart = E.buildChart(profile);
    const moon = chart.byName.Moon.longitude;
    const timeline = birthTimeline(moon, chart.utcMs);
    const maha = mahadashaAt(timeline, utcMs);
    const chain = [];
    let period = maha;
    for (let level = 0; level < LEVELS.length; level++) {
      const sub = level === 0
        ? { lord: period.lord, start: period.start, end: period.end }
        : subPeriods(chain[level - 1].lord, chain[level - 1].start, chain[level - 1].end)
            .find(p => utcMs >= p.start && utcMs < p.end)
          || subPeriods(chain[level - 1].lord, chain[level - 1].start, chain[level - 1].end).slice(-1)[0];
      chain.push({
        level: LEVELS[level],
        deva: LEVEL_DEVA[LEVELS[level]],
        lord: sub.lord,
        start: sub.start,
        end: sub.end,
        days: Math.round((sub.end - sub.start) / 86400000 * 10) / 10
      });
    }
    return {
      birthNakshatra: timeline.nakName,
      lordAtBirth: timeline.lord,
      balanceYears: Math.round(timeline.firstYears * 1000) / 1000,
      chain,
      path: chain.map(c => c.lord).join(' › '),
      upto: chain[chain.length - 1].end,
      age100: chain.every(c => c.start >= chart.utcMs) ? false : true,
      determinismHash: hash(JSON.stringify({ moon: Math.round(moon * 1e6), at: Math.floor(utcMs / 86400000), chain: chain.map(c => c.lord) }))
    };
  }

  /** Next N periods at a level — used for an "upcoming" list. */
  function upcoming(profile, level, utcMs, count) {
    const chart = E.buildChart(profile);
    const timeline = birthTimeline(chart.byName.Moon.longitude, chart.utcMs);
    const out = [];
    let at = utcMs;
    const wanted = LEVELS.indexOf(level);
    for (let i = 0; i < (count || 4); i++) {
      const found = vimshottariAt(profile, at);
      const node = found.chain[wanted];
      if (!node) break;
      out.push(node);
      at = node.end + 1000;
    }
    return out;
  }

  /**
   * Yogini dasha: 36-year cycle of eight yoginis.
   * Start index = (nakshatra number + 3) mod 8, remainder 1 → Mangala … 0 → Sankata.
   */
  function yogini(profile, utcMs) {
    const chart = E.buildChart(profile);
    const lon = chart.byName.Moon.longitude;
    const idx = Math.floor(lon / NAK_SPAN) % 27;          // 0-based
    const nakNumber = idx + 1;                            // 1-based
    let rem = (nakNumber + 3) % 8;                        // 1..8, 0 → 8
    const startIdx = rem === 0 ? 7 : rem - 1;
    const into = lon - idx * NAK_SPAN;
    const first = YOGINI[startIdx];
    const elapsedYears = first.years * (into / NAK_SPAN);
    let cursor = chart.utcMs - elapsedYears * MS_YEAR;
    const periods = [];
    for (let i = 0; i < 16; i++) {
      const y = YOGINI[(startIdx + i) % 8];
      const end = cursor + y.years * MS_YEAR;
      periods.push({ name: y.name, deva: y.deva, lord: y.lord, years: y.years, start: cursor, end });
      cursor = end;
    }
    const now = periods.find(p => utcMs >= p.start && utcMs < p.end) || periods[periods.length - 1];
    return {
      current: now,
      periods: periods.filter(p => p.end > utcMs).slice(0, 6),
      balanceYears: Math.round((periods[0].end - chart.utcMs) / MS_YEAR * 1000) / 1000,
      note: 'Yogini dasha is a 36-year cycle popular in eastern India. It is a second opinion, not a replacement for Vimshottari.'
    };
  }

  /* ---------------- KP sub-lords ---------------- */
  /**
   * KP divides each nakshatra by Vimshottari proportions. The resulting
   * star-lord → sub-lord → sub-sub-lord chain is what KP readers actually use.
   */
  function kpChain(longitude) {
    const lon = ((longitude % 360) + 360) % 360;
    const idx = Math.floor(lon / NAK_SPAN) % 27;
    const star = E.NAKSHATRAS[idx][1];
    const base = idx * NAK_SPAN;
    let start = base;
    let span = NAK_SPAN;
    const chain = [{ level: 'star', lord: star, start, end: base + span }];
    let lord = star;
    let s = base;
    for (let i = 0; i < 3; i++) {
      const i0 = ORDER.indexOf(lord);
      let cursor = s;
      let found = null;
      for (let j = 0; j < 9; j++) {
        const l = ORDER[(i0 + j) % 9];
        const len = span * YEARS[l] / TOTAL;
        const e = cursor + len;
        if (lon < e || j === 8) { found = { level: ['sub', 'sub-sub', 'sub-sub-sub'][i], lord: l, start: cursor, end: e }; break; }
        cursor = e;
      }
      chain.push(found);
      span = found.end - found.start;
      lord = found.lord;
      s = found.start;
    }
    return {
      longitude: Math.round(lon * 1e5) / 1e5,
      nakshatra: E.NAKSHATRAS[idx][0],
      pada: Math.floor((lon - base) / (NAK_SPAN / 4)) + 1,
      chain,
      path: chain.map(c => c.lord).join(' › ')
    };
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
    ORDER, YEARS, YOGINI, LEVELS, LEVEL_DEVA,
    birthTimeline, mahadashaAt, subPeriods, vimshottariAt, upcoming, yogini, kpChain, hash
  };
});
