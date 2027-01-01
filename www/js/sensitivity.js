/* Satya · जन्म समय संवेदनशीलता · birth-time sensitivity (UMD, pure)
 *
 * The single most common source of wrong readings: an approximate birth time.
 * Nobody in this market tells you *what* changes. Satya recomputes the chart across
 * a window of ±minutes and reports precisely which conclusions survive and which flip.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(ephemeris);
  if (isNode) module.exports = api;
  else root.SatyaSensitivity = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const OFFSCREEN = [-60, -30, -15, -5, 0, 5, 15, 30, 60];

  /**
   * How many minutes either side of the stated time the profile's own
   * birth-time confidence actually admits to. 'Unknown' is null because it is
   * not a window: the time is not known at all, so any minute of the day is a
   * candidate. Kept next to OFFSCREEN so the two cannot drift apart.
   */
  const UNCERTAINTY_MINUTES = { 'Exact': 0, '±15 min': 15, '±1 hour': 60, 'Unknown': null };

  /** Minutes of doubt a profile declares, defaulting to the most trusting. */
  function uncertaintyMinutes(certainty) {
    if (certainty == null) return 0;
    const key = String(certainty).trim();
    if (Object.prototype.hasOwnProperty.call(UNCERTAINTY_MINUTES, key)) return UNCERTAINTY_MINUTES[key];
    // free-text the profile editor does not offer but an imported JSON may carry
    const m = /(\d+)\s*min/i.exec(key);
    if (m) return Number(m[1]);
    if (/unknown|don'?t know|approx/i.test(key)) return null;
    return 0;
  }

  /**
   * Which Lagna signs the birth could actually have, given the profile's own
   * birth-time confidence. This is the cheap question — only the ascendant
   * moves with an unknown *time*; the grahas stay where they are — so it scans
   * the horizon minute by minute instead of rebuilding charts, which keeps it
   * in single-digit milliseconds and safe to call from a render.
   *
   * 'Unknown' is not a scan: with no time at all every minute of the day is a
   * candidate, and every sign rises within a day, so all twelve are possible.
   *
   * @param {object} profile  the same profile buildChart takes
   * @returns {{signs:number[], names:string[], certain:boolean, minutes:number|null, basis:string}}
   */
  function lagnaWindow(profile) {
    const all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const certainty = (profile && profile.birthTimeCertainty) || 'Exact';
    const minutes = uncertaintyMinutes(certainty);
    const names = s => s.map(i => E.SIGNS[i].name);

    if (minutes === null) {
      return { signs: all, names: names(all), certain: false, minutes: null, basis: certainty };
    }
    const base = E.buildChart(profile);
    if (minutes === 0) {
      return { signs: [base.ascendantSign], names: names([base.ascendantSign]), certain: true, minutes: 0, basis: certainty };
    }
    const off = Number(profile.utcOffsetMinutes) || 0;
    const baseMs = E.toUtcMs(profile.birthDateTime, off);
    const ay = profile.ayanamsa || 'Lahiri';
    const lat = Number(profile.latitude), lon = Number(profile.longitude);
    const found = new Set([base.ascendantSign]);
    for (let m = -minutes; m <= minutes; m++) {
      if (!m) continue;
      const jd = E.julianDay(baseMs + m * 60000);
      found.add(Math.floor(E.mod(E.ascendantLongitude(jd, lat, lon, ay), 360) / 30));
    }
    // keep them in zodiac order so the output never depends on scan order
    const signs = all.filter(s => found.has(s));
    return { signs, names: names(signs), certain: signs.length === 1, minutes, basis: certainty };
  }

  /**
   * Recompute the chart at offsets around the stated birth time and report what changes.
   * @param {object} profile Ephemeris profile
   * @param {number[]} [offsets] minutes relative to the stated time
   */
  function analyse(profile, offsets) {
    const offs = Array.isArray(offsets) && offsets.length ? offsets : OFFSCREEN;
    const base = E.buildChart(profile);
    const baseMs = base.utcMs;
    const samples = offs.map(min => {
      const chart = E.buildChart(Object.assign({}, profile, {
        birthDateTime: shift(profile.birthDateTime, min)
      }));
      return {
        offset: min,
        label: (min > 0 ? '+' : '') + min + ' min',
        lagnaSign: chart.ascendantSignName,
        lagnaDegree: Math.round(chart.ascendantDegreeInSign * 100) / 100,
        moonNakshatra: chart.moonNakshatra.name,
        moonPada: chart.moonNakshatra.pada,
        moonSign: chart.byName.Moon.signName,
        dashaBalance: Math.round(chart.dasha.balanceYears * 1000) / 1000,
        // which house does each graha occupy
        houses: Object.fromEntries(chart.planets.map(p => [p.name, p.house])),
        utcMs: chart.utcMs
      };
    });

    const lagnaSigns = [...new Set(samples.map(s => s.lagnaSign))];
    const nakNames = [...new Set(samples.map(s => s.moonNakshatra))];
    const moonSigns = [...new Set(samples.map(s => s.moonSign))];
    const houseChanges = [];
    for (const graha of Object.keys(samples[0].houses)) {
      const set = new Set(samples.map(s => s.houses[graha]));
      if (set.size > 1) houseChanges.push({ graha, houses: [...set].sort((a, b) => a - b) });
    }
    const dashaSpread = Math.max(...samples.map(s => s.dashaBalance)) - Math.min(...samples.map(s => s.dashaBalance));

    // how long until the Lagna changes sign, and until the Moon changes nakshatra
    const lagnaWindow = boundary(profile, baseMs, 'lagna');
    const nakWindow = boundary(profile, baseMs, 'nakshatra');

    const stable = lagnaSigns.length === 1 && nakNames.length === 1 && !houseChanges.length;

    return {
      base: {
        lagnaSign: base.ascendantSignName,
        lagnaDegree: Math.round(base.ascendantDegreeInSign * 100) / 100,
        moonNakshatra: base.moonNakshatra.name,
        moonPada: base.moonNakshatra.pada,
        moonSign: base.byName.Moon.signName
      },
      samples,
      lagnaSigns, nakNames, moonSigns, houseChanges,
      dashaSpreadYears: Math.round(dashaSpread * 1000) / 1000,
      lagnaBoundaryMinutes: lagnaWindow,
      nakshatraBoundaryMinutes: nakWindow,
      stable,
      verdict: stable
        ? 'Every conclusion in this chart survives a ±1 hour birth-time error.'
        : lagnaSigns.length > 1
          ? 'The Lagna changes within this window — house-based claims are provisional.'
          : 'The Lagna holds, but nakshatra/house details shift within this window.',
      note: 'This is the check no other astrology app runs for you. If your Lagna sign changes in this window, treat every house-based claim as provisional until the birth time is confirmed.'
    };
  }

  /**
   * Minutes until the Lagna sign or Moon nakshatra changes.
   * Coarse 10-minute scan in both directions (±12 h), then a 1-minute refinement —
   * ~40 chart builds instead of 1440, which keeps this instant on a phone.
   */
  function boundary(profile, baseMs, kind, maxMinutes) {
    const max = maxMinutes || 720;
    const base = E.buildChart(profile);
    const startValue = kind === 'lagna' ? base.ascendantSign : base.moonNakshatra.index;
    const valueAt = minutes => {
      const chart = E.buildChart(Object.assign({}, profile, {
        birthDateTime: shiftFromMs(baseMs, profile.utcOffsetMinutes, minutes)
      }));
      return kind === 'lagna' ? chart.ascendantSign : chart.moonNakshatra.index;
    };
    const COARSE = 10;
    for (let m = COARSE; m <= max; m += COARSE) {
      for (const dir of [1, -1]) {
        if (valueAt(dir * m) !== startValue) {
          // refine between dir*(m-COARSE) and dir*m
          for (let r = m - COARSE + 1; r <= m; r++) {
            if (valueAt(dir * r) !== startValue) return dir * r;
          }
          return dir * m;
        }
      }
    }
    return null;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function shift(localDateTime, minutes) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(localDateTime || '');
    if (!m) throw new Error('Invalid local date/time: ' + localDateTime);
    const [y, mo, d, h, mi] = m.slice(1).map(Number);
    const ms = Date.UTC(y, mo - 1, d, h, mi) + minutes * 60000;
    const t = new Date(ms);
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
  }

  function shiftFromMs(utcMs, utcOffsetMinutes, minutes) {
    const local = new Date(utcMs + (utcOffsetMinutes || 0) * 60000 + minutes * 60000);
    return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
  }

  return { analyse, shift, lagnaWindow, uncertaintyMinutes, OFFSCREEN, UNCERTAINTY_MINUTES };
});
