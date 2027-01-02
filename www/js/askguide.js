/* Satya · प्रश्न पथ · Ask in your own words — a deterministic question router (UMD, pure)
 *
 * Every incumbent chat asks you to type freely and then bills you by the
 * minute while a persona invents prose. Satya will never invent prose — but
 * it can do the honest half of conversational UX: understand what you asked,
 * route it to the right classical houses, and say out loud how it understood
 * you ("Read as Career — you said “promotion”, “job switch”; this is a timing
 * question") before the rule engine answers with receipts.
 *
 * This module is pure keyword scoring over a fixed, printed lexicon. The
 * same question always routes the same way (hash-pinned in tests), ties break
 * by a fixed topic order, and an unclear question routes nowhere — the UI
 * then asks you to pick a topic instead of guessing. English, Hindi and
 * Odia-adjacent transliteration plus Devanagari terms are covered because
 * that is how the app's users actually type.
 *
 * It can never change what the reading says: vedic.js still decides every
 * claim. Routing only chooses which of its five topics runs, and the reading
 * you get back is byte-identical to picking that topic by hand.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaAskGuide = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Fixed tie-break order: on equal scores the earlier topic wins, always.
  const TOPIC_ORDER = ['marriage', 'career', 'finance', 'home', 'wellbeing'];

  const TOPIC_LABELS = {
    career: 'Career & vocation',
    marriage: 'Marriage & partnerships',
    finance: 'Money & stability',
    home: 'Home & property',
    wellbeing: 'Mind & wellbeing'
  };

  // [phrase, weight] — phrases outrank single words so "job switch" beats a
  // stray "change" elsewhere in the sentence.
  const LEXICON = {
    career: [
      ['job switch', 4], ['change jobs', 4], ['promotion', 3], ['job', 2], ['career', 3],
      ['work', 1], ['boss', 2], ['interview', 2], ['business', 2], ['startup', 2],
      ['retire', 2], ['transfer', 2], ['workplace', 2], ['colleague', 1], ['education', 1],
      ['study', 1], ['exam', 2], ['naukri', 3], ['naukari', 3], ['kaam', 2], ['vyapaar', 2],
      ['vyavasaya', 3], ['नौकरी', 3], ['करियर', 3], ['रोजगार', 3], ['रोज़गार', 3], ['पदोन्नति', 3]
    ],
    marriage: [
      ['marriage', 3], ['married', 3], ['wedding', 3], ['manglik', 3], ['spouse', 3],
      ['husband', 2], ['wife', 2], ['partner', 2], ['relationship', 2], ['love', 2],
      ['engaged', 2], ['engagement', 2], ['shaadi', 3], ['vivaah', 3], ['vivah', 3],
      ['shadi', 3], ['dulha', 2], ['dulhan', 2], ['प्रेम', 2], ['शादी', 3], ['विवाह', 3],
      ['पति', 2], ['पत्नी', 2], ['साथी', 1]
    ],
    finance: [
      ['investment', 3], ['invest', 2], ['income', 3], ['salary', 3], ['money', 2],
      ['wealth', 3], ['loan', 3], ['debt', 3], ['stock', 2], ['shares', 2], ['profit', 2],
      ['loss', 2], ['payment', 2], ['finance', 3], ['financial', 2], ['rich', 1],
      ['paisa', 3], ['paisaa', 3], ['dhan', 2], ['rin', 2], ['karz', 3], ['udhaar', 2],
      ['कमाई', 3], ['धन', 2], ['पैसा', 3], ['कर्ज', 3], ['ऋण', 2], ['निवेश', 3]
    ],
    home: [
      ['property', 3], ['own a home', 4], ['house', 2], ['land', 2], ['rent', 2],
      ['move', 2], ['moving', 2], ['relocate', 3], ['shift', 1], ['family', 2],
      ['mother', 1], ['father', 1], ['parents', 1], ['children', 2], ['child', 1],
      ['ghar', 3], ['makaan', 3], ['makan', 3], ['zameen', 3], ['parivaar', 3], ['parivar', 3],
      ['घर', 3], ['मकान', 3], ['जमीन', 3], ['परिवार', 3], ['माता', 1], ['पिता', 1], ['संतान', 2]
    ],
    wellbeing: [
      ['health', 3], ['mental', 2], ['mind', 2], ['stress', 3], ['anxiety', 3],
      ['sleep', 2], ['depress', 3], ['peace', 1], ['calm', 1], ['tired', 1],
      ['sehat', 3], ['neend', 2], ['tanav', 3], ['dimaag', 2], ['mann', 1],
      ['स्वास्थ्य', 3], ['मन', 1], ['नींद', 2], ['तनाव', 3], ['चिंता', 2]
    ]
  };

  const TIMING_RE = /\bwhen\b|\bkab\b|कब|timing|by\s+20\d\d|in\s+20\d\d|next year|this year|اگ:\s*20\d\d/;
  const MOMENT_RE = /\bright now\b|\bthis moment\b|\btoday\b|\babhi\b|\baaj\b|अभी|आज/;
  const DECISION_RE = /\bshould i\b|\bshall i\b|\bis it (a )?good time\b|kya mujhe|क्या मुझे|करूँ|karun|karoon/;

  function normalize(q) {
    return String(q == null ? '' : q).toLowerCase().replace(/[?.,!;:'"()\[\]{}<>]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /**
   * Route a free-text question to a vedic.js topic.
   * @param {string} question
   * @param {object} [opts] {birthTimeCertainty} — only used to suggest Prashna
   *   for moment-questions when the birth time is not settled.
   * @returns {{topic:string|null, topicLabel:string, confidence:string,
   *   timing:boolean, moment:boolean, decision:boolean, year:number|null,
   *   matchedTerms:string[], alternatives:string[], suggestPrashna:boolean,
   *   hash:string}}
   */
  function classify(question, opts) {
    const text = normalize(question);
    const o = opts || {};
    const scores = {};
    const hits = {};
    for (const topic of TOPIC_ORDER) {
      let score = 0;
      const found = [];
      const padded = ' ' + text + ' ';
      for (const [phrase, weight] of LEXICON[topic]) {
        const needle = normalize(phrase);
        // Phrases match as substrings; single words only on word boundaries
        // (the padded scan), so "work" cannot fire inside "network".
        const idx = needle.includes(' ') ? padded.indexOf(needle) : padded.indexOf(' ' + needle + ' ');
        if (idx >= 0) { score += weight; found.push(phrase); }
      }
      scores[topic] = score;
      hits[topic] = found;
    }
    const ranked = TOPIC_ORDER.map(t => ({ topic: t, score: scores[t] }))
      .sort((a, b) => (b.score - a.score) || (TOPIC_ORDER.indexOf(a.topic) - TOPIC_ORDER.indexOf(b.topic)));
    const top = ranked[0];
    const second = ranked[1] || { score: 0 };
    const yearMatch = text.match(/\b(20\d\d)\b/);
    const timing = TIMING_RE.test(text) || !!yearMatch;
    const moment = MOMENT_RE.test(text);
    const decision = DECISION_RE.test(text);
    const topic = top.score > 0 ? top.topic : null;
    const confidence = !topic ? 'unclear'
      : (top.score >= 3 && top.score > second.score ? 'clear' : 'leaning');
    return {
      topic,
      topicLabel: topic ? TOPIC_LABELS[topic] : '',
      confidence,
      timing,
      moment,
      decision,
      year: yearMatch ? Number(yearMatch[1]) : null,
      matchedTerms: topic ? hits[topic] : [],
      alternatives: ranked.filter(r => r.score > 0 && r.topic !== topic).map(r => r.topic),
      suggestPrashna: moment && o.birthTimeCertainty && o.birthTimeCertainty !== 'Exact',
      hash: hash(JSON.stringify({ q: text, t: topic, s: top.score }))
    };
  }

  /** One honest sentence saying how the question was understood. */
  function explain(result) {
    if (!result || !result.topic) {
      return 'Satya could not tell which area this is about, so it will not guess — pick a topic below and the reading will use that.';
    }
    const terms = (result.matchedTerms || []).slice(0, 3).join('”, “');
    let s = `Read as ${result.topicLabel} — you said “${terms}”.`;
    if (result.timing) s += result.year
      ? ` This is a timing question about ${result.year}, so the reading will name its dated dasha window${result.year ? ' and you can check it against that year' : ''}.`
      : ' This is a timing question, so the reading will name its dated dasha window.';
    if (result.decision) s += ' It is phrased as a decision: the reading will show the placements that support each side rather than a yes/no verdict.';
    if (result.moment) s += ' You asked about this moment — Prashna (the chart of the asking minute) is the classical tool for that, linked below.';
    s += ' Tap another topic to override — the engine itself is unchanged either way.';
    return s;
  }

  const FOLLOW_UPS = {
    career: ['When is my next career shift?', 'Should I change jobs this year?', 'What does my 10th house say?'],
    marriage: ['When might marriage happen?', 'What does my 7th house say?', 'Is my chart Manglik?'],
    finance: ['Will my income grow?', 'What does my 2nd house say?', 'Is this a good time to invest?'],
    home: ['Will I own a home?', 'What does my 4th house say?', 'When should I move?'],
    wellbeing: ['How is my mind right now?', 'What does my 1st house say?', 'What helps my sleep?']
  };

  function followUps(topic) {
    return (FOLLOW_UPS[topic] || FOLLOW_UPS.career).slice();
  }

  return { classify, explain, followUps, normalize, hash, TOPIC_ORDER, TOPIC_LABELS, LEXICON };
});
