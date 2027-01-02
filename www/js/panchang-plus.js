/* Satya · पंचांग एवं मुहूर्त · full panchang + muhurta (UMD, pure)
 *
 * What a printed panchang actually contains, computed from the same engine:
 * tithi, vara, nakshatra, nitya yoga, karana — then the day's usable timing:
 * Choghadiya (day and night), planetary Hora, Gulika / Yamaganda / Rahu Kaal
 * and Abhijit. Every window is derived from *local* sunrise and sunset, so it is
 * right for the birth place, not for a generic Indian table.
 *
 * Sources for the weekday tables: Muhurta Chintamani / standard panchang
 * practice — Rahu 8,2,7,5,6,4,3 · Yamaganda 5,4,3,2,1,7,6 · Gulika 7,6,5,4,3,2,1
 * (Sunday first). Choghadiya day order Udveg→Char→Labh→Amrit→Kaal→Shubh→Rog
 * starting at 3×weekday mod 7; night order Shubh→Amrit→Char→Rog→Kaal→Labh→Udveg
 * starting at 2×weekday mod 7. Abhijit is the 8th of fifteen equal day parts.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(ephemeris);
  if (isNode) module.exports = api;
  else root.SatyaPanchang = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const WEEKDAY_DEVA = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
  const WEEKDAY_LORD = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

  /** Rahu Kaal / Yamaganda / Gulika: 1-based eighth of the daylight, Sunday first. */
  const RAHU = [8, 2, 7, 5, 6, 4, 3];
  const YAMAGANDA = [5, 4, 3, 2, 1, 7, 6];
  const GULIKA = [7, 6, 5, 4, 3, 2, 1];

  const DAY_CHOGHADIYA = ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'];
  const NIGHT_CHOGHADIYA = ['Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg'];
  const CHOGHADIYA_DEVA = {
    Udveg: 'उद्वेग', Char: 'चर', Labh: 'लाभ', Amrit: 'अमृत',
    Kaal: 'काल', Shubh: 'शुभ', Rog: 'रोग'
  };
  const CHOGHADIYA_LORD = {
    Udveg: 'Sun', Char: 'Venus', Labh: 'Mercury', Amrit: 'Moon',
    Kaal: 'Saturn', Shubh: 'Jupiter', Rog: 'Mars'
  };
  const CHOGHADIYA_QUALITY = {
    Amrit: 'best', Shubh: 'good', Labh: 'good', Char: 'neutral', Udveg: 'avoid', Kaal: 'avoid', Rog: 'avoid'
  };

  const HORA_ORDER = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon'];

  const YOGAS = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma',
    'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi',
    'Vyatipata', 'Variyan', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
    'Brahma', 'Indra', 'Vaidhriti'];
  const YOGA_DEVA = ['विष्कुम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा',
    'धृति', 'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि',
    'व्यतीपात', 'वरीयान', 'परिघ', 'शिव', 'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल',
    'ब्रह्म', 'इन्द्र', 'वैधृति'];

  const KARANAS = ['Kimstughna', 'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];
  const KARANA_FIXED = ['Shakuni', 'Chatushpada', 'Naga'];

  /** Karana for a 0-based index of the 60 half-tithis of a lunar month. */
  function karanaName(index) {
    return index === 0 ? 'Kimstughna'
      : index >= 57 ? KARANA_FIXED[index - 57]
        : KARANAS[1 + ((index - 1) % 7)];
  }

  const toClock = mins => {
    if (mins == null || !isFinite(mins)) return null;
    const m = Math.round(((mins % 1440) + 1440) % 1440);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };

  function windows(startMin, lengthMin, count, names, offset) {
    const step = lengthMin / count;
    return Array.from({ length: count }, (_, i) => {
      const s = startMin + i * step;
      return {
        index: i + 1,
        name: names[(offset + i) % names.length],
        startMin: s,
        endMin: s + step,
        start: toClock(s),
        end: toClock(s + step)
      };
    });
  }

  /**
   * The five limbs from a pair of sidereal longitudes.
   * Pure, so the rules can be tested without a date or a place.
   */
  function limbs(sun, moon) {
    const diff = E.mod(moon - sun, 360);
    const tithiIndex = Math.floor(diff / 12);                       // 0..29
    const paksha = tithiIndex < 15 ? 'Shukla' : 'Krishna';
    const tithiName = tithiIndex === 29 ? 'Amavasya'
      : tithiIndex === 14 ? 'Purnima'
      : E.TITHIS[tithiIndex % 15];
    const yogaIndex = Math.floor(E.mod(sun + moon, 360) / (360 / 27)) % 27;
    const karanaIndex = Math.floor(diff / 6);                       // 0..59
    return {
      tithi: { number: tithiIndex + 1, name: `${paksha} ${tithiName}`, paksha, percent: Math.round((diff % 12) / 12 * 100) },
      yoga: { index: yogaIndex + 1, name: YOGAS[yogaIndex], deva: YOGA_DEVA[yogaIndex] },
      karana: { index: karanaIndex + 1, name: karanaName(karanaIndex) }
    };
  }

  /**
   * Full panchang for a local date at a place.
   * @param {string} localDate 'YYYY-MM-DD'
   * @param {number} latitude
   * @param {number} longitudeEast
   * @param {number} utcOffsetMinutes
   * @param {string} [ayanamsa]
   * @param {number} [nowMs] moment used to mark the current choghadiya/hora
   */
  function panchangDay(localDate, latitude, longitudeEast, utcOffsetMinutes, ayanamsa, nowMs) {
    const base = E.panchangForDate(localDate, latitude, longitudeEast, utcOffsetMinutes, ayanamsa);
    const noonUtc = E.toUtcMs(localDate + 'T12:00', utcOffsetMinutes);
    const jd = E.julianDay(noonUtc);
    // Use the local civil weekday; UTC noon can be on another date at the
    // extreme positive and negative UTC offsets supported by the profile editor.
    const weekday = new Date(noonUtc + (utcOffsetMinutes || 0) * 60000).getUTCDay();
    const times = E.sunTimes(jd, latitude, longitudeEast, utcOffsetMinutes);

    // Sunrise is not available at extreme latitudes for part of the year.
    if (times.sunrise == null || times.sunset == null) {
      return Object.assign({}, base, {
        sunrise: times.sunrise == null ? null : base.sunrise,
        sunset: times.sunset == null ? null : base.sunset,
        weekdayDeva: WEEKDAY_DEVA[weekday],
        weekdayLord: WEEKDAY_LORD[weekday],
        polar: times.polar || 'day',
        choghadiya: null, hora: null, kaal: null,
        note: 'No sunrise/sunset on this date at this latitude — the day-based muhurta windows do not exist.'
      });
    }

    // Siddereal longitudes at sunrise drive the five panchang limbs.
    const sunriseUtc = E.toUtcMs(`${localDate}T${toClock(times.sunrise)}`, utcOffsetMinutes);
    const riseJd = E.julianDay(sunriseUtc);
    const ay = E.ayanamsa(riseJd, ayanamsa || 'Lahiri');
    const sun = E.mod(E.sunLongitude(riseJd) - ay, 360);
    const moon = E.mod(E.moonLongitude(riseJd) - ay, 360);
    const diff = E.mod(moon - sun, 360);

    const L = limbs(sun, moon);
    const nak = E.nakshatraFor(moon);

    const dayLen = times.sunset - times.sunrise;
    const nextTimes = E.sunTimes(E.julianDay(noonUtc + 86400000), latitude, longitudeEast, utcOffsetMinutes);
    const nextSunrise = nextTimes.sunrise == null ? null : nextTimes.sunrise + 1440;
    const nightLen = nextSunrise == null ? null : nextSunrise - times.sunset;

    const dayChog = windows(times.sunrise, dayLen, 8, DAY_CHOGHADIYA, (3 * weekday) % 7).map(w => Object.assign(w, {
      deva: CHOGHADIYA_DEVA[w.name], lord: CHOGHADIYA_LORD[w.name], quality: CHOGHADIYA_QUALITY[w.name]
    }));
    const nightChog = nightLen == null ? null
      : windows(times.sunset, nightLen, 8, NIGHT_CHOGHADIYA, (2 * weekday) % 7).map(w => Object.assign(w, {
        deva: CHOGHADIYA_DEVA[w.name], lord: CHOGHADIYA_LORD[w.name], quality: CHOGHADIYA_QUALITY[w.name]
      }));

    const horaStart = HORA_ORDER.indexOf(WEEKDAY_LORD[weekday]);
    const horas = [
      ...windows(times.sunrise, dayLen, 12, HORA_ORDER, horaStart).map(h => Object.assign(h, { day: true })),
      ...(nightLen == null ? [] : windows(times.sunset, nightLen, 12, HORA_ORDER, horaStart + 12).map(h => Object.assign(h, { day: false })))
    ].map((h, i) => Object.assign(h, { n: i + 1, lord: h.name }));

    const eighth = dayLen / 8;
    const kaalWindow = n => ({
      segment: n, startMin: times.sunrise + (n - 1) * eighth, endMin: times.sunrise + n * eighth,
      start: toClock(times.sunrise + (n - 1) * eighth), end: toClock(times.sunrise + n * eighth)
    });
    const abhijit = {
      startMin: times.sunrise + dayLen * 7 / 15,
      endMin: times.sunrise + dayLen * 8 / 15
    };
    abhijit.start = toClock(abhijit.startMin);
    abhijit.end = toClock(abhijit.endMin);

    const now = nowMs == null ? null : Number(nowMs);
    const localNow = now != null && isFinite(now)
      ? new Date(now + (utcOffsetMinutes || 0) * 60000) : null;
    // Compare both the civil date and the time of day. Adding an offset to UTC
    // minutes alone can produce 1440+ and miss the current slot near midnight.
    const localNowMin = localNow && localNow.toISOString().slice(0, 10) === localDate
      ? localNow.getUTCHours() * 60 + localNow.getUTCMinutes() : null;
    const pick = list => {
      if (!list || localNowMin == null) return null;
      return list.find(w => localNowMin >= w.startMin && localNowMin < w.endMin) || null;
    };

    return Object.assign({}, base, {
      date: localDate,
      weekday: WEEKDAYS[weekday],
      weekdayDeva: WEEKDAY_DEVA[weekday],
      weekdayLord: WEEKDAY_LORD[weekday],
      tithi: L.tithi.name,
      tithiNumber: L.tithi.number,
      paksha: L.tithi.paksha,
      tithiPercent: L.tithi.percent,
      nakshatra: nak.name,
      nakshatraLord: nak.lord,
      nakshatraPada: nak.pada,
      yoga: L.yoga,
      karana: L.karana,
      sunrise: toClock(times.sunrise), sunset: toClock(times.sunset),
      sunriseMin: times.sunrise, sunsetMin: times.sunset,
      nextSunrise: nextSunrise == null ? null : toClock(nextSunrise),
      nextSunriseMin: nextSunrise,
      dayLengthMinutes: Math.round(dayLen),
      nightLengthMinutes: nightLen == null ? null : Math.round(nightLen),
      choghadiya: { day: dayChog, night: nightChog, current: pick(dayChog) || pick(nightChog), currentPeriod: pick(dayChog) ? 'day' : (pick(nightChog) ? 'night' : null) },
      hora: { list: horas, current: pick(horas) },
      kaal: {
        rahu: kaalWindow(RAHU[weekday]),
        yamaganda: kaalWindow(YAMAGANDA[weekday]),
        gulika: kaalWindow(GULIKA[weekday]),
        abhijit
      },
      rahuKaal: `${kaalWindow(RAHU[weekday]).start} – ${kaalWindow(RAHU[weekday]).end}`,
      tables: { RAHU, YAMAGANDA, GULIKA },
      note: 'Windows are computed from the sunrise and sunset of this place on this date, not from a generic table. A panchang printed for another city will differ by the difference in sunrise.'
    });
  }

  /* ---------------------------------------------------------------------------
   * Beyond the eight-fold windows: Durmuhurta, Bhadra, Varjyam, Amrit Kaal
   *
   * A printed panchang carries three more avoid-windows than this module used to
   * compute, and they are the ones people actually plan around:
   *
   *   Durmuhurta — one slot (sometimes two) of the fifteen daylight muhurtas.
   *   Bhadra     — the Vishti karana, avoided for beginnings.
   *   Varjyam    — four ghatikas inside the running nakshatra.
   *
   * All three are computed here from the same sky as everything else, and each
   * carries the recension it was read from, because the printed tables really do
   * disagree and an almanac that hides that is not worth trusting.
   *
   * DURMUHURTA — Muhurta Chintamani, vivaha-prakarana 52: fifteen muhurtas from
   * sunrise, forbidden slots Sunday 14 (Aryaman); Monday 9 and 12 (Brahma,
   * Rakshasa); Tuesday 4 (Pitru); Wednesday 8 (Abhijit); Thursday 6 and 12
   * (Jala, Rakshasa); Friday 4 and 9 (Pitru, Brahma); Saturday 1 and 2 (Isha,
   * Sarpa). The deity names are the day-muhurta list itself (Rudra, Ahi, Mitra,
   * Pitru, Vasu, Vara, Vishwedeva, Vidhi, Sathamukhi, Puruhuta, Vahini,
   * Naktanchara, Varuna, Aryama, Bhaga), so the numbers can be checked against
   * the names rather than taken on faith. The Narada Purana recension differs
   * (Sunday 14; Monday 8, 12; Tuesday 4, 11; Wednesday 8; Thursday 12, 13;
   * Friday 4, 8; Saturday 1, 2) and is printed alongside, never applied silently.
   *
   * BHADRA needs no table: Vishti is the eighth of the seven movable karanas, so
   * its window is exactly the half-tithi in which the Sun–Moon elongation sits
   * between two multiples of 6°, computed here to the second.
   *
   * VARJYAM / AMRIT KAAL split the nakshatra's own duration into 60 ghatikas and
   * open a four-ghatika window at that nakshatra's visha (or amrita) ghatika.
   * The tables are the ones Drik Panchang prints. Mula and Uttara Bhadrapada are
   * genuinely disputed between editions — Mula is 56 here, so the window closes
   * exactly with the nakshatra, and 20 or 57 elsewhere — and the output flags
   * that rather than choosing in silence.
   * ------------------------------------------------------------------------- */

  /**
   * The fifteen daylight muhurtas by name, Rudra first. These are the *slots*,
   * not the forbidden ones: the names in the table below are a separate series
   * (Brahma, Rakshasa, Isha, Sarpa …) that the verse attaches to the same slots,
   * which is exactly why both lists are printed here.
   */
  const DAY_MUHURTA_NAMES = ['Rudra', 'Ahi', 'Mitra', 'Pitru', 'Vasu', 'Vara', 'Vishwedeva',
    'Vidhi', 'Sathamukhi', 'Puruhuta', 'Vahini', 'Naktanchara', 'Varuna', 'Aryama', 'Bhaga'];

  /** [slot of 15, forbidden-muhurta name] per weekday, Sunday first — Muhurta Chintamani 52. */
  const DURMUHURTA_MC = [
    [[14, 'Aryama']],
    [[9, 'Brahma'], [12, 'Rakshasa']],
    [[4, 'Pitru']],
    [[8, 'Abhijit']],
    [[6, 'Jala'], [12, 'Rakshasa']],
    [[4, 'Pitru'], [9, 'Brahma']],
    [[1, 'Isha'], [2, 'Sarpa']]
  ];
  /** The same grid, Narada Purana recension — slots only; named from the slot list. */
  const DURMUHURTA_NP = [[14], [8, 12], [4], [8], [12, 13], [4, 8], [1, 2]];
  /**
   * Nightly Durmuhurtas, from the same verse: Tuesday's Vahni is the eleventh of
   * the fifteen night muhurtas (counted from sunset). Recensions differ on
   * whether the night list restarts at one, so this is printed with that caveat.
   */
  const DURMUHURTA_NIGHT_MC = { 2: [[11, 'Vahni']] };

  /** Ghatika (of 60) at which each nakshatra's four-ghatika Varjyam opens. */
  const VARJYAM_GHATI = [50, 24, 30, 40, 14, 21, 30, 20, 32, 30, 20, 18, 21, 20, 14, 14, 10,
    14, 56, 24, 20, 10, 10, 18, 16, 24, 30];
  /** The same for Amrit Kaal. Ashwini, Rohini and Mula do not follow visha+24. */
  const AMRIT_GHATI = [42, 48, 54, 52, 38, 45, 54, 44, 56, 54, 44, 42, 45, 44, 38, 38, 34,
    38, 44, 48, 44, 34, 34, 42, 40, 48, 54];
  const GHATI_WINDOW = 4;
  const NAKSHATRA_NAMES = E.NAKSHATRAS.map(n => n[0]);
  /** Nakshatras whose Varjyam ghatika differs between editions, with the reason. */
  const VARJYAM_DISPUTED = {
    Mula: 'Printed as 56 (the window then closes exactly with the nakshatra), and as 20 or 57 in other editions.',
    'Uttara Bhadrapada': 'Printed as 24 here and as 30 in the South Indian tables.'
  };

  const MEAN_ELONGATION_RATE = 12.1907;  // degrees per day
  const MEAN_MOON_RATE = 13.1764;        // degrees per day
  const DAY_MS = 86400000;

  /** Sidereal angle used by the crossing search: the elongation, or the Moon. */
  function angleAt(ms, kind, ayanamsa) {
    const jd = E.julianDay(ms);
    if (kind === 'moon') return E.mod(E.moonLongitude(jd) - E.ayanamsa(jd, ayanamsa), 360);
    return E.mod(E.moonLongitude(jd) - E.sunLongitude(jd), 360);
  }

  const signed = deg => { const d = E.mod(deg, 360); return d > 180 ? d - 360 : d; };

  /**
   * The next instant `angleAt` reaches `target`, after `fromMs`.
   *
   * Both curves this is used on rise monotonically and never turn back (the
   * elongation at ~12.19°/day, the Moon at ~13.18°/day), so the signed
   * difference is monotone near the crossing and a Newton step on the mean rate
   * converges in three or four evaluations. A coarse scan backs it up if a step
   * ever fails, so an unusual rate cannot produce a wrong window silently.
   */
  function crossing(fromMs, target, kind, ayanamsa) {
    const rate = kind === 'moon' ? MEAN_MOON_RATE : MEAN_ELONGATION_RATE;
    let t = fromMs + (E.mod(target - angleAt(fromMs, kind, ayanamsa), 360) / rate) * DAY_MS;
    for (let i = 0; i < 14; i++) {
      const err = signed(angleAt(t, kind, ayanamsa) - target);
      if (Math.abs(err) < 1e-7) break;
      t -= (err / rate) * DAY_MS;
    }
    if (Math.abs(signed(angleAt(t, kind, ayanamsa) - target)) > 1e-4) return crossingSlow(fromMs, target, kind, ayanamsa);
    return t < fromMs ? fromMs : t;
  }

  /** Hourly scan plus bisection — the guard behind `crossing`, ~10x the cost. */
  function crossingSlow(fromMs, target, kind, ayanamsa) {
    const step = 3600000;
    let prev = signed(angleAt(fromMs, kind, ayanamsa) - target);
    for (let t = fromMs + step; t <= fromMs + 32 * DAY_MS; t += step) {
      const cur = signed(angleAt(t, kind, ayanamsa) - target);
      if (prev <= 0 && cur >= 0 && cur - prev < 90) {
        let lo = t - step, hi = t;
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          if (signed(angleAt(mid, kind, ayanamsa) - target) < 0) lo = mid; else hi = mid;
        }
        return (lo + hi) / 2;
      }
      prev = cur;
    }
    return null;
  }

  /**
   * Segment boundaries of a division of the circle (6° for karana, 13°20′ for
   * nakshatra) around [fromMs, toMs], including the boundary that opened the
   * segment containing `fromMs` so the caller can see the whole first interval.
   */
  function boundariesBetween(fromMs, toMs, stepDeg, kind, ayanamsa) {
    const steps = Math.round(360 / stepDeg);
    const current = angleAt(fromMs, kind, ayanamsa);
    const containing = Math.floor(current / stepDeg);
    const out = [{
      index: E.mod(containing, steps),
      ms: crossing(fromMs - 2 * DAY_MS, E.mod(containing * stepDeg, 360), kind, ayanamsa)
    }];
    for (let k = containing + 1, guard = 0; guard < steps + 2; k++, guard++) {
      const target = E.mod(k * stepDeg, 360);
      const t = crossing(fromMs, target, kind, ayanamsa);
      if (!(t < toMs)) break;
      out.push({ index: E.mod(k, steps), ms: t });
    }
    return out;
  }

  /** Karana spans (half-tithis, 6° of elongation) overlapping [fromMs, toMs]. */
  function karanaSpans(fromMs, toMs, ayanamsa) {
    const b = boundariesBetween(fromMs, toMs, 6, 'elongation', ayanamsa);
    const out = [];
    for (let i = 0; i < b.length - 1; i++) {
      out.push({ index: b[i].index, number: b[i].index + 1, name: karanaName(b[i].index), startMs: b[i].ms, endMs: b[i + 1].ms });
    }
    return out;
  }

  /** Nakshatra spans (13°20′ of sidereal Moon) overlapping [fromMs, toMs]. */
  function nakshatraSpans(fromMs, toMs, ayanamsa) {
    const b = boundariesBetween(fromMs, toMs, 360 / 27, 'moon', ayanamsa);
    const out = [];
    for (let i = 0; i < b.length - 1; i++) {
      out.push({
        index: b[i].index, name: NAKSHATRA_NAMES[b[i].index], lord: E.NAKSHATRAS[b[i].index][1],
        startMs: b[i].ms, endMs: b[i + 1].ms
      });
    }
    return out;
  }

  /** A ghatika window (24 minutes of a 24-hour day, proportionally) inside a span. */
  function ghatikaWindow(span, ghatika, lengthGhatis) {
    const spanMs = span.endMs - span.startMs;
    const startMs = span.startMs + (ghatika / 60) * spanMs;
    return { startMs, endMs: startMs + (lengthGhatis / 60) * spanMs };
  }

  /**
   * Durmuhurta windows for a weekday, from the fifteen daylight muhurtas.
   * @param {number} nightLenMin sunset-to-sunrise minutes, to place Tuesday's
   *   Vahni; omit it and the night window is simply not offered.
   */
  function durmuhurtaWindows(weekday, sunriseMin, sunsetMin, recension, nightLenMin) {
    if (sunriseMin == null || sunsetMin == null) return [];
    const wd = ((weekday % 7) + 7) % 7;
    const narada = recension === 'narada';
    const table = narada ? DURMUHURTA_NP : DURMUHURTA_MC;
    const rows = table[wd] || [];
    const muhurta = (sunsetMin - sunriseMin) / 15;
    const out = rows.map(row => {
      const slot = Array.isArray(row) ? row[0] : row;
      const name = Array.isArray(row) && row[1] ? row[1] : DAY_MUHURTA_NAMES[slot - 1];
      const startMin = sunriseMin + (slot - 1) * muhurta;
      return {
        slot, night: false, name, deity: name, nameSource: narada ? 'day-muhurta list' : 'Muhurta Chintamani 52',
        muhurtaMinutes: Math.round(muhurta * 10) / 10,
        startMin, endMin: startMin + muhurta,
        start: toClock(startMin), end: toClock(startMin + muhurta),
        // The verse's own awkward case: the Wednesday window is the eighth
        // muhurta, which is the Abhijit this app calls auspicious elsewhere.
        conflict: slot === 8 ? 'The eighth muhurta is Abhijit, which this app lists as auspicious. Both statements are in the texts; they are printed together, not resolved.' : null
      };
    });
    if (!narada && nightLenMin && DURMUHURTA_NIGHT_MC[wd]) {
      const nm = nightLenMin / 15;
      for (const [slot, name] of DURMUHURTA_NIGHT_MC[wd]) {
        const startMin = sunsetMin + (slot - 1) * nm;
        out.push({
          slot, night: true, name, deity: name, nameSource: 'Muhurta Chintamani 52',
          muhurtaMinutes: Math.round(nm * 10) / 10,
          startMin, endMin: startMin + nm,
          start: toClock(startMin), end: toClock(startMin + nm),
          conflict: null,
          note: 'Night muhurta ' + slot + ' of 15 from sunset. Some recensions restart the night list at one and so number this window differently; the day windows above are unaffected.'
        });
      }
    }
    return out;
  }

  /**
   * Every avoid/take window for one civil day at one place.
   *
   * Kept separate from `panchangDay` on purpose: this costs about a dozen
   * bisections of real ephemeris, which is fine for the one day on screen and
   * wasteful for a thirty-cell calendar grid. Nothing renders it in a loop.
   *
   * @param {string} localDate 'YYYY-MM-DD'
   * @param {number} nowMs moment to mark as "running now"
   * @param {object} [precomputedDay] a panchangDay result for the same day/place
   */
  function dayWindows(localDate, latitude, longitudeEast, utcOffsetMinutes, ayanamsa, nowMs, precomputedDay) {
    const off = Number(utcOffsetMinutes) || 0;
    const ay = ayanamsa || 'Lahiri';
    const dayStart = E.toUtcMs(`${localDate}T00:00`, off);
    const dayEnd = dayStart + DAY_MS;
    // callers that already hold the panchang day (the muhurta searches do) hand
    // it over, so a thirty-day scan does not compute every sunrise twice
    const p = precomputedDay || panchangDay(localDate, latitude, longitudeEast, off, ay, nowMs);
    const weekday = WEEKDAYS.indexOf(p.weekday);

    const win = (kind, name, startMs, endMs, extra) => {
      const startMin = (startMs - dayStart) / 60000;
      const endMin = (endMs - dayStart) / 60000;
      return Object.assign({
        kind, name,
        startMs: Math.round(startMs), endMs: Math.round(endMs),
        startMin, endMin,
        start: toClock(startMin), end: toClock(endMin),
        durationMinutes: Math.round((endMs - startMs) / 60000),
        crossesMidnight: endMin > 1440,
        // a window that opened yesterday is still printed, but the card must be
        // able to say so: "until 14:25" alone would misdescribe a 12-hour Bhadra
        fromPreviousDay: startMs < dayStart,
        intoNextDay: endMs > dayEnd
      }, extra || {});
    };
    const overlapsDay = w => w.endMs > dayStart && w.startMs < dayEnd;

    // Tuesday's night window needs the next sunrise, so the night length is
    // measured here rather than guessed.
    let nightLen = null;
    if (p.sunsetMin != null) {
      const next = E.sunTimes(E.julianDay(E.toUtcMs(`${localDate}T12:00`, off) + DAY_MS), latitude, longitudeEast, off);
      if (next.sunrise != null) nightLen = next.sunrise + 1440 - p.sunsetMin;
    }

    const durmuhurta = durmuhurtaWindows(weekday, p.sunriseMin, p.sunsetMin, 'mc', nightLen).map(w =>
      win('durmuhurta', `Durmuhurta ${w.night ? 'night ' : ''}${w.slot}/15 · ${w.name}`,
        dayStart + w.startMin * 60000, dayStart + w.endMin * 60000, {
          slot: w.slot, night: w.night, deity: w.name, nameSource: w.nameSource,
          muhurtaMinutes: w.muhurtaMinutes, conflict: w.conflict, note: w.note || null
        }));

    // Bhadra: the Vishti karanas overlapping the civil day. Started a day early
    // so a karana that opened before midnight is still described in full.
    const bhadra = karanaSpans(dayStart - DAY_MS, dayEnd + DAY_MS, ay)
      .filter(sp => sp.name === 'Vishti' && sp.endMs > dayStart && sp.startMs < dayEnd)
      .map(sp => win('bhadra', 'Bhadra · Vishti karana', sp.startMs, sp.endMs, {
        karana: sp.name, karanaNumber: sp.number,
        note: 'Vishti is the eighth of the movable karanas. A few traditions grade it by the lagna rising inside it; that lagna layer is not applied here.'
      }));

    const spans = nakshatraSpans(dayStart - DAY_MS, dayEnd + DAY_MS, ay)
      .filter(sp => sp.endMs > dayStart && sp.startMs < dayEnd);

    const varjyam = [], amrit = [];
    for (const sp of spans) {
      const v = ghatikaWindow(sp, VARJYAM_GHATI[sp.index], GHATI_WINDOW);
      if (overlapsDay({ startMs: v.startMs, endMs: v.endMs })) {
        varjyam.push(win('varjyam', `Varjyam · ${sp.name}`, v.startMs, v.endMs, {
          nakshatra: sp.name, ghatika: VARJYAM_GHATI[sp.index],
          disputed: VARJYAM_DISPUTED[sp.name] || null
        }));
      }
      const a = ghatikaWindow(sp, AMRIT_GHATI[sp.index], GHATI_WINDOW);
      if (overlapsDay({ startMs: a.startMs, endMs: a.endMs })) {
        amrit.push(win('amrit', `Amrit Kaal · ${sp.name}`, a.startMs, a.endMs, {
          nakshatra: sp.name, ghatika: AMRIT_GHATI[sp.index]
        }));
      }
    }

    const byStart = (x, y) => x.startMs - y.startMs;
    durmuhurta.sort(byStart); bhadra.sort(byStart); varjyam.sort(byStart); amrit.sort(byStart);

    const now = nowMs == null ? Date.now() : Number(nowMs);
    const running = w => now >= w.startMs && now < w.endMs;
    const avoid = [
      ...bhadra.map(w => Object.assign({}, w, { reason: 'Bhadra is avoided for beginnings' })),
      ...varjyam.map(w => Object.assign({}, w, { reason: 'Varjyam is avoided for beginnings' })),
      ...durmuhurta.map(w => Object.assign({}, w, { reason: 'Durmuhurta is avoided for beginnings' }))
    ].sort(byStart);

    return {
      date: localDate,
      weekday: p.weekday,
      sunrise: p.sunrise, sunset: p.sunset,
      polar: p.polar || null,
      durmuhurta, bhadra, varjyam, amrit,
      avoid,
      avoidNow: avoid.filter(running),
      amritNow: amrit.filter(running),
      recension: {
        durmuhurta: 'Muhurta Chintamani, vivaha-prakarana 52',
        alternate: { id: 'narada', label: 'Narada Purana', table: DURMUHURTA_NP },
        varjyam: 'visha-ghatika table as printed by Drik Panchang; Mula and Uttara Bhadrapada differ between editions',
        amrit: 'amrita-ghatika table; Ashwini, Rohini and Mula are printed separately rather than as visha+24'
      },
      note: 'Windows are computed from this place\'s sunrise and sunset and from the Moon\'s live position — a panchang printed for another city will differ.'
    };
  }

  /** The next auspicious choghadiya slot after `nowMs`, searching the next 48 h. */
  function nextGoodSlot(localDate, latitude, longitudeEast, utcOffsetMinutes, ayanamsa, nowMs) {
    const start = nowMs == null ? Date.now() : Number(nowMs);
    const offset = Number(utcOffsetMinutes) || 0;
    const dayMs = 86400000;
    const localDateAt = ms => new Date(ms + offset * 60000).toISOString().slice(0, 10);
    for (let d = 0; d < 3; d++) {
      const at = start + d * dayMs;
      // Search civil dates at the profile's offset, not UTC dates. This matters
      // for UTC+14 and UTC-12, where the two dates can differ by a whole day.
      const date = localDateAt(at);
      const p = panchangDay(date, latitude, longitudeEast, utcOffsetMinutes, ayanamsa, at);
      const all = [...(p.choghadiya ? p.choghadiya.day : []), ...(p.choghadiya && p.choghadiya.night ? p.choghadiya.night : [])];
      const localMoment = new Date(at + offset * 60000);
      const isCurrentDate = localMoment.toISOString().slice(0, 10) === date;
      const localNow = localMoment.getUTCHours() * 60 + localMoment.getUTCMinutes();
      const hit = all.find(w => w.quality !== 'avoid' && w.quality !== 'neutral'
        && (!isCurrentDate || w.startMin > localNow));
      if (hit) return Object.assign({ date }, hit);
      // Never offer a slot that has already passed today. A later civil date can
      // still use the first good slot as a fallback.
      if (!isCurrentDate) {
        const fallback = all.find(w => w.quality === 'best' || w.quality === 'good');
        if (fallback) return Object.assign({ date }, fallback);
      }
    }
    return null;
  }

  return {
    WEEKDAYS, WEEKDAY_DEVA, WEEKDAY_LORD, RAHU, YAMAGANDA, GULIKA,
    DAY_CHOGHADIYA, NIGHT_CHOGHADIYA, CHOGHADIYA_DEVA, CHOGHADIYA_LORD, CHOGHADIYA_QUALITY,
    HORA_ORDER, YOGAS, KARANAS, limbs, panchangDay, nextGoodSlot, toClock,
    karanaName, DURMUHURTA_MC, DURMUHURTA_NP, DURMUHURTA_NIGHT_MC, DAY_MUHURTA_NAMES, VARJYAM_GHATI, AMRIT_GHATI, GHATI_WINDOW,
    VARJYAM_DISPUTED, angleAt, crossing, karanaSpans, nakshatraSpans,
    durmuhurtaWindows, dayWindows
  };
});
