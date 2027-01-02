/* Satya · साथी · the daily companion: Big Three, a planned day, and today's Moon (UMD, pure)
 *
 * The three things people open every other astrology app for, rebuilt so every
 * number can be checked:
 *
 *   • Big Three — Sun, Moon and Lagna with BOTH zodiacs printed. Western apps
 *     show the tropical sign and never mention the sidereal one; Vedic apps
 *     show only the sidereal. Satya prints both and the ayanamsa gap between
 *     them, so "my Sun sign changed" is answered with arithmetic, not a shrug.
 *
 *   • Day plan — the classical day, laid out as one timeline. Choghadiya
 *     (each slot's traditional use), the running Hora lord, Rahu Kaal and
 *     Abhijit are all computed from *this place's* sunrise/sunset by
 *     panchang-plus; this module only merges them into verdicts a person can
 *     act on: begin, routine, or routine-only. A Rahu Kaal overlap overrides
 *     a favourable choghadiya — the override is printed, not hidden.
 *
 *   • Moon today — the Moon's exact contacts with the natal Sun, Moon, Lagna
 *     and grahas inside this local day, bisected to the second from the same
 *     ELP ephemeris as the panchang. "The Moon is opposite your natal Saturn
 *     at 14:23" is a geometry fact with a clock time; no sentence here says
 *     the day will go well or badly because of it.
 *
 * Everything is a pure function of (chart, panchang, instant, offset):
 * the same day always produces the same plan, the same contacts, the same hash.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const PP = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const api = factory(E, PP);
  if (isNode) module.exports = api;
  else root.SatyaCompanion = api;
})(typeof self !== 'undefined' ? self : this, function (E, PP) {
  'use strict';

  const DAY = 86400000;
  const mod = (x, m) => ((x % m) + m) % m;
  const r2 = x => Math.round(x * 100) / 100;
  const r4 = x => Math.round(x * 10000) / 10000;
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु',
    Lagna: 'लग्न'
  };
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function signInfo(lon) {
    const l = mod(lon, 360);
    const sign = Math.floor(l / 30);
    const deg = l - sign * 30;
    return {
      sign, signName: E.SIGNS[sign].name,
      degreeInSign: r2(deg),
      formatted: `${String(Math.floor(deg)).padStart(2, '0')}°${String(Math.floor((deg % 1) * 60)).padStart(2, '0')}'`
    };
  }

  /* ---------------- Big Three ---------------- */

  /**
   * Sun / Moon / Lagna in both zodiacs.
   * Tropical longitude = sidereal longitude + the chart's ayanamsa, so the
   * printed gap is exactly the ayanamsa the chart was cast with.
   */
  function bigThree(chart, opts) {
    if (!chart || !chart.byName || !chart.byName.Sun || !chart.byName.Moon || !isFinite(chart.ascendant)) {
      throw new Error('Big Three needs a built chart');
    }
    const o = opts || {};
    const ay = isFinite(chart.ayanamsa) ? chart.ayanamsa : 0;
    const certainty = o.birthTimeCertainty || (chart.profile && chart.profile.birthTimeCertainty) || 'Exact';
    const lagnaSign = chart.ascendantSign;
    const point = (key, label, symbol, lon, extra) => {
      const sid = signInfo(lon);
      const tro = signInfo(lon + ay);
      const meta = E.SIGNS[sid.sign];
      const grahaName = key === 'sun' ? 'Sun' : key === 'moon' ? 'Moon' : 'Lagna';
      return Object.assign({
        key, label, deva: DEVA[grahaName] || '', symbol,
        longitude: r4(mod(lon, 360)),
        sidereal: sid, tropical: tro,
        element: meta.element, modality: meta.modifier, ruler: meta.lord,
        houseFromLagna: key === 'lagna' ? 1 : mod(sid.sign - lagnaSign, 12) + 1,
        provisional: key === 'lagna' && certainty !== 'Exact'
      }, extra || {});
    };
    const moon = chart.byName.Moon;
    const nak = chart.moonNakshatra || moon.nakshatra || E.nakshatraFor(moon.longitude);
    const points = [
      point('sun', 'Sun', '☉', chart.byName.Sun.longitude),
      point('moon', 'Moon', '☽', moon.longitude, {
        nakshatra: nak ? { name: nak.name, lord: nak.lord, pada: nak.pada } : null
      }),
      point('lagna', 'Lagna · Rising', '↑', chart.ascendant, {
        lagnaLord: chart.lagnaLord || E.SIGNS[lagnaSign].lord
      })
    ];
    return {
      points,
      ayanamsa: r2(ay),
      ayanamsaSystem: chart.ayanamsaSystem || (chart.profile && chart.profile.ayanamsa) || 'Lahiri',
      note: `Sidereal signs are the Vedic zodiac Satya casts with; tropical signs are what western apps print. The two differ by exactly the ayanamsa (${r2(ay)}° for this chart) — both are computed from the same longitudes, so the difference is arithmetic, not opinion.`,
      determinismHash: hash(JSON.stringify({
        ay: Math.round(ay * 1e4),
        pts: points.map(p => [p.key, Math.round(mod(p.sidereal.sign * 30 + p.sidereal.degreeInSign, 360) * 1e4)])
      }))
    };
  }

  /** Plain-text Big Three, for the clipboard / share sheet. */
  function bigThreeText(bt, name) {
    const who = name ? `${name}'s Big Three · Satya\n` : 'Big Three · Satya\n';
    const lines = bt.points.map(p => {
      const extra = p.key === 'moon' && p.nakshatra
        ? ` · ${p.nakshatra.name} pada ${p.nakshatra.pada}`
        : p.key === 'lagna' ? ` · lord ${p.lagnaLord}` : '';
      const prov = p.provisional ? ' (provisional — birth time not exact)' : '';
      return `${p.symbol} ${p.label}: ${p.sidereal.signName} ${p.sidereal.formatted} sidereal · ${p.tropical.signName} ${p.tropical.formatted} tropical (${p.element} · ${p.modality}, ruled by ${p.ruler})${extra}${prov}`;
    });
    return who + lines.join('\n') + `\nZodiacs differ by the ayanamsa (${bt.ayanamsa}°). Hash ${bt.determinismHash}.`;
  }

  /* ---------------- Day plan ---------------- */

  // The traditional use of each choghadiya slot (Muhurta Chintamani order).
  const GUIDANCE = {
    Amrit: 'The nectar slot: beginnings, signing, first steps.',
    Shubh: 'The auspicious slot: starts, meetings and important work.',
    Labh: 'The gain slot: commerce, negotiation, asking.',
    Char: 'The movement slot: travel, errands, short tasks.',
    Udveg: 'An agitation-named slot: routine only, postpone launches.',
    Kaal: 'A hard-named slot: routine only, no beginnings.',
    Rog: 'A sickness-named slot: routine only, no new health ventures.'
  };
  const VERDICT_LABEL = {
    begin: 'Begin',
    routine: 'Routine',
    avoid: 'Routine only — avoid beginnings'
  };

  const overlaps = (aStart, aEnd, b) => {
    if (!b || !isFinite(b.startMin) || !isFinite(b.endMin)) return 0;
    return Math.max(0, Math.min(aEnd, b.endMin) - Math.max(aStart, b.startMin));
  };

  /**
   * Merge a panchangDay (panchang-plus) into one planned day:
   * choghadiya day+night slots, each with its hora lord at its midpoint,
   * Rahu Kaal / Abhijit overlaps, and a verdict. `nowMin` is the local
   * minute of day (0..1440) the plan is being read at; omit it for a
   * timeless plan (statuses stay null).
   */
  function dayPlan(panchang, opts) {
    const o = opts || {};
    const nowMin = isFinite(Number(o.nowMin)) ? Number(o.nowMin) : null;
    const base = {
      date: (panchang && panchang.date) || o.date || null,
      offsetMinutes: isFinite(Number(o.offsetMinutes)) ? Number(o.offsetMinutes) : null,
      sunrise: panchang ? panchang.sunrise : null,
      sunset: panchang ? panchang.sunset : null,
      polar: !!(panchang && panchang.polar),
      segments: [],
      nowIndex: -1,
      nextBegin: null,
      bestWindows: [],
      beforeSunrisePlan: !!(panchang && isFinite(panchang.sunriseMin) && nowMin != null && nowMin < panchang.sunriseMin),
      note: 'Choghadiya and hora are classical divisions of this place\'s day (from its own sunrise and sunset). A segment overlapping Rahu Kaal is downgraded and the overlap is printed. This orders the day; it does not promise how any hour will go.'
    };
    if (!panchang || !panchang.choghadiya || !Array.isArray(panchang.choghadiya.day)) {
      base.noPlanReason = 'No sunrise/sunset on this date at this latitude, so the day-based choghadiya and hora windows do not exist.';
      base.determinismHash = hash(JSON.stringify(['noplan', base.date, base.polar]));
      return base;
    }
    const horas = (panchang.hora && panchang.hora.list) || [];
    const kaal = panchang.kaal || {};
    const night = Array.isArray(panchang.choghadiya.night) ? panchang.choghadiya.night : [];
    const segs = panchang.choghadiya.day.map(s => Object.assign({}, s, { period: 'day' }))
      .concat(night.map(s => Object.assign({}, s, { period: 'night' })))
      .sort((a, b) => a.startMin - b.startMin);

    base.segments = segs.map((s, i) => {
      const mid = (s.startMin + s.endMin) / 2;
      const hora = horas.find(h => mid >= h.startMin && mid < h.endMin) || null;
      const rahuMin = overlaps(s.startMin, s.endMin, kaal.rahu);
      const abhijitMin = overlaps(s.startMin, s.endMin, kaal.abhijit);
      let verdict;
      if (rahuMin > 0 || s.quality === 'avoid') verdict = 'avoid';
      else if (s.quality === 'best' || s.quality === 'good') verdict = 'begin';
      else verdict = 'routine';
      const reasons = [`Choghadiya ${s.name} · classical quality ${s.quality}`];
      if (rahuMin > 0 && kaal.rahu) reasons.push(`Overlaps Rahu Kaal (${kaal.rahu.start}–${kaal.rahu.end}) — downgraded`);
      if (abhijitMin > 0 && kaal.abhijit) reasons.push(`Overlaps Abhijit (${kaal.abhijit.start}–${kaal.abhijit.end})`);
      // nowMin is a minute of the panchang date itself (0..1440). Night
      // slots after midnight carry startMin > 1440: on their own plan date
      // they are still ahead, and at 00:30 the *next* date's plan has taken
      // over with its own before-sunrise honesty — so no wrap is applied.
      const status = nowMin == null ? null
        : nowMin >= s.endMin ? 'past'
        : nowMin >= s.startMin && nowMin < s.endMin ? 'now'
        : 'upcoming';
      return {
        index: i,
        period: s.period,
        name: s.name, deva: s.deva || '', lord: s.lord || '',
        quality: s.quality || '',
        guidance: GUIDANCE[s.name] || '',
        startMin: Math.round(s.startMin), endMin: Math.round(s.endMin),
        start: s.start, end: s.end,
        minutes: Math.round(s.endMin - s.startMin),
        horaLord: hora ? (hora.lord || hora.name) : null,
        inRahuKaal: rahuMin > 0,
        inAbhijit: abhijitMin > 0,
        verdict, verdictLabel: VERDICT_LABEL[verdict],
        reasons,
        status
      };
    });
    base.span = base.segments.length
      ? { startMin: base.segments[0].startMin, endMin: base.segments[base.segments.length - 1].endMin }
      : null;
    if (nowMin != null) {
      base.nowIndex = base.segments.findIndex(s => s.status === 'now');
      const upcoming = base.segments.find(s => s.verdict === 'begin' && (s.status === 'now' || s.status === 'upcoming'));
      const minsUntil = seg => seg.status === 'now' ? 0 : Math.max(0, seg.startMin - nowMin);
      base.nextBegin = upcoming ? {
        name: upcoming.name, deva: upcoming.deva, start: upcoming.start, end: upcoming.end,
        when: upcoming.status === 'now' ? 'now' : 'upcoming',
        inMinutes: minsUntil(upcoming)
      } : null;
      base.bestWindows = base.segments.filter(s => s.verdict === 'begin' && s.status !== 'past').slice(0, 3);
    } else {
      base.bestWindows = base.segments.filter(s => s.verdict === 'begin').slice(0, 3);
    }
    base.determinismHash = hash(JSON.stringify({
      date: base.date,
      sun: [panchang.sunriseMin, panchang.sunsetMin],
      segs: base.segments.map(s => [s.name, s.startMin, s.verdict])
    }));
    return base;
  }

  /* ---------------- Day plan as a calendar file ---------------- */

  const pad2 = n => (n < 10 ? '0' : '') + n;
  function icsStamp(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate())
      + 'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function utf8Length(ch) {
    const c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  function fold(line) {
    const str = String(line);
    if (!str) return '';
    const parts = [];
    let cur = '', bytes = 0;
    for (const ch of str) {
      if (bytes + utf8Length(ch) > 75) { parts.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += utf8Length(ch);
    }
    parts.push(cur);
    return parts.filter(Boolean).join('\r\n');
  }

  /**
   * The plan's "begin" windows as an RFC 5545 calendar. UIDs derive from the
   * plan hash + date, so re-exporting the same day updates events in place.
   * Requires plan.date and plan.offsetMinutes (dayPlan stamps both when the
   * caller supplies them); without them an honest empty calendar is returned.
   */
  function planToICS(plan, opts) {
    const o = opts || {};
    const hashValue = o.hash || (plan && plan.determinismHash) || 'nodate';
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Satya//Day plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEscape('Satya · day plan' + (o.name ? ' · ' + o.name : '')),
      'X-SATYA-HASH:' + hashValue
    ];
    const begin = (plan && plan.segments || []).filter(s => s.verdict === 'begin');
    if (plan && plan.date && isFinite(Number(plan.offsetMinutes)) && begin.length) {
      const midnightUtc = E.toUtcMs(plan.date + 'T00:00', Number(plan.offsetMinutes));
      const stamp = icsStamp(midnightUtc);
      begin.forEach((s, idx) => {
        const at = midnightUtc + s.startMin * 60000;
        lines.push(
          'BEGIN:VEVENT',
          'UID:satya-plan-' + hashValue + '-' + s.index + '@satya',
          'DTSTAMP:' + stamp,
          'DTSTART:' + icsStamp(at),
          'DTEND:' + icsStamp(midnightUtc + s.endMin * 60000),
          'SUMMARY:' + icsEscape(`Satya day plan · begin (${s.name} choghadiya ${s.start}–${s.end})`),
          'DESCRIPTION:' + icsEscape([
            `${s.deva} ${s.name} choghadiya, ${s.start}–${s.end} local. ${s.guidance}`,
            s.horaLord ? `Hora lord in this slot: ${s.horaLord}.` : '',
            s.inAbhijit ? 'Partly inside Abhijit.' : '',
            'Classical window ordering from today\'s sunrise/sunset at this place — not a promise about the day. Hash ' + hashValue + '.'
          ].filter(Boolean).join(' ')),
          'CATEGORIES:' + icsEscape('Satya,day-plan'),
          'TRANSP:TRANSPARENT',
          'STATUS:CONFIRMED',
          'END:VEVENT'
        );
        void idx;
      });
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  /* ---------------- Moon today ---------------- */

  const ASPECTS = [
    { angle: 0, key: 'conjunction', label: 'conjunct', symbol: '☌' },
    { angle: 60, key: 'sextile', label: 'sextile', symbol: '⚹' },
    { angle: 90, key: 'square', label: 'square', symbol: '□' },
    { angle: 120, key: 'trine', label: 'trine', symbol: '△' },
    { angle: 180, key: 'opposition', label: 'opposite', symbol: '☍' }
  ];
  // Major aspects are computed only to the three personal points; conjunctions
  // to every graha. At ~13°/day that keeps a day to a handful of exact times,
  // each of them worth a clock reading.
  const ASPECT_POINTS = ['Sun', 'Moon', 'Lagna'];

  function localClockLabel(ms, offsetMinutes) {
    const d = new Date(ms + (offsetMinutes || 0) * 60000);
    return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  }

  /**
   * The Moon's exact contacts inside one local civil day.
   * @param {object} chart  buildChart output
   * @param {object} [opts] {atMs, offsetMinutes} — the day is the local day
   *   containing atMs at offsetMinutes (default: the chart profile's offset).
   */
  function moonContactsToday(chart, opts) {
    if (!chart || !chart.byName || !chart.byName.Moon) throw new Error('Moon contacts need a built chart');
    const o = opts || {};
    const off = isFinite(Number(o.offsetMinutes)) ? Number(o.offsetMinutes)
      : isFinite(Number(chart.profile && chart.profile.utcOffsetMinutes)) ? Number(chart.profile.utcOffsetMinutes) : 0;
    const at = isFinite(atMsSafe(o.atMs)) ? o.atMs : Date.now();
    const ay = chart.ayanamsaSystem || (chart.profile && chart.profile.ayanamsa) || 'Lahiri';
    const date = new Date(at + off * 60000).toISOString().slice(0, 10);
    const startMs = E.toUtcMs(date + 'T00:00', off);
    const endMs = startMs + DAY;

    const moonLonAt = ms => mod(E.moonLongitude(E.julianDay(ms)) - E.ayanamsa(E.julianDay(ms), ay), 360);
    const startLon = moonLonAt(startMs);
    const sweep = mod(moonLonAt(endMs) - startLon, 360);
    if (!(sweep > 0 && sweep < 180)) throw new Error('Moon sweep outside the expected range');
    const unwrappedEnd = startLon + sweep;
    // Unwrapped Moon longitude inside [startMs, endMs]: monotonic because the
    // day's sweep is well under 180°.
    const unwrappedAt = ms => startLon + mod(moonLonAt(ms) - startLon, 360);

    function bisectTo(targetUnwrapped) {
      let lo = startMs, hi = endMs;
      for (let i = 0; i < 44 && hi - lo > 1000; i++) {
        const mid = Math.floor((lo + hi) / 2);
        if (unwrappedAt(mid) < targetUnwrapped) lo = mid; else hi = mid;
      }
      return hi;
    }

    const natalPoint = name => {
      if (name === 'Lagna') return { name: 'Lagna', deva: DEVA.Lagna, longitude: mod(chart.ascendant, 360) };
      const p = chart.byName[name];
      return { name, deva: DEVA[name] || '', longitude: mod(p.longitude, 360) };
    };

    const candidates = [];
    for (const g of GRAHAS) candidates.push({ point: g, aspect: ASPECTS[0] });
    for (const name of ASPECT_POINTS) {
      for (const asp of ASPECTS.slice(1)) {
        candidates.push({ point: name, aspect: asp, dir: 1 });
        if (asp.angle !== 180) candidates.push({ point: name, aspect: asp, dir: -1 });
      }
    }
    // Lagna conjunction (the Moon over the rising degree) is a headline
    // contact even though Lagna has no graha row.
    if (!candidates.some(c => c.point === 'Lagna' && c.aspect.angle === 0)) {
      candidates.push({ point: 'Lagna', aspect: ASPECTS[0] });
    }

    const seen = new Set();
    const contacts = [];
    for (const cand of candidates) {
      const nat = natalPoint(cand.point);
      const targetAngle = mod(cand.aspect.angle === 180 ? nat.longitude + 180
        : cand.dir === -1 ? nat.longitude - cand.aspect.angle
        : nat.longitude + cand.aspect.angle, 360);
      const delta = mod(targetAngle - startLon, 360);
      // A target exactly at local midnight belongs to this day; one a full
      // sweep past the end does not.
      if (delta > sweep + 1e-9) continue;
      const targetUnwrapped = startLon + delta;
      const dedupeKey = cand.point + '|' + cand.aspect.key + '|' + (cand.dir || 0);
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      const atMs = delta === 0 ? startMs : bisectTo(targetUnwrapped);
      const exact = signInfo(targetAngle);
      const natInfo = signInfo(nat.longitude);
      contacts.push({
        at: atMs,
        localTime: localClockLabel(atMs, off),
        point: cand.point, pointDeva: nat.deva,
        aspect: cand.aspect.key, aspectLabel: cand.aspect.label,
        aspectAngle: cand.aspect.angle, symbol: cand.aspect.symbol,
        exactLongitude: r4(targetAngle),
        signName: exact.signName, degreeInSign: exact.degreeInSign, formatted: exact.formatted,
        natalLongitude: r4(nat.longitude),
        natalSignName: natInfo.signName, natalDegree: natInfo.formatted
      });
    }
    contacts.sort((a, b) => a.at - b.at);

    const ingresses = [];
    const firstBoundary = Math.ceil((startLon + 1e-9) / 30) * 30;
    for (let b = firstBoundary; b <= unwrappedEnd + 1e-9; b += 30) {
      const atMs = bisectTo(b);
      ingresses.push({
        at: atMs, localTime: localClockLabel(atMs, off),
        fromSignName: E.SIGNS[mod(Math.floor((b - 1e-9) / 30), 12)].name,
        toSignName: E.SIGNS[mod(Math.floor(b / 30), 12)].name,
        boundaryLongitude: r2(mod(b, 360))
      });
    }

    const startInfo = signInfo(startLon);
    const endInfo = signInfo(unwrappedEnd);
    return {
      date, offsetMinutes: off, startMs, endMs,
      path: {
        startLongitude: r4(startLon), endLongitude: r4(mod(unwrappedEnd, 360)),
        startSignName: startInfo.signName, startFormatted: startInfo.formatted,
        endSignName: endInfo.signName, endFormatted: endInfo.formatted,
        sweepDegrees: r2(sweep)
      },
      contacts, ingresses,
      note: 'Exact Moon contacts bisected to the second from the same ephemeris as the panchang. Conjunctions are computed to every natal graha and the Lagna; the major aspects (sextile, square, trine, opposition) to the Sun, Moon and Lagna. A contact is a geometry fact at a clock time — the tradition reads meaning into it, Satya prints the time and the degrees.',
      determinismHash: hash(JSON.stringify({
        date, off,
        contacts: contacts.map(c => [c.point, c.aspect, Math.round(c.at / 60000)]),
        path: [Math.round(startLon * 100), Math.round(unwrappedEnd * 100)]
      }))
    };
  }

  function atMsSafe(v) { return isFinite(Number(v)) && Number(v) > 0 ? Number(v) : NaN; }

  return {
    DEVA, GRAHAS, ASPECTS, GUIDANCE, VERDICT_LABEL,
    hash, signInfo, bigThree, bigThreeText,
    dayPlan, planToICS, moonContactsToday
  };
});
