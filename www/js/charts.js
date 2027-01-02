/* Satya · कुंडली शैलियाँ · the four regional chart styles (UMD, pure geometry)
 *
 * Every regional kundli contains the same facts. The only real difference is
 * **what is held fixed on the page**, and getting that wrong is the most common
 * way a chart is drawn incorrectly:
 *
 *   North Indian  — the twelve *houses* are fixed, house 1 at the top centre;
 *                   the sign numbers rotate as the ascendant moves.
 *   South Indian  — the twelve *signs* are fixed, Pisces in the top-left cell,
 *                   Aries in the second cell of the top row, running clockwise;
 *                   the ascendant is marked in whichever cell is rising.
 *   East Indian   — signs fixed as in the south, but in a 3x3 frame whose four
 *                   corner cells are each split diagonally in two, Aries in the
 *                   top centre, running anticlockwise (Bengal, Odisha, Assam).
 *   Wheel         — a sidereal circle with the ascendant on the left and the
 *                   major aspects drawn as chords.
 *
 * Nothing here computes astronomy: it takes longitudes that the engine already
 * produced and says where on the page they belong. That is why it can be tested
 * by adding up polygon areas — if two cells overlap, the areas do not sum.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaCharts = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const mod = (x, m) => ((x % m) + m) % m;

  const STYLES = [
    {
      key: 'north', label: 'North Indian', deva: 'उत्तर भारतीय', fixed: 'houses',
      note: 'Houses are fixed: house 1 is the top-centre diamond and the sign numbers rotate around it. Read the house first.'
    },
    {
      key: 'south', label: 'South Indian', deva: 'दक्षिण भारतीय', fixed: 'signs',
      note: 'Signs are fixed: Pisces sits top-left, Aries is the second cell of the top row, and the order runs clockwise. The rising sign is marked.'
    },
    {
      key: 'east', label: 'East Indian', deva: 'पूर्व भारतीय', fixed: 'signs',
      note: 'The Bengali and Odia layout: signs are fixed in a 3x3 frame whose corner cells split diagonally, Aries at the top centre and the order running anticlockwise.'
    },
    {
      key: 'wheel', label: 'Wheel', deva: 'चक्र', fixed: 'signs',
      note: 'A sidereal wheel with the ascendant on the left and the major aspects drawn as chords inside it. Houses are whole-sign here, so the house ring and the sign ring are the same twelve divisions.'
    }
  ];

  /* ---------------- South Indian: 4x4 perimeter, signs fixed ---------------- */
  // [col, row] in a 4x4 grid, sign 0 = Aries. Pisces (11) top-left, then
  // Aries (0), Taurus (1), Gemini (2) along the top row, and clockwise after.
  const SOUTH_CELL = {
    11: [0, 0], 0: [1, 0], 1: [2, 0], 2: [3, 0],
    3: [3, 1], 4: [3, 2],
    5: [3, 3], 6: [2, 3], 7: [1, 3], 8: [0, 3],
    9: [0, 2], 10: [0, 1]
  };

  /**
   * The twelve South Indian cells, keyed by sign.
   * @param {number} size  side of the square in user units
   */
  function southCells(size) {
    const S = size || 300;
    const cell = S / 4;
    const out = [];
    for (let sign = 0; sign < 12; sign++) {
      const [col, row] = SOUTH_CELL[sign];
      out.push({
        sign, col, row,
        x: col * cell, y: row * cell, w: cell, h: cell,
        cx: col * cell + cell / 2, cy: row * cell + cell / 2,
        path: `M${col * cell} ${row * cell} h${cell} v${cell} h${-cell} Z`
      });
    }
    return out;
  }

  /* ---------------- East Indian: 3x3 frame, split corners ------------------ */
  /**
   * The twelve East Indian regions, keyed by sign, in anticlockwise order from
   * Aries at the top centre. The centre cell is not a house: it holds the
   * ascendant label, which is why the twelve regions sum to eight ninths of
   * the square.
   */
  function eastCells(size) {
    const S = size || 300;
    const u = S / 3;
    const tri = pts => ({ path: 'M' + pts.map(p => p.join(' ')).join(' L') + ' Z', pts });
    const box = (col, row) => {
      const x = col * u, y = row * u;
      return { path: `M${x} ${y} h${u} v${u} h${-u} Z`, pts: [[x, y], [x + u, y], [x + u, y + u], [x, y + u]] };
    };
    const corner = (col, row, first) => {
      // split the corner cell along the diagonal that runs from the outer
      // corner to the inner corner; `first` picks the triangle you meet first
      // when walking the perimeter anticlockwise
      const x = col * u, y = row * u, x2 = x + u, y2 = y + u;
      const a = [[x, y], [x2, y], [x2, y2]];        // touches the top edge
      const b = [[x, y], [x, y2], [x2, y2]];        // touches the left edge
      if (col === 0 && row === 0) return first ? tri(a) : tri(b);
      if (col === 0) return first ? tri(b) : tri(a);   // bottom-left corner: left edge first
      if (row === 2) return first ? tri(a) : tri(b);   // bottom-right: bottom edge first
      return first ? tri(b) : tri(a);                  // top-right: right edge first
    };
    const regions = [
      box(1, 0),               // 0 Aries      top centre
      corner(0, 0, true),      // 1 Taurus     top-left, upper triangle
      corner(0, 0, false),     // 2 Gemini     top-left, left triangle
      box(0, 1),               // 3 Cancer     left middle
      corner(0, 2, true),      // 4 Leo        bottom-left, left triangle
      corner(0, 2, false),     // 5 Virgo      bottom-left, bottom triangle
      box(1, 2),               // 6 Libra      bottom centre
      corner(2, 2, true),      // 7 Scorpio    bottom-right, bottom triangle
      corner(2, 2, false),     // 8 Sagittarius bottom-right, right triangle
      box(2, 1),               // 9 Capricorn  right middle
      corner(2, 0, true),      // 10 Aquarius  top-right, right triangle
      corner(2, 0, false)      // 11 Pisces    top-right, top triangle
    ];
    return regions.map((r, sign) => {
      const xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]);
      return {
        sign, path: r.path, pts: r.pts,
        cx: xs.reduce((a, b) => a + b, 0) / xs.length,
        cy: ys.reduce((a, b) => a + b, 0) / ys.length,
        box: sign === 0 || sign === 3 || sign === 6 || sign === 9
      };
    });
  }

  /* ---------------- Sidereal wheel ---------------------------------------- */
  /**
   * A wheel with the ascendant on the left. Longitude increases anticlockwise
   * from the ascendant: a graha conjunct the ascendant sits at nine o'clock,
   * one at the tenth house cusp sits at six o'clock.
   */
  function wheelGeometry(size) {
    const S = size || 340;
    return { size: S, cx: S / 2, cy: S / 2, rOuter: S / 2 - 6, rRing: S / 2 - 34, rGlyph: S / 2 - 56, rAspect: S / 2 - 86 };
  }

  function wheelPoint(lon, ascLon, radius, geo) {
    const theta = mod(lon - ascLon, 360) * Math.PI / 180;   // 0 = left, 90 = bottom
    return {
      x: geo.cx - radius * Math.cos(theta),
      y: geo.cy + radius * Math.sin(theta)
    };
  }

  /** Annular sector between two longitudes, for the sign ring. */
  function wheelSector(lon0, lon1, r0, r1, ascLon, geo) {
    const a = wheelPoint(lon0, ascLon, r0, geo), b = wheelPoint(lon0, ascLon, r1, geo);
    const c = wheelPoint(lon1, ascLon, r1, geo), d = wheelPoint(lon1, ascLon, r0, geo);
    const large = mod(lon1 - lon0, 360) > 180 ? 1 : 0;
    return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} L${b.x.toFixed(2)} ${b.y.toFixed(2)} `
      + `A${r1} ${r1} 0 ${large} 1 ${c.x.toFixed(2)} ${c.y.toFixed(2)} `
      + `L${d.x.toFixed(2)} ${d.y.toFixed(2)} A${r0} ${r0} 0 ${large} 0 ${a.x.toFixed(2)} ${a.y.toFixed(2)} Z`;
  }

  /* ---------------- Aspects ------------------------------------------------ */
  const ASPECT_SET = [
    { angle: 0, key: 'conjunction', label: 'conjunct', orb: 8 },
    { angle: 60, key: 'sextile', label: 'sextile', orb: 5 },
    { angle: 90, key: 'square', label: 'square', orb: 8 },
    { angle: 120, key: 'trine', label: 'trine', orb: 7 },
    { angle: 180, key: 'opposition', label: 'opposite', orb: 8 }
  ];

  /**
   * Major aspects between grahas, by longitude.
   * @param {Array} planets  [{name, longitude}]
   * @returns {Array}        [{a, b, key, label, exact, orb, angle}]
   */
  function aspects(planets, opts) {
    const o = opts || {};
    const set = o.set || ASPECT_SET;
    const out = [];
    for (let i = 0; i < planets.length; i++) {
      for (let j = i + 1; j < planets.length; j++) {
        const raw = mod(planets[j].longitude - planets[i].longitude, 360);
        const sep = raw > 180 ? 360 - raw : raw;
        let best = null;
        for (const asp of set) {
          const d = Math.abs(sep - asp.angle);
          if (d <= asp.orb && (!best || d < best.orb)) best = { asp, orb: d };
        }
        if (best) {
          out.push({
            a: planets[i].name, b: planets[j].name,
            key: best.asp.key, label: best.asp.label,
            angle: best.asp.angle,
            separation: Math.round(sep * 100) / 100,
            orb: Math.round(best.orb * 100) / 100
          });
        }
      }
    }
    out.sort((x, y) => x.orb - y.orb);
    return out;
  }
  function separation(a, b) {
    const raw = mod(b - a, 360);
    return raw > 180 ? 360 - raw : raw;
  }

  /** Whole-sign house of a longitude counted from the ascendant. */
  function houseOf(lon, ascLon) {
    return mod(Math.floor(mod(lon, 360) / 30) - Math.floor(mod(ascLon, 360) / 30), 12) + 1;
  }

  /** Signed area of a polygon (positive = clockwise in SVG's y-down coordinates). */
  function polygonArea(points) {
    let s = 0;
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i], [x2, y2] = points[(i + 1) % points.length];
      s += x1 * y2 - x2 * y1;
    }
    return s / 2;
  }

  /* ---------------- Synastry wheel: two skies, one circle ---------------- */
  const escXml = s => String(s == null ? '' : s)
    .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));

  /**
   * A sidereal wheel carrying two charts at once: the chart whose ascendant
   * orients the wheel innermost, the other chart on the ring outside it, and
   * caller-supplied cross-aspect chords inside. Pure geometry — longitudes
   * in, SVG out; nothing here decides which aspects exist (synastry.js does).
   *
   * Glyphs that would collide (< 6° apart within one ring) are nudged
   * clockwise along their own ring so every graha stays readable; chords
   * always join the true longitudes. Chord opacity encodes the orb: the
   * tighter the contact, the stronger the line.
   *
   * @param {object} o {ascendant, size, title, ascLabel, signShorts[12],
   *   houseLabels[12], rings:[{color, planets:[{abbr, longitude, retrograde}]}],
   *   chords:[{aLon, bLon, key, orb}]}
   */
  function synastryWheel(o) {
    const opts = o || {};
    const asc = Number(opts.ascendant);
    if (!isFinite(asc)) throw new Error('synastryWheel needs an ascendant longitude');
    const rings = opts.rings || [];
    if (!rings.length) throw new Error('synastryWheel needs at least one ring of grahas');
    const geo = wheelGeometry(opts.size || 340);
    const { cx, cy, rOuter, rRing, rGlyph, rAspect } = geo;
    const ringRadii = [rGlyph - 14, rRing - 12, rGlyph - 38];
    const radiusOf = i => ringRadii[Math.min(i, ringRadii.length - 1)];
    const f1 = n => n.toFixed(1);
    let body = '';
    // sign ring + house numbers, oriented by the inner chart's ascendant
    for (let sign = 0; sign < 12; sign++) {
      body += `<path d="${wheelSector(sign * 30, sign * 30 + 30, rRing, rOuter, asc, geo)}" fill="${sign % 2 ? 'rgba(255,252,244,.42)' : 'rgba(255,244,224,.62)'}" stroke="rgba(140,45,34,.45)"/>`;
      const lab = wheelPoint(sign * 30 + 15, asc, (rRing + rOuter) / 2 - 1, geo);
      const h = houseOf(sign * 30 + 15, asc);
      const num = wheelPoint(sign * 30 + 4, asc, rRing - 9, geo);
      const hLab = opts.houseLabels && opts.houseLabels[h - 1] != null ? opts.houseLabels[h - 1] : h;
      body += `<text class="house-num" x="${f1(lab.x)}" y="${f1(lab.y + 3)}" text-anchor="middle" font-size="8">${escXml(opts.signShorts && opts.signShorts[sign] != null ? opts.signShorts[sign] : sgGlyph(sign))}</text>`
        + `<text class="house-sign" x="${f1(num.x)}" y="${f1(num.y + 3)}" text-anchor="middle" font-size="8.5">${escXml(hLab)}</text>`;
    }
    body += `<circle cx="${cx}" cy="${cy}" r="${rRing}" fill="none" stroke="rgba(140,45,34,.4)"/>`
      + `<circle cx="${cx}" cy="${cy}" r="${rAspect - 10}" fill="none" stroke="rgba(140,45,34,.16)" stroke-dasharray="2 4"/>`;
    // chords first, glyphs on top; tighter orb → stronger line
    for (const ch of (opts.chords || [])) {
      if (!isFinite(ch.aLon) || !isFinite(ch.bLon)) continue;
      const a = wheelPoint(ch.aLon, asc, rAspect, geo);
      const b = wheelPoint(ch.bLon, asc, rAspect, geo);
      const orb = isFinite(ch.orb) ? Math.max(0, Math.min(10, ch.orb)) : 5;
      const op = (1 - (orb / 10) * 0.55).toFixed(2);
      const key = String(ch.key || 'conjunction').replace(/[^a-z-]/g, '') || 'conjunction';
      body += `<line class="aspect aspect-${key}" stroke-opacity="${op}" x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"/>`;
    }
    // glyphs per ring, nudged clockwise along the ring when they would collide
    rings.forEach((ring, ri) => {
      const baseR = radiusOf(ri);
      const placed = (ring.planets || []).slice().sort((x, y) => x.longitude - y.longitude);
      let prevShown = null;
      for (const p of placed) {
        if (!isFinite(p.longitude)) continue;
        let shown = mod(p.longitude, 360);
        if (prevShown !== null && mod(shown - prevShown, 360) < 6) shown = mod(prevShown + 6, 360);
        prevShown = shown;
        const pt = wheelPoint(shown, asc, baseR, geo);
        const label = `${p.abbr || p.name || '?'}${p.retrograde ? '℞' : ''}`;
        body += `<g><circle cx="${f1(pt.x)}" cy="${f1(pt.y)}" r="11" fill="rgba(255,252,244,.88)" stroke="${escXml(ring.color || '#8C2D22')}" stroke-width="1.2"/>`
          + `<text x="${f1(pt.x)}" y="${f1(pt.y + 2.6)}" text-anchor="middle" font-size="7.6" font-weight="700" fill="${escXml(ring.color || '#8C2D22')}">${escXml(label)}</text></g>`;
      }
    });
    // ascendant marker, nine o'clock
    const ascOut = wheelPoint(asc, asc, rOuter, geo);
    const ascIn = wheelPoint(asc, asc, rRing, geo);
    body += `<line x1="${f1(ascOut.x)}" y1="${f1(ascOut.y)}" x2="${f1(ascIn.x)}" y2="${f1(ascIn.y)}" stroke="rgba(214,164,74,.95)" stroke-width="2.2"/>`
      + `<text class="house-sign" x="${f1(ascOut.x - 6)}" y="${f1(ascOut.y - 6)}" text-anchor="start" font-size="8">${escXml(opts.ascLabel || 'Asc')}</text>`;
    const title = opts.title || 'Synastry wheel';
    return `<svg viewBox="0 0 ${geo.size} ${geo.size}" role="img" aria-label="${escXml(title)}"><title>${escXml(title)}</title>${body}</svg>`;
  }

  const sgGlyph = sign => ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'][mod(sign, 12)];

  return {
    STYLES, SOUTH_CELL, ASPECT_SET,
    southCells, eastCells, wheelGeometry, wheelPoint, wheelSector,
    aspects, separation, houseOf, polygonArea, synastryWheel
  };
});
