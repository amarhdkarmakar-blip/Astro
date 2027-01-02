/* Satya · आज · today's brief (UMD, pure)
 *
 * The daily screen is the one people actually open an astrology app for, and it
 * is the one most easily faked: a paragraph of seasonal prose, the same for
 * everyone born under a sign, written months in advance. Satya cannot write that
 * and will not. What it can do is answer, for *today*, the questions that have
 * exact answers:
 *
 *   • the panchang at your own place — tithi, nakshatra, yoga, karana, sunrise,
 *     sunset and Rahu Kaal, computed from the sky rather than read from a table;
 *   • where every graha actually is at this moment, in the sidereal zodiac, and
 *     which house of *your* Moon and *your* Lagna it occupies;
 *   • what changed since your last visit (or since yesterday, on a first
 *     visit) — a sign change or a retrograde flip, which are the events that
 *     make a day different from the day before;
 *   • the classical transit flags (Sade Sati phase, Kantaka Shani, Jupiter's
 *     gochar) named with the rule that produced them, or nothing if nothing
 *     applies;
 *   • the next few *exact* dated contacts, so "when" has an answer to the day.
 *
 * What it does not do is tell you today will be good or bad. That claim needs a
 * rule that the tradition does not agree on, and inventing one is what this app
 * exists to stop.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const G = isNode ? require('./gochar.js') : root.SatyaGochar;
  const PP = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const api = factory(E, G, PP);
  if (isNode) module.exports = api;
  else root.SatyaToday = api;
})(typeof self !== 'undefined' ? self : this, function (E, G, PP) {
  'use strict';

  const DAY = 86400000;
  const mod = (x, m) => ((x % m) + m) % m;
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** The local civil date at a UTC instant, for a given offset in minutes. */
  function localDate(utcMs, offsetMinutes) {
    return new Date(utcMs + (offsetMinutes || 0) * 60000).toISOString().slice(0, 10);
  }

  const houseFrom = (sign, baseSign) => mod(sign - baseSign, 12) + 1;

  /**
   * Everything the Today screen shows.
   * @param {object} chart  buildChart output (the birth chart)
   * @param {number} atMs   the instant to report on (defaults to now)
   * @param {number} [sinceMs]  the instant to compare against — the caller's
   *   last visit. When absent or implausible the window is the last 24 hours.
   */
  function brief(chart, atMs, sinceMs) {
    const at = isFinite(atMs) ? atMs : Date.now();
    const p = chart.profile || {};
    const off = Number(p.utcOffsetMinutes) || 0;
    const ay = chart.ayanamsaSystem || p.ayanamsa || 'Lahiri';
    const date = localDate(at, off);
    const lat = Number(p.latitude);
    const lon = Number(p.longitude);

    let panchang;
    try {
      panchang = PP.panchangDay(date, lat, lon, off, ay, at);
    } catch (err) {
      panchang = { tithi: '—', nakshatra: '—', sunrise: null, sunset: null, rahuKaal: null, yoga: null, karana: null };
    }

    const now = G.positionsAt(at, ay).positions;
    // The "changed since" window: the last visit when it is in the past and
    // not absurdly old, else 24 hours. A corrupted or future timestamp must
    // never widen the window into nonsense.
    const MAX_WINDOW = 400 * DAY;
    const visitOk = isFinite(sinceMs) && sinceMs < at && (at - sinceMs) <= MAX_WINDOW;
    const since = visitOk ? sinceMs : at - DAY;
    const before = G.positionsAt(since, ay).positions;
    const moonSign = chart.byName.Moon.sign;
    const lagnaSign = chart.ascendantSign;

    const sky = GRAHAS.map(g => {
      const cur = now[g], prev = before[g];
      const deg = mod(cur.longitude, 30);
      return {
        graha: g, deva: DEVA[g],
        longitude: Math.round(cur.longitude * 1e5) / 1e5,
        sign: cur.sign, signName: E.SIGNS[cur.sign].name,
        degree: Math.round(deg * 100) / 100,
        retrograde: !!cur.retrograde,
        fromMoon: houseFrom(cur.sign, moonSign),
        fromLagna: houseFrom(cur.sign, lagnaSign),
        movedSign: prev ? prev.sign !== cur.sign : false,
        flipped: prev ? !!prev.retrograde !== !!cur.retrograde : false
      };
    });

    // only the slow grahas and the Sun matter for "what changed"; the Moon
    // changes sign every 2½ days and would make this list noise
    const changed = sky.filter(r => (r.movedSign || r.flipped) && r.graha !== 'Moon');

    const saturn = now.Saturn, jupiter = now.Jupiter;
    const labels = G.phaseLabels(moonSign, saturn.sign, !!saturn.retrograde, jupiter.sign);

    const nak = E.nakshatraFor(now.Moon.longitude);
    const natalNak = chart.byName.Moon.nakshatra || E.nakshatraFor(chart.byName.Moon.longitude);

    const result = {
      at, date, offsetMinutes: off,
      weekday: new Date(at + off * 60000).getUTCDay(),
      place: p.place || 'the birth place',
      panchang,
      sky,
      changed,
      since,
      sinceIsVisit: visitOk,
      windowHours: Math.round(((at - since) / 3600000) * 10) / 10,
      labels,
      moon: {
        sign: now.Moon.sign, signName: E.SIGNS[now.Moon.sign].name,
        nakshatra: nak.name, lord: nak.lord, pada: nak.pada,
        fromMoon: houseFrom(now.Moon.sign, moonSign)
      },
      natal: {
        moonSignName: E.SIGNS[moonSign].name,
        moonNakshatra: (natalNak && natalNak.name) || chart.moonNakshatra.name,
        lagnaSignName: E.SIGNS[lagnaSign].name
      },
      notes: [
        'This is today\u2019s sky measured at your own place and time zone, plus the panchang that follows from it. No sentence on this screen predicts how the day will go.',
        'The Moon changes sign every two and a half days, so its sign change is not reported as news; the Sun, Mars, Mercury, Jupiter, Venus, Saturn and the nodes are.',
        'A house number here is the whole-sign house counted from your natal Moon (for gochar) or from your Lagna (for the chart). The two rows are labelled so they cannot be confused.',
        'Transit flags are the classical ones with their rules stated \u2014 Sade Sati is Saturn in the 12th, 1st or 2nd from the natal Moon, not a mood.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      date, off, asc: Math.round(chart.ascendant * 1e6), moon: moonSign,
      sky: sky.map(r => [r.graha, r.sign, Math.round(r.degree)])
    }));
    return result;
  }

  /**
   * The Moon's phase at an instant, from the Sun–Moon elongation alone:
   * illumination = (1 − cos elongation) / 2, the same identity the sky
   * explorer already used. Phase names are the ordinary astronomical ones,
   * bucketed by elongation — an approximation stated as a bucket edge
   * (±15°), never dressed up as a tithi (the panchang carries the tithi;
   * this carries what fraction of the disc is lit and which side).
   */
  function moonPhase(sunLongitude, moonLongitude) {
    const elongation = mod(moonLongitude - sunLongitude, 360);
    const illumination = Math.round((1 - Math.cos(elongation * Math.PI / 180)) / 2 * 1000) / 10;
    const waxing = elongation < 180;
    const name = elongation < 15 || elongation >= 345 ? 'New Moon'
      : elongation < 75 ? 'Waxing crescent'
      : elongation < 105 ? 'First quarter'
      : elongation < 165 ? 'Waxing gibbous'
      : elongation < 195 ? 'Full Moon'
      : elongation < 255 ? 'Waning gibbous'
      : elongation < 285 ? 'Last quarter'
      : 'Waning crescent';
    return { elongation: Math.round(elongation * 100) / 100, illumination, waxing, name };
  }

  /** The phase at an instant, from the same ephemeris as the rest of the sky. */
  function moonPhaseAt(atMs, ayanamsa) {
    const at = isFinite(atMs) ? atMs : Date.now();
    const pos = G.positionsAt(at, ayanamsa || 'Lahiri').positions;
    return moonPhase(pos.Sun.longitude, pos.Moon.longitude);
  }

  return { brief, localDate, houseFrom, hash, moonPhase, moonPhaseAt, GRAHAS, DEVA };
});
