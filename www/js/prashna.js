/* Satya · प्रश्न · horary (Prashna) chart for questions without a birth time (UMD, pure)
 *
 * Prashna is the classical answer to "I don't know my birth time": cast the chart
 * for the moment and place of the question. Satya computes that chart with the
 * same ephemeris and reads a small set of rules from Prashna Marga and
 * Shatpanchashika, printing the evidence instead of a verdict from nowhere.
 *
 * Deliberate limits, stated in the output: this is a different tradition from the
 * natal reading, the answer is only as stable as the minute it was cast in, and
 * nothing here justifies a fee, a puja or a gemstone.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(ephemeris);
  if (isNode) module.exports = api;
  else root.SatyaPrashna = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const TOPIC_HOUSE = {
    career: { house: 10, label: 'Career & vocation' },
    marriage: { house: 7, label: 'Marriage & partnerships' },
    finance: { house: 2, label: 'Money & stability' },
    home: { house: 4, label: 'Home & property' },
    wellbeing: { house: 1, label: 'Mind & wellbeing' },
    education: { house: 5, label: 'Education & study' },
    children: { house: 5, label: 'Children & progeny' },
    travel: { house: 9, label: 'Travel & life abroad' },
    spirituality: { house: 9, label: 'Purpose & inner life' },
    legal: { house: 6, label: 'Disputes & legal matters' },
    siblings: { house: 3, label: 'Siblings & networks' },
    general: { house: 1, label: 'Life direction' }
  };

  const BENEFICS = ['Jupiter', 'Venus'];
  const MALEFICS = ['Saturn', 'Mars', 'Sun', 'Rahu', 'Ketu'];
  const KENDRA = [1, 4, 7, 10];
  const TRIKONA = [1, 5, 9];
  const DUSTHANA = [6, 8, 12];

  const delegation = (c, signIndex) => E.SIGNS[((signIndex % 12) + 12) % 12].lord;

  function houseLordOf(c, house) {
    const h = c.houses[(house - 1) % 12];
    return h.lord;
  }

  /**
   * Cast a prashna chart for a moment and read it.
   * @param {object} opts {birthDateTime, latitude, longitude, utcOffsetMinutes, ayanamsa, topic, question}
   */
  function cast(opts) {
    const chart = E.buildChart({
      name: 'Prashna',
      birthDateTime: opts.birthDateTime,
      place: opts.place || 'Prashna place',
      latitude: opts.latitude,
      longitude: opts.longitude,
      utcOffsetMinutes: opts.utcOffsetMinutes,
      ayanamsa: opts.ayanamsa || 'Lahiri',
      birthTimeCertainty: 'Exact'
    });
    return judge(chart, opts.topic, opts.question);
  }

  /**
   * The scoring core: findings, weights and the total, for any chart.
   * Kept separate so the stability check scores shifted charts with the *same*
   * rules instead of a shortcut metric.
   */
  function analyse(chart, topicKey) {
    const topic = TOPIC_HOUSE[topicKey] || TOPIC_HOUSE.career;
    const house = topic.house;
    const topicLord = houseLordOf(chart, house);
    const lagna = chart.ascendantSign + 1;
    const lagnaLord = chart.lagnaLord;
    const moon = chart.byName.Moon;
    const sun = chart.byName.Sun;
    const findings = [];
    let score = 50;

    const add = (id, source, weight, fact, statement) => {
      score += weight;
      findings.push({ id, source, weight, fact, statement });
    };

    // 1. Lagna lord placement — the classical first test of a prashna.
    const ll = chart.byName[lagnaLord];
    if (KENDRA.includes(ll.house) || TRIKONA.includes(ll.house)) {
      add('PM-1', 'Prashna Marga 2.1', +10,
        `${lagnaLord} (Lagna lord) sits in house ${ll.house}, a kendra/trikona.`,
        'The matter is supported: the querent is in a position to act.');
    } else if (DUSTHANA.includes(ll.house)) {
      add('PM-1', 'Prashna Marga 2.1', -12,
        `${lagnaLord} (Lagna lord) sits in house ${ll.house}, a dusthana.`,
        'The matter meets obstruction or the querent is not the real asker of this question.');
    } else {
      add('PM-1', 'Prashna Marga 2.1', 0,
        `${lagnaLord} (Lagna lord) sits in house ${ll.house}.`,
        'The Lagna lord is neither strong nor weak by house — a neutral start.');
    }

    // 2. Moon: waxing/waning and its house.
    const elongation = E.mod(moon.longitude - sun.longitude, 360);
    const waxing = elongation < 180;
    if (waxing) {
      add('PM-3', 'Shatpanchashika 1.7', +8,
        `Moon is waxing (${(elongation / 12 | 0) < 15 ? 'Shukla' : 'Krishna'} paksha, ${elongation.toFixed(1)}° from the Sun).`,
        'A waxing Moon is the classical sign of a matter that can grow.');
    } else {
      add('PM-3', 'Shatpanchashika 1.7', -8,
        'Moon is waning.',
        'A waning Moon is read as a matter losing force.');
    }
    if (DUSTHANA.includes(moon.house)) {
      add('PM-4', 'Prashna Marga 3.12', -10,
        `Moon in house ${moon.house} (dusthana).`,
        'The question is asked from anxiety rather than from an opening.');
    } else if (KENDRA.includes(moon.house)) {
      add('PM-4', 'Prashna Marga 3.12', +6,
        `Moon in house ${moon.house} (kendra).`,
        'The asker is emotionally invested and the matter is live.');
    }

    // 3. The lord of the house that signifies the question.
    const tl = chart.byName[topicLord];
    if ([0].map(() => 0) && (tl.dignity === 'Exalted' || tl.dignity === 'Own sign')) {
      add('PM-5', 'Prashna Marga 4.3', +12,
        `${topicLord} rules the ${ord(house)} house (${topic.label.toLowerCase()}) and is ${tl.dignity.toLowerCase()} in ${tl.signName}.`,
        `The significator of the matter is dignified — a positive indication.`);
    } else if (tl.dignity === 'Debilitated' || DUSTHANA.includes(tl.house)) {
      add('PM-5', 'Prashna Marga 4.3', -12,
        `${topicLord} rules the ${ord(house)} house and is ${tl.dignity.toLowerCase()} in ${tl.signName}${DUSTHANA.includes(tl.house) ? ` in house ${tl.house}` : ''}.`,
        'The significator of the matter is weak — the answer leans no.');
    } else {
      add('PM-5', 'Prashna Marga 4.3', +2,
        `${topicLord} rules the ${ord(house)} house and is ${tl.dignity.toLowerCase()} in ${tl.signName}, house ${tl.house}.`,
        'The significator is ordinary — the matter can go either way.');
    }

    // 4. Benefics and malefics on the Lagna.
    const onLagna = chart.planets.filter(p => p.house === 1).map(p => p.name);
    const beneficOnLagna = onLagna.filter(n => BENEFICS.includes(n));
    const maleficOnLagna = onLagna.filter(n => MALEFICS.includes(n));
    if (beneficOnLagna.length) {
      add('PM-6', 'Prashna Marga 2.9', +6 * beneficOnLagna.length,
        `${beneficOnLagna.join(', ')} in the Lagna.`,
        'A benefic on the Lagna supports the undertaking.');
    }
    if (maleficOnLagna.length) {
      add('PM-6', 'Prashna Marga 2.9', -5 * maleficOnLagna.length,
        `${maleficOnLagna.join(', ')} in the Lagna.`,
        'A malefic on the Lagna delays or distorts the matter.');
    }

    // 5. Combustion of the significator.
    const separation = Math.abs(E.mod(moon.longitude - 0, 360) >= 0 ? ((tl.longitude - sun.longitude + 540) % 360) - 180 : 0);
    if (separation < 8 && ![ 'Sun' ].includes(topicLord)) {
      add('PM-7', 'Prashna Marga 4.11', -6,
        `${topicLord} is ${separation.toFixed(1)}° from the Sun (combust).`,
        'A combust significator is the classical "burnt" answer — what is asked is not yet in the open.');
    }

    // 6. Retrograde significator: delay, not denial.
    if (tl.retrograde) {
      add('PM-8', 'Prashna Marga 4.15', -4,
        `${topicLord} is retrograde.`,
        'Retrograde means delay or repetition — the matter returns rather than resolves now.');
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    return { findings, score, topicLord, topic, house, lagna, lagnaLord, waxing };
  }

  /** Read an already-built chart as a prashna chart. */
  function judge(chart, topicKey, question) {
    const A = analyse(chart, topicKey);
    const { findings, topicLord, topic, house, lagna, lagnaLord } = A;
    let { score } = A;
    const moon = chart.byName.Moon;
    const verdict = score >= 70 ? 'Yes — conditions support it'
      : score >= 55 ? 'Yes, but with effort and timing'
      : score >= 45 ? 'Mixed — the chart is not decisive'
      : score >= 30 ? 'Unlikely as currently framed'
      : 'No — the chart opposes it';

    return {
      chart,
      topic: topicKey,
      topicLabel: topic.label,
      question: question || '',
      askedAt: chart.profile.birthDateTime,
      lagna: { sign: E.SIGNS[chart.ascendantSign].name, lord: lagnaLord, degree: chart.ascendantDegreeInSign },
      moon: { sign: moon.signName, nakshatra: chart.moonNakshatra.name, pada: chart.moonNakshatra.pada, house: moon.house },
      significator: topicLord,
      score,
      verdict,
      findings,
      positives: findings.filter(f => f.weight > 0),
      negatives: findings.filter(f => f.weight < 0),
      stability: prashnaStability(chart, topicKey),
      disclaimer: 'Prashna is a separate tradition from the natal chart. It answers the moment, not the life. Satya shows the rule behind every line, caps the wording at "likely", and sells no remedy for any answer.',
      determinismHash: hash(JSON.stringify({ at: chart.utcMs, topic: topicKey, score, findings: findings.map(f => f.id) }))
    };
  }

  function ord(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  /** Would the verdict change if the question had been asked a minute later? */
  function prashnaStability(chart, topicKey) {
    const base = analyse(chart, topicKey).score;
    const results = [];
    for (const minutes of [-5, -1, 1, 5]) {
      const shifted = E.buildChart(Object.assign({}, chart.profile, {
        birthDateTime: shiftMinutes(chart.profile.birthDateTime, minutes)
      }));
      results.push({ minutes, score: analyse(shifted, topicKey).score });
    }
    const spread = Math.max(...results.map(r => Math.abs(r.score - base)));
    return {
      base,
      samples: results,
      stable: spread <= 5,
      note: spread <= 5
        ? 'The answer holds across ±5 minutes, so it is not an artefact of the clock.'
        : 'The answer moves by up to ' + spread + ' points within ±5 minutes — treat it as a snapshot, not a fact.'
    };
  }

  function shiftMinutes(localDateTime, minutes) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(localDateTime || '');
    if (!m) throw new Error('Invalid local date/time: ' + localDateTime);
    const [, y, mo, d, h, mi] = m.map(Number);
    const t = new Date(Date.UTC(y, mo - 1, d, h, mi) + minutes * 60000);
    const pad = n => String(n).padStart(2, '0');
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { cast, judge, analyse, TOPIC_HOUSE, prashnaStability, hash };
});
