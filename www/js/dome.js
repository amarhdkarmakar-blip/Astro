/* Satya · आकाश मंडल · Sky Dome (UMD, pure, offline)
 *
 * A zenith-centred stereographic all-sky projection computed from the same
 * VSOP87 / ELP-2000 ephemeris as the kundli. Unlike a decorative star picture,
 * every dot is a solved horizontal coordinate (altitude, azimuth) at a stated
 * instant and place. The ecliptic of date, the Sun's daily arc, sidereal sign
 * boundaries and — optionally — the natal graha positions are projected onto
 * the same dome, so you can compare "where the sky is now" with "where it was
 * when you were born" without leaving the screen.
 *
 * Orientation: looking UP, North at top, East at left, South at bottom,
 * West at right. Stereographic radius r = R * tan((90 - alt) / 2), so the
 * horizon (alt 0) is the circle of radius R and the zenith (alt 90) is the
 * centre. Below-horizon bodies are plotted just outside the horizon ring so
 * their direction stays readable; they are never drawn as if visible.
 *
 * Astronomy, not astrology: nothing here is a prediction about your day.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const SKY = isNode ? require('./sky.js') : root.SatyaSky;
  const PLACES = isNode ? require('./places.js') : root.SatyaPlaces;
  const api = factory(E, SKY, PLACES);
  if (isNode) module.exports = api;
  else root.SatyaDome = api;
})(typeof self !== 'undefined' ? self : this, function (E, SKY, PLACES) {
  'use strict';

  const DEG = Math.PI / 180;
  const DAY = 86400000;
  const EARTH_RADIUS = SKY.EARTH_RADIUS_KM;
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु', Lagna: 'लग्न'
  };
  const ABBR = {
    Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me',
    Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke', Lagna: 'La'
  };
  const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  const round = (x, n) => { const f = Math.pow(10, n); return Math.round(x * f) / f; };
  const mod = (x, m) => ((x % m) + m) % m;
  const compass = az => COMPASS[Math.round(mod(az, 360) / 22.5) % 16];
  const hash = str => {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  };

  /**
   * Stereographic projection of horizontal coordinates.
   * The horizon circle has radius R; below-horizon points sit outside it.
   */
  function project(altitude, azimuth, cx, cy, R) {
    const alt = Math.max(-90, Math.min(90, Number(altitude) || 0));
    const az = mod(Number(azimuth) || 0, 360);
    const r = alt >= 0
      ? R * Math.tan((90 - alt) / 2 * DEG)
      : R * (1 + 0.26 * (-alt / 90));
    // Looking up: North at top, East at left.
    return {
      x: round(cx - r * Math.sin(az * DEG), 2),
      y: round(cy - r * Math.cos(az * DEG), 2),
      r: round(r, 2),
      azimuth: round(az, 2),
      altitude: round(alt, 2),
      aboveHorizon: alt >= 0
    };
  }

  /** Horizontal coordinates of a point on the ecliptic of date (no parallax). */
  function eclipticHorizontal(lon, at, location, lat) {
    const jd = E.julianDay(at), jdTT = E.precise.toTT(jd);
    const body = { lon: mod(lon, 360), lat: lat || 0, jd, jdTT, distKm: 1 };
    const eq = SKY.equatorial(body);
    const p = SKY.checkLocation(location);
    const theta = mod(E.precise.gast(jd) + p.longitude, 360);
    return SKY.horizontalFromVector(eq.x, eq.y, eq.z, at, p, theta);
  }

  /** Apparent topological position of a graha at one instant. */
  function grahaHorizontal(name, at, location) {
    if (name === 'Sun' || name === 'Moon' || ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].includes(name)) {
      const b = SKY.bodyPosition(name, at);
      return { body: b, horizontal: SKY.horizontal(b, at, location, true) };
    }
    // Rahu and Ketu are the mean lunar nodes: no parallax, no physical disc.
    // They are plotted on the ecliptic of date and flagged as mean positions.
    if (name === 'Rahu' || name === 'Ketu') {
      const jd = E.julianDay(at);
      const node = E.moonNodeLongitude(jd); // mean ascending node, sidereal
      const ayan = E.ayanamsa(jd, 'Lahiri');
      const lon = mod(node + ayan + (name === 'Ketu' ? 180 : 0), 360);
      return { body: { lon, lat: 0, name, meanNode: true }, horizontal: eclipticHorizontal(lon, at, location, 0) };
    }
    throw new Error('Unsupported dome graha: ' + name);
  }

  function twilightFor(altitude) {
    if (altitude > -0.833) return 'day';
    if (altitude > -6) return 'civil';
    if (altitude > -12) return 'nautical';
    if (altitude > -18) return 'astronomical';
    return 'night';
  }

  /**
   * Full dome computation. `opts.natal` may be a chart from Ephemeris.buildChart.
   */
  function dome(at, location, opts) {
    const when = isFinite(at) ? at : Date.now();
    const p = SKY.checkLocation(location);
    const o = opts || {};
    const size = Number(o.size) || 340;
    const cx = size / 2, cy = size / 2, R = size * 0.39;
    const jd = E.julianDay(when);
    const ayan = E.ayanamsa(jd, 'Lahiri');
    const local = SKY.localInfo(when, p);

    const bodies = GRAHAS.map(name => {
      const { body, horizontal } = grahaHorizontal(name, when, p);
      const pt = project(horizontal.altitude, horizontal.azimuth, cx, cy, R);
      const sidereal = mod(body.lon - ayan, 360);
      return {
        name, deva: DEVA[name], abbr: ABBR[name],
        longitude: round(mod(body.lon, 360), 4),
        siderealLongitude: round(sidereal, 4),
        signName: E.SIGNS[Math.floor(sidereal / 30)].name,
        degreeInSign: round(mod(sidereal, 30), 2),
        altitude: pt.altitude, azimuth: pt.azimuth,
        compass: compass(pt.azimuth),
        aboveHorizon: horizontal.altitude > 0,
        visibleGeometrically: horizontal.altitude > -0.833,
        meanNode: !!body.meanNode,
        x: pt.x, y: pt.y, r: pt.r
      };
    });

    const sun = bodies.find(b => b.name === 'Sun');
    const twilight = twilightFor(sun.altitude);

    // Ecliptic of date, sampled every 4 degrees. Split at the horizon so the
    // visible arc is solid and the hidden arc is dashed in the drawing.
    const ecliptic = [];
    for (let lon = 0; lon <= 360; lon += 4) {
      const h = eclipticHorizontal(lon, when, p, 0);
      ecliptic.push({ lon, ...project(h.altitude, h.azimuth, cx, cy, R) });
    }
    // Sidereal sign boundaries (Lahiri) on today's ecliptic.
    const signMarks = E.SIGNS.map((sign, i) => {
      const lon = mod(ayan + i * 30, 360);
      const h = eclipticHorizontal(lon, when, p, 0);
      return { sign: sign.name, short: sign.short, index: i, ...project(h.altitude, h.azimuth, cx, cy, R) };
    });

    // The Sun's path over the local civil day, sampled every 20 minutes.
    const localMidnight = when - ((when + p.utcOffsetMinutes * 60000) % DAY);
    const sunPath = [];
    for (let m = 0; m <= 1440; m += 20) {
      const t = localMidnight + m * 60000;
      const b = SKY.bodyPosition('Sun', t);
      const h = SKY.horizontal(b, t, p, false);
      sunPath.push({ minute: m, ...project(h.altitude, h.azimuth, cx, cy, R), aboveHorizon: h.altitude > 0 });
    }

    // Natal grahas + Lagna, converted from sidereal to the ecliptic of date by
    // adding today's ayanamsa, then projected as directions (no parallax).
    const natal = [];
    if (o.natal && o.natal.byName) {
      const items = [...GRAHAS.map(name => [name, o.natal.byName[name] && o.natal.byName[name].longitude]),
        ['Lagna', o.natal.ascendant]];
      for (const [name, sidLon] of items) {
        if (!isFinite(sidLon)) continue;
        const lon = mod(sidLon + ayan, 360);
        const h = eclipticHorizontal(lon, when, p, 0);
        natal.push({
          name, deva: DEVA[name], abbr: ABBR[name],
          siderealLongitude: round(mod(sidLon, 360), 3),
          signName: E.SIGNS[Math.floor(mod(sidLon, 360) / 30)].name,
          compass: compass(h.azimuth),
          ...project(h.altitude, h.azimuth, cx, cy, R)
        });
      }
    }

    const result = {
      at: when, location: p, local, ayanamsa: round(ayan, 4),
      size, cx, cy, radius: R, twilight, sunAltitude: sun.altitude,
      bodies, ecliptic, signMarks, sunPath, natal,
      notes: [
        'Stereographic sky view looking up: North at top, East at left.',
        'Positions are apparent geocentric ecliptic-of-date coordinates with topocentric horizontal correction for the Sun and planets.',
        'Rahu and Ketu are mean lunar nodes on the ecliptic, not physical bodies with parallax or discs.',
        'Below-horizon points are plotted outside the horizon circle; daylight, cloud and terrain still decide visibility.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      at: Math.floor(when / 60000), lat: p.latitude, lon: p.longitude,
      bodies: bodies.map(b => [b.name, Math.round(b.altitude * 100), Math.round(b.azimuth * 100)]),
      natal: natal.map(n => [n.name, Math.round(n.siderealLongitude * 100)])
    }));
    return result;
  }

  const TWILIGHT_SKY = {
    day:       ['#203A63', '#0E213C'],
    civil:     ['#1B2849', '#0C1528'],
    nautical:  ['#131C36', '#080E1D'],
    astronomical: ['#0D1328', '#060A16'],
    night:     ['#0A1020', '#04070F']
  };

  /** Deterministic faint background stars; identical instant always draws identically. */
  function stars(seed, cx, cy, R, count) {
    let s = parseInt(seed, 16) || 1;
    const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const out = [];
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const rr = Math.sqrt(rand()) * R * 0.98;
      out.push({
        x: round(cx + rr * Math.cos(a), 1),
        y: round(cy + rr * Math.sin(a), 1),
        r: round(0.4 + rand() * 0.75, 2),
        o: round(0.18 + rand() * 0.42, 2)
      });
    }
    return out;
  }

  /** Split an ecliptic path into continuous above-horizon and below-horizon runs. */
  function pathSegments(points, above) {
    const runs = [];
    let cur = [];
    for (const pt of points) {
      if (pt.aboveHorizon === above) cur.push(pt);
      else if (cur.length) { runs.push(cur); cur = []; }
    }
    if (cur.length) runs.push(cur);
    if (above && points[0].aboveHorizon && runs.length > 1) {
      runs[0] = runs.pop().concat(runs[0]); // wrap-around across 0°
    }
    return runs.map(run => run.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ')).join(' ');
  }

  /**
   * Self-contained SVG drawing of `dome()`. All text is escaped; no scripts,
   * no external references, no randomness. `opts`: showNatal, showEcliptic,
   * showSunPath, showStars, title.
   */
  function svg(data, opts) {
    const d = data, o = opts || {};
    const size = d.size, cx = d.cx, cy = d.cy, R = d.radius;
    const palette = TWILIGHT_SKY[d.twilight] || TWILIGHT_SKY.night;
    const showNatal = o.showNatal !== false && d.natal.length > 0;
    const showEcliptic = o.showEcliptic !== false;
    const showSunPath = o.showSunPath !== false;
    const showStars = o.showStars !== false;
    const gid = 'dome-' + d.determinismHash;
    const parts = [];
    parts.push(`<svg class="dome-svg" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${gid}-t ${gid}-d">`);
    parts.push(`<title id="${gid}-t">${esc(o.title || ('Sky dome at ' + d.local.date + ' ' + d.local.time + ', ' + d.location.place))}</title>`);
    parts.push(`<desc id="${gid}-d">${esc('Looking up from ' + d.location.place + '. North at top, East at left. '
      + d.bodies.filter(b => b.aboveHorizon).map(b => b.name + ' ' + b.altitude.toFixed(0) + ' degrees above horizon at ' + b.compass).join('; ')
      + '. ' + d.bodies.filter(b => !b.aboveHorizon).length + ' grahas below the horizon.')}</desc>`);
    parts.push(`<defs><radialGradient id="${gid}-sky" cx="50%" cy="45%" r="62%">`
      + `<stop offset="0%" stop-color="${palette[0]}"/><stop offset="100%" stop-color="${palette[1]}"/></radialGradient>`
      + `<clipPath id="${gid}-clip"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath></defs>`);
    parts.push(`<rect width="${size}" height="${size}" fill="#070B13"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${gid}-sky)"/>`);

    if (showStars) {
      parts.push(`<g clip-path="url(#${gid}-clip)">` + stars(d.determinismHash, cx, cy, R, 56)
        .map(st => `<circle cx="${st.x}" cy="${st.y}" r="${st.r}" fill="#F4EFE6" opacity="${st.o}"/>`).join('') + '</g>');
    }

    // Altitude rings (30° and 60°) and meridian/cardinal spokes.
    for (const alt of [30, 60]) {
      const rr = round(R * Math.tan((90 - alt) / 2 * DEG), 2);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${rr}" fill="none" stroke="rgba(216,179,106,.16)" stroke-width=".8" stroke-dasharray="2 4"/>`);
    }
    for (const az of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const rim = project(0, az, cx, cy, R);
      parts.push(`<line x1="${cx}" y1="${cy}" x2="${rim.x}" y2="${rim.y}" stroke="rgba(216,179,106,.10)" stroke-width=".7"/>`);
    }

    if (showSunPath) {
      const visible = d.sunPath.filter(p => p.aboveHorizon);
      if (visible.length > 1) {
        parts.push(`<path d="${visible.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ')}" fill="none" stroke="rgba(231,168,92,.34)" stroke-width="1.2" stroke-dasharray="3 4"/>`);
      }
    }

    if (showEcliptic) {
      const below = pathSegments(d.ecliptic, false);
      const above = pathSegments(d.ecliptic, true);
      if (below) parts.push(`<path d="${below}" fill="none" stroke="rgba(216,179,106,.20)" stroke-width="1" stroke-dasharray="2 4"/>`);
      if (above) parts.push(`<path d="${above}" fill="none" stroke="rgba(216,179,106,.68)" stroke-width="1.5"/>`);
      for (const m of d.signMarks) {
        if (!m.aboveHorizon) continue;
        parts.push(`<circle cx="${m.x}" cy="${m.y}" r="1.5" fill="#D8B36A" opacity=".8"/>`);
        const labelR = Math.hypot(m.x - cx, m.y - cy) || 1;
        const lx = round(m.x + (m.x - cx) / labelR * 11, 1);
        const ly = round(m.y + (m.y - cy) / labelR * 11, 1);
        parts.push(`<text x="${lx}" y="${ly}" fill="rgba(243,216,155,.72)" font-size="7" text-anchor="middle" font-family="sans-serif">${esc(m.short)}</text>`);
      }
    }

    // Horizon ring and cardinal labels.
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#D8B36A" stroke-width="1.4" opacity=".85"/>`);
    const cardinals = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
    for (const [label, az] of cardinals) {
      const p = project(0, az, cx, cy, R);
      const dx = Math.sin(az * DEG), dy = Math.cos(az * DEG);
      const lx = round(p.x - dx * 13, 1), ly = round(p.y - dy * 13 + 3, 1);
      parts.push(`<text x="${lx}" y="${ly}" fill="#F3D89B" font-size="11" font-weight="700" text-anchor="middle" font-family="sans-serif">${label}</text>`);
    }
    parts.push(`<text x="${cx}" y="${round(cy - 6, 1)}" fill="rgba(216,179,106,.45)" font-size="7" letter-spacing="1" text-anchor="middle" font-family="sans-serif">ZENITH</text>`);

    if (showNatal) {
      for (const n of d.natal) {
        parts.push(`<g class="dome-natal"><path d="M${n.x} ${round(n.y - 4, 2)} L${round(n.x + 4, 2)} ${n.y} L${n.x} ${round(n.y + 4, 2)} L${round(n.x - 4, 2)} ${n.y} Z" fill="none" stroke="#83B9A4" stroke-width="1.1" opacity="${n.aboveHorizon ? '.9' : '.4'}"/>`
          + `<title>${esc(n.deva + ' ' + n.name + ' at birth · ' + n.signName + ' · ' + (n.aboveHorizon ? n.altitude.toFixed(0) + '° above at ' + n.compass : 'below horizon'))}</title></g>`);
      }
    }

    for (const b of d.bodies) {
      const isMoon = b.name === 'Moon', isSun = b.name === 'Sun';
      const fill = isSun ? '#F3D89B' : isMoon ? '#F4EFE6' : b.meanNode ? '#B9A5D6' : '#9CC8D8';
      const radius = isSun || isMoon ? 6.5 : 4.6;
      const opacity = b.aboveHorizon ? 1 : 0.42;
      const group = [`<g class="dome-body" data-graha="${esc(b.name)}" opacity="${opacity}">`];
      if (b.aboveHorizon) group.push(`<circle cx="${b.x}" cy="${b.y}" r="${radius + 3.5}" fill="${fill}" opacity=".14"/>`);
      if (!b.aboveHorizon) group.push(`<circle cx="${b.x}" cy="${b.y}" r="${radius + 2}" fill="none" stroke="${fill}" stroke-width=".8" stroke-dasharray="2 2"/>`);
      group.push(`<circle cx="${b.x}" cy="${b.y}" r="${radius}" fill="${fill}" stroke="#0A1020" stroke-width=".9"/>`);
      // Label offset away from the zenith so it never collides with the dot.
      const dist = Math.hypot(b.x - cx, b.y - cy) || 1;
      const lx = round(b.x + (b.x - cx) / dist * (radius + 9), 1);
      const ly = round(b.y + (b.y - cy) / dist * (radius + 9) + 3, 1);
      group.push(`<text x="${lx}" y="${ly}" fill="${fill}" font-size="8.5" font-weight="600" text-anchor="middle" font-family="sans-serif">${esc(b.abbr)}</text>`);
      group.push(`<title>${esc(b.deva + ' ' + b.name + ' · ' + b.altitude.toFixed(1) + '° altitude · ' + b.compass + ' ' + b.azimuth.toFixed(0) + '° · ' + (b.aboveHorizon ? 'above' : 'below') + ' horizon' + (b.meanNode ? ' · mean node' : ''))}</title>`);
      group.push('</g>');
      parts.push(group.join(''));
    }

    parts.push(`<text x="${cx}" y="${round(size - 4, 1)}" fill="rgba(183,178,168,.55)" font-size="7" text-anchor="middle" font-family="sans-serif">N ↑ · E ← · LOOKING UP · ${esc(d.local.time)} · ${esc(d.determinismHash)}</text>`);
    parts.push('</svg>');
    return parts.join('');
  }

  /**
   * Solve the next rise/set crossing of a graha on or after `at`.
   * Horizon dip follows Meeus: -0.833° for Sun/planets, upper-limb + refraction
   * for the Moon. Returns null for a crossing that does not occur (polar day/night).
   */
  function solveCrossing(name, at, location, kind, horizonDeg) {
    const p = SKY.checkLocation(location);
    const signal = t => {
      const { horizontal } = grahaHorizontal(name, t, p);
      return horizontal.altitude - horizonDeg(t);
    };
    let lo = at, hi = at + 2 * DAY, flo = signal(lo);
    for (let t = at + 3600000; t <= hi; t += 3600000) {
      const f = signal(t);
      const crossed = kind === 'rise' ? (flo < 0 && f >= 0) : (flo > 0 && f <= 0);
      if (crossed) {
        let a = t - 3600000, b = t, fa = flo;
        for (let i = 0; i < 34; i++) {
          const mid = (a + b) / 2, fm = signal(mid);
          if (kind === 'rise' ? (fa < 0 && fm >= 0) : (fa > 0 && fm <= 0)) b = mid;
          else { a = mid; fa = fm; }
        }
        return Math.round((a + b) / 2 / 1000) * 1000;
      }
      lo = t; flo = f;
    }
    return null;
  }

  /** Rise/set times for one graha in the local day containing `at`. */
  function riseSet(at, location, name) {
    const when = isFinite(at) ? at : Date.now();
    const p = SKY.checkLocation(location);
    const local = SKY.localInfo(when, p);
    const start = when - ((when + p.utcOffsetMinutes * 60000) % DAY);
    const dip = t => {
      if (name === 'Moon') {
        const moon = SKY.bodyPosition('Moon', t);
        const parallax = Math.asin(EARTH_RADIUS / moon.distKm) * 180 / Math.PI;
        return 0.7275 * parallax - 0.5667;
      }
      return -0.833;
    };
    const rise = solveCrossing(name, start, p, 'rise', dip);
    const set = solveCrossing(name, start, p, 'set', dip);
    const { horizontal } = grahaHorizontal(name, when, p);
    return {
      name, deva: DEVA[name], local,
      rise: rise == null ? null : { at: rise, local: SKY.localInfo(rise, p) },
      set: set == null ? null : { at: set, local: SKY.localInfo(set, p) },
      altitude: round(horizontal.altitude, 2),
      azimuth: round(horizontal.azimuth, 2),
      compass: compass(horizontal.azimuth),
      meanNode: name === 'Rahu' || name === 'Ketu'
    };
  }
  return {
    GRAHAS, DEVA, ABBR, COMPASS, esc, round, mod, compass, hash,
    project, eclipticHorizontal, grahaHorizontal, twilightFor, dome, svg,
    stars, pathSegments, solveCrossing, riseSet, TWILIGHT_SKY
  };
});
