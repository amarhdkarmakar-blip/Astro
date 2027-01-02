/* Satya · एक दृष्टि · the 30-second summary, the Moon tonight, and right-now windows (UMD, pure)
 *
 * The incumbents answer "who am I?" with a paid report or a paragraph of prose.
 * Satya already computes every fact such a report would be built from — this
 * module simply puts those facts on one card, in one place, each line traceable
 * to the chart fact and engine it came from. Nothing here is a new prediction:
 * every row is a measurement of the chart that already exists (Lagna and its
 * lord, Moon and its nakshatra, the running dasha, Shadbala ranks, detected
 * yogas, this moment's transit labels). The moment a line would need an
 * invented rule, it is not printed.
 *
 * Two pure helpers ride along because the Today screen needs them daily:
 *   • moonPhase(sunLon, moonLon) — illumination from the Sun–Moon elongation,
 *     the same sidereal longitudes the panchang limbs use;
 *   • todayWindows(panchangDay, localNowMin) — what is true *right now* in the
 *     hora / choghadiya / kaal windows that panchang-plus already computes.
 *     "Rahu Kaal is over", "Abhijit runs 11:29–12:12 today" and "the next
 *     Shubh choghadiya starts at 14:34" are checkable facts, unlike a daily
 *     fortune — and they are the useful part of a daily screen.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaGlance = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const mod = (x, m) => ((x % m) + m) % m;
  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };
  const iso = ms => (isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '—');
  const r2 = x => Math.round(x * 100) / 100;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  const escXml = s => String(s == null ? '' : s)
    .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));

  /** Dasha running at `nowMs`, read off the chart's own Vimshottari table. */
  function dashaRunning(chart, nowMs) {
    const at = isFinite(nowMs) ? nowMs : Date.now();
    const majors = (chart.dasha && chart.dasha.major) || [];
    for (const m of majors) {
      if (at >= m.start && at < m.end) {
        const ad = (m.antardashas || []).find(a => at >= a.start && at < a.end) || (m.antardashas || []).slice(-1)[0];
        return {
          maha: m.lord, antara: ad ? ad.lord : '—',
          mahaEnd: m.end, antaraEnd: ad ? ad.end : m.end,
          mahaStart: m.start
        };
      }
    }
    const last = majors[majors.length - 1];
    if (!last) return null;
    const ad = (last.antardashas || [])[0];
    return { maha: last.lord, antara: ad ? ad.lord : '—', mahaEnd: last.end, antaraEnd: ad ? ad.end : last.end, mahaStart: last.start };
  }

  /**
   * The one-card summary. `extras` carries results other engines already
   * computed ({nowMs, shadbala, yogas, transitLabels, saturnFromMoon,
   * certainty}) — every one optional, so the card degrades to the chart
   * facts alone rather than failing. `certainty` is the profile's
   * birth-time confidence string; anything but "Exact" earns a visible
   * provisional warning instead of a confident Lagna line.
   */
  function summarize(chart, extras) {
    if (!chart || !chart.byName || !chart.byName.Moon) throw new Error('Glance needs a built chart');
    const ex = extras || {};
    const rows = [];
    const lagnaLord = chart.byName[chart.lagnaLord];
    rows.push({
      id: 'lagna', label: 'Lagna', deva: 'लग्न', tone: '',
      value: `${chart.ascendantSignName} ${r2(chart.ascendantDegreeInSign)}°`,
      detail: lagnaLord
        ? `Lagna lord ${lagnaLord.name} (${DEVA[lagnaLord.name] || ''}) in ${lagnaLord.signName}, house ${lagnaLord.house} · ${lagnaLord.dignity}${lagnaLord.retrograde ? ' · retrograde' : ''}`
        : '',
      source: 'D1 ascendant'
    });
    const moon = chart.byName.Moon;
    const nak = chart.moonNakshatra || moon.nakshatra || {};
    rows.push({
      id: 'moon', label: 'Moon · Rashi', deva: 'राशि', tone: '',
      value: `${moon.signName} · ${nak.name || '—'} pada ${nak.pada || '—'}`,
      detail: `${moon.formattedDegree || ''} in ${moon.signName} · nakshatra lord ${nak.lord || '—'} · house ${moon.house} from Lagna`,
      source: 'Natal Moon'
    });
    const sun = chart.byName.Sun;
    if (sun) {
      rows.push({
        id: 'sun', label: 'Sun', deva: 'सूर्य', tone: '',
        value: `${sun.signName} ${sun.formattedDegree || ''}`,
        detail: `House ${sun.house} · ${sun.dignity}${sun.retrograde ? ' · retrograde' : ''}`,
        source: 'Natal Sun'
      });
    }
    const dasha = ex.dashaRunning || dashaRunning(chart, ex.nowMs);
    if (dasha) {
      rows.push({
        id: 'dasha', label: 'Running dasha', deva: 'दशा', tone: 'gold',
        value: `${dasha.maha} / ${dasha.antara}`,
        detail: `Mahadasha to ${iso(dasha.mahaEnd)} · this antardasha to ${iso(dasha.antaraEnd)}`,
        source: 'Vimshottari from the birth Moon'
      });
    }
    if (ex.shadbala && ex.shadbala.strongest) {
      const s = ex.shadbala.strongest;
      const above = ex.shadbala.clearMinimum && ex.shadbala.clearMinimum.includes(s.name);
      rows.push({
        id: 'strongest', label: 'Strongest graha', deva: 'षड्बल', tone: 'gold',
        value: `${DEVA[s.name] || ''} ${s.name} — ${r2(s.total)} rupas`,
        detail: `Rank 1 of 7 by Shadbala · BPHS minimum ${s.required} · ${above ? 'clears it' : 'below it — read the card before quoting strength'}`,
        source: 'Shadbala, six-fold strength'
      });
    }
    if (ex.yogas && (ex.yogas.yogas || ex.yogas.doshas)) {
      const ys = ex.yogas.yogas || [], ds = ex.yogas.doshas || [];
      const names = ys.slice(0, 3).map(y => y.name);
      rows.push({
        id: 'yogas', label: 'Yogas & doshas', deva: 'योग', tone: '',
        value: `${ys.length} yoga${ys.length === 1 ? '' : 's'} · ${ds.length} dosha${ds.length === 1 ? '' : 's'}`,
        detail: (names.join(' · ') + (ys.length > 3 ? ` · +${ys.length - 3} more` : ''))
          + (ds.length ? ` — ${ds.map(d => d.name).join(' · ')}` : ''),
        source: 'Classical detection, each with its rule'
      });
    }
    const sade = (ex.transitLabels || []).find(l => String(l.id || '').startsWith('sade-sati'));
    if (sade) {
      rows.push({
        id: 'sadesati', label: 'Saturn transit', deva: 'शनि गोचर', tone: 'warn',
        value: sade.name,
        detail: 'A named classical window counted from the natal Moon — not a mood, and not a punishment.',
        source: 'Gochar: Saturn from the Moon'
      });
    } else if (isFinite(ex.saturnFromMoon)) {
      rows.push({
        id: 'sadesati', label: 'Saturn transit', deva: 'शनि गोचर', tone: '',
        value: `Saturn in the ${ex.saturnFromMoon}th from the Moon`,
        detail: 'Outside the 12th / 1st / 2nd — no Sade Sati phase is running.',
        source: 'Gochar: Saturn from the Moon'
      });
    }
    const certainty = ex.certainty || (chart.profile && chart.profile.birthTimeCertainty) || 'Exact';
    if (certainty !== 'Exact') {
      rows.push({
        id: 'certainty', label: 'Birth time', deva: 'जन्म समय', tone: 'warn',
        value: `${certainty} — houses provisional`,
        detail: 'The Lagna moves when the time moves, so Lagna, house and yoga lines above carry that uncertainty. Planet signs and degrees do not.',
        source: 'Birth-time confidence'
      });
    }
    const out = {
      rows,
      determinismHash: hash(JSON.stringify({
        asc: Math.round(chart.ascendant * 1e6), moon: Math.round(moon.longitude * 1e6),
        rows: rows.map(r => r.id + ':' + r.value)
      })),
      note: 'Every line above is a measurement of the already-computed chart, named with the engine that produced it. Nothing here forecasts an event.'
    };
    return out;
  }

  /* ---------------- Moon phase ---------------- */

  const PHASES = [
    'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
    'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'
  ];

  /**
   * Phase from sidereal Sun/Moon longitudes (the ayanamsa cancels in the
   * difference). Illumination k = (1 − cos elongation) / 2; age from the
   * 29.53059-day synodic month.
   */
  function moonPhase(sunLon, moonLon) {
    const elongation = mod(moonLon - sunLon, 360);
    const illum = (1 - Math.cos(elongation * Math.PI / 180)) / 2;
    const sector = Math.floor(mod(elongation + 22.5, 360) / 45) % 8;
    return {
      elongation: r2(elongation),
      illumination: Math.round(illum * 1000) / 10,          // percent, 1 decimal
      waxing: elongation < 180,
      ageDays: Math.round(elongation / 360 * 29.53059 * 10) / 10,
      name: PHASES[sector],
      nameDeva: ['अमावस्या', 'शुक्ल चन्द्र', 'अर्ध चन्द्र', 'शुक्ल पूर्णिमा की ओर', 'पूर्णिमा', 'कृष्ण चन्द्र', 'अर्ध चन्द्र', 'कृष्ण कृश चन्द्र'][sector]
    };
  }

  /**
   * A drawn Moon (the illustration every incumbent menu has, here computed):
   * lit limb on the right while waxing, terminator ellipse radius r·|cos E|.
   * Pure string — testable, and the same SVG feeds the screen and the export.
   */
  function moonPhaseSvg(phase, size, uid) {
    const s = isFinite(size) ? size : 92;
    const cx = s / 2, cy = s / 2, r = s / 2 - 2;
    const el = (phase && isFinite(phase.elongation)) ? phase.elongation : 0;
    const waxing = phase ? phase.waxing : el < 180;
    const rx = Math.max(0.01, r * Math.abs(Math.cos(el * Math.PI / 180)));
    const gibbous = ((el % 360) + 360) % 360 > 90 && ((el % 360) + 360) % 360 < 270;
    const id = 'moonlit-' + String(uid || 'a').replace(/[^a-zA-Z0-9_-]/g, '');
    // Waxing: outer arc down the right limb, terminator back up.
    // Sweep on the terminator flips past the quarters (crescent vs gibbous).
    const outer = waxing ? 1 : 0;
    const termSweep = waxing ? (gibbous ? 1 : 0) : (gibbous ? 0 : 1);
    const lit = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outer} ${cx} ${cy + r} ` +
      `A ${rx.toFixed(2)} ${r} 0 0 ${termSweep} ${cx} ${cy - r} Z`;
    return `<svg viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" role="img" aria-label="Moon phase: ${escXml(phase ? phase.name : '')}" class="moon-svg">` +
      `<defs><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>` +
      `<radialGradient id="${id}-g" cx="38%" cy="34%"><stop offset="0%" stop-color="#FFF6DE"/><stop offset="100%" stop-color="#E4B04A"/></radialGradient></defs>` +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#241016" stroke="rgba(228,176,74,.55)" stroke-width="1.2"/>` +
      `<g clip-path="url(#${id})"><path d="${lit}" fill="url(#${id}-g)" opacity="0.96"/>` +
      `<circle cx="${cx - r * 0.3}" cy="${cy - r * 0.2}" r="${r * 0.16}" fill="rgba(120,80,20,.18)"/>` +
      `<circle cx="${cx + r * 0.25}" cy="${cy + r * 0.35}" r="${r * 0.11}" fill="rgba(120,80,20,.15)"/></g></svg>`;
  }

  /* ---------------- Right-now windows ---------------- */

  const inWin = (w, nowMin) => !!(w && isFinite(w.startMin) && nowMin >= w.startMin && nowMin < w.endMin);

  /**
   * What the day's computed windows say about *this minute* at this place.
   * Input is a panchang-plus `panchangDay` result plus the local minute of
   * day — deliberately clock-shaped (minutes from local midnight) so it can
   * be tested against a synthetic day without a sky. Night windows that
   * began before today's sunrise belong to yesterday's panchang; when the
   * minute is before sunrise the function says so (current = null) instead
   * of guessing yesterday's hora.
   */
  function todayWindows(panchang, localNowMin) {
    const nowMin = mod(Math.round(Number(localNowMin) || 0), 1440);
    if (!panchang) return { nowMin, hora: null, choghadiya: null, inRahuKaal: false, inAbhijit: false, inYamaganda: false, inGulika: false, nextGood: null, beforeSunrise: false, polar: true };
    const dayChog = (panchang.choghadiya && panchang.choghadiya.day) || [];
    const nightChog = (panchang.choghadiya && panchang.choghadiya.night) || [];
    const horas = (panchang.hora && panchang.hora.list) || [];
    const chogNow = dayChog.find(w => inWin(w, nowMin)) || nightChog.find(w => inWin(w, nowMin)) || null;
    const horaNow = horas.find(w => inWin(w, nowMin)) || null;
    const kaal = panchang.kaal || {};
    const all = dayChog.concat(nightChog)
      .filter(w => (w.quality === 'best' || w.quality === 'good') && w.startMin > nowMin)
      .sort((a, b) => a.startMin - b.startMin);
    const next = all[0] || null;
    const beforeSunrise = isFinite(panchang.sunriseMin) && nowMin < panchang.sunriseMin;
    return {
      nowMin,
      hora: horaNow ? {
        lord: horaNow.lord || horaNow.name, name: horaNow.name,
        start: horaNow.start, end: horaNow.end,
        minutesLeft: Math.max(0, Math.round(horaNow.endMin - nowMin)), day: !!horaNow.day
      } : null,
      choghadiya: chogNow ? {
        name: chogNow.name, deva: chogNow.deva || '', lord: chogNow.lord || '',
        quality: chogNow.quality || '', start: chogNow.start, end: chogNow.end,
        minutesLeft: Math.max(0, Math.round(chogNow.endMin - nowMin)),
        period: dayChog.includes(chogNow) ? 'day' : 'night'
      } : null,
      inRahuKaal: inWin(kaal.rahu, nowMin),
      inAbhijit: inWin(kaal.abhijit, nowMin),
      inYamaganda: inWin(kaal.yamaganda, nowMin),
      inGulika: inWin(kaal.gulika, nowMin),
      kaal,
      nextGood: next ? {
        name: next.name, deva: next.deva || '', quality: next.quality,
        start: next.start, end: next.end,
        when: next.startMin >= 1440 ? 'after midnight' : (dayChog.includes(next) ? 'today' : 'tonight')
      } : null,
      beforeSunrise,
      polar: !!panchang.polar
    };
  }

  /** Local minutes-from-midnight for a UTC instant at a profile offset. */
  function localMinutes(utcMs, offsetMinutes) {
    const d = new Date((isFinite(utcMs) ? utcMs : Date.now()) + (Number(offsetMinutes) || 0) * 60000);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  }

  return { summarize, dashaRunning, moonPhase, moonPhaseSvg, todayWindows, localMinutes, hash, PHASES, DEVA };
});
