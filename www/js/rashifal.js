/* Satya · राशिफल · the daily reading for all twelve Moon signs (UMD, pure)
 *
 * This is the feature every Indian astrology app leads with, and almost every
 * one of them fills it with prose: the same paragraph for a twelfth of the
 * country, written weeks in advance, promising money or warning of enemies.
 *
 * Satya does the opposite. "Rashifal" means *the fruit of the sign*, and it is
 * read from the gochar — which graha is transiting which house counted from
 * that sign. That is a table, not a mood, and the tradition does have a settled
 * table for it: Phaladeepika and the standard gochar texts give the favourable
 * houses of each graha counted from the Moon.
 *
 *   Sun      3, 6, 10, 11          Saturn   3, 6, 11
 *   Moon     1, 3, 6, 7, 10, 11    Rahu     3, 6, 11   (disputed, see below)
 *   Mars     3, 6, 11              Ketu     3, 6, 11   (disputed)
 *   Mercury  2, 4, 6, 8, 10, 11
 *   Jupiter  2, 5, 7, 9, 11
 *   Venus    1, 2, 3, 4, 5, 8, 9, 11, 12
 *
 * So each sign's entry here is a count of the transits that the classical table
 * calls favourable, printed with the house each one occupies and the rule that
 * produced it. Rahu and Ketu are flagged as disputed rather than presented as
 * settled — the texts disagree and pretending otherwise would be a lie with a
 * table's authority.
 *
 * What is printed is a position and a classification. What is never printed is
 * "you will get money today".
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const G = isNode ? require('./gochar.js') : root.SatyaGochar;
  const api = factory(E, G);
  if (isNode) module.exports = api;
  else root.SatyaRashifal = api;
})(typeof self !== 'undefined' ? self : this, function (E, G) {
  'use strict';

  const mod = (x, m) => ((x % m) + m) % m;
  const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };

  /** Favourable transit houses, counted from the Moon. Phaladeepika ch. 26 and
   *  the standard gochar table; the nodes are marked because sources differ. */
  const FAVOURABLE = {
    Sun: { houses: [3, 6, 10, 11], source: 'Phaladeepika 26' },
    Moon: { houses: [1, 3, 6, 7, 10, 11], source: 'Phaladeepika 26' },
    Mars: { houses: [3, 6, 11], source: 'Phaladeepika 26' },
    Mercury: { houses: [2, 4, 6, 8, 10, 11], source: 'Phaladeepika 26' },
    Jupiter: { houses: [2, 5, 7, 9, 11], source: 'Phaladeepika 26' },
    Venus: { houses: [1, 2, 3, 4, 5, 8, 9, 11, 12], source: 'Phaladeepika 26' },
    Saturn: { houses: [3, 6, 11], source: 'Phaladeepika 26' },
    Rahu: { houses: [3, 6, 11], source: 'common practice; the texts disagree', disputed: true },
    Ketu: { houses: [3, 6, 11], source: 'common practice; the texts disagree', disputed: true }
  };

  const SIGN_DEVA = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** The whole-day table for one Moon sign. */
  function forSign(signIndex, atMs, opts) {
    const at = isFinite(atMs) ? atMs : Date.now();
    const ay = (opts && opts.ayanamsa) || 'Lahiri';
    const pos = G.positionsAt(at, ay).positions;
    const rows = GRAHAS.map(g => {
      const house = mod(pos[g].sign - signIndex, 12) + 1;
      const rule = FAVOURABLE[g];
      return {
        graha: g, deva: DEVA[g],
        house,
        sign: pos[g].sign, signName: E.SIGNS[pos[g].sign].name,
        favourable: rule.houses.includes(house),
        disputed: !!rule.disputed,
        source: rule.source,
        retrograde: !!pos[g].retrograde
      };
    });
    const saturnRow = rows.find(r => r.graha === 'Saturn');
    const sadeSati = [12, 1, 2].includes(saturnRow.house)
      ? (saturnRow.house === 12 ? 'rising' : saturnRow.house === 1 ? 'peak' : 'setting')
      : null;
    const fav = rows.filter(r => r.favourable).length;
    const disputedFav = rows.filter(r => r.favourable && r.disputed).length;
    return {
      sign: signIndex,
      signName: E.SIGNS[signIndex].name,
      signDeva: SIGN_DEVA[signIndex],
      at,
      rows,
      favourable: fav,
      total: rows.length,
      disputedFavourable: disputedFav,
      // the honest headline count: favourable transits the texts agree on.
      // Rahu/Ketu favourable rows are counted separately (disputedFavourable)
      // and never folded into the number a new visitor reads first.
      settledFavourable: fav - disputedFav,
      sadeSati,
      // a one-line tally, deliberately a count rather than a verdict
      tally: `${fav} of ${rows.length} transits in the classically favourable houses${sadeSati ? '; Sade Sati ' + sadeSati : ''}`
    };
  }

  /** All twelve, in zodiac order from your own sign when you pass one. */
  function all(atMs, opts) {
    const o = opts || {};
    const at = isFinite(atMs) ? atMs : Date.now();
    const ay = o.ayanamsa || 'Lahiri';
    const pos = G.positionsAt(at, ay).positions;
    const signs = [];
    for (let s = 0; s < 12; s++) signs.push(forSign(s, at, { ayanamsa: ay }));
    const mine = isFinite(o.moonSign) ? o.moonSign : null;
    const result = {
      at, ayanamsa: ay, signs,
      moonSign: mine,
      table: Object.keys(FAVOURABLE).map(g => ({
        graha: g, deva: DEVA[g], houses: FAVOURABLE[g].houses,
        source: FAVOURABLE[g].source, disputed: !!FAVOURABLE[g].disputed
      })),
      moonNow: { sign: pos.Moon.sign, signName: E.SIGNS[pos.Moon.sign].name },
      notes: [
        'Rashifal is read from the gochar: which graha transits which house counted from your Moon sign. That is what this table is.',
        'The favourable houses are the classical ones \u2014 Phaladeepika 26 and the standard gochar texts \u2014 printed for each graha so the classification can be checked, not trusted.',
        'Rahu and Ketu are marked as disputed: the classical texts do not agree on their favourable houses, so they are counted separately instead of being folded into the total.',
        'A count of favourable transits is not a forecast of the day. Nothing here says what will happen to you, and no one who prints a paragraph per sign can say either.'
      ],
      disclaimer: 'Traditional classification, not prediction. If a reading service tells you a specific outcome for today, ask it which rule produced it \u2014 this page shows you its rules.'
    };
    result.determinismHash = hash(JSON.stringify({
      day: Math.floor(at / 86400000), ay,
      rows: signs.map(s => [s.sign, s.favourable, s.sadeSati || '-'])
    }));
    return result;
  }

  /**
   * The all-twelve overview a first-time visitor actually scans: one row per
   * sign with the settled favourable count (nodes excluded), the disputed
   * count kept apart, and the Sade Sati phase where one runs. Zodiac order —
   * ranking would quietly turn a classification into a league table.
   */
  function overview(atMs, opts) {
    const o = opts || {};
    const at = isFinite(atMs) ? atMs : Date.now();
    const ay = o.ayanamsa || 'Lahiri';
    const pos = G.positionsAt(at, ay).positions;
    const signs = [];
    for (let s = 0; s < 12; s++) {
      const one = forSign(s, at, { ayanamsa: ay });
      signs.push({
        sign: s,
        signName: one.signName,
        signDeva: one.signDeva,
        settledFavourable: one.settledFavourable,
        disputedFavourable: one.disputedFavourable,
        favourable: one.favourable,
        total: one.total,
        sadeSati: one.sadeSati,
        tally: one.tally
      });
    }
    return {
      at, ayanamsa: ay, signs,
      moonNow: { sign: pos.Moon.sign, signName: E.SIGNS[pos.Moon.sign].name },
      moonSign: isFinite(o.moonSign) ? o.moonSign : null,
      determinismHash: hash(JSON.stringify({
        day: Math.floor(at / 86400000), ay,
        rows: signs.map(s => [s.sign, s.settledFavourable, s.disputedFavourable, s.sadeSati || '-'])
      }))
    };
  }

  const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th'];

  /**
   * A shareable plain-text rashifal for one sign — the receipt a visitor
   * sends onward without ever making an account. `basis` says honestly
   * which sign the reader picked ('Moon sign' from a chart, or 'Sun sign'
   * they chose from their birthday when they do not know their Moon).
   * Every graha row is printed with its house and classification, so the
   * text can be argued with line by line, exactly like the card.
   */
  function shareText(signResult, opts) {
    const o = opts || {};
    const r = signResult;
    if (!r || !r.rows) throw new Error('shareText needs a forSign result');
    const date = (isFinite(r.at) ? new Date(r.at) : new Date()).toISOString().slice(0, 10);
    const basis = o.basis ? String(o.basis) : 'Moon sign';
    const lines = [
      `Satya rashifal · ${r.signDeva} ${r.signName} (${basis}) · ${date}`,
      r.tally + '.',
      ...r.rows.map(x => `${x.deva} ${x.graha}${x.retrograde ? ' R' : ''} — ${ORDINAL[x.house - 1]} from this sign · ${x.favourable ? 'favourable' : 'not favourable'}${x.disputed ? ' (disputed)' : ''}`),
      `Settled favourable: ${r.settledFavourable} of ${r.total} transits (Rahu/Ketu counted separately: ${r.disputedFavourable} disputed).`,
      'Classical gochar classification (Phaladeepika 26), not a forecast. Computed offline in Satya — no meter, no ads.'
    ];
    return lines.join('\n');
  }

  /** Grahas whose sign changes are worth a dated line in the outlook.
   *  The Moon (daily churn) is excluded; the exact ingress hour for slow
   *  grahas lives on the Year ahead card, not here. */
  const OUTLOOK_GRAHAS = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'];

  /**
   * The weekly/monthly rashifal, as a table instead of three paragraphs:
   * for each Moon sign, how its classical favourable-count moves over the
   * next window, and the dated sign changes that move it. Every competitor
   * sells this as prose written in advance; here each day's count is
   * recomputed from that day's sky, so the table can be produced for any
   * date, any ayanamsa, and checked line by line afterwards.
   *
   * @param {number} atMs start instant
   * @param {object} [opts] { ayanamsa, days (1..31, default 30), moonSign }
   */
  function outlook(atMs, opts) {
    const o = opts || {};
    const at = isFinite(atMs) ? atMs : Date.now();
    const ay = o.ayanamsa || 'Lahiri';
    const days = Math.max(1, Math.min(31, Math.round(isFinite(o.days) ? o.days : 30)));
    const DAY = 86400000;
    const counts = Array.from({ length: 12 }, () => []);
    const changes = [];
    let prevSigns = null;
    let sadeNow = Array(12).fill(null);
    for (let d = 0; d < days; d++) {
      const t = at + d * DAY;
      const pos = G.positionsAt(t, ay).positions;
      const dateISO = new Date(t).toISOString().slice(0, 10);
      for (let s = 0; s < 12; s++) {
        let fav = 0;
        for (const g of GRAHAS) {
          const house = mod(pos[g].sign - s, 12) + 1;
          if (FAVOURABLE[g].houses.includes(house)) fav++;
        }
        counts[s].push(fav);
      }
      if (d === 0) {
        for (let s = 0; s < 12; s++) {
          const house = mod(pos.Saturn.sign - s, 12) + 1;
          sadeNow[s] = house === 12 ? 'rising' : house === 1 ? 'peak' : house === 2 ? 'setting' : null;
        }
      }
      for (const g of OUTLOOK_GRAHAS) {
        if (prevSigns && pos[g].sign !== prevSigns[g]) {
          changes.push({
            date: dateISO, graha: g, deva: DEVA[g],
            fromSign: prevSigns[g], fromSignName: E.SIGNS[prevSigns[g]].name,
            toSign: pos[g].sign, toSignName: E.SIGNS[pos[g].sign].name,
            retrograde: !!pos[g].retrograde
          });
        }
      }
      prevSigns = Object.fromEntries(GRAHAS.map(g => [g, pos[g].sign]));
    }
    const avg = xs => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10;
    const signs = counts.map((xs, s) => {
      const max = Math.max(...xs), min = Math.min(...xs);
      return {
        sign: s,
        signName: E.SIGNS[s].name,
        signDeva: SIGN_DEVA[s],
        today: xs[0],
        weekAvg: avg(xs.slice(0, Math.min(7, xs.length))),
        monthAvg: avg(xs),
        monthMin: min,
        monthMax: max,
        bestDate: new Date(at + xs.indexOf(max) * DAY).toISOString().slice(0, 10),
        worstDate: new Date(at + xs.indexOf(min) * DAY).toISOString().slice(0, 10),
        sadeSatiNow: sadeNow[s]
      };
    });
    const result = {
      at, ayanamsa: ay, days,
      fromDate: new Date(at).toISOString().slice(0, 10),
      toDate: new Date(at + (days - 1) * DAY).toISOString().slice(0, 10),
      moonSign: isFinite(o.moonSign) ? o.moonSign : null,
      signs, changes,
      notes: [
        'Each count is that sign\'s favourable-transit tally (Phaladeepika 26 houses, Rahu/Ketu disputed) recomputed from that day\'s sky — the same table as today\'s rashifal, run forward. Averages are over the window shown; the most favourable day is the first day reaching the window\'s maximum count.',
        'Sign changes are detected between daily samples at this hour, so a date here means "the new sign was in force by this sample", not the exact ingress minute. The Year ahead card bisects those to the second.',
        'The Moon is excluded from the changes list because it changes sign every ~2½ days; its daily movement is on the Sky Lab and Today cards.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      from: result.fromDate, days, ay,
      rows: signs.map(s => [s.sign, s.today, s.weekAvg, s.monthAvg, s.monthMax]),
      changes: changes.map(c => [c.date, c.graha, c.toSign])
    }));
    return result;
  }

  /**
   * One sign's rashifal as plain text for WhatsApp/status sharing:
   * the same rows, the same hash as the card, no prose added.
   */
  function todayText(signIndex, atMs, opts) {
    const s = forSign(signIndex, atMs, opts);
    const ay = (opts && opts.ayanamsa) || 'Lahiri';
    const dayHash = all(s.at, { ayanamsa: ay }).determinismHash;
    const dateISO = new Date(s.at).toISOString().slice(0, 10);
    const lines = s.rows.map(r => {
      const ord = r.house + (r.house === 1 ? 'st' : r.house === 2 ? 'nd' : r.house === 3 ? 'rd' : 'th');
      return `${r.favourable ? '✓' : '·'} ${r.graha} — ${ord} house (${r.signName}) · ${r.favourable ? 'favourable' : 'not favourable'}${r.disputed ? ' · disputed' : ''}${r.retrograde ? ' · ℞' : ''}`;
    });
    return [
      `☾ Rashifal · ${s.signName} (${s.signDeva}) · ${dateISO}`,
      ...lines,
      s.tally + '.',
      'Traditional classification counted from the Moon sign (Phaladeepika 26), not a prediction of outcomes.',
      `Satya · astrology that keeps its receipts · #${dayHash}`
    ].join('\n');
  }

  return { FAVOURABLE, GRAHAS, DEVA, SIGN_DEVA, forSign, all, overview, shareText, outlook, todayText, hash };
});
