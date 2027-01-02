/* Satya · ज्ञान · free learn hub (UMD, pure)
 *
 * Competitors paywall their explanations. Satya's explanations are the
 * argument the app makes, so they are free and searchable: every entry is
 * a short, honest summary with its classical source — what the term means,
 * what it does not mean, and where the texts disagree. No remedies, no
 * fear, no "unlock the full meaning".
 *
 * Pure data + deterministic search, so the hub can be tested without a DOM.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const N = isNode ? require('./namakshara.js') : root.SatyaNamakshara;
  const api = factory(E, N);
  if (isNode) module.exports = api;
  else root.SatyaLearn = api;
})(typeof self !== 'undefined' ? self : this, function (E, N) {
  'use strict';

  const CATEGORIES = [
    { id: 'grahas', label: 'Grahas · ग्रह', deva: 'ग्रह' },
    { id: 'signs', label: 'Signs · राशि', deva: 'राशि' },
    { id: 'houses', label: 'Houses · भाव', deva: 'भाव' },
    { id: 'nakshatras', label: 'Nakshatras · नक्षत्र', deva: 'नक्षत्र' },
    { id: 'panchang', label: 'Panchang · पंचांग', deva: 'पंचांग' },
    { id: 'dasha', label: 'Dashas · दशा', deva: 'दशा' },
    { id: 'yogas', label: 'Yogas & doshas · योग', deva: 'योग' },
    { id: 'concepts', label: 'Concepts · संकल्पना', deva: 'संकल्पना' }
  ];

  const SIGN_DEVA = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];
  const NAKSHATRA_DEVA = [
    'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशीर्ष', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्रेषा',
    'मघा', 'पूर्वा फाल्गुनी', 'उत्तर फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाती', 'विशाखा', 'अनुराधा',
    'ज्येष्ठा', 'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वभाद्रपद',
    'उत्तरभाद्रपद', 'रेवती'
  ];

  const GRAHA_INFO = [
    ['Sun', 'सूर्य', 'Leo', 'Natural significator of authority, vitality and the self. A benefic by nature; its strength is read from sign, house and dignity, not from a paragraph.'],
    ['Moon', 'चंद्र', 'Cancer', 'Natural significator of mind, mother and public. The fastest graha; its nakshatra at birth starts the Vimshottari dasha clock.'],
    ['Mars', 'मंगल', 'Aries · Scorpio', 'Energy, drive and courage. A malefic by nature — classical texts read its placement as effort and friction, never as a curse to be paid away.'],
    ['Mercury', 'बुध', 'Gemini · Virgo', 'Intellect, speech and commerce. A benefic; combustion (too close to the Sun) is the classical caveat the texts themselves require.'],
    ['Jupiter', 'गुरु', 'Sagittarius · Pisces', 'Wisdom, expansion and protection. The great benefic; its kendra/trikona links to the Moon form Gaja Kesari.'],
    ['Venus', 'शुक्र', 'Taurus · Libra', 'Comfort, beauty and partnership. A benefic; with the Moon it forms Chandra-Mangala only via Mars — Venus–Jupiter links are read for goodwill.'],
    ['Saturn', 'शनि', 'Capricorn · Aquarius', 'Discipline, delay and labour. A malefic by nature; Sade Sati is simply Saturn in the 12th, 1st or 2nd from the Moon — a seven-and-a-half-year window, not a punishment.'],
    ['Rahu', 'राहु', '— (node)', 'The mean north node. Classical texts dispute its house readings, so Satya marks Rahu/Ketu disputed wherever a count would otherwise hide the disagreement.'],
    ['Ketu', 'केतु', '— (node)', 'The south node, always opposite Rahu. Read with the same caution as Rahu: a node is a point, not a body, and its rules are the least settled in the tradition.']
  ];

  const HOUSE_INFO = [
    ['Self, body and temperament — the Lagna house.'],
    ['Wealth, speech and family.'],
    ['Courage, siblings and initiative.'],
    ['Home, mother and inner peace.'],
    ['Creativity, children and speculation (read cautiously).'],
    ['Service, health and daily effort.'],
    ['Partnership and marriage — the 7th lord anchors the marriage reading.'],
    ['Longevity, transformation and shared resources.'],
    ['Fortune, dharma and long journeys.'],
    ['Career and public standing — the 10th house anchors the career reading.'],
    ['Gains, networks and elder siblings.'],
    ['Loss, isolation and behind-the-scenes work.']
  ];

  const YOGA_INFO = [
    ['gaja-kesari', 'Gaja Kesari Yoga', 'गजकेसरी योग', 'Jupiter in kendra from the Moon (1st, 4th, 7th or 10th). Read as wisdom and protection — a strength indicator, not a promise of fame.', 'BPHS 36.1 / Phaladeepika 6.15'],
    ['budha-aditya', 'Budha-Aditya Yoga', 'बुधादित्य योग', 'Sun and Mercury in the same sign. Intellect and expression reinforce each other unless Mercury is combust, which the texts require to be reported.', 'Saravali 15'],
    ['chandra-mangala', 'Chandra-Mangala Yoga', 'चंद्र-मंगल योग', 'Moon and Mars in the same sign. Associated with enterprise and earning capacity — and, honestly, with impulsive spending.', 'Phaladeepika 6.25'],
    ['raja-yoga', 'Dharma-Karmadhipati Raja Yoga', 'राजयोग', 'The 9th and 10th lords in the same house. The classical "kingly" combination of fortune and career lords.', 'BPHS 34.2'],
    ['dhana', 'Dhana Yoga', 'धन योग', 'Lords of 2, 5, 9 or 11 in kendra/trikona combinations. Wealth indicators in the texts — placements, not guarantees.', 'BPHS 33'],
    ['vipreet', 'Vipreet Raja Yoga', 'विपरीत राजयोग', 'A dusthana lord (6th, 8th or 12th) in another dusthana. Rise through adversity is the classical reading.', 'Uttara Kalamrita 4'],
    ['kemadruma', 'Kemadruma Yoga', 'केमद्रुम योग', 'No graha in kendra from the Moon. The texts read it as emotional isolation — reported as a condition, never sold a remedy.', 'BPHS 36.5'],
    ['sakata', 'Sakata Yoga', 'शकट योग', 'Jupiter in dusthana from the Moon or Lagna. A classical caution about fortune\'s steadiness.', 'Phaladeepika 6.30'],
    ['manglik', 'Kuja Dosha (Manglik)', 'मंगल दोष', 'Mars in 1st, 4th, 7th, 8th or 12th from Lagna or Moon. The most monetised fear in this market — Satya reports the placement and sells nothing for it.', 'Standard Kuja dosha rule'],
    ['kaal-sarp', 'Kaal Sarp condition', 'कालसर्प स्थिति', 'All grahas between Rahu and Ketu. Not in BPHS — a later tradition. Satya names it as such instead of dressing it as classical.', 'Not in BPHS — later tradition'],
    ['vargottama', 'Vargottama graha', 'वर्गोत्तम', 'A graha in the same sign in D1 and D9. The Parashari mark of a placement that survives division.', 'Parashari varga rule']
  ];

  function buildEntries() {
    const out = [];
    for (const [name, deva, lordOf, summary] of GRAHA_INFO) {
      out.push({
        id: 'graha-' + name.toLowerCase(), cat: 'grahas', title: name, deva,
        summary, source: 'BPHS ch. 3 (graha nature and lordship)',
        keywords: [name.toLowerCase(), deva, 'planet', 'graha', lordOf.toLowerCase()]
      });
    }
    E.SIGNS.forEach((s, i) => {
      out.push({
        id: 'sign-' + s.name.toLowerCase(), cat: 'signs', title: s.name, deva: SIGN_DEVA[i],
        summary: `${s.element} · ${s.modifier} sign, ruled by ${s.lord}. Signs are the twelve 30° divisions of the sidereal zodiac; a graha's sign is where it stands, its house is where it stands from your Lagna.`,
        source: 'BPHS ch. 3 (rashi lordship and element)',
        keywords: [s.name.toLowerCase(), s.short.toLowerCase(), s.element.toLowerCase(), s.lord.toLowerCase()]
      });
    });
    HOUSE_INFO.forEach((summary, i) => {
      out.push({
        id: 'house-' + (i + 1), cat: 'houses', title: `House ${i + 1}`, deva: String(i + 1),
        summary: `The ${i + 1}${i === 0 ? 'st' : i === 1 ? 'nd' : i === 2 ? 'rd' : 'th'} house from the Lagna (whole-sign). ${summary} Houses are counted from the rising sign, so the same sign is a different house for a different Lagna.`,
        source: 'BPHS ch. 5 (bhava significations)',
        keywords: ['house', 'bhava', String(i + 1)]
      });
    });
    E.NAKSHATRAS.forEach(([name, lord], i) => {
      const start = (i * 360 / 27).toFixed(1);
      const end = ((i + 1) * 360 / 27).toFixed(1);
      const padas = N ? N.byNakshatra(i) : [];
      const syllables = padas.length
        ? ' Name syllables (pada 1–4): ' + padas.map(r => `${r.deva} ${r.latin}`).join(' · ') +
          ', in ' + [...new Set(padas.map(r => r.signName))].join(' and ') + ' sign(s).'
        : '';
      out.push({
        id: 'nak-' + i, cat: 'nakshatras', title: name, deva: NAKSHATRA_DEVA[i],
        summary: `Ruled by ${lord}. Spans ${start}°–${end}° sidereal longitude, in four padas of 3°20′ each —${syllables} The birth nakshatra (the Moon's nakshatra at birth) starts the Vimshottari dasha and anchors Tara Bala.`,
        source: 'BPHS ch. 10 (nakshatra lords and spans); pada syllables as printed in the common panchang table (see the name-syllable card)',
        keywords: [name.toLowerCase(), lord.toLowerCase(), 'star', 'nakshatra', ...padas.flatMap(r => [r.latin.toLowerCase(), ...r.aliases.map(a => a.toLowerCase())])]
      });
    });
    const panchang = [
      ['Tithi', 'तिथि', 'The Moon-minus-Sun elongation in 12° steps (1–30). Shukla (waxing) and Krishna (waning) pakshas; 15 is Purnima, 30 is Amavasya. A tithi can span two sunrises, which is why printed panchangs can differ by a day.', 'Panchang limb 1 · Muhurta Chintamani'],
      ['Nakshatra (today)', 'नक्षत्र', 'The Moon\'s nakshatra at sunrise, with its pada (quarter). Counted from the janma nakshatra it gives Tara Bala.', 'Panchang limb 2 · BPHS ch. 10'],
      ['Nitya Yoga', 'योग', 'Sun-plus-Moon longitude in 13°20′ steps (27 yogas, Vishkambha to Vaidhriti). Not to be confused with the chart yogas — same word, different table.', 'Panchang limb 3 · Muhurta Chintamani'],
      ['Karana', 'करण', 'Half a tithi (6° of elongation). Kimstughna, Bava, Balava, Kaulava, Taitila, Gara, Vanija, Vishti, then Shakuni, Chatushpada and Naga.', 'Panchang limb 4 · Muhurta Chintamani'],
      ['Vara', 'वार', 'The weekday and its lord (Sunday–Sun, Monday–Moon, Tuesday–Mars, Wednesday–Mercury, Thursday–Jupiter, Friday–Venus, Saturday–Saturn). The weekday drives Rahu Kaal, Yamaganda, Gulika and the first Hora.', 'Panchang limb 5 · Muhurta Chintamani'],
      ['Choghadiya', 'चौघड़िया', 'The day (and night) divided into eight slots from sunrise/sunset. Amrit, Shubh and Labh are traditionally preferred for beginnings; Udveg, Kaal and Rog avoided. Slots are eighths of this place\'s actual daylight.', 'Muhurta Chintamani'],
      ['Hora', 'होरा', 'Twenty-four planetary hours: twelve of daylight, twelve of night, starting with the weekday lord and following the Chaldean order (Saturn → Jupiter → Mars → Sun → Venus → Mercury → Moon).', 'Muhurta Chintamani'],
      ['Rahu Kaal', 'राहु काल', 'One eighth of the daylight, by weekday (Sun 8, Mon 2, Tue 7, Wed 5, Thu 6, Fri 4, Sat 3). Computed from this place\'s sunrise and sunset — never copied from a table for another city.', 'Muhurta Chintamani'],
      ['Durmuhurta', 'दुर्मुहूर्त', 'One or two of the fifteen daylight muhurtas are forbidden for beginnings, by weekday. The published tables do not agree with each other: this app applies Muhurta Chintamani vivaha-prakarana 52 (Sun 14; Mon 9, 12; Tue 4 plus night 11; Wed 8; Thu 6, 12; Fri 4, 9; Sat 1, 2) and prints the Narada Purana variant beside it. The weekday 8th slot is Abhijit, so on a Wednesday the auspicious and the forbidden window are the same window — Satya says so instead of hiding one.', 'Muhurta Chintamani, vivaha-prakarana 52 (variant: Narada Purana)'],
      ['Bhadra (Vishti)', 'भद्रा (विष्टि)', 'The Vishti karana: the eighth of the seven movable karanas, so its window is the half-tithi during which the Sun-Moon elongation sits in the eighth sixth-degree segment. No table is needed and none is used — it is computed from the Sun and Moon. Traditionally avoided for beginnings; some traditions grade it by the lagna rising inside it, which this app does not apply.', 'Panchang limb 4 · computed from the elongation'],
      ['Varjyam & Amrit Kaal', 'वर्ज्यम् · अमृत काल', 'The running nakshatra is divided into sixty ghatikas, and four of them are avoided (Varjyam, the visha ghatikas) or favoured (Amrit Kaal, the amrita ghatikas). A ghatika is a sixtieth of that nakshatra\'s own transit, so the civil length moves with the Moon — roughly 78 to 110 minutes, never a fixed 96. The ghatika numbers differ between editions for Mula and Uttara Bhadrapada, and the app prints which reading it used.', 'visha/amrita ghatika table as printed by Drik Panchang']
    ];
    for (const [title, deva, summary, source] of panchang) {
      out.push({
        id: 'pan-' + title.toLowerCase().replace(/[^a-z]+/g, '-'), cat: 'panchang', title, deva,
        summary, source, keywords: [title.toLowerCase(), deva]
      });
    }
    const dashas = [
      ['Vimshottari', 'विंशोत्तरी', 'The 120-year cycle from the birth Moon: Ketu 7, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17. Satya computes five levels (maha › antar › pratyantar › sookshma › prana) — no paywall.', 'BPHS ch. 18'],
      ['Yogini', 'योगिनी', 'The 36-year cycle (Mangala 1, Pingala 2, Dhanya 3, Bhramari 4, Bhadrika 5, Ulka 6, Siddha 7, Sankata 8), starting from the birth nakshatra\'s yogini.', 'Classical Yogini dasha'],
      ['Ashtottari', 'अष्टोत्तरी', 'The 108-year conditional dasha. Applies only when its eligibility tests are met — Satya prints every test and its result instead of asserting the dasha.', 'BPHS ch. 18 (conditional dashas)'],
      ['Shodashottari', 'षोडशोत्तरी', 'The 116-year conditional dasha, with the same printed eligibility tests as Ashtottari.', 'BPHS ch. 18 (conditional dashas)'],
      ['KP sub-lords', 'उप-स्वामी', 'Krishnamurti Paddhati: each graha\'s star lord, sub lord and sub-sub lord from its exact longitude, with Placidus cusps and A/B/C/D significators. Free, with the chain printed.', 'KP system (Krishnamurti)']
    ];
    for (const [title, deva, summary, source] of dashas) {
      out.push({
        id: 'dasha-' + title.toLowerCase().replace(/[^a-z]+/g, '-'), cat: 'dasha', title, deva,
        summary, source, keywords: [title.toLowerCase(), deva, 'period', 'dasha']
      });
    }
    for (const [id, title, deva, summary, source] of YOGA_INFO) {
      out.push({
        id: 'yoga-' + id, cat: 'yogas', title, deva, summary, source,
        keywords: [title.toLowerCase(), deva, 'yoga', 'dosha']
      });
    }
    const concepts = [
      ['Ayanamsa', 'अयनांश', 'The offset between the tropical (Sayan) and sidereal (Nirayana) zodiacs, caused by precession. Satya defaults to Lahiri (Chitrapaksha) and also offers KP, Raman and Sayan — the value is printed on every chart so two apps can be compared honestly.', 'Precession model · Lahiri 23.8532° at J2000'],
      ['Lagna (ascendant)', 'लग्न', 'The ecliptic degree rising on the eastern horizon at birth. It needs the birth time and place; when the time is unsettled, Satya marks every Lagna-dependent claim provisional instead of printing it as fact.', 'BPHS ch. 5'],
      ['Whole-sign houses', 'राशि भाव', 'Houses counted by whole signs from the Lagna sign. Simple, classical, and the system Satya uses everywhere — stated on the chart, not hidden.', 'Parashari whole-sign system'],
      ['Determinism', 'निश्चितता', 'Same birth data + same ayanamsa + same topic + same date always gives the same reading, verified by re-running the engine and comparing hashes. If an app gives you a different answer to the same question twice, it is a persona, not a calculation.', 'Satya design principle'],
      ['Prediction Ledger', 'पंजी', 'Every reading produces timestamped claims with a checkable date window. When the window passes, you mark what actually happened and accuracy — overall, per topic and per cited rule — is computed openly. The one dataset incumbents cannot collect, because their incentive is to keep you buying.', 'Satya Prediction Ledger'],
      ['Reading Audit', 'परीक्षा', 'Paste any other app\'s or astrologer\'s reading and Satya flags fear framing, remedy pressure, unsupported certainty and vagueness, then cross-checks named grahas against your real chart. A second opinion that works against a competitor\'s output.', 'Satya Reading Audit']
    ];
    for (const [title, deva, summary, source] of concepts) {
      out.push({
        id: 'concept-' + title.toLowerCase().replace(/[^a-z]+/g, '-'), cat: 'concepts', title, deva,
        summary, source, keywords: [title.toLowerCase(), deva]
      });
    }
    return out;
  }

  const ENTRIES = buildEntries();
  const BY_ID = Object.fromEntries(ENTRIES.map(e => [e.id, e]));

  function categories() {
    return CATEGORIES.map(c => ({
      ...c, count: ENTRIES.filter(e => e.cat === c.id).length
    }));
  }

  function byCategory(cat) {
    return ENTRIES.filter(e => e.cat === cat);
  }

  function entry(id) { return BY_ID[id] || null; }

  /** Deterministic search: title hits first, then deva, then summary/keywords. */
  function search(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return ENTRIES.slice();
    const terms = q.split(/\s+/).filter(Boolean);
    const rank = e => {
      const t = e.title.toLowerCase(), d = (e.deva || '').toLowerCase();
      const haystack = [t, d, e.summary, ...(e.keywords || [])].join(' ').toLowerCase();
      if (t === q) return 0;
      if (t.startsWith(q)) return 1;
      if (t.includes(q)) return 2;
      if (d.includes(q)) return 3;
      // A multi-word query such as "house 10" should search the whole entry,
      // not require one keyword field to contain the entire phrase.
      if (terms.every(term => haystack.includes(term))) return 4;
      return 99;
    };
    return ENTRIES
      .map(e => ({ e, r: rank(e) }))
      .filter(x => x.r < 99)
      .sort((a, b) => a.r - b.r || a.e.title.localeCompare(b.e.title))
      .map(x => x.e);
  }

  return { CATEGORIES, ENTRIES, categories, byCategory, entry, search };
});
