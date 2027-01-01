/* Satya · अंक ज्योतिष · numerology, with the arithmetic shown (UMD, pure)
 *
 * Numerology is the one thing in an astrology app that is not astronomy: the
 * numbers come from decimal arithmetic on a date and a spelling, not from the
 * sky. That is exactly why it is worth printing the working — every step here
 * can be checked by hand, and the app never asks you to trust a paragraph.
 *
 * What is computed:
 *   · the janma (birth) number — the day of the month, reduced
 *   · the bhagya (destiny) number — every digit of the birth date, reduced
 *   · the name number — Pythagorean and Chaldean, both shown, because the two
 *     systems disagree and the disagreement is the honest part
 *   · soul urge (vowels) and personality (consonants) from the Pythagorean table
 *
 * What is *not* done: no predictions, no "lucky number", no remedy to buy.
 * The classical planet of each number is named (1 Sun, 2 Moon, 3 Jupiter,
 * 4 Rahu, 5 Mercury, 6 Venus, 7 Ketu, 8 Saturn, 9 Mars — the Cheiro/Vedic
 * convention), and then the chart is consulted: where does that graha actually
 * sit? A number is arithmetic; the chart is not. The card shows both and says
 * which is which.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaNumerology = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Pythagorean: A=1 … I=9, J=1 … R=9, S=1 … Z=8
  const PYTHAGOREAN = {
    A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, I: 9,
    J: 1, K: 2, L: 3, M: 4, N: 5, O: 6, P: 7, Q: 8, R: 9,
    S: 1, T: 2, U: 3, V: 4, W: 5, X: 6, Y: 7, Z: 8
  };

  // Chaldean: 9 is never used — the classical reason given is that 9 is the
  // number of the whole and cannot belong to a letter.
  const CHALDEAN = {
    A: 1, B: 2, C: 3, D: 4, E: 5, F: 8, G: 3, H: 5, I: 1,
    J: 1, K: 2, L: 3, M: 4, N: 5, O: 7, P: 8, Q: 1, R: 2,
    S: 3, T: 4, U: 6, V: 6, W: 6, X: 5, Y: 1, Z: 7
  };

  const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

  // The classical number → graha assignment, as used in Indian numerology and
  // in Cheiro's Book of Numbers. 4 and 7 belong to the nodes, which is why the
  // chart reading for those two is deliberately cautious.
  const GRAHA = {
    1: 'Sun', 2: 'Moon', 3: 'Jupiter', 4: 'Rahu', 5: 'Mercury',
    6: 'Venus', 7: 'Ketu', 8: 'Saturn', 9: 'Mars'
  };
  const GRAHA_DEVA = {
    1: 'सूर्य', 2: 'चन्द्र', 3: 'गुरु', 4: 'राहु', 5: 'बुध',
    6: 'शुक्र', 7: 'केतु', 8: 'शनि', 9: 'मंगल'
  };
  const WEEKDAY = {
    1: 'Sunday', 2: 'Monday', 3: 'Thursday', 4: 'Saturday', 5: 'Wednesday',
    6: 'Friday', 7: 'Tuesday', 8: 'Saturday', 9: 'Tuesday'
  };

  const MASTER = new Set([11, 22, 33]);

  /** Sum the digits of a non-negative integer. */
  function digitSum(n) {
    let sum = 0;
    let x = Math.abs(Math.trunc(n));
    while (x > 0) { sum += x % 10; x = Math.floor(x / 10); }
    return sum;
  }

  /**
   * Reduce to a single digit, keeping the working.
   * Master numbers (11, 22, 33) are reported as "11/2" rather than hidden,
   * because the two traditions differ about whether they should be reduced.
   */
  function reduce(n) {
    const start = Math.abs(Math.trunc(n));
    const steps = [start];
    let cur = start;
    let master = null;
    while (cur > 9) {
      if (MASTER.has(cur) && master == null) master = cur;
      cur = digitSum(cur);
      steps.push(cur);
    }
    return { value: cur, steps, master };
  }

  function lettersOf(str) {
    return String(str || '').toUpperCase().replace(/[^A-Z]/g, '').split('');
  }

  /** Worth of a word in one of the two tables, with every letter's value. */
  function wordValue(str, table) {
    const letters = lettersOf(str).map(ch => ({ ch, value: table[ch] }));
    const total = letters.reduce((a, b) => a + b.value, 0);
    const red = reduce(total);
    return { total, value: red.value, steps: red.steps, master: red.master, letters };
  }

  function birth(dayNumber) {
    const red = reduce(dayNumber);
    return {
      label: 'Janma (birth) number',
      raw: Math.trunc(dayNumber),
      total: Math.trunc(dayNumber),
      value: red.value,
      steps: red.steps,
      master: red.master,
      display: red.master ? `${red.master}/${red.value}` : String(red.value),
      graha: GRAHA[red.value], grahaDeva: GRAHA_DEVA[red.value], weekday: WEEKDAY[red.value],
      rule: `day of the month ${Math.trunc(dayNumber)}, digits summed until one remains`
    };
  }

  function destiny(dateISO) {
    const digits = String(dateISO || '').replace(/[^0-9]/g, '');
    if (digits.length < 8) return null;
    const y = digits.slice(0, 4), m = digits.slice(4, 6), d = digits.slice(6, 8);
    const total = digitSum(Number(y)) + digitSum(Number(m)) + digitSum(Number(d));
    const red = reduce(total);
    return {
      label: 'Bhagya (destiny) number',
      raw: `sum of ${digitSum(Number(y))} + ${digitSum(Number(m))} + ${digitSum(Number(d))}`,
      total,
      value: red.value,
      steps: red.steps,
      master: red.master,
      display: red.master ? `${red.master}/${red.value}` : String(red.value),
      graha: GRAHA[red.value], grahaDeva: GRAHA_DEVA[red.value], weekday: WEEKDAY[red.value],
      rule: 'every digit of the birth date, reduced'
    };
  }

  function name(name) {
    const letters = lettersOf(name);
    if (!letters.length) {
      return {
        empty: true,
        note: 'The number tables are Latin-alphabet. A name written in Devanagari or Odia needs a transliteration first — the app will not invent one, because the spelling decides the total.'
      };
    }
    const pyth = wordValue(name, PYTHAGOREAN);
    const chald = wordValue(name, CHALDEAN);
    const vowelSum = letters.filter(ch => VOWELS.has(ch)).reduce((a, ch) => a + PYTHAGOREAN[ch], 0);
    const consSum = letters.filter(ch => !VOWELS.has(ch)).reduce((a, ch) => a + PYTHAGOREAN[ch], 0);
    const soul = reduce(vowelSum), personality = reduce(consSum);
    return {
      empty: false,
      clean: letters.join(''),
      pythagorean: pyth,
      chaldean: chald,
      agree: pyth.value === chald.value,
      soulUrge: { value: soul.value, total: vowelSum, steps: soul.steps, master: soul.master },
      personality: { value: personality.value, total: consSum, steps: personality.steps, master: personality.master },
      value: pyth.value,
      display: pyth.master ? `${pyth.master}/${pyth.value}` : String(pyth.value),
      graha: GRAHA[pyth.value], grahaDeva: GRAHA_DEVA[pyth.value], weekday: WEEKDAY[pyth.value],
      rule: 'Pythagorean A=1…I=9 cycling; Chaldean uses the classical letter values, which never total 9 for a single letter'
    };
  }

  /** Where does the number's graha actually sit in this chart? */
  function crossCheck(num, chart) {
    if (!num || !chart || !chart.planets) return null;
    const planet = (chart.byName && chart.byName[num.graha]) || null;
    if (!planet) return null;
    return {
      number: num.value, display: num.display || String(num.value), graha: num.graha, grahaDeva: num.grahaDeva,
      house: planet.house, signName: planet.signName, sign: planet.sign,
      dignity: planet.dignity || null, retrograde: !!planet.retrograde,
      nakshatra: planet.nakshatra ? planet.nakshatra.name : null,
      line: `${num.graha} is in the ${ordinal(planet.house)} house from your Lagna, in ${planet.signName}${planet.dignity && planet.dignity !== 'Neutral' ? ' (' + planet.dignity.toLowerCase() + ')' : ''}${planet.retrograde ? ', retrograde' : ''}`
    };
  }

  function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Everything the card needs. */
  function full(profile, chart) {
    const p = profile || {};
    const iso = String(p.birthDateTime || '').slice(0, 10);
    const day = Number(iso.slice(8, 10)) || 1;
    const b = birth(day);
    const d = destiny(iso);
    const n = name(p.name || '');
    const checks = [crossCheck(b, chart), d ? crossCheck(d, chart) : null, n && !n.empty ? crossCheck(n, chart) : null]
      .filter(Boolean);
    return {
      birth: b,
      destiny: d,
      name: n,
      checks,
      numbers: [b.value, d ? d.value : null, n && !n.empty ? n.pythagorean.value : null].filter(x => x != null),
      notes: [
        'The arithmetic is decimal, not astronomical: these numbers come from the date and the spelling, not from the sky. Every step is printed so you can check it by hand.',
        'The planet of a number is the classical convention (1 Sun, 2 Moon, 3 Jupiter, 4 Rahu, 5 Mercury, 6 Venus, 7 Ketu, 8 Saturn, 9 Mars); it is a naming, not a measurement.',
        'Numbers 4 and 7 belong to Rahu and Ketu, whose house readings the classical texts dispute, so nothing here turns them into advice.',
        'Pythagorean and Chaldean spellings of the same name often disagree. Both are shown; neither is called the right one.'
      ],
      determinismHash: hash(JSON.stringify({
        d: iso, n: n.empty ? '' : n.clean,
        b: b.value, dy: d ? d.value : null, py: n.empty ? null : n.pythagorean.value, ch: n.empty ? null : n.chaldean.value
      }))
    };
  }

  return {
    PYTHAGOREAN, CHALDEAN, GRAHA, GRAHA_DEVA, WEEKDAY, MASTER,
    digitSum, reduce, wordValue, birth, destiny, name, crossCheck, ordinal, full, hash
  };
});
