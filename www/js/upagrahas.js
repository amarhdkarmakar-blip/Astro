/* Satya · उपग्रह · the eleven upagrahas (shadow points) (UMD, pure)
 *
 * Two families of calculated points, from Brihat Parashara Hora Shastra's
 * upagraha chapter (ch. 3 in the Santhanam recension, 61–72):
 *
 *   • Five points fixed to the Sun's longitude: Dhuma = Sun + 133°20′,
 *     Vyatipata = 360° − Dhuma, Parivesha = Vyatipata + 180°,
 *     Indrachapa = 360° − Parivesha, Upaketu = Indrachapa + 16°40′ —
 *     which makes Upaketu = Sun − 30°, the classical self-check (add 30°
 *     to Upaketu and the count returns to the Sun). Each step is printed.
 *
 *   • Six kaala-vela points cut from the day itself: the daylight from
 *     sunrise to sunset — or the night from sunset to the next sunrise,
 *     for a night birth — is divided into eight equal parts handed to the
 *     weekday lords in turn (the part after Saturn's is lordless), and the
 *     ascendant rising inside a planet's part becomes that planet's point.
 *     Kaala, Mrityu, Arthaprahara, Yamaghantaka and Gulika rise at the
 *     middle of their part; Mandi rises at its beginning — the reading
 *     documented by Jagannatha Hora and most serious software. BPHS's
 *     literal verse and Phaladeepika's ghatika table land elsewhere, so the
 *     recension is printed on the card and the part boundaries are printed
 *     with it, so any of the three readings can be re-derived by hand.
 *
 * The vedic day runs sunrise to sunrise: a birth at 02:00 belongs to the
 * previous day's sunrise, and that is the weekday whose lord starts the
 * night's rotation. Getting this wrong moves an upagraha by a whole part —
 * the most common error in other software's upagraha tables — so it is
 * tested explicitly.
 *
 * These are calculated points, not bodies; nothing here can be "transited".
 * The card names what classical texts say they spoil (the house they occupy,
 * read as Saturn/Mars/the Sun read them) and offers no invented readings.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaUpagrahas = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const DEVA = {
    Dhuma: 'धूम', Vyatipata: 'व्यतीपात', Parivesha: 'परिवेष',
    Indrachapa: 'इन्द्रचाप', Upaketu: 'उपकेतु', Kaala: 'काल', Mrityu: 'मृत्यु',
    Arthaprahara: 'अर्थप्रहर', Yamaghantaka: 'यमघण्टक', Gulika: 'गुलिक', Mandi: 'मन्दि'
  };
  const NATURE = {
    Dhuma: 'reads as Mars', Vyatipata: 'reads as Rahu', Parivesha: 'reads as the Moon',
    Indrachapa: 'reads as Venus', Upaketu: 'reads as Ketu', Kaala: 'reads as the Sun',
    Mrityu: 'reads as Mars', Arthaprahara: 'reads as Mercury', Yamaghantaka: 'reads as Jupiter',
    Gulika: 'reads as Saturn', Mandi: 'reads as Saturn'
  };

  const SUN_OFFSET = 133 + 20 / 60;      // 133°20′
  const CHAPA_OFFSET = 16 + 40 / 60;     // 16°40′
  const WEEKDAY_LORD = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

  const TIME_RULES = [
    { name: 'Kaala', ruler: 'Sun', mode: 'middle' },
    { name: 'Mrityu', ruler: 'Mars', mode: 'middle' },
    { name: 'Arthaprahara', ruler: 'Mercury', mode: 'middle' },
    { name: 'Yamaghantaka', ruler: 'Jupiter', mode: 'middle' },
    { name: 'Gulika', ruler: 'Saturn', mode: 'middle' },
    { name: 'Mandi', ruler: 'Saturn', mode: 'start' }
  ];

  const RECENSION = 'Kaala, Mrityu, Arthaprahara, Yamaghantaka and Gulika rise at the middle of their part; Mandi rises at its beginning (the Jagannatha-Hora-documented reading of BPHS ch. 3). BPHS\'s literal verse puts Gulika at the start of Saturn\'s part and Phaladeepika\'s ghatika table lands at its end — the part boundaries are printed so either can be re-derived.';
  const CITATION = 'BPHS ch. 3, verses 61–72 (upagrahas) · Phaladeepika ch. 25 for the ghatika-table recension';

  const mod = (x, m) => ((x % m) + m) % m;
  const toClock = mins => {
    const m = mod(Math.round(mins), 1440);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  const fmtDeg = lon => {
    const d = mod(lon, 30);
    return `${String(Math.floor(d)).padStart(2, '0')}°${String(Math.floor((d % 1) * 60)).padStart(2, '0')}'`;
  };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** The five Sun-fixed points. Every step is a printed formula, nothing else enters. */
  function sunBased(sunLongitude) {
    const sun = mod(sunLongitude, 360);
    const dhuma = mod(sun + SUN_OFFSET, 360);
    const vyatipata = mod(360 - dhuma, 360);
    const parivesha = mod(vyatipata + 180, 360);
    const indrachapa = mod(360 - parivesha, 360);
    const upaketu = mod(indrachapa + CHAPA_OFFSET, 360);
    return [
      { name: 'Dhuma', longitude: dhuma, formula: 'Sun + 133°20′' },
      { name: 'Vyatipata', longitude: vyatipata, formula: '360° − Dhuma' },
      { name: 'Parivesha', longitude: parivesha, formula: 'Vyatipata + 180°' },
      { name: 'Indrachapa', longitude: indrachapa, formula: '360° − Parivesha' },
      { name: 'Upaketu', longitude: upaketu, formula: 'Indrachapa + 16°40′ = Sun − 30°' }
    ];
  }

  /**
   * The eight part-lords for a vedic weekday (0 = Sunday). The seven weekday
   * lords run in order from the day's own lord (daytime) — or from the fifth
   * weekday lord (night, BPHS's rule for births after sunset); the part after
   * Saturn's is lordless; the remaining parts continue from the Sun. Matches
   * BPHS's published day and night tables exactly — checked against both in
   * tests.
   */
  function partRulers(weekday, birthKind) {
    const start = birthKind === 'night' ? mod(weekday + 4, 7) : weekday;
    const rotation = Array.from({ length: 7 }, (_, i) => WEEKDAY_LORD[mod(start + i, 7)]);
    const p = rotation.indexOf('Saturn');
    return [...rotation.slice(0, p + 1), null, ...rotation.slice(p + 1)];
  }

  function shiftDate(localDate, days) {
    const d = new Date(localDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  const weekdayOf = localDate => new Date(localDate + 'T00:00:00Z').getUTCDay();

  /** Sunrise/sunset of a local civil date as UTC instants + clock labels. */
  function sunTimesFor(localDate, latitude, longitudeEast, utcOffsetMinutes) {
    const jd = E.julianDay(E.toUtcMs(localDate + 'T12:00', utcOffsetMinutes));
    const times = E.sunTimes(jd, latitude, longitudeEast, utcOffsetMinutes);
    if (times.sunrise == null) return { polar: times.polar || 'day', sunrise: null, sunset: null };
    // sunTimes returns local clock minutes for that civil date; the UTC instant
    // is UTC-midnight of the date plus (local minutes − offset). Pure offset
    // math keeps minutes outside 0–1440 correct at extreme zones.
    const day0 = E.toUtcMs(localDate + 'T00:00', 0);
    return {
      polar: null,
      sunrise: day0 + (times.sunrise - utcOffsetMinutes) * 60000,
      sunset: day0 + (times.sunset - utcOffsetMinutes) * 60000,
      sunriseClock: toClock(times.sunrise),
      sunsetClock: toClock(times.sunset)
    };
  }

  /** Local clock label for an absolute UTC instant, against its vedic date. */
  function clockAt(utcMs, vedicDate, utcOffsetMinutes) {
    const day0 = E.toUtcMs(vedicDate + 'T00:00', 0);
    return toClock(((utcMs - day0) / 60000) + utcOffsetMinutes);
  }

  /**
   * All eleven upagrahas for a birth profile (same shape as the chart profile).
   * Polar day/night or a missing boundary returns `unavailable` with the reason
   * instead of a fake longitude.
   */
  function compute(profile) {
    if (!profile || typeof profile !== 'object') throw new Error('Birth profile is required');
    const lat = Number(profile.latitude), lon = Number(profile.longitude);
    if (!isFinite(lat) || lat < -90 || lat > 90) throw new Error('Latitude must be between -90 and 90');
    if (!isFinite(lon) || lon < -180 || lon > 180) throw new Error('Longitude must be between -180 and 180');
    const tz = Number(profile.utcOffsetMinutes);
    const ay = profile.ayanamsa || 'Lahiri';
    const birthUtc = E.toUtcMs(profile.birthDateTime, tz);
    const birthJd = E.julianDay(birthUtc);
    const localDate = String(profile.birthDateTime).slice(0, 10);

    const today = sunTimesFor(localDate, lat, lon, tz);
    const prev = sunTimesFor(shiftDate(localDate, -1), lat, lon, tz);
    const next = sunTimesFor(shiftDate(localDate, 1), lat, lon, tz);
    if (today.polar || prev.polar || next.polar) {
      return { unavailable: 'No usable sunrise/sunset on the birth date at this latitude — the day-portion upagrahas do not exist there. The five Sun-fixed points are still exact:', sunBased: finishSunBased(profile, birthJd, ay), parts: null, timeBased: null };
    }

    // The vedic day that contains this birth: sunrise → sunrise.
    let vedicDate, spanStart, spanEnd, birthKind, weekday;
    if (birthUtc < today.sunrise) {          // before today's sunrise → previous night
      birthKind = 'night';
      vedicDate = shiftDate(localDate, -1);
      spanStart = prev.sunset;
      spanEnd = today.sunrise;
      weekday = weekdayOf(vedicDate);
    } else if (birthUtc < today.sunset) {    // inside the daylight
      birthKind = 'day';
      vedicDate = localDate;
      spanStart = today.sunrise;
      spanEnd = today.sunset;
      weekday = weekdayOf(localDate);
    } else {                                  // tonight, after sunset
      birthKind = 'night';
      vedicDate = localDate;
      spanStart = today.sunset;
      spanEnd = next.sunrise;
      weekday = weekdayOf(localDate);
    }
    if (!(spanEnd > spanStart)) return { unavailable: 'The night boundary could not be established (polar day/night near the birth date).', sunBased: null, parts: null, timeBased: null };

    const rulers = partRulers(weekday, birthKind);
    const partLen = (spanEnd - spanStart) / 8;
    const parts = rulers.map((lord, i) => {
      const start = spanStart + i * partLen;
      const end = start + partLen;
      return {
        index: i + 1, lord,
        start, end,
        startClock: clockAt(start, vedicDate, tz),
        endClock: clockAt(end, vedicDate, tz)
      };
    });

    const ascSign = Math.floor(E.ascendantLongitude(birthJd, lat, lon, ay) / 30);
    const natalBySign = {};
    const pos = E.siderealPositions(birthJd, ay);
    for (const g of Object.keys(pos)) {
      if (g === 'ayanamsa') continue;
      const s = Math.floor(mod(pos[g], 360) / 30);
      (natalBySign[s] = natalBySign[s] || []).push(g);
    }

    const house = longitude => mod(Math.floor(mod(longitude, 360) / 30) - ascSign, 12) + 1;
    const signName = longitude => E.SIGNS[Math.floor(mod(longitude, 360) / 30)].name;

    const sun = mod(pos.Sun, 360);
    const sunRows = sunBased(sun).map(r => ({
      ...r, deva: DEVA[r.name], nature: NATURE[r.name],
      signName: signName(r.longitude), formattedDegree: fmtDeg(r.longitude),
      house: house(r.longitude),
      conjunct: natalBySign[Math.floor(mod(r.longitude, 360) / 30)] || []
    }));

    const timeRows = TIME_RULES.map(rule => {
      const part = parts.find(p => p.lord === rule.ruler);
      if (!part) return null;
      const instant = rule.mode === 'start' ? part.start : part.start + partLen / 2;
      const longitude = E.ascendantLongitude(E.julianDay(instant), lat, lon, ay);
      return {
        name: rule.name, deva: DEVA[rule.name], ruler: rule.ruler, mode: rule.mode,
        part: part.index, partStartClock: part.startClock, partEndClock: part.endClock,
        instantClock: clockAt(instant, vedicDate, tz),
        longitude, signName: signName(longitude), formattedDegree: fmtDeg(longitude),
        house: house(longitude), nature: NATURE[rule.name],
        conjunct: natalBySign[Math.floor(mod(longitude, 360) / 30)] || []
      };
    }).filter(Boolean);

    const payload = {
      vedicDate, weekday: E.WEEKDAYS ? E.WEEKDAYS[weekday] : ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][weekday],
      birthKind, span: { startClock: parts[0].startClock, endClock: parts[7].endClock },
      parts: parts.map(p => ({ index: p.index, lord: p.lord, start: p.start, end: p.end, startClock: p.startClock, endClock: p.endClock })),
      sunBased: sunRows, timeBased: timeRows,
      ascendantSign: ascSign,
      recension: RECENSION, citation: CITATION,
      sun: { longitude: sun, signName: signName(sun), formattedDegree: fmtDeg(sun) }
    };
    payload.determinismHash = hash(JSON.stringify({
      birthUtc, ay, sun, ascSign,
      time: timeRows.map(r => [r.name, Math.round(r.longitude * 1e6)])
    }));
    return payload;
  }

  /** Sun-fixed points survive polar latitudes — factor the finishing map out. */
  function finishSunBased(profile, birthJd, ay) {
    const pos = E.siderealPositions(birthJd, ay);
    const sun = mod(pos.Sun, 360);
    const ascSign = Math.floor(E.ascendantLongitude(birthJd, Number(profile.latitude), Number(profile.longitude), ay) / 30);
    const house = longitude => mod(Math.floor(mod(longitude, 360) / 30) - ascSign, 12) + 1;
    const signName = longitude => E.SIGNS[Math.floor(mod(longitude, 360) / 30)].name;
    return sunBased(sun).map(r => ({
      ...r, deva: DEVA[r.name], nature: NATURE[r.name],
      signName: signName(r.longitude), formattedDegree: fmtDeg(r.longitude),
      house: house(r.longitude), conjunct: []
    }));
  }

  return { compute, sunBased, partRulers, SUN_OFFSET, CHAPA_OFFSET, RECENSION, CITATION, DEVA, NATURE, WEEKDAY_LORD, hash };
});
