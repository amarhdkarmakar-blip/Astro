/* Satya · भाषा · interface languages (English, हिन्दी, ଓଡ଼ିଆ) — UMD, pure
 *
 * A small translation layer rather than a rewrite: the UI is rendered in
 * English, then this module walks the DOM once and swaps the chrome — section
 * titles, card headings, buttons, table labels, weekdays, planet names, grades.
 *
 * Two things are deliberate.
 *
 * 1. It translates *labels*, never the explanatory notes. Satya's long notes
 *    are the argument the app makes; machine-ish translations of them would be
 *    worse than English. The app says so in the language card instead of
 *    pretending the whole interface is translated.
 *
 * 2. Odia and Hindi get the technical vocabulary, not a transliteration of the
 *    English: ଷଡବଳ, ବିଂଶୋପକ ବଳ, ଅଷ୍ଟକୂଟ, ଗୋଚର, ପ୍ରଶ୍ନ. If a term is untranslated it
 *    shows in English, which is honest; a wrong one would not be.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const data = isNode ? require('./i18n-data.js') : root.SatyaI18nData;
  const api = factory(data);
  if (isNode) module.exports = api;
  else root.SatyaI18n = api;
})(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';

  const STORAGE_KEY = 'satya.lang';

  const LANGUAGES = [
    { code: 'en', label: 'English', native: 'English', script: 'latin', htmlLang: 'en', tagline: 'The chart that keeps its receipts' },
    { code: 'hi', label: 'हिन्दी', native: 'हिन्दी', script: 'deva', htmlLang: 'hi', tagline: 'कुंडली जो अपने प्रमाण रखती है' },
    { code: 'od', label: 'ଓଡ଼ିଆ', native: 'ଓଡ଼ିଆ', script: 'odia', htmlLang: 'or', tagline: 'କୁଣ୍ଡଳୀ ଯିଏ ନିଜ ପ୍ରମାଣ ରଖେ' }
  ].concat(DATA ? DATA.LANGS : []);

  /** Tab bar labels: the word that replaces the Devanagari heading. */
  const TABS = {
    today: { hi: 'आज', od: 'ଆଜି' },
    chart: { hi: 'कुंडली', od: 'କୁଣ୍ଡଳୀ' },
    match: { hi: 'मिलान', od: 'ମିଳାନ' },
    ask: { hi: 'प्रश्न', od: 'ପ୍ରଶ୍ନ' },
    ledger: { hi: 'पंजी', od: 'ପଞ୍ଜି' },
    audit: { hi: 'परीक्षा', od: 'ପରୀକ୍ଷା' },
    sky: { hi: 'आकाश', od: 'ଆକାଶ' },
    more: { hi: 'अधिक', od: 'ଅଧିକ' }
  };

  /**
   * The dictionary. Keys are the exact strings the renderer emits; values are
   * { hi, od } in this file and { ta, te, bn } in js/i18n-data.js, merged below. Bilingual section titles drop their English half in Hindi and
   * become Odia in Odia.
   */
  const DICT = {
    /* ---- section titles */
    'अष्टकवर्ग · Ashtakavarga': { hi: 'अष्टकवर्ग', od: 'ଅଷ୍ଟକବର୍ଗ' },
    'उपग्रह · Shadow points (upagrahas)': { hi: 'उपग्रह', od: 'ଉପଗ୍ରହ' },
    'विशेष लग्न · Special lagnas': { hi: 'विशेष लग्न', od: 'ବିଶେଷ ଲଗ୍ନ' },
    'गोचर बल · Transit bindus (Ashtakavarga gochara)': { hi: 'गोचर बल', od: 'ଗୋଚର ବଳ' },
    'चन्द्र लग्न · Chandra Lagna — the Moon as first house': { hi: 'चन्द्र लग्न', od: 'ଚନ୍ଦ୍ର ଲଗ୍ନ' },
    'आपका डेटा · Your data': { hi: 'आपका डेटा', od: 'ଆପଣଙ୍କ ତଥ୍ୟ' },
    'उडु दशा · Nakshatra dashas': { hi: 'उडु दशा', od: 'ଉଡୁ ଦଶା' },
    'गोचर · Transits & Sade Sati': { hi: 'गोचर', od: 'ଗୋଚର' },
    'जन्म विवरण · Birth profile': { hi: 'जन्म विवरण', od: 'ଜନ୍ମ ବିବରଣୀ' },
    'जन्म समय संवेदनशीलता · Birth-time sensitivity': { hi: 'जन्म समय संवेदनशीलता', od: 'ଜନ୍ମ ସମୟ ସମ୍ବେଦନଶୀଳତା' },
    'पंजी · Prediction Ledger': { hi: 'पंजी', od: 'ପଞ୍ଜି' },
    'परीक्षा · Reading Audit': { hi: 'परीक्षा', od: 'ପରୀକ୍ଷା' },
    'प्रश्न · Ask your chart': { hi: 'प्रश्न', od: 'ପ୍ରଶ୍ନ' },
    'प्रश्न कुंडली · Prashna chart': { hi: 'प्रश्न कुंडली', od: 'ପ୍ରଶ୍ନ କୁଣ୍ଡଳୀ' },
    'फलादेश · Your evidence-backed reading': { hi: 'फलादेश', od: 'ଫଳାଦେଶ' },
    'How we read your question': { hi: 'आपके प्रश्न को हम कैसे पढ़ते हैं', od: 'ଆପଣଙ୍କ ପ୍ରଶ୍ନକୁ ଆମେ କିପରି ପଢ଼ୁଛୁ' },
    'What we looked at': { hi: 'जिन बातों को हमने देखा', od: 'ଆମେ ଯାହା ଦେଖିଲୁ' },
    'chart facts': { hi: 'चार्ट के तथ्य', od: 'ଚାର୍ଟର ତଥ୍ୟ' },
    'Ask, but show your working.': { hi: 'पूछिए, लेकिन काम दिखाइए।', od: 'ପଚାରନ୍ତୁ, କିନ୍ତୁ କାର୍ଯ୍ୟ ଦେଖାନ୍ତୁ।' },
    'What is on your mind?': { hi: 'आपके मन में क्या है?', od: 'ଆପଣଙ୍କ ମନରେ କ’ଣ ଅଛି?' },
    'Generate evidence-backed reading': { hi: 'प्रमाण-आधारित पठन बनाइए', od: 'ପ୍ରମାଣ-ଆଧାରିତ ପଠନ କରନ୍ତୁ' },
    'मिलान · Compatibility (Ashtakoota)': { hi: 'मिलान', od: 'ମିଳାନ' },
    'मुहूर्त · Find a time': { hi: 'मुहूर्त', od: 'ମୁହୂର୍ତ୍ତ' },
    'योग एवं दोष · Yogas & doshas': { hi: 'योग एवं दोष', od: 'ଯୋଗ ଓ ଦୋଷ' },
    'विंशोत्तरी दशा · Vimshottari, five levels': { hi: 'विंशोत्तरी दशा', od: 'ବିଂଶୋତ୍ତରୀ ଦଶା' },
    'विंशोपक बल · Twenty-point strength': { hi: 'विंशोपक बल', od: 'ବିଂଶୋପକ ବଳ' },
    'षड्बल · Six-fold strength': { hi: 'षड्बल', od: 'ଷଡବଳ' },
    'ग्रहण · Eclipses, the next two years': { hi: 'ग्रहण · अगले दो वर्ष', od: 'ଗ୍ରହଣ · ଆଗାମୀ ଦୁଇ ବର୍ଷ' },
    'ग्रहण · Next eclipse': { hi: 'अगला ग्रहण', od: 'ପରବର୍ତ୍ତୀ ଗ୍ରହଣ' },
    'षड्बल विवरण · The six heads': { hi: 'षड्बल विवरण', od: 'ଷଡବଳ ବିବରଣୀ' },
    'वर्ग विश्व · Where the points came from': { hi: 'वर्ग विश्व', od: 'ବର୍ଗ ବିଶ୍ୱ' },
    'हमारा संकल्प · Our promise': { hi: 'हमारा संकल्प', od: 'ଆମର ସଂକଳ୍ପ' },
    'काल विभाग · Avoid / prefer': { hi: 'काल विभाग', od: 'କାଳ ବିଭାଗ' },
    'चौघड़िया · Choghadiya': { hi: 'चौघड़िया', od: 'ଚୌଘଡ଼ିଆ' },
    'जन्म पंचांग · Panchang at birth': { hi: 'जन्म पंचांग', od: 'ଜନ୍ମ ପଞ୍ଚାଙ୍ଗ' },
    'महादशा क्रम · Mahadasha sequence': { hi: 'महादशा क्रम', od: 'ମହାଦଶା କ୍ରମ' },
    'योगिनी दशा · Yogini': { hi: 'योगिनी दशा', od: 'ଯୋଗିନୀ ଦଶା' },
    'षोडशवर्ग · Divisional charts': { hi: 'षोडशवर्ग', od: 'ଷୋଡଶବର୍ଗ' },
    'होरा · Planetary hours': { hi: 'होरा', od: 'ହୋରା' },
    'वर्ष आगे · The year ahead': { hi: 'वर्ष आगे', od: 'ବର୍ଷ ଆଗକୁ' },
    'The next 12 months, to the day': { hi: 'आगामी 12 महीने, दिन-प्रतिदिन', od: 'ଆଗାମୀ 12 ମାସ, ଦିନକୁ ଦିନ' },
    'conjunct': { hi: 'युति', od: 'ଯୁତି' },
    'opposite': { hi: 'समसप्तम', od: 'ସମସପ୍ତମ' },
    'square': { hi: 'चतुष्कोण', od: 'ଚତୁଷ୍କୋଣ' },
    'sign ingress': { hi: 'राशि प्रवेश', od: 'ରାଶି ପ୍ରବେଶ' },
    'अंक ज्योतिष · Numerology': { hi: 'अंक ज्योतिष · Numerology', od: 'ଅଙ୍କ ଜ୍ୟୋତିଷ · Numerology' },
    'पंचांग पत्रिका · Panchang calendar': { hi: 'पंचांग पत्रिका · Panchang calendar', od: 'ପଞ୍ଚାଙ୍ଗ ପତ୍ରିକା · Panchang calendar' },
    'राशिफल · All twelve Moon signs': { hi: 'राशिफल · All twelve Moon signs', od: 'ରାଶିଫଳ · All twelve Moon signs' },
    'नाम अक्षर · Your name syllable': { hi: 'नाम अक्षर · Your name syllable', od: 'ନାମ ଅକ୍ଷର · Your name syllable' },
    'राशिफल · The next 30 days, as a table': { hi: 'राशिफल · अगले 30 दिन, सारणी में', od: 'ରାଶିଫଳ · ପରବର୍ତ୍ତୀ 30 ଦିନ, ସାରଣୀରେ' },
    'मेष': { hi: 'मेष', od: 'ମେଷ' },
    'वृषभ': { hi: 'वृषभ', od: 'ବୃଷଭ' },
    'मिथुन': { hi: 'मिथुन', od: 'ମିଥୁନ' },
    'कर्क': { hi: 'कर्क', od: 'କର୍କ' },
    'सिंह': { hi: 'सिंह', od: 'ସିଂହ' },
    'कन्या': { hi: 'कन्या', od: 'କନ୍ୟା' },
    'तुला': { hi: 'तुला', od: 'ତୁଳା' },
    'वृश्चिक': { hi: 'वृश्चिक', od: 'ବୃଶ୍ଚିକ' },
    'धनु': { hi: 'धनु', od: 'ଧନୁ' },
    'मकर': { hi: 'मकर', od: 'ମକର' },
    'कुंभ': { hi: 'କୁମ୍ଭ', od: 'କୁମ୍ଭ' },
    'मीन': { hi: 'मीन', od: 'ମୀନ' },
    'favourable': { hi: 'शुभ', od: 'ଶୁଭ' },
    'not favourable': { hi: 'अशुभ', od: 'ଅଶୁଭ' },
    'disputed': { hi: 'विवादित', od: 'ବିବାଦିତ' },
    'your Moon': { hi: 'आपका चन्द्र', od: 'ଆପଣଙ୍କ ଚନ୍ଦ୍ର' },
    'आज · Today': { hi: 'आज · Today', od: 'ଆଜି · Today' },
    '॥ दैनिक ॥': { hi: '॥ दैनिक ॥', od: '॥ ଦୈନିକ ॥' },
    'पंचांग · Panchang today': { hi: 'पंचांग · Panchang today', od: 'ପଞ୍ଚାଙ୍ଗ · Panchang today' },
    'आकाश अभी · The sky now': { hi: 'आकाश अभी · The sky now', od: 'ଆକାଶ ଏବେ · The sky now' },
    'कल से क्या बदला · What changed since yesterday': { hi: 'कल से क्या बदला · What changed since yesterday', od: 'କାଲିଠାରୁ କଣ ବଦଳିଲା · What changed since yesterday' },
    'पिछली बार से क्या बदला · What changed since your last visit': { hi: 'पिछली बार से क्या बदला · What changed since your last visit', od: 'ଗତ ଥରଠାରୁ କଣ ବଦଳିଲା · What changed since your last visit' },
    'गोचर संकेत · Transit flags': { hi: 'गोचर संकेत · Transit flags', od: 'ଗୋଚର ସଙ୍କେତ · Transit flags' },
    'आगे की तारीख़ें · Next exact dates': { hi: 'आगे की तारीख़ें · Next exact dates', od: 'ଆଗାମୀ ତାରିଖ · Next exact dates' },
    'तिथि': { hi: 'तिथि', od: 'ତିଥି' },
    'नक्षत्र': { hi: 'नक्षत्र', od: 'ନକ୍ଷତ୍ର' },
    'चन्द्र': { hi: 'चन्द्र', od: 'ଚନ୍ଦ୍ର' },
    'राशि': { hi: 'ରାଶି', od: 'ରାଶି' },
    'Relationship chart': { hi: 'संबंध कुंडली', od: 'ସମ୍ପର୍କ କୁଣ୍ଡଳୀ' },
    'Composite': { hi: 'समग्र', od: 'ସମଗ୍ର' },
    'Davison': { hi: 'डेविसन', od: 'ଡେଭିସନ' },
    'Overlay': { hi: 'अध्यारोपण', od: 'ଅଧ୍ୟାରୋପଣ' },
    'Derived charts': { hi: 'व्युत्पन्न कुंडली', od: 'ବ୍ୟୁତ୍ପନ୍ନ କୁଣ୍ଡଳୀ' },
    'Harmonic 9': { hi: 'नवांश हरमोनिक', od: 'ନବାଂଶ ହାର୍ମୋନିକ' },
    'Draconic': { hi: 'द्राकोणी', od: 'ଦ୍ରାକୋଣୀ' },
    'Progressed': { hi: 'प्रगति कुंडली', od: 'ପ୍ରଗତି କୁଣ୍ଡଳୀ' },
    'Solar arc': { hi: 'सूर्य चाप', od: 'ସୂର୍ଯ୍ୟ ଚାପ' },
    'Chart overlay': { hi: 'आकृति मिलान', od: 'ଆକୃତି ମିଳାନ' },
    'House overlay': { hi: 'भाव मिलान', od: 'ଭାବ ମିଳାନ' },
    'The shared clock': { hi: 'साझा घड़ी', od: 'ସାଝା ଘଡ଼ି' },
    'cross-contacts': { hi: 'पारस्परिक दृष्टि', od: 'ପାରସ୍ପରିକ ଦୃଷ୍ଟି' },
    'shared days': { hi: 'साझा दिन', od: 'ସାଝା ଦିନ' },
    'Your grahas in their houses': { hi: 'आपके ग्रह उनके भावों में', od: 'ଆପଣଙ୍କ ଗ୍ରହ ସେମାନଙ୍କ ଭାବରେ' },
    'Their grahas in your houses': { hi: 'उनके ग्रह आपके भावों में', od: 'ସେମାନଙ୍କ ଗ୍ରହ ଆପଣଙ୍କ ଭାବରେ' },
    'What this does not say': { hi: 'यह क्या नहीं कहता', od: 'ଏହା କଣ କହେ ନାହିଁ' },
    'North Indian': { hi: 'उत्तर भारतीय', od: 'ଉତ୍ତର ଭାରତୀୟ' },
    'South Indian': { hi: 'दक्षिण भारतीय', od: 'ଦକ୍ଷିଣ ଭାରତୀୟ' },
    'East Indian': { hi: 'पूर्व भारतीय', od: 'ପୂର୍ବ ଭାରତୀୟ' },
    'Wheel': { hi: 'चक्र', od: 'ଚକ୍ର' },
    'Add to calendar (.ics)': { hi: 'कैलेंडर में जोड़ें (.ics)', od: 'କ୍ୟାଲେଣ୍ଡରରେ ଯୋଡ଼ନ୍ତୁ (.ics)' },
    'Calendar exported': { hi: 'कैलेंडर निर्यात हुआ', od: 'କ୍ୟାଲେଣ୍ଡର ରପ୍ତାନି ହେଲା' },
    'activated': { hi: 'सक्रिय', od: 'ସକ୍ରିୟ' },
    'dasha': { hi: 'दशा', od: 'ଦଶା' },
    'केपी · उप-स्वामी (KP)': { hi: 'केपी · उप-स्वामी (KP)', od: 'କେପି · ଉପ-ସ୍ୱାମୀ (KP)' },
    'भाव कुस्प · Placidus cusps': { hi: 'भाव कुस्प', od: 'ଭାବ କସ୍ପ' },
    'ग्रह उप-स्वामी · Planetary sub-lords': { hi: 'ग्रह उप-स्वामी', od: 'ଗ୍ରହ ଉପ-ସ୍ୱାମୀ' },
    'कारक · Significators': { hi: 'कारक', od: 'କାରକ' },
    'चलित स्वामी · Ruling planets, now': { hi: 'चलित स्वामी, अभी', od: 'ଚଳିତ ସ୍ୱାମୀ, ବର୍ତ୍ତମାନ' },
    'Day lord': { hi: 'दिन स्वामी', od: 'ଦିନ ସ୍ୱାମୀ' },
    'Moon sign lord': { hi: 'चन्द्र राशि स्वामी', od: 'ଚନ୍ଦ୍ର ରାଶି ସ୍ୱାମୀ' },
    'Moon star lord': { hi: 'चन्द्र नक्षत्र स्वामी', od: 'ଚନ୍ଦ୍ର ନକ୍ଷତ୍ର ସ୍ୱାମୀ' },
    'Lagna sign lord': { hi: 'लग्न राशि स्वामी', od: 'ଲଗ୍ନ ରାଶି ସ୍ୱାମୀ' },
    'Lagna star lord': { hi: 'लग्न नक्षत्र स्वामी', od: 'ଲଗ୍ନ ନକ୍ଷତ୍ର ସ୍ୱାମୀ' },
    'Day choghadiya (8 slots)': { hi: 'दिन चौघड़िया (8 खंड)', od: 'ଦିନ ଚୌଘଡ଼ିଆ (8 ଖଣ୍ଡ)' },
    'Night choghadiya (8 slots)': { hi: 'रात्रि चौघड़िया (8 खंड)', od: 'ରାତ୍ରି ଚୌଘଡ଼ିଆ (8 ଖଣ୍ଡ)' },
    'All 24 horas': { hi: 'सभी 24 होरा', od: 'ସମସ୍ତ 24 ହୋରା' },
    'Sunrise': { hi: 'सूर्योदय', od: 'ସୂର୍ଯ୍ୟୋଦୟ' },
    'Sunset': { hi: 'सूर्यास्त', od: 'ସୂର୍ଯ୍ୟାସ୍ତ' },
    'अष्टकूट · The eight kootas': { hi: 'अष्टकूट', od: 'ଅଷ୍ଟକୂଟ' },
    'Logged claims': { hi: 'दर्ज दावे', od: 'ଦର୍ଜ ଦାବି' },
    'Manipulation signals': { hi: 'हेरफेर के संकेत', od: 'ହେରଫେର ସଙ୍କେତ' },

    /* ---- the language card itself */
    'भाषा · Language': { hi: 'भाषा', od: 'ଭାଷା' },
    'इंटरफ़ेस की भाषा': { hi: 'इंटरफ़ेस की भाषा', od: 'ଇଣ୍ଟରଫେସ ଭାଷା' },

    /* ---- card headings */
    'Which graha actually has strength': { hi: 'कौन सा ग्रह बलवान है', od: 'କେଉଁ ଗ୍ରହ ବଳବାନ' },
    'Does the dignity survive the vargas?': { hi: 'क्या गरिमा वर्गों में टिकती है?', od: 'ବର୍ଗରେ ମର୍ଯ୍ୟାଦା ରହିଥାଏ କି?' },
    'Time factors that moved the numbers': { hi: 'जिन समय-कारकों ने संख्या बदली', od: 'ଯେଉଁ ସମୟ ଉପାଦାନ ସଂଖ୍ୟା ବଦଳାଇଲା' },
    'How this was computed': { hi: 'यह कैसे निकाला गया', od: 'ଏହା କିପରି ଗଣନା ହେଲା' },
    'How these were cast': { hi: 'ये कैसे बने', od: 'ଏଗୁଡ଼ିକ କିପରି ଗଣନା ହେଲା' },
    'Apply to this chart?': { hi: 'इस कुंडली पर लागू?', od: 'ଏହି କୁଣ୍ଡଳୀରେ ଲାଗୁ?' },
    'Next festivals': { hi: 'आगामी पर्व', od: 'ଆଗାମୀ ପର୍ବ' },
    'What is the occasion?': { hi: 'अवसर क्या है?', od: 'ଅବସର କଣ?' },
    'Where the grahas are now': { hi: 'ग्रह अब कहाँ हैं', od: 'ଗ୍ରହମାନେ ଏବେ କେଉଁଠି' },
    'Graha positions': { hi: 'ग्रह स्थिति', od: 'ଗ୍ରହ ସ୍ଥିତି' },
    'What the chart shows': { hi: 'कुंडली क्या दिखाती है', od: 'କୁଣ୍ଡଳୀ କଣ ଦେଖାଏ' },
    'What your chart actually says': { hi: 'आपकी कुंडली वास्तव में क्या कहती है', od: 'ଆପଣଙ୍କ କୁଣ୍ଡଳୀ ପ୍ରକୃତରେ କଣ କହେ' },
    'Stability check': { hi: 'स्थिरता जाँच', od: 'ସ୍ଥିରତା ଯାଞ୍ଚ' },
    'Accuracy by topic': { hi: 'विषय-वार शुद्धता', od: 'ବିଷୟ ଅନୁସାରେ ଶୁଦ୍ଧତା' },
    'Import ledger': { hi: 'पंजी आयात', od: 'ପଞ୍ଜି ଆମଦାନୀ' },
    'Birth profile': { hi: 'जन्म विवरण', od: 'ଜନ୍ମ ବିବରଣୀ' },
    "Partner's birth details": { hi: 'साथी का जन्म विवरण', od: 'ସାଥୀଙ୍କ ଜନ୍ମ ବିବରଣୀ' },
    'Resolution note': { hi: 'संकल्प टिप्पणी', od: 'ସଂକଳ୍ପ ଟିପ୍ପଣୀ' },
    'Sarvashtakavarga by house': { hi: 'भाव-वार सर्वाष्टकवर्ग', od: 'ଭାବ ଅନୁସାରେ ସର୍ବାଷ୍ଟକବର୍ଗ' },
    'The eleven calculated points': { hi: 'ग्यारह गणना किए गए बिंदु', od: 'ଗଣନା କରାଯାଇଥିବା ଏଗାରଟି ବିନ୍ଦୁ' },
    'Five more doors on one chart': { hi: 'एक कुंडली, पाँच और दरवाज़े', od: 'ଗୋଟିଏ କୁଣ୍ଡଳୀ, ଆଉ ପାଞ୍ଚ ଦ୍ୱାର' },
    'Fixed to the Sun': { hi: 'सूर्य से निर्धारित', od: 'ସୂର୍ଯ୍ୟ ସହ ସଂଯୁକ୍ତ' },
    'Cut from the day itself': { hi: 'दिन से विभाजित', od: 'ଦିନରୁ ବିଭାଜିତ' },
    'Sade Sati': { hi: 'साढ़े साती', od: 'ସାଢ଼େ ସାତୀ' },

    /* ---- buttons and switch labels */
    'Edit birth profile': { hi: 'जन्म विवरण बदलें', od: 'ଜନ୍ମ ବିବରଣୀ ବଦଳାନ୍ତୁ' },
    'Export all data': { hi: 'सारा डेटा निर्यात करें', od: 'ସମସ୍ତ ତଥ୍ୟ ରପ୍ତାନି କରନ୍ତୁ' },
    'Erase everything': { hi: 'सब कुछ मिटाएँ', od: 'ସବୁ କିଛି ଲିଭାନ୍ତୁ' },
    'Kundli page (PDF-ready)': { hi: 'कुंडली पृष्ठ (PDF)', od: 'କୁଣ୍ଡଳୀ ପୃଷ୍ଠା (PDF)' },
    'Search the next 45 days': { hi: 'अगले 45 दिन खोजें', od: 'ଆଗାମୀ ୪୫ ଦିନ ଖୋଜନ୍ତୁ' },
    'Chart': { hi: 'कुंडली', od: 'କୁଣ୍ଡଳୀ' },
    'Match': { hi: 'मिलान', od: 'ମିଳାନ' },
    'Ask': { hi: 'प्रश्न', od: 'ପ୍ରଶ୍ନ' },
    'Ledger': { hi: 'पंजी', od: 'ପଞ୍ଜି' },
    'Audit': { hi: 'परीक्षा', od: 'ପରୀକ୍ଷା' },
    'More': { hi: 'अधिक', od: 'ଅଧିକ' },

    /* ---- common labels */
    'Sunrise / Sunset': { hi: 'सूर्योदय / सूर्यास्त', od: 'ସୂର୍ଯ୍ୟୋଦୟ / ସୂର୍ଯ୍ୟାସ୍ତ' },
    'Moon sign': { hi: 'चंद्र राशि', od: 'ଚନ୍ଦ୍ର ରାଶି' },
    'Nakshatra': { hi: 'नक्षत्र', od: 'ନକ୍ଷତ୍ର' },
    'Lagna': { hi: 'लग्न', od: 'ଲଗ୍ନ' },
    'Lagna lord': { hi: 'लग्नेश', od: 'ଲଗ୍ନେଶ' },
    'Ayanamsa': { hi: 'अयनांश', od: 'ଅୟନାଂଶ' },
    'Tithi': { hi: 'तिथि', od: 'ତିଥି' },
    'Nitya yoga': { hi: 'नित्य योग', od: 'ନିତ୍ୟ ଯୋଗ' },
    'Karana': { hi: 'करण', od: 'କରଣ' },
    'Rahu Kaal': { hi: 'राहु काल', od: 'ରାହୁ କାଳ' },
    'Gulika Kaal': { hi: 'गुलिक काल', od: 'ଗୁଲିକ କାଳ' },
    'Yamaganda': { hi: 'यमगंड', od: 'ଯମଗଣ୍ଡ' },
    'Abhijit (auspicious)': { hi: 'अभिजित (शुभ)', od: 'ଅଭିଜିତ (ଶୁଭ)' },
    'Durmuhurta': { hi: 'दुर्मुहूर्त', od: 'ଦୁର୍ମୁହୂର୍ତ୍ତ' },
    'Bhadra': { hi: 'भद्रा', od: 'ଭଦ୍ରା' },
    'Bhadra (Vishti)': { hi: 'भद्रा (विष्टि)', od: 'ଭଦ୍ରା (ବିଷ୍ଟି)' },
    'Varjyam': { hi: 'वर्ज्यम्', od: 'ବର୍ଜ୍ୟମ୍' },
    'Varjyam (visha ghati)': { hi: 'वर्ज्यम् (विष घटिका)', od: 'ବର୍ଜ୍ୟମ୍ (ବିଷ ଘଟିକା)' },
    'Amrit Kaal': { hi: 'अमृत काल', od: 'ଅମୃତ କାଳ' },
    'Avoid window now': { hi: 'अभी वर्जित समय', od: 'ଏବେ ବର୍ଜନୀୟ ସମୟ' },
    'Day length': { hi: 'दिनमान', od: 'ଦିନମାନ' },
    'Claims logged': { hi: 'दर्ज दावे', od: 'ଦର୍ଜ ଦାବି' },
    'Storage': { hi: 'भंडारण', od: 'ଭଣ୍ଡାରଣ' },
    'Offline cache': { hi: 'ऑफ़लाइन कैश', od: 'ଅଫଲାଇନ କ୍ୟାସ' },
    'Network calls': { hi: 'नेटवर्क कॉल', od: 'ନେଟୱର୍କ କଲ' },
    'Hash': { hi: 'हैश', od: 'ହ୍ୟାସ୍' },
    'Opens with': { hi: 'आरंभ', od: 'ଆରମ୍ଭ' },
    'Running now': { hi: 'अभी चल रहा', od: 'ବର୍ତ୍ତମାନ ଚାଲିଛି' },
    'balance': { hi: 'शेष', od: 'ଅବଶିଷ୍ଟ' },
    'past': { hi: 'बीता', od: 'ଗତ' },
    'day': { hi: 'दिन', od: 'ଦିନ' },
    'night': { hi: 'रात', od: 'ରାତି' },
    'Default udu dasha': { hi: 'मूल उडु दशा', od: 'ମୂଳ ଉଡୁ ଦଶା' },
    'Conditional dashas that apply': { hi: 'लागू सशर्त दशाएँ', od: 'ଲାଗୁ ଶର୍ତ୍ତୀୟ ଦଶା' },
    'Shodashavarga': { hi: 'षोडशवर्ग', od: 'ଷୋଡଶବର୍ଗ' },
    'Shadvarga': { hi: 'षड्वर्ग', od: 'ଷଡବର୍ଗ' },
    'Saptavarga': { hi: 'सप्तवर्ग', od: 'ସପ୍ତବର୍ଗ' },
    'Dashavarga': { hi: 'दशवर्ग', od: 'ଦଶବର୍ଗ' },

    /* ---- grades and qualities */
    'full results': { hi: 'पूर्ण फल', od: 'ପୂର୍ଣ୍ଣ ଫଳ' },
    'middling results': { hi: 'मध्यम फल', od: 'ମଧ୍ୟମ ଫଳ' },
    'some results': { hi: 'अल्प फल', od: 'ଅଳ୍ପ ଫଳ' },
    'cannot deliver': { hi: 'निष्फल', od: 'ନିଷ୍ଫଳ' },
    'best': { hi: 'उत्तम', od: 'ଉତ୍ତମ' },
    'good': { hi: 'शुभ', od: 'ଶୁଭ' },
    'neutral': { hi: 'सामान्य', od: 'ସାଧାରଣ' },
    'avoid': { hi: 'टालें', od: 'ଏଡ଼ାନ୍ତୁ' },
    'applies': { hi: 'लागू', od: 'ଲାଗୁ' },
    'partly applies': { hi: 'आंशिक लागू', od: 'ଆଂଶିକ ଲାଗୁ' },
    'does not apply': { hi: 'लागू नहीं', od: 'ଲାଗୁ ନାହିଁ' },
    'Shukla': { hi: 'शुक्ल', od: 'ଶୁକ୍ଳ' },
    'Krishna': { hi: 'कृष्ण', od: 'କୃଷ୍ଣ' },

    /* ---- weekdays */
    'Sunday': { hi: 'रविवार', od: 'ରବିବାର' },
    'Monday': { hi: 'सोमवार', od: 'ସୋମବାର' },
    'Tuesday': { hi: 'मंगलवार', od: 'ମଙ୍ଗଳବାର' },
    'Wednesday': { hi: 'बुधवार', od: 'ବୁଧବାର' },
    'Thursday': { hi: 'गुरुवार', od: 'ଗୁରୁବାର' },
    'Friday': { hi: 'शुक्रवार', od: 'ଶୁକ୍ରବାର' },
    'Saturday': { hi: 'शनिवार', od: 'ଶନିବାର' },

    /* ---- grahas and their sign names */
    'Sun': { hi: 'सूर्य', od: 'ସୂର୍ଯ୍ୟ' },
    'Moon': { hi: 'चंद्र', od: 'ଚନ୍ଦ୍ର' },
    'Mars': { hi: 'मंगल', od: 'ମଙ୍ଗଳ' },
    'Mercury': { hi: 'बुध', od: 'ବୁଧ' },
    'Jupiter': { hi: 'गुरु', od: 'ଗୁରୁ' },
    'Venus': { hi: 'शुक्र', od: 'ଶୁକ୍ର' },
    'Saturn': { hi: 'शनि', od: 'ଶନି' },
    'Rahu': { hi: 'राहु', od: 'ରାହୁ' },
    'Ketu': { hi: 'केतु', od: 'କେତୁ' },
    'Aries': { hi: 'मेष', od: 'ମେଷ' },
    'Taurus': { hi: 'वृष', od: 'ବୃଷ' },
    'Gemini': { hi: 'मिथुन', od: 'ମିଥୁନ' },
    'Cancer': { hi: 'कर्क', od: 'କର୍କଟ' },
    'Leo': { hi: 'सिंह', od: 'ସିଂହ' },
    'Virgo': { hi: 'कन्या', od: 'କନ୍ୟା' },
    'Libra': { hi: 'तुला', od: 'ତୁଳା' },
    'Scorpio': { hi: 'वृश्चिक', od: 'ବିଛା' },
    'Sagittarius': { hi: 'धनु', od: 'ଧନୁ' },
    'Capricorn': { hi: 'मकर', od: 'ମକର' },
    'Aquarius': { hi: 'कुंभ', od: 'କୁମ୍ଭ' },
    'Pisces': { hi: 'मीन', od: 'ମୀନ' }
  };

  /**
   * Word-level tables, for the data strings the engine emits inside a sentence:
   * "Krishna Ashtami 74%", "Hasta 3 · Moon", "बुध Mercury". Whole words only,
   * longest first, so गुरु never eats the start of गुरुवार.
   */
  const LATIN_TOKENS = {
    /* grahas */
    Sun: { hi: 'सूर्य', od: 'ସୂର୍ଯ୍ୟ' }, Moon: { hi: 'चंद्र', od: 'ଚନ୍ଦ୍ର' },
    Mars: { hi: 'मंगल', od: 'ମଙ୍ଗଳ' }, Mercury: { hi: 'बुध', od: 'ବୁଧ' },
    Jupiter: { hi: 'गुरु', od: 'ଗୁରୁ' }, Venus: { hi: 'शुक्र', od: 'ଶୁକ୍ର' },
    Saturn: { hi: 'शनि', od: 'ଶନି' }, Rahu: { hi: 'राहु', od: 'ରାହୁ' }, Ketu: { hi: 'केतु', od: 'କେତୁ' },
    /* signs */
    Aries: { hi: 'मेष', od: 'ମେଷ' }, Taurus: { hi: 'वृष', od: 'ବୃଷ' },
    Gemini: { hi: 'मिथुन', od: 'ମିଥୁନ' }, Cancer: { hi: 'कर्क', od: 'କର୍କଟ' },
    Leo: { hi: 'सिंह', od: 'ସିଂହ' }, Virgo: { hi: 'कन्या', od: 'କନ୍ୟା' },
    Libra: { hi: 'तुला', od: 'ତୁଳା' }, Scorpio: { hi: 'वृश्चिक', od: 'ବିଛା' },
    Sagittarius: { hi: 'धनु', od: 'ଧନୁ' }, Capricorn: { hi: 'मकर', od: 'ମକର' },
    Aquarius: { hi: 'कुंभ', od: 'କୁମ୍ଭ' }, Pisces: { hi: 'मीन', od: 'ମୀନ' },
    /* weekdays */
    Sunday: { hi: 'रविवार', od: 'ରବିବାର' }, Monday: { hi: 'सोमवार', od: 'ସୋମବାର' },
    Tuesday: { hi: 'मंगलवार', od: 'ମଙ୍ଗଳବାର' }, Wednesday: { hi: 'बुधवार', od: 'ବୁଧବାର' },
    Thursday: { hi: 'गुरुवार', od: 'ଗୁରୁବାର' }, Friday: { hi: 'शुक्रवार', od: 'ଶୁକ୍ରବାର' },
    Saturday: { hi: 'शनिवार', od: 'ଶନିବାର' },
    /* paksha and tithi */
    Shukla: { hi: 'शुक्ल', od: 'ଶୁକ୍ଳ' }, Krishna: { hi: 'कृष्ण', od: 'କୃଷ୍ଣ' },
    Pratipada: { hi: 'प्रतिपदा', od: 'ପ୍ରତିପଦା' }, Dwitiya: { hi: 'द्वितीया', od: 'ଦ୍ୱିତୀୟା' },
    Tritiya: { hi: 'तृतीया', od: 'ତୃତୀୟା' }, Chaturthi: { hi: 'चतुर्थी', od: 'ଚତୁର୍ଥୀ' },
    Panchami: { hi: 'पंचमी', od: 'ପଞ୍ଚମୀ' }, Shashthi: { hi: 'षष्ठी', od: 'ଷଷ୍ଠୀ' },
    Saptami: { hi: 'सप्तमी', od: 'ସପ୍ତମୀ' }, Ashtami: { hi: 'अष्टमी', od: 'ଅଷ୍ଟମୀ' },
    Navami: { hi: 'नवमी', od: 'ନବମୀ' }, Dashami: { hi: 'दशमी', od: 'ଦଶମୀ' },
    Ekadashi: { hi: 'एकादशी', od: 'ଏକାଦଶୀ' }, Dwadashi: { hi: 'द्वादशी', od: 'ଦ୍ୱାଦଶୀ' },
    Trayodashi: { hi: 'त्रयोदशी', od: 'ତ୍ରୟୋଦଶୀ' }, Chaturdashi: { hi: 'चतुर्दशी', od: 'ଚତୁର୍ଦ୍ଦଶୀ' },
    Purnima: { hi: 'पूर्णिमा', od: 'ପୂର୍ଣ୍ଣିମା' }, Amavasya: { hi: 'अमावस्या', od: 'ଅମାବାସ୍ୟା' },
    /* nakshatra */
    Ashwini: { hi: 'अश्विनी', od: 'ଅଶ୍ୱିନୀ' }, Bharani: { hi: 'भरणी', od: 'ଭରଣୀ' },
    Krittika: { hi: 'कृत्तिका', od: 'କୃତ୍ତିକା' }, Rohini: { hi: 'रोहिणी', od: 'ରୋହିଣୀ' },
    Mrigashira: { hi: 'मृगशिरा', od: 'ମୃଗଶିରା' }, Ardra: { hi: 'आर्द्रा', od: 'ଆର୍ଦ୍ରା' },
    Punarvasu: { hi: 'पुनर्वसु', od: 'ପୁନର୍ବସୁ' }, Pushya: { hi: 'पुष्य', od: 'ପୁଷ୍ୟା' },
    Ashlesha: { hi: 'आश्लेषा', od: 'ଆଶ୍ଲେଷା' }, Magha: { hi: 'मघा', od: 'ମଘା' },
    Hasta: { hi: 'हस्त', od: 'ହସ୍ତା' }, Chitra: { hi: 'चित्रा', od: 'ଚିତ୍ରା' },
    Swati: { hi: 'स्वाति', od: 'ସ୍ୱାତୀ' }, Vishakha: { hi: 'विशाखा', od: 'ବିଶାଖା' },
    Anuradha: { hi: 'अनुराधा', od: 'ଅନୁରାଧା' }, Jyeshtha: { hi: 'ज्येष्ठा', od: 'ଜ୍ୟେଷ୍ଠା' },
    Mula: { hi: 'मूल', od: 'ମୂଳା' }, Shravana: { hi: 'श्रवण', od: 'ଶ୍ରବଣା' },
    Dhanishta: { hi: 'धनिष्ठा', od: 'ଧନିଷ୍ଠା' }, Shatabhisha: { hi: 'शतभिषा', od: 'ଶତଭିଷା' },
    Revati: { hi: 'रेवती', od: 'ରେବତୀ' },
    /* choghadiya */
    Udveg: { hi: 'उद्वेग', od: 'ଉଦ୍ବେଗ' }, Char: { hi: 'चर', od: 'ଚର' },
    Labh: { hi: 'लाभ', od: 'ଲାଭ' }, Amrit: { hi: 'अमृत', od: 'ଅମୃତ' },
    Kaal: { hi: 'काल', od: 'କାଳ' }, Shubh: { hi: 'शुभ', od: 'ଶୁଭ' }, Rog: { hi: 'रोग', od: 'ରୋଗ' },
    /* karana */
    Kimstughna: { hi: 'किंस्तुघ्न', od: 'କିଂସ୍ତୁଘ୍ନ' }, Bava: { hi: 'बव', od: 'ବବ' },
    Balava: { hi: 'बालव', od: 'ବାଲବ' }, Kaulava: { hi: 'कौलव', od: 'କୌଳବ' },
    Taitila: { hi: 'तैतिल', od: 'ତୈତିଳ' }, Gara: { hi: 'गर', od: 'ଗର' },
    Vanija: { hi: 'वणिज', od: 'ବଣିଜ' }, Vishti: { hi: 'विष्टि', od: 'ବିଷ୍ଟି' },
    Shakuni: { hi: 'शकुनि', od: 'ଶକୁନି' }, Chatushpada: { hi: 'चतुष्पद', od: 'ଚତୁଷ୍ପଦ' },
    Naga: { hi: 'नाग', od: 'ନାଗ' },
    now: { hi: 'अभी', od: 'ବର୍ତ୍ତମାନ' },
    bhava: { hi: 'भाव', od: 'ଭାବ' }, lagna: { hi: 'लग्न', od: 'ଲଗ୍ନ' },
    Placidus: { hi: 'प्लासिडस', od: 'ପ୍ଲାସିଡସ' }, vara: { hi: 'वार', od: 'ବାର' },
    paksha: { hi: 'पक्ष', od: 'ପକ୍ଷ' }, hora: { hi: 'होरा', od: 'ହୋରା' },
    Mahadasha: { hi: 'महादशा', od: 'ମହାଦଶା' }, Antara: { hi: 'अंतर', od: 'ଅନ୍ତର' },
    antara: { hi: 'अंतर', od: 'ଅନ୍ତର' }, mahadasha: { hi: 'महादशा', od: 'ମହାଦଶା' }
  };

  /** Devanagari data tokens, mapped to Odia in Odia mode only. */
  const DEVA_TO_ODIA = {
    'सूर्य': 'ସୂର୍ଯ୍ୟ', 'चंद्र': 'ଚନ୍ଦ୍ର', 'चन्द्र': 'ଚନ୍ଦ୍ର', 'मंगल': 'ମଙ୍ଗଳ', 'बुध': 'ବୁଧ',
    'गुरु': 'ଗୁରୁ', 'शुक्र': 'ଶୁକ୍ର', 'शनि': 'ଶନି', 'राहु': 'ରାହୁ', 'केतु': 'କେତୁ',
    'मेष': 'ମେଷ', 'वृष': 'ବୃଷ', 'मिथुन': 'ମିଥୁନ', 'कर्क': 'କର୍କଟ', 'सिंह': 'ସିଂହ',
    'कन्या': 'କନ୍ୟା', 'तुला': 'ତୁଳା', 'वृश्चिक': 'ବିଛା', 'धनु': 'ଧନୁ', 'मकर': 'ମକର',
    'कुंभ': 'କୁମ୍ଭ', 'मीन': 'ମୀନ',
    'रविवार': 'ରବିବାର', 'सोमवार': 'ସୋମବାର', 'मंगलवार': 'ମଙ୍ଗଳବାର', 'बुधवार': 'ବୁଧବାର',
    'गुरुवार': 'ଗୁରୁବାର', 'शुक्रवार': 'ଶୁକ୍ରବାର', 'शनिवार': 'ଶନିବାର',
    'उद्वेग': 'ଉଦ୍ବେଗ', 'चर': 'ଚର', 'लाभ': 'ଲାଭ', 'अमृत': 'ଅମୃତ', 'काल': 'କାଳ',
    'शुभ': 'ଶୁଭ', 'रोग': 'ରୋଗ', 'साढ़े साती': 'ସାଢ଼େ ସାତୀ',
    'पंचांग': 'ପଞ୍ଚାଙ୍ଗ', 'पर्व': 'ପର୍ବ',
    'तारा': 'ତାରା', 'उप': 'ଉପ',
    // eclipses: whole terms, so ग्रह (graha) can never be read out of ग्रहण (grahan)
    'सूर्य ग्रहण': 'ସୂର୍ଯ୍ୟଗ୍ରହଣ', 'चंद्र ग्रहण': 'ଚନ୍ଦ୍ରଗ୍ରହଣ', 'ग्रहण': 'ଗ୍ରହଣ',
    'खग्रास': 'ଖଗ୍ରାସ', 'खंडग्रास': 'ଖଣ୍ଡଗ୍ରାସ', 'कंकणाकृति': 'କଙ୍କଣାକୃତି', 'संकर': 'ସଙ୍କର', 'उपच्छाया': 'ଉପଚ୍ଛାୟା',
    'अष्टोत्तरी': 'ଅଷ୍ଟୋତ୍ତରୀ', 'षोडशोत्तरी': 'ଷୋଡଶୋତ୍ତରୀ',
    'विंशोत्तरी': 'ବିଂଶୋତ୍ତରୀ', 'योगिनी': 'ଯୋଗିନୀ',
    'विष्कुम्भ': 'ବିଷ୍କୁମ୍ଭ', 'प्रीति': 'ପ୍ରୀତି', 'आयुष्मान': 'ଆୟୁଷ୍ମାନ', 'सौभाग्य': 'ସୌଭାଗ୍ୟ',
    'शोभन': 'ଶୋଭନ', 'अतिगण्ड': 'ଅତିଗଣ୍ଡ', 'सुकर्मा': 'ସୁକର୍ମା', 'धृति': 'ଧୃତି',
    'शूल': 'ଶୂଳ', 'गण्ड': 'ଗଣ୍ଡ', 'वृद्धि': 'ବୃଦ୍ଧି', 'ध्रुव': 'ଧ୍ରୁବ',
    'व्याघात': 'ବ୍ୟାଘାତ', 'हर्षण': 'ହର୍ଷଣ', 'वज्र': 'ବଜ୍ର', 'सिद्धि': 'ସିଦ୍ଧି',
    'व्यतीपात': 'ବ୍ୟତିପାତ', 'वरीयान': 'ବରୀୟାନ', 'परिघ': 'ପରିଘ', 'शिव': 'ଶିବ',
    'सिद्ध': 'ସିଦ୍ଧ', 'साध्य': 'ସାଧ୍ୟ', 'ब्रह्म': 'ବ୍ରହ୍ମା', 'इन्द्र': 'ଇନ୍ଦ୍ର',
    'वैधृति': 'ବୈଧୃତି'
  };

  const DEVA_ODIA_KEYS = Object.keys(DEVA_TO_ODIA).sort((a, b) => b.length - a.length);
  const LATIN_KEYS = Object.keys(LATIN_TOKENS).sort((a, b) => b.length - a.length);
  const LATIN_RE = new RegExp('\\b(' + LATIN_KEYS.join('|') + ')\\b', 'g');

  /** Strings that carry a number, translated by rule. */

  /* ---- merge the three additional languages (js/i18n-data.js) ---- */
  for (const [key, words] of Object.entries(DATA ? DATA.TABS : {})) {
    TABS[key] = Object.assign({}, TABS[key], words);
  }
  for (const [key, words] of Object.entries(DATA ? DATA.DICT : {})) {
    DICT[key] = Object.assign({}, DICT[key], words);
  }
  for (const [key, words] of Object.entries(DATA ? DATA.TOKENS : {})) {
    LATIN_TOKENS[key] = Object.assign({}, LATIN_TOKENS[key], words);
  }

  const PATTERNS = [
    { re: /^पर्व · Festivals (\d{4})$/, hi: m => `पर्व ${m[1]}`, od: m => `ପର୍ବ ${m[1]}` },
    { re: /^उडु दशा · Nakshatra dashas$/, hi: () => 'उडु दशा', od: () => 'ଉଡୁ ଦଶା' },
    { re: /^पंचांग · (.+)$/, hi: m => `पंचांग · ${m[1]}`, od: m => `ପଞ୍ଚାଙ୍ଗ · ${m[1]}` },
    { re: /^मिलान · (.+) × (.+)$/, hi: m => `मिलान · ${m[1]} × ${m[2]}`, od: m => `ମିଳାନ · ${m[1]} × ${m[2]}` },
    { re: /^All (\d+) festivals in (\d{4})$/, hi: m => `सभी ${m[1]} पर्व · ${m[2]}`, od: m => `ସମସ୍ତ ${m[1]} ପର୍ବ · ${m[2]}` },
    { re: /^अष्टकूट · (.+)$/, hi: m => `अष्टकूट · ${m[1]}`, od: m => `ଅଷ୍ଟକୂଟ · ${m[1]}` }
  ];

  /* Tamil, Telugu and Bengali share the same regexes with {1}/{2} placeholders. */
  if (DATA) {
    for (const row of DATA.PATTERNS) {
      const re = new RegExp(row.re);
      PATTERNS.push({
        re,
        ta: m => fill(row.ta, m), te: m => fill(row.te, m), bn: m => fill(row.bn, m)
      });
    }
  }

  function fill(template, m) {
    return String(template).replace(/\{(\d)\}/g, (_, i) => (m[Number(i)] || ''));
  }

  let lang = 'en';

  function codes() { return LANGUAGES.map(l => l.code); }

  function isSupported(code) { return codes().includes(code); }

  function normalise(code) {
    const c = String(code || '').trim().toLowerCase();
    if (isSupported(c)) return c;
    if (c.startsWith('hi')) return 'hi';
    if (c.startsWith('or') || c.startsWith('od')) return 'od';
    if (c.startsWith('ta')) return 'ta';
    if (c.startsWith('te')) return 'te';
    if (c.startsWith('bn')) return 'bn';
    return 'en';
  }

  /** Translate one string; returns it unchanged when there is no translation. */
  function t(text, code) {
    const target = normalise(code || lang);
    if (target === 'en') return text;
    const key = String(text == null ? '' : text).trim();
    const hit = DICT[key];
    if (hit && hit[target]) return hit[target];
    for (const p of PATTERNS) {
      const m = key.match(p.re);
      if (m && typeof p[target] === 'function') return p[target](m);
    }
    return text;
  }

  function load() {
    try {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      lang = normalise(stored || 'en');
    } catch (e) {
      lang = 'en';
    }
    return lang;
  }

  function save(code) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, code);
    } catch (e) { /* private mode: the choice simply does not survive a reload */ }
  }

  const SKIP_TAGS = ['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT'];

  /** Latin words, skipped when the row already carries the same word in script. */
  function replaceLatin(raw, target, context) {
    let out = '';
    let last = 0;
    LATIN_RE.lastIndex = 0;
    let m;
    while ((m = LATIN_RE.exec(raw))) {
      const word = m[1];
      const hit = LATIN_TOKENS[word];
      const mapped = hit && hit[target];
      out += raw.slice(last, m.index);
      const seen = mapped && (raw.includes(mapped) || out.includes(mapped) || (context && context.includes(mapped)));
      out += (mapped && !seen) ? mapped : word;
      last = m.index + word.length;
    }
    out += raw.slice(last);
    return out;
  }

  /* Devanagari → target script, longest token first so गुरु never eats गुरुवार.
   * Odia uses its own hand-built table; Tamil, Telugu and Bengali go through the
   * Hindi column of the token table, so one term never needs translating twice. */
  const DEVA_TO_KEY = {};
  for (const [key, words] of Object.entries(LATIN_TOKENS)) {
    if (words.hi && !DEVA_TO_KEY[words.hi]) DEVA_TO_KEY[words.hi] = key;
  }
  if (DATA) for (const deva of Object.keys(DATA.DEVA)) DEVA_TO_KEY[deva] = null;
  const DEVA_KEYS = Object.keys(DEVA_TO_KEY).sort((a, b) => b.length - a.length);

  function devaWord(deva, target) {
    const key = DEVA_TO_KEY[deva];
    if (key) {
      const words = LATIN_TOKENS[key];
      if (words && words[target]) return words[target];
    }
    if (DATA && DATA.DEVA[deva] && DATA.DEVA[deva][target]) return DATA.DEVA[deva][target];
    if (DEVA_TO_ODIA[deva] && target === 'od') return DEVA_TO_ODIA[deva];
    return null;
  }

  function replaceDevanagari(raw, target) {
    if (target === 'hi' || !/[\u0900-\u097F]/.test(raw)) return raw;
    let out = raw;
    for (const deva of DEVA_KEYS) {
      if (!out.includes(deva)) continue;
      const mapped = devaWord(deva, target);
      if (mapped) out = out.split(deva).join(mapped);
    }
    if (target === 'od') {
      for (const deva of DEVA_ODIA_KEYS) {
        if (out.includes(deva)) out = out.split(deva).join(DEVA_TO_ODIA[deva]);
      }
    }
    return out;
  }

  function replaceTokens(raw, target, context) {
    return replaceLatin(replaceDevanagari(raw, target), target, context);
  }

  /** One text node: exact dictionary hit first, then a pattern, then word tokens. */
  function translateSegment(raw, target) {
    const key = raw.trim();
    const whole = t(key, target);
    if (whole !== key) return raw.replace(key, whole);
    return replaceTokens(raw, target);
  }

  /** Swap every matching text node under `root`. Safe to run on every render. */
  function translateTree(root, doc) {
    const target = lang;
    if (!root || !doc) return 0;
    if (target === 'en') return 0;
    let changed = 0;
    const walker = doc.createTreeWalker(root, 4 /* SHOW_TEXT */);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const usable = nodes.filter(node => {
      const parent = node.parentNode;
      if (!parent || SKIP_TAGS.includes(parent.tagName)) return false;
      // the tab bar is written by applyChrome, not by the dictionary
      if (parent.closest && parent.closest('.tab-label')) return false;
      // single-character nodes matter when the character is a digit or a letter
      // in an Indic script; an isolated Latin letter does not
      return node.nodeValue.trim().length > 1 || /[\u0900-\u097F\u0980-\u0DFF]/.test(node.nodeValue);
    });

    // Pass 1 — Devanagari data tokens into the target script, so pass 2 can see
    // the twin and refuse to print the same word twice in one row.
    if (target !== 'hi') {
      for (const node of usable) {
        // A node the dictionary (or a pattern) translates whole is left for pass 2:
        // converting its tokens first would hide it from the lookup, so
        // "ग्रहण · Next eclipse" would come out half-converted instead of whole.
        const whole = node.nodeValue.trim();
        if (whole && t(whole, target) !== whole) continue;
        const swapped = replaceDevanagari(node.nodeValue, target);
        if (swapped !== node.nodeValue) { node.nodeValue = swapped; changed++; }
      }
    }

    // Pass 2 — dictionary, patterns, then whole-word Latin tokens.
    for (const node of usable) {
      const raw = node.nodeValue;
      const key = raw.trim();
      if (!key) continue;
      const whole = t(key, target);
      if (whole !== key) { node.nodeValue = raw.replace(key, whole); changed++; continue; }
      const cell = node.parentNode;
      const row = (cell && cell.closest && cell.closest('.slot, .kv, .shad-row, .fest-row, .muhurat-row, tr, li')) || cell;
      const context = row ? row.textContent : '';
      const out = replaceLatin(raw, target, context);
      if (out !== raw) { node.nodeValue = out; changed++; }
    }

    // Devanagari is the target script in Hindi, so there is nothing to sweep.
    if (target === 'hi') return changed;

    // Pass 3 — nothing may be left in Devanagari. A term the tables do not know
    // is dropped rather than shown, but only when the same row already carries
    // it in Latin script; an isolated devanagari label is left alone rather than
    // blanked out.
    for (const node of usable) {
      const raw = node.nodeValue;
      if (!/[\u0900-\u097F]/.test(raw)) continue;
      const cell = node.parentNode;
      const row = (cell && cell.closest && cell.closest('.slot, .kv, .shad-row, .fest-row, .muhurat-row, tr, li')) || cell;
      const context = row ? row.textContent : '';
      const latinTwin = /[A-Za-z]{3,}/.test(context.replace(raw, ''));
      // a stray danda or a lone combining mark carries no meaning either way
      let out = raw.replace(/[\u0900-\u097F\u200c\u200d]+/g, latinTwin ? ' ' : '');
      if (!latinTwin) {
        const swept = out.replace(/[\u200c\u200d\u093E-\u094F\u0951-\u0957\u0962\u0963]+/g, '')
          .replace(/[॥|]+/g, '').replace(/\s{2,}/g, ' ').trim();
        if (swept !== raw.trim()) { node.nodeValue = swept; changed++; }
        continue;
      }
      out = out.replace(/\s{2,}/g, ' ').replace(/^[\s·›,:/|]+/, '').replace(/[\s·›,:/|]+$/, '').trim();
      if (out !== raw.trim()) { node.nodeValue = out; changed++; }
    }
    return changed;
  }

  /** Set the tab bar words and the document language. */
  function applyChrome(doc) {
    if (!doc) return;
    const html = doc.documentElement;
    const meta = LANGUAGES.find(l => l.code === lang) || LANGUAGES[0];
    if (html) html.setAttribute('lang', meta.htmlLang || lang);
    const body = doc.body;
    if (body) {
      body.classList.remove(...LANGUAGES.map(l => 'lang-' + l.code));
      body.classList.add('lang-' + lang);
    }
    for (const [key, words] of Object.entries(TABS)) {
      const label = doc.querySelector(`[data-tab="${key}"] .tab-label`);
      if (!label) continue;
      const first = Array.from(label.childNodes).find(n => n.nodeType === 3 && n.nodeValue.trim());
      if (first) first.nodeValue = lang === 'en' ? first.nodeValue : words[lang];
    }
    const tagline = doc.querySelector('.brand-tag');
    if (tagline) tagline.textContent = meta.tagline || meta.label;
  }

  /** Full pass: chrome + tree. Called after every render. */
  function apply(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return 0;
    load();
    applyChrome(d);
    return lang === 'en' ? 0 : translateTree(d.body || d, d);
  }

  function setLanguage(code, doc) {
    lang = normalise(code);
    save(lang);
    if (doc) { applyChrome(doc); translateTree(doc.body, doc); }
    return lang;
  }

  function current() { return lang; }

  return {
    STORAGE_KEY, LANGUAGES, TABS, DICT, PATTERNS, DEVA_TO_ODIA,
    LATIN_TOKENS, codes, isSupported, normalise, t, load, save, current, setLanguage,
    translateSegment, replaceTokens,
    translateTree, applyChrome, apply
  };
});
