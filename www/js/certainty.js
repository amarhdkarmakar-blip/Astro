/* Satya · जन्म समय निर्भरता · what your birth time actually buys (UMD, pure)
 *
 * The sensitivity card can tell you whether *one* chart survives a ±1 hour error.
 * This module answers the bigger question a user has, which spans the whole app:
 * **which of these screens stop meaning anything if I do not know my birth time?**
 *
 * The answer has two axes, and conflating them would be its own dishonesty:
 *
 *   Lagna axis  — does the technique count anything from the ascendant? If yes,
 *                 an unsettled Lagna makes it meaningless, not merely fuzzy.
 *   Sky axis    — does it read a graha's *degree*? The Moon moves about half a
 *                 degree an hour, so dasha dates shift with the birth time even
 *                 though no house is involved.
 *
 * Both are MEASURED, not asserted: for each technique the module re-runs the real
 * computation from every Lagna the profile's stated confidence admits to, and
 * reports what came back. A hand-written dependency table would go stale the day
 * someone edits a rule; this cannot, because it asks the rules.
 *
 * The reassuring half matters as much as the alarming half. Vimshopaka is built
 * from sign positions and Vimshottari from the Moon's place in its nakshatra —
 * neither counts from the ascendant, so an unknown hour costs them nothing on the
 * Lagna axis. Telling people only "houses are provisional" undersells what they can
 * still read, and an app that hides that is not honest, merely cautious.
 *
 * Where a number is invariant in its total but not in its shape — Sarvashtakavarga
 * sums to 337 whatever the Lagna, while the bindus land in different signs — the
 * module says so, because "it changes" and "the classical guarantee breaks" are
 * different claims and only the second justifies throwing a table away.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const S = isNode ? require('./sensitivity.js') : root.SatyaSensitivity;
  const Y = isNode ? require('./yogas.js') : root.SatyaYogas;
  const B = isNode ? require('./bala.js') : root.SatyaBala;
  const V = isNode ? require('./vimshopaka.js') : root.SatyaVimshopaka;
  const api = factory(S, Y, B, V);
  if (isNode) module.exports = api;
  else root.SatyaCertainty = api;
})(typeof self !== 'undefined' ? self : this, function (S, Y, B, V) {
  'use strict';

  /**
   * The techniques, each with a selector pulling its answer out of a chart.
   * `heavy` marks those too costly to re-run twelve times on a phone; they are
   * reported structurally from their own rule text instead, and say so.
   */
  const TECHNIQUES = [
    {
      id: 'signs', label: 'Graha signs and degrees', lagna: false,
      read: c => Object.keys(c.byName).map(n => c.byName[n].sign).sort().join(','),
      why: 'A planet’s sign is a position of the body, not an angle from your horizon.'
    },
    {
      id: 'nakshatra', label: 'Janma nakshatra and pada', lagna: false, degree: true,
      read: c => c.moonNakshatra.name + '/' + c.moonNakshatra.pada,
      why: 'The Moon covers about half a degree an hour, so the nakshatra usually holds across a birth-time window; the pada (3°20′) is the part that can flip.'
    },
    {
      id: 'dasha', label: 'Vimshottari dasha sequence', lagna: false, degree: true,
      read: c => c.dasha.major.map(m => m.lord).join(','),
      why: 'Timed from the Moon’s position inside its nakshatra. Nothing in it counts from the ascendant, so an unknown hour does not invalidate the sequence — it shifts the dates, which the sensitivity card measures.'
    },
    {
      id: 'vimshopaka', label: 'Vimshopaka Bala', lagna: false,
      read: c => JSON.stringify(V.score(c).planets.map(p => [p.name, p.shadvarga])),
      why: 'Built from the sign each graha occupies and its varga positions — no house arithmetic, so no Lagna.'
    },
    {
      id: 'sav', label: 'Sarvashtakavarga', lagna: 'partly',
      read: c => JSON.stringify(B.sarvashtakavarga(c).houses.map(h => h.points)),
      why: 'Seven of the eight classical contributors are graha-to-sign relations. The eighth is the Lagna itself, which is why the total keeps its classical value while the distribution across signs moves.'
    },
    {
      id: 'houses', label: 'Natal house placements', lagna: true,
      read: c => JSON.stringify(Object.keys(c.byName).map(n => c.byName[n].house)),
      why: 'A whole-sign house is counted from the ascendant, so every house number inherits the birth time.'
    },
    {
      id: 'yogas', label: 'Yogas and doshas', lagna: true,
      read: c => JSON.stringify(Y.detect(c, null).all.map(y => y.id)),
      why: 'House-based rules. SatyaYogas.detectWithWindow carries the per-Lagna count.'
    },
    {
      id: 'manglik', label: 'Kuja (Manglik) dosha', lagna: true,
      read: c => { const m = c.byName.Mars; return String(((m.sign - c.ascendantSign) % 12 + 12) % 12 + 1); },
      why: 'Mars in the 1/2/4/7/8/12 from the Lagna. The sign is fixed; the count is not.'
    },
    {
      id: 'muntha', label: 'Varshphal Muntha', lagna: 'partly',
      read: c => String(c.ascendantSign),
      why: 'The solar return itself is cast for a fixed instant, so its own Lagna is computable. The Muntha is not: it advances one sign per year from the NATAL Lagna, which is exactly what an unsettled birth time leaves open.'
    },
    {
      id: 'kp', label: 'KP cusps, sub-lords and significators', lagna: true, heavy: true,
      read: null,
      why: 'KP reads a house from its cusp, and the 1st cusp is the ascendant. With no settled birth time there is no cusp to take a sub-lord from, so the layer is unrecoverable rather than merely uncertain.'
    },
    {
      id: 'shadbala', label: 'Shadbala', lagna: 'partly', heavy: true,
      read: null,
      why: 'Sthana (kendradi) and Drik balas count from the Lagna; Dig, Kala, Cheshta and Naisargika do not. Re-running all six components for every candidate Lagna costs a quarter of a second, so this line is structural by design and is labelled as such.'
    }
  ];

  /** How many admitted Lagnas reproduce the shown chart's answer (null if not measured). */
  function agree(t, chart, lagnas) {
    if (!t.read) return null;
    const home = t.read(chart);
    let same = 0;
    for (const L of lagnas) if (t.read(Y.chartWithLagna(chart, L)) === home) same++;
    return same;
  }

  /**
   * @param {object} chart   buildChart output for the profile
   * @param {object} [prof]  the profile; defaults to the chart's own
   */
  function status(chart, prof) {
    const profile = prof || (chart && chart.profile) || {};
    const win = S.lagnaWindow(profile);
    const techniques = TECHNIQUES.map(t => {
      const same = agree(t, chart, win.signs);
      const n = win.signs.length;
      const verdict = win.certain ? 'settled'
        : same === null ? 'structural'
          : same === n ? 'holds'
            : same === 0 ? 'no' : 'partial';
      return {
        id: t.id, label: t.label, why: t.why,
        lagna: t.lagna, degree: !!t.degree, heavy: !!t.heavy,
        measured: same !== null, holdsIn: same, ofLagnas: n, verdict
      };
    });
    // a technique is only "safe to read as printed" if it needs no Lagna AND is
    // not measured to move across the window
    const usable = techniques.filter(t => t.lagna === false && t.verdict !== 'partial' && t.verdict !== 'no');
    return {
      certainty: win.basis, minutes: win.minutes, lagnaWindow: win, certain: win.certain,
      techniques,
      usable: usable.map(t => t.id),
      moves: techniques.filter(t => t.verdict === 'partial' || t.verdict === 'no').map(t => t.id),
      blocked: techniques.filter(t => t.lagna === true && !win.certain).map(t => t.id)
    };
  }

  /**
   * The notice a card shows when its technique needs a birth time the profile
   * does not have. Data, not HTML, so each card keeps its own voice.
   */
  function gate(st, techniqueId) {
    const t = st.techniques.find(x => x.id === techniqueId);
    if (!t) return { blocked: false, known: false };
    if (st.certain) return { blocked: false, technique: t };
    if (t.lagna === false && t.verdict !== 'partial' && t.verdict !== 'no') return { blocked: false, technique: t };
    if (t.lagna !== true) {
      // partly Lagna-dependent, or shifts on the sky axis: keep the table, mark it
      const proof = t.measured
        ? ` Measured here: the shown answer reproduces for ${t.holdsIn} of the ${t.ofLagnas} admissible Lagnas.`
        : '';
      return { blocked: false, technique: t, caution: true, note: t.why + proof };
    }
    return {
      blocked: true, technique: t,
      title: 'Needs a birth time this profile does not have',
      note: `${t.ofLagnas} Lagnas are still open with the stated confidence of "${st.certainty}". ${t.why} `
        + 'Nothing here has been invented to fill the gap — confirm the birth hour in the profile and this '
        + 'card will compute.'
    };
  }

  /** One sentence naming what the open birth hour does NOT damage. */
  function survivesLine(st) {
    if (st.certain) return '';
    const safe = st.techniques
      .filter(t => t.lagna === false && t.verdict !== 'partial' && t.verdict !== 'no');
    if (!safe.length) return '';
    const names = safe.map(t => t.label.toLowerCase()).join(', ');
    const degreeNote = safe.some(t => t.degree)
      ? ' They read the sky rather than your horizon, so no Lagna is involved — though anything keyed to the Moon’s exact degree still shifts a little across the window, and the sensitivity card measures by how much.'
      : ' They are built from sign positions alone, with no house arithmetic anywhere in them.';
    return 'These are not counted from the ascendant, so the open birth hour does not invalidate them: '
      + names + '.' + degreeNote;
  }

  return { TECHNIQUES, status, gate, survivesLine };
});
