/**
 * दोनों पक्ष (argument): the ledger behind a reading.
 *
 * The point of this module is that a reading must show the evidence that argues
 * AGAINST it, and must say what would have to be true for the reading to come
 * out differently. Both of those are easy to fake with prose, so every claim it
 * makes here is re-derived independently:
 *
 *   - a rule counted as "for" may not be one whose own evaluation cautions,
 *   - the verdict printed may not drift from the verdict the reading prints,
 *   - a rule reported as surviving the birth-time window must actually fire at
 *     every ascendant in that window,
 *   - and a reading with no dissent must SAY there is none rather than invent an
 *     objection to look balanced.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const V = require('../www/js/vedic.js');
const A = require('../www/js/argument.js');
const S = require('../www/js/sensitivity.js');
const Y = require('../www/js/yogas.js');

const BASE = {
  name: 'Sample', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};
const AT = Date.UTC(2027, 0, 2);
const chart = E.buildChart(BASE);
const TOPICS = Object.keys(V.TOPICS);

/** A spread of charts, so a claim that only holds for one birth is caught. */
function charts(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const day = 2 + i * 3;
    const hour = (i * 5) % 24;
    out.push({
      profile: Object.assign({}, BASE, {
        birthDateTime: `19${90 + (i % 9)}-${String(1 + (i % 12)).padStart(2, '0')}-${String(day % 28 + 1).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`
      }),
      chart: null
    });
  }
  for (const c of out) c.chart = E.buildChart(c.profile);
  return out;
}
const SAMPLE = charts(14);

test('argument: every row is a real rule, tagged for this topic, cited exactly once', () => {
  for (const topic of TOPICS) {
    const a = A.analyse(chart, topic, AT, BASE);
    const ids = a.rows.map(r => r.id);
    assert.equal(new Set(ids).size, ids.length, topic + ': no rule is listed twice');
    for (const r of a.rows) {
      const rule = V.RULES.find(x => x.id === r.id);
      assert.ok(rule, topic + ': ' + r.id + ' is a rule the engine has');
      assert.ok(rule.tags.includes(topic) || rule.tags.includes('general'),
        topic + ': ' + r.id + ' really applies to this topic');
      assert.ok(['for', 'against', 'context'].includes(r.side), 'valid side');
      assert.ok(r.weight > 0 && r.weight <= 2, 'the weight is the rule’s own strength');
      assert.ok(r.fact && r.statement, 'a fact and a statement are printed');
    }
  }
});

test('argument: a rule is never counted as support when its own answer cautions', () => {
  // The failure this catches is the one every astrology app makes: keep the
  // flattering half of the chart, drop the rest. Re-evaluate every "for" row
  // against the rule it came from.
  for (const c of SAMPLE) {
    for (const topic of TOPICS) {
      const a = A.analyse(c.chart, topic, AT, c.profile);
      const dasha = E.dashaAt(c.chart.dasha, AT);
      for (const r of a.support) {
        const rule = V.RULES.find(x => x.id === r.id);
        const res = rule.eval(c.chart, topic, dasha);
        assert.ok(res, r.id + ' still fires');
        assert.notEqual(res.favourable, false, r.id + ' is not opposed to its own topic');
        assert.notEqual(res.caution, true, r.id + ' does not carry a caution flag');
      }
    }
  }
});

test('argument: the dissent is the strongest opposing rule, in full', () => {
  let withDissent = 0, without = 0;
  for (const c of SAMPLE) {
    for (const topic of TOPICS) {
      const a = A.analyse(c.chart, topic, AT, c.profile);
      if (a.oppose.length) {
        withDissent++;
        assert.equal(a.dissent.present, true, topic + ': dissent present when a rule opposes');
        assert.equal(a.dissent.id, a.oppose[0].id, 'the dissent is the strongest objection');
        const strongest = Math.max(...a.oppose.map(r => r.weight));
        assert.equal(a.dissent.weight, strongest, 'nothing stronger was left out');
        assert.match(a.dissentLine, new RegExp(a.dissent.id.replace(/\./g, '\\.')),
          'the dissent line names its citation');
        assert.ok(a.dissentLine.endsWith(a.dissent.statement), 'the objection is quoted, not paraphrased');
      } else {
        without++;
        assert.equal(a.dissent.present, false);
        assert.match(a.dissentLine, /No rule in the engine argues the other way/,
          'an unopposed reading says so instead of inventing an objection');
        assert.match(a.dissentLine, /coverage/, 'and does not oversell the silence');
      }
    }
  }
  assert.ok(withDissent > 0, 'the sample exercises the dissent branch');
  assert.ok(without > 0, 'and the no-dissent branch');
});

test('argument: the verdict is the reading’s verdict, not a second opinion', () => {
  for (const c of SAMPLE) {
    for (const topic of TOPICS) {
      const a = A.analyse(c.chart, topic, AT, c.profile);
      const reading = V.interpret(c.chart, topic, '', AT);
      assert.equal(a.verdict, reading.orientation, topic + ': one verdict, asked for not recomputed');
      assert.equal(a.confidence, reading.confidence);
      // and the four rules it names are the four the reading actually cites
      // (the reading appends one dasha-window claim after them, so it is not
      // part of the four the verdict was counted from)
      const cited = reading.claims
        .filter(cl => !String(cl.id).includes('-window-'))
        .slice(0, 4)
        .map(cl => cl.evidence[0].ruleId);
      assert.deepEqual(a.topFour, cited, topic + ': the ledger knows which four the verdict used');
    }
  }
});

