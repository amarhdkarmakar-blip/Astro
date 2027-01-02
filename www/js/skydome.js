/* Satya · खगोल गुम्बद · Sky Dome (UMD, pure, offline)
 *
 * A real horizon projection of the sky above one place at one instant — not a
 * decorative star field. Altitude and azimuth come from SatyaSky's topocentric
 * horizontal coordinates (VSOP87 / ELP-2000, Earth-radius parallax), so the
 * Moon, planets and the ecliptic land where they actually are above your
 * horizon tonight.
 *
 * The one thing no other astrology app draws here: your natal sidereal house
 * cusps converted to the ecliptic of the moment and plotted along the same
 * ecliptic line. That makes "your 10th house is on tonight's eastern horizon"
 * a thing you can see rather than a sentence to believe.
 *
 * Projection is azimuthal equidistant, zenith at centre, north at top:
 *     r = (90° − altitude) / 90° × R,   x = r sin(az),   y = −r cos(az)
 * The horizon is therefore a circle of radius R, equal altitude steps are
 * equal distances, and nothing is hidden by a perspective trick.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const SKY = isNode ? require('./sky.js') : root.SatyaSky;
  const api = factory(E, SKY);
  if (isNode) module.exports = api;
  else root.SatyaSkyDome = api;
})(typeof self !== 'undefined' ? self : this, function (E, SKY) {
  'use strict';

  const R = 156, CX = 200, CY = 200;
  const COLORS = {
    Sun: '#F6D27A', Moon: '#F4EFE6', Mercury: '#C9D7E8', Venus: '#F4E0BA',
    Mars: '#E28B7B', Jupiter: '#E7C79A', Saturn: '#CBB185'
  };
  const SIZES = { Sun: 8.5, Moon: 7, Venus: 6, Jupiter: 5.8, Mars: 5, Mercury: 4.4, Saturn: 5.2 };
  const ABBR = { Sun: 'Su', Moon: 'Mo', Mercury: 'Me', Venus: 'Ve', Mars: 'Ma', Jupiter: 'Ju', Saturn: 'Sa' };

  const round = (x, n) => { const f = Math.pow(10, n); return Math.round(x * f) / f; };
  const mod = (x, m) => ((x % m) + m) % m;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Azimuthal-equidistant projection of an altitude/azimuth pair. */
  function project(altitude, azimuth) {
    if (!isFinite(altitude) || !isFinite(azimuth)) return { x: CX, y: CY, r: 0 };
    const r = ((90 - Math.max(-90, Math.min(90, altitude))) / 90) * R;
    const a = azimuth * Math.PI / 180;
    return { x: CX + r * Math.sin(a), y: CY - r * Math.cos(a), r };
  }

  /** Geocentric horizontal coordinates of one point on the ecliptic of date. */
  function eclipticHorizontal(lon, at, p, jd, jdTT) {
    return SKY.horizontal({ lon: mod(lon, 360), lat: 0, distKm: SKY.AU_KM, jd, jdTT }, at, p, false);
  }

  /** Light condition from the Sun's geometric altitude. */
  function lightFor(sunAlt) {
    if (sunAlt > -0.833) return { key: 'day', label: 'Daylight', top: '#1B3A5C', bottom: '#0E2238', stars: 0 };
    if (sunAlt > -6) return { key: 'civil', label: 'Civil twilight', top: '#232A4C', bottom: '#10192B', stars: 18 };
    if (sunAlt > -18) return { key: 'astro', label: 'Astronomical twilight', top: '#141A33', bottom: '#0A1020', stars: 48 };
    return { key: 'night', label: 'Night', top: '#0A1022', bottom: '#060912', stars: 72 };
  }

  /**
   * Compute everything the dome needs. `chart` is optional and is used only
   * for the natal house-cusp overlay on the ecliptic.
   */
  function dome(at, location, opts) {
    const when = isFinite(at) ? at : Date.now();
    const p = SKY.checkLocation(location);
    const o = opts || {};
    const jd = E.julianDay(when), jdTT = SKY.bodyPosition('Sun', when).jdTT;
    const ay = E.ayanamsa(jd, (o.chart && o.chart.ayanamsaSystem) || 'Lahiri');

    const bodies = SKY.BODIES.map(name => {
      const b = SKY.bodyPosition(name, when);
      const h = SKY.horizontal(b, when, p, true);
      const sidereal = mod(b.lon - ay, 360);
      return {
        name,
        altitude: round(h.altitude, 3), azimuth: round(h.azimuth, 3),
        aboveHorizon: h.altitude >= 0,
        visibleGeometrically: h.altitude > -0.833,
        tropicalLongitude: round(b.lon, 4),
        siderealLongitude: round(sidereal, 4),
        siderealSignName: E.SIGNS[Math.floor(sidereal / 30)].name,
        point: project(h.altitude, h.azimuth),
        color: COLORS[name], size: SIZES[name], abbr: ABBR[name]
      };
    });
    const sun = bodies.find(b => b.name === 'Sun');
    const moon = bodies.find(b => b.name === 'Moon');
    const light = lightFor(sun.altitude);
    const phase = SKY.phaseAt(when);

    // Sample the ecliptic (tropical longitude at this instant) once per 5° and
    // split it into contiguous above-horizon / below-horizon polylines.
    const ecliptic = [];
    const segments = [];
    let current = null;
    for (let lon = 0; lon <= 360; lon += 5) {
      const h = eclipticHorizontal(lon, when, p, jd, jdTT);
      const above = h.altitude >= 0;
      const pt = project(h.altitude, h.azimuth);
      const node = { lon: lon % 360, altitude: round(h.altitude, 2), azimuth: round(h.azimuth, 2), x: round(pt.x, 2), y: round(pt.y, 2), above };
      ecliptic.push(node);
      if (!current || current.above !== above) {
        current = { above, points: [node] };
        segments.push(current);
      } else current.points.push(node);
    }

    // Natal whole-sign cusps: sidereal longitude + ayanamsa = ecliptic degree
    // of the *moment*, which is what belongs on the sky dome.
    const houses = [];
    if (o.chart && isFinite(o.chart.ascendant)) {
      for (let i = 0; i < 12; i++) {
        const sidereal = mod(o.chart.ascendant + i * 30, 360);
        const tropical = mod(sidereal + ay, 360);
        const h = eclipticHorizontal(tropical, when, p, jd, jdTT);
        houses.push({
          house: i + 1, siderealLongitude: round(sidereal, 3), tropicalLongitude: round(tropical, 3),
          signName: E.SIGNS[Math.floor(sidereal / 30)].name,
          altitude: round(h.altitude, 2), azimuth: round(h.azimuth, 2),
          aboveHorizon: h.altitude >= 0,
          point: project(h.altitude, h.azimuth)
        });
      }
    }

    const result = {
      at: when, location: p, local: SKY.localInfo(when, p),
      bodies, sun, moon, phase, light,
      ecliptic, segments, houses,
      ayanamsa: round(ay, 4),
      projection: 'azimuthal equidistant, zenith centred, north up',
      notes: [
        'Geometric topocentric altitude and azimuth; terrain, clouds and light pollution are not modelled.',
        'Natal house cusps are plotted as their ecliptic degree at this instant, not as your birth horizon.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      at: Math.floor(when / 1000), lat: p.latitude, lon: p.longitude,
      bodies: bodies.map(b => [b.name, Math.round(b.altitude * 100), Math.round(b.azimuth * 100)]),
      houses: houses.map(h => Math.round(h.tropicalLongitude * 100))
    }));
    return result;
  }

  /** Deterministic star positions from a 32-bit LCG — no Math.random. */
  function stars(seedText, count) {
    let s = parseInt(hash(seedText), 16) || 1;
    const out = [];
    for (let i = 0; i < count; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const az = (s / 4294967296) * 360;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const alt = 6 + (s / 4294967296) * 84;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const r = 0.45 + (s / 4294967296) * 1.05;
      const pt = project(alt, az);
      out.push({ x: round(pt.x, 2), y: round(pt.y, 2), r: round(r, 2), opacity: round(0.25 + r * 0.45, 2) });
    }
    return out;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  /** Moon glyph: the illuminated limb follows the measured phase elongation. */
  function moonGlyph(x, y, r, elongation) {
    const elong = mod(elongation || 0, 360);
    const waxing = elong < 180;
    const q = waxing ? elong : 360 - elong;
    const k = Math.cos(q * Math.PI / 180);
    const dir = waxing ? 1 : -1;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const dy = -r + (2 * r * i) / 12;
      pts.push(`${(x + dir * k * Math.sqrt(Math.max(0, r * r - dy * dy))).toFixed(2)},${(y + dy).toFixed(2)}`);
    }
    for (let i = 12; i >= 0; i--) {
      const dy = -r + (2 * r * i) / 12;
      pts.push(`${(x + dir * Math.sqrt(Math.max(0, r * r - dy * dy))).toFixed(2)},${(y + dy).toFixed(2)}`);
    }
    return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}" fill="#3B362E" stroke="#F3D89B" stroke-width=".8"/><path d="M${pts.join(' L')} Z" fill="#F6EACB"/>`;
  }

  /**
   * Standalone, accessible SVG. `opts.showHouses` toggles the natal ecliptic
   * cusps; everything else is derived from `d`.
   */
  function svg(d, opts) {
    const o = opts || {};
    const showHouses = o.showHouses !== false && d.houses && d.houses.length > 0;
    const starField = stars(d.determinismHash + '|' + d.light.key, d.light.stars);
    const uid = 'dome-' + d.determinismHash;

    const starSvg = starField.map(s => `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="#F7EEDB" opacity="${s.opacity}"/>`).join('');
    const eclipticSvg = d.segments.map(seg => {
      const pts = seg.points.map(pt => `${pt.x},${pt.y}`).join(' ');
      return `<polyline points="${pts}" fill="none" stroke="${seg.above ? '#E4B04A' : '#8B744A'}" stroke-width="${seg.above ? 1.7 : 1}" stroke-opacity="${seg.above ? .85 : .3}" ${seg.above ? '' : 'stroke-dasharray="3 4"'}/>`;
    }).join('');
    const houseSvg = showHouses ? d.houses.filter(h => h.aboveHorizon).map(h => {
      const isLagna = h.house === 1;
      return `<g>
        <circle cx="${h.point.x.toFixed(2)}" cy="${h.point.y.toFixed(2)}" r="${isLagna ? 4.2 : 2.3}" fill="${isLagna ? '#83B9A4' : '#18212C'}" stroke="#83B9A4" stroke-width="1.2"/>
        ${isLagna ? `<text x="${(h.point.x + 7).toFixed(2)}" y="${(h.point.y - 6).toFixed(2)}" fill="#83B9A4" font-size="9" font-family="sans-serif">Asc</text>` : ''}
      </g>`;
    }).join('') : '';

    const bodySvg = d.bodies.map(b => {
      const x = b.point.x, y = b.point.y;
      if (b.aboveHorizon) {
        const label = b.name === 'Moon'
          ? moonGlyph(x, y, b.size + 1.5, d.phase.elongation)
          : `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${b.size}" fill="${b.color}" stroke="#0A1020" stroke-width="1.1"/>`;
        const lx = x > CX ? x + b.size + 5 : x - b.size - 5;
        const anchor = x > CX ? 'start' : 'end';
        return `<g class="dome-body" data-body="${b.name}">
          ${b.name === 'Sun' ? `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(b.size + 6).toFixed(1)}" fill="${b.color}" opacity=".16"/>` : ''}
          ${label}
          <text x="${lx.toFixed(2)}" y="${(y + 3).toFixed(2)}" text-anchor="${anchor}" fill="${b.color}" font-size="10" font-weight="600" font-family="sans-serif">${esc(b.name)}</text>
        </g>`;
      }
      // Below-horizon bodies sit on the outer ring at their azimuth, so the
      // viewer can see where they are without confusing them with what is up.
      const below = project(-2, b.azimuth);
      const offset = (d.bodies.filter(x => !x.aboveHorizon).indexOf(b) - (d.bodies.filter(x => !x.aboveHorizon).length - 1) / 2) * 7;
      const bx = below.x + Math.sin(b.azimuth * Math.PI / 180) * offset;
      const by = below.y - Math.cos(b.azimuth * Math.PI / 180) * offset;
      return `<g class="dome-body below" data-body="${b.name}" opacity=".5">
        <circle cx="${bx.toFixed(2)}" cy="${by.toFixed(2)}" r="3" fill="none" stroke="${b.color}" stroke-width="1"/>
      </g>`;
    }).join('');

    const cardinals = [
      ['N', CX, CY - R - 10], ['E', CX + R + 12, CY + 3.5],
      ['S', CX, CY + R + 17], ['W', CX - R - 12, CY + 3.5]
    ].map(([t, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle" fill="#D8B36A" font-size="11" font-weight="700" font-family="sans-serif">${t}</text>`).join('');

    const above = d.bodies.filter(b => b.aboveHorizon).map(b => b.name).join(', ') || 'none';
    const title = `Sky dome at ${d.local.date} ${d.local.time}, ${d.location.place} — ${d.light.label}`;
    const desc = `Azimuthal-equidistant horizon chart. Above the horizon: ${above}. Sun altitude ${d.sun.altitude.toFixed(1)} degrees, Moon ${d.moon.altitude.toFixed(1)} degrees.${showHouses ? ' Natal house cusps are marked along the ecliptic.' : ''}`;

    return `<svg class="sky-dome" viewBox="0 0 400 400" role="img" aria-label="${esc(title + '. ' + desc)}" xmlns="http://www.w3.org/2000/svg">
      <title>${esc(title)}</title><desc>${esc(desc)}</desc>
      <defs>
        <radialGradient id="${uid}-sky" cx="50%" cy="45%" r="62%">
          <stop offset="0%" stop-color="${d.light.top}"/><stop offset="100%" stop-color="${d.light.bottom}"/>
        </radialGradient>
        <clipPath id="${uid}-horizon"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath>
      </defs>
      <circle cx="${CX}" cy="${CY}" r="${R + 14}" fill="#0A0E15" stroke="rgba(216,179,106,.25)" stroke-width="1"/>
      <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#${uid}-sky)" stroke="#D8B36A" stroke-width="1.4" stroke-opacity=".7"/>
      <g clip-path="url(#${uid}-horizon)">
        ${starSvg}
        <circle cx="${CX}" cy="${CY}" r="${(R * 2 / 3).toFixed(1)}" fill="none" stroke="#D8B36A" stroke-opacity=".16" stroke-width=".8" stroke-dasharray="2 5"/>
        <circle cx="${CX}" cy="${CY}" r="${(R / 3).toFixed(1)}" fill="none" stroke="#D8B36A" stroke-opacity=".16" stroke-width=".8" stroke-dasharray="2 5"/>
        <line x1="${CX}" y1="${CY - R}" x2="${CX}" y2="${CY + R}" stroke="#D8B36A" stroke-opacity=".15" stroke-width=".8" stroke-dasharray="2 5"/>
        <line x1="${CX - R}" y1="${CY}" x2="${CX + R}" y2="${CY}" stroke="#D8B36A" stroke-opacity=".15" stroke-width=".8" stroke-dasharray="2 5"/>
        <circle cx="${CX}" cy="${CY}" r="2" fill="#D8B36A" opacity=".5"/>
        ${eclipticSvg}
        ${houseSvg}
        ${bodySvg}
      </g>
      ${cardinals}
      <text x="${CX}" y="386" text-anchor="middle" fill="#918D85" font-size="8.5" font-family="sans-serif">${esc(d.light.label)} · azimuthal equidistant · hash ${esc(d.determinismHash)}</text>
    </svg>`;
  }

  return { R, CX, CY, COLORS, hash, project, lightFor, dome, stars, svg };
});
