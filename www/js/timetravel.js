/* Satya · काल यात्रा · the sky at any moment (UMD, pure)
 *
 * Today shows one instant: now. The year-ahead card shows exact contacts in
 * the future. Neither answers the question people actually ask next —
 * "what was the sky doing on <that day>, and what was it touching in my
 * chart?" This module answers exactly that, for any instant (a birth, a
 * wedding, an eclipse day, ten years from now), with the same honesty rules
 * as everything else in Satya:
 *
 *   • positions come from the one ephemeris (gochar.positionsAt), in the
 *     chart's own ayanamsa;
 *   • contacts use the same ASPECT_SET orbs the chart wheel draws, so the
 *     number printed here is the number the wheel would draw — never a
 *     private, wider orb invented for this card;
 *   • the dasha printed is the one running at that instant, and before the
 *     birth instant there is none — the module says so instead of letting
 *     dashaAt fall through to the last period of the life;
 *   • it is a snapshot. A contact at an instant is a geometric fact. The
 *     Moon moves ~13° a day, so its contacts are hours wide, and the output
 *     says that rather than letting a tight orb read as a lasting event.
 *
 * Nothing here forecasts. It measures a sky the way Today measures today's.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const G = isNode ? require('./gochar.js') : root.SatyaGochar;
  const PP = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const C = isNode ? require('./charts.js') : root.SatyaCharts;
  const api = factory(E, G, PP, C);
  if (isNode) module.exports = api;
  else root.SatyaTimeTravel = api;
})(typeof self !== 'undefined' ? self : this, function (E, G, PP, C) {
  'use strict';

  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु',
    Lagna: 'लग्न'
  };
  const DAY = 86400000;
  const YEAR_MS = 365.25 * DAY;
  const mod = (x, m) => ((x % m) + m) % m;
  const round = (x, n) => { const f = Math.pow(10, n); return Math.round(x * f) / f; };
  const houseFrom = (sign, baseSign) => mod(sign - baseSign, 12) + 1;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Local civil date at a UTC instant for a given offset in minutes. */
  function localDate(utcMs, offsetMinutes) {
    return new Date(utcMs + (offsetMinutes || 0) * 60000).toISOString().slice(0, 10);
  }

  /** Natal points a transit can touch: the Lagna and every natal graha. */
  function natalPoints(chart) {
    const pts = [{ graha: 'Lagna', deva: DEVA.Lagna, longitude: chart.ascendant, sign: chart.ascendantSign }];
    for (const g of GRAHAS) {
      const p = chart.byName[g];
      if (p) pts.push({ graha: g, deva: DEVA[g], longitude: p.longitude, sign: p.sign });
    }
    return pts;
  }

  /**
   * Every contact between the transiting grahas at one instant and the natal
   * points, under the wheel's own ASPECT_SET orbs, tightest first. The same
   * graha appears on both sides on purpose: transiting Jupiter conjunct
   * natal Jupiter is a return, and relabelling it a self-aspect would hide
   * the one contact people most often mean.
   */
  function contactsAt(chart, positions) {
    const pts = natalPoints(chart);
    const out = [];
    for (const g of GRAHAS) {
      const tp = positions[g];
      if (!tp) continue;
      for (const point of pts) {
        const sep = C.separation(tp.longitude, point.longitude);
        let best = null;
        for (const asp of C.ASPECT_SET) {
          const d = Math.abs(sep - asp.angle);
          if (d <= asp.orb && (!best || d < best.orb)) best = { asp, orb: d };
        }
        if (!best) continue;
        out.push({
          transit: g, transitDeva: DEVA[g],
          natal: point.graha, natalDeva: point.deva,
          key: best.asp.key, label: best.asp.label, angle: best.asp.angle,
          separation: round(sep, 2),
          orb: round(best.orb, 2),
          exact: best.orb < 1
        });
      }
    }
    out.sort((a, b) => (a.orb - b.orb) || a.transit.localeCompare(b.transit) || a.natal.localeCompare(b.natal));
    return out;
  }

  /**
   * The whole sky, read against one natal chart, at one instant.
   * @param {object} chart  buildChart output
   * @param {number} utcMs  the instant to measure (default: now)
   */
  function explore(chart, utcMs) {
    const at = isFinite(utcMs) ? utcMs : Date.now();
    const p = chart.profile || {};
    const off = Number(p.utcOffsetMinutes) || 0;
    const ay = chart.ayanamsaSystem || p.ayanamsa || 'Lahiri';
    const lat = Number(p.latitude), lon = Number(p.longitude);
    const jd = E.julianDay(at);
    const positions = G.positionsAt(at, ay).positions;
    const moonSign = chart.byName.Moon.sign;
    const lagnaSign = chart.ascendantSign;

    const sky = GRAHAS.map(g => {
      const cur = positions[g];
      const natal = chart.byName[g];
      return {
        graha: g, deva: DEVA[g],
        longitude: round(mod(cur.longitude, 360), 5),
        sign: cur.sign, signName: E.SIGNS[cur.sign].name,
        degree: round(mod(cur.longitude, 30), 2),
        retrograde: !!cur.retrograde,
        fromMoon: houseFrom(cur.sign, moonSign),
        fromLagna: houseFrom(cur.sign, lagnaSign),
        natalSign: natal ? natal.sign : null,
        sameSignAsNatal: natal ? cur.sign === natal.sign : false
      };
    });

    // The ascendant of that moment at the birth place — labelled as such,
    // because it is the sky's own Lagna, not the natal one.
    let skyAscendant = null;
    try {
      const asc = E.ascendantLongitude(jd, lat, lon, ay);
      const sign = Math.floor(mod(asc, 360) / 30);
      skyAscendant = {
        longitude: round(mod(asc, 360), 5), sign, signName: E.SIGNS[sign].name,
        degree: round(mod(asc, 30), 2)
      };
    } catch (err) { skyAscendant = null; }

    const contacts = contactsAt(chart, positions);
    const labels = G.phaseLabels(moonSign, positions.Saturn.sign, !!positions.Saturn.retrograde, positions.Jupiter.sign);

    const beforeBirth = at < chart.utcMs;
    let dasha;
    if (beforeBirth) {
      dasha = { beforeBirth: true, maha: null, antara: null, mahaEnd: null, antaraEnd: null };
    } else {
      const d = E.dashaAt(chart.dasha, at);
      dasha = d
        ? { beforeBirth: false, maha: d.maha, antara: d.antara, mahaEnd: d.mahaEnd, antaraEnd: d.antaraEnd }
        : { beforeBirth: false, unavailable: true, maha: null, antara: null, mahaEnd: null, antaraEnd: null };
    }

    const date = localDate(at, off);
    let panchang = null;
    try { panchang = PP.panchangDay(date, lat, lon, off, ay, at); } catch (err) { panchang = null; }

    const elongation = mod(positions.Moon.longitude - positions.Sun.longitude, 360);
    const nak = E.nakshatraFor(positions.Moon.longitude);

    const result = {
      at, date,
      weekday: new Date(at + off * 60000).getUTCDay(),
      place: p.place || 'the birth place',
      ayanamsa: ay,
      sky, skyAscendant, contacts,
      tightest: contacts.length ? contacts[0] : null,
      labels, dasha, beforeBirth,
      ageYears: round((at - chart.utcMs) / YEAR_MS, 2),
      panchang,
      moon: {
        sign: positions.Moon.sign, signName: E.SIGNS[positions.Moon.sign].name,
        nakshatra: nak.name, lord: nak.lord, pada: nak.pada,
        elongation: round(elongation, 2),
        illumination: round((1 - Math.cos(elongation * Math.PI / 180)) / 2 * 100, 1)
      },
      changedSigns: sky.filter(r => !r.sameSignAsNatal).length,
      notes: [
        'A snapshot, not a forecast: positions at one instant, read against the natal chart with the same orbs the chart wheel draws.',
        'The Moon moves about 13° a day, so a Moon contact is hours wide. Slow-graha contacts are the ones that last days to weeks.',
        'Before the birth instant there is no running dasha, and none is printed.',
        'Panchang limbs are for that local date at the birth place, at its sunrise — the same rule the calendar uses.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      date, minute: Math.floor(at / 60000), asc: Math.round(chart.ascendant * 1e6),
      sky: sky.map(r => [r.graha, r.sign, Math.round(r.degree * 10)]),
      contacts: contacts.slice(0, 8).map(c => [c.transit, c.natal, c.key])
    }));
    return result;
  }

  return { explore, contactsAt, natalPoints, localDate, hash, GRAHAS, DEVA };
});
