/* Satya · प्रश्न-विश्लेषण · deterministic question understanding (UMD, pure)
 *
 * Every astrology app either ignores the words you type or sends them to an
 * opaque chatbot whose answer changes between runs. Satya does neither.
 *
 * This module reads a free-text question and extracts, without randomness or a
 * network call:
 *   • the topic (with a multilingual keyword table),
 *   • the dated window the question actually asks about (absolute dates,
 *     months, years, relative spans, "by <date>"),
 *   • whether the question is about someone else's chart,
 *   • honest refusals for medical, legal, investment-guarantee and off-topic
 *     questions,
 *   • a stable hash of the parse so the same words always mean the same thing.
 *
 * It then attaches *computed* dated evidence — the dasha running in that window,
 * any dasha transition inside it, and the slow-graha transits at its start —
 * each with a citation and a fact that can be checked against the sky.
 *
 * It never predicts a guaranteed event, never sells a remedy, and never claims
 * certainty the tradition does not have.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const G = isNode ? require('./gochar.js') : root.SatyaGochar;
  const Receipt = isNode ? require('./question-receipt.js') : root.SatyaQuestionReceipt;
  const api = factory(E, G, Receipt);
  if (isNode) module.exports = api;
  else root.SatyaQuestion = api;
})(typeof self !== 'undefined' ? self : this, function (E, G, Receipt) {
  'use strict';

  const DAY = 86400000;
  const MAX_WINDOW_MS = 3 * 365.25 * DAY; // matches the Prediction Ledger's checkable limit
  const MS_YEAR = 365.25 * DAY;

  const TOPIC_KEYWORDS = {
    career: [
      ['career', 4], ['job', 4], ['promotion', 4], ['profession', 4], ['vocation', 4],
      ['work', 2], ['boss', 3], ['business', 3], ['switch', 2], ['raise', 3],
      ['appraisal', 3], ['transfer', 2], ['employment', 4], ['interview', 3],
      ['करियर', 4], ['नौकरी', 4], ['पेशा', 4], ['व्यवसाय', 4], ['प्रमोशन', 4], ['काम', 2],
      ['କ୍ୟାରିୟର', 4], ['ଚାକିରି', 4], ['ବୃତ୍ତି', 4], ['ବ୍ୟବସାୟ', 4], ['ପଦୋନ୍ନତି', 4],
      ['வேலை', 4], ['தொழில்', 4], ['ఉద్యోగం', 4], ['వ్యాపారం', 4], ['কেরিয়ার', 4], ['চাকরি', 4]
    ],
    marriage: [
      ['marriage', 5], ['marry', 5], ['wedding', 5], ['spouse', 4], ['husband', 4],
      ['wife', 4], ['engagement', 4], ['divorce', 4], ['partner', 3], ['relationship', 3],
      ['love', 2], ['manglik', 4], ['match', 2],
      ['विवाह', 5], ['शादी', 5], ['पति', 4], ['पत्नी', 4], ['सगाई', 4], ['रिश्ता', 3], ['मंगलिक', 4],
      ['ବିବାହ', 5], ['ଶାଦୀ', 5], ['ପତି', 4], ['ପତ୍ନୀ', 4], ['ସମ୍ପର୍କ', 3], ['ମଙ୍ଗଳିକ', 4],
      ['திருமணம்', 5], ['பொருத்தம்', 3], ['పెళ్లి', 5], ['దాంపత్యం', 4], ['বিবাহ', 5], ['স্বামী', 4]
    ],
    finance: [
      ['money', 4], ['income', 4], ['salary', 4], ['wealth', 4], ['savings', 4],
      ['finance', 4], ['financial', 4], ['debt', 3], ['loan', 3], ['profit', 3],
      ['invest', 3], ['investment', 3], ['earn', 2], ['cash', 2], ['property income', 3],
      ['धन', 4], ['पैसा', 4], ['आय', 4], ['वित्त', 4], ['बचत', 4], ['कर्ज', 3], ['निवेश', 3],
      ['ଧନ', 4], ['ଟଙ୍କା', 4], ['ଆୟ', 4], ['ବିତ୍ତ', 4], ['ସଞ୍ଚୟ', 4], ['ନିବେଶ', 3],
      ['பணம்', 4], ['வருமானம்', 4], ['డబ్బు', 4], ['ఆదాయం', 4], ['টাকা', 4], ['আয়', 4]
    ],
    home: [
      ['home', 4], ['property', 4], ['buy a house', 5], ['move house', 5], ['moving house', 5],
      ['rent', 3], ['land', 3], ['family', 2], ['parents', 3], ['mother', 3], ['father', 3],
      ['griha', 3], ['housewarming', 4], ['घर', 5], ['संपत्ति', 4], ['परिवार', 3], ['भूमि', 3], ['माता', 3], ['पिता', 3],
      ['ଘର', 5], ['ସମ୍ପତ୍ତି', 4], ['ପରିବାର', 3], ['ଭୂମି', 3], ['ମାତା', 3], ['ପିତା', 3],
      ['வீடு', 5], ['சொத்து', 4], ['ఇల్లు', 5], ['ఆస్తి', 4], ['বাড়ি', 5], ['সম্পত্তি', 4]
    ],
    wellbeing: [
      ['mind', 4], ['mental', 4], ['stress', 4], ['anxiety', 4], ['sleep', 4],
      ['peace', 3], ['resilience', 4], ['wellbeing', 4], ['well-being', 4], ['energy', 2],
      ['मन', 4], ['तनाव', 4], ['नींद', 4], ['चिंता', 4], ['स्वास्थ्य', 3], ['शांति', 3],
      ['ମନ', 4], ['ଚାପ', 4], ['ନିଦ', 4], ['ଚିନ୍ତା', 4], ['ସ୍ୱାସ୍ଥ୍ୟ', 3],
      ['மனம்', 4], ['மன அழுத்தம்', 4], ['తల్లి', 0], ['మనసు', 4], ['మానసిక', 4], ['মন', 4], ['চাপ', 4], ['ঘুম', 4]
    ],
    travel: [
      ['travel', 5], ['relocate', 5], ['relocation', 5], ['move abroad', 5], ['foreign', 4],
      ['abroad', 4], ['journey', 4], ['trip', 3], ['visa', 4], ['migration', 5],
      ['move to', 3], ['shift city', 4], ['यात्रा', 5], ['विदेश', 5], ['प्रवास', 5], ['देशांतर', 5],
      ['ଯାତ୍ରା', 5], ['ବିଦେଶ', 5], ['ପ୍ରବାସ', 5], ['பயணம்', 5], ['வெளிநாடு', 5],
      ['ప్రయాణం', 5], ['విదేశం', 5], ['ভ্রমণ', 5], ['বিদেশ', 5]
    ],
    education: [
      ['study', 5], ['studies', 5], ['exam', 5], ['education', 5], ['degree', 4],
      ['college', 4], ['university', 4], ['admission', 5], ['research', 3], ['course', 3],
      ['पढ़ाई', 5], ['परीक्षा', 5], ['शिक्षा', 5], ['कॉलेज', 4], ['दाखिला', 5],
      ['ପଢ଼ା', 5], ['ପରୀକ୍ଷା', 5], ['ଶିକ୍ଷା', 5], ['ମହାବିଦ୍ୟାଳୟ', 4],
      ['படிப்பு', 5], ['தேர்வு', 5], ['చదువు', 5], ['పరీక్ష', 5], ['পড়াশোনা', 5], ['পরীক্ষা', 5]
    ],
    children: [
      ['child', 5], ['children', 5], ['son', 4], ['daughter', 4], ['baby', 4],
      ['conceive', 5], ['conception', 5], ['offspring', 5], ['बच्चा', 5], ['संतान', 5],
      ['पुत्र', 5], ['पुत्री', 5], ['ପିଲା', 5], ['ସନ୍ତାନ', 5], ['ପୁଅ', 5], ['ଝିଅ', 5],
      ['குழந்தை', 5], ['పిల్లలు', 5], ['সন্তান', 5], ['ছেলে', 4], ['মেয়ে', 4]
    ],
    spirituality: [
      ['spiritual', 4], ['spirituality', 4], ['meditation', 4], ['practice', 3],
      ['purpose', 3], ['religion', 3], ['temple', 3], ['moksha', 4], ['dharma', 3], ['yoga', 2],
      ['आध्यात्म', 4], ['ध्यान', 4], ['भगवान', 3], ['मोक्ष', 4], ['धर्म', 3], ['मंदिर', 3],
      ['ଆଧ୍ୟାତ୍ମିକ', 4], ['ధ్యାନ', 4], ['భగవాన', 3], ['മോക്ഷ', 4], ['धर्म', 3]
    ],
    legal: [
      ['legal', 4], ['lawsuit', 4], ['court', 4], ['case', 2], ['dispute', 3],
      ['verdict', 4], ['sue', 3], ['contract', 2], ['legal advice', 5],
      ['कानून', 4], ['अदालत', 4], ['मुकदमा', 4], ['कानूनी सलाह', 5],
      ['ନିୟମ', 4], ['ଅଦାଲତ', 4], ['ମାମଲା', 4], ['சட்டம்', 4], ['நீதிமன்றம்', 4]
    ],
    siblings: [
      ['sibling', 4], ['brother', 4], ['sister', 4], ['friend', 3], ['friends', 3],
      ['network', 2], ['cousin', 3], ['भाई', 4], ['बहन', 4], ['दोस्त', 3],
      ['ଭାଇ', 4], ['ଭଣି', 4], ['సోదరుడు', 4], ['স্নেহিত', 3]
    ],
    general: [
      ['future', 3], ['destiny', 3], ['life direction', 4], ['overall', 2],
      ['year ahead', 3], ['period', 2], ['watch', 1], ['luck', 2],
      ['भविष्य', 3], ['किस्मत', 3], ['জীবন', 2], ['ଭବିଷ୍ୟ', 3]
    ]
  };

  const CHART_WORDS = ['chart', 'kundli', 'horoscope', 'jyotish', 'vedic', 'astro', 'graha',
    'lagna', 'dasha', 'विवरण', 'कुंडली', 'कुन्डली', 'ज्योतिष', 'ग्रह', 'लग्न', 'दशा',
    'କୁଣ୍ଡଳୀ', 'ଜ୍ୟୋତିଷ', 'ଗ୍ରହ', 'ଲଗ୍ନ', 'ஜாதகம்', 'జాతకం', 'কুণ্ডলী', 'জ্যোতিষ'];

  const MONTHS = {
    january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3,
    may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7, september: 8,
    sep: 8, sept: 8, october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11,
    जनवरी: 0, फरवरी: 1, मार्च: 2, अप्रैल: 3, मई: 4, जून: 5, जुलाई: 6, अगस्त: 7,
    सितंबर: 8, अक्टूबर: 9, नवंबर: 10, दिसंबर: 11,
    जानेवारी: 0, फेब्रुवारी: 1, मार्च: 2, एप्रिल: 3, मे: 4, जून: 5, जुलै: 6, ऑगस्ट: 7,
    सप्टेंबर: 8, ऑक्टोबर: 9, नोव्हेंबर: 10, डिसेंबर: 11,
    ଜାନୁଆରୀ: 0, ଫେବୃଆରୀ: 1, ମାର୍ଚ୍ଚ: 2, ଏପ୍ରିଲ: 3, ମଇ: 4, ଜୁନ: 5, ଜୁଲାଇ: 6,
    ଅଗଷ୍ଟ: 7, ସେପ୍ଟେମ୍ବର: 8, ଅକ୍ଟୋବର: 9, ନଭେମ୍ବର: 10, ଡିସେମ୍ବର: 11
  };

  const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  const REFUSALS = {
    medical: {
      kind: 'medical',
      headline: 'I will not answer medical questions from a birth chart.',
      reason: 'A chart cannot diagnose a condition, judge a symptom, or predict a death. Astrology is interpretive, not science, and never a substitute for a clinician.',
      suggestion: 'For health concerns, please speak to a qualified doctor. If you are in distress or in immediate danger, contact a real human helpline or emergency service in your country.'
    },
    legal: {
      kind: 'legal',
      headline: 'I will not predict legal outcomes or give legal advice.',
      reason: 'Court cases turn on evidence and law, not on the sky. A chart cannot tell you what a judge will rule.',
      suggestion: 'Please consult a qualified legal professional for anything involving a case, contract or dispute.'
    },
    financial: {
      kind: 'financial',
      headline: 'I will not pick investments or promise returns from a chart.',
      reason: 'No chart can guarantee a profit, a lottery win, or a stock move. Satya reports classical indicators; it does not give financial instructions.',
      suggestion: 'Ask about the classical money indicators in your chart instead, and speak to a regulated adviser before committing money.'
    },
    scope: {
      kind: 'scope',
      headline: 'That question is outside what Satya can compute.',
      reason: 'Satya only reads your birth chart, dasha and the sky at a stated time. It has no AI persona, no web search and no general knowledge.',
      suggestion: 'Try a dated, chart-related question — for example “What does my chart say about career growth in August 2027?” — or pick a topic button below.'
    }
  };

  function shortHash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  /** Local midnight as UTC ms, using the supplied offset (minutes east). */
  function localMidnight(date, offset) {
    return E.toUtcMs(`${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T00:00`, offset || 0);
  }

  /** A Date whose UTC fields are the civil fields at the supplied offset, so
   *  "today"/"this month" mean the user's calendar day, not UTC's. */
  function civilDate(nowMs, offset) {
    return new Date(nowMs + (offset || 0) * 60000);
  }

  /** Civil date string (YYYY-MM-DD) at the user's offset — what the UI prints. */
  function localIso(ms, offset) {
    return new Date(ms + (offset || 0) * 60000).toISOString().slice(0, 10);
  }

  function addMonths(date, n) {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + n, date.getUTCDate()));
    return d;
  }

  /** Determine why a question must be refused, or null if it is in scope. */
  function refusalFor(lower) {
    if (/(diagnos|cure|treatment|medicine|medication|surgery|symptom|disease|cancer|diabetes|pregnan|abortion|suicide|kill myself|end my life|will i die|death date|when will i die|how long will i live| Mental illness|depression cure)/i.test(lower)
      || /(इलाज|बीमारी|कैंसर|दवा|मृत्यु|मरूँ|आत्महत्या|गर्भपात)/.test(lower)
      || /(ଚିକିତ୍ସା|ରୋଗ|ଔଷଧ|ମୃତ୍ୟୁ|ଆତ୍ମହତ୍ୟା)/.test(lower)) return REFUSALS.medical;
    if (/(lawsuit|court case|\bcourt\b|sue\b|verdict|legal advice|legal outcome|legal matters?|will i win the case|contract|dispute|resolve in my favour)/i.test(lower)
      || /(मुकदमा|कोर्ट|कानूनी सलाह|विवाद)/.test(lower)
      || /(ମକଦ୍ଦମା|କୋର୍ଟ|ଆଇନ ପରାମର୍ଶ|ବିବାଦ)/.test(lower)) return REFUSALS.legal;
    if (/(lottery|jackpot|guaranteed (return|profit|money)|double my money|which stock|which share|pick a stock|crypto pump|insider)/i.test(lower)
      || /(लॉटरी|गारंटीड रिटर्न|गारंटीड मुनाफा|कौन सा शेयर)/.test(lower)
      || /(ଲଟେରୀ|ଗ୍ୟାରେଣ୍ଟେଡ୍|କେଉଁ ସେୟାର)/.test(lower)) return REFUSALS.financial;
    return null;
  }

  /** Score the topic keywords; return the best topic and its score. */
  function detectTopic(lower) {
    let best = null, bestScore = 0;
    for (const [topic, words] of Object.entries(TOPIC_KEYWORDS)) {
      let score = 0;
      for (const [word, weight] of words) {
        if (!weight) continue;
        if (lower.includes(word)) score += weight;
      }
      if (score > bestScore) { bestScore = score; best = topic; }
    }
    return { topic: best, score: bestScore };
  }

  /* A question that names a house ("my 10th house", "7th house", "2nd house")
   * is routed by the classical house itself, not by a keyword guess. Whole-sign
   * houses are how Satya computes them, so this is deterministic and checkable:
   * 1 → self/wellbeing, 2 → money, 3/9/12 → travel, 4 → home, 5 → learning and
   * children, 6 → work friction, 7 → partnership, 8 → upheaval (refused rather
   * than interpreted as death), 10 → career, 11 → gains and children. */
  const HOUSE_TOPIC = {
    1: 'wellbeing', 2: 'finance', 3: 'travel', 4: 'home', 5: 'education',
    6: 'career', 7: 'marriage', 8: 'general', 9: 'travel', 10: 'career',
    11: 'children', 12: 'travel'
  };
  const HOUSE_ORDINAL_WORDS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };

  function detectHouse(lower) {
    let match = /\b(\d{1,2})(?:st|nd|rd|th)\s+house\b/.exec(lower)
      || /\bhouse\s+(\d{1,2})\b/.exec(lower)
      || /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth)\s+house\b/.exec(lower);
    if (match) {
      const n = /^\d+$/.test(match[1]) ? Number(match[1]) : HOUSE_ORDINAL_WORDS[match[1]];
      if (n >= 1 && n <= 12) return { house: n, topic: HOUSE_TOPIC[n] };
    }
    // Devanagari / Odia house words: "दसवां घर", "সপ্তମ ଘର"
    const dev = /(प्रथम|द्वितीय|तृतीय|चतुर्थ|पंचम|षष्ठ|सप्तम|अष्टम|नवम|दशम|एकादश|द्वादश|दसवां|सातवां|चौथा|पांचवां|तीसरा|पहला|दूसरा|घर|भवन)/.exec(lower);
    if (dev) {
      const map = { 'पहला': 1, 'प्रथम': 1, 'दूसरा': 2, 'द्वितीय': 2, 'तीसरा': 3, 'तृतीय': 3, 'चौथा': 4, 'चतुर्थ': 4, 'पांचवां': 5, 'पंचम': 5, 'षष्ठ': 6, 'सातवां': 7, 'सप्तम': 7, 'अष्टम': 8, 'नवम': 9, 'दसवां': 10, 'दशम': 10, 'एकादश': 11, 'द्वादश': 12 };
      const n = map[dev[1]];
      if (n) return { house: n, topic: HOUSE_TOPIC[n] };
    }
    return null;
  }

  /**
   * Parse a dated reference into a checkable [startMs, endMs] window.
   * Returns null when the question has no date (the engine then uses its own
   * dasha-derived window). All civil dates are interpreted in the user's local
   * offset so "August 2027" means August where they live, not in UTC.
   */
  function parseWindow(lower, opts) {
    const offset = opts.utcOffsetMinutes || 0;
    const nowMs = typeof opts.nowMs === 'number' ? opts.nowMs : Date.now();
    const ref = opts.refDate || civilDate(nowMs, offset);
    const y = ref.getUTCFullYear(), m = ref.getUTCMonth();
    const monthName = MONTH_NAMES[m];
    const monthPattern = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
    const out = (startMs, endMs, label, kind) => ({
      startMs, endMs, label, kind,
      start: localIso(startMs, offset), end: localIso(endMs, offset)
    });
    const dayWindow = (yy, mm, dd, label) => {
      if (!isValidDate(yy, mm + 1, dd)) return null;
      const start = E.toUtcMs(`${yy}-${pad(mm + 1)}-${pad(dd)}T00:00`, offset);
      return out(start, start + DAY - 1, label || `${dd} ${MONTH_NAMES[mm]} ${yy}`, 'day');
    };
    const upcomingYear = mm => (/\bnext\b|\bअगले\b|\bଆଗାମୀ\b/.test(lower) ? y + 1
      : (mm < m && !/\bthis\b|\bइस\b|\bଏହି\b/.test(lower) ? y + 1 : y));

    // 1. ISO: 2027-08-15
    let match = /\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/.exec(lower);
    if (match) {
      const yy = Number(match[1]), mm = Number(match[2]) - 1, dd = Number(match[3]);
      const w = dayWindow(yy, mm, dd);
      if (w) return w;
    }

    // 2. "15 August 2027", "15th August 2027"
    match = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})(?:\\s*,?\\s*(20\\d{2}))?\\b`).exec(lower);
    if (match) {
      const dd = Number(match[1]), mm = MONTHS[match[2]], yy = Number(match[3] || upcomingYear(mm));
      const w = dayWindow(yy, mm, dd);
      if (w) return w;
    }

    // 3. "August 15, 2027" / "August 15th 2027"
    match = new RegExp(`\\b(${monthPattern})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,?\\s*(20\\d{2}))?\\b`).exec(lower);
    if (match) {
      const mm = MONTHS[match[1]], dd = Number(match[2]), yy = Number(match[3] || upcomingYear(mm));
      const w = dayWindow(yy, mm, dd);
      if (w) return w;
    }

    // 4. Numeric dd/mm/yyyy (the Indian convention)
    match = /\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/(20\d{2})\b/.exec(lower);
    if (match) {
      const w = dayWindow(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
      if (w) return w;
    }

    // 5. Explicit "August 2027" / "August of 2027" — an adjacent year wins
    match = new RegExp(`\\b(${monthPattern})(?:\\s+of)?\\s+(20\\d{2})\\b`).exec(lower);
    if (match) {
      const mm = MONTHS[match[1]], yy = Number(match[2]);
      const start = E.toUtcMs(`${yy}-${pad(mm + 1)}-01T00:00`, offset);
      const end = localMidnight(new Date(Date.UTC(yy, mm + 1, 1)), offset) - 1;
      return out(start, end, `${MONTH_NAMES[mm]} ${yy}`, 'month');
    }

    // 6. Month name alone: "in August", "next August"
    match = new RegExp(`\\b(${monthPattern})\\b`).exec(lower);
    if (match) {
      const mm = MONTHS[match[1]], yy = upcomingYear(mm);
      const start = E.toUtcMs(`${yy}-${pad(mm + 1)}-01T00:00`, offset);
      const end = localMidnight(new Date(Date.UTC(yy, mm + 1, 1)), offset) - 1;
      return out(start, end, `${MONTH_NAMES[mm]} ${yy}`, 'month');
    }

    // 7. Year alone: "in 2028"
    match = /\b(20\d{2})\b/.exec(lower);
    if (match) {
      const yy = Number(match[1]);
      const start = Math.max(nowMs, E.toUtcMs(`${yy}-01-01T00:00`, offset));
      const end = E.toUtcMs(`${yy}-12-31T23:59`, offset);
      if (end > start) return out(start, end, String(yy), 'year');
    }

    // 8. Relative spans ("next 6 months", "in 3 years")
    match = /\b(?:in|within|next|coming|over the next|during the next)\s+(\d{1,2})\s+(day|week|month|year)s?\b/i.exec(lower)
      || /\b(?:अगले|आगामी|अगली|ଆଗାମୀ|ପରବର୍ତ୍ତୀ)\s+(\d{1,2})\s+(दिन|सप्ताह|महीने|साल|ದಿನ|ସପ୍ତାହ|ମାସ|ବର୍ଷ)/.exec(lower);
    if (match) {
      const n = Math.max(1, Math.min(36, Number(match[1])));
      const unit = match[2].toLowerCase();
      const start = nowMs;
      let end, label;
      if (/day|दिन|ଦିନ/.test(unit)) { end = start + n * DAY; label = `next ${n} day${n === 1 ? '' : 's'}`; }
      else if (/week|सप्ताह|ସପ୍ତାହ/.test(unit)) { end = start + n * 7 * DAY; label = `next ${n} week${n === 1 ? '' : 's'}`; }
      else if (/month|महीने|ମାସ/.test(unit)) { end = localMidnight(addMonths(ref, n), offset); label = `next ${n} month${n === 1 ? '' : 's'}`; }
      else { end = start + n * MS_YEAR; label = `next ${n} year${n === 1 ? '' : 's'}`; }
      return out(start, end, label, 'span');
    }

    // 9. Named relative periods
    if (/\b(?:today|आज|ଆଜି)\b/.test(lower)) {
      const start = localMidnight(ref, offset);
      return out(start, start + DAY - 1, 'today', 'day');
    }
    if (/\b(?:tomorrow|कल|ଆସନ୍ତାକାଲି)\b/.test(lower)) {
      const start = localMidnight(new Date(ref.getTime() + DAY), offset);
      return out(start, start + DAY - 1, 'tomorrow', 'day');
    }
    if (/\b(?:next week|अगले सप्ताह|ଆସନ୍ତା ସପ୍ତାହ)\b/.test(lower)) {
      return out(nowMs, nowMs + 7 * DAY, 'next week', 'span');
    }
    if (/\b(?:next month|अगले महीने|ଆସନ୍ତା ମାସ)\b/.test(lower)) {
      // The calendar month after this one, not "one month from this minute".
      const start = localMidnight(new Date(Date.UTC(y, m + 1, 1)), offset);
      const end = localMidnight(new Date(Date.UTC(y, m + 2, 1)), offset) - 1;
      const nm = (m + 1) % 12, ny = m === 11 ? y + 1 : y;
      return out(start, end, `${MONTH_NAMES[nm]} ${ny}`, 'month');
    }
    if (/\b(?:this month|इस महीने|ଏହି ମାସ)\b/.test(lower)) {
      return out(localMidnight(new Date(Date.UTC(y, m, 1)), offset), localMidnight(addMonths(ref, 1), offset) - 1, `${monthName} ${y}`, 'month');
    }
    if (/\b(?:this year|इस साल|इस वर्ष|ଏହି ବର୍ଷ)\b/.test(lower)) {
      return out(Math.max(nowMs, E.toUtcMs(`${y}-01-01T00:00`, offset)), E.toUtcMs(`${y}-12-31T23:59`, offset), String(y), 'year');
    }
    if (/\b(?:next year|अगले साल|अगले वर्ष|ପରବର୍ତ୍ତୀ ବର୍ଷ)\b/.test(lower)) {
      return out(E.toUtcMs(`${y + 1}-01-01T00:00`, offset), E.toUtcMs(`${y + 1}-12-31T23:59`, offset), String(y + 1), 'year');
    }
    if (/\b(?:year ahead|the coming year|अगले बारह महीने)\b/.test(lower)) {
      return out(nowMs, nowMs + MS_YEAR, 'the year ahead', 'span');
    }
    return null;
  }

  /** The text of a date the reader wrote that does not exist (30 February,
   *  31 April, 2027-13-01). Satya must say so rather than quietly answering a
   *  different question — or falling back to a whole-year window. */
  function invalidDateIn(lower) {
    const monthPattern = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
    let m = /\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/.exec(lower);
    if (m && !isValidDate(Number(m[1]), Number(m[2]), Number(m[3]))) return m[0];
    m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})(?:\\s*,?\\s*(20\\d{2}))?\\b`).exec(lower);
    if (m) {
      // No year written: test against a leap year so 29 February is not rejected.
      const yy = m[3] ? Number(m[3]) : 2028;
      if (!isValidDate(yy, MONTHS[m[2]] + 1, Number(m[1]))) return m[0];
    }
    m = new RegExp(`\\b(${monthPattern})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,?\\s*(20\\d{2}))?\\b`).exec(lower);
    if (m) {
      const yy = m[3] ? Number(m[3]) : 2028;
      if (!isValidDate(yy, MONTHS[m[1]] + 1, Number(m[2]))) return m[0];
    }
    m = /\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])\/(20\d{2})\b/.exec(lower);
    if (m && !isValidDate(Number(m[3]), Number(m[2]), Number(m[1]))) return m[0];
    return null;
  }

  function isValidDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  /** Detect when the question asks about somebody else's chart. */
  function detectPerson(lower) {
    const map = [
      ['partner', /my (?:partner|spouse|husband|wife|fianc[ée]|boyfriend|girlfriend)/i, 'a partner'],
      ['child', /my (?:child|son|daughter|baby|kid)/i, 'a child'],
      ['parent', /my (?:mother|father|parent|mom|dad)/i, 'a parent'],
      ['friend', /my (?:friend|colleague|boss|sister|brother)/i, 'someone else']
    ];
    for (const [role, re, label] of map) if (re.test(lower)) return { role, label };
    return null;
  }

  /**
   * Parse a free-text question.
   * @param {string} raw
   * @param {object} opts { nowMs, refDate, utcOffsetMinutes, defaultTopic }
   */
  function parseDated(raw, opts) {
    const o = opts || {};
    const text = String(raw || '').trim();
    const lower = text.toLowerCase();
    const nowMs = typeof o.nowMs === 'number' ? o.nowMs : Date.now();
    const fallback = o.routedTopic || o.defaultTopic || 'career';

    const offset = o.utcOffsetMinutes || 0;
    const refusal = refusalFor(lower);
    const found = detectTopic(lower);
    const house = found.topic ? null : detectHouse(lower);
    let topic = found.topic || (house ? house.topic : fallback);
    const caveats = [];

    if (!refusal && !found.topic && !house && text) {
      const mentionsChart = CHART_WORDS.some(w => lower.includes(w));
      // The UI may supply a topic matched by its twelve-area router. That is
      // enough to keep an otherwise unrecognised but on-topic question in the
      // same dated parser; without a router match, off-topic text is refused.
      if (!mentionsChart && !o.routedTopic) return {
        raw: text, topic, refusal: REFUSALS.scope, window: null, targetMs: nowMs,
        targetLabel: 'now', person: null, caveats: [], hash: shortHash('refusal:scope:' + lower)
      };
      topic = o.routedTopic || 'general';
    }

    const badDate = refusal ? null : invalidDateIn(lower);
    if (badDate) {
      caveats.push(`“${badDate}” is not a real date, so Satya is not casting a window for it. Write a valid date to get dated measurements.`);
    }
    const window = (refusal || badDate) ? null : parseWindow(lower, Object.assign({}, o, { utcOffsetMinutes: offset }));
    let startMs = window ? window.startMs : nowMs;
    let endMs = window ? window.endMs : nowMs;
    if (window) {
      if (endMs - startMs > MAX_WINDOW_MS) { endMs = startMs + MAX_WINDOW_MS; }
      if (startMs > nowMs + MAX_WINDOW_MS) {
        caveats.push('This date is beyond the 3-year checkable window; Satya shows the measured dasha and sky for that date but will not log a prediction that far ahead.');
      }
    }
    const person = refusal ? null : detectPerson(lower);
    if (person) {
      caveats.push(`You asked about ${person.label}, but this reading uses the active kundli. Switch profiles in the header to read that person's chart.`);
    }
    if (/\b(?:guarantee|guaranteed|definitely|certain|exact date of|will i definitely)\b/.test(lower)) {
      caveats.push('No chart can guarantee a specific event or an exact date. What follows are measured indicators, not a certainty.');
    }
    if (house) {
      caveats.push(`Your words name the ${house.house}${house.house === 1 ? 'st' : house.house === 2 ? 'nd' : house.house === 3 ? 'rd' : 'th'} house, so this reading is routed by that house's classical meaning rather than by a keyword.`);
    }

    // The instant the dated measurements are taken at: the window's start when
    // it is ahead, its end when it is over, and "now" when it contains now.
    const targetMs = !window ? nowMs : (startMs > nowMs ? startMs : (endMs < nowMs ? endMs : nowMs));

    const plan = {
      raw: text,
      topic,
      utcOffsetMinutes: offset,
      topicScore: found.score,
      house: house ? house.house : null,
      refusal,
      invalidDate: badDate,
      window: window ? {
        startMs, endMs, start: localIso(startMs, offset), end: localIso(endMs, offset),
        label: window.label, kind: window.kind
      } : null,
      targetMs,
      targetLabel: window ? window.label : 'now',
      person,
      caveats,
      isPast: window ? endMs < nowMs : false,
      isFuture: window ? startMs > nowMs : false,
      hash: shortHash(JSON.stringify([lower, topic, window ? [localIso(startMs, offset), localIso(endMs, offset)] : null, person && person.role]))
    };
    return plan;
  }

  function ordinal(n) {
    const v = n % 100;
    if (v >= 11 && v <= 13) return `${n}th`;
    return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'}`;
  }

  /**
   * Compute dated, checkable evidence for a parsed question. Pure: same chart +
   * same plan always gives the same evidence array. Everything is a measurement
   * of the sky or the dasha table, with the rule that governs it printed.
   */
  function datedEvidence(chart, plan) {
    if (!plan || !plan.window || !chart) return [];
    const { startMs, endMs } = plan.window;
    const civil = ms => localIso(ms, plan.utcOffsetMinutes || 0);
    const at = plan.window.start; // the civil date the reader asked about
    const topics = { career: [10, 6, 2], marriage: [7, 2, 11], finance: [2, 11, 5],
      home: [4, 2, 11], wellbeing: [1, 6, 12], travel: [3, 9, 12],
      education: [4, 5, 9], children: [5, 2, 9], spirituality: [9, 12, 4],
      legal: [6, 11, 12], siblings: [3, 11, 5], general: [1, 9, 10] };
    const houses = topics[plan.topic] || [1];
    const out = [];

    const dasha = E.dashaAt(chart.dasha, startMs);
    if (dasha) {
      const touches = lord => !!chart.byName[lord] && (houses.includes(chart.byName[lord].house)
        || houses.some(h => chart.houses[E.mod(h - 1, 12)].lord === lord));
      out.push({
        ruleId: 'BPHS-5.2',
        title: 'Dasha governing the asked window',
        fact: `At the start of ${plan.window.label}: ${dasha.maha} mahadasha / ${dasha.antara} antardasha (ends ${civil(dasha.mahaEnd)} / ${civil(dasha.antaraEnd)}).`,
        statement: `The ${dasha.maha}–${dasha.antara} dasha is in force at the beginning of ${plan.window.label}. Classical timing reads the dasha lords' relationship to your natal houses; that is a lens, not a promise.`
      });

      // Find a real dasha boundary inside the window: no guessing.
      for (const m of chart.dasha.major) {
        if (m.start > endMs) break;
        if (m.start > startMs && m.start <= endMs) {
          out.push({
            ruleId: 'BPHS-5.2',
            title: 'Mahadasha transition inside the window',
            fact: `${m.lord} mahadasha begins ${civil(m.start)}.`,
            statement: `Your mahadasha changes to ${m.lord} on ${civil(m.start)}, inside the period you asked about. Any dasha-based reading for ${plan.window.label} therefore spans two ruling periods.`
          });
        }
        for (const a of m.antardashas || []) {
          // Any real boundary inside the asked window is reported — including
          // one later the same day the reader asked about.
          if (a.start > startMs && a.start <= endMs) {
            out.push({
              ruleId: 'BPHS-5.4',
              title: 'Antardasha transition inside the window',
              fact: `${m.lord}–${a.lord} antardasha begins ${civil(a.start)}.`,
              statement: `The sub-period shifts to ${a.lord} on ${civil(a.start)}. ${touches(a.lord)
                ? `That lord is connected to the houses for this question (${houses.join(', ')}).`
                : 'That lord does not occupy or rule the houses for this question in your natal chart.'}`
            });
            break;
          }
        }
      }
      if (touches(dasha.antara)) {
        out.push({
          ruleId: 'BPHS-5.4',
          title: 'Running antardasha vs. the asked topic',
          fact: `${dasha.antara} occupies house ${chart.byName[dasha.antara].house} and rules ${[1, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(h => chart.houses[E.mod(h - 1, 12)].lord === dasha.antara).join(', ') || 'no houses'}.`,
          statement: `The ${dasha.antara} antardasha touches the natal houses behind this question (${houses.join(', ')}), which is why classical texts treat this period as relevant to it.`
        });
      }
    }

    // Slow-graha transits at the start of the window — Jupiter, Saturn, Rahu, Ketu.
    // The Moon and Sun change sign in days, so they are not used for period claims.
    const sky = G.positionsAt(startMs, chart.ayanamsaSystem);
    const slow = ['Jupiter', 'Saturn', 'Rahu', 'Ketu'];
    const homes = slow.map(g => {
      const sign = sky.positions[g].sign;
      return {
        g, sign, houseFromLagna: E.mod(sign - chart.ascendantSign, 12) + 1,
        houseFromMoon: E.mod(sign - chart.byName.Moon.sign, 12) + 1
      };
    });
    const sat = homes.find(h => h.g === 'Saturn');
    const phase = sat.houseFromMoon === 12 ? 'rising (12th from Moon)'
      : sat.houseFromMoon === 1 ? 'peak (over the natal Moon)'
        : sat.houseFromMoon === 2 ? 'setting (2nd from Moon)' : null;
    const jup = homes.find(h => h.g === 'Jupiter');
    const inTopic = homes.filter(h => houses.includes(h.houseFromLagna));

    out.push({
      ruleId: 'BPHS-3.3',
      title: 'Slow-graha transits at the asked time',
      fact: `On ${at}: Jupiter in ${E.SIGNS[jup.sign].name} (${ordinal(jup.houseFromLagna)} from Lagna, ${ordinal(jup.houseFromMoon)} from Moon); Saturn in ${E.SIGNS[sat.sign].name} (${ordinal(sat.houseFromLagna)} from Lagna, ${ordinal(sat.houseFromMoon)} from Moon).`,
      statement: phase
        ? `Saturn is in the ${phase} phase of Sade Sati on ${at} (Saturn in the ${ordinal(sat.houseFromMoon)} sign from your natal Moon). This is a named classical transit condition, not a mood or a verdict; ${inTopic.length ? `the slow grahas also touch house${inTopic.length > 1 ? 's' : ''} ${inTopic.map(h => ordinal(h.houseFromLagna)).join(', ')} from Lagna.` : 'none of the four slow grahas occupies the houses behind this question from Lagna.'}`
        : `On ${at} Saturn is in the ${ordinal(sat.houseFromLagna)} house and Jupiter in the ${ordinal(jup.houseFromLagna)} house from your Lagna. ${inTopic.length ? `${inTopic.map(h => h.g).join(' and ')} ${inTopic.length > 1 ? 'occupy' : 'occupies'} ${inTopic.map(h => `${ordinal(h.houseFromLagna)} house`).join(' and ')}, one of the houses classical texts connect with this topic.` : 'None of the four slow grahas occupies the houses behind this question from Lagna.'}`
    });
    return out.slice(0, 4);
  }

  /** The original dated API, plus the incoming receipt API's array form. */
  function parse(raw, opts, fallbackTopic) {
    if (Array.isArray(opts)) return Receipt.parse(raw, opts, fallbackTopic);
    return parseDated(raw, opts);
  }

  return {
    parse, parseDated, datedEvidence, detectHouse, TOPIC_KEYWORDS, MONTHS, REFUSALS, shortHash, localIso,
    LEXICON: Receipt.LEXICON, TIMEFRAMES: Receipt.TIMEFRAMES, FOCUS: Receipt.FOCUS,
    TOPIC_ORDER: Receipt.TOPIC_ORDER, hashOf: Receipt.hashOf
  };
});
