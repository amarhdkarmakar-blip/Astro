# Adding or fixing a language

Satya ships six interface languages: **English, हिन्दी, ଓଡ଼ିଆ, தமிழ், తెలుగు, বাংলা**.
The engine is `www/js/i18n.js`; the words are `www/js/i18n-data.js`.

## The rule the interface follows

1. **Labels are translated, notes are not.** Section titles, card headings,
   buttons, column headers, weekday / graha / sign / nakshatra / tithi /
   choghadiya / karana / grade names are translated. The long explanatory
   paragraphs stay in English on purpose: they are the argument the app makes,
   and a bad translation of an argument is worse than the original.
2. **Technical vocabulary is translated, not transliterated** — షడ్బలం,
   ஷட்பலம், ষড়বল, ଷଡବଳ. Where the tradition has no settled word in that language,
   the English term stays (Placidus is Placidus everywhere).
3. **Nothing may be left in the wrong script.** After the dictionary and token
   passes, a sweep pass removes any surviving Devanagari in a non-Devanagari
   interface — dropping it when the row already shows the English, so the reader
   never sees two scripts in one sentence.
4. **A whole phrase beats its tokens.** A text node the dictionary (or a
   pattern) knows as a whole is translated whole; the Devanagari token pass does
   not touch it first. Tokens are replaced as substrings, longest first, so a
   short token inside a longer word is a trap: ग्रह (planet) sits inside ग्रहण
   (eclipse), just as गुरु sits inside गुरुवार. When a new card adds a
   Devanagari word that contains an existing token, add the whole word to `DEVA`
   (and to `DEVA_TO_ODIA` for Odia). `tests/i18n.test.js` pins both traps.

## Adding a seventh language

1. Add `{ code, label, native, script, htmlLang, tagline }` to `LANGUAGES` in
   `www/js/i18n.js`.
2. Add the language's column to every row of `DICT`, `TOKENS`, `TABS`, `DEVA`
   and `PATTERNS` in `www/js/i18n-data.js`.
3. Add `normalise()` prefix handling (`ta* → ta`, and the BCP-47 quirks such as
   `or → od`).
4. `npm test` — `tests/i18n.test.js` refuses to pass unless every row carries
   every script, the translations differ from the English key and from each
   other, and `tests/ui.test.js` asserts no Devanagari survives in the UI.

## Review status — read this before trusting a string

**No language in this app has been proofread by a native speaker.** The Hindi
and Odia columns were written with the first two language releases; the Tamil,
Telugu and Bengali columns were added later, by the same author as the code.
They are the best effort of someone who knows the vocabulary, not the work of a
translator.

That is printed on the language card rather than hidden, because a mistranslated
label is worse than an English one: it looks finished. Corrections are a
one-line change to `js/i18n-data.js` and are welcome as issues or pull requests.
