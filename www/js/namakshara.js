/* Satya · नाम अक्षर · the janma-akshara: your name syllable (UMD, pure)
 *
 * The first sound of an Indian given name is not decoration. Classical
 * naming custom ties it to the Moon's nakshatra pada at birth: each of the
 * 27 nakshatras is four padas of 3°20', and each of the 108 padas carries
 * the syllable (akshara) a child's name traditionally begins with. That
 * syllable also fixes the Moon sign (rashi) of the name, which is how a
 * family that knows a name but not a birth time can still find the sign,
 * and how a family choosing a name for a newborn can check a candidate
 * against the chart without paying anyone for a "baby name report".
 *
 * No other app Satya competes with prints this table as data: they print
 * paragraphs of suggested names per sign, often with a spellings list that
 * contradicts the pada it claims to honour. Here the table itself is the
 * feature — 108 rows, each tied to a longitude span any ephemeris can
 * verify — and the checker reports every candidate the spelling allows,
 * including when the honest answer is "this name could belong to three
 * padas" or "no classical syllable begins with this sound".
 *
 * Spellings: the canonical column is the common North Indian panchang
 * list. A few sounds are written differently in Bengali, Tamil and Kerala
 * lists (Va/Ba for Rohini, Ji for Shravana pada 1, Na for the final
 * Uttara Bhadrapada syllable); those are carried as labelled regional
 * aliases, never silently merged into the canonical column. Two padas can
 * share a romanisation (Purva Ashadha pada 2 ध and pada 4 ढ both print
 * "Dha"); the Devanagari column keeps them distinct and the lookup lists
 * both rather than pretending the roman spelling settled it.
 *
 * What this module never does: generate baby names, rank names by luck,
 * or claim a name changes a chart. It checks a spelling against a table.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaNamakshara = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const SIGN_DEVA = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];

  /* One row per nakshatra: [deva syllables, latin syllables, aliases-by-pada].
   * Pada order is the classical order; the sign each pada falls in is
   * derived from longitude in code below, never hand-copied here. */
  const RAW = [
    [['चू', 'चे', 'चो', 'ला'], ['Chu', 'Che', 'Cho', 'La'], {}],                                    // Ashwini
    [['ली', 'लू', 'ले', 'लो'], ['Li', 'Lu', 'Le', 'Lo'], {}],                                     // Bharani
    [['अ', 'ई', 'उ', 'ए'], ['A', 'Ee', 'U', 'E'], { 1: ['I'], 3: ['Ea'] }],                       // Krittika
    [['ओ', 'वा', 'वी', 'वू'], ['O', 'Va', 'Vi', 'Vu'], { 1: ['Ba'], 2: ['Bi'], 3: ['Bu'] }],     // Rohini
    [['वे', 'वो', 'का', 'की'], ['Ve', 'Vo', 'Ka', 'Ki'], {}],                                    // Mrigashira
    [['कु', 'घ', 'ङ', 'छ'], ['Ku', 'Gha', 'Nga', 'Chha'], { 2: ['Na'] }],                        // Ardra
    [['के', 'को', 'हा', 'ही'], ['Ke', 'Ko', 'Ha', 'Hi'], {}],                                    // Punarvasu
    [['हु', 'हे', 'हो', 'ड'], ['Hu', 'He', 'Ho', 'Da'], { 3: ['Dda'] }],                         // Pushya
    [['दी', 'दू', 'दे', 'दो'], ['Di', 'Du', 'De', 'Do'], {}],                                    // Ashlesha
    [['म', 'मी', 'मू', 'मे'], ['Ma', 'Mi', 'Mu', 'Me'], {}],                                     // Magha
    [['मो', 'टा', 'टी', 'टू'], ['Mo', 'Ta', 'Ti', 'Tu'], {}],                                    // Purva Phalguni
    [['ते', 'तो', 'पा', 'पी'], ['Te', 'To', 'Pa', 'Pi'], {}],                                    // Uttara Phalguni
    [['पू', 'ष', 'ना', 'ठ'], ['Pu', 'Sha', 'Na', 'Tha'], { 1: ['Sa'] }],                        // Hasta
    [['पे', 'पो', 'रा', 'री'], ['Pe', 'Po', 'Ra', 'Ri'], {}],                                    // Chitra
    [['रू', 'रे', 'रो', 'ता'], ['Ru', 'Re', 'Ro', 'Ta'], {}],                                    // Swati
    [['ती', 'तू', 'ते', 'तो'], ['Ti', 'Tu', 'Te', 'To'], {}],                                    // Vishakha
    [['ना', 'नी', 'नू', 'ने'], ['Na', 'Ni', 'Nu', 'Ne'], {}],                                    // Anuradha
    [['नो', 'या', 'यी', 'यू'], ['No', 'Ya', 'Yi', 'Yu'], {}],                                    // Jyeshtha
    [['ये', 'यो', 'भा', 'भी'], ['Ye', 'Yo', 'Bha', 'Bhi'], { 3: ['Bhee'] }],                    // Mula
    [['भू', 'धा', 'फा', 'ढा'], ['Bhu', 'Dha', 'Pha', 'Dha'], {}],                               // Purva Ashadha
    [['भे', 'भो', 'जा', 'जी'], ['Bhe', 'Bho', 'Ja', 'Ji'], {}],                                 // Uttara Ashadha
    [['खी', 'खू', 'खे', 'खो'], ['Khi', 'Khu', 'Khe', 'Kho'], { 0: ['Ji'] }],                   // Shravana
    [['गा', 'गी', 'गु', 'गे'], ['Ga', 'Gi', 'Gu', 'Ge'], {}],                                    // Dhanishta
    [['गो', 'सा', 'सी', 'सू'], ['Go', 'Sa', 'Si', 'Su'], {}],                                    // Shatabhisha
    [['से', 'सो', 'दा', 'दी'], ['Se', 'So', 'Da', 'Di'], {}],                                    // Purva Bhadrapada
    [['दू', 'थ', 'झ', 'ज्ञ'], ['Du', 'Tha', 'Jha', 'Jna'], { 3: ['Na', 'Gna'] }],               // Uttara Bhadrapada
    [['दे', 'दो', 'चा', 'ची'], ['De', 'Do', 'Cha', 'Chi'], {}]                                  // Revati
  ];

  const PADA_SPAN = 360 / 108; // 3°20' exactly, as a ratio of the circle

  function mod(x, m) { return ((x % m) + m) % m; }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** The full 108-row table, in nakshatra order. Built once, shared. */
  const TABLE = [];
  RAW.forEach(([deva, latin, aliases], nakIndex) => {
    const [nakName, nakLord] = E.NAKSHATRAS[nakIndex];
    for (let p = 0; p < 4; p++) {
      const index = nakIndex * 4 + p;
      const start = index * PADA_SPAN;
      // A pada beginning exactly on a sign boundary belongs to the sign
      // it opens (Krittika pada 2 opens Taurus), hence the epsilon.
      const sign = Math.floor((start + 1e-9) / 30) % 12;
      TABLE.push({
        index,
        nakshatraIndex: nakIndex,
        nakshatra: nakName,
        nakshatraLord: nakLord,
        pada: p + 1,
        deva: deva[p],
        latin: latin[p],
        aliases: (aliases[p] || []).slice(),
        sign,
        signName: E.SIGNS[sign].name,
        signDeva: SIGN_DEVA[sign],
        signLord: E.SIGNS[sign].lord,
        longitudeStart: start
      });
    }
  });

  const TABLE_HASH = hash(JSON.stringify(TABLE.map(r => [r.deva, r.latin, r.aliases])));

  function byNakshatra(nakIndex) {
    if (!Number.isInteger(nakIndex) || nakIndex < 0 || nakIndex > 26) {
      throw new Error('Nakshatra index must be 0..26: ' + nakIndex);
    }
    return TABLE.slice(nakIndex * 4, nakIndex * 4 + 4);
  }

  /** The pada row for a sidereal longitude (≈ the birth Moon). */
  function forLongitude(longitude) {
    if (!isFinite(longitude)) throw new Error('Longitude must be finite: ' + longitude);
    const lon = mod(longitude, 360);
    const idx = Math.floor(lon / PADA_SPAN) % 108;
    return TABLE[idx];
  }

  /** The name syllable for a chart's birth Moon (or a nakshatraFor result). */
  function forMoon(moon) {
    if (!moon || typeof moon !== 'object') throw new Error('forMoon needs a chart or a Moon position');
    if (isFinite(moon.longitude)) return forLongitude(moon.longitude);
    if (moon.byName && moon.byName.Moon) return forLongitude(moon.byName.Moon.longitude);
    if (Number.isInteger(moon.index) && Number.isInteger(moon.pada)) {
      return TABLE[moon.index * 4 + (moon.pada - 1)];
    }
    throw new Error('forMoon needs a chart, a Moon position, or a nakshatraFor result');
  }

  /* -------- spelling normalisation for the reverse lookup -------- */

  function latinKey(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // strip diacritics: Ṛ→R, ā→a (range U+0300–U+036F)
      .toLowerCase()
      .replace(/[^a-z]/g, '');
  }

  /** Fold doubled vowels the way Indian romanisation freely varies them. */
  function foldVowels(key) {
    return key.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u');
  }

  function devaKey(s) {
    return String(s == null ? '' : s)
      .replace(/[\s\u200c\u200d]/g, '')
      .replace(/[^\u0900-\u097F]/g, '');
  }

  const hasDeva = s => /[\u0900-\u097F]/.test(String(s || ''));

  /**
   * Which nakshatra pada(s) could a name belong to, by its first syllable?
   * Longest match wins; ties are listed, never silently broken. Tiers:
   * 'exact' (canonical spelling), 'alias' (a labelled regional spelling),
   * 'variant' (doubled-vowel spelling folded), 'none'.
   */
  function lookupName(name) {
    const input = String(name == null ? '' : name).trim();
    if (!input) {
      return { input, script: 'unknown', key: '', tier: 'none', matches: [], note: 'Enter a name to look up its first syllable.' };
    }
    const script = hasDeva(input) ? 'devanagari' : 'latin';
    const keyFor = script === 'devanagari' ? devaKey : latinKey;
    const key = keyFor(input);
    if (!key) {
      return { input, script, key, tier: 'none', matches: [], note: 'That name has no letters to match a syllable against.' };
    }

    const choices = [];
    for (const row of TABLE) {
      choices.push({ row, syllable: script === 'devanagari' ? row.deva : keyFor(row.latin), kind: 'exact' });
      if (script === 'latin') {
        for (const a of row.aliases) choices.push({ row, syllable: keyFor(a), kind: 'alias' });
      }
    }

    const bestOf = (nameKey, syllableOf) => {
      let best = 0;
      const hits = [];
      for (const c of choices) {
        const syl = syllableOf(c);
        if (syl && nameKey.startsWith(syl)) {
          if (syl.length > best) { best = syl.length; hits.length = 0; hits.push(c); }
          else if (syl.length === best) hits.push(c);
        }
      }
      return { best: hits.length ? best : 0, hits };
    };

    let { hits } = bestOf(key, c => c.syllable);
    let tier = 'none';
    if (hits.length) {
      tier = hits.some(h => h.kind === 'exact') ? 'exact' : 'alias';
    } else if (script === 'latin') {
      const folded = bestOf(foldVowels(key), c => foldVowels(c.syllable));
      if (folded.hits.length) { hits = folded.hits; tier = 'variant'; }
    }

    if (!hits.length) {
      const tooShort = key.length < 2;
      return {
        input, script, key, tier: 'none', matches: [],
        note: tooShort
          ? 'One or two letters cannot settle a syllable: ' + key.length + ' letter' + (key.length === 1 ? '' : 's') +
            ' could begin several. Type the full name.'
          : 'No classical name syllable begins with this sound, so the tradition assigns this name no janma-akshara. That is a statement about the table, not about the name.'
      };
    }

    // One row can match twice (canonical and alias of the same pada);
    // keep each pada once, preferring the canonical reading.
    const byIndex = new Map();
    for (const h of hits) {
      const prev = byIndex.get(h.row.index);
      if (!prev || prev.kind !== 'exact') byIndex.set(h.row.index, h);
    }
    const matches = [...byIndex.values()].map(h => h.row);
    const signs = [...new Set(matches.map(m => m.sign))];
    return {
      input, script, key, tier, matches,
      signs,
      note: tier === 'exact'
        ? 'Matched on the canonical spelling.'
        : tier === 'alias'
          ? 'Matched on a regional spelling variant (see the table notes); the canonical syllable differs.'
          : 'Matched after folding a doubled vowel (aa/ee/oo), a common romanisation variation.'
    };
  }

  /**
   * Does `name` begin with the syllable of this birth Moon?
   * `expected` is always the chart's own pada, whichever way the name reads.
   */
  function checkNameForMoon(moon, name) {
    const expected = forMoon(moon);
    const lookup = lookupName(name);
    const matched = lookup.matches.some(m => m.index === expected.index);
    return {
      name: String(name == null ? '' : name).trim(),
      expected,
      lookup,
      matchesBirthPada: matched,
      sameSign: lookup.matches.length > 0 && lookup.matches.every(m => m.sign === expected.sign)
    };
  }

  /** The Moon sign a name belongs to — one sign, several, or none. */
  function signFromName(name) {
    const r = lookupName(name);
    return {
      name: r.input,
      tier: r.tier,
      matches: r.matches,
      signs: r.signs && r.signs.length ? r.signs.map(s => ({ sign: s, signName: E.SIGNS[s].name, signDeva: SIGN_DEVA[s] })) : [],
      note: r.note
    };
  }

  const NOTES = [
    'The 108 syllables are the common North Indian panchang table: four padas per nakshatra, each pada 3°20′ of sidereal longitude, and the Moon sign in the row is where that pada falls — computed from the longitude, not copied.',
    'A few sounds are spelled differently in Bengali, Tamil and Kerala lists (Va/Ba for Rohini, Ji for Shravana pada 1, Na for the last Uttara Bhadrapada syllable). Those spellings are accepted as labelled aliases; the canonical column never changes to suit them.',
    'Two padas share the roman spelling "Dha" (Purva Ashadha 2 and 4, ध and ढ). The checker lists both; only the Devanagari spelling, or the birth longitude, settles which one a name belongs to.',
    'This checks a spelling against a table. It does not generate names, rank them, or claim a name alters a chart.'
  ];

  return {
    TABLE, TABLE_HASH, NOTES, SIGN_DEVA,
    byNakshatra, forLongitude, forMoon, lookupName, checkNameForMoon, signFromName,
    hash
  };
});
