/* Satya · प्रश्न मार्ग · what the app understood from your words (UMD, pure)
 *
 * Until now the question box was a label: whatever you typed went into the
 * ledger entry and the engine read whichever topic you had tapped. That is a
 * quiet lie of omission — a person who types "when will I marry" and gets the
 * career reading has been ignored, not served.
 *
 * So the question is read, by rules, and the reading says which rules matched:
 *
 *   - a topic word (in any of the six interface languages) routes the reading,
 *   - a named house ("my 7th house") routes it too, through the same house map
 *     the reading engine uses,
 *   - a named technique points at the screen that actually computes it,
 *   - and a question whose words match nothing KEEPS the topic you chose and
 *     says so, rather than guessing and pretending the guess was yours.
 *
 * There is no model here and no hidden intent classifier: the lexicon below is
 * the whole of what the app understands, which is why the app can print it.
 * When the engine cannot answer the question in the form it was asked — yes/no,
 * a date, a lottery number — it says that instead of manufacturing a verdict.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const V = isNode ? require('./vedic.js') : root.SatyaVedic;
  const api = factory(V);
  if (isNode) module.exports = api;
  else root.SatyaQuestion = api;
})(typeof self !== 'undefined' ? self : this, function (V) {
  'use strict';

  /* Topic vocabulary, in the six languages the interface ships. Deliberately
   * short: a word belongs here only if it names the topic unambiguously, so
   * "money" routes to finance but "rich" does not (it could be either a hope or
   * a compliment). The house number map below carries the rest. */
  const LEXICON = {
    career: [
      'career', 'job', 'work', 'profession', 'promotion', 'business', 'employment', 'office', 'boss', 'interview', 'salary hike',
      'नौकरी', 'काम', 'करियर', 'व्यवसाय', 'प्रमोशन', 'नौकरी बदलूं',
      'ଚାକିରି', 'କାର୍ଯ୍ୟ', 'ବ୍ୟବସାୟ',
      'চাকরি', 'কর্ম', 'ব্যবসা',
      'வேலை', 'தொழில்', 'வியாபாரம்',
      'ఉద్యోగం', 'పని', 'వ్యాపారం'
    ],
    marriage: [
      'marriage', 'marry', 'married', 'wedding', 'spouse', 'partner', 'husband', 'wife', 'relationship', 'love', 'engagement', 'divorce',
      'शादी', 'विवाह', 'रिश्ता', 'जीवनसाथी', 'पति', 'पत्नी', 'प्रेम',
      'ବିବାହ', 'ସମ୍ପର୍କ', 'ପ୍ରେମ',
      'বিয়ে', 'সম্পর্ক', 'প্রেম',
      'திருமணம்', 'காதல்', 'துணை',
      'పెళ్లి', 'ప్రేమ', 'జీవిత భాగస్వామి'
    ],
    finance: [
      'money', 'income', 'finance', 'financial', 'salary', 'wealth', 'loan', 'debt', 'invest', 'investment', 'savings', 'earn', 'cash', 'property',
      'पैसा', 'धन', 'आय', 'वेतन', 'कर्ज़', 'कर्ज', 'निवेश', 'बचत', 'संपत्ति',
      'ଟଙ୍କା', 'ଧନ', 'ଆୟ', 'ଋଣ', 'ବିନିଯୋଗ',
      'টাকা', 'ধন', 'আয়', 'ঋণ', 'বিনিয়োগ',
      'பணம்', 'வருமானம்', 'கடன்', 'முதலீடு',
      'డబ్బు', 'ఆదాయం', 'అప్పు', 'పెట్టుబడి'
    ],
    home: [
      'home', 'house', 'property', 'flat', 'land', 'family', 'mother', 'vehicle', 'car', 'settle', 'abroad',
      'घर', 'मकान', 'संपत्ति', 'जमीन', 'परिवार', 'माँ', 'मां', 'गाड़ी', 'विदेश',
      'ଘର', 'ସମ୍ପତ୍ତି', 'ପରିବାର', 'ମା', 'ଗାଡ଼ି',
      'বাড়ি', 'সম্পত্তি', 'পরিবার', 'মা', 'গাড়ি',
      'வீடு', 'சொத்து', 'குடும்பம்', 'வாகனம்',
      'ఇల్లు', 'ఆస్తి', 'కుటుంబం', 'వాహనం'
    ],
    wellbeing: [
      'mind', 'mental', 'health', 'sleep', 'anxiety', 'stress', 'peace', 'mood', 'depression', 'lonely', 'energy', 'body',
      'मन', 'स्वास्थ्य', 'नींद', 'तनाव', 'शांति', 'चिंता', 'मानसिक',
      'ମନ', 'ସ୍ୱାସ୍ଥ୍ୟ', 'ନିଦ', 'ଚିନ୍ତା', 'ଶାନ୍ତି',
      'মন', 'স্বাস্থ্য', 'ঘুম', 'দুশ্চিন্তা', 'শান্তি',
      'மனம்', 'உடல்நலம்', 'தூக்கம்', 'கவலை',
      'మనసు', 'ఆరోగ్యం', 'నిద్ర', 'ఆందోళన'
    ]
  };

  /* The houses the reading engine already associates with each topic (kept in
   * sync with V.TOPICS by the test, so a change in one cannot silently drift
   * from the other), plus the houses a person is most likely to name. */
  const HOUSE_TOPIC = {
    1: 'wellbeing', 2: 'finance', 4: 'home', 5: 'finance',
    6: 'wellbeing', 7: 'marriage', 10: 'career', 11: 'finance', 12: 'wellbeing'
  };

  /* Techniques a question can name. These do not change the reading's topic —
   * they point at the screen that actually computes the thing asked about. */
  const POINTERS = [
    { id: 'manglik', tab: 'match', topic: 'marriage', label: 'Kuja (Manglik) analysis',
      terms: ['manglik', 'mangal dosh', 'mangal dosha', 'kuja dosha', 'मांगलिक', 'मंगल दोष', 'ମାଙ୍ଗଳିକ'],
      note: 'the Match screen prints both counts — from the Lagna and from the Moon — with the houses each falls in' },
    { id: 'sadesati', tab: 'today', topic: 'wellbeing', label: 'Sade Sati phase',
      terms: ['sade sati', 'sadesati', 'sadhe sati', 'शनि साढ़े साती', 'साढ़े साती'],
      note: 'the transit card on Today names the phase and the sign Saturn is transiting, computed for your Moon' },
    { id: 'dasha', tab: 'more', topic: null, label: 'Vimshottari timeline',
      terms: ['dasha', 'dasa', 'antardasha', 'antar dasha', 'mahadasha', 'दशा', 'अंतर्दशा', 'ଦଶା', 'தசை', 'దశ'],
      note: 'the life timeline in More draws every period to five levels, and the year-ahead list dates the exact contacts' },
    { id: 'matching', tab: 'match', topic: 'marriage', label: 'Ashtakoota matching',
      terms: ['match', 'matching', 'compatibility', 'kundli milan', 'gun milan', 'मिलान', 'गुण मिलान', 'ମିଳନ'],
      note: 'the Match screen prints all eight kootas with the points each one earned' },
    { id: 'muhurat', tab: 'more', topic: 'marriage', label: 'Muhurta windows',
      terms: ['muhurat', 'muhurta', 'shubh muhurat', 'मुहूर्त', 'ମୁହୂର୍ତ୍ତ'],
      note: 'the muhurta search in More computes real clock windows for the next months, with the lagna layer' },
    { id: 'grahan', tab: 'today', topic: null, label: 'Eclipse contacts',
      terms: ['eclipse', 'grahan', 'ग्रहण', 'ଗ୍ରହଣ'],
      note: 'the Grahan card on Today lists every eclipse where you are, with local contact times' },
    { id: 'prashna', tab: 'ask', topic: null, label: 'Prashna (horary) chart',
      terms: ['prashna', 'horary', 'प्रश्न', 'ପ୍ରଶ୍ନ'],
      note: 'if the birth time is unknown, the Prashna chart on this screen is cast for the moment you ask' }
  ];

  const YES_NO = /^(should|shall|can|could|will|would|is|are|am|do|does|did|may|might)\b/i;
  const HOUSE_WORDS = /\b(1st|2nd|3rd|4th|5th|6th|7th|8th|9th|10th|11th|12th|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\b[\s-]*(house|bhava|bhaav|bhav)/i;
  const HOUSE_NUM = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };

  const norm = text => String(text == null ? '' : text).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

  /** Words that route a topic, in the order they were found. */
  function termsByTopic(text) {
    const found = [];
    for (const [topic, words] of Object.entries(LEXICON)) {
      for (const w of words) {
        // Latin words need a boundary ("work" must not fire inside "network");
        // non-Latin scripts are matched as substrings, because they inflect by
        // suffix and a boundary regex over them is not portable.
        const hit = /^[a-z ]+$/.test(w)
          ? new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])').test(text)
          : text.includes(w);
        if (hit) found.push({ word: w, topic });
      }
    }
    return found;
  }

  /** Houses named in the text, with the topic each house belongs to. */
  function housesNamed(text) {
    const out = [];
    const m = HOUSE_WORDS.exec(text);
    if (m) {
      const raw = m[1].toLowerCase();
      const n = Number(raw.replace(/\D/g, '')) || HOUSE_NUM[raw];
      if (n >= 1 && n <= 12) out.push({ house: n, topic: HOUSE_TOPIC[n] || null });
    }
    return out;
  }

  /**
   * Read a question.
   * @param {string} text    what the person typed
   * @param {string} [fallback] the topic already selected on screen
   */
  function route(text, fallback) {
    const raw = String(text == null ? '' : text);
    const t = norm(raw);
    const terms = termsByTopic(t);
    const houses = housesNamed(t);
    const pointers = POINTERS.filter(p => p.terms.some(w =>
      /^[a-z ]+$/.test(w)
        ? new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])').test(t)
        : t.includes(w)));

    // Vote: a named house is the most specific signal, then the topic words.
    // Ties are broken by first appearance so the answer is stable.
    const votes = {};
    const order = [];
    for (const h of houses) if (h.topic) { votes[h.topic] = (votes[h.topic] || 0) + 2; if (!order.includes(h.topic)) order.push(h.topic); }
    for (const w of terms) { votes[w.topic] = (votes[w.topic] || 0) + 1; if (!order.includes(w.topic)) order.push(w.topic); }
    // a named technique is a weak vote for the topic it belongs to (and no vote
    // at all for the ones that belong to no topic), so "is my chart manglik"
    // reads as a partnership question even though "manglik" is not a topic word
    for (const p of pointers) if (p.topic) { votes[p.topic] = (votes[p.topic] || 0) + 1; if (!order.includes(p.topic)) order.push(p.topic); }

    const ranked = order.slice().sort((a, b) => (votes[b] - votes[a]) || order.indexOf(a) - order.indexOf(b));
    const best = ranked[0] || null;
    const runnerUp = ranked[1] || null;
    const fallbackTopic = V.TOPICS[fallback] ? fallback : null;

    // 'clear' = one topic was named; 'weak' = two were, equally, so the app is
    // telling you it is a coin-toss rather than pretending to have decided.
    let topic, confidence, tie = false;
    if (!best) { topic = fallbackTopic || 'career'; confidence = 'none'; }
    else if (runnerUp && votes[best] === votes[runnerUp]) { topic = best; confidence = 'weak'; tie = true; }
    else { topic = best; confidence = 'clear'; }

    const label = V.TOPICS[topic] ? V.TOPICS[topic].label : topic;
    const matched = terms.filter(w => w.topic === topic).map(w => w.word);
    const house = houses.find(h => h.topic === topic) || null;

    let reason;
    if (confidence === 'none') {
      reason = `None of these words is in the app’s vocabulary, so the reading stays on the topic you selected (${label}). Satya would rather keep your choice than guess at a meaning.`;
    } else if (house && matched.length) {
      reason = `Read as ${label} — you named the ${house.house}${suffix(house.house)} house and used “${matched[0]}”.`;
    } else if (house) {
      reason = `Read as ${label} — the ${house.house}${suffix(house.house)} house is the house for this topic in the reading engine’s own map.`;
    } else if (matched.length) {
      const quoted = matched.slice(0, 3).map(w => `“${w}”`).join(', ');
      reason = `Read as ${label} — your words matched ${quoted}.${tie ? ' Another topic matched equally well, so this is a coin-toss between two readings rather than a fact about your question.' : ''}`;
    } else if (pointers.length) {
      reason = `Read as ${label} — you asked about ${pointers.map(p => p.label).join(', ')}.`;
    } else {
      reason = `Read as ${label}.`;
    }

    const yesNo = YES_NO.test(t);
    const notes = [];
    if (yesNo) notes.push('This engine does not answer yes or no. It prints the rules that bear on the area, each with its citation and a checkable date window — the verdict is yours to reach.');
    if (pointers.length) notes.push(...pointers.map(p => `${p.label}: ${p.note}.`));
    if (confidence === 'none' && fallbackTopic) notes.push(`Tip: the five topics at the top of this screen set the reading directly, and the house numbers in the chart are tappable.`);

    const core = { t, topic, confidence, tie, terms: terms.map(w => [w.word, w.topic]), houses: houses.map(h => h.house), p: pointers.map(p => p.id), y: yesNo };
    return {
      text: raw.trim().slice(0, 400),
      topic, topicLabel: label, confidence,
      terms, houses, pointers, yesNo,
      matchedTerms: matched,
      reason, notes,
      understood: confidence !== 'none',
      determinismHash: V.shortHash(JSON.stringify(core))
    };
  }

  function suffix(n) {
    const k = n % 100;
    const s = ['th', 'st', 'nd', 'rd'];
    return s[(k - 20) % 10] || s[k] || s[0];
  }

  return { route, LEXICON, POINTERS, HOUSE_TOPIC };
});
