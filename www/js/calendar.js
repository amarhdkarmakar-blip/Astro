/* Satya · पंचांग पत्रिका · the month calendar (UMD, pure)
 *
 * A panchang calendar is a table of two lunar facts per day — the tithi and the
 * nakshatra — plus the festivals that follow from them. Every astrology app has
 * one; most of them are a scanned printed almanac, which is why two apps will
 * disagree about the same date and neither will say why.
 *
 * This one is computed for your own coordinates and time zone: the tithi at the
 * day's sunrise, the nakshatra at sunrise, the festivals from the same tithi
 * rule the festival module uses, and the notes that say where the disagreement
 * with a printed panchang comes from (a tithi that spans two sunrises).
 *
 * Nothing here is copied from a table, so nothing here can silently be wrong for
 * one city and right for another.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const PP = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const F = isNode ? require('./festival.js') : root.SatyaFestival;
  const api = factory(E, PP, F);
  if (isNode) module.exports = api;
  else root.SatyaCalendar = api;
})(typeof self !== 'undefined' ? self : this, function (E, PP, F) {
  'use strict';

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const WEEKDAYS_DEVA = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  const pad2 = n => (n < 10 ? '0' : '') + n;
  const dateStr = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
  const short = s => String(s || '').slice(0, 3);

  /** Festivals for a whole year, computed once and filtered per month. */
  function festivalsFor(year, opts) {
    const o = opts || {};
    try {
      return F.festivalsForYear(year, {
        utcOffsetMinutes: Number(o.utcOffsetMinutes) || 0,
        ayanamsa: o.ayanamsa || 'Lahiri',
        latitude: o.latitude, longitude: o.longitude
      }).events || [];
    } catch (err) {
      return [];
    }
  }

  /**
   * One month of panchang.
   * @param {number} year         e.g. 2027
   * @param {number} monthIndex   0-11
   * @param {object} opts         {latitude, longitude, utcOffsetMinutes, ayanamsa, today}
   */
  function month(year, monthIndex, opts) {
    const o = opts || {};
    const off = Number(o.utcOffsetMinutes) || 0;
    const ay = o.ayanamsa || 'Lahiri';
    const lat = Number(o.latitude);
    const lon = Number(o.longitude);
    const today = o.today || null;

    const festivals = festivalsFor(year, { utcOffsetMinutes: off, ayanamsa: ay, latitude: lat, longitude: lon });
    const byDate = {};
    for (const f of festivals) {
      if (!byDate[f.date]) byDate[f.date] = [];
      byDate[f.date].push({ name: f.name, deva: f.deva, odia: f.odia, kind: f.kind, rule: f.rule, note: f.note });
    }

    const first = new Date(Date.UTC(year, monthIndex, 1));
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const lead = first.getUTCDay();                       // 0 = Sunday

    const days = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = dateStr(year, monthIndex, d);
      let p;
      try { p = PP.panchangDay(ds, lat, lon, off, ay); }
      catch (err) { p = null; }
      const weekday = new Date(Date.UTC(year, monthIndex, d)).getUTCDay();
      days.push({
        date: ds, day: d, weekday, weekdayName: WEEKDAYS[weekday], weekdayDeva: WEEKDAYS_DEVA[weekday],
        isToday: ds === today,
        tithi: p ? p.tithi : null,
        tithiNumber: p ? p.tithiNumber : null,
        paksha: p ? p.paksha : null,
        nakshatra: p ? p.nakshatra : null,
        sunrise: p ? p.sunrise : null,
        sunset: p ? p.sunset : null,
        rahuKaal: p ? p.rahuKaal : null,
        festivals: byDate[ds] || []
      });
    }

    // a 7-wide grid with blanks before the first day and after the last
    const slots = [];
    for (let i = 0; i < lead; i++) slots.push(null);
    for (const d of days) slots.push(d);
    while (slots.length % 7 !== 0) slots.push(null);
    const weeks = [];
    for (let i = 0; i < slots.length; i += 7) weeks.push(slots.slice(i, i + 7));

    const monthFestivals = festivals.filter(f => f.date >= dateStr(year, monthIndex, 1)
      && f.date <= dateStr(year, monthIndex, daysInMonth));

    const result = {
      year, monthIndex,
      label: `${MONTHS[monthIndex]} ${year}`,
      monthName: MONTHS[monthIndex],
      weekdays: WEEKDAYS,
      weeks, days,
      festivals: monthFestivals,
      today,
      notes: [
        'Tithi and nakshatra are taken at sunrise for the birth place and its time zone, which is how a panchang is read.',
        'A tithi lasts about 24 hours and can therefore touch two sunrises; a printed panchang may name the same festival on the neighbouring day. The festival module prints the tithi and the check-time it used so the difference can be seen rather than argued about.',
        'Festivals are computed from tithi and solar ingress (amanta reckoning), not read from a list.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      y: year, m: monthIndex, off, ay,
      rows: days.map(d => [d.day, d.tithiNumber, d.nakshatra])
    }));
    return result;
  }

  /** Everything about one day, for the detail panel. */
  function day(date, opts) {
    const o = opts || {};
    const off = Number(o.utcOffsetMinutes) || 0;
    const ay = o.ayanamsa || 'Lahiri';
    let p = null;
    try { p = PP.panchangDay(date, Number(o.latitude), Number(o.longitude), off, ay); }
    catch (err) { p = null; }
    const y = Number(date.slice(0, 4));
    const festivals = festivalsFor(y, { utcOffsetMinutes: off, ayanamsa: ay, latitude: o.latitude, longitude: o.longitude })
      .filter(f => f.date === date);
    return { date, panchang: p, festivals, hash: hash(date + '|' + off + '|' + ay) };
  }

  return { MONTHS, WEEKDAYS, WEEKDAYS_DEVA, month, day, festivalsFor, hash };
});
