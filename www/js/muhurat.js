/* Satya · मुहूर्त · muhurta search (UMD, pure)
 *
 * Pick a purpose, scan a date range, and get the days that actually fit the
 * classical criteria — nakshatra, tithi and vara — with a concrete Choghadiya
 * slot that does not collide with Rahu Kaal, Gulika or Yamaganda.
 *
 * This is the feature every other app puts behind a paywall or a consultant.
 * The rule set is deliberately simple and printed in the UI: a muhurat screen is
 * a filter over the panchang, not a verdict about your life.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const panchang = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const api = factory(ephemeris, panchang);
  if (isNode) module.exports = api;
  else root.SatyaMuhurat = api;
})(typeof self !== 'undefined' ? self : this, function (E, P) {
  'use strict';

  /** Nakshatras classically counted favourable for each undertaking. */
  const PURPOSES = {
    marriage: {
      label: 'Marriage', deva: 'विवाह',
      nakshatras: ['Rohini', 'Mrigashira', 'Magha', 'Uttara Phalguni', 'Hasta', 'Swati',
        'Anuradha', 'Mula', 'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati'],
      avoidWeekdays: ['Tuesday', 'Saturday'],
      note: 'Classical vivaha nakshatras; Rikta tithis and Tuesday/Saturday are avoided.'
    },
    griha: {
      label: 'House entry', deva: 'गृह प्रवेश',
      nakshatras: ['Rohini', 'Mrigashira', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Anuradha',
        'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati', 'Pushya'],
      avoidWeekdays: ['Tuesday'],
      note: 'Griha pravesh nakshatras, avoiding Tuesday and Rikta tithis.'
    },
    business: {
      label: 'Start a business', deva: 'व्यापार आरम्भ',
      nakshatras: ['Ashwini', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Anuradha', 'Shravana',
        'Dhanishta', 'Revati', 'Uttara Phalguni'],
      avoidWeekdays: ['Tuesday', 'Saturday'],
      note: 'Nakshatras traditionally used for opening or founding a venture.'
    },
    travel: {
      label: 'Travel', deva: 'यात्रा',
      nakshatras: ['Ashwini', 'Mrigashira', 'Pushya', 'Hasta', 'Chitra', 'Anuradha',
        'Shravana', 'Dhanishta', 'Revati'],
      avoidWeekdays: [],
      note: 'Yatra nakshatras; Tuesday and Saturday are not excluded for travel.'
    },
    study: {
      label: 'Study / exam', deva: 'विद्या',
      nakshatras: ['Ashwini', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Shravana',
        'Dhanishta', 'Revati', 'Uttara Phalguni'],
      avoidWeekdays: [],
      note: 'Vidyarambha nakshatras for beginning study or sitting an examination.'
    },
    property: {
      label: 'Buy property / vehicle', deva: 'सम्पत्ति',
      nakshatras: ['Rohini', 'Mrigashira', 'Pushya', 'Uttara Phalguni', 'Hasta', 'Chitra',
        'Anuradha', 'Uttara Ashadha', 'Revati'],
      avoidWeekdays: ['Tuesday', 'Saturday'],
      note: 'Nakshatras used for purchase of land or a vehicle.'
    },
    namkaran: {
      label: 'Naming the baby (Namkaran)', deva: 'नामकरण',
      nakshatras: ['Ashwini', 'Rohini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Uttara Phalguni',
        'Hasta', 'Chitra', 'Swati', 'Anuradha', 'Shravana', 'Dhanishta', 'Uttara Bhadrapada', 'Revati'],
      avoidWeekdays: ['Tuesday', 'Saturday'],
      note: 'Nakshatras traditionally used for the naming ceremony, avoiding Tuesday and Saturday. Pair with the name-syllable card: the name itself is checked against a pada, the day against this list.'
    },
    annaprashan: {
      label: 'First solid food (Annaprashan)', deva: 'अन्नप्राशन',
      nakshatras: ['Rohini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Uttara Phalguni', 'Hasta',
        'Chitra', 'Swati', 'Anuradha', 'Shravana', 'Dhanishta', 'Revati'],
      avoidWeekdays: ['Tuesday'],
      note: 'Nakshatras traditionally used for annaprashan, avoiding Tuesday and Rikta tithis.'
    },
    mundan: {
      label: 'First haircut (Mundan)', deva: 'मुण्डन',
      nakshatras: ['Ashwini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati',
        'Anuradha', 'Shravana', 'Dhanishta', 'Revati'],
      avoidWeekdays: ['Tuesday', 'Saturday'],
      note: 'Nakshatras traditionally used for chudakarma (the first haircut), avoiding Tuesday, Saturday and Rikta tithis. Lists vary by region and family custom; this screen prints the list it used.'
    },
    upanayana: {
      label: 'Thread ceremony (Upanayana)', deva: 'उपनयन',
      nakshatras: ['Ashwini', 'Rohini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Uttara Phalguni',
        'Hasta', 'Chitra', 'Swati', 'Anuradha', 'Shravana', 'Dhanishta', 'Revati'],
      avoidWeekdays: ['Tuesday', 'Saturday'],
      note: 'Nakshatras traditionally used for upanayana/yajnopavita, avoiding Tuesday and Saturday.'
    }
  };

  /** Tithis considered favourable for beginnings (Rikta 4/9/14 and Amavasya excluded). */
  const GOOD_TITHIS = [1, 2, 3, 5, 7, 10, 11, 12, 13];
  const AVOID_TITHIS = [4, 6, 8, 9, 14, 15, 30];

  const DAY = 86400000;

  /** 1 = best … 0 = unusable. Every point is explained in `reasons`. */
  function scoreDay(p, purpose) {
    const reasons = [];
    let score = 0;
    const nakHit = purpose.nakshatras.includes(p.nakshatra);
    if (nakHit) { score += 2; reasons.push(`${p.nakshatra} is a ${purpose.label.toLowerCase()} nakshatra`); }
    else reasons.push(`${p.nakshatra} is not in the ${purpose.label.toLowerCase()} list`);

    const tithiNo = ((p.tithiNumber - 1) % 15) + 1;
    const goodTithi = GOOD_TITHIS.includes(tithiNo);
    const avoidTithi = AVOID_TITHIS.includes(tithiNo) || p.tithiNumber === 30;
    if (goodTithi) { score += 1; reasons.push(`tithi ${tithiNo} is favourable`); }
    if (avoidTithi) { score -= 2; reasons.push(`tithi ${tithiNo} is a Rikta/Amavasya tithi`); }

    const badDay = purpose.avoidWeekdays.includes(p.weekday);
    if (!badDay) { score += 1; reasons.push(p.weekday + ' is allowed'); }
    else { score -= 1; reasons.push(p.weekday + ' is traditionally avoided'); }

    return { score, reasons, nakHit, goodTithi, avoidTithi, badDay };
  }

  function overlaps(slot, kaal) {
    return slot.startMin < kaal.endMin && slot.endMin > kaal.startMin;
  }

  /** The best usable choghadiya slot of a day: favourable, and clear of every avoid window. */
  function bestSlot(p, extraAvoid) {
    if (!p.choghadiya) return null;
    const kaals = [p.kaal.rahu, p.kaal.gulika, p.kaal.yamaganda, ...(extraAvoid || [])];
    const usable = p.choghadiya.day.filter(w =>
      (w.quality === 'best' || w.quality === 'good') && !kaals.some(k => overlaps(w, k)));
    if (usable.length) return usable.sort((a, b) => (a.quality === 'best' ? -1 : 1))[0];
    // fall back to any slot that avoids the windows, even a neutral one
    return p.choghadiya.day.find(w => !kaals.some(k => overlaps(w, k))) || null;
  }

  /**
   * Durmuhurta, Bhadra and Varjyam for a day, as panchang-plus measures them.
   * Optional: a panchang-plus without dayWindows simply contributes none.
   */
  function avoidWindows(p, date, opts) {
    if (typeof P.dayWindows !== 'function') return { windows: [], all: null };
    try {
      const d = P.dayWindows(date, opts.latitude, opts.longitude, opts.utcOffsetMinutes, opts.ayanamsa || 'Lahiri', null, p);
      return { windows: d.avoid, all: d };
    } catch (err) {
      return { windows: [], all: null };
    }
  }

  /**
   * Find muhurta days between two local dates.
   * @param {object} opts {purpose, fromDate, days, latitude, longitude, utcOffsetMinutes, ayanamsa, limit}
   */
  function find(opts) {
    const purpose = PURPOSES[opts.purpose] || PURPOSES.business;
    const days = Math.max(1, Math.min(120, opts.days || 30));
    const start = parseDate(opts.fromDate);
    const results = [];
    for (let i = 0; i < days; i++) {
      const date = new Date(start + i * DAY).toISOString().slice(0, 10);
      let p;
      try {
        p = P.panchangDay(date, opts.latitude, opts.longitude, opts.utcOffsetMinutes, opts.ayanamsa || 'Lahiri');
      } catch (err) { continue; }
      if (!p.choghadiya) continue;
      const s = scoreDay(p, purpose);
      if (s.score < 4) continue;                     // nakshatra + tithi + vara all must agree
      const extra = avoidWindows(p, date, opts);
      const slot = bestSlot(p, extra.windows);
      if (!slot) continue;                           // every favourable slot sits inside a window
      results.push({
        date,
        weekday: p.weekday,
        nakshatra: p.nakshatra,
        tithi: p.tithi,
        tithiNumber: p.tithiNumber,
        score: s.score,
        reasons: s.reasons,
        slot: { name: slot.name, deva: slot.deva, quality: slot.quality, start: slot.start, end: slot.end },
        avoid: extra.windows.map(w => ({ kind: w.kind, name: w.name, start: w.start, end: w.end })),
        sunrise: p.sunrise,
        sunset: p.sunset,
        rahuKaal: p.rahuKaal
      });
    }
    const best = [...results].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
    return {
      purpose: opts.purpose || 'business',
      purposeLabel: purpose.label,
      from: new Date(start).toISOString().slice(0, 10),
      days,
      found: results.length,
      best: best.slice(0, opts.limit || 5),
      all: results,
      rule: purpose.note,
      tithis: { good: GOOD_TITHIS, avoid: AVOID_TITHIS },
      note: 'A muhurat here means: a classical nakshatra for this purpose, a non-Rikta tithi, an allowed weekday, and a Choghadiya slot that avoids Rahu Kaal, Gulika, Yamaganda, Durmuhurta, Bhadra and Varjyam. The avoid windows are listed with each day so the arithmetic can be checked. No fee, no "special puja" attached to the result.',
      determinismHash: hash(JSON.stringify({ p: opts.purpose, from: new Date(start).toISOString().slice(0, 10), days, dates: results.map(r => r.date) }))
    };
  }

  function parseDate(date) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    if (!m) throw new Error('Invalid date: ' + date);
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { PURPOSES, GOOD_TITHIS, AVOID_TITHIS, find, scoreDay, bestSlot, avoidWindows, hash };
});
