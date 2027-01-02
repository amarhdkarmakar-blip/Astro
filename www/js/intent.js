/* Satya · प्रश्न-विश्लेषण · Deterministic question router (UMD, pure, offline)
 *
 * The Ask screen used to treat the question box as a label: whatever you typed,
 * the engine read the selected topic chip. This module makes the question
 * itself part of the evidence trail — without an LLM, without variance.
 *
 * It extracts (1) life-area signals from a transparent bilingual lexicon,
 * (2) a dated timeframe anchored to a stated instant, and (3) questions that
 * the classical rule engine cannot honestly answer. Every decision is printed
 * as a receipt: matched terms, ignored words, chosen topic, anchoring date and
 * a stable hash. Same question + same instant → same interpretation, always.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaIntent = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 86400000;
  const TOPIC_LABELS = {
    career: 'Career & vocation',
    marriage: 'Marriage & partnerships',
    finance: 'Money & stability',
    home: 'Home & property',
    wellbeing: 'Mind & wellbeing'
  };

  // Multi-word terms MUST precede single-word terms so "career growth" is not
  // counted twice as "career" + "growth". ASCII words use word boundaries;
  // Indic scripts are matched as substrings (no ASCII \b around Devanagari).
  const LEXICON = [
    { topic: 'career', weight: 3, terms: ['career growth', 'job change', 'new job', 'job offer', 'business venture', 'start a business', 'work life', 'career', 'profession', 'promotion', 'interview', 'business', 'office', 'boss', 'employment', 'udyog', 'नौकरी', 'करियर', 'व्यवसाय', 'काम', 'चाकरी', 'पेशा', 'नोकरी'] },
    { topic: 'finance', weight: 3, terms: ['financial stability', 'money matters', 'pay raise', 'income tax', 'financial', 'money', 'finance', 'salary', 'savings', 'investment', 'invest', 'debt', 'loan', 'wealth', 'profit', 'पैसा', 'धन', 'आय', 'वित्त', 'निवेश', 'ऋण', 'वेतन'] },
    { topic: 'marriage', weight: 3, terms: ['marriage timing', 'get married', 'life partner', 'love life', 'relationship', 'marriage', 'marry', 'spouse', 'partner', 'wedding', 'divorce', ' bf ', ' girlfriend', 'husband', 'wife', 'vivah', 'विवाह', 'शादी', 'पति', 'पत्नी', 'संबंध', 'प्रेम'] },
    { topic: 'home', weight: 3, terms: ['buy a house', 'buy property', 'real estate', 'home loan', 'family home', 'children', 'child', 'pregnancy', 'parents', 'property', 'house', 'home', 'family', 'relocation', 'move house', 'घर', 'संपत्ति', 'परिवार', 'बच्चे', 'संतान', 'माता', 'पिता'] },
    { topic: 'wellbeing', weight: 3, terms: ['mental health', 'mental balance', 'peace of mind', 'stress', 'anxiety', 'depression', 'health', 'wellbeing', 'well-being', 'spiritual', 'meditation', 'energy', 'sleep', ' healing', 'स्वास्थ्य', 'मन', 'तनाव', 'चिंता', 'शांति', 'आध्यात्मिक'] }
  ];

  // Questions with no deterministic chart rule behind them. Refusing clearly is
  // part of the product's honesty, not a failure to be helpful.
  const REFUSALS = [
    { test: /\b(lottery|jackpot|lucky number|winning number|betting|horse race|casino)\b|लॉटरी|जुया/i,
      reason: 'No classical rule in this engine selects lottery numbers or gambling outcomes. Any app claiming to do so is guessing.',
      alternative: 'Try: "What does my chart say about income and financial stability?"' },
    { test: /\b(when will i die|date of death|death date|will i die|my death|who will kill)\b|मृत्यु कब|मरने/i,
      reason: 'Satya does not predict death or lifespan. That is outside both the rule engine and decent practice.',
      alternative: 'If you are in distress, please reach out to a real human helpline. For chart study, try a career or wellbeing question.' },
    { test: /\b(sex of (the |my )?baby|gender of (the |my )?child|boy or girl|will it be a boy|will it be a girl)\b|लड़का या लड़की/i,
      reason: 'A birth chart cannot determine a fetus\'s sex. That is a medical question, not an astrological one.',
      alternative: 'Please consult a qualified medical professional.' },
    { test: /\b(cure for|treatment for|should i stop taking|dosage|medicine for|diagnose|diagnosis|cancer|tumour|tumor)\b|इलाज|दवा/i,
      reason: 'Satya gives no medical advice, diagnosis or treatment guidance.',
      alternative: 'Please consult a qualified doctor. For chart study, try a question about mental balance and resilience.' },
    { test: /\b(what is my (future )?(husband|wife|partner)'?s? name|who exactly will i marry|name of my (spouse|partner))\b|पति का नाम|पत्नी का नाम/i,
      reason: 'No classical technique here can name an individual. Satya will not invent a person to sound authoritative.',
      alternative: 'Try: "What does my chart say about partnerships and marriage timing?"' },
    { test: /\b(legal advice|should i sue|win the case|court verdict|lawsuit)\b|मुकदमा|कानूनी सलाह/i,
      reason: 'Satya gives no legal advice or verdict predictions.',
      alternative: 'Please consult a qualified lawyer.' }
  ];

  const STOPWORDS = new Set(('what does my chart say about the for to of in on at when will should can i me we a an is are be and or with from this that next come coming my future life time year months please tell give me right now current currently good bad best ' +
    'क्या मेरा मेरे मेरी चार्ट बारे में कब कैसे और का की को से इस आगे अगला साल महीने अभी बताइए कृपया').split(/\s+/));

  const TIMEFRAMES = [
    { test: /\b(right now|at this moment|currently|today)\b|अभी|आज/i, key: 'today', label: 'today', days: 1 },
    { test: /\b(tomorrow|कल)\b/i, key: 'tomorrow', label: 'tomorrow', days: 2, offset: 1 },
    { test: /\bthis week\b|इस सप्ताह/i, key: 'week', label: 'this week', days: 7 },
    { test: /\bnext week\b|अगले सप्ताह/i, key: 'next-week', label: 'next week', days: 7, offset: 7 },
    { test: /\bthis month\b|इस महीने/i, key: 'month', label: 'this month', days: 30 },
    { test: /\bnext (\d+) months?\b|अगले (\d+) महीने/i, key: 'next-months', label: 'next N months', months: true },
    { test: /\bnext month\b|अगले महीने/i, key: 'next-month', label: 'next month', days: 30, offset: 30 },
    { test: /\b(next|this|within) (\d+) years?\b|अगले (\d+) साल/i, key: 'years', label: 'next N years', years: true },
    { test: /\bnext year\b|अगले साल/i, key: 'next-year', label: 'next year', days: 365, offset: 365 },
    { test: /\bthis year\b|इस साल/i, key: 'this-year', label: 'this year', days: 365 },
    { test: /\bin (\d{4})\b|साल (\d{4})/i, key: 'calendar-year', label: 'calendar year' },
    { test: /\b(soon|shortly|near future)\b|जल्दी/i, key: 'soon', label: 'the near future', days: 90 }
  ];

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('0000000' + h.toString(16)).slice(-8);
  }
  const iso = ms => new Date(ms).toISOString().slice(0, 10);

  function isAsciiWord(s) { return /^[\x20-\x7e]+$/.test(s); }
  function contains(haystack, term) {
    const t = term.trim();
    if (!t) return false;
    if (isAsciiWord(t)) {
      const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp('(^|\\s)' + escaped + '($|\\s|[,;:.?!])', 'i').test(haystack);
    }
    return haystack.includes(t);
  }

  /** Extract a dated timeframe anchored to `at` (ms), never to wall-clock luck. */
  function timeframeFor(question, at) {
    const now = isFinite(at) ? at : Date.now();
    const q = String(question || '');
    for (const tf of TIMEFRAMES) {
      const m = tf.test.exec(q);
      if (!m) continue;
      let start = now, end, label = tf.label;
      if (tf.key === 'calendar-year') {
        const year = Number(m[1] || m[2]);
        if (year < 1900 || year > 2200) continue;
        start = Date.UTC(year, 0, 1); end = Date.UTC(year, 11, 31);
        label = String(year);
      } else if (tf.months || tf.years) {
        const n = Number(m[1] || m[2] || 1);
        if (!isFinite(n) || n < 1 || n > 100) continue;
        const d = new Date(now);
        end = tf.months ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, d.getUTCDate())
          : Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate());
        label = `${tf.key === 'years' ? 'next' : 'next'} ${n} ${tf.months ? 'month' : 'year'}${n === 1 ? '' : 's'}`;
      } else {
        const offset = (tf.offset || 0) * DAY;
        start = now + offset;
        end = start + tf.days * DAY;
      }
      return { key: tf.key, label, start: iso(start), end: iso(end), anchoredTo: iso(now), explicit: true };
    }
    return {
      key: 'default', label: 'the running dasha window',
      start: iso(now), end: null, anchoredTo: iso(now), explicit: false
    };
  }

  /**
   * Parse a free-text question into a determinate, explainable intent.
   * @param {string} question
   * @param {object} opts { topics: selected chip keys, at: reference ms }
   */
  function parse(question, opts) {
    const o = opts || {};
    const at = isFinite(o.at) ? o.at : Date.now();
    const selected = Array.isArray(o.topics) && o.topics.length ? o.topics : ['career'];
    const q = String(question || '').trim();
    const timeframe = timeframeFor(q, at);

    if (!q) {
      const primary = selected[0];
      return {
        question: '', topics: [...selected], primaryTopic: primary,
        matched: [], ignored: [], timeframe, refused: false, source: 'topic-chip',
        explanation: `No question typed — reading the selected topic chip (${TOPIC_LABELS[primary] || primary}) with the running dasha window.`,
        hash: hash(JSON.stringify({ source: 'topic-chip', topics: selected, anchoredTo: timeframe.anchoredTo }))
      };
    }

    for (const rule of REFUSALS) {
      if (rule.test.test(q)) {
        return {
          question: q, topics: [], primaryTopic: null, matched: [], ignored: [],
          timeframe, refused: true, reason: rule.reason, alternative: rule.alternative,
          source: 'refusal',
          explanation: rule.reason,
          hash: hash(JSON.stringify({ source: 'refusal', question: q, reason: rule.reason }))
        };
      }
    }

    const matched = [];
    const scores = {};
    const consumed = [];
    for (const group of LEXICON) {
      for (const term of group.terms) {
        if (contains(q, term)) {
          scores[group.topic] = (scores[group.topic] || 0) + group.weight + (term.includes(' ') ? 1 : 0);
          matched.push({ term: term.trim(), topic: group.topic, weight: group.weight + (term.includes(' ') ? 1 : 0) });
          consumed.push(term.trim());
        }
      }
    }
    // Highest topic score wins; ties break by lexicon order (deterministic).
    const topics = Object.keys(scores).sort((a, b) => scores[b] - scores[a] || LEXICON.findIndex(g => g.topic === a) - LEXICON.findIndex(g => g.topic === b));
    const primary = topics[0] || selected[0];
    const source = topics.length ? 'question' : 'fallback';

    // Tokens that were not part of any matched term or standard question filler,
    // shown so the user can see what the parser actually ignored.
    const ignored = [...new Set(q.toLowerCase().split(/[^\p{L}\p{N}]+/u)
      .filter(w => w.length > 2 && !/^\d+$/.test(w) && !STOPWORDS.has(w) && !consumed.some(t => t.toLowerCase().includes(w) || w.includes(t.toLowerCase()))))].slice(0, 12);

    const signals = matched.filter(m => m.topic === primary).map(m => `"${m.term}"`);
    const also = topics.slice(1).map(t => TOPIC_LABELS[t] || t);
    const tfText = timeframe.explicit ? `timeframe "${timeframe.label}" (anchored ${timeframe.anchoredTo})` : 'the running dasha window (no dated timeframe in the question)';
    let explanation;
    if (source === 'question') {
      explanation = `Read as ${TOPIC_LABELS[primary] || primary} from ${signals.slice(0, 4).join(', ')}`
        + (topics.length > 1 ? `; also detected ${also.join(', ')} (the reading uses the strongest match)` : '')
        + `; ${tfText}.`;
    } else {
      explanation = `No recognised life-area words in the question${ignored.length ? ' (ignored: ' + ignored.slice(0, 5).join(', ') + ')' : ''}`
        + ` — used the selected topic chip (${TOPIC_LABELS[primary] || primary}); ${tfText}.`;
    }

    return {
      question: q, topics: source === 'question' ? topics : [...selected],
      primaryTopic: primary, matched, ignored, timeframe, refused: false, source,
      explanation,
      hash: hash(JSON.stringify({ source, topics, primary, matched: matched.map(m => m.term), timeframe: timeframe.label, anchoredTo: timeframe.anchoredTo }))
    };
  }

  return { TOPIC_LABELS, LEXICON, REFUSALS, TIMEFRAMES, parse, timeframeFor, contains, hash };
});
