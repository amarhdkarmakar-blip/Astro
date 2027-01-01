/* Satya · आकृति मिलान · chart overlay (synastry), computed not scored
 *
 * Ashtakoota answers one question — do the Moon-signs match by the classical
 * eight kootas. It does not look at the rest of the two charts at all. This
 * module adds the part that Ashtakoota leaves out, and it is deliberately
 * unromantic about what it can and cannot say:
 *
 *   • **cross aspects** — every graha of one chart against every graha of the
 *     other, using the same settled orbs the wheel uses;
 *   • **house overlay** — where each person's grahas land in the *other*
 *     person's houses (whole sign, counted from that person's ascendant);
 *   • **dasha overlap** — the years in which both charts run a mahadasha of the
 *     same lord, which is the one genuinely shared clock in Vimshottari.
 *
 * There is no total, no percentage and no verdict. Classical synastry has no
 * agreed scoring rule, so inventing one would be the exact dishonesty this app
 * exists to avoid: the counts and the orbs are printed, and the reading is left
 * where it belongs.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const C = isNode ? require('./charts.js') : root.SatyaCharts;
  const D = isNode ? require('./dasha.js') : root.SatyaDasha;
  const T = isNode ? require('./charttypes.js') : root.SatyaChartTypes;
  const api = factory(E, C, D, T);
  if (isNode) module.exports = api;
  else root.SatyaSynastry = api;
})(typeof self !== 'undefined' ? self : this, function (E, C, D, T) {
  'use strict';

  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const DAY = 86400000;
  const YEAR = 365.25 * DAY;
  const mod = (x, m) => ((x % m) + m) % m;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  const planetsOf = chart => GRAHAS
    .filter(name => chart.byName[name])
    .map(name => ({
      name,
      longitude: chart.byName[name].longitude,
      sign: chart.byName[name].sign,
      house: chart.byName[name].house
    }));

  /**
   * Every aspect between one chart's grahas and the other's.
   * A graha is never aspected to itself: the two charts are different skies.
   */
  function crossAspects(chartA, chartB, opts) {
    const set = (opts && opts.set) || C.ASPECT_SET;
    const pa = planetsOf(chartA), pb = planetsOf(chartB);
    const pairs = [];
    for (const x of pa) {
      for (const y of pb) {
        const sep = C.separation(x.longitude, y.longitude);
        let best = null;
        for (const asp of set) {
          const d = Math.abs(sep - asp.angle);
          if (d <= asp.orb && (!best || d < best.orb)) best = { asp, orb: d };
        }
        if (!best) continue;
        pairs.push({
          from: 'A', aGraha: x.name, aSign: x.sign,
          bGraha: y.name, bSign: y.sign,
          key: best.asp.key, label: best.asp.label,
          angle: best.asp.angle,
          separation: Math.round(sep * 100) / 100,
          orb: Math.round(best.orb * 100) / 100
        });
      }
    }
    pairs.sort((p, q) => p.orb - q.orb);
    const counts = {};
    for (const asp of set) counts[asp.key] = pairs.filter(p => p.key === asp.key).length;
    return {
      pairs,
      counts,
      total: pairs.length,
      tightest: pairs.length ? pairs[0] : null,
      sameSign: pairs.filter(p => p.key === 'conjunction' && p.aSign === p.bSign).length
    };
  }

  /** Where each person's grahas fall in the other person's houses. */
  function overlay(chartA, chartB) {
    const houseIn = (chart, longitude) => C.houseOf(longitude, chart.ascendant);
    const rows = (from, into, otherSign) => planetsOf(from).map(p => {
      const house = houseIn(into, p.longitude);
      return {
        graha: p.name,
        sign: p.sign,
        signName: E.SIGNS[p.sign].name,
        house,
        inSameSign: otherSign ? planetsOf(into).filter(q => q.sign === p.sign).map(q => q.name) : []
      };
    });
    const aInB = rows(chartA, chartB, true);
    const bInA = rows(chartB, chartA, true);
    return {
      aInB, bInA,
      // two people sharing a rising sign is the clearest chart-level fact here
      sameAscendantSign: chartA.ascendantSign === chartB.ascendantSign,
      aAscendantSign: chartA.ascendantSign,
      bAscendantSign: chartB.ascendantSign
    };
  }

  /** Mahadasha spans of one chart, clipped to the window. */
  function mahaSpans(chart, from, years) {
    const timeline = D.birthTimeline(chart.byName.Moon.longitude, chart.utcMs);
    const to = from + Math.round((years || 10) * YEAR);
    const spans = [];
    let t = from;
    for (let guard = 0; guard < 60 && t < to; guard++) {
      const m = D.mahadashaAt(timeline, t);
      const start = Math.max(m.start, from);
      const end = Math.min(m.end, to);
      spans.push({ lord: m.lord, start, end, days: Math.round((end - start) / DAY) });
      if (m.end <= t) break;                 // never loop on a degenerate period
      t = m.end;
    }
    return spans;
  }

  /**
   * The shared clock: every mahadasha change in either chart over the window,
   * in order, with the other chart's lord at the same instant.
   */
  function dashaOverlap(chartA, chartB, opts) {
    const o = opts || {};
    const from = isFinite(o.from) ? o.from : Date.now();
    const years = o.years || 12;
    const a = mahaSpans(chartA, from, years);
    const b = mahaSpans(chartB, from, years);
    const to = from + Math.round(years * YEAR);
    const lordAt = (spans, t) => {
      const s = spans.find(x => t >= x.start && t < x.end);
      return s ? s.lord : (spans.length ? spans[spans.length - 1].lord : null);
    };
    // every boundary in either chart is a row; the rows therefore tile the
    // window with no gaps and no overlaps
    const cuts = Array.from(new Set(
      [from, to].concat(a.map(s => s.start), a.map(s => s.end), b.map(s => s.start), b.map(s => s.end))
    )).filter(t => t >= from && t <= to).sort((x, y) => x - y);
    const rows = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const start = cuts[i], end = cuts[i + 1];
      if (end <= start) continue;
      const aLord = lordAt(a, start), bLord = lordAt(b, start);
      rows.push({
        start, end,
        a: aLord, b: bLord,
        shared: !!aLord && aLord === bLord,
        days: Math.round((end - start) / DAY)
      });
    }
    const sharedDays = rows.filter(r => r.shared).reduce((t, r) => t + r.days, 0);
    const totalDays = Math.max(1, Math.round((to - from) / DAY));
    return {
      from, to, years, rows, a, b,
      sharedDays,
      sharedShare: Math.round((sharedDays / totalDays) * 1000) / 1000
    };
  }

  /**
   * Composite: the midpoint of each pair of longitudes, taken the short way
   * round. This is arithmetic on the two charts, not a chart cast for any
   * moment — which is why it has no ascendant degree of its own beyond the
   * midpoint of the two, and why the card says so.
   */
  function composite(chartA, chartB) {
    const mid = (x, y) => mod(x + wrapDelta(x, y) / 2, 360);
    const longs = {};
    for (const g of GRAHAS) {
      if (!chartA.byName[g] || !chartB.byName[g]) continue;
      longs[g] = mid(chartA.byName[g].longitude, chartB.byName[g].longitude);
    }
    // Rahu and Ketu are one axis: take the midpoint of Rahu and put Ketu
    // exactly opposite it, rather than averaging two independent nodes
    if (isFinite(longs.Rahu)) longs.Ketu = mod(longs.Rahu + 180, 360);
    const asc = mid(chartA.ascendant, chartB.ascendant);
    const chart = T.assemble(chartA, longs, asc, { kind: 'composite', jd: (chartA.jd + chartB.jd) / 2 });
    return {
      kind: 'composite', chart,
      note: 'The midpoint of every pair of grahas, taken the short way round — a picture of the relationship rather than of either person. The ascendant is the midpoint of the two ascendants; the nodes are averaged once, because Rahu and Ketu are a single axis.',
      determinismHash: hash(JSON.stringify({
        kind: 'composite',
        a: Math.round(chartA.ascendant * 1e6),
        b: Math.round(chartB.ascendant * 1e6),
        rows: Object.keys(longs).map(g => [g, Math.round(longs[g] * 1e6)])
      }))
    };
  }

  /** Signed shortest difference from x to y, in (-180, 180]. */
  function wrapDelta(x, y) {
    const d = mod(y - x, 360);
    return d > 180 ? d - 360 : d;
  }

  /**
   * Davison: a real chart, cast for the time–space midpoint of the two births.
   * It is the only relationship chart that is an actual sky rather than an
   * average of two, so it is computed with the same ephemeris as everything
   * else — in UT, at the midpoint of the two places.
   */
  function davison(chartA, chartB) {
    const midMs = Math.round((chartA.utcMs + chartB.utcMs) / 2);
    const lat = (Number(chartA.profile.latitude) + Number(chartB.profile.latitude)) / 2;
    const lng = midLongitude(Number(chartA.profile.longitude), Number(chartB.profile.longitude));
    const d = new Date(midMs);
    const pad = n => (n < 10 ? '0' : '') + n;
    const birthDateTime = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T`
      + `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
    const profile = {
      name: 'Davison', birthDateTime, place: 'Time–space midpoint',
      latitude: Math.round(lat * 1e4) / 1e4,
      longitude: Math.round(lng * 1e4) / 1e4,
      utcOffsetMinutes: 0,
      ayanamsa: chartA.ayanamsaSystem || 'Lahiri',
      birthTimeCertainty: 'Exact'
    };
    const chart = E.buildChart(profile);
    return {
      kind: 'davison', chart, profile, midMs,
      note: 'A real chart cast for the midpoint in time and place between the two births, computed in UT so no local-time convention is invented. Unlike the composite this is an actual sky; unlike either natal chart it belongs to neither person.',
      determinismHash: hash(JSON.stringify({
        kind: 'davison', ms: Math.floor(midMs / 1000),
        lat: Math.round(lat * 1e4), lon: Math.round(lng * 1e4)
      }))
    };
  }

  /** Midpoint of two *terrestrial* longitudes, folded into (\u2212180, 180]. */
  function midLongitude(x, y) {
    const m = mod(x + wrapDelta(x, y) / 2, 360);
    return m > 180 ? m - 360 : m;
  }

  /**
   * Everything the Matching tab shows after Ashtakoota, plus a hash so the same
   * two births always print the same page.
   */
  function compute(chartA, chartB, opts) {
    const cross = crossAspects(chartA, chartB);
    const over = overlay(chartA, chartB);
    const dasha = dashaOverlap(chartA, chartB, opts);
    return {
      cross, overlay: over, dasha,
      notes: [
        'Ashtakoota reads the two Moons. This reads the two charts: every graha of one against every graha of the other, using the same orbs the wheel uses.',
        'No total is printed on purpose. Classical synastry has no agreed scoring rule, so a percentage here would be invention, not calculation.',
        'The shared clock is the mahadasha: the only Vimshottari level that both charts can be said to run at once. Antardasha overlaps are far more frequent and are not claimed.',
        'House overlays use whole-sign houses counted from each person\u2019s own ascendant \u2014 the same convention as every other chart in the app.'
      ],
      disclaimer: 'Two charts with many close contacts are not thereby a good match, and two charts with few are not thereby a bad one. This page shows what is there, with the orbs, so a person can argue with it.',
      determinismHash: hash(JSON.stringify({
        a: Math.round(chartA.ascendant * 1e6),
        b: Math.round(chartB.ascendant * 1e6),
        pairs: cross.pairs.map(p => [p.aGraha, p.bGraha, p.key, p.separation]),
        shared: dasha.sharedDays
      }))
    };
  }

  return {
    GRAHAS, crossAspects, overlay, mahaSpans, dashaOverlap, compute,
    composite, davison, midLongitude, wrapDelta, planetsOf, hash
  };
});
