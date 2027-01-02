/* Satya · दोनों पक्ष · the whole argument behind a reading (UMD, pure)
 *
 * Every astrology app, and every astrologer, answers a question with the
 * evidence that supports the answer. That is not dishonesty — it is how a
 * reading has always been told. But it leaves the person on the other side of
 * the table unable to see the shape of the evidence they are being asked to
 * trust: three placements pointing one way and one pointing the other looks
 * exactly like four placements pointing one way.
 *
 * This module prints the whole argument. For a topic it evaluates EVERY rule
 * the engine has that applies, sorts each into:
 *
 *   for      — the rule's own verdict is that it supports the topic
 *   against  — the rule's own verdict is that it cautions against it
 *   context  — a true, citable fact that does not cut either way
 *
 * Then it does three things no reading in this market does:
 *
 *   1. It states the strongest case AGAINST the reading in full, with its
 *      citation — the dissent, not a softened "however" sentence.
 *   2. It compares the wider ledger with the verdict the reading actually
 *      printed and says so out loud when they disagree. The printed verdict is
 *      the four strongest rules; the ledger is all of them, and the two are
 *      allowed to differ. Hiding that would undo the point of the app.
 *   3. It MEASURES whether the reading survives the birth-time error the
 *      profile itself declares: each rule is re-evaluated at every ascendant
 *      the stated accuracy admits, and the card reports which rules hold, which
 *      are lost and which would have appeared instead. Nothing here is a claim
 *      about fragility — it is the same rule evaluator, run again.
 *
 * Two limits are printed rather than papered over: the weights are the
 * engine's own rule strengths (not probabilities), and the fragility scan moves
 * only the ascendant — the Moon's degree shifts with the birth minute too,
 * which the sensitivity card measures separately.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const V = isNode ? require('./vedic.js') : root.SatyaVedic;
  const S = isNode ? require('./sensitivity.js') : root.SatyaSensitivity;
  const Y = isNode ? require('./yogas.js') : root.SatyaYogas;
  const api = factory(E, V, S, Y);
  if (isNode) module.exports = api;
  else root.SatyaArgument = api;
})(typeof self !== 'undefined' ? self : this, function (E, V, S, Y) {
  'use strict';

  const round2 = n => Math.round(Number(n) * 100) / 100;
  const sum = rows => round2(rows.reduce((s, r) => s + r.weight, 0));

  /**
   * Which side a fired rule falls on.
   *
   * Explicit beats implicit: a rule that returned `favourable: true/false`
   * knows its own verdict, and so does one flagged `caution`. Only when the
   * rule says neither does its declared `stance` decide, and a rule that
   * declares nothing is context — a fact worth printing that is not evidence.
   */
  function stanceOf(res, rule) {
    if (res && res.favourable === false) return 'against';
    if (res && res.favourable === true) return 'for';
    if (res && res.caution === true) return 'against';
    if (rule && rule.stance === 'against') return 'against';
    if (rule && rule.stance === 'for') return 'for';
    return 'context';
  }

  /** Every rule the reading engine would consider for this topic, with its side. */
  function ledger(chart, topic, nowMs) {
    const key = V.TOPICS[topic] ? topic : 'career';
    const at = typeof nowMs === 'number' ? nowMs : Date.now();
    const dasha = chart && chart.dasha ? E.dashaAt(chart.dasha, at) : null;
    const rows = [];
    if (!chart || !chart.byName) return { key, at, dasha: null, rows };
    for (const rule of V.RULES) {
      const scope = rule.tags.includes(key) ? 'topic' : (rule.tags.includes('general') ? 'general' : null);
      if (!scope) continue;
      let res = null;
      try { res = rule.eval(chart, key, dasha); } catch (err) { res = null; }
      if (!res) continue;
      rows.push({
        id: rule.id,
        title: rule.title,
        scope,
        side: stanceOf(res, rule),
        // the printed weight is rounded for the eye; the ordering below uses the
        // raw number, so the ledger’s top four are the same four the reading
        // chose (rounding first would silently re-order near-ties)
        raw: Number(res.strength),
        weight: round2(res.strength),
        fact: res.fact,
        statement: res.statement
      });
    }
    // strongest first, then by id so the order never depends on object key order
    rows.sort((a, b) => (b.raw - a.raw) || a.id.localeCompare(b.id));
    return { key, at, dasha, rows };
  }

  /**
   * Re-evaluate each matched rule at every ascendant the profile's own stated
   * accuracy admits. The Moon is not re-derived here: that is the sensitivity
   * card's job, and doing half of it silently would be worse than not doing it.
   */
  function fragility(rows, chart, key, at, profile) {
    // An explicitly supplied profile wins, so the scan can be run for a
    // hypothetical accuracy; the chart's own profile is only the fallback. The
    // app supplies `chart.profile || state.profile` for exactly that reason —
    // when it falls back to the sample chart, the Lagnas that matter are the
    // ones that chart was drawn from, not the profile still on screen.
    const prof = profile || (chart && chart.profile) || {};
    const win = S.lagnaWindow(prof);
    const n = win.signs.length;
    const minutes = win.minutes;
    if (n <= 1) {
      return {
        checked: false, minutes, lagnas: n, holds: rows.length,
        rules: rows.map(r => ({ id: r.id, side: r.side, holdsIn: 1, oppositeIn: 0, of: 1, verdict: 'holds' })),
        lost: [], appears: [], line: win.certain
          ? 'Your birth time is recorded as exact, so there is no window to scan. Every rule here rests on the clock being right — that is the one assumption this card cannot check for you.'
          : 'The stated accuracy admits a single ascendant, so the Lagna axis is settled; the Moon’s degree still moves with the minute, which the birth-time sensitivity card measures.'
      };
    }
    const dasha = chart && chart.dasha ? E.dashaAt(chart.dasha, at) : null;
    const rules = rows.map(r => {
      const rule = V.RULES.find(x => x.id === r.id);
      let holds = 0, opposite = 0;
      for (const L of win.signs) {
        let res = null;
        try { res = rule.eval(Y.chartWithLagna(chart, L), key, dasha); } catch (err) { res = null; }
        if (!res) continue;
        if (stanceOf(res, rule) === r.side) holds++; else opposite++;
      }
      return {
        id: r.id, side: r.side, holdsIn: holds, oppositeIn: opposite, of: n,
        verdict: holds === n ? 'holds' : holds === 0 ? 'lost' : 'partial'
      };
    });
    // rules that do not fire on the printed chart but would fire on another
    // admitted ascendant: the reading you are NOT being shown, counted.
    const shown = new Set(rows.map(r => r.id));
    const appears = [];
    for (const rule of V.RULES) {
      const scope = rule.tags.includes(key) ? 'topic' : (rule.tags.includes('general') ? 'general' : null);
      if (!scope || shown.has(rule.id)) continue;
      let fires = 0, side = null;
      for (const L of win.signs) {
        let res = null;
        try { res = rule.eval(Y.chartWithLagna(chart, L), key, dasha); } catch (err) { res = null; }
        if (!res) continue;
        fires++;
        side = stanceOf(res, rule);
      }
      if (fires) appears.push({ id: rule.id, title: rule.title, side, firesIn: fires, of: n });
    }
    appears.sort((a, b) => (b.firesIn - a.firesIn) || a.id.localeCompare(b.id));

    const lost = rules.filter(r => r.verdict === 'lost');
    const partial = rules.filter(r => r.verdict === 'partial');
    const windowText = minutes == null ? 'with the birth hour unknown' : `within ±${minutes} min of the clock`;
    let line;
    if (!lost.length && !partial.length && !appears.length) {
      line = `All ${rules.length} of these rules fire on every one of the ${n} ascendants ${windowText} admits. The reading does not depend on the birth minute.`;
    } else if (!lost.length && !partial.length) {
      line = `Every rule shown survives all ${n} ascendants ${windowText} admits — but ${appears.length} other rule${appears.length === 1 ? '' : 's'} would have applied on a different ascendant, so the evidence could have looked different without the verdict changing.`;
    } else {
      const lostIds = [...lost, ...partial].map(r => r.id).join(', ');
      line = `${windowText === 'with the birth hour unknown' ? 'With the birth hour unknown' : `Within ±${minutes} min`}, `
        + `${lost.length + partial.length} of ${rules.length} rules are not guaranteed (${lostIds})`
        + (appears.length
          ? `, and ${appears.length} rule${appears.length === 1 ? ' that does' : 's that do'} not fire now would come into play.`
          : '.');
    }
    return { checked: true, minutes, lagnas: n, holds: rules.filter(r => r.verdict === 'holds').length, rules, lost, appears, line };
  }

  /**
   * The full argument for one topic at one instant.
   *
   * @param {object} chart   buildChart output
   * @param {string} topic   key of V.TOPICS
   * @param {number} [nowMs] the instant the reading was generated for
   * @param {object} [profile] defaults to the chart's own profile
   */
  function analyse(chart, topic, nowMs, profile) {
    const led = ledger(chart, topic, nowMs);
    const at = led.at, key = led.key;
    const rows = led.rows;

    const support = rows.filter(r => r.side === 'for');
    const oppose = rows.filter(r => r.side === 'against');
    const context = rows.filter(r => r.side === 'context');
    const forWeight = sum(support);
    const againstWeight = sum(oppose);
    const weighed = round2(forWeight + againstWeight);
    const balance = weighed > 0 ? Math.round((forWeight / weighed) * 1000) / 10 : 50;

    // The verdict is the READING's, not this module's: it is asked rather than
    // recomputed, so the two can never drift apart in a later refactor.
    let verdict = 'No rule matched', confidence = 'Low';
    try {
      const reading = V.interpret(chart, key, '', at);
      verdict = reading.orientation;
      confidence = reading.confidence;
    } catch (err) { /* leave the neutral defaults */ }

    // What the wider ledger, weighed on its own, would say instead.
    const ledgerVerdict = weighed === 0 ? 'No evidence either way'
      : forWeight > againstWeight * 1.15 ? 'Supportive'
        : againstWeight > forWeight * 1.15 ? 'A period to consolidate'
          : 'Mixed — effort matters';
    const tension = rows.length > 0 && ledgerVerdict !== verdict;

    const topFour = rows.slice(0, 4).map(r => r.id);
    const dissent = oppose.length
      ? Object.assign({ present: true }, oppose[0])
      : { present: false };
    const dissentLine = dissent.present
      ? `The strongest rule against this reading is ${dissent.id} (${dissent.title}), at weight ${dissent.weight}: ${dissent.statement}`
      : rows.length
        ? `No rule in the engine argues the other way for this topic. That is a fact about the engine’s coverage, not proof that the chart agrees — ${rows.length} rule${rows.length === 1 ? '' : 's'} fired and every one of them points the same way.`
        : 'No rule matched this chart for this topic, so there is nothing to argue either way.';

    const contextLine = context.length
      ? `${context.length} more rule${context.length === 1 ? '' : 's'} fired but ${context.length === 1 ? 'is' : 'are'} printed as context rather than evidence: ${context.map(r => r.id).join(', ')}.`
      : '';

    const fragile = rows.length ? fragility(rows, chart, key, at, profile)
      : { checked: false, minutes: null, lagnas: 0, rules: [], lost: [], appears: [], line: 'Nothing to test: no rule fired.' };

    const core = {
      t: key,
      rows: rows.map(r => [r.id, r.side, r.weight]),
      b: balance,
      v: verdict,
      d: dissent.present ? dissent.id : null,
      f: fragile.rules.map(r => [r.id, r.holdsIn, r.of])
    };

    return {
      topic: key,
      topicLabel: V.TOPICS[key] ? V.TOPICS[key].label : key,
      at: new Date(at).toISOString(),
      rows, support, oppose, context,
      forWeight, againstWeight, balance,
      verdict, confidence, ledgerVerdict, tension,
      topFour, dissent, dissentLine, contextLine,
      fragility: fragile,
      empty: rows.length === 0,
      note: 'The verdict above is the reading’s own, taken from its four strongest rules. This ledger is every rule the engine matched, and the weights are its rule strengths — not probabilities.',
      determinismHash: V.shortHash(JSON.stringify(core))
    };
  }

  return { analyse, ledger, stanceOf };
});
