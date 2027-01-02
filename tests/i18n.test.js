/**
 * Language layer tests. The dictionary is the product here, so the tests guard
 * its shape: every entry translated into every script, no entry that silently
 * equals its key, and a token pass that never eats half a word — in any script.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../www/js/i18n.js');
const DATA = require('../www/js/i18n-data.js');

const CODES = ['en', 'hi', 'od', 'ta', 'te', 'bn'];
const NON_EN = CODES.filter(c => c !== 'en');

test('i18n: six languages, and English is the fallback', () => {
  assert.deepEqual(I.codes(), CODES);
  assert.equal(I.normalise('hi-IN'), 'hi');
  assert.equal(I.normalise('or'), 'od', 'Odia is also tagged "or"');
  assert.equal(I.normalise('od-IN'), 'od');
  assert.equal(I.normalise('ta-IN'), 'ta');
  assert.equal(I.normalise('te'), 'te');
  assert.equal(I.normalise('bn-BD'), 'bn');
  assert.equal(I.normalise('fr'), 'en');
  assert.equal(I.normalise(''), 'en');
  assert.equal(I.normalise(null), 'en');
  assert.deepEqual(Object.keys(I.TABS), ['today', 'chart', 'match', 'ask', 'ledger', 'audit', 'sky', 'more']);
  for (const words of Object.values(I.TABS)) {
    for (const code of NON_EN) assert.ok(words[code], 'tab word missing for ' + code);
  }
  // each language knows its own name, its BCP-47 tag and its tagline
  for (const lang of I.LANGUAGES) {
    assert.ok(lang.native && lang.label && lang.htmlLang, 'metadata for ' + lang.code);
    assert.ok(lang.tagline, 'tagline for ' + lang.code);
  }
  assert.equal(I.LANGUAGES.find(l => l.code === 'od').htmlLang, 'or', 'Odia is "or" in HTML');
});

test('i18n: every dictionary entry is translated into every script', () => {
  const entries = Object.entries(I.DICT);
  assert.ok(entries.length >= 145, 'a useful dictionary: ' + entries.length);
  for (const [key, value] of entries) {
    for (const code of NON_EN) {
      const text = value[code];
      assert.ok(text && text.trim(), `missing ${code}: ${key}`);
      // a key that is already Devanagari is its own Hindi translation
      if (code !== 'hi' || !/[\u0900-\u097F]/.test(key)) {
        assert.notEqual(text, key, `${code} is not a copy of the key: ${key}`);
      }
    }
    // the five scripts must actually differ from each other
    const seen = new Set(NON_EN.map(c => value[c]));
    assert.ok(seen.size >= 3, 'translations are not duplicates of one another: ' + key);
  }
});

test('i18n: the data file covers exactly the same keys as the engine', () => {
  assert.deepEqual(Object.keys(DATA.DICT).sort(), Object.keys(I.DICT).sort());
  assert.deepEqual(Object.keys(DATA.TOKENS).sort(), Object.keys(I.LATIN_TOKENS).sort());
  for (const key of Object.keys(DATA.DICT)) {
    for (const code of ['ta', 'te', 'bn']) assert.ok(DATA.DICT[key][code], key + ' ' + code);
  }
  for (const key of Object.keys(DATA.TOKENS)) {
    for (const code of ['ta', 'te', 'bn']) assert.ok(DATA.TOKENS[key][code], key + ' ' + code);
  }
});

test('i18n: t() leaves English alone and never invents a translation', () => {
  assert.equal(I.t('Tithi', 'en'), 'Tithi');
  assert.equal(I.t('Tithi', 'hi'), 'तिथि');
  assert.equal(I.t('Tithi', 'od'), 'ତିଥି');
  assert.equal(I.t('Tithi', 'ta'), 'திதி');
  assert.equal(I.t('Tithi', 'te'), 'తిథి');
  assert.equal(I.t('Tithi', 'bn'), 'তিথি');
  assert.equal(I.t('a sentence nobody translated', 'ta'), 'a sentence nobody translated');
  // a dated title is translated by rule, and keeps the date in every script
  assert.equal(I.t('पर्व · Festivals 2027', 'od'), 'ପର୍ବ 2027');
  assert.equal(I.t('पर्व · Festivals 2027', 'ta'), 'பண்டிகைகள் 2027');
  assert.equal(I.t('पर्व · Festivals 2027', 'bn'), 'উৎসব 2027');
  assert.equal(I.t('पंचांग · 2026-12-31', 'te'), 'పంచాంగం · 2026-12-31');
  assert.equal(I.t('All 30 festivals in 2026', 'ta'), 'மொத்தம் 30 பண்டிகைகள் · 2026');
});

test('i18n: whole words only, and Devanagari longest-first, in every script', () => {
  assert.equal(I.replaceTokens('Sunrise', 'hi'), 'Sunrise');
  assert.equal(I.replaceTokens('Sundial', 'ta'), 'Sundial');
  assert.equal(I.replaceTokens('Krishna Ashtami 74%', 'od'), 'କୃଷ୍ଣ ଅଷ୍ଟମୀ 74%');
  assert.equal(I.replaceTokens('Hasta 3 · Moon', 'hi'), 'हस्त 3 · चंद्र');
  assert.equal(I.replaceTokens('बुध Mercury', 'hi'), 'बुध Mercury', 'no double translation');
  // गुरु must not eat the start of गुरुवार — the trap, now checked in all scripts
  assert.equal(I.replaceTokens('गुरुवार', 'od'), 'ଗୁରୁବାର');
  assert.equal(I.replaceTokens('गुरुवार', 'ta'), 'வியாழன்');
  assert.equal(I.replaceTokens('गुरुवार', 'te'), 'గురువారం');
  assert.equal(I.replaceTokens('गुरुवार', 'bn'), 'বৃহস্পতিবার');
  assert.equal(I.replaceTokens('गुरुवार', 'hi'), 'गुरुवार', 'Hindi keeps Devanagari');
  assert.equal(I.replaceTokens('ଶୁକ୍ର', 'od'), 'ଶୁକ୍ର', 'Odia text is already Odia');
  // a Devanagari term the token table does not know still converts
  assert.equal(I.replaceTokens('अष्टोत्तरी', 'bn'), 'অষ্টোত্তরী');
  assert.equal(I.replaceTokens('साढ़े साती', 'ta'), 'சாடே சாதி');
});

test('i18n: ग्रह (planet) never eats ग्रहण (eclipse), in any script', () => {
  // before the eclipse terms existed, Tamil read सूर्य ग्रहण as "Sun planet"
  assert.equal(I.replaceTokens('खग्रास सूर्य ग्रहण', 'ta'), 'முழு சூரிய கிரகணம்');
  assert.equal(I.replaceTokens('उपच्छाया चंद्र ग्रहण', 'od'), 'ଉପଚ୍ଛାୟା ଚନ୍ଦ୍ରଗ୍ରହଣ');
  assert.equal(I.replaceTokens('कंकणाकृति सूर्य ग्रहण', 'bn'), 'বলয়গ্রাস সূর্যগ্রহণ');
  assert.equal(I.replaceTokens('खंडग्रास चंद्र ग्रहण', 'te'), 'పాక్షిక చంద్ర గ్రహణం');
  assert.equal(I.replaceTokens('ग्रह', 'ta'), 'கிரகம்', 'the planet is still the planet');
  // a heading the dictionary knows whole is translated whole, not token by token first
  assert.equal(I.t('ग्रहण · Next eclipse', 'od'), 'ପରବର୍ତ୍ତୀ ଗ୍ରହଣ');
});

test('i18n: a whole-phrase heading survives the token pass in the live DOM', () => {
  let JSDOM;
  try { ({ JSDOM } = require('jsdom')); } catch (err) { return; }
  const dom = new JSDOM('<div id="r"><h2>ग्रहण · Next eclipse</h2><div class="section-title">पर्व · Festivals 2027</div><span>खग्रास सूर्य ग्रहण · Solar eclipse · Total</span></div>');
  const root = dom.window.document.getElementById('r');
  const prev = I.current();
  try {
    I.setLanguage('od');
    I.translateTree(root, dom.window.document);
    assert.equal(root.querySelector('h2').textContent, 'ପରବର୍ତ୍ତୀ ଗ୍ରହଣ');
    assert.equal(root.querySelector('.section-title').textContent, 'ପର୍ବ 2027', 'the pattern wins over the token');
    assert.equal(root.querySelector('span').textContent, 'ଖଗ୍ରାସ ସୂର୍ଯ୍ୟଗ୍ରହଣ · Solar eclipse · Total');
  } finally {
    I.setLanguage(prev);
  }
});

test('i18n: the language survives a reload', () => {
  const store = new Map();
  global.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  try {
    assert.equal(I.setLanguage('hi'), 'hi');
    assert.equal(store.get(I.STORAGE_KEY), 'hi');
    assert.equal(I.load(), 'hi', 'the stored choice is read back');
    assert.equal(I.current(), 'hi');
    for (const code of CODES) {
      assert.equal(I.setLanguage(code), code);
      assert.equal(I.current(), code);
    }
    assert.equal(I.setLanguage('klingon'), 'en', 'unsupported codes fall back to English');
  } finally {
    delete global.localStorage;
  }
});

test('i18n: the technical vocabulary is not transliterated', () => {
  assert.equal(I.t('षड्बल · Six-fold strength', 'od'), 'ଷଡବଳ');
  assert.equal(I.t('षड्बल · Six-fold strength', 'ta'), 'ஷட்பலம்');
  assert.equal(I.t('विंशोपक बल · Twenty-point strength', 'te'), 'వింశోపక బలం');
  assert.equal(I.t('विंशोपक बल · Twenty-point strength', 'bn'), 'বিংশোপক বল');
  assert.equal(I.t('गोचर · Transits & Sade Sati', 'ta'), 'கோச்சாரம்');
  assert.equal(I.t('अष्टकूट · The eight kootas', 'hi'), 'अष्टकूट');
  assert.equal(I.t('अष्टकूट · The eight kootas', 'bn'), 'অষ্টকূট');
  // and a term with no settled translation stays in English on purpose
  assert.equal(I.LATIN_TOKENS.Placidus.ta, 'Placidus');
  assert.equal(I.LATIN_TOKENS.Placidus.bn, 'Placidus');
});
