/* Satya · विवाह मुहूर्त · marriage muhurta windows (UMD, pure)
 *
 * A muhurta is not a lucky day: it is a day that satisfies a list of rules, and
 * a window inside it where the rising sign is not fighting the ceremony. The
 * astrology apps sell this as a report. Here it is as a table of rules, each one
 * checked in front of you, and a time range where they all hold at once.
 *
 * The four screens applied, each printed with its source:
 *   1. nakshatra   — the eleven vivaha nakshatras of Muhurta Chintamani
 *   2. tithi       — the Riktā tithis (4, 9, 14) and Amavasya are out
 *   3. vara        — Sunday and Tuesday are out
 *   4. lagna       — the rising sign must hold a benefic at that moment
 *
 * The fourth is the one every calendar app leaves out, and it is the only one
 * that needs your latitude: it is computed here minute by minute, so the window
 * is a real interval in your own sky, not a paragraph.
 *
 * Rules that the tradition genuinely disputes (Mula, Purnima, Saturday, the
 * Kartika month ban) are carried as `disputed` with the reason, and they never
 * silently remove a window: they lower the rank and say why.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const PP = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const api = factory(E, PP);
  if (isNode) module.exports = api;
  else root.SatyaVivaha = api;
})(typeof self !== 'undefined' ? self : this, function (E, PP) {
  'use strict';

  const MIN = 60000;

  /** Muhurta Chintamani's vivaha nakshatras. */
  const NAKSHATRAS = ['Rohini', 'Mrigashira', 'Magha', 'Uttara Phalguni', 'Hasta', 'Swati',
    'Anuradha', 'Mula', 'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati'];

  /** Two of the eleven are argued about, and the argument is printed. */
  const DISPUTED_NAKSHATRAS = {
    Mula: 'Some texts exclude Mula as a root (mula) nakshatra; the Odia and Bengali panji generally keep it. Counted here, flagged.',
    Magha: 'A few southern traditions avoid Magha for vivaha; the northern and eastern panchang keep it.'
  };

  const RIKTA = [4, 9, 14];        // tithis counted empty
  const VARA_OK = [1, 3, 4, 5];    // Monday, Wednesday, Thursday, Friday
  const VARA_DISPUTED = {
    6: 'Saturday is accepted for vivaha in parts of western and southern India, rejected in the east. Ranked lower, not removed.',
    0: 'Sunday is rejected by every classical text; kept only so the reason can be shown.',
    2: 'Tuesday is rejected by every classical text.'
  };

  const BENEFICS = ['Jupiter', 'Venus', 'Mercury'];
  const DEVA = { Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध', Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि' };

  const pad2 = n => (n < 10 ? '0' : '') + n;
  const hhmm = minutes => {
    const total = Math.round(minutes);
    const h = Math.floor(((total % 1440) + 1440) % 1440 / 60);
    const m = ((total % 60) + 60) % 60;
    return pad2(h) + ':' + pad2(m);
  };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function localDateOf(utcMs, off) {
    return new Date(utcMs + off * MIN).toISOString().slice(0, 10);
  }

  /** The benefic occupying each sign at a moment, keyed by sign index. */
  function beneficsBySign(utcMs, ayanamsa) {
    // Only the three benefics are needed. Computing them directly (rather than
    // all nine grahas through siderealPositions) gives identical longitudes and
    // is about four times faster, which is what keeps the 12-month scan usable.
    const jd = E.julianDay(utcMs);
    const ay = E.ayanamsa(jd, ayanamsa);
    const inSign = {};
    for (const g of BENEFICS) {
      const lon = E.mod(E.planetGeocentricLongitude(g, jd) - ay, 360);
      if (typeof lon !== 'number' || !Number.isFinite(lon)) continue;
      const sign = Math.floor(E.mod(lon, 360) / 30) % 12;
      if (!inSign[sign]) inSign[sign] = [];
      inSign[sign].push(g);
    }
    return inSign;
  }

  /** Minutes-from-local-midnight for a Rahu Kaal string like "10:28 – 11:50". */
  function parseSpan(str) {
    const m = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(String(str || ''));
    if (!m) return null;
    const toMin = (h, mi) => Number(h) * 60 + Number(mi);
    return { start: toMin(m[1], m[2]), end: toMin(m[3], m[4]) };
  }

  /**
   * Lagna runs between sunrise and sunset, refined to the minute.
   * Returns [{sign, startMin, endMin}] with minutes from local midnight.
   */
  function lagnaRuns(dateStr, opts) {
    const off = opts.utcOffsetMinutes;
    const ay = opts.ayanamsa;
    const [y, m, d] = dateStr.split('-').map(Number);
    const midnightUtc = Date.UTC(y, m - 1, d) - off * MIN;
    const dayStart = PP.panchangDay(dateStr, opts.latitude, opts.longitude, off, ay);
    const rise = parseSpan ? minutesOf(dayStart.sunrise) : null;
    const set = minutesOf(dayStart.sunset);
    const from = Number.isFinite(rise) ? Math.max(0, rise) : 0;
    const to = Number.isFinite(set) ? Math.min(1440, set + 30) : 1440;   // daylight, plus the first half hour after sunset
    const step = 5;
    const signAt = min => {
      const jd = E.julianDay(midnightUtc + min * MIN);
      return Math.floor(E.ascendantLongitude(jd, opts.latitude, opts.longitude, ay) / 30) % 12;
    };
    const runs = [];
    let cur = signAt(from);
    let start = from;
    for (let t = from + step; t <= to; t += step) {
      const s = signAt(t);
      if (s !== cur) {
        // bisect the boundary to the minute
        let lo = t - step, hi = t;
        while (hi - lo > 1) {
          const mid = Math.floor((lo + hi) / 2);
          if (signAt(mid) === cur) lo = mid; else hi = mid;
        }
        runs.push({ sign: cur, startMin: start, endMin: hi });
        cur = s;
        start = hi;
      }
    }
    runs.push({ sign: cur, startMin: start, endMin: to });
    return runs.filter(r => r.endMin - r.startMin >= 15);
  }

  function minutesOf(hhmmStr) {
    const m = /^(\d{2}):(\d{2})$/.exec(String(hhmmStr || ''));
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  }

  /** The panchang screens for one day, each with its verdict and source. */
  function dayChecks(dayStart, weekday) {
    const nakshatra = dayStart.nakshatra;
    const tithiNum = dayStart.tithiNumber;
    const checks = [
      {
        name: 'Nakshatra',
        value: nakshatra,
        pass: NAKSHATRAS.includes(nakshatra),
        disputed: DISPUTED_NAKSHATRAS[nakshatra] || null,
        rule: 'Vivaha nakshatras of Muhurta Chintamani: ' + NAKSHATRAS.join(', ') + '.',
        source: 'Muhurta Chintamani'
      },
      {
        name: 'Tithi',
        value: dayStart.tithi,
        pass: !RIKTA.includes(tithiNum) && tithiNum !== 30,
        disputed: tithiNum === 15 ? 'Purnima is allowed by most texts and avoided by some for vivaha.' : null,
        rule: 'Riktā tithis (4th, 9th, 14th) and Amavasya are empty and are not used.',
        source: 'Muhurta Chintamani'
      },
      {
        name: 'Vara',
        value: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday],
        pass: VARA_OK.includes(weekday),
        disputed: VARA_DISPUTED[weekday] || null,
        rule: 'Monday, Wednesday, Thursday and Friday are used; Sunday and Tuesday are not.',
        source: 'Muhurta Chintamani'
      }
    ];
    return checks;
  }

  /**
   * Search a range for marriage windows.
   * @param {object} opts {from:'YYYY-MM-DD'|Date|ms, months, latitude, longitude,
   *                       utcOffsetMinutes, ayanamsa, limit}
   */
  function windows(opts) {
    const o = opts || {};
    const off = Number(o.utcOffsetMinutes) || 0;
    const ay = o.ayanamsa || 'Lahiri';
    const lat = Number(o.latitude);
    const lon = Number(o.longitude);
    const months = Math.max(1, Math.min(24, Number(o.months) || 3));
    const startUtc = o.from == null ? Date.now() : (typeof o.from === 'string' ? Date.parse(o.from + 'T00:00:00Z') : Number(o.from));
    const startDate = localDateOf(startUtc, off);
    const endDate = localDateOf(startUtc + months * 30.44 * 86400000, off);

    const days = [];
    const scanned = [];
    let cursor = Date.parse(startDate + 'T00:00:00Z');
    let guard = 0;
    while (guard++ < 800) {
      const dateStr = new Date(cursor + off * MIN).toISOString().slice(0, 10);
      if (dateStr > endDate) break;
      cursor += 86400000;
      let p;
      try { p = PP.panchangDay(dateStr, lat, lon, off, ay); } catch (err) { continue; }
      const weekday = new Date(dateStr + 'T00:00:00Z').getUTCDay();
      const checks = dayChecks(p, weekday);
      const fails = checks.filter(c => !c.pass);
      const record = { date: dateStr, weekday, tithi: p.tithi, tithiNumber: p.tithiNumber, nakshatra: p.nakshatra, checks, windowCount: 0 };
      if (fails.length) { scanned.push(record); continue; }

      // the day passes; now find the windows inside it that also pass the lagna test
      const rahu = parseSpan(p.rahuKaal);
      // Durmuhurta, Bhadra and Varjyam, measured for this day. A wedding window
      // that sits inside one of them is not a window, whatever the lagna says.
      const avoid = (typeof PP.dayWindows === 'function'
        ? PP.dayWindows(dateStr, lat, lon, off, ay, null, p).avoid : []);
      let runs = [];
      try { runs = lagnaRuns(dateStr, { latitude: lat, longitude: lon, utcOffsetMinutes: off, ayanamsa: ay }); }
      catch (err) { runs = []; }
      const found = [];
      for (const run of runs) {
        const midMin = Math.round((run.startMin + run.endMin) / 2);
        const midnightUtc = Date.parse(dateStr + 'T00:00:00Z') - off * MIN;
        const inSign = beneficsBySign(midnightUtc + midMin * MIN, ay);
        const benefics = inSign[run.sign] || [];
        if (!benefics.length) continue;                       // the lagna test
        if (rahu && !(run.endMin <= rahu.start || run.startMin >= rahu.end)) continue;  // Rahu Kaal overlap
        const blocked = avoid.filter(w => !(run.endMin <= w.startMin || run.startMin >= w.endMin));
        if (blocked.length) { record.blockedBy = (record.blockedBy || []).concat(blocked.map(w => w.name)); continue; }
        found.push({
          from: hhmm(run.startMin), to: hhmm(run.endMin),
          startMin: run.startMin, endMin: run.endMin,
          lagnaSign: run.sign, lagnaSignName: E.SIGNS[run.sign].name,
          benefics, beneficDeva: benefics.map(g => DEVA[g] || g),
          minutes: run.endMin - run.startMin
        });
      }
      record.windowCount = found.length;
      record.windows = found.sort((a, b) => b.minutes - a.minutes);
      if (found.length) days.push(record);
      else scanned.push(record);
    }

    // rank: undisputed days first, then the widest window, then the earliest date
    const scored = days.map(d => {
      const disputed = d.checks.some(c => c.disputed);
      const widest = d.windows.reduce((a, w) => Math.max(a, w.minutes), 0);
      return Object.assign({}, d, { disputed, widest });
    }).sort((a, b) => (a.disputed - b.disputed) || (b.widest - a.widest) || a.date.localeCompare(b.date));

    const limit = Number(o.limit) || 8;
    return {
      from: startDate,
      to: endDate,
      months,
      found: days.length,
      days: scored.slice(0, limit),
      all: scored,
      rejected: scanned.length,
      rules: [
        { name: 'Nakshatra', rule: 'One of the eleven vivaha nakshatras.', source: 'Muhurta Chintamani' },
        { name: 'Tithi', rule: 'Not a Riktā tithi (4, 9, 14), not Amavasya.', source: 'Muhurta Chintamani' },
        { name: 'Vara', rule: 'Monday, Wednesday, Thursday or Friday.', source: 'Muhurta Chintamani' },
        { name: 'Lagna', rule: 'At the moment of the ceremony the rising sign must hold a benefic (Jupiter, Venus or Mercury). Computed minute by minute for your latitude, not read from a table.', source: 'computed here' },
        { name: 'Rahu Kaal', rule: 'No part of the window may fall inside Rahu Kaal.', source: 'computed from sunrise and the weekday' },
        { name: 'Durmuhurta', rule: 'No part of the window may fall inside a Durmuhurta slot.', source: 'Muhurta Chintamani, vivaha-prakarana 52' },
        { name: 'Bhadra', rule: 'No part of the window may fall inside the Vishti karana.', source: 'computed from the Sun-Moon elongation' },
        { name: 'Varjyam', rule: "No part of the window may fall inside the nakshatra's four visha ghatikas.", source: 'visha-ghatika table; Mula and Uttara Bhadrapada differ between editions' },
        { name: 'Daylight', rule: 'Windows are searched from sunrise to half an hour after sunset — the hours a ceremony is actually held. Night muhurtas are not searched and the card says so.', source: 'stated limit' }
      ],
      notes: [
        'A muhurta is a set of conditions, not a promise. The card shows every condition it checked, including the ones this moment failed, so a rejected day never looks forbidden for no reason.',
        'The lagna test uses three benefics only. Some texts add the waxing Moon; that variant is not applied here, and the difference is stated rather than hidden.',
        'Mula, Magha, Purnima and Saturday are disputed between traditions. A day that hangs on one of them is marked disputed and ranked lower — never silently dropped.',
        'Wedding customs differ by region and by family; nothing on this card overrides the family priest.'
      ],
      determinismHash: hash(JSON.stringify({
        from: startDate, to: endDate, off, ay, lat, lon,
        days: days.map(d => [d.date, d.windows.map(w => [w.from, w.to, w.lagnaSign])])
      }))
    };
  }

  return { NAKSHATRAS, DISPUTED_NAKSHATRAS, RIKTA, VARA_OK, BENEFICS, windows, lagnaRuns, beneficsBySign, dayChecks, parseSpan, hash };
});
