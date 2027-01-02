/* Satya · अष्टकूट मिलान · Ashtakoota compatibility (UMD, pure)
 *
 * The classical 36-guna matching, implemented deterministically from the standard
 * tables (Varna, Vashya, Tara, Yoni, Graha Maitri, Gana, Bhakoot, Nadi).
 *
 * Honesty rules baked into the output:
 *   • every koota shows its input facts (moon sign, nakshatra, lords), so the number
 *     can be checked by hand against any classical table;
 *   • Nadi and Bhakoot "dosha" notes state the classical cancellation conditions and
 *     say plainly when they were NOT applied;
 *   • no remedy, no gemstone, no "get a puja to fix Nadi dosha" — the score is
 *     descriptive, not a purchase trigger.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SatyaMatch = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const SIGN_LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
    'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  const NAKSHATRAS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
    'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
    'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
    'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
    'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];

  const mod = (x, m) => ((x % m) + m) % m;

  /* ---------------- tables ---------------- */
  // Varna by moon sign: 3 Brahmin (water), 2 Kshatriya (fire), 1 Vaishya (earth), 0 Shudra (air)
  const VARNA = ['Kshatriya', 'Vaishya', 'Shudra', 'Brahmin', 'Kshatriya', 'Vaishya',
    'Shudra', 'Brahmin', 'Kshatriya', 'Vaishya', 'Shudra', 'Brahmin'];
  const VARNA_RANK = { Brahmin: 3, Kshatriya: 2, Vaishya: 1, Shudra: 0 };

  // Vashya groups
  const VASHYA = {
    0: 'Chatushpada', 1: 'Chatushpada', 2: 'Manava', 3: 'Jalachara', 4: 'Vanachara',
    5: 'Manava', 6: 'Manava', 7: 'Keeta', 8: 'Manava', 9: 'Jalachara', 10: 'Manava', 11: 'Jalachara'
  };

  // Yoni (animal) per nakshatra, and the classical sworn-enemy pairs (0 points)
  const YONI = ['Horse', 'Elephant', 'Sheep', 'Serpent', 'Serpent', 'Dog',
    'Cat', 'Sheep', 'Cat', 'Rat', 'Rat', 'Cow',
    'Buffalo', 'Tiger', 'Buffalo', 'Tiger', 'Deer', 'Deer',
    'Dog', 'Monkey', 'Mongoose', 'Monkey', 'Lion', 'Horse',
    'Lion', 'Cow', 'Elephant'];
  const SWORN_ENEMY = [
    ['Cow', 'Tiger'], ['Elephant', 'Lion'], ['Horse', 'Buffalo'],
    ['Dog', 'Deer'], ['Serpent', 'Mongoose'], ['Monkey', 'Sheep'], ['Cat', 'Rat']
  ];

  // Gana per nakshatra
  const GANA = ['Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya',
    'Deva', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya',
    'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa',
    'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Rakshasa',
    'Manushya', 'Manushya', 'Deva'];

  // Nadi per nakshatra: Adi (Vata), Madhya (Pitta), Antya (Kapha) cycle
  const NADI = ['Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi',
    'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi',
    'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi',
    'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi',
    'Adi', 'Madhya', 'Antya'];

  // Natural friendship between the seven grahas (used for Graha Maitri)
  const FRIENDS = {
    Sun: ['Moon', 'Mars', 'Jupiter'],
    Moon: ['Sun', 'Mercury'],
    Mars: ['Sun', 'Moon', 'Jupiter'],
    Mercury: ['Sun', 'Venus'],
    Jupiter: ['Sun', 'Moon', 'Mars'],
    Venus: ['Mercury', 'Saturn'],
    Saturn: ['Mercury', 'Venus']
  };
  const ENEMIES = {
    Sun: ['Venus', 'Saturn'],
    Moon: [],
    Mars: ['Mercury'],
    Mercury: ['Moon'],
    Jupiter: ['Mercury', 'Venus'],
    Venus: ['Sun', 'Moon'],
    Saturn: ['Sun', 'Moon', 'Mars']
  };
  const relation = (a, b) => {
    if (a === b) return 'same';
    if ((FRIENDS[a] || []).includes(b)) return 'friend';
    if ((ENEMIES[a] || []).includes(b)) return 'enemy';
    return 'neutral';
  };

  /* ---------------- helpers ---------------- */
  const moonInfo = chart => {
    const moon = chart.byName.Moon;
    const nakIndex = moon.nakshatra ? moon.nakshatra.index : Math.floor(chart.moonNakshatra.index);
    return {
      sign: moon.sign,
      signName: SIGNS[moon.sign],
      signLord: SIGN_LORD[moon.sign],
      nakIndex: ((nakIndex % 27) + 27) % 27,
      nakName: NAKSHATRAS[((nakIndex % 27) + 27) % 27],
      pada: moon.nakshatra ? moon.nakshatra.pada : chart.moonNakshatra.pada
    };
  };

  /* ---------------- the eight kootas ---------------- */
  function varnaKoota(boy, girl) {
    const b = VARNA[boy.sign], g = VARNA[girl.sign];
    const points = VARNA_RANK[b] >= VARNA_RANK[g] ? 1 : 0;
    return {
      id: 'varna', title: 'Varna', deva: 'वर्ण', max: 1, points,
      facts: `boy ${boy.signName} = ${b}, girl ${girl.signName} = ${g}`,
      note: points ? 'Accepted — the classical order of varnas is satisfied.'
        : 'Classically zero: the traditional texts expect the groom’s varna to be equal or higher. Many modern astrologers treat this koota as social, not predictive.'
    };
  }

  function vashyaKoota(boy, girl) {
    const b = VASHYA[boy.sign], g = VASHYA[girl.sign];
    let points;
    if (b === g) points = 2;
    else if ((b === 'Manava' || g === 'Manava') && b !== 'Vanachara' && g !== 'Vanachara' && b !== 'Keeta' && g !== 'Keeta') points = 1;
    else if ((b === 'Chatushpada' && g === 'Jalachara') || (b === 'Jalachara' && g === 'Chatushpada')) points = 1;
    else points = 0;
    return {
      id: 'vashya', title: 'Vashya', deva: 'वश्य', max: 2, points,
      facts: `boy ${b}, girl ${g}`,
      note: 'Simplified classical matrix (same group 2, compatible groups 1, otherwise 0).'
    };
  }

  function taraKoota(boy, girl) {
    const count = (from, to) => mod(to - from, 27) + 1;
    const check = n => {
      const r = mod(n - 1, 9) + 1;          // 1..9 tara
      return [3, 5, 7].includes(r) ? { tara: r, good: false } : { tara: r, good: true };
    };
    const bToG = check(count(boy.nakIndex, girl.nakIndex));
    const gToB = check(count(girl.nakIndex, boy.nakIndex));
    const points = (bToG.good ? 1.5 : 0) + (gToB.good ? 1.5 : 0);
    return {
      id: 'tara', title: 'Tara', deva: 'तारा', max: 3, points,
      facts: `boy→girl tara ${bToG.tara} (${bToG.good ? 'favourable' : 'inauspicious'}), girl→boy tara ${gToB.tara} (${gToB.good ? 'favourable' : 'inauspicious'})`,
      note: 'Taravadha: taras 3, 5 and 7 are counted inauspicious; each favourable direction gives 1.5.'
    };
  }

  function yoniKoota(boy, girl) {
    const b = YONI[boy.nakIndex], g = YONI[girl.nakIndex];
    const sworn = SWORN_ENEMY.some(([x, y]) => (x === b && y === g) || (y === b && x === g));
    const points = b === g ? 4 : sworn ? 0 : 2;
    return {
      id: 'yoni', title: 'Yoni', deva: 'योनि', max: 4, points,
      facts: `boy ${b}, girl ${g}`,
      note: sworn ? 'Classical sworn enemies (e.g. cow–tiger, serpent–mongoose) score zero.'
        : b === g ? 'Same yoni — full points.' : 'Neither the same animal nor a sworn-enemy pair: the conservative middle score is used.'
    };
  }

  function grahaMaitriKoota(boy, girl) {
    const b = boy.signLord, g = girl.signLord;
    const rA = relation(b, g), rB = relation(g, b);
    const pair = [rA, rB].sort().join('/');
    const table = {
      'friend/friend': 5, 'friend/same': 5, 'same/same': 5,
      'friend/neutral': 4,
      'neutral/neutral': 3,
      'enemy/friend': 1,
      'enemy/neutral': 0.5,
      'enemy/enemy': 0, 'enemy/same': 0
    };
    const points = table[pair] !== undefined ? table[pair] : 2;
    return {
      id: 'maitri', title: 'Graha Maitri', deva: 'ग्रह मैत्री', max: 5, points,
      facts: `moon-sign lords: boy ${b} (${rA} with ${g}), girl ${g} (${rB} with ${b})`,
      note: 'Uses the classical natural friendship table between the two moon-sign lords.'
    };
  }

  function ganaKoota(boy, girl) {
    const b = GANA[boy.nakIndex], g = GANA[girl.nakIndex];
    let points;
    if (b === g) points = 6;
    else if ((b === 'Deva' && g === 'Manushya') || (b === 'Manushya' && g === 'Deva')) points = 5;
    else if ((b === 'Deva' && g === 'Rakshasa') || (b === 'Rakshasa' && g === 'Deva')) points = 1;
    else points = 0;
    return {
      id: 'gana', title: 'Gana', deva: 'गण', max: 6, points,
      facts: `boy ${b}, girl ${g}`,
      note: 'Deva–Manushya is the classical soft pairing; Rakshasa–Manushya scores zero in most tables.'
    };
  }

  function bhakootKoota(boy, girl) {
    const d1 = mod(girl.sign - boy.sign, 12) + 1;
    const d2 = mod(boy.sign - girl.sign, 12) + 1;
    const pair = [d1, d2].sort((x, y) => x - y);
    const dosha = (pair[0] === 1 && pair[1] === 7) ? false
      : [[1, 7], [3, 11], [4, 10]].some(([a, b]) => a === pair[0] && b === pair[1]) ? false
        : [[2, 12], [5, 9], [6, 8]].some(([a, b]) => a === pair[0] && b === pair[1]);
    const friendly = [[1, 7], [3, 11], [4, 10]].some(([a, b]) => (a === d1 && b === d2) || (a === d2 && b === d1));
    const points = friendly ? 7 : dosha ? 0 : 7;
    return {
      id: 'bhakoot', title: 'Bhakoot', deva: 'भकूट', max: 7, points,
      facts: `moon-sign distances ${d1}/${d2} (${boy.signName} ↔ ${girl.signName})`,
      note: dosha
        ? 'Bhakoot dosha (2/12, 5/9 or 6/8) scores zero. Classical exceptions exist (same sign lords, friendly lords, same nakshatra) — Satya reports the raw result and does NOT apply exceptions silently.'
        : 'Distances fall in the friendly set (1/7, 3/11, 4/10).'
    };
  }

  function nadiKoota(boy, girl) {
    const b = NADI[boy.nakIndex], g = NADI[girl.nakIndex];
    const same = b === g;
    return {
      id: 'nadi', title: 'Nadi', deva: 'नाड़ी', max: 8, points: same ? 0 : 8,
      facts: `boy ${boy.nakName} = ${b} nadi, girl ${girl.nakName} = ${g} nadi`,
      note: same
        ? 'Same nadi scores zero (Nadi dosha). Cancellation is traditionally claimed for identical nakshatra with different padas, or identical nadi with different signs — Satya does NOT apply those exceptions for you; treat this as a discussion point, not a verdict.'
        : 'Different nadis — full points.'
    };
  }

  /**
   * Full Ashtakoota.
   * @param {object} boyChart from Ephemeris.buildChart
   * @param {object} girlChart from Ephemeris.buildChart
   * @param {object} [opts]  { boyLagna, girlLagna } — candidate Lagna signs from
   *   SatyaSensitivity.lagnaWindow, so the Manglik line can state its own uncertainty.
   *   The eight guna scores are untouched: they count from the Moon, not the Lagna.
   */
  function ashtakoota(boyChart, girlChart, opts) {
    const boy = moonInfo(boyChart);
    const girl = moonInfo(girlChart);
    const kootas = [
      varnaKoota(boy, girl), vashyaKoota(boy, girl), taraKoota(boy, girl), yoniKoota(boy, girl),
      grahaMaitriKoota(boy, girl), ganaKoota(boy, girl), bhakootKoota(boy, girl), nadiKoota(boy, girl)
    ];
    const total = Math.round(kootas.reduce((s, k) => s + k.points, 0) * 10) / 10;
    const percent = Math.round(total / 36 * 100);
    let verdict, verdictNote;
    if (total >= 25) { verdict = 'Excellent'; verdictNote = 'Classically a strong match on the eight kootas.'; }
    else if (total >= 18) { verdict = 'Good'; verdictNote = 'Above the conventional 18-guna threshold used by most matching services.'; }
    else if (total >= 12) { verdict = 'Average'; verdictNote = 'Traditionally workable, with specific areas the two charts disagree on (see below).'; }
    else { verdict = 'Below average'; verdictNote = 'Fewer than 12 gunas. This is a compatibility indicator, not a prohibition.'; }

    const weak = kootas.filter(k => k.points / k.max < 0.5).map(k => k.title);
    const o = opts || {};
    const manglik = { boy: manglikOf(boyChart, o.boyLagna), girl: manglikOf(girlChart, o.girlLagna) };
    // A dosha neither chart can settle is not a match problem; say it once, plainly.
    const manglikNote = (manglik.boy.provisional || manglik.girl.provisional)
      ? 'Manglik status is provisional for at least one chart because its birth time is not settled. '
        + 'The 36-guna score itself is unaffected — every koota here counts from the two Moons, not from a Lagna.'
      : 'Both Manglik readings are settled by the birth times given. The 36-guna score counts from the Moons.';

    return {
      boy, girl, kootas, total, percent, verdict, verdictNote, weak,
      manglik, manglikNote,
      determinismHash: hash(JSON.stringify({ b: [boy.sign, boy.nakIndex], g: [girl.sign, girl.nakIndex], total })),
      disclaimer: 'Ashtakoota is a classical compatibility score, not a verdict on a relationship. It says nothing about respect, safety or consent — those are not in any chart.'
    };
  }

  /** "1, 2 or 4" — a bare comma list reads like a typo in prose. */
  function andList(list) {
    const s = list.map(String);
    return s.length === 1 ? s[0] : s.slice(0, -1).join(', ') + ' or ' + s[s.length - 1];
  }

  /**
   * Manglik (Kuja dosha) from the lagna: Mars in 1, 2, 4, 7, 8 or 12.
   *
   * Mars's SIGN is a fact of the sky and does not care about the birth time;
   * only its HOUSE does, because the house is counted from the Lagna. So when
   * the time is uncertain this says so with the actual arithmetic: which houses
   * Mars occupies across the Lagnas the profile admits to, and whether the
   * dosha holds in all of them, none of them, or only some.
   *
   * @param {object} chart        buildChart output
   * @param {number[]} [lagnaSigns] candidate Lagna signs (see SatyaSensitivity.lagnaWindow)
   */
  function manglikOf(chart, lagnaSigns) {
    const mars = chart.byName.Mars;
    const houses = [1, 2, 4, 7, 8, 12];
    const candidates = (Array.isArray(lagnaSigns) && lagnaSigns.length ? lagnaSigns : [chart.ascendantSign]);
    // Mars's whole-sign house counted from each candidate Lagna
    const perLagna = candidates.map(s => ({ lagna: s, house: mod(mars.sign - s, 12) + 1 }));
    const possible = [...new Set(perLagna.map(p => p.house))].sort((a, b) => a - b);
    const manglikNow = houses.includes(mars.house);
    const yes = possible.filter(h => houses.includes(h));
    const no = possible.filter(h => !houses.includes(h));
    const settled = !yes.length || !no.length;   // in every candidate, or in none

    if (settled) {
      const manglik = !no.length;
      return {
        manglik, house: mars.house, houses: possible, settled: true, provisional: false,
        label: manglik ? `Manglik (Mars in ${mars.house})` : `Non-Manglik (Mars in ${mars.house})`,
        note: manglik
          ? 'Kuja dosha is house-based and cancels under many classical conditions (Mars in own sign, aspects by Jupiter, etc.). Satya reports the raw placement — no puja, no gemstone, no fee.'
          : 'Mars is outside the 1/2/4/7/8/12 houses counted for Kuja dosha.'
      };
    }

    // The time is too uncertain to answer the question — say that instead of guessing.
    return {
      manglik: manglikNow, house: mars.house, houses: possible, settled: false, provisional: true,
      status: 'Indeterminate',
      label: `Manglik undetermined (Mars could be in ${possible.length === 12 ? 'any house' : possible.join(' or ')})`,
      note: `Mars sits in ${chart.byName.Mars.signName}, which is fixed. But Kuja dosha is counted from the `
        + `Lagna, and this profile's birth-time confidence leaves ${candidates.length} possible Lagna`
        + `${candidates.length === 1 ? '' : 's'}: Mars lands in house ${andList(yes)} (a dosha house) for some `
        + `of them and house ${andList(no)} for others. The dosha cannot be settled without a better birth `
        + `time. Satya says so rather than printing a confident "Manglik", which is the claim this app `
        + `exists not to make. No puja, no gemstone, no fee.`
    };
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { ashtakoota, manglikOf, tables: { VARNA, VASHYA, YONI, GANA, NADI, SIGN_LORD }, NAKSHATRAS, SIGNS };
});
