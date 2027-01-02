/* Satya · जन्म-समय शोधन · Birth-time rectification (UMD, pure)
 *
 * The most common real-world defect in a birth chart is not the place or the
 * date — it is the time. A hospital register rounded to the hour, a family
 * recollection off by half an hour, a clock in another time zone: any of these
 * moves the Lagna, and with it every house, every lord and every reading that
 * depends on them. Other apps ask you to trust the recorded time. This module
 * does the opposite: it treats the recorded time as a hypothesis and tests it
 * against the one evidence that cannot be rounded — things that actually
 * happened.
 *
 * Method, stated so it can be checked rather than trusted:
 *   • the profile's own declared doubt defines the search window (±15 min,
 *     ±1 hour, or the whole local day when the time is Unknown);
 *   • the window is sampled every minute or two, and the chart is rebuilt at
 *     each sample — no interpolation, no shortcuts;
 *   • for each life event the user supplies (a dropped-childhood milestone is
 *     worthless here; a marriage, a child, a move, a career break are not),
 *     the Vimshottari period running on that date is computed from the
 *     candidate chart, and the event scores a hit when its antara lord is one
 *     of the event's classical significators in that chart: the lord of the
 *     relevant house, or the natural karaka graha. A mahadasha-only hit scores
 *     half. The rules are printed in KINDS below and nothing else scores.
 *   • samples are grouped into contiguous Lagna-sign windows; each window
 *     reports its best score and the evidence behind it. Windows are ranked
 *     by score, then by closeness to the recorded time.
 *
 * What this is not: proof. A handful of events can favour a wrong window by
 * chance, and a window that wins on weak evidence is labelled weak. If the
 * events do not discriminate, the module says so and the recorded time
 * stands. Rectification proposes; the user disposes — the app never moves a
 * birth time silently.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const DSH = isNode ? require('./dasha.js') : root.SatyaDasha;
  const SENS = isNode ? require('./sensitivity.js') : root.SatyaSensitivity;
  const api = factory(E, DSH, SENS);
  if (isNode) module.exports = api;
  else root.SatyaRectify = api;
})(typeof self !== 'undefined' ? self : this, function (E, DSH, SENS) {
  'use strict';

  const DAY = 86400000;
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };

  /**
   * Event kinds and their significators. `houses` are counted whole-sign from
   * the Lagna; their lords are candidate-dependent, which is exactly the
   * discrimination rectification needs. `grahas` are the natural karakas.
   */
  const KINDS = [
    { key: 'marriage', label: 'Marriage / partnership', houses: [7], grahas: ['Venus', 'Jupiter'],
      why: 'the 7th lord, Venus, and Jupiter' },
    { key: 'childbirth', label: 'Birth of a child', houses: [5], grahas: ['Jupiter'],
      why: 'the 5th lord and Jupiter' },
    { key: 'career', label: 'Job start / career change', houses: [10], grahas: ['Sun', 'Saturn'],
      why: 'the 10th lord, the Sun and Saturn' },
    { key: 'business', label: 'Business / trade begun', houses: [7, 10], grahas: ['Mercury', 'Venus'],
      why: 'the 7th and 10th lords, Mercury and Venus' },
    { key: 'relocation', label: 'Move of home or city', houses: [4], grahas: ['Moon', 'Mars'],
      why: 'the 4th lord, the Moon and Mars' },
    { key: 'property', label: 'House or land purchased', houses: [4], grahas: ['Mars', 'Venus'],
      why: 'the 4th lord, Mars and Venus' },
    { key: 'education', label: 'Exam / study milestone', houses: [5], grahas: ['Mercury', 'Jupiter'],
      why: 'the 5th lord, Mercury and Jupiter' },
    { key: 'illness', label: 'Serious illness / surgery', houses: [6, 8], grahas: ['Saturn', 'Mars', 'Rahu'],
      why: 'the 6th and 8th lords, Saturn, Mars and Rahu' },
    { key: 'parent-loss', label: 'Death of a parent', houses: [4, 9], grahas: ['Sun', 'Moon', 'Saturn'],
      why: 'the 4th and 9th lords, the Sun, Moon and Saturn' }
  ];
  const KIND_BY_KEY = {};
  KINDS.forEach(k => { KIND_BY_KEY[k.key] = k; });

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Local wall-clock 'YYYY-MM-DDTHH:MM' for an instant at a fixed offset. */
  function localStamp(ms, off) {
    return new Date(ms + off * 60000).toISOString().slice(0, 16);
  }

  /** The grahas that signify an event kind in a given chart. */
  function significators(chart, kindKey) {
    const kind = KIND_BY_KEY[kindKey];
    if (!kind || !chart) return [];
    const out = new Set(kind.grahas);
    for (const h of kind.houses) {
      const sign = ((chart.ascendantSign + h - 1) % 12 + 12) % 12;
      out.add(E.SIGNS[sign].lord);
    }
    return Array.from(out);
  }

  function parseEventDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
    const ms = Date.parse(date + 'T12:00:00Z');
    if (!isFinite(ms)) return null;
    const d = new Date(ms);
    const [y, m, dd] = date.split('-').map(Number);
    if (d.getUTCFullYear() !== y || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== dd) return null;
    return ms;
  }

  /**
   * Score every candidate instant in the declared window against the events.
   * @param {object} profile  birth profile (birthTimeCertainty sets the window)
   * @param {Array<{kind:string,date:string}>} events  life events, day precision
   */
  function analyse(profile, events) {
    if (!profile || typeof profile !== 'object') throw new Error('A birth profile is required');
    const off = Number(profile.utcOffsetMinutes) || 0;
    const centreMs = E.toUtcMs(profile.birthDateTime, Number(profile.utcOffsetMinutes) || 0);
    const minutes = SENS.uncertaintyMinutes(profile.birthTimeCertainty || 'Exact');

    const usable = (Array.isArray(events) ? events : [])
      .map(ev => ({ kind: ev && ev.kind, date: ev && ev.date, noonZ: parseEventDate(ev && ev.date) }))
      .filter(ev => KIND_BY_KEY[ev.kind] && ev.noonZ != null)
      .map(ev => ({ kind: ev.kind, date: ev.date, atMs: ev.noonZ - off * 60000 }))
      .filter(ev => ev.atMs > centreMs);
    const dropped = (Array.isArray(events) ? events : []).length - usable.length;

    if (minutes === 0) {
      return { status: 'exact', minutes: 0, events: usable, dropped, segments: [], best: null,
        note: 'The birth time is recorded as Exact, so there is no window to search. If that certainty is only a family recollection, set the time confidence to ±1 hour (or Unknown) in the birth details and run this again.' };
    }
    if (!usable.length) {
      return { status: 'no-events', minutes, events: usable, dropped, segments: [], best: null,
        note: 'Rectification needs dated life events to test against — a marriage, a child, a move, a career break. Add at least one with its date.' };
    }

    let fromMs, toMs, stepMs;
    if (minutes == null) {
      // Unknown: the whole local civil day containing the recorded instant
      const localDayStart = Math.floor((centreMs + off * 60000) / DAY) * DAY - off * 60000;
      fromMs = localDayStart; toMs = localDayStart + DAY; stepMs = 4 * 60000;
    } else {
      fromMs = centreMs - minutes * 60000;
      toMs = centreMs + minutes * 60000;
      stepMs = (minutes <= 15 ? 1 : 2) * 60000;
    }

    const samples = [];
    for (let ms = fromMs; ms <= toMs; ms += stepMs) {
      const cand = Object.assign({}, profile, { birthDateTime: localStamp(ms, off) });
      let chart;
      try { chart = E.buildChart(cand); } catch (err) { continue; }
      const timeline = DSH.birthTimeline(chart.byName.Moon.longitude, chart.utcMs);
      let score = 0, antaraHits = 0, mahaHits = 0;
      const rows = usable.map(ev => {
        const kind = KIND_BY_KEY[ev.kind];
        const sigs = significators(chart, ev.kind);
        const maha = DSH.mahadashaAt(timeline, ev.atMs);
        const antar = DSH.subPeriods(maha.lord, maha.start, maha.end)
          .find(p => ev.atMs >= p.start && ev.atMs < p.end);
        const antarLord = antar ? antar.lord : null;
        let hit = 0, via = '';
        if (antarLord && sigs.includes(antarLord)) { hit = 2; via = 'antara · ' + antarLord; antaraHits++; }
        else if (sigs.includes(maha.lord)) { hit = 1; via = 'mahadasha · ' + maha.lord; mahaHits++; }
        score += hit;
        return { kind: ev.kind, label: kind.label, date: ev.date, hit, via, antarLord, mahaLord: maha.lord, significators: sigs };
      });
      samples.push({
        atMs: chart.utcMs, local: cand.birthDateTime,
        ascendantSign: chart.ascendantSign, ascendantName: E.SIGNS[chart.ascendantSign].name,
        score, antaraHits, mahaHits, rows
      });
    }
    if (!samples.length) {
      return { status: 'no-candidates', minutes, events: usable, dropped, segments: [], best: null,
        note: 'No candidate instant in the window produced a usable chart.' };
    }

    // group consecutive samples sharing a Lagna sign into windows
    const segments = [];
    let cur = null;
    for (const s of samples) {
      if (!cur || cur.signIndex !== s.ascendantSign) {
        cur = { signIndex: s.ascendantSign, signName: s.ascendantName, fromMs: s.atMs, toMs: s.atMs + stepMs,
          samples: 0, best: null };
        segments.push(cur);
      }
      cur.toMs = s.atMs + stepMs;
      cur.samples++;
      if (!cur.best || s.score > cur.best.score ||
          (s.score === cur.best.score && Math.abs(s.atMs - centreMs) < Math.abs(cur.best.atMs - centreMs))) {
        cur.best = s;
      }
    }
    for (const seg of segments) {
      seg.score = seg.best.score;
      seg.antaraHits = seg.best.antaraHits;
      seg.mahaHits = seg.best.mahaHits;
      seg.bestLocal = seg.best.local;
      seg.distanceMin = Math.round(Math.abs(seg.best.atMs - centreMs) / 60000);
      seg.fromLocal = localStamp(seg.fromMs, off);
      seg.toLocal = localStamp(seg.toMs, off);   // exclusive bound: window is [from, to)
    }
    segments.sort((a, b) => (b.score - a.score) || (a.distanceMin - b.distanceMin) ||
      (a.signIndex - b.signIndex));

    const maxScore = usable.length * 2;
    const topScore = segments[0].score;
    const tied = segments.filter(s => s.score === topScore);
    const verdict = topScore < usable.length
      ? 'weak'
      : (tied.length > 1 ? 'tied' : 'clear');

    return {
      status: 'ok', minutes, events: usable, dropped,
      maxScore, topScore, verdict,
      windowFrom: localStamp(fromMs, off), windowTo: localStamp(toMs, off),
      stepMinutes: Math.round(stepMs / 60000),
      samples: samples.length,
      segments,
      best: segments[0],
      determinismHash: hash(JSON.stringify({
        bdt: profile.birthDateTime, lat: profile.latitude, lon: profile.longitude, off,
        ev: usable.map(e => [e.kind, e.date]),
        seg: segments.map(s => [s.signIndex, s.score, Math.round(s.best.atMs / 60000)])
      }))
    };
  }

  return {
    KINDS, DEVA,
    significators,
    analyse,
    note: 'Each event is tested against the antara and mahadasha running on its date in each candidate chart. An event scores when that lord is the lord of the event\u2019s house or its natural karaka. The ranking is evidence, not proof: a window that wins narrowly, or ties, is labelled as such, and the recorded time is never overwritten without the user pressing the button.'
  };
});
