/**
 * Satya · प्रश्न-पाठ · deterministic question router (UMD, pure)
 * --------------------------------------------------------------
 * Incumbents route a free-text question to a chatbot whose answer changes
 * between runs and cannot be checked. Satya does something smaller and
 * honest: it reads the *keywords*, prints exactly which words matched which
 * topic, and hands the chart engine a named topic. Nothing in the question
 * invents a chart fact, changes a rule, or alters a determinism hash.
 *
 * Supported scripts: Latin, Devanagari, Odia, Tamil, Telugu, Bengali.
 * The lexicon is everyday vocabulary only — technical terms stay in the
 * engine where their source is cited. An unmatched question falls back to
 * the topic the user picked, and says so.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaQuestionReceipt = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TOPIC_ORDER = ['career', 'marriage', 'finance', 'home', 'wellbeing'];

  /** Everyday words, in six scripts. Overlaps are reported, not hidden. */
  const LEXICON = {
    career: [
      'career', 'job', 'jobs', 'work', 'profession', 'vocation', 'promotion', 'boss', 'office',
      'interview', 'company', 'startup', 'studies', 'study', 'exam', 'education', 'shift', ' Salary',
      'नौकरी', 'करियर', 'काम', 'व्यवसाय', 'पेशा', 'प्रमोशन', 'ऑफिस', 'वेतन', 'पढ़ाई', 'अध्ययन', 'नोकरी',
      'ଚାକିରି', 'କରିଅର', 'କାମ', 'ବ୍ୟବସାୟ', 'ବୃତ୍ତି', 'ପଦୋନ୍ନତି', 'ଅଫିସ', 'ପଢ଼ା', 'ଅଧ୍ୟୟନ',
      'வேலை', 'பணி', 'தொழில்', 'ஊதியம்', 'படிப்பு', 'மேம்பாடு',
      'ఉద్యోగం', 'వృత్తి', 'వ్యాపారం', 'జీతం', 'చదువు', 'పదోన్నతి',
      'চাকরি', 'কর্ম', 'ব্যবসা', 'পেশা', 'বেতন', 'পড়াশোনা'
    ],
    marriage: [
      'marriage', 'marry', 'married', 'wedding', 'partner', 'spouse', 'husband', 'wife',
      'relationship', 'love', 'divorce', 'manglik', 'fiance', 'fiancee', 'match',
      'विवाह', 'शादी', 'पति', 'पत्नी', 'संबंध', 'प्रेम', 'मंगलिक', 'जीवनसाथी', 'मिलान',
      'ବିବାହ', 'ଶାଦୀ', 'ସ୍ୱାମୀ', 'ସ୍ତ୍ରୀ', 'ସମ୍ପର୍କ', 'ପ୍ରେମ', 'ମଙ୍ଗଳିକ', 'ଜୀବନସାଥୀ',
      'திருமணம்', 'மணம்', 'கணவர்', 'மனைவி', 'உறவு', 'காதல்', 'மங்கலிக்',
      'పెళ్లి', 'వివాహం', 'భర్త', 'భార్య', 'సంబంధం', 'ప్రేమ', 'మాంగ్లిక్',
      'বিয়ে', 'বিবাহ', 'স্বামী', 'স্ত্রী', 'সম্পর্ক', 'প্রেম', 'মঙ্গলিক'
    ],
    finance: [
      'money', 'income', 'wealth', 'finance', 'financial', 'invest', 'investment', 'savings',
      'save', 'debt', 'loan', 'profit', 'cash', 'stocks', 'gold', 'salary',
      'पैसा', 'धन', 'आय', 'वित्त', 'आर्थिक', 'निवेश', 'बचत', 'कर्ज़', 'ऋण', 'लाभ',
      'ଟଙ୍କା', 'ଧନ', 'ଆୟ', 'ଆର୍ଥିକ', 'ନିବେଶ', 'ସଞ୍ଚୟ', 'ଋଣ', 'ଲାଭ',
      'பணம்', 'நிதி', 'வருமானம்', 'முதலீடு', 'சேமிப்பு', 'கடன்', 'லாபம்',
      'డబ్బు', 'ధనం', 'ఆదాయం', 'ఆర్థిక', 'పెట్టుబడి', 'పొదుపు', 'అప్పు', 'లాభం',
      'টাকা', 'অর্থ', 'আয়', 'আর্থিক', 'বিনিয়োগ', 'সঞ্চয়', 'ঋণ', 'লাভ'
    ],
    home: [
      'home', 'house', 'property', 'land', 'flat', 'apartment', 'move', 'moving', 'relocate',
      'family', 'parents', 'mother', 'father', 'children', 'child', 'kid', 'son', 'daughter',
      'pregnancy', 'fertility', 'vehicle', 'car',
      'घर', 'मकान', 'संपत्ति', 'ज़मीन', 'जमीन', 'परिवार', 'माता', 'पिता', 'बच्चा', 'संतान', 'गाड़ी', 'स्थानांतरण',
      'ଘର', 'ସମ୍ପତ୍ତି', 'ଜମି', 'ପରିବାର', 'ମାତା', 'ପିତା', 'ପିଲା', 'ସନ୍ତାନ', 'ଗାଡ଼ି', 'ସ୍ଥାନାନ୍ତରଣ',
      'வீடு', 'சொத்து', 'நிலம்', 'குடும்பம்', 'தாய்', 'தந்தை', 'குழந்தை', 'மகன்', 'மகள்', 'நகர்வு',
      'ఇల్లు', 'ఆస్తి', 'భూమి', 'కుటుంబం', 'తల్లి', 'తండ్రి', 'పిల్లలు', 'కుమారుడు', 'కుమార్తె', 'ఇంటి మార్పు',
      'বাড়ি', 'সম্পত্তি', 'জমি', 'পরিবার', 'মা', 'বাবা', 'সন্তান', 'ছেলে', 'মেয়ে', 'স্থানান্তর'
    ],
    wellbeing: [
      'health', 'stress', 'anxiety', 'sleep', 'mind', 'mental', 'peace', 'calm', 'mood',
      'energy', 'illness', 'recovery', 'focus', 'depression', 'fear', 'worry', 'wellbeing', 'well-being',
      'स्वास्थ्य', 'तनाव', 'चिंता', 'नींद', 'मन', 'मानसिक', 'शांति', 'थकान', 'बीमारी', 'डर',
      'ସ୍ୱାସ୍ଥ୍ୟ', 'ଚାପ', 'ଚିନ୍ତା', 'ନିଦ୍ରା', 'ମନ', 'ମାନସିକ', 'ଶାନ୍ତି', 'ଭୟ', 'ଅସୁସ୍ଥତା',
      'ஆரோக்கியம்', 'மன அழுத்தம்', 'கவலை', 'தூக்கம்', 'மனம்', 'அமைதி', 'நோய்', 'பயம்',
      'ఆరోగ్యం', 'ఒత్తిడి', 'ఆందోళన', 'నిద్ర', 'మనసు', 'మానసిక', 'శాంతి', 'భయం', 'అనారోగ్యం',
      'স্বাস্থ্য', 'চাপ', 'উদ্বেগ', 'ঘুম', 'মন', 'মানসিক', 'শান্তি', 'ভয়', 'অসুস্থতা'
    ]
  };
  // Normalise the one capitalised entry without altering the readable table.
  LEXICON.career = LEXICON.career.map(w => w.toLowerCase());

  const TIMEFRAMES = [
    { id: 'now', label: 'right now', words: ['right now', 'today', 'this month', 'currently', 'अभी', 'आज', 'इस महीने', 'ଏବେ', 'ଆଜି', 'இப்போது', 'ఇప్పుడు', 'এখন'] },
    { id: 'two_years', label: 'next two years', words: ['next two years', 'next 2 years', 'two years', '2 years', 'अगले दो वर्ष', 'अगले दो साल', 'ଆଗାମୀ ଦୁଇ ବର୍ଷ', 'அடுத்த இரண்டு ஆண்டுகள்', 'రాబోయే రెండు సంవత్సరాలు', 'পরের দুই বছর'] },
    { id: 'year', label: 'this year / next twelve months', words: ['this year', 'next 12 months', 'next year', 'coming year', 'इस साल', 'अगले साल', 'आगामी वर्ष', 'ଏହି ବର୍ଷ', 'ଆଗାମୀ ବର୍ଷ', 'இந்த ஆண்டு', 'ఈ సంవత్సరం', 'এই বছর'] }
  ];

  const FOCUS = [
    { id: 'timing', label: 'timing ("when")', words: ['when', 'what time', 'which year', 'which month', 'timing', 'कब', 'किस समय', 'କେବେ', 'எப்போது', 'ఎప్పుడు', 'কখন'] },
    { id: 'yes_no', label: 'whether / should ("will", "should")', words: ['will', 'should', 'can', 'is it good', 'good time', 'okay', 'क्या', 'चाहिए', 'सकते', 'କି', 'ପାରିବେ', 'இருந்தால்', 'ఉందా', 'కదా', 'কি', 'যাবে'] },
    { id: 'house', label: 'a specific house', words: ['10th house', '7th house', '2nd house', '4th house', '1st house', '5th house', '6th house', '8th house', '9th house', '11th house', '12th house', '3rd house', 'दसवाँ', 'सप्तम', 'द्वितीय', 'ଦଶମ', 'ସପ୍ତମ', 'பத்தாவது', 'పదవ', 'দশম'] }
  ];

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  const LATIN = /^[a-z0-9][a-z0-9 -]*$/;

  /** Latin terms match whole words; Indic scripts match substrings within words. */
  function hits(text, word) {
    const lower = String(text || '').toLowerCase();
    const term = String(word || '').toLowerCase().trim();
    if (!term) return false;
    return LATIN.test(term)
      ? new RegExp('(^|[^a-z0-9])' + escapeRe(term) + '($|[^a-z0-9])').test(lower)
      : lower.includes(term);
  }

  function hashOf(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  /**
   * @param {string} question free text in any supported script
   * @param {string[]} [topics] keys recognised by Vedic.interpret (optional)
   * @param {string} [fallbackTopic] the topic the user had already picked
   */
  function parse(question, topics, fallbackTopic) {
    const text = String(question || '').trim();
    const valid = Array.isArray(topics) && topics.length ? topics : TOPIC_ORDER;
    const fallback = valid.includes(fallbackTopic) ? fallbackTopic : valid[0];
    const scores = {};
    for (const t of valid) scores[t] = [];

    for (const t of valid) {
      const words = LEXICON[t] || [];
      for (const w of words) if (hits(text, w)) scores[t].push(w);
    }
    const ranking = valid.slice().sort((a, b) =>
      scores[b].length - scores[a].length || valid.indexOf(a) - valid.indexOf(b));
    const detected = scores[ranking[0]].length ? ranking[0] : fallback;
    const ambiguous = ranking.filter(t => t !== detected && scores[t].length > 0);

    let timeframe = null;
    for (const tf of TIMEFRAMES) {
      if (tf.words.some(w => hits(text, w))) { timeframe = tf; break; }
    }
    const year = /\b(20[2-5]\d)\b/.exec(text);
    if (year && (!timeframe || timeframe.id === 'year')) {
      timeframe = { id: 'calendar_year', label: 'calendar year ' + year[1], words: [year[1]] };
    }
    const focus = FOCUS.find(f => f.words.some(w => hits(text, w))) || null;

    const words = Array.from(new Set(scores[detected]));
    const parseHash = hashOf(JSON.stringify([text.toLowerCase(), detected, timeframe && timeframe.id, focus && focus.id]));
    return {
      question: text,
      topic: detected,
      fallbackTopic: fallback,
      matched: words,
      ambiguous: ambiguous.map(t => ({ topic: t, matched: Array.from(new Set(scores[t])) })),
      timeframe: timeframe ? { id: timeframe.id, label: timeframe.label } : null,
      focus: focus ? { id: focus.id, label: focus.label } : null,
      recognised: words.length > 0 || !!timeframe || !!focus,
      parseHash,
      explanation: !text
        ? 'No question typed — using the topic selected above.'
        : words.length
          ? `Read "${words.join('", "')}" as ${detected}.`
          : `No topic keywords recognised — using the topic selected above (${fallback}).`
    };
  }

  return { parse, LEXICON, TIMEFRAMES, FOCUS, TOPIC_ORDER, hashOf };
});
