/* Satya · प्रश्न बोध · deterministic question understanding (UMD, pure)
 *
 * The incumbents' headline feature is "ask an astrologer anything". Satya
 * answers without a person and without an LLM: this module maps a free-text
 * question to one of the classical life areas (topics) using a fixed, printed
 * lexicon, then the normal rule engine reads that topic. Nothing here guesses
 * chart facts and nothing here varies: the same string always routes to the
 * same topic, with the same matched keywords, every time.
 *
 * Honesty properties, mirrored in the UI:
 *   - the match is shown, not hidden ("Understood as: Travel · matched: visa");
 *   - an unmatched question falls back to the broadest area and says so;
 *   - confidence is reported, because a weak match is a weak reading;
 *   - the lexicon is data, so a disputed word is a one-line change.
 *
 * Pure by construction: no Date, no DOM, no network, no mutation of input.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaAsk = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Preference order — used only to break exact ties deterministically. */
  const TOPIC_ORDER = [
    'career', 'marriage', 'finance', 'home', 'wellbeing',
    'education', 'children', 'travel', 'spirituality', 'legal', 'siblings', 'general'
  ];

  /**
   * The lexicon. w = weight (2 marks a word that is distinctive for the area,
   * 1 marks a supporting word). k = keyword. Latin keywords match on word
   * boundaries with an optional plural "s"; other scripts match as substrings,
   * because they have no ASCII word boundaries.
   */
  const LEXICON = {
    career: [
      { w: 2, k: 'career' }, { w: 2, k: 'job' }, { w: 2, k: 'promotion' },
      { w: 2, k: 'business' }, { w: 2, k: 'profession' }, { w: 1, k: 'work' },
      { w: 1, k: 'interview' }, { w: 1, k: 'salary' }, { w: 1, k: 'boss' },
      { w: 1, k: 'employer' }, { w: 1, k: 'office' }, { w: 1, k: 'switch' },
      { w: 1, k: 'resign' }, { w: 1, k: 'growth' },
      { w: 2, k: 'नौकरी' }, { w: 2, k: 'करियर' }, { w: 2, k: 'पदोन्नति' },
      { w: 1, k: 'व्यवसाय' }, { w: 1, k: 'साक्षात्कार' }, { w: 1, k: 'वेतन' },
      { w: 2, k: 'ଚାକିରି' }, { w: 2, k: 'କ୍ୟାରିୟର୍' }, { w: 1, k: 'ବ୍ୟବସାୟ' },
      { w: 2, k: 'வேலை' }, { w: 2, k: 'தொழில்' }, { w: 1, k: 'பணியமைப்பு' },
      { w: 2, k: 'ఉద్యోగం' }, { w: 1, k: 'వ్యాపారం' }, { w: 1, k: 'పదవీకలాపం' },
      { w: 2, k: 'চাকরি' }, { w: 2, k: 'পেশা' }, { w: 1, k: 'ব্যবসা' }, { w: 1, k: 'বেতন' }
    ],
    marriage: [
      { w: 2, k: 'marriage' }, { w: 2, k: 'wedding' }, { w: 2, k: 'spouse' },
      { w: 2, k: 'husband' }, { w: 2, k: 'wife' }, { w: 2, k: 'manglik' },
      { w: 2, k: 'engagement' }, { w: 1, k: 'partner' }, { w: 1, k: 'relationship' },
      { w: 1, k: 'love' }, { w: 1, k: 'divorce' },
      { w: 2, k: 'विवाह' }, { w: 2, k: 'शादी' }, { w: 1, k: 'पति' }, { w: 1, k: 'पत्नी' },
      { w: 1, k: 'जीवनसाथी' }, { w: 1, k: 'प्रेम' },
      { w: 2, k: 'ବିବାହ' }, { w: 1, k: 'ସ୍ବାମୀ' }, { w: 1, k: 'ପତ୍ନୀ' }, { w: 1, k: 'ଜୀବନସାଥୀ' },
      { w: 2, k: 'திருமணம்' }, { w: 1, k: 'கணவர்' }, { w: 1, k: 'மனைவி' },
      { w: 2, k: 'వివాహం' }, { w: 1, k: 'భర్త' }, { w: 1, k: 'భార్య' },
      { w: 2, k: 'বিয়ে' }, { w: 1, k: 'স্বামী' }, { w: 1, k: 'স্ত্রী' }
    ],
    finance: [
      { w: 2, k: 'money' }, { w: 2, k: 'finance' }, { w: 2, k: 'income' },
      { w: 2, k: 'investment' }, { w: 2, k: 'debt' }, { w: 2, k: 'loan' },
      { w: 2, k: 'wealth' }, { w: 1, k: 'savings' }, { w: 1, k: 'profit' },
      { w: 1, k: 'loss' }, { w: 1, k: 'bank' },
      { w: 2, k: 'पैसा' }, { w: 2, k: 'धन' }, { w: 2, k: 'आम्दानी' }, { w: 2, k: 'कर्ज़' },
      { w: 2, k: 'ऋण' }, { w: 1, k: 'निवेश' }, { w: 1, k: 'बचत' },
      { w: 2, k: 'ଟଙ୍କା' }, { w: 2, k: 'ଆୟ' }, { w: 2, k: 'ଋଣ' }, { w: 1, k: 'ସଞ୍ଚୟ' },
      { w: 2, k: 'பணம்' }, { w: 2, k: 'வரவு' }, { w: 2, k: 'கடன்' }, { w: 1, k: 'முதலீடு' },
      { w: 2, k: 'డబ్బు' }, { w: 2, k: 'ఆదాయం' }, { w: 2, k: 'రుణం' }, { w: 1, k: 'పొదుపు' },
      { w: 2, k: 'টাকা' }, { w: 2, k: 'আয়' }, { w: 2, k: 'ঋণ' }, { w: 1, k: 'সঞ্চয়' }
    ],
    home: [
      { w: 2, k: 'home' }, { w: 2, k: 'house' }, { w: 2, k: 'property' },
      { w: 2, k: 'land' }, { w: 2, k: 'vehicle' }, { w: 2, k: 'car' },
      { w: 1, k: 'move' }, { w: 1, k: 'mother' }, { w: 1, k: 'family' }, { w: 1, k: 'settle' },
      { w: 2, k: 'घर' }, { w: 2, k: 'संपत्ति' }, { w: 2, k: 'ज़मीन' }, { w: 2, k: 'गाड़ी' },
      { w: 1, k: 'माँ' }, { w: 1, k: 'परिवार' },
      { w: 2, k: 'ଘର' }, { w: 2, k: 'ଜମି' }, { w: 1, k: 'ମାଆ' }, { w: 1, k: 'ପରିବାର' },
      { w: 2, k: 'வீடு' }, { w: 2, k: 'நிலம்' }, { w: 1, k: 'தாய்' }, { w: 1, k: 'குடும்பம்' },
      { w: 2, k: 'ఇల్లు' }, { w: 2, k: 'భూమి' }, { w: 1, k: 'తల్లి' }, { w: 1, k: 'కుటుంబం' },
      { w: 2, k: 'বাড়ি' }, { w: 2, k: 'জমি' }, { w: 1, k: 'মা' }, { w: 1, k: 'পরিবার' }
    ],
    wellbeing: [
      { w: 2, k: 'health' }, { w: 2, k: 'mind' }, { w: 2, k: 'sleep' },
      { w: 2, k: 'anxiety' }, { w: 2, k: 'stress' }, { w: 2, k: 'depression' },
      { w: 1, k: 'body' }, { w: 1, k: 'healing' }, { w: 1, k: 'mental' }, { w: 1, k: 'mood' },
      { w: 2, k: 'स्वास्थ्य' }, { w: 2, k: 'मन' }, { w: 2, k: 'नींद' }, { w: 2, k: 'चिंता' },
      { w: 1, k: 'तनाव' }, { w: 1, k: 'दिमाग' },
      { w: 2, k: 'ସ୍ୱାସ୍ଥ୍ୟ' }, { w: 2, k: 'ମନ' }, { w: 2, k: 'ନିଦ୍ରା' }, { w: 1, k: 'ଚିନ୍ତା' },
      { w: 2, k: 'ஆரோக்கியம்' }, { w: 2, k: 'மனம்' }, { w: 1, k: 'தூக்கம்' }, { w: 1, k: 'பதற்றம்' },
      { w: 2, k: 'ఆరోగ్యం' }, { w: 2, k: 'మనసు' }, { w: 1, k: 'నిద్ర' }, { w: 1, k: 'ఒత్తిడి' },
      { w: 2, k: 'স্বাস্থ্য' }, { w: 2, k: 'মন' }, { w: 1, k: 'ঘুম' }, { w: 1, k: 'দুশ্চিন্তা' }
    ],
    education: [
      { w: 2, k: 'education' }, { w: 2, k: 'study' }, { w: 2, k: 'exam' },
      { w: 2, k: 'college' }, { w: 2, k: 'school' }, { w: 2, k: 'degree' },
      { w: 2, k: 'student' }, { w: 1, k: 'learning' }, { w: 1, k: 'teacher' },
      { w: 1, k: 'university' },
      { w: 2, k: 'पढ़ाई' }, { w: 2, k: 'परीक्षा' }, { w: 2, k: 'कॉलेज' }, { w: 2, k: 'स्कूल' },
      { w: 1, k: 'डिग्री' }, { w: 1, k: 'शिक्षा' },
      { w: 2, k: 'ପଢ଼ା' }, { w: 2, k: 'ପରୀକ୍ଷା' }, { w: 2, k: 'କଲେଜ୍' }, { w: 1, k: 'ବିଦ୍ୟା' },
      { w: 2, k: 'கல்வி' }, { w: 2, k: 'தேர்வு' }, { w: 1, k: 'கல்லூரி' },
      { w: 2, k: 'విద్య' }, { w: 2, k: 'పరీక్ష' }, { w: 1, k: 'కళాశాల' },
      { w: 2, k: 'পড়াশোনা' }, { w: 2, k: 'পরীক্ষা' }, { w: 1, k: 'কলেজ' }
    ],
    children: [
      { w: 2, k: 'children' }, { w: 2, k: 'child' }, { w: 2, k: 'baby' },
      { w: 2, k: 'pregnancy' }, { w: 2, k: 'pregnant' }, { w: 2, k: 'son' },
      { w: 2, k: 'daughter' }, { w: 2, k: 'progeny' }, { w: 1, k: 'fertility' },
      { w: 2, k: 'संतान' }, { w: 2, k: 'बच्चा' }, { w: 2, k: 'गर्भ' }, { w: 1, k: 'बेटा' },
      { w: 1, k: 'बेटी' },
      { w: 2, k: 'ସନ୍ତାନ' }, { w: 2, k: 'ଶିଶୁ' }, { w: 1, k: 'ପିଲା' },
      { w: 2, k: 'குழந்தை' }, { w: 2, k: 'கர்ப்பம்' },
      { w: 2, k: 'పిల్లలు' }, { w: 2, k: 'గర్భం' },
      { w: 2, k: 'সন্তান' }, { w: 2, k: 'শিশু' }
    ],
    travel: [
      { w: 2, k: 'travel' }, { w: 2, k: 'abroad' }, { w: 2, k: 'foreign' },
      { w: 2, k: 'visa' }, { w: 2, k: 'immigration' }, { w: 2, k: 'relocation' },
      { w: 1, k: 'migrate' }, { w: 1, k: 'airport' },
      { w: 2, k: 'यात्रा' }, { w: 2, k: 'विदेश' }, { w: 2, k: 'वीज़ा' }, { w: 1, k: 'इमिग्रेशन' },
      { w: 2, k: 'ଯାତ୍ରା' }, { w: 2, k: 'ବିଦେଶ' }, { w: 1, k: 'ଭିଜା' },
      { w: 2, k: 'பயணம்' }, { w: 2, k: 'வெளிநாடு' }, { w: 1, k: 'விசா' },
      { w: 2, k: 'ప్రయాణం' }, { w: 2, k: 'విదేశం' }, { w: 1, k: 'వీసా' },
      { w: 2, k: 'ভ্রমণ' }, { w: 2, k: 'বিদেশ' }, { w: 1, k: 'ভিসা' }
    ],
    spirituality: [
      { w: 2, k: 'spiritual' }, { w: 2, k: 'god' }, { w: 2, k: 'meditation' },
      { w: 2, k: 'moksha' }, { w: 2, k: 'religion' }, { w: 2, k: 'temple' },
      { w: 2, k: 'dharma' }, { w: 1, k: 'purpose' }, { w: 1, k: 'yoga' }, { w: 1, k: 'monk' },
      { w: 2, k: 'आध्यात्म' }, { w: 2, k: 'भगवान' }, { w: 2, k: 'ध्यान' }, { w: 2, k: 'मोक्ष' },
      { w: 1, k: 'धर्म' }, { w: 1, k: 'मंदिर' },
      { w: 2, k: 'ଆଧ୍ୟାତ୍ମିକ' }, { w: 2, k: 'ଭଗବାନ' }, { w: 1, k: 'ଧ୍ୟାନ' }, { w: 1, k: 'ଧର୍ମ' },
      { w: 2, k: 'ஆன்மீகம்' }, { w: 2, k: 'தியானம்' }, { w: 1, k: 'கோவில்' },
      { w: 2, k: 'ఆధ్యాత్మిక' }, { w: 2, k: 'ధ్యానం' }, { w: 1, k: 'ఆలయం' },
      { w: 2, k: 'আধ্যাত্মিক' }, { w: 2, k: 'ধ্যান' }, { w: 1, k: 'মন্দির' }
    ],
    legal: [
      { w: 2, k: 'legal' }, { w: 2, k: 'court' }, { w: 2, k: 'case' },
      { w: 2, k: 'dispute' }, { w: 2, k: 'lawsuit' }, { w: 2, k: 'enemy' },
      { w: 1, k: 'competition' }, { w: 1, k: 'conflict' }, { w: 1, k: 'police' },
      { w: 2, k: 'कानून' }, { w: 2, k: 'अदालत' }, { w: 2, k: 'मुकदमा' }, { w: 1, k: 'विवाद' },
      { w: 1, k: 'दुश्मन' },
      { w: 2, k: 'ନିୟମ' }, { w: 2, k: 'ଅଦାଲତ' }, { w: 2, k: 'ମାମଲା' }, { w: 1, k: 'ବିବାଦ' },
      { w: 2, k: 'சட்டம்' }, { w: 2, k: 'நீதிமன்றம்' }, { w: 1, k: 'வழக்கு' },
      { w: 2, k: 'న్యాయం' }, { w: 2, k: 'కోర్టు' }, { w: 1, k: 'కేసు' },
      { w: 2, k: 'আইন' }, { w: 2, k: 'আদালত' }, { w: 1, k: 'মামলা' }
    ],
    siblings: [
      { w: 2, k: 'sibling' }, { w: 2, k: 'brother' }, { w: 2, k: 'sister' },
      { w: 2, k: 'friends' }, { w: 2, k: 'network' }, { w: 1, k: 'social' },
      { w: 1, k: 'cousin' },
      { w: 2, k: 'भाई' }, { w: 2, k: 'बहन' }, { w: 2, k: 'दोस्त' }, { w: 1, k: 'संबंध' },
      { w: 2, k: 'ଭାଇ' }, { w: 2, k: 'ଭଣି' }, { w: 2, k: 'ବନ୍ଧୁ' },
      { w: 2, k: 'சகோதரர்' }, { w: 2, k: 'நண்பர்' },
      { w: 2, k: 'సోదరుడు' }, { w: 2, k: 'స్నేహితుడు' },
      { w: 2, k: 'ভাই' }, { w: 2, k: 'বন্ধু' }
    ],
    general: [
      { w: 2, k: 'life' }, { w: 2, k: 'future' }, { w: 2, k: 'destiny' },
      { w: 2, k: 'luck' }, { w: 1, k: 'overall' },
      { w: 2, k: 'भविष्य' }, { w: 2, k: 'किस्मत' }, { w: 1, k: 'कुल' },
      { w: 2, k: 'ଭବିଷ୍ୟ' }, { w: 1, k: 'ଭାଗ୍ୟ' },
      { w: 2, k: 'எதிர்காலம்' }, { w: 1, k: 'அதிர்ஷ்டம்' },
      { w: 2, k: 'భవిష్యత్తు' }, { w: 1, k: 'అదృష్టం' },
      { w: 2, k: 'ভবিষ্যৎ' }, { w: 1, k: 'ভাগ্য' }
    ]
  };

  const escapeReg = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function normalize(text) {
    return String(text == null ? '' : text)
      .toLowerCase()
      // Drop ASCII punctuation only. This keeps every non-ASCII letter and
      // combining mark (the vowel signs in Indic scripts are marks, not
      // letters, so a \p{L}-based strip would quietly delete them), and it
      // also keeps older Android WebViews happy: no Unicode property escapes.
      .replace(/[!\"#$%&'()*+,\-.\/:;<=>?@\[\\\]^_`{|}~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Does keyword k occur in normalized text? Latin on word boundaries, others as substrings. */
  function hits(norm, k) {
    const key = String(k || '').trim().toLowerCase();
    if (!key) return false;
    if (/^[a-z0-9]+$/.test(key)) {
      return new RegExp('(^|[^a-z0-9])' + escapeReg(key) + 's?([^a-z0-9]|$)').test(norm);
    }
    return norm.includes(key);
  }

  /**
   * Route a free-text question to a topic.
   * @returns {{topic:string, score:number, scores:Object, matched:string[],
   *           allMatched:Array, confidence:string, margin:number, fallback:boolean}}
   */
  function route(text) {
    const norm = normalize(text);
    const scores = {};
    const allMatched = [];
    for (const topic of TOPIC_ORDER) {
      let score = 0;
      const entries = LEXICON[topic] || [];
      for (const entry of entries) {
        if (hits(norm, entry.k)) {
          score += entry.w;
          allMatched.push({ topic, keyword: entry.k, weight: entry.w });
        }
      }
      scores[topic] = score;
    }
    let best = 'general';
    let bestScore = 0;
    for (const topic of TOPIC_ORDER) {
      if (scores[topic] > bestScore) { best = topic; bestScore = scores[topic]; }
    }
    let second = 0;
    for (const topic of TOPIC_ORDER) {
      if (topic !== best && scores[topic] > second) second = scores[topic];
    }
    const margin = bestScore - second;
    const confidence = bestScore === 0 ? 'Unclear'
      : bestScore >= 4 && margin >= 2 ? 'High'
        : bestScore >= 2 ? 'Medium' : 'Low';
    return {
      topic: best,
      score: bestScore,
      scores,
      matched: allMatched.filter(m => m.topic === best).map(m => m.keyword),
      allMatched,
      confidence,
      margin,
      fallback: bestScore === 0
    };
  }

  /** Short human sentence for the UI. */
  function describe(result) {
    if (!result || result.fallback) {
      return { label: 'general', reason: 'No topic matched — reading the broadest area, life direction.' };
    }
    const words = (result.matched || []).slice(0, 4).join(', ');
    return { label: result.topic, reason: 'Matched: ' + (words || 'topic words') + ' · confidence ' + result.confidence.toLowerCase() + '.' };
  }

  return { TOPIC_ORDER, LEXICON, route, describe, normalize, hits };
});
