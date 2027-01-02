/* Satya · वर्ग · divisional charts (UMD, pure)
 *
 * Parashari varga rules, implemented from the standard definitions:
 *   D1  Rashi        — 30°  per part, start = the sign itself
 *   D2  Hora         — 15°  per part (used for wealth, shown for completeness)
 *   D3  Drekkana     — 10°  per part, start = sign, +4 signs per part
 *   D7  Saptamsa     — 30/7 per part, odd signs start at the sign, even at the 7th
 *   D9  Navamsa      — 30/9 per part, movable signs start at the sign,
 *                      fixed at the 9th from it, dual at the 5th
 *   D10 Dashamsa     — 3°   per part, odd signs start at the sign, even at the 9th
 *   D12 Dwadasamsa   — 2.5° per part, start = the sign
 *
 * Every function is pure and deterministic: same sidereal longitude → same varga sign.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SatyaVargas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const SIGN_SHORT = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'];
  const SIGN_LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
    'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  const MOVABLE = [0, 3, 6, 9], FIXED = [1, 4, 7, 10], DUAL = [2, 5, 8, 11];

  const VARGAS = {
    D1: { key: 'D1', label: 'Rashi', deva: 'राशि', division: 1, note: 'The birth chart itself.' },
    D2: { key: 'D2', label: 'Hora', deva: 'होरा', division: 2, note: 'Wealth and sustenance.' },
    D3: { key: 'D3', label: 'Drekkana', deva: 'द्रेक्काण', division: 3, note: 'Siblings and courage.' },
    D4: { key: 'D4', label: 'Chaturthamsa', deva: 'चतुर्थांश', division: 4, note: 'Property, home and fixed assets.' },
    D7: { key: 'D7', label: 'Saptamsa', deva: 'सप्तांश', division: 7, note: 'Children and creativity.' },
    D9: { key: 'D9', label: 'Navamsa', deva: 'नवांश', division: 9, note: 'Marriage, dharma and the inner chart.' },
    D10: { key: 'D10', label: 'Dashamsa', deva: 'दशांश', division: 10, note: 'Career and public action.' },
    D12: { key: 'D12', label: 'Dwadasamsa', deva: 'द्वादशांश', division: 12, note: 'Parents and lineage.' },
    D16: { key: 'D16', label: 'Shodasamsa', deva: 'षोडशांश', division: 16, note: 'Vehicles, comforts and happiness.' },
    D20: { key: 'D20', label: 'Vimsamsa', deva: 'विंशांश', division: 20, note: 'Spiritual practice and devotion.' },
    D24: { key: 'D24', label: 'Chaturvimsamsa', deva: 'चतुर्विंशांश', division: 24, note: 'Learning and education.' },
    D27: { key: 'D27', label: 'Bhamsa', deva: 'सप्तविंशांश', division: 27, note: 'Inborn strengths and weaknesses.' },
    D30: { key: 'D30', label: 'Trimsamsa', deva: 'त्रिंशांश', division: 30, note: 'Difficulties, health and adversity.' },
    D40: { key: 'D40', label: 'Khavedamsa', deva: 'खवेदांश', division: 40, note: "The mother's line." },
    D45: { key: 'D45', label: 'Akshavedamsa', deva: 'अक्षवेदांश', division: 45, note: "The father's line and character." },
    D60: { key: 'D60', label: 'Shashtiamsa', deva: 'षष्ट्यंश', division: 60, note: 'The deepest layer — needs an exact birth time.' }
  };

  /**
   * D5, D6, D8 and D11 are deliberately absent: BPHS has no rule for them and the
   * published schemes disagree with each other, so any number would be a guess.
   * Saying so is more useful than printing a confident wrong chart.
   */
  const EXCLUDED = ['D5', 'D6', 'D8', 'D11'];

  const mod = (x, m) => ((x % m) + m) % m;

  /**
   * Which sign a longitude falls in, for a given varga.
   * @param {number} longitude sidereal longitude 0..360
   * @param {string} vargaKey one of VARGAS keys
   * @returns {{sign:number, signName:string, part:number, partSpan:number}}
   */
  function vargaPosition(longitude, vargaKey) {
    const v = VARGAS[vargaKey] || VARGAS.D1;
    const lon = mod(Number(longitude) || 0, 360);
    const sign = Math.floor(lon / 30);
    const deg = lon - sign * 30;
    const n = v.division;
    const partSpan = 30 / n;
    const part = Math.min(n - 1, Math.floor(deg / partSpan));
    let start;
    switch (v.key) {
      case 'D1': start = sign; break;
      case 'D2': {
        // Hora: odd signs — first half Leo, second half Cancer; even signs the reverse
        const odd = sign % 2 === 0;
        start = odd ? (part === 0 ? 4 : 3) : (part === 0 ? 3 : 4);
        return { sign: start, signName: SIGN_NAMES[start], part, partSpan };
      }
      case 'D3': start = sign; break;
      case 'D7': start = sign % 2 === 0 ? sign : (sign + 6) % 12; break;
      case 'D9':
        if (MOVABLE.includes(sign)) start = sign;
        else if (FIXED.includes(sign)) start = (sign + 8) % 12;
        else start = (sign + 4) % 12;
        break;
      case 'D10': start = sign % 2 === 0 ? sign : (sign + 8) % 12; break;
      case 'D12': start = sign; break;
      // D4 counts the four kendras from the sign itself: +0, +3, +6, +9
      case 'D4': return { sign: (sign + part * 3) % 12, signName: SIGN_NAMES[(sign + part * 3) % 12], part, partSpan };
      // fixed starts: movable → Aries, fixed → Leo, dual → Sagittarius
      case 'D16':
      case 'D45': start = MOVABLE.includes(sign) ? 0 : FIXED.includes(sign) ? 4 : 8; break;
      // fixed starts: movable → Aries, fixed → Sagittarius, dual → Leo
      case 'D20': start = MOVABLE.includes(sign) ? 0 : FIXED.includes(sign) ? 8 : 4; break;
      // odd → Leo, even → Cancer
      case 'D24': start = sign % 2 === 0 ? 4 : 3; break;
      // by element: fire → Aries, earth → Cancer, air → Libra, water → Capricorn
      case 'D27': start = [0, 3, 6, 9][sign % 4]; break;
      // odd → Aries, even → Libra
      case 'D40': start = sign % 2 === 0 ? 0 : 6; break;
      case 'D60': start = sign; break;
      // Trimsamsa is unequal: 5-5-8-7-5 degrees, Mars/Saturn/Jupiter/Mercury/Venus
      // in an odd sign and the reverse in an even sign. Cancer and Leo never appear.
      case 'D30': {
        const BANDS = [
          { span: 5, odd: 0, even: 1 },    // Mars → Aries, Venus → Taurus
          { span: 5, odd: 10, even: 5 },   // Saturn → Aquarius, Mercury → Virgo
          { span: 8, odd: 8, even: 11 },   // Jupiter → Sagittarius, Jupiter → Pisces
          { span: 7, odd: 2, even: 9 },    // Mercury → Gemini, Saturn → Capricorn
          { span: 5, odd: 6, even: 7 }     // Venus → Libra, Mars → Scorpio
        ];
        const odd = sign % 2 === 0;
        let cursor = 0;
        for (let i = 0; i < BANDS.length; i++) {
          const band = BANDS[i];
          if (deg < cursor + band.span || i === BANDS.length - 1) {
            const target = odd ? band.odd : band.even;
            return { sign: target, signName: SIGN_NAMES[target], part: i, partSpan: band.span };
          }
          cursor += band.span;
        }
        break;
      }
      default: start = sign;
    }
    const vargaSign = v.key === 'D3'
      ? (start + part * 4) % 12
      : (start + part) % 12;
    return { sign: vargaSign, signName: SIGN_NAMES[vargaSign], part, partSpan };
  }

  /**
   * Build a full varga chart (sign + house per graha, varga lagna).
   * @param {object} chart output of Ephemeris.buildChart
   * @param {string} vargaKey
   */
  function vargaChart(chart, vargaKey) {
    const key = VARGAS[vargaKey] ? vargaKey : 'D1';
    const asc = vargaPosition(chart.ascendant, key);
    // A varga is a sign/part map rather than another ephemeris. Keep the
    // part-based degree already used by the chart, and give it a finite
    // longitude so the wheel renderer can place the grahas without falling
    // back to the natal chart's coordinates. D1 retains the exact sky
    // longitude because it is the birth chart itself.
    const ascDegree = key === 'D1' ? mod(chart.ascendant, 30) : asc.part * asc.partSpan;
    const ascLongitude = key === 'D1' ? chart.ascendant : asc.sign * 30 + ascDegree;
    const planets = chart.planets.map(p => {
      const vp = vargaPosition(p.longitude, key);
      const degree = key === 'D1' ? mod(p.longitude, 30) : vp.part * vp.partSpan;
      const longitude = key === 'D1' ? p.longitude : vp.sign * 30 + degree;
      return {
        name: p.name,
        sign: vp.sign,
        signName: vp.signName,
        house: mod(vp.sign - asc.sign, 12) + 1,
        retrograde: p.retrograde,
        part: vp.part,
        longitude,
        degreeInSign: Math.round(degree * 100) / 100
      };
    });
    const houses = Array.from({ length: 12 }, (_, i) => {
      const sign = (asc.sign + i) % 12;
      return {
        house: i + 1,
        sign,
        signName: SIGN_NAMES[sign],
        lord: SIGN_LORD[sign],
        planets: planets.filter(p => p.sign === sign).map(p => p.name)
      };
    });
    return {
      varga: key,
      label: VARGAS[key].label,
      deva: VARGAS[key].deva,
      note: VARGAS[key].note,
      ascendant: ascLongitude,
      ascendantDegreeInSign: Math.round(ascDegree * 100) / 100,
      ascendantSign: asc.sign,
      ascendantSignName: asc.signName,
      planets,
      byName: Object.fromEntries(planets.map(p => [p.name, p])),
      houses,
      determinismHash: hash(JSON.stringify({ key, asc: asc.sign, planets: planets.map(p => [p.name, p.sign]) }))
    };
  }

  /** Compare D1 and D9 dignities for a "vargottama" check (same sign in both). */
  function vargottama(chart) {
    return chart.planets
      .filter(p => vargaPosition(p.longitude, 'D9').sign === p.sign)
      .map(p => ({ name: p.name, sign: p.signName }));
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { VARGAS, EXCLUDED, SIGN_NAMES, SIGN_SHORT, SIGN_LORD, vargaPosition, vargaChart, vargottama };
});
