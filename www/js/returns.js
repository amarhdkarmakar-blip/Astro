/* Satya · वापसी · life returns — exact Saturn / Jupiter / Rahu returns (UMD, pure)
 *
 * Every astrology app has a page for the Saturn return. Most of them give one
 * date range, written for everyone born in a two-and-a-half-year window, and
 * then explain what it means for your character. This module answers the
 * narrower question the tradition actually defines: *when does a slow graha
 * return to the exact sidereal degree it occupied at your birth?*
 *
 * That moment is computable, and it does not always happen once. A graha that
 * stations retrograde over your natal degree crosses it, backs over it, and
 * crosses it a third time when it turns direct — three dated passes, which a
 * printed almanac's single range quietly hides. So this module lists passes,
 * grouped into returns, every one bisected to the second from the same
 * VSOP87/ELP ephemeris the kundli uses, with your age at each pass printed
 * beside it.
 *
 * Method, in the open: a coarse scan (60 days for Saturn and Rahu, 30 for
 * Jupiter — a slow graha moves at most a few degrees in that time) flags any
 * interval that straddles the target degree or comes within 12° of it; those
 * intervals are re-scanned every five days and each sign change is bisected.
 * The |f| guards reject the ±180° wrap jump at the opposition point, which is
 * not a crossing. This coarse-then-refine scan was checked against a plain
 * one-day-step scan over a full century: identical pass lists, at about a
 * twenty-fifth of the cost (tests/returns.test.js re-runs that check).
 *
 * What this is not: a prediction. A return date says a graha was at a degree.
 * The ages people attach to it ("the Saturn return at twenty-nine") are the
 * arithmetic consequence of an orbital period, and any meaning hung on the
 * date is interpretation the app does not sell. Two honest edges are printed
 * rather than smoothed over: the crossing at the birth instant itself is age
 * zero and never listed, and a graha still stationed near your natal degree
 * in your first year can produce an infancy group of passes — real crossings,
 * not milestones, labelled as such below.
 *
 * A return needs only the graha's natal degree, so — unlike Lagna-based
 * techniques — it is unaffected by birth-time uncertainty: an hour of error
 * moves natal Saturn by about a thousandth of a degree.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaReturns = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const DAY = 86400000;
  const YEAR_MS = 365.25 * DAY;
  const mod = (x, m) => ((x % m) + m) % m;
  const wrap180 = d => mod(d + 180, 360) - 180;

  const GRAHAS = ['Saturn', 'Jupiter', 'Rahu'];

  const DEVA = {
    Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };

  /* coarseDays bounds the first scan; groupGapDays is the largest gap between
   * two passes of the *same* return (a retrograde triple spans months, while
   * successive returns are years apart, so the grouping has a wide margin).
   * nominalYears is the textbook sidereal period, printed for orientation
   * only — no date in the output is derived from it. */
  const CONFIG = {
    Saturn: { coarseDays: 60, groupGapDays: 800, nominalYears: 29.447 },
    Jupiter: { coarseDays: 30, groupGapDays: 450, nominalYears: 11.862 },
    Rahu: { coarseDays: 60, groupGapDays: 450, nominalYears: 18.598 }
  };

  /** Sidereal longitude of one graha at a Julian day (mirrors yearahead.js). */
  function longitudeOf(graha, jd, ayanamsaSystem) {
    const ay = E.ayanamsa(jd, ayanamsaSystem);
    if (graha === 'Rahu') return mod(E.moonNodeLongitude(jd) - ay, 360);
    if (graha === 'Ketu') return mod(E.moonNodeLongitude(jd) + 180 - ay, 360);
    return mod(E.planetGeocentricLongitude(graha, jd) - ay, 360);
  }

  const lonAt = (graha, ms, ay) => longitudeOf(graha, ms / DAY + 2440587.5, ay);

  /** Bisect the crossing of `target` between two instants known to straddle it. */
  function bisect(graha, target, t0, t1, ayanamsaSystem) {
    let f0 = wrap180(lonAt(graha, t0, ayanamsaSystem) - target);
    if (Math.abs(f0) < 1e-9) return t0;
    let lo = t0, hi = t1;
    for (let i = 0; i < 42; i++) {
      const mid = (lo + hi) / 2;
      const fm = wrap180(lonAt(graha, mid, ayanamsaSystem) - target);
      if (f0 * fm > 0) { lo = mid; f0 = fm; } else { hi = mid; }
      if (hi - lo < 500) break;                 // half a second is enough
    }
    return Math.round((lo + hi) / 2);
  }

  /** Every sign change of (lon − target) on a regular grid, |f|-guarded. */
  function scanStep(graha, target, from, to, ay, stepMs, guard) {
    const out = [];
    let pt = from, pf = wrap180(lonAt(graha, from, ay) - target);
    for (let t = from + stepMs; t <= to; t += stepMs) {
      const f = wrap180(lonAt(graha, t, ay) - target);
      if (Math.abs(pf) <= guard && Math.abs(f) <= guard && pf !== 0 && (pf < 0) !== (f < 0)) {
        out.push(bisect(graha, target, pt, t, ay));
      }
      pt = t; pf = f;
    }
    return out;
  }

  /**
   * All instants in [from, to] at which `graha` is exactly at `target`.
   * Coarse scan first, then a five-day rescan of only the flagged intervals.
   */
  function passesFor(graha, target, from, to, ay, coarseMs) {
    const windows = [];
    let pt = from, pf = wrap180(lonAt(graha, from, ay) - target);
    for (let t = from + coarseMs; t <= to; t += coarseMs) {
      const f = wrap180(lonAt(graha, t, ay) - target);
      const straddles = Math.abs(pf) < 25 && Math.abs(f) < 25 && pf !== 0 && (pf < 0) !== (f < 0);
      if (straddles || Math.min(Math.abs(pf), Math.abs(f)) < 12) {
        windows.push([pt - coarseMs, t + coarseMs]);
      }
      pt = t; pf = f;
    }
    const merged = [];
    for (const w of windows) {
      const last = merged[merged.length - 1];
      if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
      else merged.push([w[0], w[1]]);
    }
    let out = [];
    for (const [a, b] of merged) {
      out = out.concat(scanStep(graha, target, Math.max(a, from), Math.min(b, to), ay, 5 * DAY, 10));
    }
    out.sort((x, y) => x - y);
    // neighbouring windows can bisect the same crossing twice
    return out.filter((v, i, arr) => i === 0 || v - arr[i - 1] > 2 * DAY);
  }

  const round6 = x => Math.round(x * 1e6) / 1e6;

  function ageLabel(birthMs, at) {
    const days = Math.floor((at - birthMs) / DAY);
    const years = Math.floor(days / 365.25);
    const rem = Math.round(days - years * 365.25);
    return `${years}y ${rem}d`;
  }

  /**
   * Every return of the slow grahas across a life, from the birth chart.
   * @param {object} chart  buildChart output
   * @param {object} opts   {now: utcMs, years: horizon from birth (default 100), grahas?: subset}
   */
  function returns(chart, opts) {
    const o = opts || {};
    if (!chart || !chart.byName || !isFinite(chart.utcMs)) {
      throw new Error('Life returns need a birth chart with a birth instant');
    }
    const birthMs = chart.utcMs;
    const ay = chart.ayanamsaSystem || 'Lahiri';
    const now = isFinite(o.now) ? o.now : Date.now();
    const years = isFinite(o.years) && o.years > 0 ? o.years : 100;
    const grahas = (o.grahas || GRAHAS).filter(g => CONFIG[g] && chart.byName[g]);
    // the birth instant itself is a trivial crossing (age zero); start after it
    const from = birthMs + 20 * DAY;
    const to = birthMs + years * YEAR_MS;

    const blocks = grahas.map(graha => {
      const cfg = CONFIG[graha];
      const natal = chart.byName[graha];
      const target = natal.longitude;
      const instants = passesFor(graha, target, from, to, ay, cfg.coarseDays * DAY);

      const passes = instants.map(at => {
        const lon = lonAt(graha, at, ay);
        const speed = wrap180(lonAt(graha, at + 3600000, ay) - lonAt(graha, at - 3600000, ay));
        return {
          at,
          date: new Date(at).toISOString().slice(0, 10),
          ageYears: Math.round(((at - birthMs) / YEAR_MS) * 10000) / 10000,
          ageLabel: ageLabel(birthMs, at),
          retrograde: speed < 0,
          longitude: round6(lon)
        };
      });

      // group passes into returns: gaps inside one return are weeks-to-months
      // of retrograde hovering; gaps between returns are the orbital period.
      const groups = [];
      for (const p of passes) {
        const cur = groups[groups.length - 1];
        if (cur && p.at - cur.passes[cur.passes.length - 1].at <= cfg.groupGapDays * DAY) {
          cur.passes.push(p);
        } else {
          groups.push({
            index: groups.length + 1,
            firstAt: p.at,
            lastAt: p.at,
            firstDate: p.date,
            lastDate: p.date,
            passes: [p],
            passCount: 1,
            ageYears: p.ageYears,
            ageLabel: p.ageLabel,
            infancy: p.ageYears < 2
          });
        }
      }
      for (const g of groups) {
        g.lastAt = g.passes[g.passes.length - 1].at;
        g.lastDate = g.passes[g.passes.length - 1].date;
        g.passCount = g.passes.length;
      }

      const last = [...groups].reverse().find(g => g.firstAt <= now) || null;
      const next = groups.find(g => g.firstAt > now) || null;
      const prevRef = last ? last.firstAt : birthMs;
      const progress = next
        ? Math.max(0, Math.min(1, (now - prevRef) / (next.firstAt - prevRef)))
        : null;

      return {
        graha,
        deva: DEVA[graha],
        nominalYears: cfg.nominalYears,
        natalLongitude: round6(target),
        signName: natal.signName,
        sign: natal.sign,
        degreeInSign: Math.round(natal.degreeInSign * 10000) / 10000,
        passes,
        groups,
        last,
        next,
        progress,
        daysSinceLast: last ? Math.max(0, Math.round((now - last.firstAt) / DAY)) : null,
        daysToNext: next ? Math.max(0, Math.round((next.firstAt - now) / DAY)) : null
      };
    });

    const nextPasses = [];
    for (const b of blocks) {
      for (const p of b.passes) {
        if (p.at > now) { nextPasses.push({ graha: b.graha, deva: b.deva, ...p }); break; }
      }
    }
    nextPasses.sort((a, b2) => a.at - b2.at);

    const result = {
      birthMs,
      birthDate: new Date(birthMs).toISOString().slice(0, 10),
      ayanamsaSystem: ay,
      years,
      from,
      to,
      now,
      grahas: blocks,
      nextPass: nextPasses[0] || null,
      notes: [
        'A return date is a degree, not a character reading: it says the graha reached the exact sidereal degree it held at your birth. What a return is taken to mean is interpretation, and Satya keeps those two things apart on purpose.',
        'A graha that stations retrograde over your natal degree crosses it three times — direct, retrograde, direct. You get every pass with its date, because a single printed range hides the two crossings in the middle.',
        'Returns need only the graha\u2019s natal degree, so they do not move with birth-time uncertainty: an hour of error in the birth time shifts natal Saturn by roughly a thousandth of a degree, which moves a return date by hours, not years.',
        'The crossing at the birth instant is age zero and is never listed. If a graha was still stationed near your natal degree in your first two years, that infancy group is printed and labelled rather than quietly dropped.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      birthSeconds: Math.round(birthMs / 1000),
      ayanamsaSystem: ay,
      years,
      grahas: blocks.map(b => [b.graha, b.natalLongitude, b.passes.map(p => p.date)])
    }));
    return result;
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { GRAHAS, DEVA, CONFIG, returns, longitudeOf, bisect, passesFor, hash };
});
