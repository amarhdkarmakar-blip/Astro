/* Satya · जीवन रेखा · the Vimshottari life timeline as a drawn chart (UMD, pure)
 *
 * Every incumbent prints dasha as a table of dates (or sells the table).
 * A timeline says the same arithmetic the way a life is actually lived:
 * where you are in the 120-year cycle, how long the present period runs,
 * and what subdivides it. The geometry is the dasha table itself — segment
 * widths are the periods' real lengths from the chart's own Vimshottari
 * sequence, the second row is the current mahadasha's antardashas on the
 * same time axis, and the now-marker sits at (now − birth) / (end − birth).
 * No smoothing, no invented milestones: a 20-year Venus block really is
 * five times a 4-year one's width on screen, which is exactly the point.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaDashaTimeline = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };
  const ABBR = { Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke' };
  const COLOR = {
    Sun: '#E4B04A', Moon: '#CBB8E8', Mars: '#E2705E', Mercury: '#8FCB9B',
    Jupiter: '#F2C572', Venus: '#EFA8C8', Saturn: '#8E9AAF', Rahu: '#B08968', Ketu: '#708090'
  };
  const iso = ms => (isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '—');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));

  /**
   * Segments for the whole table the chart carries (its full 120-year
   * Vimshottari), each stamped past / now / ahead. x and w are fractions of
   * the axis birth → last period end, so the SVG and the tests share one
   * geometry and a segment really is as wide as its years.
   */
  function timeline(chart, nowMs) {
    if (!chart || !chart.dasha || !chart.dasha.major || !chart.dasha.major.length) {
      throw new Error('Timeline needs a chart with a Vimshottari table');
    }
    const now = isFinite(nowMs) ? nowMs : Date.now();
    const majors = chart.dasha.major;
    const birth = majors[0].start;
    const end = majors[majors.length - 1].end;
    const span = Math.max(1, end - birth);
    let currentIndex = -1;
    const segments = majors.map((m, i) => {
      const state = now >= m.end ? 'past' : (now >= m.start ? 'now' : 'ahead');
      if (state === 'now') currentIndex = i;
      return {
        lord: m.lord, deva: DEVA[m.lord] || '', abbr: ABBR[m.lord] || m.lord,
        start: m.start, end: m.end, startISO: iso(m.start), endISO: iso(m.end),
        years: Math.round(((m.end - m.start) / (365.25 * 86400000)) * 10) / 10,
        state, x: (m.start - birth) / span, w: (m.end - m.start) / span,
        color: COLOR[m.lord] || '#C9A98F'
      };
    });
    if (currentIndex < 0) currentIndex = now < birth ? 0 : segments.length - 1;
    const cur = majors[currentIndex];
    const antars = (cur.antardashas || []).map(a => ({
      lord: a.lord, deva: DEVA[a.lord] || '', abbr: ABBR[a.lord] || a.lord,
      start: a.start, end: a.end, startISO: iso(a.start), endISO: iso(a.end),
      state: now >= a.end ? 'past' : (now >= a.start ? 'now' : 'ahead'),
      x: (a.start - birth) / span, w: (a.end - a.start) / span,
      color: COLOR[a.lord] || '#C9A98F'
    }));
    const currentAntar = antars.find(a => a.state === 'now') || null;
    return {
      birth, end, now, span,
      segments, currentIndex, antars,
      current: segments[currentIndex],
      currentAntar,
      path: currentAntar ? `${segments[currentIndex].lord} / ${currentAntar.lord}` : segments[currentIndex].lord,
      nowX: (now - birth) / span,
      note: 'Widths are the periods’ real lengths; the pale row is the current mahadasha divided into its antardashas on the same scale.'
    };
  }

  /** The drawn timeline. viewBox-fixed so phones scale it, print keeps it. */
  function svg(chart, nowMs, opts) {
    const o = opts || {};
    const W = isFinite(o.width) ? o.width : 720;
    const padL = 6, padR = 6;
    const plotW = W - padL - padR;
    const t = timeline(chart, nowMs);
    const X = frac => padL + frac * plotW;
    const y1 = 26, h1 = 46;          // mahadasha row
    const y2 = 92, h2 = 24;          // antardasha row (current maha only)
    const yAxis = 138;
    const parts = [];
    parts.push(`<text x="${padL}" y="14" fill="#C9A98F" font-size="10" letter-spacing="1.5">MAHADASHA · 120-YEAR VIMSHOTTARI</text>`);
    for (const s of t.segments) {
      const x = X(s.x), w = Math.max(1.5, s.w * plotW);
      const op = s.state === 'past' ? 0.34 : (s.state === 'now' ? 1 : 0.62);
      const stroke = s.state === 'now' ? '#F6CE78' : 'rgba(36,10,16,.85)';
      const sw = s.state === 'now' ? 2.4 : 1;
      parts.push(`<g opacity="${op}"><rect x="${x.toFixed(1)}" y="${y1}" width="${w.toFixed(1)}" height="${h1}" rx="4" fill="${s.color}" stroke="${stroke}" stroke-width="${sw}"/>`);
      if (w >= 30) {
        parts.push(`<text x="${(x + w / 2).toFixed(1)}" y="${y1 + 20}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#2A0B12">${esc(s.abbr)}</text>`);
        parts.push(`<text x="${(x + w / 2).toFixed(1)}" y="${y1 + 36}" text-anchor="middle" font-size="9" fill="#2A0B12" opacity=".75">${esc(s.years)}y</text>`);
      } else if (w >= 15) {
        parts.push(`<text x="${(x + w / 2).toFixed(1)}" y="${y1 + 28}" text-anchor="middle" font-size="10" font-weight="700" fill="#2A0B12">${esc(s.abbr)}</text>`);
      }
      parts.push(`</g>`);
    }
    parts.push(`<text x="${padL}" y="${y2 - 6}" fill="#C9A98F" font-size="10" letter-spacing="1.5">ANTARDASHAS INSIDE THE CURRENT MAHADASHA</text>`);
    for (const a of t.antars) {
      const x = X(a.x), w = Math.max(1.5, a.w * plotW);
      const op = a.state === 'past' ? 0.3 : (a.state === 'now' ? 1 : 0.55);
      parts.push(`<rect x="${x.toFixed(1)}" y="${y2}" width="${w.toFixed(1)}" height="${h2}" rx="3" fill="${a.color}" opacity="${op}" stroke="${a.state === 'now' ? '#F6CE78' : 'rgba(36,10,16,.8)'}" stroke-width="${a.state === 'now' ? 2 : 0.8}"/>`);
      if (w >= 24) parts.push(`<text x="${(x + w / 2).toFixed(1)}" y="${y2 + 16}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#2A0B12">${esc(a.abbr)}</text>`);
    }
    const nx = X(t.nowX);
    parts.push(`<line x1="${nx.toFixed(1)}" y1="18" x2="${nx.toFixed(1)}" y2="${yAxis - 2}" stroke="#F6CE78" stroke-width="2" stroke-dasharray="3 3"/>`);
    parts.push(`<polygon points="${(nx - 5).toFixed(1)},8 ${(nx + 5).toFixed(1)},8 ${nx.toFixed(1)},17" fill="#F6CE78"/>`);
    // decade ticks by age
    const MS_YEAR = 365.25 * 86400000;
    for (let age = 0; age * MS_YEAR <= t.span; age += 10) {
      const x = X((age * MS_YEAR) / t.span);
      parts.push(`<line x1="${x.toFixed(1)}" y1="${yAxis}" x2="${x.toFixed(1)}" y2="${yAxis + 4}" stroke="rgba(228,176,74,.5)"/>`);
      parts.push(`<text x="${x.toFixed(1)}" y="${yAxis + 16}" text-anchor="middle" font-size="9" fill="#C9A98F">${age === 0 ? 'birth' : age + 'y'}</text>`);
    }
    const label = t.path;
    const anchoredEnd = nx > W - 180;
    parts.push(`<text x="${(anchoredEnd ? nx - 8 : nx + 8).toFixed(1)}" y="20" text-anchor="${anchoredEnd ? 'end' : 'start'}" font-size="11" font-weight="700" fill="#F6CE78">NOW · ${esc(label)}</text>`);
    return `<svg viewBox="0 0 ${W} ${yAxis + 22}" role="img" aria-label="Vimshottari dasha timeline: now is in ${esc(label)}" class="dasha-timeline-svg" font-family="inherit">${parts.join('')}</svg>`;
  }

  return { timeline, svg, DEVA, COLOR };
});
