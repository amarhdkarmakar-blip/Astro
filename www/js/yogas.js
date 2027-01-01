/* Satya · योग · classical yogas & doshas, detected explicitly (UMD, pure)
 *
 * Design rule: a yoga is only reported when its full classical condition is met, and
 * every report states the chart facts that triggered it plus the caveats that classical
 * texts require. Doshas are reported as *conditions*, never as things to buy a remedy for.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SatyaYogas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KENDRA = [1, 4, 7, 10];
  const TRIKONA = [1, 5, 9];
  const DUSTHANA = [6, 8, 12];
  const mod = (x, m) => ((x % m) + m) % m;
  const houseOf = (c, p) => c.byName[p].house;
  const lordOf = (c, h) => c.houses[h - 1].lord;
  const signOf = (c, h) => c.houses[h - 1].sign;

  const YOGAS = [
    {
      id: 'gaja-kesari', name: 'Gaja Kesari Yoga', deva: 'गजकेसरी योग', kind: 'yoga', source: 'BPHS 36.1 / Phaladeepika 6.15',
      detect: c => {
        const moon = c.byName.Moon.house;
        const jup = c.byName.Jupiter.house;
        const diff = mod(jup - moon, 12) + 1;
        const ok = [1, 4, 7, 10].includes(diff);
        return ok ? {
          facts: `Jupiter in ${jup}th house, ${diff}th from the Moon (${moon}th).`,
          note: 'Classically read as wisdom, reputation and protection — a strength indicator, not a promise of fame.'
        } : null;
      }
    },
    {
      id: 'budha-aditya', name: 'Budha-Aditya Yoga', deva: 'बुधादित्य योग', kind: 'yoga', source: 'Saravali 15',
      detect: c => {
        const sun = c.byName.Sun, mer = c.byName.Mercury;
        if (sun.sign !== mer.sign) return null;
        const gap = Math.abs(sun.longitude - mer.longitude);
        const combust = gap < 14;
        return {
          facts: `Sun and Mercury both in ${sun.signName} (${gap.toFixed(1)}° apart).`,
          note: combust
            ? 'Mercury is within combustion distance of the Sun, which classical texts say weakens the yoga. Reported, not exaggerated.'
            : 'Intellect and expression reinforce each other; Mercury is outside combustion range here.'
        };
      }
    },
    {
      id: 'chandra-mangala', name: 'Chandra-Mangala Yoga', deva: 'चंद्र-मंगल योग', kind: 'yoga', source: 'Phaladeepika 6.25',
      detect: c => c.byName.Moon.sign === c.byName.Mars.sign
        ? { facts: `Moon and Mars together in ${c.byName.Moon.signName}.`, note: 'Associated with earning capacity and enterprise; also with impulsive spending, which the texts flag honestly.' }
        : null
    },
    {
      id: 'raja-yoga', name: 'Dharma-Karmadhipati Raja Yoga', deva: 'राजयोग', kind: 'yoga', source: 'BPHS 34.2',
      detect: c => {
        const l9 = lordOf(c, 9), l10 = lordOf(c, 10);
        const conjunct = houseOf(c, l9) === houseOf(c, l10);
        const exchange = signOf(c, 9) === c.byName[l10].sign && signOf(c, 10) === c.byName[l9].sign;
        if (!conjunct && !exchange) return null;
        return {
          facts: `${l9} (9th lord) and ${l10} (10th lord) ${conjunct ? `conjunct in ${houseOf(c, l9)}th house` : 'in mutual sign exchange'}.`,
          note: 'A classical Raja yoga combining fortune and action. Its results are traditionally said to require effort and timing through the dasha.'
        };
      }
    },
    {
      id: 'dhana', name: 'Dhana Yoga', deva: 'धन योग', kind: 'yoga', source: 'BPHS 33',
      detect: c => {
        const l2 = lordOf(c, 2), l11 = lordOf(c, 11);
        const together = houseOf(c, l2) === houseOf(c, l11);
        const mutual = c.byName[l2].sign === signOf(c, 11) && c.byName[l11].sign === signOf(c, 2);
        if (!together && !mutual) return null;
        return {
          facts: `2nd lord ${l2} and 11th lord ${l11} ${together ? `conjunct in ${houseOf(c, l2)}th house` : 'are in mutual exchange'}.`,
          note: 'Wealth combination by the classical definition. Still subject to dasha and effort — no chart guarantees money.'
        };
      }
    },
    {
      id: 'vipreet', name: 'Vipreet Raja Yoga', deva: 'विपरीत राजयोग', kind: 'yoga', source: 'Uttara Kalamrita 4',
      detect: c => {
        const lords = [6, 8, 12].map(h => ({ h, lord: lordOf(c, h) }));
        const inside = lords.filter(x => DUSTHANA.includes(c.byName[x.lord].house));
        if (!inside.length) return null;
        return {
          facts: inside.map(x => `${x.h}th lord ${x.lord} in ${c.byName[x.lord].house}th house`).join('; ') + '.',
          note: 'Dusthana lords placed in dusthanas invert their difficulty — classically a late-blooming but real strength.'
        };
      }
    },
    {
      id: 'kemadruma', name: 'Kemadruma Yoga', deva: 'केमद्रुम योग', kind: 'dosha', source: 'BPHS 36.5',
      detect: c => {
        const moonHouse = c.byName.Moon.house;
        const second = mod(moonHouse, 12) + 1;
        const twelfth = mod(moonHouse - 2, 12) + 1;
        const support = c.planets.filter(p => !['Moon', 'Sun'].includes(p.name) && [moonHouse, second, twelfth].includes(p.house));
        if (support.length) return null;
        return {
          facts: `No planet other than the Sun in the Moon’s house (${moonHouse}), the 2nd (${second}) or the 12th (${twelfth}) from it.`,
          note: 'Classical texts read this as emotional self-reliance; several cancellation rules exist (Moon in kendra, Jupiter aspecting the Moon). Reported as a condition, not a curse — Satya sells no remedy for it.'
        };
      }
    },
    {
      id: 'sakata', name: 'Sakata Yoga', deva: 'शकट योग', kind: 'dosha', source: 'Phaladeepika 6.30',
      detect: c => {
        const diff = mod(c.byName.Jupiter.house - c.byName.Moon.house, 12) + 1;
        if (![6, 8, 12].includes(diff)) return null;
        return {
          facts: `Moon is ${diff}th from Jupiter.`,
          note: 'Classically linked to fluctuating fortunes. Modern practice treats this as a scheduling note: save in the good periods.'
        };
      }
    },
    {
      id: 'manglik', name: 'Kuja Dosha (Manglik)', deva: 'मंगल दोष', kind: 'dosha', source: 'Standard Kuja dosha rule',
      detect: c => {
        const h = c.byName.Mars.house;
        if (![1, 2, 4, 7, 8, 12].includes(h)) return null;
        const cancellations = [];
        if ([0, 3, 6, 9].includes(c.byName.Mars.sign)) cancellations.push('Mars in its own sign');
        if (c.byName.Jupiter.house === h || [1, 4, 7, 10].includes(c.byName.Jupiter.house)) cancellations.push('Jupiter in a kendra');
        return {
          facts: `Mars in the ${h}th house from the Lagna.`,
          note: `Kuja dosha is a placement, not a fate. Classical cancellation conditions are widely accepted${cancellations.length ? ' — here: ' + cancellations.join(', ') : ''}. No puja, gemstone or fee is required, and Satya does not sell one.`
        };
      }
    },
    {
      id: 'kaal-sarp', name: 'Kaal Sarp condition', deva: 'कालसर्प स्थिति', kind: 'dosha', source: 'Not in BPHS — later tradition',
      detect: c => {
        const rahu = c.byName.Rahu.longitude, ketu = c.byName.Ketu.longitude;
        const others = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
        const onOneSide = others.every(n => {
          const l = c.byName[n].longitude;
          return mod(l - rahu, 360) < mod(ketu - rahu, 360);
        });
        if (!onOneSide) return null;
        return {
          facts: `All seven grahas fall between Rahu (${c.byName.Rahu.signName}) and Ketu (${c.byName.Ketu.signName}).`,
          note: 'Important: Kaal Sarp is NOT described in BPHS or the classical Brihat Jataka — it comes from later tradition and is the single most monetised "dosha" in Indian astrology apps. Satya shows it because it is a real geometric condition, and says plainly that no classical remedy exists for it.'
        };
      }
    }
  ];

  /**
   * Detect yogas & doshas.
   * @param {object} chart Ephemeris.buildChart output
   * @param {object} [vargas] optional SatyaVargas module for vargottama
   */
  function detect(chart, vargas) {
    const found = [];
    for (const y of YOGAS) {
      let res = null;
      try { res = y.detect(chart); } catch (e) { res = null; }
      if (res) found.push({ id: y.id, name: y.name, deva: y.deva, kind: y.kind, source: y.source, ...res });
    }
    if (vargas) {
      const vargottama = vargas.vargottama(chart);
      if (vargottama.length) {
        found.push({
          id: 'vargottama', name: 'Vargottama graha', deva: 'वर्गोत्तम', kind: 'yoga', source: 'Parashari varga rule',
          facts: vargottama.map(v => `${v.name} occupies ${v.sign} in both D1 and D9`).join('; ') + '.',
          note: 'A graha in the same sign in Rashi and Navamsa is classically strengthened — one of the few dignity claims that is purely mechanical.'
        });
      }
    }
    const yogas = found.filter(f => f.kind === 'yoga');
    const doshas = found.filter(f => f.kind === 'dosha');
    return {
      yogas, doshas, all: yogas.concat(doshas),
      determinismHash: hash(JSON.stringify(found.map(f => [f.id, f.facts])))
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

  /**
   * The same sky seen from a different Lagna. A graha's SIGN is a fact of the
   * heavens and does not move when the birth time is corrected — only its HOUSE
   * does, and houses are pure arithmetic from the Lagna sign. So this renumbers
   * the chart without touching the ephemeris, which makes the whole window scan
   * cheap enough to run during a render.
   */
  function chartWithLagna(chart, lagnaSign) {
    // the twelve houses are a rotation of the twelve signs, so the original
    // chart already carries every sign's name and lord — no zodiac table needed
    const meta = {};
    for (const h of chart.houses) meta[h.sign] = { signName: h.signName, lord: h.lord };
    const houseOfSign = sign => mod(sign - lagnaSign, 12) + 1;
    const planets = chart.planets.map(p => Object.assign({}, p, { house: houseOfSign(p.sign) }));
    return Object.assign({}, chart, {
      ascendantSign: lagnaSign,
      ascendantSignName: meta[lagnaSign].signName,
      byName: Object.fromEntries(planets.map(p => [p.name, p])),
      planets,
      houses: chart.houses.map((h, i) => {
        const sign = mod(lagnaSign + i, 12);
        return { house: i + 1, sign, signName: meta[sign].signName, lord: meta[sign].lord,
          planets: planets.filter(p => p.sign === sign).map(p => p.name) };
      })
    });
  }

  /**
   * Yoga detection qualified by the birth-time window.
   *
   * A printed yoga is one claim, but an unsettled Lagna makes it a set of them.
   * This re-runs every rule under each candidate Lagna and reports, for each
   * conclusion, how many of the admitted Lagnas produce it. Two errors are
   * corrected at once: a dosha that only holds for *some* Lagnas is no longer
   * printed as a fact, and a dosha the shown chart happens to miss is still
   * named — an unknown birth time hides conclusions as well as inventing them.
   *
   * @param {object} chart       buildChart output
   * @param {object} [vargas]    SatyaVargas, for the vargottama rule
   * @param {number[]} [lagnaSigns] candidates from SatyaSensitivity.lagnaWindow
   */
  function detectWithWindow(chart, vargas, lagnaSigns) {
    const base = detect(chart, vargas);
    const candidates = (Array.isArray(lagnaSigns) && lagnaSigns.length > 1) ? lagnaSigns : null;
    if (!candidates) return Object.assign({}, base, { windowed: false, lagnaCount: 1 });

    // Vargottama compares D1 and D9 SIGNS, so it is untouched by the Lagna —
    // running it under every candidate rather than skipping it makes that
    // visible in the data (holdsIn == ofLagnas) instead of needing a special case.
    const seen = new Map();
    for (const lagna of candidates) {
      const variant = detect(chartWithLagna(chart, lagna), vargas);
      for (const item of variant.all) {
        if (!seen.has(item.id)) seen.set(item.id, { item, hits: 0 });
        seen.get(item.id).hits++;
      }
    }
    for (const existing of base.all) {
      if (!seen.has(existing.id)) seen.set(existing.id, { item: existing, hits: 0 });
    }

    const scored = [...seen.values()].map(({ item, hits }) => Object.assign({}, item, {
      holdsIn: hits, ofLagnas: candidates.length,
      provisional: hits > 0 && hits < candidates.length,
      // true when the chart we show does not produce it, but another admitted Lagna does
      absentFromShownChart: hits > 0 && !base.all.some(b => b.id === item.id)
    })).sort((a, b) => (b.holdsIn - a.holdsIn) || a.id.localeCompare(b.id));

    const yogas = scored.filter(f => f.kind === 'yoga');
    const doshas = scored.filter(f => f.kind === 'dosha');
    return {
      yogas, doshas, all: scored,
      windowed: true, lagnaCount: candidates.length,
      determinismHash: hash(JSON.stringify(scored.map(f => [f.id, f.holdsIn, f.facts]))),
      lagnaNote: `Every house-based conclusion below was re-tested against the ${candidates.length} Lagna`
        + `s your stated birth time allows, and each badge carries the count. A yoga or dosha that forms in `
        + 'only some of them is a coin-flip, not a finding — and one your chart does not show may still '
        + 'apply, because an uncertain birth time hides conclusions as often as it invents them. '
        + 'Sign-based conclusions such as vargottama are unaffected.'
    };
  }

  return { YOGAS, detect, detectWithWindow, chartWithLagna };
});
