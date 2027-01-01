/* Satya · वर्ष आगे · the year ahead — exact transit contacts (UMD, pure)
 *
 * Every astrology app sells a "yearly horoscope": a page of prose written once
 * and sold to a million people. This is the opposite. It answers one narrow,
 * checkable question — *when, exactly, does a slow graha reach a degree that
 * matters in this chart?* — and nothing else.
 *
 * The method is deliberately dull. For each transiting graha (Saturn, Jupiter,
 * Rahu, Ketu, Mars) and each natal point (Lagna, Moon, Sun, and the graha's own
 * natal degree, which is what a Jupiter return is), we want the moments when
 *
 *     wrap180( transit(t) − (natal + aspect) ) = 0
 *
 * Sampling once a day is safe: the fastest graha here moves well under 1° a day,
 * so a sign change between two samples means exactly one crossing, and the
 * crossing is then bisected to the second. A slow graha that turns retrograde
 * over a degree crosses it three times — and this returns three dates, because
 * that is what actually happens, not the one date a printed almanac would give.
 *
 * What this is not: a prediction. An aspect date says a planet was at a degree.
 * Whether that matters is an interpretation, and the app treats it as one.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const D = isNode ? require('./dasha.js') : root.SatyaDasha;
  const api = factory(E, D);
  if (isNode) module.exports = api;
  else root.SatyaYearAhead = api;
})(typeof self !== 'undefined' ? self : this, function (E, D) {
  'use strict';

  const DAY = 86400000;
  const mod = (x, m) => ((x % m) + m) % m;
  const wrap180 = d => mod(d + 180, 360) - 180;

  const GRAHAS = ['Saturn', 'Jupiter', 'Rahu', 'Ketu', 'Mars'];

  const ASPECTS = [
    { angle: 0, key: 'conjunction', label: 'conjunct' },
    { angle: 180, key: 'opposition', label: 'opposite' },
    { angle: 90, key: 'square', label: 'square' },
    { angle: 270, key: 'square', label: 'square' }
  ];

  const DEVA = {
    Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };

  /** Sidereal longitude of one graha at a Julian day. */
  function longitudeOf(graha, jd, ayanamsaSystem) {
    const ay = E.ayanamsa(jd, ayanamsaSystem);
    if (graha === 'Rahu') return mod(E.moonNodeLongitude(jd) - ay, 360);
    if (graha === 'Ketu') return mod(E.moonNodeLongitude(jd) + 180 - ay, 360);
    return mod(E.planetGeocentricLongitude(graha, jd) - ay, 360);
  }

  function signAt(lon) { return Math.floor(mod(lon, 360) / 30); }

  /**
   * Exact date at which `graha` reaches `target` (sidereal), bisected.
   * Returns null if the pair does not straddle a crossing.
   */
  function solve(graha, target, t0, t1, aySystem) {
    let f0 = wrap180(longitudeOf(graha, t0 / DAY + 2440587.5, aySystem) - target);
    if (Math.abs(f0) < 1e-9) return t0;
    let lo = t0, hi = t1, fhi = wrap180(longitudeOf(graha, hi / DAY + 2440587.5, aySystem) - target);
    if (f0 * fhi > 0) return null;
    for (let i = 0; i < 42; i++) {
      const mid = (lo + hi) / 2;
      const fm = wrap180(longitudeOf(graha, mid / DAY + 2440587.5, aySystem) - target);
      if (f0 * fm > 0) { lo = mid; f0 = fm; } else { hi = mid; }
      if (hi - lo < 500) break;                 // half a second is enough
    }
    return Math.round((lo + hi) / 2);
  }

  /** Natal points worth tracking: the three the tradition reads, plus returns. */
  function pointsFor(chart) {
    const p = [
      { key: 'lagna', label: 'Lagna', lon: chart.ascendant, sign: chart.ascendantSign, degree: mod(chart.ascendant, 30) },
      { key: 'moon', label: 'Moon', lon: chart.byName.Moon.longitude, sign: chart.byName.Moon.sign, degree: chart.byName.Moon.degreeInSign },
      { key: 'sun', label: 'Sun', lon: chart.byName.Sun.longitude, sign: chart.byName.Sun.sign, degree: chart.byName.Sun.degreeInSign }
    ];
    // the graha's own natal degree is its return — the Jupiter return is the
    // one people actually ask about
    for (const g of ['Saturn', 'Jupiter']) {
      const pl = chart.byName[g];
      if (pl) p.push({ key: g.toLowerCase(), label: g + ' return', lon: pl.longitude, sign: pl.sign, degree: pl.degreeInSign, own: g });
    }
    return p;
  }

  /**
   * All exact contacts in the next `months` months.
   * @param {object} chart   buildChart output
   * @param {object} opts    {from: utcMs, months: number, grahas?: string[]}
   */
  function contacts(chart, opts) {
    const o = opts || {};
    const from = isFinite(o.from) ? o.from : Date.now();
    const months = o.months || 12;
    const to = from + months * 30.44 * DAY;
    const ay = chart.ayanamsaSystem || 'Lahiri';
    const grahas = o.grahas || GRAHAS;
    const points = pointsFor(chart);
    const out = [];

    for (const graha of grahas) {
      // one sample a day is enough for every graha in this list
      const samples = [];
      for (let t = from; t <= to; t += DAY) {
        samples.push({
          t,
          lon: longitudeOf(graha, t / DAY + 2440587.5, ay)
        });
      }
      for (const point of points) {
        if (point.own && point.own !== graha) continue;      // returns only for the same graha
        for (const aspect of ASPECTS) {
          const target = mod(point.lon + aspect.angle, 360);
          for (let i = 0; i < samples.length - 1; i++) {
            const f0 = wrap180(samples[i].lon - target);
            const f1 = wrap180(samples[i + 1].lon - target);
            // a crossing within a day; the |f| guard rejects the wrap jump
            if (Math.abs(f0) > 6 || Math.abs(f1) > 6) continue;
            if (f0 === 0 || (f0 < 0) === (f1 < 0)) continue;
            const at = solve(graha, target, samples[i].t, samples[i + 1].t, ay);
            if (at === null) continue;
            const lon = longitudeOf(graha, at / DAY + 2440587.5, ay);
            const speed = wrap180(longitudeOf(graha, (at + DAY) / DAY + 2440587.5, ay) - lon);
            out.push({
              graha, grahaDeva: DEVA[graha],
              aspect: aspect.key, aspectLabel: aspect.label,
              point: point.key, pointLabel: point.label,
              pointSignName: E.SIGNS[point.sign].name,
              pointDegree: point.degree,
              target: Math.round(target * 1e6) / 1e6,
              transitLongitude: Math.round(lon * 1e6) / 1e6,
              at,
              date: new Date(at).toISOString().slice(0, 10),
              retrograde: speed < 0,
              speed: Math.round(speed * 1000) / 1000
            });
          }
        }
      }
    }

    // Which Vimshottari period is running at each instant, and whether that
    // period and the sky agree. Two coincidences are worth naming: the period
    // lord is the graha doing the transiting, or the period lord owns the sign
    // being contacted. Those are the only "activation" claims this module makes,
    // and each one is printed with its reason so it can be argued with.
    if (D && chart.byName && chart.byName.Moon && isFinite(chart.utcMs)) {
      const timeline = D.birthTimeline(chart.byName.Moon.longitude, chart.utcMs);
      const pointLord = {};
      for (const pt of points) pointLord[pt.key] = E.SIGNS[pt.sign].lord;
      for (const c of out) {
        const maha = D.mahadashaAt(timeline, c.at);
        const antar = (D.subPeriods(maha.lord, maha.start, maha.end) || [])
          .find(p => c.at >= p.start && c.at < p.end);
        const reasons = [];
        if (maha.lord === c.graha) reasons.push('the mahadasha lord is the graha doing the transiting');
        if (antar && antar.lord === c.graha) reasons.push('the antardasha lord is the graha doing the transiting');
        if (antar && antar.lord === pointLord[c.point]) reasons.push('the antardasha lord owns the sign being contacted');
        c.maha = maha.lord;
        c.antar = antar ? antar.lord : null;
        c.activation = reasons;
        c.activated = reasons.length > 0;
      }
    }

    // a graha that hovers over a degree must not print the same contact twice
    out.sort((a, b) => a.at - b.at);
    const deduped = [];
    for (const row of out) {
      const twin = deduped.find(d => d.graha === row.graha && d.point === row.point
        && d.aspect === row.aspect && Math.abs(d.at - row.at) < 2 * DAY);
      if (!twin) deduped.push(row);
    }

    // ingresses: only the slow grahas. Mars changes sign six times a year and
    // nobody plans around it, so listing it would be noise dressed as detail.
    const ingresses = [];
    for (const graha of grahas.filter(g => g !== 'Mars')) {
      let prev = signAt(longitudeOf(graha, from / DAY + 2440587.5, ay));
      for (let t = from + DAY; t <= to; t += DAY) {
        const jd = t / DAY + 2440587.5;
        const sign = signAt(longitudeOf(graha, jd, ay));
        if (sign !== prev) {
          // bisect the boundary crossing of the sign's first degree
          let lo = t - DAY, hi = t;
          for (let i = 0; i < 40; i++) {
            const mid = (lo + hi) / 2;
            const s = signAt(longitudeOf(graha, mid / DAY + 2440587.5, ay));
            if (s === prev) lo = mid; else hi = mid;
          }
          const at = Math.round((lo + hi) / 2);
          ingresses.push({
            graha, grahaDeva: DEVA[graha], at,
            date: new Date(at).toISOString().slice(0, 10),
            fromSign: prev, toSign: sign,
            fromSignName: E.SIGNS[prev].name, toSignName: E.SIGNS[sign].name,
            // direction from the sky on either side of the crossing, not from a guess
            retrograde: wrap180(longitudeOf(graha, (at + 3.6e6) / DAY + 2440587.5, ay)
              - longitudeOf(graha, (at - 3.6e6) / DAY + 2440587.5, ay)) < 0
          });
          prev = sign;
          t += DAY;                      // skip the day we just resolved
        }
      }
    }

    const result = {
      from, to, months,
      contacts: deduped,
      ingresses,
      byGraha: grahas.map(g => ({
        graha: g, deva: DEVA[g],
        contacts: deduped.filter(c => c.graha === g).length,
        ingresses: ingresses.filter(i => i.graha === g).length
      })),
      notes: [
        'An aspect date is a degree, not a prediction: it says a graha was at that point of the zodiac on that day. What follows from it is interpretation, and Satya keeps those two things apart on purpose.',
        'A slow graha that turns retrograde over a natal degree crosses it three times. You get three dates, because three is what happens — a printed almanac that shows one is simplifying.',
        'Conjunction, opposition and both squares are listed because those are the aspects with a settled orb convention. Trines and sextiles are not listed: the texts disagree about their orb, and a date with no agreed definition is worse than no date.',
        'A date is marked as activated only when the Vimshottari period running at that instant names the same graha as the transit, or the antardasha lord owns the sign being contacted. The reason is printed on the row; the technique is disputed, so it is labelled rather than scored.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      asc: Math.round(chart.ascendant * 1e6),
      from: Math.floor(from / DAY),
      months,
      rows: deduped.map(c => [c.graha, c.point, c.aspect, c.date])
    }));
    return result;
  }


  /* ---------------- Calendar export (RFC 5545) ----------------
   * A date you cannot put in a calendar is a date you will forget. The file is
   * generated with no library, no server and no network, and it is byte-for-byte
   * reproducible: the UIDs are derived from the result hash and the window
   * start, so re-exporting the same chart never leaves duplicate events behind
   * in the calendar app — the calendar updates them in place instead.
   */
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
  /** Fold to 75 octets per line, continuation lines starting with one space. */
  function fold(line) {
    const str = String(line);
    if (!str) return '';
    const parts = [];
    let cur = '', bytes = 0;
    for (const ch of str) {
      const w = utf8Length(ch);
      if (bytes + w > 75) { parts.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += w;
    }
    parts.push(cur);
    return parts.join('\r\n');
  }

  /**
   * The year ahead as an .ics calendar.
   * @param {object} result  output of contacts()
   * @param {object} opts    {name, ayanamsa, hash}
   * @returns {string} CRLF-terminated RFC 5545 text
   */
  function toICS(result, opts) {
    const o = opts || {};
    const hashValue = o.hash || result.determinismHash;
    const uidBase = hashValue + '-' + Math.floor((result.from || 0) / DAY);
    const stamp = icsStamp(result.from || 0);
    const rows = [];
    for (const c of result.contacts) {
      const rx = c.retrograde ? ' (R)' : '';
      const degree = c.pointDegree.toFixed(2);
      const why = c.activated
        ? 'Dasha confluence: ' + c.activation.join('; ') + '.'
        : 'No dasha confluence: the Vimshottari period at this instant does not name this graha.';
      rows.push({
        at: c.at,
        summary: c.graha + rx + ' ' + c.aspectLabel + ' natal ' + c.pointLabel + ' (' + c.pointSignName + ' ' + degree + '\u00b0)',
        description: [
          'Transiting ' + c.graha + ' reached ' + c.transitLongitude.toFixed(4) + '\u00b0 sidereal,',
          'exactly ' + (c.aspect === 'conjunction' ? 'conjunct' : c.aspect === 'opposition' ? 'opposite' : 'square')
            + ' natal ' + c.pointLabel + ' at ' + c.pointSignName + ' ' + degree + '\u00b0.',
          'Vimshottari at this instant: ' + (c.maha || '?') + ' / ' + (c.antar || '?') + '.',
          why,
          'Computed from VSOP87 positions in Satya; not an almanac date, and not a prediction.',
          'Hash ' + hashValue + '.'
        ].join(' '),
        category: 'contact'
      });
    }
    for (const i of result.ingresses) {
      const rx = i.retrograde ? ' (R)' : '';
      rows.push({
        at: i.at,
        summary: i.graha + rx + ' enters ' + i.toSignName,
        description: [
          'Transiting ' + i.graha + ' crossed from ' + i.fromSignName + ' into ' + i.toSignName
            + (i.retrograde ? ' moving retrograde' : ' moving direct') + '.',
          'Bisected to the second from daily samples of the same VSOP87 ephemeris Satya uses everywhere else.',
          'Hash ' + hashValue + '.'
        ].join(' '),
        category: 'ingress'
      });
    }
    rows.sort((a, b) => a.at - b.at);

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Satya//The year ahead//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEscape('Satya \u00b7 the year ahead' + (o.name ? ' \u00b7 ' + o.name : '')),
      'X-WR-CALDESC:' + icsEscape('Exact transit contacts computed from the birth chart'
        + (o.ayanamsa ? ' (' + o.ayanamsa + ' ayanamsa)' : '') + '. Hash ' + hashValue + '.'),
      'X-SATYA-HASH:' + hashValue
    ];
    rows.forEach((r, idx) => {
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + uidBase + '-' + idx + '@satya',
        'DTSTAMP:' + stamp,
        'DTSTART:' + icsStamp(r.at),
        'SUMMARY:' + icsEscape(r.summary),
        'DESCRIPTION:' + icsEscape(r.description),
        'CATEGORIES:' + icsEscape('Satya,' + r.category),
        'TRANSP:TRANSPARENT',
        'STATUS:CONFIRMED',
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { GRAHAS, ASPECTS, DEVA, contacts, toICS, longitudeOf, solve, pointsFor, hash };
});
