/* Satya · विंशोपक बल · Vimshopaka Bala (UMD, pure)
 *
 * The 20-point strength: how well a graha is placed across Parashara's
 * divisional charts. Shadbala asks how strong a graha is in the rasi chart —
 * position, direction, time, motion, nature, aspect. Vimshopaka asks a
 * different question: does the dignity survive when the zodiac is divided?
 * A graha can be strong in one and weak in the other, and the two are read
 * side by side.
 *
 * BPHS gives four schemes. Each divides the same twenty points:
 *
 *   Shadvarga     D1 6,    D2 2,   D3 4,   D9 5,   D12 2,   D30 1
 *   Saptavarga    D1 5,    D2 2,   D3 3,   D7 1,   D9 2.5,  D12 4.5, D30 2
 *   Dashavarga    D1 3, D60 5, and eight charts at 1.5
 *                 (D2 D3 D7 D9 D10 D12 D16 D30)
 *   Shodashavarga D1 3.5, D9 3, D16 2, D60 4, and the other twelve at
 *                 half or one point
 *
 * Each chart is then scored by the graha's dignity in the sign it lands in —
 * own 20, great friend 18, friend 15, neutral 10, enemy 7, great enemy 5 —
 * and the contribution is weight × points / 20. The score therefore runs 0-20,
 * and 20 is the theoretical ceiling nobody reaches.
 *
 * Grading (BPHS): above 15 the graha delivers fully, 10-15 middling,
 * 5-10 only somewhat, at the floor it cannot deliver at all.
 *
 * Friendship here is the five-fold (panchadha) relationship: the permanent
 * table adjusted by temporary friendship in this chart — reusing the same
 * relation function as Shadbala, so the two features can never disagree.
 *
 * Two variants are named, not hidden (see NOTES): some recensions score
 * exaltation as an own sign and some ignore it; the Saptavarga column is
 * printed with D12 4.5 / D9 2.5 by several texts and programs and with the
 * two swapped by others.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const V = isNode ? require('./vargas.js') : root.SatyaVargas;
  const S = isNode ? require('./shadbala.js') : root.SatyaShadbala;
  const api = factory(V, S);
  if (isNode) module.exports = api;
  else root.SatyaVimshopaka = api;
})(typeof self !== 'undefined' ? self : this, function (V, S) {
  'use strict';

  const mod = (a, n) => ((a % n) + n) % n;

  const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि'
  };

  /** Swavisva: the twenty points, split four ways. */
  const SCHEMES = {
    shadvarga: {
      key: 'shadvarga', label: 'Shadvarga', deva: 'षड्वर्ग', charts: 6,
      weights: { D1: 6, D2: 2, D3: 4, D9: 5, D12: 2, D30: 1 }
    },
    saptavarga: {
      key: 'saptavarga', label: 'Saptavarga', deva: 'सप्तवर्ग', charts: 7,
      weights: { D1: 5, D2: 2, D3: 3, D7: 1, D9: 2.5, D12: 4.5, D30: 2 }
    },
    dashavarga: {
      key: 'dashavarga', label: 'Dashavarga', deva: 'दशवर्ग', charts: 10,
      weights: { D1: 3, D2: 1.5, D3: 1.5, D7: 1.5, D9: 1.5, D10: 1.5, D12: 1.5, D16: 1.5, D30: 1.5, D60: 5 }
    },
    shodashavarga: {
      key: 'shodashavarga', label: 'Shodashavarga', deva: 'षोडशवर्ग', charts: 16,
      weights: {
        D1: 3.5, D2: 1, D3: 1, D4: 0.5, D7: 0.5, D9: 3, D10: 0.5, D12: 0.5,
        D16: 2, D20: 0.5, D24: 0.5, D27: 0.5, D30: 1, D40: 0.5, D45: 0.5, D60: 4
      }
    }
  };

  /** Vargavisva: what a placement is worth out of twenty. */
  const VARGAVISHWA = {
    own: 20, exaltation: 20, adhimitra: 18, mitra: 15,
    sama: 10, shatru: 7, adhishatru: 5, debilitation: 5
  };

  const DIGNITY_DEVA = {
    own: 'स्वक्षेत्र', exaltation: 'उच्च', adhimitra: 'अधिमित्र', mitra: 'मित्र',
    sama: 'सम', shatru: 'शत्रु', adhishatru: 'अधिशत्रु', debilitation: 'नीच'
  };

  const EXALT_SIGN = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
  const DEBIL_SIGN = { Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0 };

  const NOTES = [
    'Friendship is the five-fold (panchadha) relationship: the permanent table adjusted by temporary friendship in this chart. The same function Shadbala uses, so the two features cannot disagree.',
    'Exaltation is scored as an own sign here (20) and debilitation at the floor (5). Some recensions ignore exaltation entirely and score the sign only by its lord’s friendship; a graha exalted in a friend’s sign then scores 15 instead of 20. Satya names the choice.',
    'The most-quoted Saptavarga weights give D12 4.5 and D9 2.5. Several later texts and programs swap those two. Satya uses the majority table and says which.',
    'Shodashavarga gives four of its twenty points to the D60, which changes sign every half a degree — roughly two minutes of birth time. Read the sixteen-chart score only if the birth time is trusted; the six- and seven-chart schemes exist precisely so that an ordinary birth record still gets an honest number.',
    'Rahu and Ketu have no sign of their own, so no classical Vimshopaka is defined for them. They are absent rather than invented.'
  ];

  /** BPHS grading of the twenty-point score. */
  function grade(score) {
    if (score > 15) return { key: 'full', label: 'full results', deva: 'पूर्ण' };
    if (score >= 10) return { key: 'medium', label: 'middling results', deva: 'मध्यम' };
    if (score > 5) return { key: 'modest', label: 'some results', deva: 'अल्प' };
    return { key: 'weak', label: 'cannot deliver', deva: 'निष्फल' };
  }

  /** Dignity of a graha in a varga sign, using the compound relationship. */
  function dignity(name, sign, signs) {
    if (S.OWN[name].includes(sign)) return 'own';
    if (EXALT_SIGN[name] === sign) return 'exaltation';
    if (DEBIL_SIGN[name] === sign) return 'debilitation';
    const lord = V.SIGN_LORD[sign];
    if (lord === name) return 'own';
    return S.compositeRelation(name, lord, signs);
  }

  /** All four schemes for all seven grahas. */
  function score(chart) {
    const signs = {};
    PLANETS.forEach(n => { signs[n] = Math.floor(chart.byName[n].longitude / 30); });

    const planets = PLANETS.map(name => {
      const lon = chart.byName[name].longitude;
      const schemes = {};
      for (const key of Object.keys(SCHEMES)) {
        const scheme = SCHEMES[key];
        const rows = Object.entries(scheme.weights).map(([varga, weight]) => {
          const v = V.vargaPosition(lon, varga);
          const dg = dignity(name, v.sign, signs);
          const vv = VARGAVISHWA[dg];
          return {
            varga, weight, sign: v.sign, signName: v.signName, lord: V.SIGN_LORD[v.sign],
            dignity: dg, dignityDeva: DIGNITY_DEVA[dg], vargavishwa: vv,
            contribution: weight * vv / 20
          };
        });
        const total = rows.reduce((s, r) => s + r.contribution, 0);
        schemes[key] = {
          score: total,
          grade: grade(total),
          rows,
          goodVargas: rows.filter(r => r.dignity === 'own' || r.dignity === 'exaltation').length,
          weightTotal: rows.reduce((s, r) => s + r.weight, 0)
        };
      }
      return { name, deva: DEVA[name], sign: signs[name], signName: V.SIGN_NAMES[signs[name]], schemes };
    });

    // The sixteen-chart score is the headline: it is the scheme that uses every
    // division Parashara defines. The ranking is stable across the four.
    const ranked = planets.slice().sort((a, b) => b.schemes.shodashavarga.score - a.schemes.shodashavarga.score);
    ranked.forEach((p, i) => { p.rank = i + 1; });
    planets.forEach(p => { p.rank = ranked.findIndex(r => r.name === p.name) + 1; });

    const signature = planets.map(p => `${p.name}:${p.schemes.shodashavarga.score.toFixed(4)}`).join('|');

    return {
      planets,
      ranked,
      strongest: ranked[0],
      weakest: ranked[ranked.length - 1],
      ceiling: 20,
      schemes: SCHEMES,
      notes: NOTES,
      determinismHash: S.hash(signature)
    };
  }

  return { PLANETS, DEVA, SCHEMES, VARGAVISHWA, DIGNITY_DEVA, EXALT_SIGN, DEBIL_SIGN, NOTES, grade, dignity, score };
});
