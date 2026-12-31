/**
 * Language layer tests. The dictionary is the product here, so the tests guard
 * its shape: every entry translated into both scripts, no entry that silently
 * equals its key, and a token pass that never eats half a word.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../www/js/i18n.js');

test('i18n: three languages, and English is the fallback', () => {
  assert.deepEqual(I.codes(), ['en', 'hi', 'od']);
  assert.equal(I.normalise('hi-IN'), 'hi');
  assert.equal(I.normalise('or'), 'od', 'Odia is also tagged "or"');
  assert.equal(I.normalise('od-IN'), 'od');
  assert.equal(I.normalise('fr'), 'en');
  assert.equal(I.normalise(''), 'en');
  assert.equal(I.normalise(null), 'en');
  assert.deepEqual(Object.keys(I.TABS), ['chart', 'match', 'ask', 'ledger', 'audit', 'more']);
  for (const words of Object.values(I.TABS)) {
    assert.ok(words.hi && words.od, 'every tab has both scripts');
  }
});

test('i18n: every dictionary entry is translated into both scripts', () => {
  const entries = Object.entries(I.DICT);
  assert.ok(entries.length >= 120, 'a useful dictionary: ' + entries.length);
  for (const [key, value] of entries) {
    assert.ok(value.hi && value.hi.trim(), 'missing Hindi: ' + key);
    assert.ok(value.od && value.od.trim(), 'missing Odia: ' + key);
    // a key that is already Devanagari is its own Hindi translation
    if (!/[\u0900-\u097F]/.test(key)) {
      assert.notEqual(value.hi, key, 'Hindi is not a copy of the English: ' + key);
    }
    assert.notEqual(value.od, key, 'Odia is not a copy of the English: ' + key);
    assert.notEqual(value.hi, value.od, 'the two languages differ: ' + key);
  }
});

test('i18n: t() leaves English alone and never invents a translation', () => {
  assert.equal(I.t('Tithi', 'en'), 'Tithi');
  assert.equal(I.t('Tithi', 'hi'), 'तिथि');
  assert.equal(I.t('Tithi', 'od'), 'ତିଥି');
  assert.equal(I.t('a sentence nobody translated', 'hi'), 'a sentence nobody translated');
  // a dated title is translated by rule, and keeps the date
  assert.equal(I.t('पर्व · Festivals 2027', 'od'), 'ପର୍ବ 2027');
  assert.equal(I.t('पंचांग · 2026-12-31', 'hi'), 'पंचांग · 2026-12-31');
  assert.equal(I.t('पंचांग · 2026-12-31', 'od'), 'ପଞ୍ଚାଙ୍ଗ · 2026-12-31');
  assert.equal(I.t('All 30 festivals in 2026', 'od'), 'ସମସ୍ତ 30 ପର୍ବ · 2026');
});

test('i18n: whole words only, and Devanagari longest-first', () => {
  // a token inside a longer English word must not be touched
  const H = I.LATIN_TOKENS;
  assert.equal(I.replaceTokens('Sunrise', 'hi'), 'Sunrise');
  assert.equal(I.replaceTokens('Sundial', 'hi'), 'Sundial');
  assert.equal(I.replaceTokens('Krishna Ashtami 74%', 'od'), 'କୃଷ୍ଣ ଅଷ୍ଟମୀ 74%');
  assert.equal(I.replaceTokens('Hasta 3 · Moon', 'hi'), 'हस्त 3 · चंद्र');
  assert.equal(I.replaceTokens('बुध Mercury', 'hi'), 'बुध Mercury', 'no double translation');
  // गुरु must not eat the start of गुरुवार
  assert.equal(I.replaceTokens('गुरुवार', 'od'), 'ଗୁରୁବାର');
  assert.equal(I.replaceTokens('गुरु', 'od'), 'ଗୁରୁ');
  assert.equal(I.replaceTokens('ଶୁକ୍ର', 'od'), 'ଶୁକ୍ର', 'Odia text is already Odia');
  assert.ok(Object.keys(H).length >= 80);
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
    I.setLanguage('en');
    assert.equal(I.current(), 'en');
    assert.equal(I.setLanguage('klingon'), 'en', 'unsupported codes fall back to English');
  } finally {
    delete global.localStorage;
  }
});

test('i18n: the technical vocabulary is not transliterated', () => {
  // the technical terms are the ones a reader would judge the app on
  assert.equal(I.t('षड्बल · Six-fold strength', 'od'), 'ଷଡବଳ');
  assert.equal(I.t('विंशोपक बल · Twenty-point strength', 'od'), 'ବିଂଶୋପକ ବଳ');
  assert.equal(I.t('गोचर · Transits & Sade Sati', 'od'), 'ଗୋଚର');
  assert.equal(I.t('अष्टकूट · The eight kootas', 'hi'), 'अष्टकूट');
});
