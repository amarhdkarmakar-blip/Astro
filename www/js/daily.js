/* Satya · दैनिक सार · daily briefing, tara bala, moon phase, life timeline (UMD, pure)
 *
 * The daily screen competitors sell is a paragraph of prose, the same for
 * everyone born under a sign, written in advance. Satya will not write that.
 * What it can do — and what no competitor does honestly — is measure *your*
 * day from *your* chart and *today's* sky, with every number checkable:
 *
 *   • Tara Bala — today's nakshatra counted from your janma (birth)
 *     nakshatra through the nine classical taras. This is the classical
 *     daily classification (Muhurta Chintamani), not a verdict: one factor
 *     among several, printed with its source and its grouping.
 *   • Moon phase — elongation, illumination and age from the same
 *     ephemeris, plus the next exact full and new moons (bisected).
 *   • Day numbers — janma number, universal day number and their
 *     combination, with the working printed and each number's graha
 *     looked up in your real chart. Arithmetic, labelled as arithmetic.
 *   • Life timeline — the full Vimshottari mahadasha sequence from birth,
 *     tiled without gaps, with the current period, its progress and the
 *     exact date of the next change.
 *
 * Nothing here predicts how the day will go. Every string is a measurement
 * or a classical classification with its rule named.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const NUM = isNode ? require('./numerology.js') : root.SatyaNumerology;
  const api = factory(E, NUM);
  if (isNode) module.exports = api;
  else root.SatyaDaily = api;
})(typeof self !== 'undefined' ? self : this, function (E, NUM) {
  'use strict';

  const DAY = 86400000;
  const YEAR_MS = 365.25 * DAY;
  const mod = (x, m) => ((x % m) + m) % m;
  const round = (x, n) => { const f = Math.pow(10, n); return Math.round(x * f) / f; };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function localDate(utcMs, offsetMinutes) {
    return new Date(utcMs + (offsetMinutes || 0) * 60000).toISOString().slice(0, 10);
  }

  function localHour(utcMs, offsetMinutes) {
    const d = new Date(utcMs + (offsetMinutes || 0) * 60000);
    return d.getUTCHours() + d.getUTCMinutes() / 60;
  }

  function greetingFor(hour) {
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 17) return 'Good afternoon';
    if (hour >= 17 && hour < 21) return 'Good evening';
    return 'Good night';
  }

  /* ---------------- Tara Bala ---------------- */
  // The nine taras, counted from the janma nakshatra (Muhurta Chintamani).
  const TARAS = [
    { n: 1, name: 'Janma', deva: 'जन्म', group: 'mixed' },
    { n: 2, name: 'Sampat', deva: 'संपत्', group: 'favourable' },
    { n: 3, name: 'Vipad', deva: 'विपत्', group: 'unfavourable' },
    { n: 4, name: 'Kshema', deva: 'क्षेम', group: 'favourable' },
    { n: 5, name: 'Pratyari', deva: 'प्रत्यरि', group: 'unfavourable' },
    { n: 6, name: 'Sadhaka', deva: 'साधक', group: 'favourable' },
    { n: 7, name: 'Vadha', deva: 'वध', group: 'unfavourable' },
    { n: 8, name: 'Mitra', deva: 'मित्र', group: 'favourable' },
    { n: 9, name: 'Param Mitra', deva: 'परम मित्र', group: 'favourable' }
  ];
  const TARA_SOURCE = 'Muhurta Chintamani · Tara Bala (9 taras counted from the janma nakshatra)';

  /**
   * Tara Bala for a pair of nakshatra indices (0..26).
   * count = ((today - janma) mod 27) mod 9 + 1 — the classical cycle.
   */
  function taraBala(janmaIndex, todayIndex) {
    const janma = mod(Math.trunc(janmaIndex) || 0, 27);
    const today = mod(Math.trunc(todayIndex) || 0, 27);
    const count = mod(today - janma, 27) % 9 + 1;
    const tara = TARAS[count - 1];
    return {
      janmaIndex: janma, todayIndex: today,
      janmaNakshatra: E.NAKSHATRAS[janma][0],
      todayNakshatra: E.NAKSHATRAS[today][0],
      count, name: tara.name, deva: tara.deva, group: tara.group,
      source: TARA_SOURCE,
      note: 'One classical factor among several, not a verdict on the day. Janma is mixed/context-dependent; Vipad, Pratyari and Vadha are the taras traditionally avoided for beginnings. Later-cycle rules vary by text and lineage, so Satya prints the classification rather than promising an outcome.'
    };
  }

  /* ---------------- Moon phase ---------------- */
  function elongationAt(utcMs, ayanamsa) {
    const jd = E.julianDay(utcMs);
    const pos = E.siderealPositions(jd, ayanamsa || 'Lahiri');
    return mod(pos.Moon - pos.Sun, 360);
  }

  const PHASE_NAMES = [
    'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous',
    'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'
  ];

  /** Nearest of the eight named phases: eight equal 45° sectors centred on
   * new, crescent, quarter, gibbous, full, gibbous, quarter and crescent. */
  function phaseName(elong) {
    const e = mod(elong, 360);
    return PHASE_NAMES[Math.floor((e + 22.5) / 45) % 8];
  }

  function moonPhaseAt(utcMs, ayanamsa) {
    const elong = elongationAt(utcMs, ayanamsa);
    const illum = (1 - Math.cos(elong * Math.PI / 180)) / 2;
    return {
      elongation: round(elong, 2),
      illumination: round(illum * 100, 1),
      phase: phaseName(elong),
      waxing: elong < 180,
      ageDays: round(elong / 360 * 29.530589, 1)
    };
  }

  function wrappedDelta(to, from) {
    let d = mod(to - from, 360);
    if (d > 180) d -= 360;
    return d;
  }

  /**
   * Next instant the elongation reaches `target` (0 = new, 180 = full),
   * searched forward in 2-hour steps and bisected to the minute.
   * Returns { at, date } where date is the local date at offsetMinutes.
   */
  function nextPhase(atMs, target, ayanamsa, offsetMinutes) {
    const ay = ayanamsa || 'Lahiri';
    const off = offsetMinutes || 0;
    let prevMs = atMs;
    let prevElong = elongationAt(atMs, ay);
    let prevUnwrapped = prevElong;
    // smallest unwrapped target strictly after the start; a phase just ahead
    // must not be skipped in favour of the following lunation
    const targetUnwrappedFor = unwrapped => {
      let t = target + 360 * Math.round((unwrapped - target) / 360);
      if (t <= unwrapped) t += 360;
      return t;
    };
    let targetUnwrapped = targetUnwrappedFor(prevUnwrapped);
    for (let i = 1; i <= 40 * 12; i++) {
      const ms = atMs + i * 2 * 3600000;
      const e = elongationAt(ms, ay);
      const unwrapped = prevUnwrapped + wrappedDelta(e, prevElong);
      if (unwrapped >= targetUnwrapped) {
        // bisect between prevMs and ms
        let lo = prevMs, loUnwrapped = prevUnwrapped, loElong = prevElong, hi = ms;
        for (let k = 0; k < 30 && hi - lo > 60000; k++) {
          const mid = Math.floor((lo + hi) / 2);
          const midElong = elongationAt(mid, ay);
          const midUnwrapped = loUnwrapped + wrappedDelta(midElong, loElong);
          if (midUnwrapped >= targetUnwrapped) hi = mid;
          else { lo = mid; loUnwrapped = midUnwrapped; loElong = midElong; }
        }
        return { at: hi, date: localDate(hi, off) };
      }
      prevMs = ms; prevElong = e; prevUnwrapped = unwrapped;
    }
    return null;
  }

  /* ---------------- Day numbers ---------------- */
  function numberObject(value, steps, master) {
    const red = { value, steps, master: master || null };
    return {
      value: red.value,
      steps: red.steps,
      master: red.master,
      display: red.master ? `${red.master}/${red.value}` : String(red.value),
      graha: NUM.GRAHA[red.value], grahaDeva: NUM.GRAHA_DEVA[red.value],
      weekday: NUM.WEEKDAY[red.value]
    };
  }

  function dayNumberFor(dateISO) {
    const digits = String(dateISO || '').replace(/[^0-9]/g, '');
    if (digits.length < 8) return null;
    const total = digits.split('').reduce((a, ch) => a + Number(ch), 0);
    const red = NUM.reduce(total);
    const obj = numberObject(red.value, red.steps, red.master);
    obj.label = 'Day number';
    obj.total = total;
    obj.rule = 'every digit of the calendar date, reduced';
    return obj;
  }

  function dailyNumbers(profile, chart, dateISO) {
    const iso = String((profile && profile.birthDateTime) || '').slice(0, 10);
    const day = Number(iso.slice(8, 10)) || 1;
    const janma = NUM.birth(day);
    const dayNum = dayNumberFor(dateISO);
    let combined = null;
    if (dayNum) {
      const red = NUM.reduce(janma.value + dayNum.value);
      combined = numberObject(red.value, red.steps, red.master);
      combined.label = 'Combined number';
      combined.total = janma.value + dayNum.value;
      combined.rule = `janma ${janma.value} + day ${dayNum.value}, reduced`;
    }
    const checks = [janma, dayNum, combined].filter(Boolean)
      .map(n => NUM.crossCheck(n, chart)).filter(Boolean);
    return {
      janma, day: dayNum, combined, checks,
      notes: [
        'These numbers are decimal arithmetic on dates, not astronomy. Every reduction step is printed so it can be checked by hand.',
        'The graha named for a number is the classical convention (1 Sun, 2 Moon, 3 Jupiter, 4 Rahu, 5 Mercury, 6 Venus, 7 Ketu, 8 Saturn, 9 Mars); the chart line that follows is where that graha actually sits in your chart.'
      ]
    };
  }

  /* ---------------- Life timeline ---------------- */
  function lifeTimeline(chart, atMs) {
    const at = isFinite(atMs) ? atMs : Date.now();
    const birth = chart.utcMs;
    const majors = (chart.dasha && chart.dasha.major) || [];
    const cycleEnd = birth + 120 * YEAR_MS;
    const blocks = [];
    for (const m of majors) {
      const start = Math.max(m.start, birth);
      const end = Math.min(m.end, cycleEnd);
      if (end <= start) continue;
      const ageStart = round((start - birth) / YEAR_MS, 1);
      const ageEnd = round((end - birth) / YEAR_MS, 1);
      const isCurrent = at >= start && at < end;
      const progress = isCurrent && end > start ? round((at - start) / (end - start), 4) : null;
      blocks.push({
        lord: m.lord, start, end,
        startDate: new Date(start).toISOString().slice(0, 10),
        endDate: new Date(end).toISOString().slice(0, 10),
        ageStart, ageEnd, years: round((end - start) / YEAR_MS, 2),
        isCurrent, isPast: end <= at, progress
      });
    }
    const current = blocks.find(b => b.isCurrent) || null;
    const next = blocks.find(b => b.start > at) || null;
    const dasha = E.dashaAt(chart.dasha, at);
    const ageNow = round((at - birth) / YEAR_MS, 1);
    const summary = {
      ageNow,
      currentLord: current ? current.lord : null,
      currentEnd: current ? current.end : null,
      currentEndDate: current ? current.endDate : null,
      daysToNextChange: current ? Math.ceil((current.end - at) / DAY) : null,
      progressPercent: current && current.progress != null ? Math.round(current.progress * 100) : null,
      nextLord: next ? next.lord : null,
      maha: dasha.maha, antara: dasha.antara,
      antaraEnd: dasha.antaraEnd,
      antaraEndDate: dasha.antaraEnd ? new Date(dasha.antaraEnd).toISOString().slice(0, 10) : null
    };
    return {
      blocks, current, next, summary, cycleEnd,
      note: 'The full 120-year Vimshottari cycle from the birth Moon, tiled without gaps. Progress is measured, not narrated: the bar shows how far through the current mahadasha the calendar has actually travelled.',
      determinismHash: hash(JSON.stringify({
        birth, at: Math.floor(at / DAY),
        blocks: blocks.map(b => [b.lord, b.startDate, b.endDate])
      }))
    };
  }

  /* ---------------- Briefing ---------------- */
  function briefing(chart, atMs, opts) {
    const o = opts || {};
    const at = isFinite(atMs) ? atMs : Date.now();
    const p = chart.profile || {};
    const off = Number(o.offsetMinutes != null ? o.offsetMinutes : p.utcOffsetMinutes) || 0;
    const ay = chart.ayanamsaSystem || p.ayanamsa || 'Lahiri';
    const date = localDate(at, off);
    const hour = localHour(at, off);

    const jd = E.julianDay(at);
    const pos = E.siderealPositions(jd, ay);
    const todayNak = E.nakshatraFor(pos.Moon);
    const janmaNak = chart.moonNakshatra || E.nakshatraFor(chart.byName.Moon.longitude);
    const tara = taraBala(janmaNak.index, todayNak.index);
    tara.todayNakshatra = todayNak.name;
    tara.todayPada = todayNak.pada;

    const moon = moonPhaseAt(at, ay);
    const nextFull = nextPhase(at, 180, ay, off);
    const nextNew = nextPhase(at, 0, ay, off);
    const numbers = dailyNumbers(p, chart, date);
    const timeline = lifeTimeline(chart, at);
    const dasha = E.dashaAt(chart.dasha, at);

    const result = {
      at, date, offsetMinutes: off,
      greeting: greetingFor(hour),
      hour: round(hour, 1),
      place: p.place || 'the birth place',
      name: p.name || 'friend',
      tara, moonPhase: moon, nextFull, nextNew,
      numbers, timeline, dasha,
      ageYears: round((at - chart.utcMs) / YEAR_MS, 1),
      notes: [
        'Every line on this briefing is measured from today\'s sky and your birth chart. Nothing here states how the day will turn out.',
        'Tara Bala is one classical classification among several; the Moon phase and the day numbers are arithmetic and astronomy, labelled as such.',
        'The dasha line is the Vimshottari period running at this instant, with its exact end date — the same engine the Chart tab uses.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      date, off, tara: tara.count, moon: Math.round(moon.elongation),
      janma: numbers.janma.value, day: numbers.day ? numbers.day.value : null,
      maha: dasha.maha, antara: dasha.antara
    }));
    return result;
  }

  return {
    TARAS, TARA_SOURCE, taraBala, elongationAt, phaseName, moonPhaseAt, nextPhase,
    dayNumberFor, dailyNumbers, lifeTimeline, briefing, greetingFor, localDate, hash
  };
});
