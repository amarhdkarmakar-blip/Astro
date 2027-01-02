/* Satya · दिन योजना · today planner + the next 30 days, dated (UMD, pure)
 *
 * The two screens every Indian astrology app is opened for at 9 a.m. are
 * "when is Rahu Kaal / the good time today?" and "what does this month hold?"
 * Incumbents answer the first with a generic table for another city and the
 * second with a month of prose written in advance. Satya already computes
 * both skies honestly — this module simply lays them out as a day and a
 * month a person can act on:
 *
 *   • planForDate — today's whole arc at *your* place: the eight day and
 *     eight night choghadiya segments from sunrise to next sunrise, each
 *     printed with its classical quality and overlaid with the kaal windows
 *     (Rahu Kaal, Yamaganda, Gulika, Abhijit) that fall inside it, plus the
 *     running hora. "Good to begin" is nothing more invented than the
 *     choghadiya quality the panchang tables already assign (Amrit best,
 *     Shubh/Labh good), with segments Rahu Kaal or Yamaganda overlaps kept
 *     out — the same exclusion the muhurta finder already applies. "Avoid"
 *     is the printed opposite: avoid-quality choghadiya and the kaal
 *     windows themselves. A classification of time, never a promise about
 *     what the time will do.
 *
 *   • outlook — the next 30 days as dated facts from engines that already
 *     exist: exact slow-graha contacts and sign ingresses bisected to the
 *     second (yearahead), Vimshottari mahadasha/antardasha change dates
 *     read off the chart's own tiling, festivals computed from tithi and
 *     solar ingress (festival calendar), and grahan with local visibility
 *     at the reader's place (grahan). Sorted, deduplicated, hash-stamped,
 *     and exportable as a reproducible .ics file — a calendar the reader's
 *     own phone holds, because Satya sends nothing anywhere.
 *
 * Nothing here forecasts an event. A date says a graha was at a degree, a
 * dasha changed, a festival falls, an eclipse is visible from here.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const PAN = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const YA = isNode ? require('./yearahead.js') : root.SatyaYearAhead;
  const FEST = isNode ? require('./festival.js') : root.SatyaFestival;
  const GRAHAN = isNode ? require('./grahan.js') : root.SatyaGrahan;
  const api = factory(E, PAN, YA, FEST, GRAHAN);
  if (isNode) module.exports = api;
  else root.SatyaDayPlanner = api;
})(typeof self !== 'undefined' ? self : this, function (E, PAN, YA, FEST, GRAHAN) {
  'use strict';

  const DAY = 86400000;
  const pad2 = n => (n < 10 ? '0' : '') + n;
  const round2 = x => Math.round(x * 100) / 100;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function localDateAt(utcMs, offsetMinutes) {
    return new Date(utcMs + (Number(offsetMinutes) || 0) * 60000).toISOString().slice(0, 10);
  }

  function localMinutesAt(utcMs, offsetMinutes) {
    const d = new Date((isFinite(utcMs) ? utcMs : Date.now()) + (Number(offsetMinutes) || 0) * 60000);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  }

  const KAAL_LABELS = [
    ['rahu', 'Rahu Kaal'],
    ['yamaganda', 'Yamaganda'],
    ['gulika', 'Gulika'],
    ['abhijit', 'Abhijit']
  ];

  const overlaps = (aStart, aEnd, b) => !!(b && isFinite(b.startMin) && aStart < b.endMin && b.startMin < aEnd);

  /**
   * Lay one panchang-plus day out as a planner. Pure over the panchangDay
   * result, so the tiling and flags can be tested on a synthetic day.
   * Segments tile sunrise → next sunrise exactly (8 day + 8 night
   * choghadiya); at the polar edge the day has no sunrise-anchored windows
   * and the planner says so instead of inventing a grid.
   */
  function planDay(panchang, opts) {
    const o = opts || {};
    const offset = Number(o.utcOffsetMinutes) || 0;
    const nowMs = isFinite(o.nowMs) ? o.nowMs : Date.now();
    const nowMin = localMinutesAt(nowMs, offset);
    const today = panchang ? panchang.date || localDateAt(nowMs, offset) : localDateAt(nowMs, offset);
    const isToday = today === localDateAt(nowMs, offset);
    const kaal = (panchang && panchang.kaal) || {};
    const dayChog = (panchang && panchang.choghadiya && panchang.choghadiya.day) || [];
    const nightChog = (panchang && panchang.choghadiya && panchang.choghadiya.night) || [];
    const horas = (panchang && panchang.hora && panchang.hora.list) || [];

    const segments = dayChog.concat(nightChog)
      .slice()
      .sort((a, b) => a.startMin - b.startMin)
      .map((w, i) => {
        const flags = KAAL_LABELS.filter(([key]) => overlaps(w.startMin, w.endMin, kaal[key])).map(([, label]) => label);
        const isNow = isToday && nowMin >= w.startMin && nowMin < w.endMin;
        return {
          index: i + 1,
          name: w.name,
          deva: w.deva || '',
          lord: w.lord || '',
          quality: w.quality || '',
          period: w.endMin > 1440 || (isFinite(panchang && panchang.sunsetMin) && w.startMin >= panchang.sunsetMin) ? 'night' : 'day',
          startMin: Math.round(w.startMin * 10) / 10,
          endMin: Math.round(w.endMin * 10) / 10,
          start: w.start,
          end: w.end,
          flags,
          past: isToday && w.endMin <= nowMin,
          upcoming: isToday && w.startMin >= nowMin,
          isNow
        };
      });

    // "good to begin": classical best/good choghadiya, kept out of Rahu Kaal
    // and Yamaganda — the same exclusion the muhurta finder applies.
    const goodToBegin = segments.filter(s => (s.quality === 'best' || s.quality === 'good')
      && !s.flags.includes('Rahu Kaal') && !s.flags.includes('Yamaganda'));
    const avoid = segments.filter(s => s.quality === 'avoid'
      || s.flags.includes('Rahu Kaal') || s.flags.includes('Yamaganda'));
    const nextGood = goodToBegin.find(s => s.isNow || s.upcoming) || null;
    const horaNow = horas.find(h => nowMin >= h.startMin && nowMin < h.endMin) || null;

    const out = {
      date: today,
      isToday,
      polar: !!(panchang && panchang.polar),
      sunrise: panchang ? panchang.sunrise : null,
      sunset: panchang ? panchang.sunset : null,
      nextSunrise: panchang ? panchang.nextSunrise : null,
      weekday: panchang ? panchang.weekday : null,
      weekdayDeva: panchang ? panchang.weekdayDeva : '',
      tithi: panchang ? panchang.tithi : null,
      nakshatra: panchang ? panchang.nakshatra : null,
      rahuKaal: panchang ? panchang.rahuKaal : null,
      kaal,
      segments,
      goodToBegin,
      avoid,
      nextGood,
      now: {
        localMinutes: nowMin,
        segment: segments.find(s => s.isNow) || null,
        hora: horaNow ? { lord: horaNow.lord || horaNow.name, name: horaNow.name, start: horaNow.start, end: horaNow.end, day: !!horaNow.day } : null,
        inRahuKaal: overlaps(nowMin, nowMin + 1, kaal.rahu),
        inAbhijit: overlaps(nowMin, nowMin + 1, kaal.abhijit),
        beforeSunrise: !!(panchang && isFinite(panchang.sunriseMin) && nowMin < panchang.sunriseMin)
      },
      notes: [
        'Choghadiya names and qualities are the classical panchang tables (Muhurta Chintamani / standard practice) computed from this place\u2019s sunrise and sunset for this date \u2014 a panchang for another city will differ by the difference in sunrise.',
        '\u201CGood to begin\u201D means Amrit, Shubh or Labh choghadiya (the tables\u2019 best/good qualities) with no Rahu Kaal or Yamaganda overlapping \u2014 the same exclusion Satya\u2019s muhurta finder applies. \u201CAvoid\u201D is the printed opposite: avoid-quality choghadiya plus the Rahu/Yamaganda windows.',
        'A window label classifies the time; it does not promise what will happen in it.'
      ]
    };
    out.determinismHash = hash(JSON.stringify({
      date: today,
      seg: segments.map(s => [s.name, Math.round(s.startMin), Math.round(s.endMin), s.quality]),
      rahu: out.rahuKaal || '-'
    }));
    return out;
  }

  /** The planner for a local date at a place — panchangDay, laid out. */
  function planForDate(dateStr, latitude, longitude, utcOffsetMinutes, ayanamsa, nowMs) {
    const p = PAN.panchangDay(dateStr, latitude, longitude, utcOffsetMinutes, ayanamsa, nowMs);
    const plan = planDay(p, { nowMs: isFinite(nowMs) ? nowMs : Date.now(), utcOffsetMinutes });
    plan.place = { latitude: Number(latitude), longitude: Number(longitude), utcOffsetMinutes: Number(utcOffsetMinutes) || 0 };
    plan.ayanamsa = ayanamsa || 'Lahiri';
    return plan;
  }

  /** Filter a plan by lens: 'all' | 'good' (good to begin) | 'avoid'. */
  function lens(plan, kind) {
    if (!plan || !plan.segments) return [];
    if (kind === 'good') return plan.goodToBegin || [];
    if (kind === 'avoid') return plan.avoid || [];
    return plan.segments;
  }

  /* ---------------- the next 30 days ---------------- */

  function outlook(chart, atMs, opts) {
    if (!chart || !chart.byName || !chart.byName.Moon) throw new Error('Outlook needs a built chart');
    const o = opts || {};
    const from = isFinite(atMs) ? atMs : Date.now();
    const days = Math.max(1, Math.min(62, Math.round(Number(o.days) || 30)));
    const to = from + days * DAY;
    const offset = Number(o.utcOffsetMinutes != null ? o.utcOffsetMinutes : (chart.profile && chart.profile.utcOffsetMinutes)) || 0;
    const ay = o.ayanamsa || chart.ayanamsaSystem || 'Lahiri';
    const lat = Number(o.latitude != null ? o.latitude : (chart.profile && chart.profile.latitude));
    const lon = Number(o.longitude != null ? o.longitude : (chart.profile && chart.profile.longitude));
    const events = [];

    // exact slow-graha contacts + ingresses, bisected to the second
    const ya = YA.contacts(chart, { from, months: days / 30.44 });
    for (const c of ya.contacts) {
      if (c.at >= to) continue;
      events.push({
        kind: 'contact', at: c.at, date: localDateAt(c.at, offset),
        title: `${c.grahaDeva} ${c.graha}${c.retrograde ? ' \u211e' : ''} ${c.aspectLabel} natal ${c.pointLabel}`,
        detail: `${c.pointSignName} ${Number(c.pointDegree).toFixed(2)}\u00b0${c.activated && c.activation && c.activation.length ? ' \u00b7 activated: ' + c.activation.join('; ') : ''}`,
        source: 'Exact transit contact · year-ahead engine'
      });
    }
    for (const g of ya.ingresses) {
      if (g.at >= to) continue;
      events.push({
        kind: 'ingress', at: g.at, date: localDateAt(g.at, offset),
        title: `${g.grahaDeva} ${g.graha} enters ${g.toSignName}`,
        detail: `${g.fromSignName} \u2192 ${g.toSignName} sidereal${g.retrograde ? ' \u00b7 moving retrograde' : ''}`,
        source: 'Slow-graha sign ingress · bisected'
      });
    }

    // The Moon changes sign every ~2.3 days and the five starred grahas
    // turn retrograde a few times a year — the two dated sky facts a
    // monthly horoscope page sells as prose. Here both are bisected from
    // the same ephemeris and printed with the longitude they happen at.
    const wrap180 = d => ((d + 180) % 360 + 360) % 360 - 180;
    const lonOf = (g, ms) => {
      const jd = ms / DAY + 2440587.5;
      if (g === 'Moon') return ((E.moonLongitude(jd) - E.ayanamsa(jd, ay)) % 360 + 360) % 360;
      return YA.longitudeOf(g, jd, ay);
    };
    const signAt = lon => Math.floor((((lon % 360) + 360) % 360) / 30);

    { // Moon sign ingresses (daily samples are safe: the Moon dwells ~2.3d a sign)
      let prev = signAt(lonOf('Moon', from));
      for (let t = from + DAY; t <= to; t += DAY) {
        const s = signAt(lonOf('Moon', t));
        if (s !== prev) {
          let lo = t - DAY, hi = t;
          for (let i = 0; i < 40; i++) {
            const mid = (lo + hi) / 2;
            if (signAt(lonOf('Moon', mid)) === prev) lo = mid; else hi = mid;
          }
          const at = Math.round((lo + hi) / 2);
          const nak = E.nakshatraFor(lonOf('Moon', at));
          events.push({
            kind: 'ingress', at, date: localDateAt(at, offset),
            title: `Moon enters ${E.SIGNS[s].name}`,
            detail: `${E.SIGNS[prev].name} \u2192 ${E.SIGNS[s].name} sidereal \u00b7 in ${nak.name}`,
            source: 'Moon sign ingress · bisected from the same ephemeris'
          });
          prev = s;
          t += DAY;
        }
      }
    }

    { // retrograde/direct stations: the day a graha's daily motion changes sign
      for (const g of ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']) {
        const delta = ms => wrap180(lonOf(g, ms + DAY / 2) - lonOf(g, ms - DAY / 2));
        let prevMs = from, prevSign = Math.sign(delta(from));
        for (let t = from + DAY; t <= to; t += DAY) {
          const sg = Math.sign(delta(t));
          if (sg !== 0 && prevSign !== 0 && sg !== prevSign) {
            let lo = prevMs, hi = t;
            for (let i = 0; i < 36; i++) {
              const mid = (lo + hi) / 2;
              if (Math.sign(delta(mid)) === prevSign) lo = mid; else hi = mid;
            }
            const at = Math.round((lo + hi) / 2);
            const lon = lonOf(g, at);
            events.push({
              kind: 'station', at, date: localDateAt(at, offset),
              title: `${g} turns ${sg < 0 ? 'retrograde \u211e' : 'direct'}`,
              detail: `Stationary at ${E.SIGNS[signAt(lon)].name} ${(lon % 30).toFixed(2)}\u00b0 sidereal`,
              source: 'Station bisected from daily motion · same ephemeris'
            });
            prevSign = sg;
          }
          prevMs = t;
          if (sg !== 0) prevSign = sg;
        }
      }
    }

    // Vimshottari change dates, read off the chart's own tiling. A
    // mahadasha start and its first antardasha start are the same instant;
    // that instant prints once, as the mahadasha change.
    const majors = (chart.dasha && chart.dasha.major) || [];
    const mahaStarts = new Set(majors.map(m => Math.round(m.start)));
    for (const m of majors) {
      if (m.start >= from && m.start < to) {
        const firstAd = (m.antardashas || [])[0];
        events.push({
          kind: 'dasha', at: Math.round(m.start), date: localDateAt(m.start, offset),
          title: `Mahadasha changes to ${m.lord}`,
          detail: firstAd ? `Running ${m.lord} / ${firstAd.lord} from this date` : `Mahadasha ${m.lord} begins`,
          source: 'Vimshottari tiling from the birth Moon'
        });
      }
      for (const a of m.antardashas || []) {
        if (a.start >= from && a.start < to && !mahaStarts.has(Math.round(a.start))) {
          events.push({
            kind: 'dasha', at: Math.round(a.start), date: localDateAt(a.start, offset),
            title: `Antardasha changes to ${a.lord}`,
            detail: `Running ${m.lord} / ${a.lord} from this date`,
            source: 'Vimshottari tiling from the birth Moon'
          });
        }
      }
    }

    // festivals in the window, computed from tithi + solar ingress. The
    // festival engine needs a place for its sunrise checks; without one it
    // still dates the solar festivals, so only pass what we have.
    const fromDate = localDateAt(from, offset);
    const toDate = localDateAt(to, offset);
    const festOpts = { ayanamsa: ay, utcOffsetMinutes: offset };
    if (isFinite(lat)) festOpts.latitude = lat;
    if (isFinite(lon)) festOpts.longitude = lon;
    for (const f of FEST.upcoming(fromDate, festOpts, 24)) {
      if (f.date > toDate) continue;
      events.push({
        kind: 'festival', at: Date.parse(f.date + 'T12:00:00Z') - offset * 60000, date: f.date, allDay: true,
        title: f.name,
        detail: `${f.rule} \u2014 ${f.note || ''}`.trim(),
        source: 'Festival calendar \u00b7 computed from tithi and solar ingress'
      });
    }

    // eclipses in the window, with visibility at this place
    if (isFinite(lat) && isFinite(lon) && GRAHAN && GRAHAN.forPlace) {
      const gr = GRAHAN.forPlace({ fromMs: from, toMs: to, latitude: lat, longitude: lon, ayanamsa: ay, chart });
      for (const r of gr.rows) {
        const vis = r.local && r.local.visible;
        events.push({
          kind: 'grahan', at: r.peak, date: localDateAt(r.peak, offset),
          title: r.title,
          detail: `${r.sidereal.signName} ${r.sidereal.nakshatra} \u00b7 ${vis ? 'visible from your place' : 'not visible from your place'}${r.sutak && r.sutak.applies ? ' \u00b7 sutak kept (see Grahan card)' : ''}`,
          source: 'Grahan computed for this place \u00b7 VSOP87/ELP-2000'
        });
      }
    }

    events.sort((a, b) => (a.at - b.at) || String(a.title).localeCompare(String(b.title)));
    const deduped = [];
    for (const e of events) {
      const twin = deduped.find(d => d.kind === e.kind && d.title === e.title && Math.abs(d.at - e.at) < DAY);
      if (!twin) deduped.push(e);
    }
    const counts = {};
    for (const e of deduped) counts[e.kind] = (counts[e.kind] || 0) + 1;

    const out = {
      from, to, days,
      fromDate, toDate,
      ayanamsa: ay,
      events: deduped,
      counts,
      notes: [
        'Every line is a dated fact from an engine already in the app: a graha at a degree, a sign entered, a dasha changing, a festival computed from the tithi, an eclipse visible (or not) from your place.',
        'Nothing here forecasts an event in your life. The date is checkable in the sky or in the chart\u2019s own tiling; what you make of it is interpretation, and Satya keeps those apart on purpose.',
        'Export adds these dates to your own calendar file (.ics) with stable IDs \u2014 re-exporting updates them instead of duplicating. Satya sends no reminders and holds no calendar of yours.'
      ]
    };
    out.determinismHash = hash(JSON.stringify([
      Math.round(chart.ascendant * 1e6), Math.floor(from / DAY), days, ay,
      deduped.map(e => [e.kind, e.date, e.title])
    ]));
    return out;
  }

  /* ---------------- share text ---------------- */

  function plannerText(plan, opts) {
    if (!plan) throw new Error('plannerText needs a plan');
    const o = opts || {};
    const lines = [
      `Satya day planner · ${plan.date}${plan.weekday ? ' · ' + plan.weekday : ''}${o.placeLabel ? ' · ' + o.placeLabel : ''}`,
      `Sunrise ${plan.sunrise || '\u2014'} \u00b7 Sunset ${plan.sunset || '\u2014'} \u00b7 Rahu Kaal ${plan.rahuKaal || '\u2014'}`
    ];
    if (plan.now && plan.now.segment) {
      const s = plan.now.segment;
      lines.push(`Right now: ${s.deva} ${s.name} choghadiya (${s.start}\u2013${s.end}, ${s.quality})${s.flags.length ? ' \u00b7 overlapping ' + s.flags.join(', ') : ''}.`);
    }
    if (plan.nextGood) {
      const s = plan.nextGood;
      lines.push(`Good to begin ${s.isNow ? 'now' : 'next'}: ${s.deva} ${s.name} ${s.start}\u2013${s.end} (${s.quality}).`);
    }
    lines.push('Windows are the classical choghadiya/kaal classification computed for this place \u2014 not a forecast. Hash ' + plan.determinismHash + '.');
    return lines.join('\n');
  }

  function outlookText(result, opts) {
    const o = opts || {};
    const limit = Math.max(1, Math.min(60, Math.round(Number(o.limit) || 15)));
    const lines = [
      `Satya · next ${result.days} days, dated (${result.fromDate} \u2192 ${result.toDate})`,
      ...result.events.slice(0, limit).map(e => `${e.date} \u00b7 ${e.title}${e.detail ? ' \u2014 ' + e.detail : ''}`),
      `Dated facts, not forecasts. Hash ${result.determinismHash}.`
    ];
    return lines.join('\n');
  }

  /* ---------------- calendar export (RFC 5545) ---------------- */

  function icsStamp(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate())
      + 'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  function icsDate(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate());
  }
  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function utf8Length(ch) {
    const c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  /** Fold to 75 octets per line, continuation lines starting with one space. */
  function fold(line) {
    const str = String(line);
    let cur = '', bytes = 0;
    const parts = [];
    for (const ch of str) {
      const w = utf8Length(ch);
      if (bytes + w > 75) { parts.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += w;
    }
    parts.push(cur);
    return parts.join('\r\n');
  }

  /**
   * The next-30-days outlook as an .ics calendar. UIDs derive from each
   * event's own kind+instant+title, so re-exporting the same window updates
   * events in the reader's calendar instead of duplicating them, and the
   * DTSTAMP is the window start — the file is byte-for-byte reproducible.
   */
  function toICS(result, opts) {
    const o = opts || {};
    if (!result || !result.events) throw new Error('toICS needs an outlook result');
    const stamp = icsStamp(result.from || 0);
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Satya//Day planner//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEscape('Satya · next ' + result.days + ' days' + (o.name ? ' · ' + o.name : '')),
      'X-WR-CALDESC:' + icsEscape('Dated facts computed in Satya (contacts, ingresses, dasha changes, festivals, grahan). Not forecasts. Hash ' + result.determinismHash + '.'),
      'X-SATYA-HASH:' + result.determinismHash
    ];
    for (const e of result.events) {
      const uid = 'satya30-' + hash(e.kind + '|' + e.at + '|' + e.title) + '@satya';
      lines.push('BEGIN:VEVENT', 'UID:' + uid, 'DTSTAMP:' + stamp);
      if (e.allDay) {
        lines.push('DTSTART;VALUE=DATE:' + icsDate(e.at));
        lines.push('DTEND;VALUE=DATE:' + icsDate(e.at + DAY));
      } else {
        lines.push('DTSTART:' + icsStamp(e.at));
        lines.push('DTEND:' + icsStamp(e.at + 3600000));
      }
      lines.push('SUMMARY:' + icsEscape('Satya · ' + e.title));
      lines.push('DESCRIPTION:' + icsEscape([e.detail, e.source, 'Computed in Satya. Hash ' + result.determinismHash + '.'].filter(Boolean).join(' ')));
      lines.push('CATEGORIES:' + icsEscape('Satya,' + e.kind));
      lines.push('TRANSP:TRANSPARENT', 'STATUS:CONFIRMED', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  return {
    planDay, planForDate, lens, outlook, plannerText, outlookText, toICS, hash, KAAL_LABELS
  };
});
