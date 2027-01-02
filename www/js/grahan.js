/* Satya · ग्रहण · solar and lunar eclipses from the engine's own Sun and Moon (UMD, pure)
 *
 * Every panchang prints the grahan dates; almost none shows where they came
 * from, and most copy one city's timings for the whole country. This module
 * computes them from the same VSOP87 Sun and ELP-2000/82 Moon as the rest of
 * Satya, for *your* coordinates, and prints the geometry it used:
 *
 *   Lunar eclipses — the Moon's distance from the centre of the Earth's shadow
 *   against the umbral and penumbral radii, enlarged for the atmosphere by
 *   Danjon's rule (R = 1.01·π☾ + π☉ ∓ s☉, the convention of NASA's Five
 *   Millennium Canon). Contacts P1 U1 U2 · max · U3 U4 P4 are bisected to the
 *   second, and local visibility is the Moon's topocentric altitude at this place.
 *
 *   Solar eclipses — globally, the shadow axis is built from the Sun and Moon
 *   vectors: γ (its closest approach to the Earth's centre, in Earth radii, with
 *   the flattened outline of the Earth), and the penumbral/umbral cone radii in
 *   the fundamental plane (Besselian l1, l2) decide partial / annular / total /
 *   hybrid. Locally, the Moon is moved to the observer (topocentric parallax,
 *   WGS-84) and the contacts are the instants when the two discs touch.
 *   Moon radius k = 0.2725076 for outer contacts and 0.272281 for inner ones,
 *   Sun semi-diameter 959.63″ at 1 AU — NASA's constants.
 *
 *   Sutak — the Panchang convention (Dharmasindhu / Nirnayasindhu): 4 prahara
 *   (12 h) before a solar grahan, 3 prahara (9 h) before the umbral phase of a
 *   lunar one, kept only where the grahan is visible and never for a penumbral
 *   eclipse. It is printed as a ritual observance window with its source — not
 *   as a health claim and not as a reason for fear.
 *
 * Accuracy, measured against the independent astronomy-engine library (the
 * comparison runs in tests/grahan.test.js):
 *   - 2000–2050: the same 230 eclipses, with every greatest-eclipse instant
 *     within 21 s, and the greatest-eclipse point of the 72 central solar
 *     eclipses within 20 km;
 *   - local solar contacts at 20 cities, 2019–2030 (326 contacts): median 5 s,
 *     90 % within 12 s. Grazes of magnitude below 0.01 reach a minute, because
 *     when two discs barely touch the contact instant is ill-conditioned;
 *   - the 7 Sept 2025 total lunar eclipse: every contact within 16 s of NASA's
 *     published times.
 * Classification follows NASA where the reference cannot: hybrids, and
 * non-central annular/total eclipses (2014 Apr 29, 2043 Apr 9).
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaGrahan = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const P = E.precise;
  const D2R = Math.PI / 180;
  const R2D = 180 / Math.PI;
  const DAY = 86400000;
  const HOUR = 3600000;
  const MIN = 60000;
  const AU_KM = 149597870.7;
  const RE = 6378.137;                    // Earth equatorial radius, km (WGS-84)
  const FLAT = 1 / 298.257223563;         // WGS-84 flattening
  const E2 = FLAT * (2 - FLAT);
  const K_OUTER = 0.2725076;              // Moon radius / RE — outer (penumbral) contacts
  const K_INNER = 0.272281;               // Moon radius / RE — inner (umbral) contacts
  const SUN_SD_1AU = 959.63;              // arcsec
  const SUN_RADIUS_RE = SUN_SD_1AU / 206264.806 * AU_KM / RE;
  const SYNODIC = 29.530588861;
  const HORIZON = -0.833;                 // upper limb on the horizon, with refraction
  const mod = (x, m) => ((x % m) + m) % m;
  const jdOf = ms => ms / DAY + 2440587.5;
  const msOf = jd => (jd - 2440587.5) * DAY;

  /* vectors */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => Math.sqrt(dot(a, a));
  const angle = (a, b) => Math.atan2(norm(cross(a, b)), dot(a, b)) * R2D;

  const KIND = {
    total: { deva: 'खग्रास', label: 'Total' },
    partial: { deva: 'खंडग्रास', label: 'Partial' },
    annular: { deva: 'कंकणाकृति', label: 'Annular' },
    hybrid: { deva: 'संकर', label: 'Hybrid (total–annular)' },
    penumbral: { deva: 'उपच्छाया', label: 'Penumbral' }
  };
  const TYPE = {
    solar: { deva: 'सूर्य ग्रहण', label: 'Solar eclipse' },
    lunar: { deva: 'चंद्र ग्रहण', label: 'Lunar eclipse' }
  };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /* ---------------- the sky at an instant ---------------- */

  /** Apparent geocentric Sun and Moon (ecliptic of date), plus obliquity and GAST. */
  function sky(ms) {
    const jd = jdOf(ms);
    const jdTT = P.toTT(jd);
    const earth = P.heliocentric('Earth', jdTT);
    const moon = P.moonPosition(jd);
    return {
      jd, jdTT,
      sun: { lon: P.sunLongitude(jd), lat: -earth.lat, distAU: earth.r, distKm: earth.r * AU_KM },
      moon: { lon: moon.lon, lat: moon.lat, distKm: moon.dist }
    };
  }

  /** Ecliptic (λ, β, distance) → equatorial rectangular, same distance unit. */
  function eclToEq(lon, lat, dist, eps) {
    const l = lon * D2R, b = lat * D2R, e = eps * D2R;
    const x = dist * Math.cos(b) * Math.cos(l);
    const y = dist * Math.cos(b) * Math.sin(l);
    const z = dist * Math.sin(b);
    return [x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)];
  }

  /** Great-circle separation of two ecliptic positions, degrees (haversine: stable at small angles). */
  function separation(lon1, lat1, lon2, lat2) {
    const dLat = (lat2 - lat1) * D2R, dLon = (lon2 - lon1) * D2R;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(dLon / 2) ** 2;
    return 2 * Math.asin(Math.min(1, Math.sqrt(a))) * R2D;
  }

  /* ---------------- numerical helpers ---------------- */

  function goldenMin(f, a, b, tol) {
    const g = (Math.sqrt(5) - 1) / 2;
    let c = b - g * (b - a), d = a + g * (b - a);
    let fc = f(c), fd = f(d);
    while (b - a > tol) {
      if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); }
      else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); }
    }
    return (a + b) / 2;
  }

  /** Coarse scan then golden section: robust for a smooth single dip in [a, b]. */
  function findMin(f, a, b, step) {
    let best = a, bestV = Infinity;
    for (let t = a; t <= b; t += step) {
      const v = f(t);
      if (v < bestV) { bestV = v; best = t; }
    }
    return goldenMin(f, Math.max(a, best - step), Math.min(b, best + step), 500);
  }

  /** Root of f between a and b (f(a), f(b) of opposite sign), to `tol` ms. */
  function bisect(f, a, b, tol) {
    let fa = f(a);
    for (let i = 0; i < 80 && b - a > (tol || 500); i++) {
      const m = (a + b) / 2, fm = f(m);
      if ((fm < 0) === (fa < 0)) { a = m; fa = fm; } else b = m;
    }
    return Math.round((a + b) / 2);
  }

  /** Both crossings of the negative dip of f around `peak`, searching up to `reach` ms away. */
  function crossings(f, peak, reach) {
    let lo = peak - reach, hi = peak + reach;
    if (f(lo) <= 0 || f(hi) <= 0) { lo = peak - 2 * reach; hi = peak + 2 * reach; }
    return [bisect(f, lo, peak), bisect(f, peak, hi)];
  }

  /* ---------------- new and full moons ---------------- */

  function phaseAngle(ms) {
    const jd = jdOf(ms);
    return mod(P.moonPosition(jd).lon - P.sunLongitude(jd), 360);
  }

  /** Newton on the Sun–Moon elongation: target 0 (amavasya) or 180 (purnima). */
  function refineSyzygy(seedMs, target) {
    let t = seedMs;
    for (let i = 0; i < 30; i++) {
      const d = mod(phaseAngle(t) - target + 180, 360) - 180;
      const step = -d / 12.1907 * DAY;
      t += step;
      if (Math.abs(step) < 500) break;
    }
    return t;
  }

  /** Every new and full moon in [fromMs, toMs), chronological. */
  function syzygies(fromMs, toMs) {
    const out = [];
    const k0 = Math.floor((jdOf(fromMs) - 2451550.09766) / SYNODIC) - 1;
    for (let k = k0; msOf(2451550.09766 + SYNODIC * k) < toMs + 2 * DAY; k++) {
      for (const [frac, type, target] of [[0, 'solar', 0], [0.5, 'lunar', 180]]) {
        const t = refineSyzygy(msOf(2451550.09766 + SYNODIC * (k + frac)), target);
        if (t >= fromMs && t < toMs) out.push({ type, ms: t });
      }
    }
    return out.sort((a, b) => a.ms - b.ms);
  }

  /* ---------------- lunar eclipses ---------------- */

  /** The Moon against the Earth's shadow at an instant (all angles in degrees). */
  function shadowAt(ms) {
    const s = sky(ms);
    const d = separation(s.moon.lon, s.moon.lat, s.sun.lon + 180, -s.sun.lat);
    const piM = Math.asin(RE / s.moon.distKm) * R2D;
    const sdM = Math.asin(K_OUTER * RE / s.moon.distKm) * R2D;
    const piS = Math.asin(RE / s.sun.distKm) * R2D;
    const sdS = SUN_SD_1AU / 3600 / s.sun.distAU;
    return {
      d, piM, sdM,
      umbra: 1.01 * piM + piS - sdS,      // Danjon
      penumbra: 1.01 * piM + piS + sdS,
      sky: s
    };
  }

  /**
   * The lunar eclipse at a full moon, or null.
   * Contacts: P1/P4 penumbral, U1/U4 partial, U2/U3 total; `peak` is greatest eclipse.
   */
  function lunarEclipseAt(fullMoonMs) {
    const first = sky(fullMoonMs);
    if (Math.abs(first.moon.lat) > 1.8) return null;        // far outside any shadow
    const peak = Math.round(findMin(t => shadowAt(t).d, fullMoonMs - 5 * HOUR, fullMoonMs + 5 * HOUR, 20 * MIN));
    const at = shadowAt(peak);
    const penumbralMagnitude = (at.penumbra + at.sdM - at.d) / (2 * at.sdM);
    if (penumbralMagnitude <= 0) return null;
    const umbralMagnitude = (at.umbra + at.sdM - at.d) / (2 * at.sdM);
    const kind = umbralMagnitude >= 1 ? 'total' : umbralMagnitude > 0 ? 'partial' : 'penumbral';
    const edge = pick => t => { const x = shadowAt(t); return x.d - pick(x); };
    const contacts = {};
    [contacts.P1, contacts.P4] = crossings(edge(x => x.penumbra + x.sdM), peak, 5 * HOUR);
    if (kind !== 'penumbral') [contacts.U1, contacts.U4] = crossings(edge(x => x.umbra + x.sdM), peak, 4 * HOUR);
    if (kind === 'total') [contacts.U2, contacts.U3] = crossings(edge(x => x.umbra - x.sdM), peak, 3 * HOUR);
    // sign of γ: + when the Moon passes north of the shadow's centre
    const north = at.sky.moon.lat > -at.sky.sun.lat ? 1 : -1;
    return {
      type: 'lunar', kind, peak, contacts,
      umbralMagnitude: round(umbralMagnitude, 4),
      penumbralMagnitude: round(penumbralMagnitude, 4),
      gamma: round(north * at.d / at.piM, 4),
      moonLongitude: at.sky.moon.lon,
      durations: {
        penumbral: minutes(contacts.P4 - contacts.P1),
        partial: contacts.U1 ? minutes(contacts.U4 - contacts.U1) : 0,
        total: contacts.U2 ? minutes(contacts.U3 - contacts.U2) : 0
      }
    };
  }

  /* ---------------- solar eclipses: the shadow axis ---------------- */

  /** Shadow-axis geometry in Earth radii (Besselian-style quantities). */
  function axisAt(ms) {
    const s = sky(ms);
    const eps = P.trueObliquity(s.jdTT);
    const S = eclToEq(s.sun.lon, s.sun.lat, s.sun.distKm / RE, eps);
    const M = eclToEq(s.moon.lon, s.moon.lat, s.moon.distKm / RE, eps);
    const SM = sub(M, S);
    const dSM = norm(SM);
    const u = scale(SM, 1 / dSM);                 // axis direction, Sun → Moon → Earth
    const zM = -dot(M, u);                        // Moon to the fundamental plane
    const X = add(M, scale(u, zM));               // axis ∩ fundamental plane
    const np = [0, 0, 1];
    const ey0 = sub(np, scale(u, dot(np, u)));
    const ey = scale(ey0, 1 / norm(ey0));
    const ex = cross(ey, u);
    const x = dot(X, ex), y = dot(X, ey);
    const rho1 = Math.sqrt(1 - E2 * (1 - u[2] * u[2]));  // the Earth's outline is an ellipse here
    const sinF1 = (SUN_RADIUS_RE + K_OUTER) / dSM;
    const sinF2 = (SUN_RADIUS_RE - K_INNER) / dSM;
    const cosF1 = Math.sqrt(1 - sinF1 * sinF1), cosF2 = Math.sqrt(1 - sinF2 * sinF2);
    return {
      x, y, X, u, M, s,
      gamma: Math.hypot(x, y) * (y >= 0 ? 1 : -1),
      gammaEff: Math.hypot(x, y / rho1),
      l1: zM * sinF1 / cosF1 + K_OUTER / cosF1,   // penumbral radius (always > 0)
      l2: zM * sinF2 / cosF2 - K_INNER / cosF2,   // umbral radius: < 0 total, > 0 annular
      tanF1: sinF1 / cosF1, tanF2: sinF2 / cosF2
    };
  }

  /** Where the shadow axis meets the WGS-84 ellipsoid (null if it misses). */
  function axisGroundPoint(a) {
    // ray X − s·u, solve x² + y² + z²/(1−f)² = 1
    const q = 1 / ((1 - FLAT) * (1 - FLAT));
    const [X0, X1, X2] = a.X, [u0, u1, u2] = a.u;
    const A = u0 * u0 + u1 * u1 + q * u2 * u2;
    const B = -2 * (X0 * u0 + X1 * u1 + q * X2 * u2);
    const C = X0 * X0 + X1 * X1 + q * X2 * X2 - 1;
    const disc = B * B - 4 * A * C;
    if (disc < 0) return null;
    const sN = (-B - Math.sqrt(disc)) / (2 * A);
    const sF = (-B + Math.sqrt(disc)) / (2 * A);
    const sHit = Math.max(sN, sF);                // the surface facing the Moon
    const p = sub(a.X, scale(a.u, sHit));
    const lon = mod(Math.atan2(p[1], p[0]) * R2D - P.gast(a.s.jd) + 180, 360) - 180;
    const lat = Math.atan2(p[2], (1 - FLAT) * (1 - FLAT) * Math.hypot(p[0], p[1])) * R2D;
    return { latitude: round(lat, 2), longitude: round(lon, 2), height: sHit };
  }

  /** The solar eclipse at a new moon (global), or null. */
  function solarEclipseAt(newMoonMs) {
    const first = sky(newMoonMs);
    if (Math.abs(first.moon.lat) > 1.8) return null;
    const peak = Math.round(findMin(t => Math.abs(axisAt(t).gamma), newMoonMs - 5 * HOUR, newMoonMs + 5 * HOUR, 20 * MIN));
    const a = axisAt(peak);
    const g = a.gammaEff;
    let kind, central = g < 1;
    let magnitude;
    if (central) {
      const zeta = Math.sqrt(1 - g * g);          // the surface point rises toward the Moon
      const l1s = a.l1 - zeta * a.tanF1, l2s = a.l2 - zeta * a.tanF2;
      kind = a.l2 < 0 ? 'total' : l2s > 0 ? 'annular' : 'hybrid';
      magnitude = (l1s - l2s) / (l1s + l2s);      // ratio of apparent diameters on the axis
    } else if (g < 1 + Math.abs(a.l2)) {
      kind = a.l2 < 0 ? 'total' : 'annular';      // non-central: the shadow only grazes the Earth
      magnitude = (a.l1 - (g - 1)) / (a.l1 + a.l2);
    } else if (g < 1 + a.l1) {
      kind = 'partial';
      magnitude = (a.l1 - (g - 1)) / (a.l1 + a.l2);
    } else return null;
    const ground = central ? axisGroundPoint(a) : null;
    return {
      type: 'solar', kind, central, peak,
      gamma: round(a.gamma, 4),
      magnitude: round(magnitude, 4),
      greatestAt: ground ? { latitude: ground.latitude, longitude: ground.longitude } : null,
      moonLongitude: a.s.moon.lon
    };
  }

  /* ---------------- local circumstances ---------------- */

  /** Geocentric observer vector (Earth radii, equatorial of date) for a local sidereal angle. */
  function observer(latDeg, lstDeg, heightM) {
    const phi = latDeg * D2R;
    const u = Math.atan((1 - FLAT) * Math.tan(phi));
    const h = (heightM || 0) / 1000 / RE;
    const rs = (1 - FLAT) * Math.sin(u) + h * Math.sin(phi);
    const rc = Math.cos(u) + h * Math.cos(phi);
    const th = lstDeg * D2R;
    return [rc * Math.cos(th), rc * Math.sin(th), rs];
  }

  /** The Sun and Moon as seen from a place on the Earth (topocentric). */
  function localView(ms, lat, lon) {
    const s = sky(ms);
    const eps = P.trueObliquity(s.jdTT);
    const lst = P.gast(s.jd) + lon;
    const O = observer(lat, lst, 0);
    const S = sub(eclToEq(s.sun.lon, s.sun.lat, s.sun.distKm / RE, eps), O);
    const M = sub(eclToEq(s.moon.lon, s.moon.lat, s.moon.distKm / RE, eps), O);
    const dS = norm(S), dM = norm(M);
    const phi = lat * D2R, th = lst * D2R;
    const Z = [Math.cos(phi) * Math.cos(th), Math.cos(phi) * Math.sin(th), Math.sin(phi)];
    return {
      sep: angle(S, M),
      sdS: Math.asin(SUN_RADIUS_RE / dS) * R2D,
      sdMo: Math.asin(K_OUTER / dM) * R2D,
      sdMi: Math.asin(K_INNER / dM) * R2D,
      sunAlt: Math.asin(dot(S, Z) / dS) * R2D,
      moonAlt: Math.asin(dot(M, Z) / dM) * R2D
    };
  }

  /** Fraction of the Sun's disc area covered by the Moon's (two-circle overlap). */
  function obscuration(rSun, rMoon, d) {
    if (d >= rSun + rMoon) return 0;
    if (d <= Math.abs(rMoon - rSun)) return rMoon >= rSun ? 1 : (rMoon * rMoon) / (rSun * rSun);
    const a = Math.acos((d * d + rSun * rSun - rMoon * rMoon) / (2 * d * rSun));
    const b = Math.acos((d * d + rMoon * rMoon - rSun * rSun) / (2 * d * rMoon));
    const area = rSun * rSun * (a - Math.sin(2 * a) / 2) + rMoon * rMoon * (b - Math.sin(2 * b) / 2);
    return area / (Math.PI * rSun * rSun);
  }

  /**
   * The part of [from, to] during which `alt(t)` is above the horizon,
   * found by a 2-minute scan and refined by bisection.
   */
  function visibleSpan(alt, from, to) {
    const up = t => alt(t) - HORIZON;
    const step = 2 * MIN;
    let start = null, end = null, prevT = from, prevUp = up(from) > 0;
    if (prevUp) start = from;
    for (let t = Math.min(from + step, to); ; t = Math.min(t + step, to)) {
      const nowUp = up(t) > 0;
      if (nowUp !== prevUp) {
        const cross = bisect(up, prevT, t, 1000);
        if (nowUp && start === null) start = cross;
        if (!nowUp && start !== null && end === null) end = cross;
      }
      prevT = t; prevUp = nowUp;
      if (t >= to) break;
    }
    if (start !== null && end === null) end = prevUp ? to : end;
    return start === null ? null : { start, end: end === null ? to : end };
  }

  /** Local circumstances of a solar eclipse at (lat, lon). */
  function solarLocal(eclipse, lat, lon) {
    const f = t => { const v = localView(t, lat, lon); return v.sep - (v.sdS + v.sdMo); };
    const max = Math.round(findMin(t => localView(t, lat, lon).sep, eclipse.peak - 5 * HOUR, eclipse.peak + 5 * HOUR, 15 * MIN));
    const v = localView(max, lat, lon);
    if (v.sep >= v.sdS + v.sdMo) {
      return { visible: false, occurs: false, reason: 'The Moon\u2019s disc does not reach the Sun\u2019s from this place.' };
    }
    const [C1, C4] = crossings(f, max, 3 * HOUR);
    const inner = t => { const w = localView(t, lat, lon); return w.sep - Math.abs(w.sdMi - w.sdS); };
    let C2 = null, C3 = null, kind = 'partial';
    if (inner(max) < 0) {
      [C2, C3] = crossings(inner, max, 10 * MIN);
      kind = v.sdMi > v.sdS ? 'total' : 'annular';
    }
    const magnitude = kind === 'partial' ? (v.sdS + v.sdMo - v.sep) / (2 * v.sdS) : v.sdMi / v.sdS;
    const span = visibleSpan(t => localView(t, lat, lon).sunAlt, C1, C4);
    if (!span) {
      // The discs would overlap only "through" the Earth: the Moon's shadow falls on
      // the day side and never reaches a place where the Sun is down. Printing a
      // magnitude here would describe an eclipse nobody at this place can see.
      return { occurs: false, visible: false, reason: 'The eclipse happens while the Sun is below the horizon here.' };
    }
    const altAt = t => round(localView(t, lat, lon).sunAlt, 1);
    return {
      occurs: true,
      visible: true,
      kind,
      contacts: { C1, C2, max, C3, C4 },
      magnitude: round(magnitude, 3),
      obscuration: round(obscuration(v.sdS, kind === 'partial' ? v.sdMo : v.sdMi, v.sep), 3),
      altitude: { C1: altAt(C1), max: round(v.sunAlt, 1), C4: altAt(C4) },
      visibleFrom: span.start,
      visibleTo: span.end,
      begin: C1, end: C4,
      reason: null
    };
  }

  /** Local visibility of a lunar eclipse at (lat, lon) — the contacts are the same everywhere. */
  function lunarLocal(eclipse, lat, lon) {
    const c = eclipse.contacts;
    const alt = t => localView(t, lat, lon).moonAlt;
    const from = eclipse.kind === 'penumbral' ? c.P1 : c.U1;
    const to = eclipse.kind === 'penumbral' ? c.P4 : c.U4;
    const span = visibleSpan(alt, from, to);
    const altitudes = {};
    for (const k of ['P1', 'U1', 'U2', 'U3', 'U4', 'P4']) if (c[k]) altitudes[k] = round(alt(c[k]), 1);
    altitudes.max = round(alt(eclipse.peak), 1);
    return {
      occurs: true,
      visible: !!span,
      kind: eclipse.kind,
      contacts: c,
      altitude: altitudes,
      visibleFrom: span ? span.start : null,
      visibleTo: span ? span.end : null,
      begin: from, end: to,
      reason: span ? null : 'The Moon is below the horizon here for the whole of the eclipse.'
    };
  }

  /* ---------------- sutak ---------------- */

  const SUTAK_RULE = {
    solar: { prahara: 4, hours: 12, from: 'sparsha (first contact at this place)' },
    lunar: { prahara: 3, hours: 9, from: 'sparsha (the Moon entering the umbra)' }
  };
  const SUTAK_SOURCE = 'Dharmasindhu and Nirnayasindhu (grahana prakarana): sutak begins 4 prahara before a solar and 3 prahara before a lunar grahan, and ends with moksha.';

  function sutakFor(eclipse, local) {
    const rule = SUTAK_RULE[eclipse.type];
    if (eclipse.type === 'lunar' && eclipse.kind === 'penumbral') {
      return { applies: false, reason: 'A penumbral eclipse only dims the Moon and is not observed in the Panchang tradition, so no sutak is kept.', source: SUTAK_SOURCE };
    }
    if (!local || !local.visible) {
      return { applies: false, reason: 'Not visible from this place, and sutak is kept only where the grahan is seen.', source: SUTAK_SOURCE };
    }
    return {
      applies: true,
      start: local.begin - rule.hours * HOUR,
      end: local.end,
      hours: rule.hours, prahara: rule.prahara,
      rule: `${rule.prahara} prahara (${rule.hours} h) before ${rule.from}, until moksha.`,
      source: SUTAK_SOURCE
    };
  }

  /* ---------------- catalogue ---------------- */

  /** Every eclipse (global) with its peak in [fromMs, toMs). */
  function between(fromMs, toMs) {
    const out = [];
    for (const s of syzygies(fromMs - DAY, toMs + DAY)) {
      const e = s.type === 'solar' ? solarEclipseAt(s.ms) : lunarEclipseAt(s.ms);
      if (e && e.peak >= fromMs && e.peak < toMs) out.push(e);
    }
    return out;
  }

  const SIGNS = E.SIGNS;

  /**
   * Eclipses for a person and a place: global facts, local circumstances,
   * sutak, and where each one falls in the sidereal zodiac and the natal chart.
   * @param {object} opts { fromMs, months|toMs, latitude, longitude, ayanamsa, chart, limit }
   */
  function forPlace(opts) {
    const o = opts || {};
    const from = isFinite(o.fromMs) ? o.fromMs : Date.now();
    const to = isFinite(o.toMs) ? o.toMs : from + (o.months || 24) * 30.44 * DAY;
    const lat = Number(o.latitude), lon = Number(o.longitude);
    if (!isFinite(lat) || !isFinite(lon)) throw new Error('A place (latitude, longitude) is required for local circumstances');
    const ay = o.ayanamsa || (o.chart && o.chart.ayanamsaSystem) || 'Lahiri';
    const chart = o.chart || null;
    let list = between(from, to);
    if (o.limit) list = list.slice(0, o.limit);
    const rows = list.map(e => {
      const local = e.type === 'solar' ? solarLocal(e, lat, lon) : lunarLocal(e, lat, lon);
      const sid = mod(e.moonLongitude - E.ayanamsa(jdOf(e.peak), ay), 360);
      const sign = Math.floor(sid / 30);
      const nak = E.nakshatraFor(sid);
      const natal = chart ? natalContext(chart, sid) : null;
      const row = {
        type: e.type, kind: e.kind, central: e.central, peak: e.peak,
        title: `${TYPE[e.type].label} \u00b7 ${KIND[e.kind].label}`,
        deva: `${KIND[e.kind].deva} ${TYPE[e.type].deva}`,
        global: e, local,
        sutak: sutakFor(e, local),
        sidereal: { longitude: round(sid, 2), sign, signName: SIGNS[sign].name, nakshatra: nak.name, pada: nak.pada, lord: nak.lord },
        natal
      };
      row.hash = hash(JSON.stringify([e.type, e.kind, e.peak, local.begin || null, local.end || null, round(lat, 4), round(lon, 4), ay]));
      return row;
    });
    return {
      rows,
      place: { latitude: lat, longitude: lon },
      ayanamsa: ay,
      determinismHash: hash(rows.map(r => r.hash).join('|')),
      notes: [
        'Computed from Satya\u2019s own VSOP87 Sun and ELP-2000/82 Moon for these coordinates; a printed panchang usually gives one city\u2019s timings for the whole country.',
        'Lunar-eclipse contacts are the same instant everywhere; only whether the Moon is above your horizon changes. Solar-eclipse contacts change with the place, so they are computed for yours.',
        'Sutak is a ritual observance convention, printed with its source. Satya makes no health claim about eclipses and sells nothing to \u201cprotect\u201d you from one.'
      ]
    };
  }

  /** Where an eclipse point falls for a natal chart: houses from Moon and Lagna, and close natal grahas. */
  function natalContext(chart, sid) {
    const sign = Math.floor(sid / 30);
    const fromLagna = mod(sign - chart.ascendantSign, 12) + 1;
    const fromMoon = mod(sign - chart.byName.Moon.sign, 12) + 1;
    const near = [];
    for (const p of chart.planets) {
      const orb = Math.abs(mod(sid - p.longitude + 180, 360) - 180);
      if (orb <= 3) near.push({ graha: p.name, orb: round(orb, 2) });
    }
    const lagnaOrb = Math.abs(mod(sid - chart.ascendant + 180, 360) - 180);
    if (lagnaOrb <= 3) near.push({ graha: 'Lagna', orb: round(lagnaOrb, 2) });
    near.sort((a, b) => a.orb - b.orb);
    return { fromLagna, fromMoon, near };
  }

  function minutes(ms) { return Math.round(ms / MIN); }
  function round(x, n) { const f = Math.pow(10, n); return Math.round(x * f) / f; }

  return {
    KIND, TYPE, SUTAK_RULE, SUTAK_SOURCE,
    syzygies, lunarEclipseAt, solarEclipseAt, solarLocal, lunarLocal, sutakFor,
    between, forPlace, natalContext, obscuration, localView, axisAt, shadowAt, hash
  };
});
