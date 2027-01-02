/* Satya · गोचर एवं वर्षफल · transits, Sade Sati and the annual (Varshphal) chart (UMD, pure)
 *
 * Transits are the most-asked question in Indian astrology ("what is happening now?").
 * Everything here is computed for a stated moment from the same ephemeris — no
 * cached almanac, no server — and every claim names the rule that produced it.
 *
 * Sade Sati is defined exactly: Saturn transiting the 12th, 1st or 2nd sign from
 * the natal Moon, in the classical rising / peak / setting order. The boundaries
 * are found by scanning Saturn's sign day by day and then bisected to the day,
 * so the dates are computable rather than copy-pasted from a website.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(ephemeris);
  if (isNode) module.exports = api;
  else root.SatyaGochar = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const DAY = 86400000;
  const SIGNS = E.SIGNS;
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const MS_YEAR = 365.25 * DAY;

  const mod = (x, m) => ((x % m) + m) % m;
  const signOf = lon => Math.floor(mod(lon, 360) / 30);
  const houseFrom = (sign, baseSign) => mod(sign - baseSign, 12) + 1;

  /** Sidereal positions (with Rahu/Ketu) at a UTC instant. */
  function positionsAt(utcMs, ayanamsa) {
    const jd = E.julianDay(utcMs);
    const aySystem = ayanamsa || 'Lahiri';
    const out = {};
    for (const g of GRAHAS) {
      if (g === 'Rahu' || g === 'Ketu') continue;
      const lon = E.grahaLongitude(g, jd, aySystem);
      out[g] = { longitude: lon, sign: signOf(lon), retrograde: E.grahaRetrograde(g, jd, aySystem) };
    }
    // the nodes are derived from the sidereal Rahu, as this module always has
    const ay = E.ayanamsa(jd, aySystem);
    const rahu = E.mod(E.moonNodeLongitude(jd) - ay, 360);
    out.Rahu = { longitude: rahu, sign: signOf(rahu), retrograde: true };
    out.Ketu = { longitude: mod(rahu + 180, 360), sign: signOf(mod(rahu + 180, 360)), retrograde: true };
    return { positions: out, ayanamsa: ay, jd };
  }

  /** The classical special labels the market actually sells — computed, not asserted. */
  function phaseLabels(natalMoonSign, saturnSign, saturnRetro, jupiterSign) {
    const fromMoon = houseFrom(saturnSign, natalMoonSign);
    const labels = [];
    if (fromMoon === 12) labels.push({ id: 'sade-sati-rising', name: 'Sade Sati — rising (12th from Moon)', tone: 'watch' });
    if (fromMoon === 1) labels.push({ id: 'sade-sati-peak', name: 'Sade Sati — peak (over the Moon)', tone: 'watch' });
    if (fromMoon === 2) labels.push({ id: 'sade-sati-setting', name: 'Sade Sati — setting (2nd from Moon)', tone: 'watch' });
    if (fromMoon === 4 || fromMoon === 7 || fromMoon === 8) labels.push({ id: 'kantaka-shani', name: `Kantaka Shani (${fromMoon}th from Moon)`, tone: 'watch' });
    if (fromMoon === 8) labels.push({ id: 'ashtama-shani', name: 'Ashtama Shani (8th from Moon)', tone: 'watch' });
    if (saturnRetro) labels.push({ id: 'saturn-retro', name: 'Saturn retrograde', tone: 'info' });
    const jupMoon = houseFrom(jupiterSign, natalMoonSign);
    if (jupMoon === 2 || jupMoon === 5 || jupMoon === 7 || jupMoon === 9 || jupMoon === 11) {
      labels.push({ id: 'guru-gochar', name: `Jupiter in the ${jupMoon}th from Moon (classically favourable)`, tone: 'good' });
    }
    return labels;
  }

  /**
   * Transit report: where every graha is now, in which house from the Lagna and
   * from the natal Moon, plus Sade Sati windows with real dates.
   * @param {object} natalChart output of Ephemeris.buildChart
   * @param {number} [utcMs] moment to report for (default: now)
   */
  function transits(natalChart, utcMs, ayanamsa) {
    const at = utcMs == null ? Date.now() : utcMs;
    const { positions, ayanamsa: ay } = positionsAt(at, ayanamsa || natalChart.ayanamsaSystem);
    const natalMoonSign = natalChart.byName.Moon.sign;
    const lag = natalChart.ascendantSign;

    const rows = GRAHAS.map(g => {
      const p = positions[g];
      return {
        graha: g,
        sign: p.sign,
        signName: SIGNS[p.sign].name,
        degreeInSign: Math.round((mod(p.longitude, 360) - p.sign * 30) * 100) / 100,
        houseFromLagna: houseFrom(p.sign, lag),
        houseFromMoon: houseFrom(p.sign, natalMoonSign),
        retrograde: p.retrograde
      };
    });

    const saturn = rows.find(r => r.graha === 'Saturn');
    const jupiter = rows.find(r => r.graha === 'Jupiter');
    const labels = phaseLabels(natalMoonSign, saturn.sign, saturn.retrograde, jupiter.sign);
    const sade = sadeSatiWindow(natalMoonSign, at, ayanamsa || natalChart.ayanamsaSystem);

    return {
      at,
      atLocalDate: new Date(at).toISOString().slice(0, 10),
      ayanamsa: ay,
      rows,
      labels,
      sadeSati: sade,
      jupiter: { sign: jupiter.signName, houseFromLagna: jupiter.houseFromLagna, houseFromMoon: jupiter.houseFromMoon, retrograde: jupiter.retrograde },
      saturn: { sign: saturn.signName, houseFromLagna: saturn.houseFromLagna, houseFromMoon: saturn.houseFromMoon, retrograde: saturn.retrograde },
      note: 'Transits are read against the natal chart: a graha is "good" or "bad" only relative to the houses and lords it rules in your chart. Sade Sati is a seven-and-a-half-year Saturn window, not a punishment — no puja or gemstone is sold here for it.',
      determinismHash: hash(JSON.stringify({ moon: natalMoonSign, asc: lag, at: Math.floor(at / DAY), rows: rows.map(r => [r.graha, r.sign]) }))
    };
  }

  /** Saturn sign at an instant. */
  function saturnSignAt(utcMs, ayanamsa) {
    const jd = E.julianDay(utcMs);
    return signOf(E.grahaLongitude('Saturn', jd, ayanamsa || 'Lahiri'));
  }

  /** Bisect the day Saturn entered a given sign between two days. */
  function boundaryDay(lo, hi, targetSign, ayanamsa) {
    let a = lo, b = hi;
    for (let i = 0; i < 30 && b - a > 60000; i++) {
      const mid = Math.floor((a + b) / 2);
      if (saturnSignAt(mid, ayanamsa) === targetSign) b = mid;
      else a = mid;
    }
    return b;
  }

  /**
   * Sade Sati window around `at`. Scans Saturn's sign monthly across ±13 years,
   * then bisects each change to the day.
   */
  function sadeSatiWindow(natalMoonSign, at, ayanamsa) {
    const startScan = at - 13 * MS_YEAR;
    const endScan = at + 13 * MS_YEAR;
    const changes = [];
    let prevSign = saturnSignAt(startScan, ayanamsa);
    for (let t = startScan + 30 * DAY; t <= endScan; t += 30 * DAY) {
      const s = saturnSignAt(t, ayanamsa);
      if (s !== prevSign) {
        const exact = boundaryDay(t - 30 * DAY, t, s, ayanamsa);
        changes.push({ sign: s, at: exact });
        prevSign = s;
      }
    }
    // Build contiguous periods of the 12/1/2-from-Moon signs.
    const inSade = s => [mod(natalMoonSign - 1, 12), natalMoonSign, mod(natalMoonSign + 1, 12)].includes(s);
    const phaseOf = s => (s === mod(natalMoonSign - 1, 12) ? 'rising' : s === natalMoonSign ? 'peak' : 'setting');
    const segments = [];
    let current = null;
    const marks = [{ sign: saturnSignAt(startScan, ayanamsa), at: startScan }, ...changes,
      { sign: saturnSignAt(endScan, ayanamsa), at: endScan }];
    for (let i = 0; i < marks.length - 1; i++) {
      const from = marks[i], to = marks[i + 1];
      if (inSade(from.sign)) {
        if (!current) current = { start: from.at, end: to.at, phases: [] };
        current.end = to.at;
        current.phases.push({ phase: phaseOf(from.sign), from: from.at, to: to.at });
      } else if (current) {
        segments.push(current);
        current = null;
      }
    }
    if (current) segments.push(current);

    const active = segments.find(s => at >= s.start && at <= s.end) || null;
    return {
      active: !!active,
      current: active,
      segments: segments.map(s => ({
        start: new Date(s.start).toISOString().slice(0, 10),
        end: new Date(s.end).toISOString().slice(0, 10),
        phases: s.phases.map(p => ({ phase: p.phase, from: new Date(p.from).toISOString().slice(0, 10), to: new Date(p.to).toISOString().slice(0, 10) }))
      })),
      natalMoonSign: SIGNS[natalMoonSign].name,
      note: 'Dates are the days Saturn actually changes sign in the sidereal zodiac for the chosen ayanamsa; different software differs by days here, not years.'
    };
  }

  /**
   * Solar return (Varshphal): the moment in a given year when the transiting Sun
   * reaches the natal sidereal longitude, plus the Muntha and the year lord.
   * @param {object} natalChart
   * @param {number} yearNumber 1 = first completed year after birth (1-based)
   */
  function varshphal(natalChart, yearNumber, profile) {
    const natalSun = natalChart.byName.Sun.longitude;
    const ay = natalChart.ayanamsaSystem;
    const birthYear = new Date(natalChart.utcMs).getUTCFullYear();
    const targetYear = birthYear + (yearNumber || 1);
    // approximate: the Sun returns near the same calendar date each year
    let lo = Date.UTC(targetYear, new Date(natalChart.utcMs).getUTCMonth(), new Date(natalChart.utcMs).getUTCDate()) - 5 * DAY;
    let hi = lo + 10 * DAY;
    const sunLon = t => E.siderealPositions(E.julianDay(t), ay).Sun;
    const diff = t => mod(sunLon(t) - natalSun + 180, 360) - 180;   // signed offset from natal
    for (let i = 0; i < 60 && hi - lo > 60000; i++) {
      const mid = Math.floor((lo + hi) / 2);
      const dLo = diff(lo), dMid = diff(mid);
      if (dLo <= 0 && dMid >= 0) hi = mid;
      else if (dLo <= 0) lo = mid;
      else hi = mid;
    }
    const at = Math.round((lo + hi) / 2);
    const loc = profile || {
      birthDateTime: '2000-01-01T12:00',
      latitude: natalChart.profile ? natalChart.profile.latitude : 0,
      longitude: natalChart.profile ? natalChart.profile.longitude : 0,
      utcOffsetMinutes: natalChart.profile ? natalChart.profile.utcOffsetMinutes : 0,
      ayanamsa: ay
    };
    const localMs = at + (loc.utcOffsetMinutes || 0) * 60000;
    const localDateTime = new Date(localMs).toISOString().slice(0, 16);
    const chart = E.buildChart(Object.assign({}, natalChart.profile || loc, {
      birthDateTime: localDateTime,
      latitude: loc.latitude,
      longitude: loc.longitude,
      utcOffsetMinutes: loc.utcOffsetMinutes || 0,
      ayanamsa: ay
    }));
    // Muntha: the natal Lagna advanced one sign per completed year.
    const munthaSign = mod(natalChart.ascendantSign + (yearNumber || 1), 12);
    // The year lord follows the local weekday of the solar return, not the
    // weekday of the same instant in UTC.
    const weekday = new Date(localMs).getUTCDay();
    const varsheshwara = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'][weekday];
    return {
      yearNumber: yearNumber || 1,
      year: targetYear,
      at,
      localDateTime: localDateTime.replace('T', ' '),
      sunLongitude: Math.round(sunLon(at) * 1e5) / 1e5,
      natalSunLongitude: Math.round(natalSun * 1e5) / 1e5,
      errorArcsec: Math.round(Math.abs(mod(sunLon(at) - natalSun + 180, 360) - 180) * 3600 * 100) / 100,
      chart,
      muntha: { sign: munthaSign, signName: SIGNS[munthaSign].name, house: houseFrom(munthaSign, chart.ascendantSign) },
      varsheshwara,
      note: 'Varshphal (Tajika) casts a fresh chart for the moment the Sun returns to its natal longitude. Muntha advances one sign per year from the natal Lagna; the year lord here is the weekday lord of the return — one of several conventions, stated rather than hidden.'
    };
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { positionsAt, transits, sadeSatiWindow, varshphal, phaseLabels, saturnSignAt, hash, GRAHAS };
});
