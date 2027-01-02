/* Satya · जैमिनी · Jaimini Chara Karakas (UMD, pure)
 *
 * Parashara is the system this app mostly computes. Jaimini is the other
 * classical school, and its opening move is different: instead of houses and
 * lords, it reads a hierarchy of *karakas* — significators — assigned to the
 * seven grahas by how far each has travelled through its own sign.
 *
 * The rule, stated so it can be checked rather than trusted:
 *   • rank the grahas by their longitude *within the sign* (0–30°), not by
 *     their absolute longitude — a graha at 29° of any sign outranks one at 1°;
 *   • the highest becomes Atmakaraka (the soul), then Amatyakaraka, Bhratri,
 *     Matri, Pitri, Gnyati and Dara (spouse);
 *   • Rahu is optional. Classical Jaimini uses the seven grahas; several
 *     modern recensions admit Rahu, and because he moves backwards his
 *     "advance" is counted as 30° − his degree-in-sign. Both are computed and
 *     the choice is printed, never assumed.
 *   • Karakamsa is the navamsa (D9) sign of the Atmakaraka — the sign the soul
 *     occupies in the harmonic chart — and its house is measured from the D9
 *     ascendant, not from the D1 Lagna.
 *
 * Jaimini is a second opinion, not a replacement: it disagrees with Parashara
 * by design, and a card that printed one school's answer as "the" answer would
 * be the thing this app exists to argue against.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaJaimini = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  /** The seven karakas, in the order the degrees assign them. */
  const KARAKAS = [
    { key: 'atma', label: 'Atmakaraka', deva: 'आत्मकारक', sense: 'the soul, self, vitality, the body' },
    { key: 'amatya', label: 'Amatyakaraka', deva: 'आमात्यकारक', sense: 'the minister: intellect, counsel, work' },
    { key: 'bhratri', label: 'Bhratrikaraka', deva: 'भ्रातृकारक', sense: 'brothers, courage, effort, the hands' },
    { key: 'matri', label: 'Matrikaraka', deva: 'मातृकारक', sense: 'the mother: heart, home, happiness' },
    { key: 'pitri', label: 'Pitrikaraka', deva: 'पितृकारक', sense: 'the father: authority, guidance, dharma' },
    { key: 'gnati', label: 'Gnyatikaraka', deva: 'ज्ञातिकारक', sense: 'relatives, community, skill, trade' },
    { key: 'dara', label: 'Darakaraka', deva: 'दारकारक', sense: 'the spouse: partnership, the 7th house' }
  ];

  const SEVEN = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /**
   * Assign the Chara Karakas.
   * @param {object} chart  result of SatyaEphemeris.buildChart
   * @param {{includeRahu?:boolean}} [opts]
   */
  function charaKarakas(chart, opts) {
    if (!chart || !chart.byName) throw new Error('A birth chart is required');
    const includeRahu = !!(opts && opts.includeRahu);
    const grahas = includeRahu ? SEVEN.concat(['Rahu']) : SEVEN.slice();

    const ranked = grahas.map(name => {
      const p = chart.byName[name];
      const degreeInSign = p.degreeInSign;
      // Rahu is counted backwards: his advance is the distance still to run.
      const advanced = name === 'Rahu' ? 30 - degreeInSign : degreeInSign;
      return {
        name,
        deva: DEVA[name],
        sign: p.signName,
        signIndex: p.sign,
        degreeInSign: Math.round(degreeInSign * 100) / 100,
        advanced: Math.round(advanced * 100) / 100,
        house: p.house,
        retrograde: !!p.retrograde,
        longitude: p.longitude
      };
    }).sort((a, b) => (b.advanced - a.advanced) || (b.longitude - a.longitude) || (a.name < b.name ? -1 : 1));

    const karakas = KARAKAS.map((k, i) => {
      const g = ranked[i];
      if (!g) return null;
      return Object.assign({}, k, g);
    });

    const ak = karakas[0] || null;
    let karakamsa = null;
    if (ak) {
      const d9Sign = E.d9Sign(ak.longitude);
      karakamsa = {
        signIndex: d9Sign,
        sign: E.SIGNS[d9Sign].name,
        lord: E.SIGNS[d9Sign].lord,
        houseFromD9Lagna: ((d9Sign - chart.d9AscendantSign) % 12 + 12) % 12 + 1,
        sameAsLagna: d9Sign === chart.ascendantSign,
        note: 'The navamsa sign of the Atmakaraka, measured from the D9 ascendant.'
      };
    }

    const result = {
      includeRahu,
      rule: 'Ranked by longitude within the sign (0–30°)' + (includeRahu ? '; Rahu counted backwards (30° − degree)' : '; Rahu not admitted (classical seven-graha scheme)'),
      karakas,
      atmakaraka: ak,
      karakamsa,
      determinismHash: hash(JSON.stringify({
        k: karakas.map(k => k && [k.key, k.name, Math.round(k.advanced * 100)]),
        ks: karakamsa && [karakamsa.signIndex, karakamsa.houseFromD9Lagna]
      }))
    };
    return result;
  }

  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु'
  };

  return {
    KARAKAS, SEVEN, DEVA,
    charaKarakas,
    note: 'Jaimini assigns its karakas by degrees travelled inside the sign, not by absolute longitude, and it reads the chart through those significators rather than through house lords. It is a parallel classical system: where it disagrees with the Parashari reading, both are printed and neither is called the truth.'
  };
});