test('argument: the wider ledger is allowed to disagree with the verdict — and says so', () => {
  for (const c of SAMPLE) {
    for (const topic of TOPICS) {
      const a = A.analyse(c.chart, topic, AT, c.profile);
      const disagreement = a.ledgerVerdict !== a.verdict;
      assert.equal(a.tension, disagreement && !a.empty,
        topic + ': the tension flag is exactly "the weighed ledger says something else"');
      // the arithmetic the card prints must add up
      const forW = Math.round(a.support.reduce((s, r) => s + r.weight, 0) * 100) / 100;
      const againstW = Math.round(a.oppose.reduce((s, r) => s + r.weight, 0) * 100) / 100;
      assert.equal(a.forWeight, forW, 'for-weight is the sum of its rules');
      assert.equal(a.againstWeight, againstW, 'against-weight is the sum of its rules');
      const weightless = forW + againstW === 0;
      assert.equal(a.balance, weightless ? 50 : Math.round((forW / (forW + againstW)) * 1000) / 10,
        'the balance bar is the two sums, not a feeling');
      assert.ok(a.rows.length === a.support.length + a.oppose.length + a.context.length,
        'every fired rule is in exactly one bucket');
    }
  }
});

test('argument: an exact birth time is reported as untested rather than as safe', () => {
  const a = A.analyse(chart, 'career', AT, BASE);
  assert.equal(a.fragility.checked, false);
  assert.equal(a.fragility.minutes, 0);
  assert.match(a.fragility.line, /clock being right/, 'it names the assumption it cannot check');
});

test('argument: survival across the birth-time window is measured, not asserted', () => {
  const unknown = Object.assign({}, BASE, { birthTimeCertainty: 'Unknown' });
  const win = S.lagnaWindow(unknown);
  assert.equal(win.signs.length, 12, 'an unknown hour leaves every ascendant open');
  const dasha = E.dashaAt(chart.dasha, AT);

  for (const topic of TOPICS) {
    const a = A.analyse(chart, topic, AT, unknown);
    assert.equal(a.fragility.checked, true);
    assert.equal(a.fragility.lagnas, 12);
    assert.equal(a.fragility.rules.length, a.rows.length, 'every rule gets a survival verdict');
    for (const r of a.fragility.rules) {
      const row = a.rows.find(x => x.id === r.id);
      const rule = V.RULES.find(x => x.id === r.id);
      // independently count the ascendants where this rule still lands on the
      // same side — the number the card prints has to be that count
      let holds = 0;
      for (const L of win.signs) {
        const res = rule.eval(Y.chartWithLagna(chart, L), topic, dasha);
        if (res && A.stanceOf(res, rule) === row.side) holds++;
      }
      assert.equal(r.holdsIn, holds, topic + '/' + r.id + ': printed survival equals the recount');
      assert.equal(r.verdict, holds === 12 ? 'holds' : holds === 0 ? 'lost' : 'partial');
    }
    // a "lost" rule must genuinely not fire on the chart we are reading from
    for (const lost of a.fragility.lost) {
      const rule = V.RULES.find(x => x.id === lost.id);
      const res = rule.eval(chart, topic, dasha);
      assert.ok(!res, topic + '/' + lost.id + ' is lost precisely because it does not fire here');
    }
    if (a.rows.length) assert.ok(a.fragility.line.length > 40, 'the card explains itself');
  }
});

test('argument: rules that would have applied on another ascendant are counted too', () => {
  const unknown = Object.assign({}, BASE, { birthTimeCertainty: 'Unknown' });
  const a = A.analyse(chart, 'career', AT, unknown);
  const shown = new Set(a.rows.map(r => r.id));
  for (const extra of a.fragility.appears) {
    assert.ok(!shown.has(extra.id), extra.id + ' is not already in the ledger');
    assert.ok(extra.firesIn > 0 && extra.firesIn <= 12);
  }
  assert.ok(a.fragility.appears.length > 0, 'this chart’s career reading is ascendant-sensitive');
  assert.match(a.fragility.line, /would come into play|would have applied/);
});

test('argument: the same instant gives the same ledger, and a different topic does not', () => {
  const a = A.analyse(chart, 'marriage', AT, BASE);
  const b = A.analyse(chart, 'marriage', AT, BASE);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
  assert.notEqual(a.determinismHash, A.analyse(chart, 'finance', AT, BASE).determinismHash);
});

test('argument: an unreadable chart degrades to "no rule matched" instead of throwing', () => {
  const a = A.analyse({}, 'career', AT, BASE);
  assert.equal(a.empty, true);
  assert.deepEqual(a.rows, []);
  assert.equal(a.balance, 50);
  assert.equal(a.verdict, 'No rule matched', 'no evidence, no verdict — not "consolidate"');
  assert.match(a.dissentLine, /nothing to argue/);
  assert.equal(a.fragility.checked, false);
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
});
