/* Satya · कब · the When desk — personal, cited electional timing (UMD, pure)
 *
 * Every astrology app sells "auspicious dates". Almost all of them sell the
 * same dates to everyone, because a panchang is a fact about a *place and a
 * day*, not about a person. This module answers the harder question — when
 * should *you* do it — by keeping the classical electional screens and adding
 * the two that depend on the native and on the minute:
 *
 *   screens (a day or window either passes or is rejected, and the rejection
 *   is logged with its reason):
 *     1. nakshatra — the purpose's classical list (Muhurta Chintamani)
 *     2. tithi     — the purpose's tithi classes; Rikta tithis are never used
 *     3. vara      — the permitted weekdays for that undertaking
 *     4. lagna     — the rising sign must be one of the purpose's lagnas AND
 *                    hold a benefic at that minute (computed for your latitude)
 *     5. kaal      — the window may not touch Rahu Kaal, Gulika or Yamaganda,
 *                    and must sit inside a favourable Choghadiya
 *     6. tara      — the Moon's nakshatra at that minute, counted from YOUR
 *                    janma nakshatra, may not be Vipat, Pratyari or Vadha
 *
 *   factors (they do not reject; they rank, and every point is printed):
 *     • tara favourable / Janma (mixed)
 *     • Choghadiya quality, Abhijit, the running Hora's lord
 *     • the Vimshottari mahadasha / antardasha from YOUR chart against the
 *       purpose's karakas — this is why two people never get the same answer
 *     • the transit Moon's house from your natal Moon (Chandra Bala)
 *     • retrograde Mercury / Venus where the tradition discourages it
 *
 * Two rules of the house are kept: nothing here predicts an outcome, and no
 * window exists that this file cannot re-derive from the sky it printed. The
 * rejected days are returned with the screen that failed and why, because a
 * list of auspicious dates that hides its own filtering is a sales page.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const PP = isNode ? require('./panchang-plus.js') : root.SatyaPanchang;
  const VIV = isNode ? require('./vivaha.js') : root.SatyaVivaha;
  const DAILY = isNode ? require('./daily.js') : root.SatyaDaily;
  const api = factory(E, PP, VIV, DAILY);
  if (isNode) module.exports = api;
  else root.SatyaWhen = api;
})(typeof self !== 'undefined' ? self : this, function (E, PP, VIV, DAILY) {
  'use strict';

  const MIN = 60000;
  const DAY = 86400000;

  const pad2 = n => (n < 10 ? '0' : '') + n;
  const hhmm = minutes => {
    const total = Math.round(((minutes % 1440) + 1440) % 1440);
    return pad2(Math.floor(total / 60)) + ':' + pad2(total % 60);
  };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /* ---------------- the classical vocabulary ---------------- */

  /** Tithi classes (1..15 within a paksha). Rikta is the empty one. */
  const TITHI_CLASSES = [
    { key: 'nanda', numbers: [1, 6, 11], label: 'Nanda', note: 'the joyful tithis' },
    { key: 'bhadra', numbers: [2, 7, 12], label: 'Bhadra', note: 'the auspicious tithis' },
    { key: 'jaya', numbers: [3, 8, 13], label: 'Jaya', note: 'the victorious tithis' },
    { key: 'rikta', numbers: [4, 9, 14], label: 'Rikta', note: 'the empty tithis — never used for a beginning' },
    { key: 'purna', numbers: [5, 10, 15], label: 'Purna', note: 'the full tithis' }
  ];

  function tithiClass(tithiNumber) {
    const n = ((Math.trunc(tithiNumber) - 1) % 15 + 15) % 15 + 1;
    const found = TITHI_CLASSES.find(c => c.numbers.includes(n));
    return { key: found.key, label: found.label, note: found.note, number: n };
  }

  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const WEEKDAY_DEVA = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'];

  /** Benemics used as the "rising sign holds a benefic" screen. */
  const BENEFICS = ['Jupiter', 'Venus', 'Mercury'];
  const DEVA = { Sun: 'सूर्य', Moon: 'चन्द्र', Mars: 'मंगल', Mercury: 'बुध', Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु' };

  /** Chandra Bala: the transit Moon in these houses from the natal Moon. */
  const MOON_GOOD_HOUSES = [1, 3, 6, 7, 10, 11];

  /**
   * The undertakings. Every list is a classical list, and every entry says
   * which one — the app never invents an "auspicious day" of its own.
   *
   *   nakshatras    favourable for the act (Muhurta Chintamani / Muhurta Martanda)
   *   tithiClasses  which tithi classes are usable (Rikta is always excluded)
   *   weekdays      permitted vara, 0 = Sunday
   *   lagnas        rising signs classically chosen for the act
   *   karakas       the grahas that signify the act (used for dasha + hora ranking)
   *   checkRetro    grahas whose retrograde motion the tradition discourages here
   */
  const PURPOSES = {
    marriage: {
      label: 'Marriage', deva: 'विवाह',
      nakshatras: ['Rohini', 'Mrigashira', 'Magha', 'Uttara Phalguni', 'Hasta', 'Swati',
        'Anuradha', 'Mula', 'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati'],
      tithiClasses: ['nanda', 'bhadra', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Taurus', 'Gemini', 'Virgo', 'Libra', 'Sagittarius', 'Aquarius', 'Pisces'],
      karakas: ['Venus', 'Jupiter', 'Moon'],
      checkRetro: ['Mercury', 'Venus'],
      source: 'Muhurta Chintamani · vivaha nakshatras; Rikta tithis and Tuesday are rejected, Saturday is not offered',
      note: 'The eleven vivaha nakshatras, Monday/Wednesday/Thursday/Friday, a non-Rikta tithi, a benefic rising, and your own janma tara checked at the minute of the window.'
    },
    griha: {
      label: 'House entry', deva: 'गृह प्रवेश',
      nakshatras: ['Rohini', 'Mrigashira', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Anuradha',
        'Uttara Ashadha', 'Uttara Bhadrapada', 'Revati', 'Pushya', 'Dhanishta'],
      tithiClasses: ['nanda', 'bhadra', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Taurus', 'Leo', 'Virgo', 'Libra', 'Aquarius', 'Pisces'],
      karakas: ['Venus', 'Jupiter', 'Mars'],
      checkRetro: ['Mercury'],
      source: 'Griha pravesh nakshatras of Muhurta Chintamani; fixed and dual lagnas preferred',
      note: 'Griha pravesh nakshatras with a benefic in the rising sign — the rule that needs your latitude and your entry time, not a printed table.'
    },
    business: {
      label: 'Start a venture', deva: 'व्यापार',
      nakshatras: ['Ashwini', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Anuradha', 'Shravana',
        'Dhanishta', 'Revati', 'Uttara Phalguni'],
      tithiClasses: ['nanda', 'bhadra', 'jaya', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Taurus', 'Gemini', 'Virgo', 'Libra', 'Sagittarius', 'Aquarius'],
      karakas: ['Mercury', 'Jupiter', 'Sun'],
      checkRetro: ['Mercury'],
      source: 'Nakshatras used for founding a venture; Jaya tithis admitted because the act is competitive',
      note: 'An opening is a competitive act, so Jaya tithis are admitted here and Rikta tithis are not.'
    },
    travel: {
      label: 'Travel', deva: 'यात्रा',
      nakshatras: ['Ashwini', 'Mrigashira', 'Pushya', 'Hasta', 'Chitra', 'Anuradha',
        'Shravana', 'Dhanishta', 'Revati'],
      tithiClasses: ['nanda', 'bhadra', 'jaya', 'purna'],
      weekdays: [1, 2, 3, 4, 5],
      lagnas: ['Aries', 'Cancer', 'Gemini', 'Virgo', 'Libra', 'Capricorn'],
      karakas: ['Moon', 'Mercury'],
      checkRetro: ['Mercury'],
      source: 'Yatra nakshatras; movable lagnas preferred because the act is movement',
      note: 'Travel admits Tuesday (the classical eastward rule disputes it) and prefers movable lagnas.'
    },
    study: {
      label: 'Study or exam', deva: 'विद्या',
      nakshatras: ['Ashwini', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Shravana',
        'Dhanishta', 'Revati', 'Uttara Phalguni'],
      tithiClasses: ['nanda', 'bhadra', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Gemini', 'Virgo', 'Sagittarius', 'Pisces', 'Aquarius'],
      karakas: ['Jupiter', 'Mercury'],
      checkRetro: ['Mercury'],
      source: 'Vidyarambha nakshatras; Mercury retrograde is ranked lower, never hidden',
      note: 'Vidyarambha nakshatras with Jupiter or Mercury as the purpose karaka in your running dasha.'
    },
    property: {
      label: 'Buy land or a home', deva: 'सम्पत्ति',
      nakshatras: ['Rohini', 'Mrigashira', 'Pushya', 'Uttara Phalguni', 'Hasta', 'Chitra',
        'Anuradha', 'Uttara Ashadha', 'Revati'],
      tithiClasses: ['nanda', 'bhadra', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Taurus', 'Leo', 'Virgo', 'Scorpio', 'Aquarius'],
      karakas: ['Mars', 'Venus', 'Saturn'],
      checkRetro: ['Mercury', 'Venus'],
      source: 'Nakshatras for the purchase of land; fixed lagnas preferred',
      note: 'A purchase is a fixed act: fixed lagnas, Rikta tithis excluded, and Venus retrograde ranked down.'
    },
    vehicle: {
      label: 'Buy a vehicle', deva: 'वाहन',
      nakshatras: ['Ashwini', 'Rohini', 'Mrigashira', 'Pushya', 'Hasta', 'Chitra', 'Swati',
        'Shravana', 'Dhanishta', 'Revati'],
      tithiClasses: ['nanda', 'bhadra', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Taurus', 'Leo', 'Libra', 'Aquarius'],
      karakas: ['Venus', 'Mercury', 'Moon'],
      checkRetro: ['Mercury', 'Venus'],
      source: 'Vahana nakshatras; Venus as the karaka of vehicles',
      note: 'Venus is the karaka of a vehicle, so a Venus dasha or hora is ranked higher — never promised.'
    },
    job: {
      label: 'Interview or first day', deva: 'नौकरी',
      nakshatras: ['Ashwini', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati', 'Shravana',
        'Dhanishta', 'Revati', 'Uttara Phalguni'],
      tithiClasses: ['nanda', 'bhadra', 'jaya', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Gemini', 'Virgo', 'Libra', 'Capricorn', 'Aquarius'],
      karakas: ['Saturn', 'Sun', 'Mercury'],
      checkRetro: ['Mercury'],
      source: 'Nakshatras for service and employment; Saturn and Sun as the karakas of work and office',
      note: 'Employment is a Saturn affair, so a Saturn antara is ranked higher here — and printed, so you can disagree with the rule.'
    },
    medical: {
      label: 'Treatment or surgery', deva: 'चिकित्सा',
      nakshatras: ['Ashwini', 'Mrigashira', 'Pushya', 'Hasta', 'Chitra', 'Anuradha',
        'Shravana', 'Dhanishta', 'Revati'],
      tithiClasses: ['nanda', 'bhadra', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Aries', 'Taurus', 'Leo', 'Scorpio', 'Aquarius'],
      karakas: ['Sun', 'Mars', 'Saturn'],
      checkRetro: ['Mercury'],
      source: 'Chikitsa nakshatras; fixed lagnas preferred for a procedure',
      note: 'Electional timing is a complement to a doctor, never a substitute: the card says so and the app never moves a medical decision.'
    },
    naming: {
      label: 'Naming a child', deva: 'नामकरण',
      nakshatras: ['Rohini', 'Mrigashira', 'Punarvasu', 'Pushya', 'Hasta', 'Chitra', 'Swati',
        'Anuradha', 'Shravana', 'Dhanishta', 'Revati', 'Uttara Phalguni', 'Uttara Ashadha'],
      tithiClasses: ['nanda', 'bhadra', 'purna'],
      weekdays: [1, 3, 4, 5],
      lagnas: ['Taurus', 'Gemini', 'Virgo', 'Libra', 'Pisces'],
      karakas: ['Jupiter', 'Mercury', 'Moon'],
      checkRetro: ['Mercury'],
      preferJanma: true,
      source: 'Namakarana nakshatras; the janma nakshatra itself is ranked highest for the naming',
      note: 'The naming is the one act where the child\'s own janma nakshatra is a factor, so a window that falls on it is ranked first.'
    }
  };

  const PURPOSE_KEYS = ['marriage', 'griha', 'business', 'travel', 'study', 'property', 'vehicle', 'job', 'medical', 'naming'];

  /* ---------------- the sky at a moment inside a day ---------------- */

  /** Local midnight (as a UTC instant) of a 'YYYY-MM-DD' at an offset in minutes. */
  function midnightUtc(dateStr, utcOffsetMinutes) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    return Date.UTC(y, m - 1, d) - (Number(utcOffsetMinutes) || 0) * MIN;
  }

  function localDateAt(utcMs, utcOffsetMinutes) {
    return new Date(utcMs + (Number(utcOffsetMinutes) || 0) * MIN).toISOString().slice(0, 10);
  }

  /** Sidereal Moon at an instant: its longitude, nakshatra and sign. */
  function moonAt(utcMs, ayanamsa) {
    const jd = E.julianDay(utcMs);
    const ay = E.ayanamsa(jd, ayanamsa);
    const lon = E.mod(E.moonLongitude(jd) - ay, 360);
    const nak = E.nakshatraFor(lon);
    const sign = Math.floor(lon / 30) % 12;
    return { longitude: lon, nakIndex: nak.index, nakName: nak.name, pada: nak.pada, sign, signName: E.SIGNS[sign].name };
  }

  /** The Vimshottari mahadasha / antardasha running at an instant. */
  function dashaLordsAt(major, utcMs) {
    if (!Array.isArray(major) || !major.length) return null;
    const maha = major.find(p => utcMs >= p.start && utcMs < p.end) || major[major.length - 1];
    if (!maha) return null;
    const antar = (maha.antardashas || []).find(a => utcMs >= a.start && utcMs < a.end)
      || (maha.antardashas || [])[(maha.antardashas || []).length - 1] || null;
    return { maha: maha.lord, antar: antar ? antar.lord : null, mahaEnd: maha.end, antarEnd: antar ? antar.end : null };
  }

  /* ---------------- scoring: every point has a reason ---------------- */

  /**
   * Score one candidate window. Pure and exported, so the tests can feed it a
   * synthetic window and check the arithmetic, and so the UI can print exactly
   * the factors that produced the number it shows.
   */
  function scoreWindow(input) {
    const purpose = input.purpose;
    const factors = [];
    const add = (key, label, points, why) => { if (points) factors.push({ key, label, points, why }); else factors.push({ key, label, points: 0, why }); };

    add('nakshatra', 'Nakshatra', 2,
      input.nakshatra + ' is on the ' + purpose.label.toLowerCase() + ' list');

    add('tithi', 'Tithi class', input.tithiPreferred ? 1 : 0,
      input.tithiClass + ' tithi (' + input.tithiLabel + ')'
      + (input.tithiPreferred ? ' — a preferred class here' : ' — admitted, not preferred'));

    const taraPoints = input.tara.group === 'favourable' ? 2 : input.tara.group === 'mixed' ? 0 : -3;
    add('tara', 'Tara Bala', taraPoints,
      input.tara.name + ' tara (' + input.tara.deva + ') counted from your janma nakshatra ' + input.janmaNakshatra);

    const karakaRising = (input.benefics || []).filter(b => purpose.karakas.includes(b));
    add('lagna', 'Rising sign', 1 + (karakaRising.length ? 1 : 0),
      input.lagnaSignName + ' rising with ' + (input.benefics || []).join(', ')
      + (karakaRising.length ? ' — including ' + karakaRising.join(', ') + ', a karaka of this act' : ''));

    const chogPoints = input.choghadiya.quality === 'best' ? 2 : 1;
    add('choghadiya', 'Choghadiya', chogPoints,
      input.choghadiya.name + ' (' + input.choghadiya.deva + ') is a ' + input.choghadiya.quality + ' slot, clear of Rahu Kaal, Gulika and Yamaganda');

    if (input.abhijit) add('abhijit', 'Abhijit', 1, 'the window sits inside Abhijit muhurta');

    if (input.horaLord) {
      const horaHit = purpose.karakas.includes(input.horaLord);
      add('hora', 'Hora lord', horaHit ? 1 : 0,
        input.horaLord + ' hora' + (horaHit ? ' — a karaka of this act' : ' — not one of its karakas'));
    }

    if (input.dasha) {
      const antarHit = input.dasha.antar && purpose.karakas.includes(input.dasha.antar);
      const mahaHit = purpose.karakas.includes(input.dasha.maha);
      const points = antarHit ? 2 : mahaHit ? 1 : 0;
      add('dasha', 'Your dasha', points,
        'Vimshottari ' + input.dasha.maha + ' › ' + input.dasha.antar
        + (antarHit ? ' — the antardasha lord is a karaka here'
          : mahaHit ? ' — the mahadasha lord is a karaka here'
            : ' — neither lord is a karaka here. It ranks the window; it never forbids it'));
    }

    if (input.moonHouse) {
      const good = MOON_GOOD_HOUSES.includes(input.moonHouse);
      add('chandra', 'Chandra Bala', good ? 1 : (input.moonHouse === 8 || input.moonHouse === 12 ? -1 : 0),
        'the transit Moon is in house ' + input.moonHouse + ' from your natal Moon'
        + (good ? ' — a favourable Chandra Bala house' : input.moonHouse === 8 || input.moonHouse === 12 ? ' — a weak Chandra Bala house' : ''));
    }

    if (input.retro && input.retro.length) {
      add('retro', 'Retrograde', -input.retro.length,
        input.retro.join(' and ') + ' retrograde at this moment, which the tradition discourages for this act');
    }

    const score = factors.reduce((s, f) => s + f.points, 0);
    return { score, factors, quality: qualityFor(score) };
  }

  /** Where a score sits, named plainly. Never called a prediction. */
  function qualityFor(score) {
    if (score >= 11) return { key: 'excellent', label: 'excellent', note: 'every screen passed and most factors agree' };
    if (score >= 8) return { key: 'strong', label: 'strong', note: 'most factors agree' };
    if (score >= 5) return { key: 'fair', label: 'fair', note: 'the screens passed; the factors are mixed' };
    return { key: 'thin', label: 'thin', note: 'it passes the screens and little else — shown for completeness' };
  }

  /* ---------------- window construction ---------------- */

  /**
   * Remove the intervals in `cuts` from `span`, returning surviving pieces.
   * Cuts may arrive either as {start, end} or as the panchang's
   * {startMin, endMin} windows, so both spellings are normalised here rather
   * than trusted by the caller.
   */
  function subtract(span, cuts) {
    let pieces = [{ start: span.start, end: span.end }];
    for (const raw of cuts) {
      // The panchang's windows carry both a clock string (`start` = "06:48")
      // and a number (`startMin`), so the numeric field is preferred by type,
      // not by truthiness: subtracting a string silently removes nothing.
      const c = {
        start: typeof raw.start === 'number' ? raw.start : raw.startMin,
        end: typeof raw.end === 'number' ? raw.end : raw.endMin
      };
      if (!isFinite(c.start) || !isFinite(c.end)) continue;
      const next = [];
      for (const p of pieces) {
        if (c.end <= p.start || c.start >= p.end) { next.push(p); continue; }
        if (c.start > p.start) next.push({ start: p.start, end: Math.min(c.start, p.end) });
        if (c.end < p.end) next.push({ start: Math.max(c.end, p.start), end: p.end });
      }
      pieces = next;
    }
    return pieces.filter(p => p.end > p.start);
  }

  function intersect(a, b) {
    const start = Math.max(a.start, b.start);
    const end = Math.min(a.end, b.end);
    return end > start ? { start, end } : null;
  }

  /**
   * Cut a span where the Moon's nakshatra changes, so that every returned piece
   * has one tara across its whole length. The Moon crosses a nakshatra boundary
   * roughly every 26 hours, so at most one boundary falls inside a window; the
   * boundary is bisected to the minute instead of assumed.
   */
  function cutAtNakshatraChange(startMin, endMin, ctx) {
    const nakAt = min => moonAt(ctx.dayStartMs + min * MIN, ctx.ayanamsa).nakIndex;
    const first = nakAt(startMin);
    if (nakAt(endMin) === first) return [{ start: startMin, end: endMin }];
    let lo = startMin, hi = endMin;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (nakAt(mid) === first) lo = mid; else hi = mid;
    }
    return [{ start: startMin, end: hi }, { start: hi, end: endMin }];
  }

  /**
   * Find electional windows.
   *
   * @param {object} opts
   *   purpose            key of PURPOSES
   *   from               'YYYY-MM-DD' local date of the first day scanned
   *   days               how many days to scan (1..366, default 90)
   *   latitude, longitude, utcOffsetMinutes, ayanamsa
   *   chart              a built chart (preferred) — supplies the natal Moon and dasha
   *   profile            used to build a chart when `chart` is absent
   *   nowMs              treat windows ending before this instant as past (default Date.now())
   *   limit              how many windows to return in `windows` (default 6)
   *   minimumMinutes     shortest acceptable window (default 15)
   */
  function find(opts) {
    const o = opts || {};
    const purposeKey = PURPOSES[o.purpose] ? o.purpose : 'marriage';
    const purpose = PURPOSES[purposeKey];
    const lat = Number(o.latitude), lon = Number(o.longitude);
    if (!isFinite(lat) || lat < -90 || lat > 90) throw new Error('Latitude must be between -90 and 90');
    if (!isFinite(lon) || lon < -180 || lon > 180) throw new Error('Longitude must be between -180 and 180');
    const off = Number(o.utcOffsetMinutes);
    if (!isFinite(off)) throw new Error('UTC offset is required');
    const ay = o.ayanamsa || 'Lahiri';
    const days = Math.max(1, Math.min(366, Math.trunc(o.days || 180)));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.from || ''))) throw new Error('A from-date (YYYY-MM-DD) is required');
    const fromMs = midnightUtc(o.from, off);
    const chart = o.chart || (o.profile ? E.buildChart(o.profile) : null);
    if (!chart || !chart.moonNakshatra) throw new Error('The When desk needs a built chart: it reads your janma nakshatra and your dasha');
    const janmaIndex = chart.moonNakshatra.index;
    const janmaSign = chart.byName && chart.byName.Moon ? chart.byName.Moon.sign : Math.floor(chart.moonNakshatra.index * (360 / 27) / 30);
    const major = chart.dasha && chart.dasha.major ? chart.dasha.major : [];
    const nowMs = isFinite(o.nowMs) ? Number(o.nowMs) : Date.now();
    const minMinutes = Math.max(5, Math.trunc(o.minimumMinutes || 15));

    const candidates = [];
    const rejected = [];
    const byScreen = {};
    const screenOrder = ['panchang', 'nakshatra', 'tithi', 'vara', 'lagna', 'kaal', 'tara', 'past'];
    const reject = (date, screen, reason) => {
      rejected.push({ date, screen, reason });
      byScreen[screen] = (byScreen[screen] || 0) + 1;
    };

    for (let i = 0; i < days; i++) {
      const fromUtc = fromMs + i * DAY;
      const date = localDateAt(fromUtc, off);
      let p;
      try {
        p = PP.panchangDay(date, lat, lon, off, ay);
      } catch (err) {
        reject(date, 'panchang', 'the panchang could not be computed: ' + err.message);
        continue;
      }
      if (!p || p.sunriseMin == null || !p.choghadiya || !p.choghadiya.day || !p.kaal) {
        reject(date, 'panchang', 'no sunrise at this latitude on this date, so no muhurta windows exist');
        continue;
      }
      // 1 — nakshatra (at sunrise, the classical day-lord of the panchang)
      if (!purpose.nakshatras.includes(p.nakshatra)) {
        reject(date, 'nakshatra', p.nakshatra + ' is not one of the ' + purpose.label.toLowerCase() + ' nakshatras');
        continue;
      }
      // 2 — tithi
      const tclass = tithiClass(p.tithiNumber);
      if (!purpose.tithiClasses.includes(tclass.key)) {
        reject(date, 'tithi', tclass.label + ' tithi (' + p.tithi + ') is not used for this act'
          + (tclass.key === 'rikta' ? ' — Rikta tithis are empty by definition' : ''));
        continue;
      }
      // 3 — vara
      const wd = WEEKDAYS.indexOf(p.weekday);
      if (!purpose.weekdays.includes(wd)) {
        reject(date, 'vara', p.weekday + ' is traditionally avoided for this act');
        continue;
      }

      // 4 — minute-level: rising sign, benefic in it, good Choghadiya, clear of
      // the three kaal windows, and the tara of YOUR janma nakshatra.
      const dayStartMs = midnightUtc(date, off);
      const ctx = { dayStartMs, ayanamsa: ay };
      let runs = [];
      try {
        runs = VIV.lagnaRuns(date, { latitude: lat, longitude: lon, utcOffsetMinutes: off, ayanamsa: ay });
      } catch (err) {
        reject(date, 'lagna', 'the ascendant could not be computed: ' + err.message);
        continue;
      }
      const rightSigns = runs.filter(r => purpose.lagnas.includes(E.SIGNS[r.sign].name));
      if (!rightSigns.length) {
        const seen = runs.map(r => E.SIGNS[r.sign].name).join(', ');
        reject(date, 'lagna', 'no preferred rising sign is up during daylight (the day offers ' + (seen || 'none') + ')');
        continue;
      }
      const kaals = [p.kaal.rahu, p.kaal.yamaganda, p.kaal.gulika].filter(Boolean);
      const goodSlots = p.choghadiya.day.filter(w => w.quality === 'best' || w.quality === 'good');
      if (!goodSlots.length) {
        reject(date, 'kaal', 'the day has no favourable Choghadiya slot');
        continue;
      }
      const dayRetro = retroOnDay(dayStartMs, ay, purpose.checkRetro);
      const built = [];
      for (const run of rightSigns) {
        const mid = Math.round((run.startMin + run.endMin) / 2);
        const beneficSets = [run.startMin, mid, run.endMin].map(min =>
          (VIV.beneficsBySign(dayStartMs + min * MIN, ay)[run.sign] || []));
        const benefics = beneficSets[0].filter(b => beneficSets.every(set => set.includes(b)));
        if (!benefics.length) continue;
        for (const slot of goodSlots) {
          const span = intersect({ start: run.startMin, end: run.endMin }, { start: slot.startMin, end: slot.endMin });
          if (!span) continue;
          for (const piece of subtract(span, kaals)) {
            for (const tail of cutAtNakshatraChange(piece.start, piece.end, ctx)) {
              // Print whole minutes that lie *inside* the computed interval: the
              // start is ceiled and the end floored, so a window can never be
              // shown touching a kaal boundary it merely brushes at 0.05 of a
              // minute. The receipt then describes exactly what it prints.
              const start = Math.ceil(tail.start);
              const end = Math.floor(tail.end);
              if (end - start < minMinutes) continue;
              built.push({ start, end, sign: run.sign, benefics, slot });
            }
          }
        }
      }
      if (!built.length) {
        reject(date, 'kaal', 'no preferred lagna held a benefic inside a favourable Choghadiya slot, clear of Rahu Kaal, Gulika and Yamaganda');
        continue;
      }

      let dayWindows = 0;
      let taraBlocked = 0;
      let pastBlocked = 0;
      for (const b of built) {
        const startMs = dayStartMs + b.start * MIN;
        const moon = moonAt(startMs, ay);
        const tara = DAILY.taraBala(janmaIndex, moon.nakIndex);
        if (tara.group === 'unfavourable') { taraBlocked++; continue; }
        const dasha = dashaLordsAt(major, startMs);
        const horaLord = horaLordAt(p, b.start);
        const moonHouse = ((moon.sign - janmaSign) % 12 + 12) % 12 + 1;
        const abhijit = !!(p.kaal.abhijit && b.start >= p.kaal.abhijit.startMin && b.end <= p.kaal.abhijit.endMin);
        const retro = dayRetro.filter(g => g.hit).map(g => g.graha);
        const scored = scoreWindow({
          purpose,
          nakshatra: p.nakshatra,
          tithiClass: tclass.label,
          tithiLabel: p.tithi,
          tithiPreferred: tclass.key === 'bhadra' || tclass.key === 'purna',
          tara,
          janmaNakshatra: E.NAKSHATRAS[janmaIndex][0],
          lagnaSignName: E.SIGNS[b.sign].name,
          benefics: b.benefics,
          choghadiya: { name: b.slot.name, deva: b.slot.deva, quality: b.slot.quality },
          abhijit,
          horaLord,
          dasha,
          moonHouse,
          retro
        });
        if (startMs + (b.end - b.start) * MIN <= nowMs) { pastBlocked++; continue; }
        dayWindows++;
        candidates.push({
          date,
          weekday: p.weekday,
          weekdayDeva: WEEKDAY_DEVA[WEEKDAYS.indexOf(p.weekday)],
          from: hhmm(b.start),
          to: hhmm(b.end),
          startMin: Math.round(b.start),
          endMin: Math.round(b.end),
          minutes: Math.round(b.end - b.start),
          startMs,
          endMs: dayStartMs + b.end * MIN,
          lagnaSign: E.SIGNS[b.sign].name,
          lagnaSignName: E.SIGNS[b.sign].name,
          lagnaDeva: '',
          benefics: b.benefics,
          beneficDeva: b.benefics.map(x => DEVA[x] || ''),
          nakshatra: p.nakshatra,
          tithi: p.tithi,
          tithiClass: tclass.key,
          choghadiya: { name: b.slot.name, deva: b.slot.deva, quality: b.slot.quality },
          tara: { count: tara.count, name: tara.name, deva: tara.deva, group: tara.group, moonNakshatra: moon.nakName },
          dasha,
          horaLord,
          abhijit,
          moonHouse,
          retro,
          score: scored.score,
          quality: scored.quality,
          factors: scored.factors,
          isJanmaNakshatra: !!purpose.preferJanma && moon.nakIndex === janmaIndex
        });
      }
      if (!dayWindows) {
        if (taraBlocked) {
          reject(date, 'tara', 'the Moon was in Vipat, Pratyari or Vadha tara from your janma nakshatra for every candidate window');
        } else if (pastBlocked) {
          reject(date, 'past', 'every candidate window had already ended by the time you asked');
        } else {
          reject(date, 'kaal', 'no candidate window survived the lagna, kaal and choghadiya checks');
        }
        continue;
      }
    }

    candidates.sort((a, b) => b.score - a.score || a.startMs - b.startMs);
    const limit = Math.max(1, Math.min(40, Math.trunc(o.limit || 6)));
    const acceptedDays = days - rejected.length;
    const screens = screenOrder.map(name => ({
      name: name === 'kaal' ? 'Kaal & Choghadiya' : name === 'vara' ? 'Vara (weekday)'
        : name === 'tara' ? 'Tara Bala' : name === 'lagna' ? 'Lagna'
          : name === 'past' ? 'Already passed' : name.charAt(0).toUpperCase() + name.slice(1),
      count: byScreen[name] || 0
    }));

    const result = {
      purpose: purposeKey,
      purposeLabel: purpose.label,
      purposeDeva: purpose.deva,
      from: localDateAt(fromMs, off),
      to: localDateAt(fromMs + (days - 1) * DAY, off),
      days,
      scanned: days,
      accepted: acceptedDays,
      janmaNakshatra: E.NAKSHATRAS[janmaIndex][0],
      janmaSign: E.SIGNS[janmaSign].name,
      found: candidates.length,
      windows: candidates.slice(0, limit),
      rejectedTotal: rejected.length,
      rejectedByScreen: screens.filter(s => s.count > 0),
      rejectedSamples: rejected.slice(0, 60),
      rules: [
        { name: 'Nakshatra', rule: 'The day\'s nakshatra at sunrise must be on this act\'s classical list.', source: 'Muhurta Chintamani' },
        { name: 'Tithi', rule: 'Only the tithi classes named for this act are used; Rikta tithis (4, 9, 14) never are.', source: 'Muhurta Chintamani' },
        { name: 'Vara', rule: 'The weekday must be permitted for this act.', source: 'Muhurta Chintamani' },
        { name: 'Lagna', rule: 'At the window the rising sign must be one of this act\'s lagnas and hold a benefic (Jupiter, Venus or Mercury). Computed minute by minute for your latitude.', source: 'computed here' },
        { name: 'Kaal', rule: 'The window may not touch Rahu Kaal, Gulika or Yamaganda, and must sit inside a favourable Choghadiya slot.', source: 'standard panchang tables, from this place\'s sunrise' },
        { name: 'Tara Bala', rule: 'The Moon\'s nakshatra at the window\'s first minute is counted from your janma nakshatra; Vipat, Pratyari and Vadha are rejected, and the window is cut where the Moon changes nakshatra.', source: 'Muhurta Chintamani' }
      ],
      factors: [
        { name: 'Tara Bala', rule: 'A favourable tara ranks higher; Janma is mixed and never rejected.', source: 'Muhurta Chintamani' },
        { name: 'Your dasha', rule: 'The Vimshottari mahadasha and antardasha at the window are compared with this act\'s karakas. It ranks the window and never forbids one.', source: 'your own chart' },
        { name: 'Chandra Bala', rule: 'The transit Moon in houses 1, 3, 6, 7, 10 and 11 from your natal Moon ranks higher; 8 and 12 lower.', source: 'Gochara, Phaladeepika' },
        { name: 'Hora / Abhijit', rule: 'A hora of a karaka, or a window wholly inside Abhijit, ranks higher.', source: 'computed here' },
        { name: 'Retrograde', rule: 'Retrograde Mercury or Venus is a stated penalty where the tradition discourages it, never a hidden one.', source: 'computed here' }
      ],
      purposeSpec: {
        nakshatras: purpose.nakshatras,
        weekdays: purpose.weekdays.map(d => WEEKDAYS[d]),
        lagnas: purpose.lagnas,
        karakas: purpose.karakas,
        tithiClasses: purpose.tithiClasses,
        checkRetro: purpose.checkRetro,
        source: purpose.source,
        note: purpose.note
      },
      minimumMinutes: minMinutes,
      notes: [
        'This is electional timing: a window that satisfies the classical screens, ranked by factors printed beside it. It is not a forecast of what will happen in that window.',
        'The tara screen reads your janma nakshatra from the active kundli, and the dasha factor reads its Vimshottari periods, so two people searching the same month do not get the same list. That is the point.',
        'Nothing here is sold: no puja, no gemstone, no "remedy" attached to a weak window.'
      ],
      determinismHash: hash(JSON.stringify({
        purpose: purposeKey,
        from: localDateAt(fromMs, off),
        days,
        place: [Math.round(lat * 1e4), Math.round(lon * 1e4), off].join(','),
        ay,
        janma: janmaIndex,
        windows: candidates.slice(0, limit).map(w => [w.date, w.from, w.to, w.score].join('|'))
      }))
    };
    return result;
  }

  /** The hora (planetary hour) running at a local minute, from the day's horas. */
  function horaLordAt(p, minuteOfDay) {
    if (!p.hora || !p.hora.list) return null;
    const hit = p.hora.list.find(h => minuteOfDay >= h.startMin && minuteOfDay < h.endMin);
    return hit ? hit.lord : null;
  }

  /** Which of a purpose's retrograde-sensitive grahas are retrograde at local noon. */
  function retroOnDay(dayStartMs, ayanamsa, grahas) {
    if (!grahas || !grahas.length) return [];
    const jd = E.julianDay(dayStartMs + 12 * 60 * MIN);
    let flags;
    try { flags = E.retrogradeFlags(jd, ayanamsa); } catch (err) { return []; }
    return grahas.map(g => ({ graha: g, hit: !!(flags && flags[g]) }));
  }

  /* ---------------- calendar export ---------------- */

  function icsStamp(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate())
      + 'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function utf8Length(ch) {
    const c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  function fold(line) {
    const str = String(line);
    if (!str) return '';
    const parts = [];
    let cur = '', bytes = 0;
    for (const ch of str) {
      const w = utf8Length(ch);
      if (bytes + w > 75) { parts.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += w;
    }
    parts.push(cur);
    return parts.join('\r\n');
  }

  /**
   * The windows as an .ics calendar. One event per window, byte-reproducible,
   * with the reasons in the description so the calendar carries its own receipt.
   */
  function toICS(result, opts) {
    const o = opts || {};
    const uidBase = (o.hash || result.determinismHash) + '-' + (result.from || '');
    const stamp = icsStamp(result.windows.length ? result.windows[0].startMs : Date.now());
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Satya//The When desk//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEscape('Satya · ' + result.purposeLabel + ' windows' + (o.name ? ' · ' + o.name : '')),
      'X-WR-CALDESC:' + icsEscape('Muhurta windows computed for ' + (o.name || 'this kundli') + ' — nakshatra, tithi, vara, lagna, kaal and janma tara. Hash ' + result.determinismHash + '.'),
      'X-SATYA-HASH:' + result.determinismHash
    ];
    result.windows.forEach((w, idx) => {
      const why = w.factors.filter(f => f.points > 0).map(f => f.label + ': ' + f.why).join(' ');
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + uidBase + '-' + idx + '@satya',
        'DTSTAMP:' + stamp,
        'DTSTART:' + icsStamp(w.startMs),
        'DTEND:' + icsStamp(w.endMs),
        'SUMMARY:' + icsEscape(result.purposeLabel + ' window · ' + w.lagnaSign + ' lagna (' + w.score + ')'),
        'DESCRIPTION:' + icsEscape([
          w.date + ' ' + w.from + '–' + w.to + ' local, ' + w.minutes + ' minutes.',
          'Rising sign ' + w.lagnaSign + ' holding ' + w.benefics.join(', ') + '.',
          'Nakshatra ' + w.nakshatra + ', ' + w.tithi + ', ' + w.choghadiya.name + ' choghadiya.',
          'Tara Bala ' + w.tara.name + ' from janma ' + result.janmaNakshatra + '.',
          w.dasha ? 'Vimshottari ' + w.dasha.maha + ' / ' + w.dasha.antar + '.' : '',
          why,
          'Electional timing from Satya; not a prediction. Hash ' + result.determinismHash + '.'
        ].filter(Boolean).join(' ')),
        'CATEGORIES:' + icsEscape('Satya,Muhurta,' + result.purpose),
        'TRANSP:TRANSPARENT',
        'STATUS:CONFIRMED',
        'BEGIN:VALARM',
        'TRIGGER:-PT30M',
        'ACTION:DISPLAY',
        'DESCRIPTION:' + icsEscape(result.purposeLabel + ' window in 30 minutes'),
        'END:VALARM',
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  return {
    PURPOSES, PURPOSE_KEYS, TITHI_CLASSES, WEEKDAYS, WEEKDAY_DEVA, BENEFICS, DEVA, MOON_GOOD_HOUSES,
    tithiClass, qualityFor, scoreWindow, moonAt, dashaLordsAt, horaLordAt, retroOnDay,
    midnightUtc, localDateAt, subtract, intersect, cutAtNakshatraChange, find, toICS, hash
  };
});
