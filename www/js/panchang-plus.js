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
    const karanaName = karanaIndex === 0 ? 'Kimstughna'
      : karanaIndex >= 57 ? KARANA_FIXED[karanaIndex - 57]
      : KARANAS[1 + ((karanaIndex - 1) % 7)];
    return {
      tithi: { number: tithiIndex + 1, name: `${paksha} ${tithiName}`, paksha, percent: Math.round((diff % 12) / 12 * 100) },
      yoga: { index: yogaIndex + 1, name: YOGAS[yogaIndex], deva: YOGA_DEVA[yogaIndex] },
      karana: { index: karanaIndex + 1, name: karanaName }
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
    HORA_ORDER, YOGAS, KARANAS, limbs, panchangDay, nextGoodSlot, toClock
  };
});
