/* Satya · जन्म नाम · janma-naam — the naming syllable of the birth chart (UMD, pure)
 *
 * The first search every new parent makes in an astrology app is a name.
 * The incumbents answer with a listicle and a gemstone to buy. Satya's
 * answer is the classical rule itself, printed whole:
 *
 *   A child's traditional naming syllable (janma-naam akshar) is taken from
 *   the pada of the Moon's nakshatra at birth. Each of the 27 nakshatras has
 *   four padas, and each pada carries one syllable — 108 syllables in all,
 *   the same 108 the panchang tradition uses for naming.
 *
 * So this module computes, from the already-built chart and nothing else:
 *   · the janma nakshatra and pada, and the syllable that pada carries;
 *   · all four syllables of that nakshatra (families differ on whether the
 *     exact janma pada or any pada of the nakshatra is required — both facts
 *     are printed, neither is enforced);
 *   · for any proposed name, its actual first syllable — read in Roman or
 *     Devanagari, with the spelling normalisation stated on the card — and
 *     where that syllable sits in the table;
 *   · the name's numerology number checked against the real chart, the one
 *     cross-check no name-listicle performs.
 *
 * Honesty rules, kept from the rest of the app:
 *   · The table printed is a common North Indian panchang table. Regional
 *     lists differ in a handful of syllables (Shravana's order, for one);
 *     the app prints the table it uses instead of pretending there is one.
 *   · A name that does not start with the janma syllable is reported as a
 *     fact about the spelling, never as a warning about the child. Families
 *     choose for many reasons; the app's job is the arithmetic.
 *   · Scripts the table does not cover (Odia, Tamil, …) are not guessed at.
 *     The card says to transliterate first — the same refusal numerology
 *     makes, for the same reason: the spelling decides the answer.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const NUM = isNode ? require('./numerology.js') : root.SatyaNumerology;
  const api = factory(E, NUM);
  if (isNode) module.exports = api;
  else root.SatyaNaming = api;
})(typeof self !== 'undefined' ? self : this, function (E, NUM) {
  'use strict';

  const SOURCE = 'Traditional janma-pada naming syllables (108 padas); north Indian panchang table, printed in full below';

  // Nakshatra order is the ephemeris's own — idx 0..26 must match
  // SatyaEphemeris.NAKSHATRAS (a test asserts it).
  const NAK_NAMES = [
    'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
    'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta',
    'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha',
    'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada',
    'Uttara Bhadrapada', 'Revati'
  ];

  // One row per nakshatra, four padas each: Roman syllable + Devanagari.
  // Duplicates are real (Uttara Phalguni padas 1 and 3 share a syllable in
  // the printed tradition) and are kept rather than tidied away.
  const SYLLABLES = [
    { roman: ['chu', 'che', 'cho', 'la'], deva: ['चू', 'चे', 'चो', 'ल'] },
    { roman: ['li', 'lu', 'le', 'lo'], deva: ['लि', 'लु', 'ले', 'लो'] },
    { roman: ['a', 'i', 'u', 'e'], deva: ['अ', 'ई', 'उ', 'ए'] },
    { roman: ['o', 'va', 'vi', 'vu'], deva: ['ओ', 'वा', 'वि', 'वु'] },
    { roman: ['ve', 'vo', 'ka', 'ki'], deva: ['वे', 'वो', 'क', 'कि'] },
    { roman: ['ku', 'gha', 'na', 'chha'], deva: ['कु', 'घ', 'ङ', 'छ'] },
    { roman: ['ke', 'ko', 'ha', 'he'], deva: ['के', 'को', 'ह', 'हे'] },
    { roman: ['hu', 'he', 'ho', 'da'], deva: ['हु', 'हे', 'हो', 'द'] },
    { roman: ['di', 'du', 'de', 'do'], deva: ['दी', 'दु', 'दे', 'दो'] },
    { roman: ['ma', 'mi', 'mu', 'me'], deva: ['म', 'मी', 'मु', 'मे'] },
    { roman: ['mo', 'ta', 'ti', 'tu'], deva: ['मो', 'ट', 'टि', 'टु'] },
    { roman: ['te', 'tu', 'te', 'to'], deva: ['टे', 'टु', 'ते', 'तो'] },
    { roman: ['pu', 'sha', 'na', 'tha'], deva: ['पू', 'ष', 'न', 'ठ'] },
    { roman: ['pe', 'po', 'ra', 'ri'], deva: ['पे', 'पो', 'रा', 'री'] },
    { roman: ['ru', 're', 'ro', 'ta'], deva: ['रू', 'रे', 'रो', 'टा'] },
    { roman: ['ti', 'tu', 'te', 'to'], deva: ['ती', 'तु', 'ते', 'तो'] },
    { roman: ['na', 'ni', 'nu', 'ne'], deva: ['ना', 'नी', 'नु', 'ने'] },
    { roman: ['no', 'ya', 'yi', 'yu'], deva: ['नो', 'या', 'यी', 'यू'] },
    { roman: ['ye', 'yo', 'bha', 'bhi'], deva: ['ये', 'यो', 'भ', 'भी'] },
    { roman: ['bhu', 'dha', 'pha', 'dha'], deva: ['भू', 'ध', 'फ', 'ध'] },
    { roman: ['bhe', 'bho', 'ja', 'ji'], deva: ['भे', 'भो', 'जा', 'जी'] },
    { roman: ['khi', 'khu', 'khe', 'kho'], deva: ['खी', 'खू', 'खे', 'खो'] },
    { roman: ['ga', 'gi', 'gu', 'ge'], deva: ['गा', 'गी', 'गु', 'गे'] },
    { roman: ['go', 'sa', 'si', 'su'], deva: ['गो', 'स', 'सी', 'सु'] },
    { roman: ['se', 'so', 'da', 'di'], deva: ['से', 'सो', 'दा', 'दी'] },
    { roman: ['du', 'tha', 'jha', 'na'], deva: ['दू', 'थ', 'झ', 'न'] },
    { roman: ['de', 'do', 'cha', 'chi'], deva: ['दे', 'दो', 'चा', 'ची'] }
  ];

  // Roman spellings are not one-to-one with sounds: the same syllable is
  // written "Ee", "I" and "Ii"; "Oo" and "U" interchange. The normalisation
  // is folding, stated on the card: ee→i, oo→u, aa→a, w→v, and the bare
  // syllable "hi" read as "he" (Hindi spelling of the same sound).
  const FOLD = s => s
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/w/g, 'v');
  const ALIAS = { hi: 'he' };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function signOfPada(nakIndex, pada) {
    const span = 360 / 27;
    const lon = nakIndex * span + (pada - 1) * (span / 4);
    return Math.floor((lon % 360) / 30);
  }

  function signName(idx) {
    return (E && E.SIGNS && E.SIGNS[idx] && E.SIGNS[idx].name) || ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'][idx] || '—';
  }

  /** Every (nakshatra, pada) carrying this Roman syllable, duplicates kept. */
  function romanMatches(syllable) {
    const out = [];
    SYLLABLES.forEach((row, nakIndex) => {
      row.roman.forEach((roman, p) => {
        if (roman === syllable) out.push({ nakIndex, nakshatra: NAK_NAMES[nakIndex], pada: p + 1 });
      });
    });
    return out;
  }

  function devaMatches(syllable) {
    const out = [];
    SYLLABLES.forEach((row, nakIndex) => {
      row.deva.forEach((deva, p) => {
        if (deva === syllable) out.push({ nakIndex, nakshatra: NAK_NAMES[nakIndex], pada: p + 1 });
      });
    });
    return out;
  }

  /** The birth naming facts read off a built chart. */
  function forChart(chart) {
    if (!chart || !chart.moonNakshatra) throw new Error('Naming needs a built chart (janma nakshatra)');
    const nak = chart.moonNakshatra;
    const idx = nak.index;
    const row = SYLLABLES[idx];
    const moon = chart.byName && chart.byName.Moon;
    const syllables = row.roman.map((roman, p) => ({
      pada: p + 1, roman, deva: row.deva[p], isBirth: p + 1 === nak.pada
    }));
    const birth = syllables[nak.pada - 1];
    return {
      nakshatraIndex: idx,
      nakshatra: nak.name || NAK_NAMES[idx],
      lord: nak.lord || null,
      pada: nak.pada,
      birthSyllable: birth ? { roman: birth.roman, deva: birth.deva } : null,
      syllables,
      moonSign: moon ? moon.signName : signName(signOfPada(idx, nak.pada)),
      moonSignIndex: moon ? moon.sign : signOfPada(idx, nak.pada),
      source: SOURCE,
      determinismHash: hash(idx + ':' + nak.pada + ':' + (birth ? birth.roman : ''))
    };
  }

  /** First syllable of a Roman-spelled name, longest table match first. */
  function firstSyllableRoman(name) {
    const raw = String(name || '').toLowerCase();
    const clean = raw.replace(/[^a-z]/g, '');
    if (!clean) return null;
    const folded = FOLD(clean);
    for (const len of [3, 2, 1]) {
      const cand = folded.slice(0, len);
      const syllable = ALIAS[cand] || cand;
      const matches = romanMatches(syllable);
      if (matches.length) return { syllable, matches, folded: clean, normalised: folded };
    }
    return { syllable: null, matches: [], folded: clean, normalised: folded };
  }

  const DEVANAGARI_MATRA = /[\u093e-\u094c\u094e-\u0959]/;
  const DEVANAGARI_VIRAMA = '\u094d';

  /**
   * First syllable of a Devanagari name: longest table akshara that prefixes
   * it. One equivalence is stated plainly: a bare consonant carrying the
   * inherent vowel (व in वरुण) matches the table's वा, because the Roman
   * "va" — and the tradition that prints वा — covers both spellings of the
   * same name syllable, exactly as the Roman fold covers aa~a.
   */
  function firstSyllableDeva(name) {
    const clean = String(name || '').replace(/\s+/g, '');
    if (!clean) return null;
    const bareSecond = clean[1] || '';
    const bareConsonant = clean.length > 1 && !DEVANAGARI_MATRA.test(bareSecond) && bareSecond !== DEVANAGARI_VIRAMA;
    let best = null;
    SYLLABLES.forEach((row, nakIndex) => {
      row.deva.forEach((deva, p) => {
        const direct = clean.startsWith(deva);
        const inherent = bareConsonant && deva.length === 2 && deva[0] === clean[0] && deva[1] === '\u093e';
        if ((direct || inherent) && (!best || deva.length > best.syllable.length)) {
          best = { syllable: deva, matches: devaMatches(deva) };
        }
      });
    });
    return best || { syllable: null, matches: [] };
  }

  function scriptOf(name) {
    const s = String(name || '');
    if (/[\u0900-\u097F]/.test(s)) return 'deva';
    if (/[a-zA-Z]/.test(s)) return 'roman';
    return 'other';
  }

  /**
   * Check a proposed name against a chart's janma syllable.
   * Verdicts are spelling facts, in decreasing traditional closeness:
   * janma-pada · same-nakshatra (another pada) · same-rashi (another
   * nakshatra, the Moon's sign) · other-nakshatra · unknown (the first
   * syllable is not in the table, or the script is not covered).
   */
  function checkName(name, chart) {
    const cleanInput = String(name || '').trim();
    const facts = chart ? forChart(chart) : null;
    const script = scriptOf(cleanInput);
    let first = null;
    if (script === 'roman') first = firstSyllableRoman(cleanInput);
    else if (script === 'deva') first = firstSyllableDeva(cleanInput);

    const base = {
      name: cleanInput,
      script,
      syllable: first && first.syllable ? first.syllable : null,
      matches: first ? first.matches : [],
      janma: facts,
      source: SOURCE
    };

    if (!facts) return Object.assign(base, { verdict: 'no-chart', note: 'No chart to check against.' });
    if (script === 'other') {
      return Object.assign(base, {
        verdict: 'unknown',
        note: 'The naming table is printed in Roman and Devanagari syllables. Transliterate the name into one of those spellings first — the app will not guess a syllable in another script.'
      });
    }
    if (!base.syllable) {
      return Object.assign(base, {
        verdict: 'unknown',
        note: script === 'roman'
          ? 'The first syllable of this spelling is not one of the 108 naming syllables, so there is nothing to compare — the table is printed below.'
          : 'The first akshara of this name is not one of the 108 naming syllables in the printed table, so there is nothing to compare.'
      });
    }
    const hit = base.matches.find(m => m.nakIndex === facts.nakshatraIndex && m.pada === facts.pada);
    if (hit) {
      return Object.assign(base, {
        verdict: 'janma-pada',
        note: `Starts with the janma-pada syllable (${script === 'roman' ? facts.birthSyllable.roman : facts.birthSyllable.deva}) of ${facts.nakshatra} pada ${facts.pada} — the traditional choice.`
      });
    }
    const sameNak = base.matches.find(m => m.nakIndex === facts.nakshatraIndex);
    if (sameNak) {
      return Object.assign(base, {
        verdict: 'same-nakshatra',
        note: `Starts with ${facts.nakshatra} pada ${sameNak.pada}'s syllable, not the janma pada ${facts.pada}'s. Some families take any pada of the nakshatra; the strict janma-pada syllable is “${facts.birthSyllable.roman} / ${facts.birthSyllable.deva}”.`
      });
    }
    const sameRashi = base.matches.find(m => signOfPada(m.nakIndex, m.pada) === facts.moonSignIndex);
    if (sameRashi) {
      return Object.assign(base, {
        verdict: 'same-rashi',
        note: `Starts with the syllable of ${sameRashi.nakshatra} pada ${sameRashi.pada} — a different nakshatra, but the same Moon sign (${facts.moonSign}) as the birth nakshatra.`
      });
    }
    return Object.assign(base, {
      verdict: 'other-nakshatra',
      note: `Starts with the syllable of ${base.matches[0].nakshatra} pada ${base.matches[0].pada}, where the traditional janma syllable for ${facts.nakshatra} pada ${facts.pada} is “${facts.birthSyllable.roman} / ${facts.birthSyllable.deva}”. That is a spelling fact, not a warning — families choose names for many reasons.`
    });
  }

  /** Naming facts plus the numerology cross-check, when the spelling allows it. */
  function checkNameFull(name, chart) {
    const out = checkName(name, chart);
    out.numerology = null;
    if (NUM && out.script === 'roman' && out.name) {
      try {
        const n = NUM.name(out.name);
        if (n && !n.empty) {
          const cross = chart ? NUM.crossCheck(n, chart) : null;
          out.numerology = {
            value: n.value, display: n.display, graha: n.graha, grahaDeva: n.grahaDeva,
            pythagorean: n.pythagorean.value, chaldean: n.chaldean.value,
            agree: n.agree, chartLine: cross ? cross.line : null
          };
        }
      } catch (err) { /* numerology is an enrichment, never a failure here */ }
    }
    out.determinismHash = hash((out.janma ? out.janma.nakshatraIndex + ':' + out.janma.pada : '-') + '|' + out.syllable + '|' + out.verdict);
    return out;
  }

  /** The whole 108-syllable table, for printing. */
  function table() {
    return SYLLABLES.map((row, nakIndex) => ({
      nakIndex, nakshatra: NAK_NAMES[nakIndex],
      syllables: row.roman.map((roman, p) => ({ pada: p + 1, roman, deva: row.deva[p] }))
    }));
  }

  return {
    SOURCE, NAK_NAMES, SYLLABLES, FOLD, ALIAS,
    forChart, checkName, checkNameFull, firstSyllableRoman, firstSyllableDeva,
    romanMatches, devaMatches, signOfPada, table, hash
  };
});
