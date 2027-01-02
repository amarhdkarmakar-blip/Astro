/* Satya · प्रश्न बोझ · question understanding (UMD, pure)
 * ------------------------------------------------------------------
 * The Ask tab used to read the free-text question as a *label*: the topic
 * chips alone chose the reading, so "What does my 7th house say?" produced a
 * career reading. This module makes the words themselves steer the reading —
 * still deterministically, still with every claim cited, still no AI.
 *
 * It does three things, all pure functions of (question, options):
 *   1. parse()   — a transparent intent read: which area of life, which houses
 *                  and grahas were named, which time horizon, and how confident
 *                  that read is. The UI prints it back so a wrong read is
 *                  visible rather than silent.
 *   2. answer()  — a reading in the same shape as SatyaVedic.interpret(), with
 *                  the window re-picked over the *focus* houses and the parsed
 *                  intent carried alongside. Same input → same hash.
 *   3. The focus findings — the exact chart facts behind each named house and
 *                  graha, shown as "what we looked at", not sold as predictions.
 *
 * Language note: the keyword vocabulary covers English, Hindi, Odia, Tamil,
 * Telugu and Bengali. The non-English rows were written by the code's author
 * and have not been reviewed by a native speaker — the same honesty rule the
 * interface translation follows. A miss costs a focused reading, never a
 * wrong chart fact.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const V = isNode ? require('./vedic.js') : root.SatyaVedic;
  const api = factory(E, V);
  if (isNode) module.exports = api;
  else root.SatyaQA = api;
})(typeof self !== 'undefined' ? self : this, function (E, V) {
  'use strict';

  const DAY = 86400000;

  /** Classical significations of the twelve bhavas, used verbatim in the UI. */
  const HOUSE_SIG = {
    1: 'self, body and vitality',
    2: 'wealth, family and speech',
    3: 'courage, siblings and effort',
    4: 'home, mother and property',
    5: 'children, intellect and creativity',
    6: 'enemies, illness, debt and service',
    7: 'partnership, marriage and business',
    8: 'longevity, transformation and obstacles',
    9: 'fortune, dharma and long journeys',
    10: 'career, status and authority',
    11: 'gains, networks and aspirations',
    12: 'loss, liberation and foreign places'
  };

  /* Keyword vocabulary. Keys are the engine's five topics; each topic lists
   * words in the six interface scripts. Latin words match on word boundaries,
   * the other scripts as substrings (they have no ASCII word boundaries). */
  const TOPIC_KEYWORDS = {
    career: {
      en: ['career', 'job', 'jobs', 'work', 'promotion', 'profession', 'professional', 'business',
        'employment', 'employer', 'boss', 'salary', 'interview', 'office', 'vocation', 'startup',
        'resign', 'resignation', 'switching jobs', 'change jobs', 'layoff', 'laid off', 'transfer',
        'posting', 'internship', 'freelance', 'client', 'clients', 'designation'],
      hi: ['नौकरी', 'करियर', 'पद', 'व्यवसाय', 'बिज़नेस', 'चाकरी', 'पदोन्नति', 'सैलरी', 'इंटरव्यू',
        'ऑफिस', 'रिज़ाइग', 'स्टार्टअप', 'नौकरी', 'बंद', 'ट्रांसफर', 'फ्रीलांस'],
      od: ['ଚାକିରି', 'କାମ', 'ବ୍ୟବସାୟ', 'ପ୍ରଫେସନ', 'ସରକାରୀ', 'ଚାକିରୀ', 'ବୋସ', 'ଅଫିସ', 'ଷ୍ଟାର୍ଟଅପ'],
      ta: ['வேலை', 'தொழில்', 'பதவி', 'சம்பளம்', 'அலுவலகம்', 'பணி', 'லேப்பு', 'ஸ்டார்ட்அப்', 'பதவியின்', 'மாற்றம்'],
      te: ['ఉద్యోగం', 'వృత్తి', 'పదవి', 'జీతం', 'ఆఫీసు', 'బిజినెసు', 'పని', 'స్టార్టప్', 'బదిలీ'],
      bn: ['চাকরি', 'পেশা', 'ব্যবসা', 'পদ', 'বেতন', 'ইন্টারভিউ', 'অফিস', 'স্টার্টআপ', 'চাকরির', 'পদোন্নতি']
    },
    marriage: {
      en: ['marriage', 'marry', 'married', 'wedding', 'spouse', 'husband', 'wife', 'partner',
        'partnership', 'relationship', 'love', 'divorce', 'engagement', 'manglik', 'boyfriend',
        'girlfriend', 'soulmate', 'commitment', 'arranged', 'life partner', 'matchmaking', 'milan',
        'get married', 'remarriage'],
      hi: ['विवाह', 'शादी', 'पति', 'पत्नी', 'जीवनसाथी', 'साथी', 'प्रेम', 'मंगलिक', 'मैंगलिक',
        'अरेंज्ड', 'तलाक', 'सगाई', 'दुल्हन', 'दूल्हा', 'जीवन साथी', 'विवाह', 'मिलान'],
      od: ['ବିବାହ', 'ସନ୍ଥା', 'ଘରବୁଇ', 'ପ୍ରେମ', 'ମଙ୍ଗଳ', 'ସଙ୍ଗା', 'ବିବାହ', 'ଜୀବନସାଥୀ', 'ବିଚ୍ଛିନ୍ନ'],
      ta: ['திருமணம்', 'மணம்', 'கணவர்', 'மனைவி', 'துணை', 'காதல்', 'நிச்சயதார்த்தம்', 'பிரிவு', 'திருமணத்'],
      te: ['వివాహం', 'భార్య', 'భర్త', 'జీవితభాగస్వామి', 'ప్రేమ', 'నిశ్చితార్థం', 'విడాకులు', 'వివాహ'],
      bn: ['বিয়ে', 'স্বামী', 'স্ত্রী', 'জীবনসঙ্গী', 'প্রেম', 'মাঙ্গলিক', 'বিচ্ছেদ', 'বাগ্দান', 'বিয়ের']
    },
    finance: {
      en: ['money', 'income', 'wealth', 'finance', 'financial', 'debt', 'loan', 'invest', 'investment',
        'savings', 'rich', 'poverty', 'profit', 'loss', 'bank', 'gain', 'gains', 'lottery', 'fund',
        'funds', 'budget', 'tax', 'credit', 'interest', 'already'],
      hi: ['पैसा', 'धन', 'आमदनी', 'आय', 'कर्ज', 'लोन', 'निवेश', 'बचत', 'अमीर', 'गरीब', 'मुनाफा',
        'नुकसान', 'बैंक', 'लॉटरी', 'ऋण', 'पैसे', 'धन', 'आर्थिक'],
      od: ['ଟଙ୍କା', 'ଧନ', 'ଆୟ', 'ଋଣ', 'ବଚତ', 'ନିବେଶ', 'ଧନୀ', 'ଗରିବ', 'ଲାଭ', 'କ୍ଷତି', 'ବ୍ୟାଙ୍କ', 'ଟଙ୍କା'],
      ta: ['பணம்', 'வருமானம்', 'செல்வம்', 'கடன்', 'சேமிப்பு', 'லாபம்', 'நஷ்டம்', 'வங்கி', 'நிதி'],
      te: ['డబ్బు', 'ఆదాయం', 'సంపద', 'రుణం', 'పొదుపు', 'నివేశన', 'లాభం', 'నష్టం', 'బ్యాంకు', 'ఆదాయ'],
      bn: ['টাকা', 'আয়', 'ধন', 'ঋণ', 'সঞ্চয়', 'বিনিয়োগ', 'লাভ', 'ক্ষতি', 'ব্যাংক', 'আর্থিক']
    },
    home: {
      // "house" is deliberately absent: in an astrology question it almost
      // always means a bhava ("my 7th house"), which is a house *number*, not
      // the home topic. "home" carries the domestic meaning.
      en: ['home', 'property', 'land', 'vehicle', 'car', 'mother', 'family', 'flat',
        'apartment', 'rent', 'move', 'moving', 'relocation', 'ancestral', 'plot', 'building', 'native',
        'hometown', 'settling'],
      hi: ['घर', 'संपत्ति', 'जमीन', 'ज़मीन', 'गाड़ी', 'कार', 'माँ', 'मां', 'परिवार', 'फ्लैट', 'किराया',
        'पलायन', 'निवास', 'मकान', 'जमीन', 'संपत्ति'],
      od: ['ଘର', 'ସମ୍ପତ୍ତି', 'ଜମି', 'ଯାନ', 'କାର', 'ମାଆ', 'ପରିବାର', 'ଭଡ଼ା', 'ଘରୱ', 'ଜମିର', 'ସମ୍ପତ୍ତି'],
      ta: ['வீடு', 'சொத்து', 'நிலம்', 'வாகனம்', 'கார்', 'தாய்', 'குடும்பம்', 'வாடகை', 'குடியேற்றம்', 'வீட்டு'],
      te: ['ఇల్లు', 'ఆస్తి', 'భూమి', 'వాహనం', 'కారు', 'తల్లి', 'కుటుంబం', 'అద్దె', 'ఇంటి', 'ఆస్తి'],
      bn: ['বাড়ি', 'সম্পত্তি', 'জমি', 'গাড়ি', 'মা', 'পরিবার', 'ভাড়া', 'বাসা', 'জমির', 'সম্পত্তি']
    },
    wellbeing: {
      en: ['health', 'mind', 'mental', 'stress', 'anxiety', 'sleep', 'wellness', 'wellbeing',
        'disease', 'illness', 'depression', 'energy', 'immunity', 'doctor', 'fatigue', 'mood',
        'blood', 'digestion', 'tension', 'peace of mind', 'recovery'],
      hi: ['स्वास्थ्य', 'सेहत', 'मानसिक', 'मन', 'तनाव', 'चिंता', 'नींद', 'बीमारी', 'ऊर्जा', 'डॉक्टर',
        'थकान', 'अवसाद', 'रक्त', 'पाचन', 'तनाव', 'स्वास्थ्य'],
      od: ['ସ୍ୱାସ୍ଥ୍ୟ', 'ମନ', 'ମାନସିକ', 'ଚାପ', 'ଚିନ୍ତା', 'ଶୋଇବା', 'ରୋଗ', 'ଶକ୍ତି', 'ଡାକ୍ତର', 'କ୍ଲାନ୍ତ', 'ସ୍ୱାସ୍ଥ୍ୟ'],
      ta: ['ஆரோக்கியம்', 'மனநிலை', 'மன', 'அழுத்தம்', 'கவலை', 'தூக்கம்', 'நோய்', 'சக்தி', 'மருத்துவர்', 'சோர்வு', 'ஆரோக்கிய'],
      te: ['ఆరోగ్యం', 'మనస్సు', 'మానసిక', 'ఒత్తిడి', 'ఆందోళన', 'నిద్ర', 'జబ్బు', 'శక్తి', 'డాక్టరు', 'అలసట', 'ఆరోగ్య'],
      bn: ['স্বাস্থ্য', 'মন', 'মানসিক', 'চাপ', 'উদ্বেগ', 'ঘুম', 'রোগ', 'শক্তি', 'ডাক্তার', 'ক্লান্তি', 'স্বাস্থ্য']
    }
  };

  /* Time-horizon rules, most specific first. `refMs` is the instant the window
   * picker should read the sky at: "next year" is answered from next year, not
   * from this one. */
  // Boundaries are Unicode-aware: an ASCII \b does not exist at the start of
  // a Devanagari/Bengali/Odia word, so "अगले साल" would never match /\b.../ ‛\b’.
  const UB = '(?<![\\p{L}\\p{M}])';
  const UE = '(?![\\p{L}\\p{M}])';
  const TIME_RULES = [
    { kind: 'this-year', label: 'this year',
      re: new RegExp(UB + '(?:this year|इस साल|इस वर्ष|ଏହି ବର୍ଷ|இந்த ஆண்டு|ఈ సంవత్సరం|এই বছর)' + UE, 'iu') },
    { kind: 'next-year', label: 'next year',
      re: new RegExp(UB + '(?:next year|अगले साल|अगले वर्ष|ଆଗାମୀ ବର୍ଷ|அடுத்த ஆண்டு|తదుపరి సంవత్సరం|পরের বছর)' + UE, 'iu') },
    { kind: 'this-month', label: 'this month',
      re: new RegExp(UB + '(?:this month|इस महीने|इस माह|ଏହି ମାସ|இந்த மாதம்|ఈ నెల|এই মাস)' + UE, 'iu') },
    { kind: 'next-month', label: 'next month',
      re: new RegExp(UB + '(?:next month|अगले महीने|अगले माह|ଆଗାମୀ ମାସ|அடுத்த மாதம்|తదుపరి నెల|পরের মাস)' + UE, 'iu') },
    { kind: 'months', label: null,
      re: new RegExp(UB + '(?:next\\s+(\\d{1,2})\\s+months?|in\\s+(\\d{1,2})\\s+months?|अगले\\s+(\\d{1,2})\\s+महीने)' + UE, 'iu') },
    { kind: 'year', label: null,
      re: new RegExp(UB + '(20\\d{2})' + UE, 'u') },
    { kind: 'when', label: 'timing (when)',
      re: new RegExp(UB + '(?:when|कब|କେବେ|எப்போது|ఎప్పుడు|কখন)' + UE, 'iu') }
  ];

  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();

  // Indic digits from all six interface scripts, so "৭ম ঘর" and "७वां भाव"
  // read as house 7 exactly like "7th house".
  const DIGIT_MAP = {
    '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9, // Devanagari
    '০': 0, '১': 1, '২': 2, '৩': 3, '৪': 4, '৫': 5, '৬': 6, '৭': 7, '৮': 8, '৯': 9, // Bengali
    '୦': 0, '୧': 1, '୨': 2, '୩': 3, '୪': 4, '୫': 5, '୬': 6, '୭': 7, '୮': 8, '୯': 9, // Odia
    '௦': 0, '௧': 1, '௨': 2, '௩': 3, '௪': 4, '௫': 5, '௬': 6, '௭': 7, '௮': 8, '௯': 9, // Tamil
    '౦': 0, '౧': 1, '౨': 2, '౩': 3, '౪': 4, '౫': 5, '౬': 6, '౭': 7, '౮': 8, '౯': 9  // Telugu
  };
  const devaToAscii = s => String(s).replace(/[०-९০-৯୦-୯௦-௯౦-౯]/g, d => String(DIGIT_MAP[d]));

  // Ordinal suffixes across the scripts, plus the words that turn a number into
  // a bhava. Used both to read house numbers and to strip the phrase before
  // topic-keyword scoring (so "7th house" does not read as the home topic).
  const ORDINAL = 'st|nd|rd|th|वां|वाँ|वें|वीं|ম|ஆம்|வது|వ|ମ|ତମ';
  const HOUSE_WORD = 'house|bhava|भाव|घर|ঘর|ଘର|வீடு|ఇల్లు';
  const HOUSE_PHRASE_RE = new RegExp('(?<!\\d)(\\d{1,2})(?!\\d)\\s*(?:(?:' + ORDINAL + ')\\s*(?:' + HOUSE_WORD + ')?|(?:' + HOUSE_WORD + ')\\s*)', 'gi');
  const HOUSE_NUMBER_RE = new RegExp(
    '(?:\\b(\\d{1,2})\\s*(?:' + ORDINAL + '))' +
    '|(?:\\bhouse\\s+(?:no\\.?\\s*)?(\\d{1,2}))' +
    '|(?:\\bmy\\s+(\\d{1,2})(?:\\s*(?:' + ORDINAL + '))?)', 'gi');

  function ord(n) {
    const v = Number(n), s = ['th', 'st', 'nd', 'rd'], k = v % 100;
    return v + (s[(k - 20) % 10] || s[k] || s[0]);
  }

  /* Build the match index once: Latin words get a word-boundary regex, the
   * other scripts a boundary-aware scan (see scriptHasWord below). */
  const LATIN_WORDS = [], SCRIPT_WORDS = [];
  for (const topic of Object.keys(TOPIC_KEYWORDS)) {
    for (const lang of Object.keys(TOPIC_KEYWORDS[topic])) {
      for (const word of TOPIC_KEYWORDS[topic][lang]) {
        if (!word) continue;
        if (/^[a-z]+$/.test(word)) LATIN_WORDS.push({ topic, word, re: new RegExp('\\b' + escRe(word) + '\\b') });
        else SCRIPT_WORDS.push({ topic, word });
      }
    }
  }

  /* The Indic scripts have no ASCII word boundaries, so a substring test is
   * not enough: Bengali "আমার" (my) contains "মা" (mother). Require the match
   * to be bounded by non-letters on both sides, using Unicode classes. */
  const LETTER_OR_MARK = /[\p{L}\p{M}]/u;
  function scriptHasWord(text, word) {
    let idx = text.indexOf(word);
    while (idx !== -1) {
      const before = idx > 0 ? text[idx - 1] : '';
      const after = text[idx + word.length] || '';
      if (!LETTER_OR_MARK.test(before) && !LETTER_OR_MARK.test(after)) return true;
      idx = text.indexOf(word, idx + 1);
    }
    return false;
  }

  function scoreTopics(text) {
    const scores = {};
    for (const { topic, re } of LATIN_WORDS) if (re.test(text)) scores[topic] = (scores[topic] || 0) + 1;
    for (const { topic, word } of SCRIPT_WORDS) if (word.length > 1 && scriptHasWord(text, word)) scores[topic] = (scores[topic] || 0) + 1;
    return Object.keys(scores)
      .map(topic => ({ topic, hits: scores[topic] }))
      .sort((a, b) => b.hits - a.hits || Object.keys(TOPICS()).indexOf(a.topic) - Object.keys(TOPICS()).indexOf(b.topic));
  }

  function TOPICS() { return V.TOPICS; }

  /**
   * Which topic's houses best explain an explicitly named house. A house is
   * weighted by how primary it is in the topic (the topic's first house counts
   * most), so the 2nd house reads as finance rather than a three-way tie.
   */
  function topicForHouses(houses) {
    let best = null, bestScore = -1, bestIdx = 99;
    for (const key of Object.keys(TOPICS())) {
      let score = 0, firstIdx = 99;
      TOPICS()[key].houses.forEach((h, i) => {
        if (houses.includes(h)) { score += 3 - i; firstIdx = Math.min(firstIdx, i); }
      });
      if (score > bestScore || (score === bestScore && score > 0 && firstIdx < bestIdx)) {
        best = key; bestScore = score; bestIdx = firstIdx;
      }
    }
    return bestScore > 0 ? best : null;
  }

  function extractHouses(text) {
    const t = devaToAscii(norm(text));
    const found = new Set();
    let m;
    HOUSE_NUMBER_RE.lastIndex = 0;
    while ((m = HOUSE_NUMBER_RE.exec(t))) {
      const v = Number(m[1] || m[2] || m[3]);
      if (v >= 1 && v <= 12) found.add(v);
    }
    if (/\bascendant\b|\blagna\b|\blagn\b|\bपहला\b/.test(t)) found.add(1);
    return [...found].sort((a, b) => a - b);
  }

  /** Remove "7th house" / "৭ম ঘর" style phrases before scoring topic words. */
  function stripHousePhrases(text) {
    return devaToAscii(norm(text)).replace(HOUSE_PHRASE_RE, ' ');
  }

  /** Grahas named anywhere in the question, in any of the six scripts. */
  function extractPlanets(raw) {
    let text = norm(raw);
    // A graha whose name merely extends a weekday (गुरु before गुरुवार) is not a
    // planet reference; strip those weekday names first, longest first.
    const aliases = V.GRAHA_ALIASES || {};
    const weekdays = (V.WEEKDAY_NAMES || [])
      .filter(w => Object.values(aliases).some(list => list.some(a => w.length > a.length && w.slice(0, a.length) === a)))
      .sort((a, b) => b.length - a.length);
    for (const w of weekdays) text = text.split(w).join(' ');
    const found = [];
    for (const graha of Object.keys(aliases)) {
      const hit = aliases[graha].some(a => /^[a-z]+$/.test(a) ? new RegExp('\\b' + escRe(a) + '\\b').test(text) : text.includes(a));
      if (hit) found.push(graha);
    }
    return found;
  }

  function extractTime(text, nowMs) {
    const at = typeof nowMs === 'number' ? nowMs : Date.now();
    for (const rule of TIME_RULES) {
      const m = rule.re.exec(text);
      if (!m) continue;
      const out = { kind: rule.kind, label: rule.label, refMs: at };
      if (rule.kind === 'next-year') {
        const y = new Date(at).getUTCFullYear() + 1;
        out.refMs = Date.UTC(y, 0, 1);
      } else if (rule.kind === 'year') {
        out.label = m[1];
        out.refMs = Date.UTC(Number(m[1]), 0, 1);
      } else if (rule.kind === 'months') {
        const n = Number(m[1] || m[2] || m[3]);
        out.label = `next ${n} month${n === 1 ? '' : 's'}`;
        out.months = n;
      }
      return out;
    }
    return null;
  }

  function describe(parsed) {
    const label = TOPICS()[parsed.topic] ? TOPICS()[parsed.topic].label.toLowerCase() : parsed.topic;
    if (!parsed.detectedTopic && !parsed.inferred && !parsed.locked) {
      return `no specific area detected — answering for ${label}. Name a house (e.g. “7th house”), a graha, or an area (career, marriage, money, home, health) to focus it.`;
    }
    const bits = [label];
    if (parsed.houses.length) bits.push(parsed.houses.map(h => ord(h) + ' house').join(' and '));
    if (parsed.planets.length) bits.push(parsed.planets.join(', '));
    if (parsed.time && parsed.time.label) bits.push(parsed.time.label);
    return bits.join(' · ');
  }

  /**
   * Read the question. Pure: same question + options → same object.
   * @param {string} question
   * @param {{topic?: string, nowMs?: number}} opts
   */
  function parse(question, opts) {
    const o = opts || {};
    const raw = String(question == null ? '' : question);
    const text = norm(raw);
    const houses = extractHouses(raw);
    const planets = extractPlanets(raw);
    const hits = scoreTopics(stripHousePhrases(text));
    const time = extractTime(text, o.nowMs);
    // `topicLocked` is the Ask screen's "the router (or the user) already chose
    // a topic" signal: still extract the focus, but never re-route. That keeps
    // a manual topic override winning, which the UI promises out loud.
    const locked = !!o.topicLocked;
    const detectedTopic = locked ? null : (hits.length ? hits[0].topic : null);
    const inferred = !locked && !detectedTopic && houses.length ? !!topicForHouses(houses) : false;
    const topic = detectedTopic || (inferred ? topicForHouses(houses) : null)
      || (o.topic && TOPICS()[o.topic] ? o.topic : 'career');
    const confidence = detectedTopic ? 'high' : (houses.length || planets.length) ? 'medium' : 'low';
    const parsed = {
      raw, text, topic, detectedTopic, inferred, locked, houses, planets, time, confidence,
      topicHits: hits,
      summary: ''
    };
    parsed.summary = describe(parsed);
    return parsed;
  }

  function unique(list) { return [...new Set(list)]; }

  function houseFinding(chart, h) {
    const house = chart.houses[E.mod(h - 1, 12)];
    const lord = house.lord;
    const lp = chart.byName[lord];
    const occupants = house.planets.slice();
    const dignity = lp.dignity && lp.dignity !== 'Neutral' ? ', ' + lp.dignity.toLowerCase() : '';
    const retro = lp.retrograde ? ', retrograde' : '';
    const statement = `The ${ord(h)} house (${house.signName}) covers ${HOUSE_SIG[h]} and is ruled by ${lord}, ` +
      `who sits in the ${ord(lp.house)} house in ${lp.signName}${dignity}${retro}. ` +
      (occupants.length ? `It holds ${occupants.join(', ')}.` : 'No graha occupies it.');
    return {
      house: h, signName: house.signName, lord, lordHouse: lp.house, lordSign: lp.signName,
      lordDignity: lp.dignity, occupants, significance: HOUSE_SIG[h], statement
    };
  }

  function planetFinding(chart, name) {
    const p = chart.byName[name];
    if (!p) return null;
    const ruled = chart.houses.filter(hh => hh.lord === name).map(hh => hh.house);
    const statement = `${name} is in ${p.signName} ${p.formattedDegree} in the ${ord(p.house)} house, ` +
      `${p.dignity.toLowerCase()}${p.retrograde ? ', retrograde' : ''}, in ${p.nakshatra.name} nakshatra ` +
      `(pada ${p.nakshatra.pada}). It rules the ${ruled.map(ord).join(', ')} house${ruled.length === 1 ? '' : 's'}.`;
    return {
      planet: name, signName: p.signName, degree: p.formattedDegree, house: p.house, dignity: p.dignity,
      retrograde: p.retrograde, nakshatra: p.nakshatra.name, pada: p.nakshatra.pada, ruledHouses: ruled, statement
    };
  }

  function falsify(topic, window) {
    const label = TOPICS()[topic] ? TOPICS()[topic].label.toLowerCase() : 'this area';
    return `Between ${window.start} and ${window.end}, a specific ${label} development occurs (define it yourself now).`;
  }

  /**
   * A question-focused reading, shaped like SatyaVedic.interpret() so the Ask
   * screen, the Ledger and the determinism check need no special cases.
   * @param {object} chart  Ephemeris.buildChart result
   * @param {string} question
   * @param {{topic?: string, nowMs?: number}} opts
   */
  function answer(chart, question, opts) {
    if (!chart || !chart.byName) throw new Error('A birth chart is required to answer a question');
    const o = opts || {};
    const nowMs = typeof o.nowMs === 'number' ? o.nowMs : Date.now();
    const parsed = parse(question, { topic: o.topic, nowMs });
    const topic = parsed.topic;
    const base = V.interpret(chart, topic, question, nowMs);
    const focusHouses = unique((TOPICS()[topic] ? TOPICS()[topic].houses : [1]).concat(parsed.houses));
    const refMs = parsed.time && parsed.time.refMs ? parsed.time.refMs : nowMs;
    const window = V.windowFor(chart, focusHouses, refMs);
    const aboutNow = Math.abs(refMs - nowMs) < 45 * DAY;
    const questionText = base.question;

    // Rule claims: keep the engine's statements and citations, re-point the
    // checkable window at the focus houses. The dasha-window claim is rebuilt
    // below because its wording depends on the reference instant.
    const claims = [];
    for (const cl of base.claims) {
      if (/-window-/.test(cl.id)) continue;
      claims.push(Object.assign({}, cl, {
        topic,
        question: questionText,
        window: { start: window.start, end: window.end },
        falsifiable: falsify(topic, window)
      }));
    }

    claims.push({
      id: `${topic}-focus-window-${window.dasha.replace(/\W/g, '')}`,
      topic,
      question: questionText,
      statement: aboutNow
        ? `The ${window.dasha} window (${window.start} → ${window.end}) is running now and classically emphasises ${TOPICS()[topic].label.toLowerCase()}. Write down one concrete, observable goal for this period so the reading becomes checkable.`
        : `The ${window.dasha} window (${window.start} → ${window.end}) is the period that classically emphasises ${TOPICS()[topic].label.toLowerCase()} around the time you asked about. Write down one concrete, observable goal for this period so the reading becomes checkable.`,
      confidence: 'Low–moderate',
      evidence: [{
        ruleId: 'BPHS-5.2', title: 'Dasha timing',
        fact: `Focus houses: ${focusHouses.join(', ')}; ${aboutNow ? 'relevant window now' : 'asked-about window'} ${window.start} → ${window.end} (${window.dasha}).`
      }],
      window: { start: window.start, end: window.end },
      falsifiable: falsify(topic, window),
      createdAt: new Date(nowMs).toISOString(),
      status: 'pending',
      resolutionNote: ''
    });

    const focus = {
      houses: parsed.houses.map(h => houseFinding(chart, h)),
      planets: parsed.planets.map(p => planetFinding(chart, p)).filter(Boolean)
    };

    // With a locked topic the Ask screen's router card already explains the
    // reading, so the summary does not repeat it.
    const summary = o.topicLocked ? base.summary
      : parsed.confidence === 'low' ? `${base.summary} ${parsed.summary}`
      : `${base.summary} We read your question as: ${parsed.summary}.`;

    const core = {
      topic,
      question: questionText,
      parsed: {
        topic: parsed.topic, detectedTopic: parsed.detectedTopic, inferred: parsed.inferred,
        locked: parsed.locked,
        houses: parsed.houses, planets: parsed.planets,
        time: parsed.time ? { kind: parsed.time.kind, label: parsed.time.label, refMs: parsed.time.refMs } : null
      },
      focus: {
        houses: focus.houses.map(f => f.statement),
        planets: focus.planets.map(f => f.statement)
      },
      claims: claims.map(c => [c.statement, c.evidence[0].fact, c.window])
    };

    return Object.assign({}, base, {
      topic,
      topicLabel: TOPICS()[topic].label,
      question: questionText,
      summary,
      dasha: base.dasha,
      window,
      claims,
      parsed,
      focus,
      determinismHash: V.shortHash(JSON.stringify(core))
    });
  }

  return {
    parse, answer, houseFinding, planetFinding,
    HOUSE_SIG, TOPIC_KEYWORDS, TIME_RULES
  };
});
