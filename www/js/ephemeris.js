/**
 * Satya · Deterministic astronomical core
 * ---------------------------------------
 * Pure functions, zero network calls, zero randomness. Same UTC instant + location
 * always yields identical longitudes, charts, dashas and panchang values.
 *
 * Precision (measured against the full VSOP87 / ELP-2000 theories, see tests/precision.test.js):
 *  - Sun: VSOP87D Earth series + aberration + nutation      → < 0.001°
 *  - Moon: ELP-2000/82 (Meeus ch. 47, full 60-term tables)  → ~0.003°
 *  - Planets: VSOP87D truncated series, light-time iterated → < 0.001° (Mercury..Neptune)
 *  - Pluto: Schlyter Keplerian approximation (not in VSOP87) → ~0.1°, not a Vedic graha
 *  - Nutation: IAU 1980, 63 terms · ΔT: Espenak & Meeus
 *  - Ayanamsa: Lahiri (Chitrapaksha) precession model + Raman/KP offsets
 *  - Ascendant: apparent sidereal time + true obliquity, Whole Sign houses
 *  - Sunrise / sunset: NOAA solar equations with true solar declination
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const precise = isNode ? require('./vendor/precise.js') : root.SatyaPrecise;
  // Resolved lazily in the browser: script order must never break the engine.
  const Vargas = isNode ? require('./vargas.js') : null;
  const api = factory(precise, Vargas ? () => Vargas : () => root.SatyaVargas);
  if (isNode) module.exports = api;
  else root.SatyaEphemeris = api;
})(typeof self !== 'undefined' ? self : this, function (P, vargasModule) {
  /** Lazy accessor so vargas.js may load before or after this file. */
  const Vargas = () => {
    const v = typeof vargasModule === 'function' ? vargasModule() : vargasModule;
    if (!v || typeof v.vargaPosition !== 'function') throw new Error('SatyaVargas is not loaded');
    return v;
  };
  'use strict';

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const SIGNS = [
    { name: 'Aries', short: 'Ar', element: 'Fire', modifier: 'Movable', lord: 'Mars' },
    { name: 'Taurus', short: 'Ta', element: 'Earth', modifier: 'Fixed', lord: 'Venus' },
    { name: 'Gemini', short: 'Ge', element: 'Air', modifier: 'Dual', lord: 'Mercury' },
    { name: 'Cancer', short: 'Cn', element: 'Water', modifier: 'Movable', lord: 'Moon' },
    { name: 'Leo', short: 'Le', element: 'Fire', modifier: 'Fixed', lord: 'Sun' },
    { name: 'Virgo', short: 'Vi', element: 'Earth', modifier: 'Dual', lord: 'Mercury' },
    { name: 'Libra', short: 'Li', element: 'Air', modifier: 'Movable', lord: 'Venus' },
    { name: 'Scorpio', short: 'Sc', element: 'Water', modifier: 'Fixed', lord: 'Mars' },
    { name: 'Sagittarius', short: 'Sg', element: 'Fire', modifier: 'Dual', lord: 'Jupiter' },
    { name: 'Capricorn', short: 'Cp', element: 'Earth', modifier: 'Movable', lord: 'Saturn' },
    { name: 'Aquarius', short: 'Aq', element: 'Air', modifier: 'Fixed', lord: 'Saturn' },
    { name: 'Pisces', short: 'Pi', element: 'Water', modifier: 'Dual', lord: 'Jupiter' }
  ];

  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const NAKSHATRAS = [
    ['Ashwini', 'Ketu'], ['Bharani', 'Venus'], ['Krittika', 'Sun'], ['Rohini', 'Moon'],
    ['Mrigashira', 'Mars'], ['Ardra', 'Rahu'], ['Punarvasu', 'Jupiter'], ['Pushya', 'Saturn'],
    ['Ashlesha', 'Mercury'], ['Magha', 'Ketu'], ['Purva Phalguni', 'Venus'], ['Uttara Phalguni', 'Sun'],
    ['Hasta', 'Moon'], ['Chitra', 'Mars'], ['Swati', 'Rahu'], ['Vishakha', 'Jupiter'],
    ['Anuradha', 'Saturn'], ['Jyeshtha', 'Mercury'], ['Mula', 'Ketu'], ['Purva Ashadha', 'Venus'],
    ['Uttara Ashadha', 'Sun'], ['Shravana', 'Moon'], ['Dhanishta', 'Mars'], ['Shatabhisha', 'Rahu'],
    ['Purva Bhadrapada', 'Jupiter'], ['Uttara Bhadrapada', 'Saturn'], ['Revati', 'Mercury']
  ];

  const TITHIS = [
    'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami',
    'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima'
  ];

  const DASHA_ORDER = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
  const DASHA_YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };

  // Schlyter J2000 orbital elements and secular rates (per Julian century)
  const PLANETS = {
    Mercury: [[0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.25032350, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
    Venus:   [[0.72333566, 0.00000390], [0.00677672, -0.00004107], [3.39467605, -0.00078890], [181.97909950, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
    Mars:    [[1.52371034, 0.00001847], [0.09339410, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
    Jupiter: [[5.20288700, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
    Saturn:  [[9.53667594, -0.00125060], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]],
    Uranus:  [[19.18916464, -0.00196176], [0.04725744, -0.00004397], [0.77263783, -0.00242939], [313.23810451, 428.48202785], [170.95427630, 0.40805281], [74.01692503, 0.04240589]],
    Neptune: [[30.06992276, 0.00026291], [0.00859048, 0.00005105], [1.77004347, 0.00035372], [-55.12002969, 218.45945325], [44.96476227, -0.32241464], [131.78422574, -0.00508664]],
    Pluto:   [[39.48211675, -0.00031596], [0.24882730, 0.00005170], [17.14001206, 0.00004818], [238.92903833, 145.20780515], [224.06891629, -0.04062942], [110.30393684, -0.01183482]]
  };

  function mod(a, n) { return ((a % n) + n) % n; }
  function sin(d) { return Math.sin(d * DEG); }
  function cos(d) { return Math.cos(d * DEG); }
  function atan2(y, x) { return mod(Math.atan2(y, x) * RAD, 360); }

  function julianDay(utcMs) { return utcMs / 86400000 + 2440587.5; }
  function julianCenturies(jd) { return (jd - 2451545.0) / 36525; }

  /** Convert local civil date/time + UTC offset (minutes) to epoch ms. */
  function toUtcMs(localDateTime, utcOffsetMinutes) {
    // Do not let Date.UTC silently normalize an invalid civil date (for example,
    // 2026-02-30 becomes March 2). A birth chart must never be cast for a date
    // the user did not actually enter.
    const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(String(localDateTime || ''));
    if (!m) throw new Error('Invalid local date/time: ' + localDateTime);
    const [, y, mo, d, h, mi, sec = '0', fraction = ''] = m;
    const year = Number(y), month = Number(mo), day = Number(d);
    const hour = Number(h), minute = Number(mi), second = Number(sec);
    const millisecond = Number(fraction.padEnd(3, '0') || 0);
    const offset = utcOffsetMinutes == null ? 0 : Number(utcOffsetMinutes);
    if (!isFinite(offset)) throw new Error('Invalid UTC offset: ' + utcOffsetMinutes);

    // setUTCFullYear avoids Date.UTC's special handling of years 0–99. Checking
    // the resulting components catches month/day/hour overflow as well.
    const wall = new Date(0);
    wall.setUTCFullYear(year, month - 1, day);
    wall.setUTCHours(hour, minute, second, millisecond);
    if (wall.getUTCFullYear() !== year || wall.getUTCMonth() !== month - 1
      || wall.getUTCDate() !== day || wall.getUTCHours() !== hour
      || wall.getUTCMinutes() !== minute || wall.getUTCSeconds() !== second
      || wall.getUTCMilliseconds() !== millisecond) {
      throw new Error('Invalid local date/time: ' + localDateTime);
    }
    return wall.getTime() - offset * 60000;
  }

  /**
   * Sidereal zero-point offsets. Lahiri (Chitrapaksha) is anchored at
   * 23°51'11.6" for J2000 and advanced with the general precession in longitude
   * (IAU 2006: 5028.796"/century). Raman and KP are conventional offsets from Lahiri;
   * Sayan returns 0 (tropical). Agreement with Swiss Ephemeris' Lahiri: ~0.01°.
   */
  function ayanamsa(jd, system) {
    const T = julianCenturies(jd);
    const lahiri = 23.85322 + 1.396886 * T + 0.0003086 * T * T;   // degrees
    switch (system) {
      case 'Raman': return lahiri - 1.4488;
      case 'KP': return lahiri - 0.2119;
      case 'Sayan': return 0;
      case 'Lahiri':
      default: return lahiri;
    }
  }


  function sunLongitude(jd) {
    return P.sunLongitude(jd);
  }


  function moonLongitude(jd) {
    return P.moonPosition(jd).lon;
  }


  function moonNodeLongitude(jd) {
    return P.meanNode(P.toTT(jd));
  }


  function kepler(M, e) {
    let E = M;
    for (let i = 0; i < 10; i++) {
      const dE = (E - e * sin(E) * RAD - M) / (1 - e * cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-10) break;
    }
    return E;
  }

  function planetHeliocentric(name, jd) {
    const el = PLANETS[name].map(([base, rate]) => base + rate * julianCenturies(jd));
    const [a, e, I, L, varpi, Omega] = el;
    const M = mod(L - varpi, 360);
    const E = kepler(M, e) * DEG;
    const xv = a * (cos(E / DEG) - e);
    const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const v = atan2(yv, xv);
    const r = a * (1 - e * Math.cos(E));
    const u = v + varpi - Omega;
    const x = r * (cos(Omega) * cos(u) - sin(Omega) * sin(u) * cos(I));
    const y = r * (sin(Omega) * cos(u) + cos(Omega) * sin(u) * cos(I));
    const z = r * (sin(u) * sin(I));
    return { x, y, z, lon: atan2(y, x) };
  }

  const VSOP_BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];

  function planetGeocentricLongitude(name, jd) {
    if (VSOP_BODIES.includes(name)) return P.geocentric(name, P.toTT(jd)).lon;
    // Pluto is not in VSOP87; keep the documented Keplerian approximation
    const h = planetHeliocentric(name, jd);
    const sl = sunLongitude(jd);
    return atan2(h.y + sin(sl), h.x + cos(sl));
  }

  /** Apparent geocentric position with latitude and distance (for future D-charts). */
  function planetGeocentricPosition(name, jd) {
    if (VSOP_BODIES.includes(name)) return P.geocentric(name, P.toTT(jd));
    const h = planetHeliocentric(name, jd);
    const sl = sunLongitude(jd);
    const gx = h.x + cos(sl), gy = h.y + sin(sl), gz = h.z;
    return { lon: atan2(gy, gx), lat: Math.atan2(gz, Math.hypot(gx, gy)) * RAD, dist: Math.hypot(gx, gy, gz) };
  }


  /** All tropical geocentric longitudes at a UTC instant. */
  function tropicalPositions(jd) {
    const pos = { Sun: sunLongitude(jd), Moon: moonLongitude(jd) };
    for (const name of ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Uranus', 'Neptune', 'Pluto']) {
      pos[name] = planetGeocentricLongitude(name, jd);
    }
    pos.Rahu = moonNodeLongitude(jd);
    pos.Ketu = mod(pos.Rahu + 180, 360);
    return pos;
  }

  /**
   * Sidereal longitude of one graha at a Julian day — the same arithmetic as
   * siderealPositions(), for scan loops that only need one body (Sade Sati,
   * transit boundaries, year-ahead contacts). Computing all eleven bodies for
   * every daily sample was the single largest cost of opening the More tab.
   */
  function grahaLongitude(graha, jd, ayanamsaSystem) {
    const ay = ayanamsa(jd, ayanamsaSystem);
    // same arithmetic as siderealPositions(): Ketu is taken from the tropical node + 180
    if (graha === 'Ketu') return mod(mod(moonNodeLongitude(jd) + 180, 360) - ay, 360);
    const tropical = graha === 'Sun' ? sunLongitude(jd)
      : graha === 'Moon' ? moonLongitude(jd)
        : graha === 'Rahu' ? moonNodeLongitude(jd)
          : planetGeocentricLongitude(graha, jd);
    return mod(tropical - ay, 360);
  }

  /** Retrograde flag of one graha, from its motion over one day. */
  function grahaRetrograde(graha, jd, ayanamsaSystem) {
    if (graha === 'Rahu' || graha === 'Ketu') return true;
    const a = grahaLongitude(graha, jd, ayanamsaSystem);
    const b = grahaLongitude(graha, jd + 1, ayanamsaSystem);
    let delta = b - a;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    return delta < 0;
  }

  /** Sidereal (nirayana) longitudes for the 9 Vedic grahas. */
  function siderealPositions(jd, ayanamsaSystem) {
    const ay = ayanamsa(jd, ayanamsaSystem);
    const tropical = tropicalPositions(jd);
    const out = { ayanamsa: ay };
    for (const g of GRAHAS) out[g] = mod(tropical[g] - ay, 360);
    return out;
  }

  function retrogradeFlags(jd, ayanamsaSystem) {
    const d = 1; // 1 day
    const a = siderealPositions(jd, ayanamsaSystem);
    const b = siderealPositions(jd + d, ayanamsaSystem);
    const flags = {};
    for (const g of GRAHAS) {
      let delta = b[g] - a[g];
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      flags[g] = g === 'Rahu' || g === 'Ketu' ? true : delta < 0;
    }
    return flags;
  }

  /** Sidereal ascendant for a location using local sidereal time. */
  function ascendantLongitude(jd, latitude, longitudeEast, ayanamsaSystem) {
    const jdTT = P.toTT(jd);
    const lst = mod(P.gast(jd) + longitudeEast, 360);       // apparent local sidereal time
    const eps = P.trueObliquity(jdTT);
    const phi = Math.max(-89.9999, Math.min(89.9999, latitude));
    // Standard ascendant: the ecliptic degree rising on the eastern horizon.
    let tropicalAsc = Math.atan2(Math.cos(lst * DEG), -(Math.sin(lst * DEG) * cos(eps) + Math.tan(phi * DEG) * sin(eps))) * RAD;
    tropicalAsc = mod(tropicalAsc, 360);
    return mod(tropicalAsc - ayanamsa(jd, ayanamsaSystem), 360);
  }


  /**
   * Navamsa (D9) sign. Classical Parashari rule:
   *   movable signs (Aries, Cancer, Libra, Capricorn) count from the sign itself,
   *   fixed signs (Taurus, Leo, Scorpio, Aquarius) from the 9th from it,
   *   dual signs (Gemini, Virgo, Sagittarius, Pisces) from the 5th from it.
   * Delegates to the varga module so D1→D9 never drifts from the D9 chart view.
   */
  function d9Sign(siderealLongitude) {
    return Vargas().vargaPosition(siderealLongitude, 'D9').sign;
  }

  function nakshatraFor(longitude) {
    const lon = mod(longitude, 360);
    const idx = Math.floor(lon / (360 / 27));
    const [name, lord] = NAKSHATRAS[idx];
    const span = 360 / 27;
    const offset = lon - idx * span;
    return { index: idx, name, lord, pada: Math.floor(offset / (span / 4)) + 1, degreesInto: offset };
  }

  /** Build one mahadasha and its proportional antardashas. */
  function makeMajorPeriod(lord, start, years) {
    const MS_YEAR = 365.25 * 86400000;
    const end = start + years * MS_YEAR;
    // Antardashas within a mahadasha begin with the mahadasha lord.
    const lordIdx = DASHA_ORDER.indexOf(lord);
    let subCursor = start;
    const antardashas = DASHA_ORDER.map((_, j) => {
      const sub = DASHA_ORDER[(lordIdx + j) % 9];
      const subYears = years * DASHA_YEARS[sub] / 120 * MS_YEAR;
      const subStart = subCursor;
      subCursor += subYears;
      return { lord: sub, start: subStart, end: subCursor };
    });
    return { lord, years, start, end, antardashas };
  }

  function dashaResult(period, utcMs) {
    const ad = period.antardashas.find(a => utcMs >= a.start && utcMs < a.end)
      || period.antardashas[period.antardashas.length - 1];
    return { maha: period.lord, antara: ad.lord, mahaEnd: period.end, antaraEnd: ad.end };
  }

  /** Vimshottari balance at birth + mahadasha/antardasha timeline. */
  function vimshottari(moonSiderealLon, birthUtcMs, yearsAhead) {
    const nak = nakshatraFor(moonSiderealLon);
    const span = 360 / 27;
    const elapsedFraction = nak.degreesInto / span;
    const firstLord = nak.lord;
    const firstYears = DASHA_YEARS[firstLord] * (1 - elapsedFraction);
    const MS_YEAR = 365.25 * 86400000;
    let cursor = birthUtcMs;
    const major = [];
    let idx = DASHA_ORDER.indexOf(firstLord);
    for (let i = 0; i < 12; i++) {
      const lord = DASHA_ORDER[(idx + i) % 9];
      const years = i === 0 ? firstYears : DASHA_YEARS[lord];
      if (cursor > birthUtcMs + (yearsAhead || 30) * MS_YEAR) break;
      const period = makeMajorPeriod(lord, cursor, years);
      major.push(period);
      cursor = period.end;
    }
    return { birthNakshatra: nak, balanceYears: firstYears, major };
  }

  function dashaAt(dasha, utcMs) {
    if (!dasha || !Array.isArray(dasha.major) || !dasha.major.length
      || !isFinite(utcMs) || Math.abs(utcMs) > 8.64e15) return null;
    const first = dasha.major[0];
    // There is no running dasha before the birth instant. Returning a fallback
    // period here used to make a time-travel snapshot look historically wrong.
    if (utcMs < first.start) return null;
    for (const m of dasha.major) {
      if (utcMs >= m.start && utcMs < m.end) return dashaResult(m, utcMs);
    }

    // The stored table is a horizon, not a reason to reuse its last period for
    // every later date. Extend the same deterministic sequence virtually until
    // the requested instant is inside a real period.
    const last = dasha.major[dasha.major.length - 1];
    let lord = last.lord;
    let start = last.end;
    for (let i = 0; i < 10000; i++) {
      lord = DASHA_ORDER[(DASHA_ORDER.indexOf(lord) + 1) % DASHA_ORDER.length];
      const period = makeMajorPeriod(lord, start, DASHA_YEARS[lord]);
      if (utcMs < period.end) return dashaResult(period, utcMs);
      start = period.end;
    }
    return null;
  }

  /** NOAA sunrise/sunset in local clock minutes from midnight. */
  function sunTimes(jd, latitude, longitudeEast, utcOffsetMinutes) {
    const T = julianCenturies(jd);
    const L0 = mod(280.46646 + 36000.76983 * T + 0.0003032 * T * T, 360);
    const M = mod(357.52911 + 35999.05029 * T - 0.0001537 * T * T, 360);
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M)
      + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
    const trueLong = L0 + C;
    const omega = 125.04 - 1934.136 * T;
    const lambda = mod(trueLong - 0.00569 - 0.00478 * sin(omega), 360);
    const eps = 23.439291 - 0.0130042 * T + 0.00256 * cos(omega);
    const decl = Math.asin(sin(eps) * sin(lambda)) * RAD;
    const y = Math.tan(eps * DEG / 2) ** 2;
    const EoT = 4 * RAD * (y * sin(2 * L0) - 2 * 0.016708634 * sin(M)
      + 4 * 0.016708634 * y * sin(M) * cos(2 * L0) - 0.5 * y * y * sin(4 * L0)
      - 1.25 * 0.016708634 ** 2 * sin(2 * M));
    const zenith = 90.833;
    const cosHA = (cos(zenith) / (cos(latitude) * cos(decl))) - Math.tan(latitude * DEG) * Math.tan(decl * DEG);
    // NOAA solar noon in UTC minutes, then converted to local clock time.
    const solarNoon = 720 - 4 * longitudeEast - EoT + (utcOffsetMinutes || 0);
    if (cosHA > 1) return { sunrise: null, sunset: null, noon: solarNoon, polar: 'night' };
    if (cosHA < -1) return { sunrise: null, sunset: null, noon: solarNoon, polar: 'day' };
    const HA = Math.acos(cosHA) * RAD;
    return { sunrise: solarNoon - 4 * HA, sunset: solarNoon + 4 * HA, noon: solarNoon, polar: null };
  }

  /** Full deterministic birth chart. */
  function buildChart(profile) {
    if (!profile || typeof profile !== 'object') throw new Error('Birth profile is required');
    const lat = Number(profile.latitude), lon = Number(profile.longitude);
    if (!isFinite(lat) || lat < -90 || lat > 90) throw new Error(`Latitude must be between -90 and 90 (got ${profile.latitude})`);
    if (!isFinite(lon) || lon < -180 || lon > 180) throw new Error(`Longitude must be between -180 and 180 (got ${profile.longitude})`);
    const off = Number(profile.utcOffsetMinutes);
    if (!isFinite(off) || off < -840 || off > 840) throw new Error(`UTC offset must be within ±14 hours (got ${profile.utcOffsetMinutes})`);
    const utcMs = toUtcMs(profile.birthDateTime, off);
    const jd = julianDay(utcMs);
    const aySystem = profile.ayanamsa || 'Lahiri';
    const pos = siderealPositions(jd, aySystem);
    const retro = retrogradeFlags(jd, aySystem);
    const asc = ascendantLongitude(jd, profile.latitude, profile.longitude, aySystem);
    const ascSign = Math.floor(asc / 30);
    const lagnaLord = SIGNS[ascSign].lord;

    const planets = GRAHAS.map(g => {
      const lon = pos[g];
      const sign = Math.floor(lon / 30);
      const degInSign = mod(lon, 30);
      const house = mod(sign - ascSign, 12) + 1;
      return {
        name: g, longitude: lon, sign, signName: SIGNS[sign].name, degreeInSign: degInSign,
        formattedDegree: `${String(Math.floor(degInSign)).padStart(2, '0')}°${String(Math.floor((degInSign % 1) * 60)).padStart(2, '0')}'`,
        house, retrograde: retro[g], nakshatra: nakshatraFor(lon), d9Sign: d9Sign(lon),
        lordOf: SIGNS[sign].lord
      };
    });
    const byName = Object.fromEntries(planets.map(p => [p.name, p]));
    const houses = SIGNS.map((s, i) => ({
      house: i + 1, sign: mod(ascSign + i, 12), signName: SIGNS[mod(ascSign + i, 12)].name,
      lord: SIGNS[mod(ascSign + i, 12)].lord,
      planets: planets.filter(p => p.sign === mod(ascSign + i, 12)).map(p => p.name)
    }));
    const dasha = vimshottari(pos.Moon, utcMs, 120);   // full life span, not a 40-year stub
    const nak = nakshatraFor(pos.Moon);

    // Dignity (simplified: own / exalted / debilitated / neutral)
    const exalted = { Sun: 0, Moon: 1, Mars: 2, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
    for (const p of planets) {
      if (exalted[p.name] === p.sign) p.dignity = 'Exalted';
      else if (SIGNS[p.sign].lord === p.name) p.dignity = 'Own sign';
      else if (exalted[p.name] === (p.sign + 6) % 12) p.dignity = 'Debilitated';
      else p.dignity = 'Neutral';
    }

    return {
      profile, utcMs, jd, ayanamsa: pos.ayanamsa, ayanamsaSystem: aySystem,
      ascendant: asc, ascendantDegreeInSign: mod(asc, 30), ascendantSign: ascSign, ascendantSignName: SIGNS[ascSign].name,
      lagnaLord, moonNakshatra: nak, planets, byName, houses, dasha,
      d9AscendantSign: d9Sign(asc)
    };
  }

  /** Panchang at a local civil date (noon local time). */
  function panchangForDate(localDate, latitude, longitudeEast, utcOffsetMinutes, ayanamsaSystem) {
    const noonUtc = toUtcMs(localDate + 'T12:00', utcOffsetMinutes);
    const jd = julianDay(noonUtc);
    const ay = ayanamsa(jd, ayanamsaSystem || 'Lahiri');
    const sun = mod(sunLongitude(jd) - ay, 360);
    const moon = mod(moonLongitude(jd) - ay, 360);
    const diff = mod(moon - sun, 360);
    const tithiNumber = Math.floor(diff / 12) + 1;         // 1 .. 30
    const paksha = tithiNumber <= 15 ? 'Shukla' : 'Krishna';
    const tithiName = tithiNumber === 30 ? 'Amavasya' : TITHIS[(tithiNumber - 1) % 15];
    const nak = nakshatraFor(moon);
    const times = sunTimes(jd, latitude, longitudeEast, utcOffsetMinutes);
    // The panchang belongs to the local civil date, not the UTC date. At
    // UTC+14/UTC-12, noon UTC can fall on the previous or next weekday.
    const weekday = new Date(noonUtc + (utcOffsetMinutes || 0) * 60000).getUTCDay();
    // Rahu Kaal: weekday -> 1-indexed eighth of the daylight (Sun 8, Mon 2, Tue 7,
    // Wed 5, Thu 6, Fri 4, Sat 3 — Muhurta Chintamani). The old table here was
    // shifted for five weekdays; caught by tests/panchang.test.js.
    const rahuSegment = [8, 2, 7, 5, 6, 4, 3][weekday];
    const toClock = mins => {
      if (mins == null || !isFinite(mins)) return null;
      const m = Math.round(mod(mins, 1440));
      return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    };
    const daylight = times.sunrise == null || times.sunset == null;
    const segment = daylight ? null : (times.sunset - times.sunrise) / 8;
    const rahuStart = daylight ? null : times.sunrise + (rahuSegment - 1) * segment;
    const rahuEnd = daylight ? null : rahuStart + segment;
    return {
      date: localDate, weekday: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday],
      tithi: tithiNumber === 15 ? 'Shukla Purnima' : `${paksha} ${tithiName}`,
      tithiNumber, paksha,
      nakshatra: nak.name, nakshatraLord: nak.lord,
      sunrise: toClock(times.sunrise), sunset: toClock(times.sunset),
      polar: times.polar || null,
      rahuKaal: daylight ? null : `${toClock(rahuStart)} – ${toClock(rahuEnd)}`,
      moonSign: SIGNS[Math.floor(moon / 30)].name, sunSign: SIGNS[Math.floor(sun / 30)].name
    };
  }

  return {
    DEG, RAD, SIGNS, GRAHAS, NAKSHATRAS, TITHIS, DASHA_ORDER, DASHA_YEARS,
    mod, julianDay, julianCenturies, toUtcMs, ayanamsa, sunLongitude, moonLongitude,
    moonNodeLongitude, planetHeliocentric, planetGeocentricLongitude, tropicalPositions,
    grahaLongitude, grahaRetrograde, siderealPositions, retrogradeFlags,
    ascendantLongitude, d9Sign, nakshatraFor,
    vimshottari, dashaAt, sunTimes, buildChart, panchangForDate,
    planetGeocentricPosition, precise: P, deltaT: P.deltaT
  };
});
