/* Satya · Sky Atlas (UMD, pure, offline)
 *
 * An all-sky stereographic planetarium drawn from the same VSOP87/ELP-2000
 * ephemeris as the kundli, plus 332 real bright stars (Gaia DR3 / Hipparcos /
 * BSC5, propagated to J2027.0) and our own simple constellation stick figures.
 *
 * Projection: stereographic from the nadir onto the horizon plane, so zenith
 * is the centre and the horizon is the rim. Looking UP at the sky with North
 * at the top, East is on the LEFT (the mirror of a ground map) — labelled on
 * the chart. Azimuth is counted north through east, altitude from the horizon.
 *
 * This is observation, not interpretation: no "lucky" directions, no remedy,
 * no forecast. Sun altitude sets a daylight/twilight/night wash so it is
 * obvious why a geometrically above-horizon planet may not be visible.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const SKY = isNode ? require('./sky.js') : root.SatyaSky;
  const STARS = isNode ? require('./vendor/bright-stars.js') : root.SatyaBrightStars;
  const api = factory(E, SKY, STARS);
  if (isNode) module.exports = api;
  else root.SatyaSkyMap = api;
})(typeof self !== 'undefined' ? self : this, function (E, SKY, STARS) {
  'use strict';

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const sin = d => Math.sin(d * DEG), cos = d => Math.cos(d * DEG), tan = d => Math.tan(d * DEG);
  const mod = (x, m) => ((x % m) + m) % m;
  const round = (x, n) => { const f = Math.pow(10, n); return Math.round(x * f) / f; };
  const P = E.precise;

  /** Equatorial (degrees of date) -> horizontal, matching SKY.horizontal's geocentric formula. */
  function toHorizontal(ra, dec, at, location) {
    const p = SKY.checkLocation(location);
    const theta = mod(P.gast(E.julianDay(at)) + p.longitude, 360);
    const phi = p.latitude * DEG, d = dec * DEG, hour = (theta - ra) * DEG;
    const altitude = Math.asin(clamp(sin(p.latitude) * sin(dec) + cos(p.latitude) * cos(dec) * Math.cos(hour), -1, 1)) * RAD;
    const azimuth = mod(Math.atan2(Math.sin(hour),
      Math.cos(hour) * sin(p.latitude) - tan(dec) * cos(p.latitude)) * RAD + 180, 360);
    return { altitude, azimuth, hourAngle: mod(theta - ra + 180, 360) - 180 };
  }

  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }

  /** Stereographic all-sky projection. size = dome diameter in SVG units. */
  function project(altitude, azimuth, size) {
    const cx = size / 2, cy = size / 2, radius = size / 2;
    const zenithDistance = clamp(90 - altitude, 0, 179.9);
    const r = radius * tan(zenithDistance / 2);
    return {
      x: round(cx - r * sin(azimuth), 2),
      y: round(cy - r * cos(azimuth), 2),
      r: round(r, 2),
      inside: r <= radius + 0.01
    };
  }

  /** Ecliptic of date (lon, 0) -> horizontal, sampled every `step` degrees. */
  function eclipticCurve(at, location, step) {
    const jd = E.julianDay(at), jdTT = P.toTT(jd);
    const out = [];
    for (let lon = 0; lon <= 360; lon += (step || 5)) {
      const eq = SKY.equatorial({ lon: lon % 360, lat: 0, jdTT });
      const h = toHorizontal(eq.ra, eq.dec, at, location);
      out.push(Object.assign({ lon }, h, project(h.altitude, h.azimuth, 100)));
    }
    return out;
  }

  /** Celestial equator (dec = 0) -> horizontal, sampled every `step` degrees. */
  function equatorCurve(at, location, step) {
    const out = [];
    for (let ra = 0; ra <= 360; ra += (step || 10)) {
      const h = toHorizontal(ra, 0, at, location);
      out.push(Object.assign({ ra }, h, project(h.altitude, h.azimuth, 100)));
    }
    return out;
  }

  /** Everything the drawing needs at one instant, in one deterministic object. */
  function build(at, location, opts) {
    const o = opts || {};
    const p = SKY.checkLocation(location);
    const size = o.size || 340;
    const when = isFinite(at) ? at : Date.now();
    const snapshot = SKY.snapshot(when, p);
    const stars = STARS.STARS.map(([ra, dec, mag, name], index) => {
      const h = toHorizontal(ra, dec, when, p);
      const pt = project(h.altitude, h.azimuth, size);
      return { index, ra, dec, mag, name: name || '', altitude: round(h.altitude, 3), azimuth: round(h.azimuth, 3), above: h.altitude > -0.5, x: pt.x, y: pt.y, r: pt.r };
    });
    const bodies = snapshot.bodies.map(b => {
      const pt = project(b.altitude, b.azimuth, size);
      return Object.assign({}, b, { x: pt.x, y: pt.y, rNorm: round(pt.r / (size / 2), 5), inside: pt.inside });
    });
    const curvePoints = arr => arr.map(v => {
      const pt = project(v.altitude, v.azimuth, size);
      return { x: pt.x, y: pt.y, above: v.altitude > 0 };
    });
    const ecliptic = curvePoints(eclipticCurve(when, p, 4));
    const equator = curvePoints(equatorCurve(when, p, 8));
    const starByIndex = new Map(stars.map(s => [s.index, s]));
    const figures = STARS.FIGURES.map(f => ({
      name: f.name,
      lines: f.lines.map(([a, b]) => [starByIndex.get(a), starByIndex.get(b)])
        .filter(([u, v]) => u && v && u.above && v.above)
        .map(([u, v]) => [u.x, u.y, v.x, v.y])
    })).filter(f => f.lines.length);
    const sun = bodies.find(b => b.name === 'Sun');
    const moon = bodies.find(b => b.name === 'Moon');
    const result = {
      at: when, location: p, local: snapshot.local, size,
      sunAltitude: sun.altitude, moon: moon, phase: snapshot.phase,
      stars, bodies, ecliptic, equator, figures,
      skyCondition: sun.altitude > -6 ? 'daylight' : sun.altitude > -18 ? 'twilight' : 'night'
    };
    result.determinismHash = SKY.hash(JSON.stringify({
      at: Math.floor(when / 1000), lat: p.latitude, lon: p.longitude,
      b: bodies.map(b => [b.name, Math.round(b.altitude * 10), Math.round(b.azimuth * 10)]),
      s: stars.filter(s => s.above).map(s => [Math.round(s.altitude * 10), Math.round(s.azimuth * 10)])
    }));
    return result;
  }

  /* ---------------- SVG drawing ---------------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (x, n) => Number(x).toFixed(n == null ? 1 : n);

  function polylineSegments(points, size) {
    const r = size / 2;
    // Break the curve where it crosses below the horizon (clipped to the dome).
    let out = '', run = [];
    const flush = () => {
      if (run.length > 1) out += `<polyline points="${run.map(v => v[0] + ',' + v[1]).join(' ')}"/>`;
      run = [];
    };
    for (const v of points) {
      if (v.above && Math.hypot(v.x - r, v.y - r) <= r + 1) run.push([v.x, v.y]);
      else flush();
    }
    flush();
    return out;
  }

  /** The Moon's lit limb, drawn as a circle + elliptical terminator. */
  function moonGlyph(moon, phase, x, y) {
    const r = 7;
    const k = Math.cos(phase.phaseAngle * DEG); // >0 gibbous, <0 crescent
    const rx = Math.abs(k) * r;
    const litRight = phase.waxing;
    // Bright hemisphere: a half-disc plus a half-ellipse of width |k|*r.
    const outerSweep = litRight ? 1 : 0;
    const innerSweep = (k >= 0) ? (litRight ? 0 : 1) : (litRight ? 1 : 0);
    const d = `M ${fmt(x)} ${fmt(y - r)} A ${r} ${r} 0 0 ${outerSweep} ${fmt(x)} ${fmt(y + r)} A ${fmt(rx, 2)} ${r} 0 0 ${innerSweep} ${fmt(x)} ${fmt(y - r)} Z`;
    return `<g class="sky-moon"><circle cx="${fmt(x)}" cy="${fmt(y)}" r="${r + 2}" fill="none" stroke="#F3D89B" stroke-opacity=".35" stroke-width=".7"/><circle cx="${fmt(x)}" cy="${fmt(y)}" r="${r}" fill="#2A333F"/><path d="${d}" fill="#F7E7BE"/></g>`;
  }

  const BODY_COLOR = { Sun: '#F6C35B', Moon: '#F3E6C8', Mercury: '#C9BFA8', Venus: '#F5DEA6', Mars: '#E3886B', Jupiter: '#E8C49B', Saturn: '#D8BA7C' };
  const BODY_ABBR = { Sun: 'Su', Moon: '', Mercury: 'Me', Venus: 'Ve', Mars: 'Ma', Jupiter: 'Ju', Saturn: 'Sa' };

  function renderSvg(model, opts) {
    const o = opts || {};
    const size = model.size;
    const cx = size / 2, cy = size / 2, radius = size / 2;
    const showFigures = o.figures !== false;
    const showGrid = o.grid !== false;
    const showEcliptic = o.ecliptic !== false;
    const showLabels = o.labels !== false;
    const pad = 22, view = size + pad * 2;
    const wash = model.skyCondition === 'daylight' ? 0.52 : model.skyCondition === 'twilight' ? 0.22 : 0;
    const id = 'sky-' + model.determinismHash;

    let svg = `<svg class="sky-atlas-svg" viewBox="0 0 ${view} ${view}" role="img" aria-labelledby="${id}-t ${id}-d" xmlns="http://www.w3.org/2000/svg">
  <title id="${id}-t">All-sky chart at ${esc(model.local.date)} ${esc(model.local.time)}</title>
  <desc id="${id}-d">Zenith at the centre, horizon at the rim, north at the top and east at the left. ${model.skyCondition}. Sun altitude ${fmt(model.sunAltitude)} degrees. ${model.bodies.filter(b => b.aboveHorizon).length} of 7 Sun, Moon and planets geometrically above the horizon.</desc>
  <defs>
    <radialGradient id="${id}-bg" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#0B1320"/><stop offset="70%" stop-color="#131F2E"/><stop offset="100%" stop-color="#263244"/>
    </radialGradient>
    <radialGradient id="${id}-day" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#2D547D"/><stop offset="100%" stop-color="#6E88A6"/>
    </radialGradient>
    <clipPath id="${id}-clip"><circle cx="${cx}" cy="${cy}" r="${radius}"/></clipPath>
  </defs>
  <circle cx="${cx}" cy="${cy}" r="${radius + 8}" fill="none" stroke="rgba(216,179,106,.22)" stroke-width="1"/>
  <circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#${id}-bg)"/>
  <g clip-path="url(#${id}-clip)">
    ${wash ? `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#${id}-day)" opacity="${wash}"/>` : ''}
    ${showGrid ? `<g class="sky-grid" fill="none" stroke="rgba(216,179,106,.16)" stroke-width=".7">
      <circle cx="${cx}" cy="${cy}" r="${fmt(radius * 0.268, 1)}"/>
      <circle cx="${cx}" cy="${cy}" r="${fmt(radius * 0.5774, 1)}"/>
      ${[0, 30, 60, 90, 120, 150].map(a => {
        const p1 = project(0, a, size), p2 = project(0, a + 180, size);
        return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}"/>`;
      }).join('')}
      <text x="${cx}" y="${fmt(cy - radius * 0.5774 + 11)}" fill="rgba(216,179,106,.45)" stroke="none" font-size="8">60°</text>
      <text x="${cx}" y="${fmt(cy - radius * 0.268 + 11)}" fill="rgba(216,179,106,.45)" stroke="none" font-size="8">30°</text>
    </g>` : ''}
    ${showEcliptic ? `<g class="sky-ecliptic" fill="none" stroke="#E4B04A" stroke-width="1" stroke-opacity=".55" stroke-dasharray="4 3">${polylineSegments(model.ecliptic, size)}</g>` : ''}
    ${showEcliptic ? `<g class="sky-equator" fill="none" stroke="#83B9A4" stroke-width=".7" stroke-opacity=".35" stroke-dasharray="2 4">${polylineSegments(model.equator, size)}</g>` : ''}
    ${showFigures ? `<g class="sky-figures" fill="none" stroke="#8FA9C4" stroke-width=".65" stroke-opacity=".4">${model.figures.map(f =>
      `<g><title>${esc(f.name)}</title>${f.lines.map(([x1, y1, x2, y2]) =>
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join('')}</g>`).join('')}</g>` : ''}
    <g class="sky-stars">${model.stars.filter(s => s.above).map(s => {
      const rad = clamp(2.15 - s.mag * 0.42, 0.55, 3.4);
      const labeled = showLabels && s.name && (s.mag <= 1.6 || s.name === 'Shaula' || s.name === 'Alnilam');
      return `<g><title>${esc(s.name || 'Star')} · mag ${fmt(s.mag, 2)} · altitude ${fmt(s.altitude)}°</title>` +
        (s.mag < 1 ? `<circle cx="${s.x}" cy="${s.y}" r="${fmt(rad * 2.4, 2)}" fill="#F7E7BE" opacity=".12"/>` : '') +
        `<circle cx="${s.x}" cy="${s.y}" r="${fmt(rad, 2)}" fill="#F7F1E4" opacity="${fmt(clamp(0.45 + (3 - s.mag) * 0.18, 0.45, 1), 2)}"/>` +
        (labeled ? `<text x="${fmt(s.x + rad + 3, 1)}" y="${fmt(s.y + 3, 1)}" fill="#E9DEC8" fill-opacity=".72" font-size="8">${esc(s.name)}</text>` : '') +
        '</g>';
    }).join('')}</g>
    <g class="sky-bodies">${model.bodies.filter(b => b.inside && b.aboveHorizon).map(b => {
      const label = b.name === 'Moon' ? '' : BODY_ABBR[b.name];
      const color = BODY_COLOR[b.name] || '#F4EFE6';
      if (b.name === 'Moon') return moonGlyph(b, model.phase, b.x, b.y) +
        (showLabels ? `<text x="${fmt(b.x + 10, 1)}" y="${fmt(b.y + 3, 1)}" fill="#F3D89B" font-size="9">Moon</text>` : '');
      const rad = b.name === 'Sun' ? 7 : 4.2;
      return `<g><title>${esc(b.name)} · altitude ${fmt(b.altitude)}° · azimuth ${fmt(b.azimuth)}°</title>` +
        (b.name === 'Sun' ? `<circle cx="${b.x}" cy="${b.y}" r="${rad + 4}" fill="${color}" opacity=".2"/>` : '') +
        `<circle cx="${b.x}" cy="${b.y}" r="${rad}" fill="${color}" stroke="#101720" stroke-width=".8"/>` +
        (showLabels ? `<text x="${fmt(b.x + rad + 3, 1)}" y="${fmt(b.y + 3, 1)}" fill="${color}" font-size="9" font-weight="600">${label}</text>` : '') + '</g>';
    }).join('')}</g>
  </g>
  <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="rgba(216,179,106,.55)" stroke-width="1"/>
  <g class="sky-compass" fill="#E4B04A" font-size="10" font-weight="600" text-anchor="middle">
    <text x="${cx}" y="${pad - 6}">N</text><text x="${cx}" y="${view - 6}">S</text>
    <text x="${pad - 10}" y="${cy + 4}">E</text><text x="${view - pad + 10}" y="${cy + 4}">W</text>
  </g>
</svg>`;
    return svg;
  }

  return { DEG, RAD, toHorizontal, clamp, project, eclipticCurve, equatorCurve, build, renderSvg, BODY_COLOR, BODY_ABBR };
});
