/* Satya · प्रमाण · Evidence Lab (UMD, pure, offline)
 *
 * Two problems with every astrology app's idea of "accuracy":
 *
 *   1. A single confirmed prediction is reported as "100% accurate". With one
 *      observation, the honest answer is "we have no idea yet". This module
 *      computes Wilson score intervals and a Bayesian posterior mean for every
 *      rule, topic, confidence band and the overall score, plus an evidence
 *      grade that says how much data actually exists.
 *
 *   2. Dated astronomical claims ("Saturn conjunct your Moon on 14 July 2027")
 *      are treated as matters of belief. They are not: they are measurements.
 *      This module re-derives them from the ephemeris with its own 6-hour
 *      sampling and bisection, independently of the year-ahead engine's
 *      1-day sampling, and prints the exact crossing, the separation at the
 *      claimed instant and the offset in days.
 *
 * Nothing here decides whether an *interpretation* came true. That remains a
 * human judgement recorded in the Prediction Ledger. The witness only checks
 * what the sky actually did, which is checkable by anyone with the same
 * ephemeris — including a rival app's printed almanac.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaEvidence = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const DAY = 86400000;
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const ASPECTS = {
    conjunct: 0, conjunction: 0,
    opposite: 180, opposition: 180,
    square: 90, trine: 120, sextile: 60
  };
  const POINTS = ['Lagna', 'Ascendant', 'Moon', 'Sun', 'Saturn return', 'Jupiter return'].concat(GRAHAS);

  const mod = (x, m) => ((x % m) + m) % m;
  const wrap180 = d => mod(d + 180, 360) - 180;
  const r4 = x => Math.round(x * 10000) / 10000;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /* ---------------------- statistical honesty ---------------------- */

  /**
   * Wilson score interval for a binomial proportion (Wilson 1927).
   * Unlike the normal approximation it stays inside [0, 1] and behaves well
   * for 0/1 and 1/1, which is exactly what a brand-new ledger contains.
   */
  function wilson(correct, total, z) {
    const n = Math.max(0, Math.floor(Number(total) || 0));
    const k = Math.max(0, Math.min(n, Math.floor(Number(correct) || 0)));
    if (!n) return { lower: 0, upper: 1, z: z || 1.96 };
    const Z = z || 1.96, z2 = Z * Z;
    const p = k / n;
    const denom = 1 + z2 / n;
    const centre = (p + z2 / (2 * n)) / denom;
    const margin = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
    return {
      lower: k === 0 ? 0 : Math.max(0, centre - margin),
      upper: k === n ? 1 : Math.min(1, centre + margin),
      z: Z
    };
  }

  /**
   * Posterior mean of Beta(alpha + correct, beta + total - correct).
   * With the default Jeffreys prior Beta(½, ½), 1/1 reads 0.75 and 0/0 is
   * undefined-free at 0.5 — a visible reminder that one hit is not proof.
   */
  function posterior(correct, total, alpha, beta) {
    const a = alpha == null ? 0.5 : alpha;
    const b = beta == null ? 0.5 : beta;
    const n = Math.max(0, Math.floor(Number(total) || 0));
    const k = Math.max(0, Math.min(n, Math.floor(Number(correct) || 0)));
    return (a + k) / (a + b + n);
  }

  /** An evidence grade keyed to sample size AND interval width. */
  function grade(total, interval) {
    const n = Math.max(0, Math.floor(Number(total) || 0));
    const width = interval ? interval.upper - interval.lower : 1;
    if (!n) return { key: 'none', label: 'No data', note: 'No resolved outcomes yet — no accuracy claim can be made.' };
    if (n < 5 || width > 0.55) return { key: 'thin', label: 'Thin evidence', note: 'Too few outcomes to distinguish signal from luck.' };
    if (n < 20 || width > 0.32) return { key: 'emerging', label: 'Emerging', note: 'A pattern is beginning to show; the interval is still wide.' };
    if (n < 60 || width > 0.18) return { key: 'substantial', label: 'Substantial', note: 'Enough outcomes for a meaningful, still-fallible estimate.' };
    return { key: 'strong', label: 'Well tested', note: 'Many resolved outcomes; the interval is narrow, though astrology remains interpretive.' };
  }

  function bucket(correct, total, key, label) {
    const n = Math.max(0, Math.floor(Number(total) || 0));
    const k = Math.max(0, Math.min(n, Math.floor(Number(correct) || 0)));
    const interval = wilson(k, n);
    return {
      key, label: label || key,
      correct: k, total: n,
      observed: n ? k / n : null,
      interval,
      posterior: posterior(k, n),
      grade: grade(n, interval)
    };
  }

  function addTally(map, key, correct) {
    const row = map[key] || (map[key] = { correct: 0, total: 0 });
    row.total++;
    if (correct) row.correct++;
  }

  /**
   * Calibrated scorecard over ledger entries. `statements` are never scored
   * here: only outcomes the user actually confirmed or refuted, plus the
   * confidence the reading stated at the time.
   */
  function calibrate(entries) {
    const list = Array.isArray(entries) ? entries : [];
    const resolved = list.filter(e => e && (e.status === 'confirmed' || e.status === 'not_happened'));
    const correct = resolved.filter(e => e.status === 'confirmed').length;
    const overall = bucket(correct, resolved.length, 'overall', 'All resolved claims');

    const ruleMap = {}, topicMap = {}, confMap = {};
    for (const e of resolved) {
      const hit = e.status === 'confirmed';
      const ev = Array.isArray(e.evidence) && e.evidence[0] ? e.evidence[0] : null;
      addTally(ruleMap, ev && ev.ruleId ? ev.ruleId : 'unknown', hit);
      addTally(topicMap, e.topic || 'general', hit);
      const conf = e.confidence || (ev && ev.confidence) || 'unstated';
      addTally(confMap, conf, hit);
    }

    const shape = (map, keyName) => Object.keys(map)
      .sort((a, b) => map[b].total - map[a].total || a.localeCompare(b))
      .map(k => Object.assign({ [keyName]: k }, bucket(map[k].correct, map[k].total, k)));

    const byRule = shape(ruleMap, 'ruleId');
    const byTopic = shape(topicMap, 'topic');
    const byConfidence = shape(confMap, 'confidence');

    // Are the two named confidence bands actually different, and in the right
    // direction? Only report a gap once both have at least 5 outcomes.
    const moderate = byConfidence.find(b => /moderate/i.test(b.key) && !/low/i.test(b.key));
    const low = byConfidence.find(b => /low/i.test(b.key));
    let calibration = null;
    if (moderate && low && moderate.total >= 5 && low.total >= 5) {
      const gap = moderate.observed - low.observed;
      calibration = {
        moderate, low, gap,
        note: gap > 0.05
          ? 'The engine\'s higher-confidence claims have held up more often than its lower-confidence ones.'
          : gap < -0.05
            ? 'Higher-confidence claims have NOT held up more often — the confidence labels are not calibrated yet.'
            : 'The two confidence labels are not measurably separated by these outcomes.'
      };
    }

    return {
      total: list.length,
      pending: list.filter(e => e && e.status === 'pending').length,
      resolved: resolved.length,
      correct,
      accuracy: resolved.length ? Math.round(100 * correct / resolved.length) : null,
      interval: overall.interval,
      posterior: overall.posterior,
      grade: overall.grade,
      byRule, byTopic, byConfidence, calibration,
      summary: overall.grade.note
    };
  }

  /* ---------------------- astronomical verification ---------------------- */

  /** Sidereal longitude of a graha at a UTC millisecond, in the chart's ayanamsa. */
  function longitudeOf(graha, at, aySystem) {
    const jd = at / DAY + 2440587.5;
    const ay = E.ayanamsa(jd, aySystem);
    if (graha === 'Rahu') return mod(E.moonNodeLongitude(jd) - ay, 360);
    if (graha === 'Ketu') return mod(E.moonNodeLongitude(jd) + 180 - ay, 360);
    return mod(E.planetGeocentricLongitude(graha, jd) - ay, 360);
  }

  function natalTarget(chart, point, aspect) {
    let lon;
    if (point === 'Lagna' || point === 'Ascendant') lon = chart.ascendant;
    else if (point === 'Saturn return' || point === 'Jupiter return') {
      const g = point.split(' ')[0];
      if (!chart.byName[g]) return null;
      lon = chart.byName[g].longitude;
    } else if (chart.byName[point]) lon = chart.byName[point].longitude;
    else return null;
    return mod(lon + (ASPECTS[aspect] || 0), 360);
  }

  function resolveInstant(text, opts) {
    const o = opts || {};
    if (isFinite(o.at)) return o.at;
    if (typeof text === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) {
      const ms = Date.parse(text.endsWith('Z') ? text : text + 'Z');
      if (isFinite(ms)) return ms;
    }
    const day = typeof text === 'string' && /(\d{4}-\d{2}-\d{2})/.exec(text);
    const dateStr = (day && day[1]) || o.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
    // Default to local noon of the claimed date so a date-only claim is tested
    // at the middle of that calendar day, not at midnight.
    const offset = Number(o.utcOffsetMinutes) || 0;
    try {
      const ms = E.toUtcMs(dateStr + 'T12:00', offset);
      if (!isFinite(ms)) return null;
      const check = new Date(ms + offset * 60000).toISOString().slice(0, 10);
      return check === dateStr ? ms : null;
    } catch (_) { return null; }
  }

  /**
   * Parse a dated astronomical assertion. Deliberately strict: an ambiguous
   * sentence is reported as not checkable rather than guessed at.
   */
  function parseClaim(text) {
    if (typeof text !== 'string') return null;
    const s = text.trim().toLowerCase();
    const found = GRAHAS.map(g => {
      const m = new RegExp('\\b' + g.toLowerCase() + '\\b').exec(s);
      return m ? { name: g, index: m.index } : null;
    }).filter(Boolean).sort((a, b) => a.index - b.index);
    if (!found.length) return null;

    const ingress = /\b(?:enters?|ingresses?|changes sign into|reaches)\s+([a-z]+)/.exec(s);
    if (ingress) {
      const before = found.filter(f => f.index < ingress.index);
      const graha = (before.length ? before[before.length - 1] : found[0]).name;
      const sign = E.SIGNS.find(sg => sg.name.toLowerCase().startsWith(ingress[1]));
      if (sign) return { kind: 'ingress', graha, sign: sign.name, signIndex: E.SIGNS.indexOf(sign), text: text.trim() };
    }

    const aspects = Object.keys(ASPECTS).map(a => {
      const m = new RegExp('\\b' + a + '\\b').exec(s);
      return m ? { name: a, index: m.index } : null;
    }).filter(Boolean).sort((a, b) => a.index - b.index);
    if (!aspects.length) return null;
    const aspect = aspects[0];
    const before = found.filter(f => f.index < aspect.index);
    const after = found.filter(f => f.index > aspect.index);
    if (!before.length && !after.length) return null;
    const graha = (before.length ? before[before.length - 1] : after[0]).name;
    const rest = s.replace(new RegExp('\\b' + graha.toLowerCase() + '\\b'), ' ')
      .replace(new RegExp('\\b' + aspect.name + '\\b'), ' ');
    const point = POINTS.slice().sort((a, b) => b.length - a.length)
      .find(p => new RegExp('\\b' + p.toLowerCase() + '\\b').test(rest));
    if (!point || point.toLowerCase() === graha.toLowerCase()) return null;
    return { kind: 'contact', graha, aspect: aspect.name, point, text: text.trim() };
  }

  /** All crossings of `fn(t) = 0` in [from, to], found at 6-hour resolution. */
  function crossings(fn, from, to, stepMs) {
    const step = stepMs || 6 * 3600000;
    const out = [];
    let t0 = from, f0 = fn(t0);
    for (let t1 = Math.min(from + step, to); t1 <= to; t1 = Math.min(t1 + step, to)) {
      const f1 = fn(t1);
      if (f0 === 0 || (f0 < 0) !== (f1 < 0)) {
        let lo = t0, hi = t1, flo = f0;
        for (let i = 0; i < 44 && hi - lo > 250; i++) {
          const mid = (lo + hi) / 2, fm = fn(mid);
          if ((flo < 0) !== (fm < 0)) hi = mid;
          else { lo = mid; flo = fm; }
        }
        out.push(Math.round((lo + hi) / 2));
      }
      t0 = t1; f0 = f1;
      if (t1 === to) break;
    }
    return out;
  }

  /**
   * Independently verify a dated contact claim against the chart.
   * Uses 6-hour sampling + 250 ms bisection (Year Ahead uses 1-day + 500 ms),
   * so agreement between the two is a real cross-check, not a shared copy.
   */
  function verifyContact(chart, claim, opts) {
    const o = opts || {};
    const ay = chart.ayanamsaSystem || o.ayanamsa || 'Lahiri';
    const target = natalTarget(chart, claim.point, claim.aspect);
    if (target === null) return { ok: false, reason: 'That natal point is not in this chart' };
    const claimedAt = resolveInstant(claim.text || '', Object.assign({}, o, {
      date: claim.date || (isFinite(o.at) ? new Date(o.at).toISOString().slice(0, 10) : null)
    }));
    if (claimedAt === null) return { ok: false, reason: 'Give a date (YYYY-MM-DD) to verify' };
    const span = o.spanDays || 3;
    const fn = t => wrap180(longitudeOf(claim.graha, t, ay) - target);
    const hits = crossings(fn, claimedAt - span * DAY, claimedAt + span * DAY);
    const exactAt = hits.length
      ? hits.reduce((best, t) => Math.abs(t - claimedAt) < Math.abs(best - claimedAt) ? t : best)
      : null;
    const offsetDays = exactAt === null ? null : (exactAt - claimedAt) / DAY;
    const separationAtClaim = Math.abs(fn(claimedAt));
    const verdict = exactAt === null ? 'not_found'
      : Math.abs(offsetDays) <= 0.5 ? 'confirmed'
        : 'off_by_days';

    const measured = exactAt === null ? null : mod(longitudeOf(claim.graha, exactAt, ay), 360);
    const signIndex = measured === null ? null : Math.floor(measured / 30);
    return {
      ok: true, kind: 'contact', verdict,
      graha: claim.graha, aspect: claim.aspect, point: claim.point,
      aySystem: ay, target: r4(target),
      claimedAt, exactAt, offsetDays: offsetDays === null ? null : r4(offsetDays),
      separationAtClaim: r4(separationAtClaim),
      separationMin: exactAt === null ? null : r4(Math.abs(fn(exactAt))),
      transitLongitude: measured === null ? null : r4(measured),
      signName: signIndex === null ? null : E.SIGNS[signIndex].name,
      crossings: hits.length,
      method: 'Independent 6-hour scan of sidereal longitude, sign-change bisection to 250 ms.',
      note: verdict === 'confirmed'
        ? 'The claimed contact occurred within 12 hours of the stated instant.'
        : verdict === 'off_by_days'
          ? `The real crossing is ${Math.abs(offsetDays).toFixed(2)} day${Math.abs(offsetDays) < 1.5 ? '' : 's'} ${offsetDays > 0 ? 'after' : 'before'} the claimed date.`
          : `No crossing of that degree within ±${span} days; separation at the claimed instant was ${separationAtClaim.toFixed(2)}°.`,
      determinismHash: hash(JSON.stringify([claim.graha, claim.aspect, claim.point, ay, target, claimedAt, exactAt]))
    };
  }

  /** Independently verify a dated sign-ingress claim. */
  function verifyIngress(claim, opts) {
    const o = opts || {};
    const ay = o.ayanamsa || 'Lahiri';
    const claimedAt = resolveInstant(claim.text || '', o);
    if (claimedAt === null) return { ok: false, reason: 'Give a date (YYYY-MM-DD) to verify' };
    const span = o.spanDays || 4;
    const boundary = (claim.signIndex % 12) * 30;
    const fn = t => wrap180(longitudeOf(claim.graha, t, ay) - boundary);
    const hits = crossings(fn, claimedAt - span * DAY, claimedAt + span * DAY);
    const exactAt = hits.length
      ? hits.reduce((best, t) => Math.abs(t - claimedAt) < Math.abs(best - claimedAt) ? t : best)
      : null;
    const offsetDays = exactAt === null ? null : (exactAt - claimedAt) / DAY;
    const verdict = exactAt === null ? 'not_found'
      : Math.abs(offsetDays) <= 0.5 ? 'confirmed' : 'off_by_days';
    return {
      ok: true, kind: 'ingress', verdict,
      graha: claim.graha, sign: claim.sign, aySystem: ay,
      target: boundary, claimedAt, exactAt,
      offsetDays: offsetDays === null ? null : r4(offsetDays),
      crossings: hits.length,
      method: 'Independent 6-hour scan of sidereal sign boundary, bisection to 250 ms.',
      note: verdict === 'confirmed'
        ? `${claim.graha} entered ${claim.sign} within 12 hours of the stated instant.`
        : verdict === 'off_by_days'
          ? `The actual ingress was ${Math.abs(offsetDays).toFixed(2)} day${Math.abs(offsetDays) < 1.5 ? '' : 's'} ${offsetDays > 0 ? 'after' : 'before'} the claimed date.`
          : `No ingress into ${claim.sign} within ±${span} days.`,
      determinismHash: hash(JSON.stringify([claim.graha, claim.sign, ay, boundary, claimedAt, exactAt]))
    };
  }

  /** Dispatch a sentence or a structured claim to the right verifier. */
  function verify(chart, input, opts) {
    const claim = typeof input === 'string' ? parseClaim(input) : input;
    if (!claim) return { ok: false, reason: 'Not an astronomical claim Satya can measure' };
    if (claim.kind === 'ingress') return verifyIngress(claim, opts);
    if (claim.kind === 'contact') return chart ? verifyContact(chart, claim, opts) : { ok: false, reason: 'A chart is needed to check a natal contact' };
    return { ok: false, reason: 'Unknown claim kind' };
  }

  /**
   * Cross-check one Year Ahead contact row against the independent solver.
   * This is Satya grading its own published receipt, to the second.
   */
  const POINT_ALIASES = {
    lagna: 'Lagna', moon: 'Moon', sun: 'Sun',
    saturn: 'Saturn return', jupiter: 'Jupiter return'
  };

  function crossCheck(chart, contact, opts) {
    if (!contact || !contact.graha || !contact.point || !contact.aspect || !isFinite(contact.at)) {
      return { ok: false, reason: 'Not a Year Ahead contact row' };
    }
    const o = Object.assign({}, opts || {}, { at: contact.at, spanDays: (opts && opts.spanDays) || 1 });
    const result = verifyContact(chart, {
      kind: 'contact', graha: contact.graha,
      point: POINT_ALIASES[contact.point] || contact.point,
      aspect: contact.aspect, date: contact.date
    }, o);
    if (!result.ok || result.exactAt === null) return Object.assign({ publishedAt: contact.at }, result);
    return Object.assign({}, result, {
      publishedAt: contact.at,
      deltaMilliseconds: Math.abs(result.exactAt - contact.at),
      agreesWithinSecond: Math.abs(result.exactAt - contact.at) <= 1000
    });
  }

  return {
    wilson, posterior, grade, calibrate,
    longitudeOf, parseClaim, crossings,
    verifyContact, verifyIngress, verify, crossCheck, hash
  };
});
