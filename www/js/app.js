/* Satya · UI controller (zero dependencies, offline-first) */
(function () {
  'use strict';
  const E = window.SatyaEphemeris;
  const PR = window.SatyaPrecision;   // measured cross-check against a second ephemeris
  const V = window.SatyaVedic;
  const QA = window.SatyaQA;      // question focus and transparent chart findings
  const ASK = window.SatyaAsk;      // deterministic 12-topic question router
  const L = window.SatyaLedger;
  const G = window.SatyaVargas;      // divisional charts
  const MATCH = window.SatyaMatch;   // ashtakoota
  const YOGA = window.SatyaYogas;    // yogas & doshas
  const SENS = window.SatyaSensitivity; // birth-time sensitivity
  const DSH = window.SatyaDasha;      // dasha depth + KP sub-lords
  const BAL = window.SatyaBala;       // ashtakavarga
  const REP = window.SatyaReport;     // printable kundli document
  const PAN = window.SatyaPanchang;   // full panchang + choghadiya/hora/muhurta
  const GOCH = window.SatyaGochar;    // transits, Sade Sati, Varshphal
  const Q = window.SatyaQuestion;     // deterministic question parsing + dated evidence
  const PRE = window.SatyaPrashna;    // horary chart for "I don't know my birth time"
  const MUM = window.SatyaMuhurat;    // muhurta search
  const FEST = window.SatyaFestival;  // festival calendar (computed from tithi)
  const SHAD = window.SatyaShadbala;  // six-fold strength (Sthana/Dig/Kala/Cheshta/Naisargika/Drik)
  const VIMP = window.SatyaVimshopaka; // twenty-point varga strength
  const UDU = window.SatyaUdu;         // conditional nakshatra dashas (Ashtottari, Shodashottari)
  const KP = window.SatyaKP;           // KP sub-lords, Placidus cusps, significators
  const JAI = window.SatyaJaimini;
  const CDASHA = window.SatyaCharaDasha; // Jaimini Chara Dasha (sign-based timing)
  const SUD = window.SatyaSudarshana;     // Sudarshana Chakra (three-ring house reading)
  const RECT = window.SatyaRectify;    // birth-time rectification from dated life events
  const YEAR = window.SatyaYearAhead;
  const RET = window.SatyaReturns;   // life returns: Saturn / Jupiter / Rahu exact-degree returns
  const C = window.SatyaCharts;
  const SYN = window.SatyaSynastry;
  const CT = window.SatyaChartTypes;
  const TD = window.SatyaToday;
  const TT = window.SatyaTimeTravel; // sky at any moment, read against the natal chart
  const RF = window.SatyaRashifal;
  const CAL = window.SatyaCalendar;
  const NUM = window.SatyaNumerology;
  const NAMA = window.SatyaNamakshara; // name syllables (janma-akshara) by nakshatra pada
  const VIV = window.SatyaVivaha;  // marriage muhurta windows
  const WHEN = window.SatyaWhen;   // the When desk: personal, cited electional windows
  const PROF = window.SatyaProfiles;   // family kundlis: many charts, one active mirror
  const I18N = window.SatyaI18n;       // interface languages (English, Hindi, Odia)
  const CERT = window.SatyaCertainty;  // which techniques need the birth time
  const GRAHAN = window.SatyaGrahan;   // eclipses: global facts, local contacts, sutak
  const DAILY = window.SatyaDaily;     // daily briefing, tara bala, moon phase, life timeline
  const COMP = window.SatyaCompanion;  // Big Three, day plan, today's exact Moon contacts
  const LEARN = window.SatyaLearn;     // free learn hub
  const GL = window.SatyaGlance;       // 30-second summary, moon phase, right-now windows
  const DTL = window.SatyaDashaTimeline; // drawn dasha life-timeline
  const SHC = window.SatyaShareCard;   // shareable kundli card (SVG -> PNG)
  const GUIDE = window.SatyaAskGuide;  // ask in your own words: timing/decision router + explanation
  const ZENDOME = window.SatyaDome;     // zenith-centred sky dome, same ephemeris as the kundli
  const INTENT = window.SatyaIntent;    // deterministic question router with receipts
  const SKY = window.SatyaSky;         // factual Moon phases, horizon and rise/set
  const SKYM = window.SatyaSkyMap;     // offline all-sky chart: real stars, constellations, ecliptic
  const CALIB = window.SatyaCalibration; // Wilson/binomial/Brier grading of the ledger + sealed dossiers
  const SHARE = window.SatyaShare;    // shareable receipt images
  const PETALS = window.SatyaPetals;  // marigold burst on a saved birth
  const DP = window.SatyaDayPlanner;  // today planner (full day arc) + next-30-days outlook + .ics
  const EV = window.SatyaEvidence;    // calibrated accuracy + independent sky witness
  const DOME = window.SatyaSkyDome;   // horizon-accurate sky dome SVG
  const REMIND = window.SatyaReminders; // factual on-device reminders
  const VOICE = window.SatyaVoice;      // voice input for the Ask box
  const UPG = window.SatyaUpagrahas;  // the eleven upagrahas (shadow points)
  const SLAG = window.SatyaSpecialLagna; // Bhava/Hora/Ghati/Indu/Chandra lagnas

  const ATLAS = window.SatyaPlaces;
  const PLACES = ATLAS.CITIES.map(([name, lat, lon, zoneId, region]) => [name, lat, lon, ATLAS.STANDARD[zoneId], zoneId, region || '']);

  const DEFAULT_PROFILE = {
    name: 'Aarav',
    birthDateTime: '1996-05-14T06:35',
    place: 'Bhubaneswar',
    latitude: 20.2961,
    longitude: 85.8245,
    utcOffsetMinutes: 330,
    zoneId: 'Asia/Kolkata',
    autoDst: true,
    ayanamsa: 'Lahiri',
    birthTimeCertainty: 'Exact'
  };

  const NORTH_POS = [
    [150, 24], [75, 56], [20, 96], [20, 168], [75, 224], [150, 254],
    [225, 224], [280, 168], [280, 96], [225, 56], [225, 124], [75, 124]
  ];
  const SOUTH_POS = [
    [3, 0], [2, 0], [1, 0], [0, 0],
    [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1]
  ]; // slot 1 .. 12 as [col,row]

  const ABBR = { Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa', Rahu: 'Ra', Ketu: 'Ke' };
  const DEVA = { Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध', Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु' };
  const DEVA_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  const devaNum = n => String(n).split('').map(d => DEVA_DIGITS[Number(d)] || d).join('');
  const ordWord = n => {
    const v = Number(n), s = ['th', 'st', 'nd', 'rd'], k = v % 100;
    return v + (s[(k - 20) % 10] || s[k] || s[0]);
  };

  // Family kundlis boot: reconcile the collection with the mirror key
  // (satya.profile.v1) before anything reads a profile, so a pre-profiles
  // install migrates silently and the active kundli is the same object
  // every older reader (report, exports) already expects. Without this,
  // state.profileId would start unset and the first chip-edit would add a
  // duplicate kundli instead of updating the migrated one.
  let bootProfileId = null;
  try {
    PROF.syncFromMirror();
    bootProfileId = PROF.activeId();
  } catch (err) { bootProfileId = null; }

  /* Sign-first rashifal (1.2): the sign a visitor picks — Moon sign from a
   * chart, or Sun sign from a birthday when the Moon sign is unknown — is
   * pinned on this device so returning readers land on their sign without a
   * birth form. The pick and its basis are labelled wherever they print. */
  const RASHI_PIN_KEY = 'satya.rashiSign.v1';
  const RASHI_BASIS_KEY = 'satya.rashiBasis.v1';
  function loadPinnedSign() {
    try {
      const v = Number(localStorage.getItem(RASHI_PIN_KEY));
      return Number.isInteger(v) && v >= 0 && v < 12 ? v : null;
    } catch (err) { return null; }
  }
  function loadRashiBasis() {
    try { return localStorage.getItem(RASHI_BASIS_KEY) === 'Sun' ? 'Sun' : 'Moon'; } catch (err) { return 'Moon'; }
  }
  function saveRashiPin(sign, basis) {
    try {
      if (sign === null || sign === undefined) localStorage.removeItem(RASHI_PIN_KEY);
      else localStorage.setItem(RASHI_PIN_KEY, String(sign));
      localStorage.setItem(RASHI_BASIS_KEY, basis === 'Sun' ? 'Sun' : 'Moon');
    } catch (err) { /* private mode: the pick lasts this session */ }
  }

  const state = {
    profile: PROF.active() || L.getProfile() || DEFAULT_PROFILE,
    profileId: bootProfileId,
    todayPlace: null,      // {label, latitude, longitude, utcOffsetMinutes} — "where I am today", never uploaded
    speaking: false,
    profileFallback: null,   // set when the saved birth profile could not be used (see safeChart)
    lastVisitMs: null,       // previous visit instant, read once at boot; sizes Today's "changed since" window
    tab: 'today',
    chartStyle: 'north',
    rotate: 1,
    selectedHouse: 1,
    showDegrees: false,
    rashiBasis: loadRashiBasis(),
    plannerLens: 'all',
    outlookAll: false,
    topic: 'career',
    topicLocked: false,
    topicOverride: null,
    routing: null,
    question: '',
    questionPlan: null,
    questionParse: null,
    reading: null,
    readingAt: null,     // the instant the reading was generated for (the argument must match it)
    argument: null,      // the full evidence ledger behind state.reading
    routing: null,       // how the typed question was read, and which words did it
    topicLocked: false,  // true once you tap a topic: your explicit choice outranks a guess
    auditText: '',
    auditResult: null,
    determinismOk: null,
    varga: 'D1',
    partner: L.getPartner() || null,
    matchResult: null,
    today: null,
    currentDasha: null,
    next: null,
    rashiSign: loadPinnedSign(),
    calMonth: null,
    calDay: null,
    calendar: null,
    numerology: null,
    vivahaMonths: 3,
    vivaha: null,
    whenPurpose: 'marriage',
    whenDays: 180,
    when: null,
    whenAsked: false,
    voiceBusy: false,
    searchCtrl: null,
    synastry: null,
    derived: 'natal',
    overlayKind: 'overlay',
    yogas: null,
    sensitivity: null,
    lagnaWindow: null,
    partnerLagnaWindow: null,
    certainty: null,
    jaiminiRahu: false,
    rectifyEvents: null,
    rectifyResult: null,
    rectifySignature: null,
    bala: null,
    dashaDepth: null,
    gochar: null,
    prashna: null,
    muhuratPurpose: 'marriage',
    muhuratResult: null,
    festivals: null,
    shadbala: null,
    vimshopaka: null,
    udu: null,
    returns: null,
    varshphal: null,
    varshphalYear: null,
    skyAt: null,
    sky: null,
    labAt: null,
    lab: null,
    atlas: null,           // cached Sky Atlas model (all-sky chart) for the current instant/place
    atlasShow: { figures: true, grid: true, ecliptic: true, labels: true },
    calibration: null,     // cached Calibration Lab report, keyed to the ledger seal
    ledgerFilter: 'all',
    relType: 'marriage',
    learnQuery: '',
    learnCat: 'all',
    checkinMood: null,
    checkinNote: null,
    namaName: '',
    namaResult: null,
    rashifalOutlook: null,
    askGuide: null,          // last "understand my question" routing result
    askGuideText: '',        // the exact text that result was computed from
    topicManual: false,      // user tapped a topic chip after routing (override wins)
    daily: null,
    companion: null,
    listening: false,
    voiceCtrl: null,
    domeOverlay: true,
    witnessText: '',
    witnessResult: null,
    intentionDraft: { action: '', evidence: '', reviewDate: '' },
    savedIntentionId: null
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  /** Inline SVG icons share the local sprite in index.html; no icon font or network. */
  function icon(name, extraClass) {
    return `<svg class="icon ${extraClass || ''}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${esc(name)}"></use></svg>`;
  }
  function profileKey(p) {
    return JSON.stringify([p.birthDateTime, p.latitude, p.longitude, p.utcOffsetMinutes, p.ayanamsa]);
  }

  /* -------- "Where I am today" (current place for the daily sky) --------
   * The panchang is a fact about a *place*, and the birth place stops being
   * that place the moment the user travels. Incumbents solve this by asking
   * for GPS every day; Satya asks once, only when tapped, keeps the
   * coordinates in the same on-device storage as everything else, and
   * sends them nowhere (there is no network path to send them on). The
   * birth profile is never touched: this only re-aims the Today screen. */
  const TODAY_PLACE_KEY = 'satya.todayPlace.v1';
  function loadTodayPlace() {
    try {
      const raw = localStorage.getItem(TODAY_PLACE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (p && Number.isFinite(Number(p.latitude)) && Math.abs(Number(p.latitude)) <= 90
        && Number.isFinite(Number(p.longitude)) && Math.abs(Number(p.longitude)) <= 180
        && Number.isFinite(Number(p.utcOffsetMinutes)) && Math.abs(Number(p.utcOffsetMinutes)) <= 840) return p;
    } catch (err) { /* fall through */ }
    return null;
  }
  function invalidateTodayViews() {
    // These cards mix birth-chart facts with the effective place's civil day.
    // Clear the whole group when either the person or the place changes so a
    // cached card cannot keep the previous person's name or previous city's
    // sunrise, offset, or Rahu Kaal.
    state.today = null; state.calendar = null; state.daily = null;
    state.panchang = null; state.planner = null; state.outlookCache = null;
    state.glance = null; state.companion = null;
  }
  function saveTodayPlace(p) {
    state.todayPlace = p;
    try { localStorage.setItem(TODAY_PLACE_KEY, JSON.stringify(p)); } catch (err) { /* private mode */ }
    invalidateTodayViews();
  }
  function clearTodayPlace() {
    state.todayPlace = null;
    try { localStorage.removeItem(TODAY_PLACE_KEY); } catch (err) { /* already gone */ }
    invalidateTodayViews();
  }
  /** Coordinates the Today screen is measured at: current place if set, else the birth place. */
  function todayCoords() {
    const tp = state.todayPlace;
    if (tp) return { latitude: Number(tp.latitude), longitude: Number(tp.longitude), utcOffsetMinutes: Number(tp.utcOffsetMinutes) || 0, label: tp.label || 'Current place', fromBirth: false };
    const p = state.profile;
    return { latitude: Number(p.latitude), longitude: Number(p.longitude), utcOffsetMinutes: Number(p.utcOffsetMinutes) || 0, label: p.place || 'Birth place', fromBirth: true };
  }
  function todayPlaceKey() {
    const c = todayCoords();
    return [c.latitude, c.longitude, c.utcOffsetMinutes].join('|');
  }
  function todayOffset() { return todayCoords().utcOffsetMinutes; }

  /** A natal chart with only its display/profile place re-aimed for Today.
   * Birth longitudes and houses stay untouched; the civil date, sunrise and
   * greeting come from the effective place. Current state.profile wins over
   * chart.profile so a name/place-only edit cannot leave stale metadata in the
   * memoised chart. */
  function chartAtTodayPlace(c) {
    const coords = todayCoords();
    return Object.assign({}, c, {
      profile: Object.assign({}, c.profile || {}, state.profile, {
        latitude: coords.latitude,
        longitude: coords.longitude,
        utcOffsetMinutes: coords.utcOffsetMinutes,
        place: coords.label,
        zoneId: coords.fromBirth ? (state.profile.zoneId || '') : '',
        autoDst: coords.fromBirth ? state.profile.autoDst : false
      })
    });
  }

  /** Cache key for cards whose output includes the effective place's label or
   * the active profile's display name. Computation caches can still use the
   * smaller profileKey; these view caches must not reuse stale labels. */
  function todayViewKey() {
    return JSON.stringify([
      profileKey(state.profile), localToday(), todayPlaceKey(),
      state.profile.name || '', state.profile.place || '', todayCoords().label || ''
    ]);
  }
  state.todayPlace = loadTodayPlace();

  /** The local civil date at the effective place's offset — the date the sky is computed for. */
  function localToday() {
    return TD.localDate(Date.now(), todayOffset());
  }

  /** A reading plan becomes due on its own review date, independently of claims. */
  function dueIntentions() {
    const today = localToday();
    return L.getIntentions().filter(item => item.status === 'pending' && item.reviewDate && item.reviewDate <= today);
  }

  function defaultIntentionDraft(reading) {
    const today = localToday();
    const start = Date.parse(today + 'T00:00:00Z');
    const windowEnd = reading && reading.window ? Date.parse(reading.window.end + 'T00:00:00Z') : NaN;
    const suggested = isFinite(windowEnd) && windowEnd >= start && windowEnd < start + 30 * 86400000
      ? windowEnd : start + 30 * 86400000;
    return { action: '', evidence: '', reviewDate: new Date(suggested).toISOString().slice(0, 10) };
  }

  /** A card that could not be computed says why, rather than silently vanishing. */
  function computeError(title, err) {
    const reason = err && err.message ? err.message : String(err || 'unknown error');
    return `<div class="card">
      <div class="card-head"><h2>${esc(title)}</h2><span class="pill danger">not computed</span></div>
      <p class="small muted">This card could not be computed from the current profile. No value is shown rather than a guessed one.</p>
      <p class="tiny muted">Reason: <code>${esc(reason)}</code></p>
    </div>`;
  }

  /** Yogas for the current chart, computed once per profile. */
  function yogaData(c) {
    const key = profileKey(state.profile) + '|' + (state.profile.birthTimeCertainty || 'Exact');
    if (!state.yogas || state.yogas.key !== key) {
      // every house rule is re-tested against the Lagnas the birth time allows,
      // so a dosha that only some of them form is never printed as a fact
      state.yogas = { key, data: YOGA.detectWithWindow(c, G, lagnaWindowFor(state.profile).signs) };
    }
    return state.yogas.data;
  }

  /** This year's festival calendar for the profile's place, computed once per year. */
  function festivalsThisYear() {
    const opts = { latitude: state.profile.latitude, longitude: state.profile.longitude, utcOffsetMinutes: state.profile.utcOffsetMinutes, ayanamsa: state.profile.ayanamsa };
    const key = JSON.stringify(opts) + '|' + todayLocal().slice(0, 4);
    if (!state.festivals || state.festivals.key !== key) {
      const year = Number(todayLocal().slice(0, 4));
      state.festivals = {
        key,
        year: FEST.festivalsForYear(year, opts),
        upcoming: FEST.upcoming(todayLocal(), opts, 6)
      };
    }
    return state.festivals;
  }

  /**
   * Eclipses for the next two years at the profile's place: local contacts,
   * sutak and where each falls in the natal chart. About nine eclipses, each
   * with its own contact search, so it is computed once per profile per day
   * (Today and More both read it).
   */
  function grahanData(c) {
    const p = state.profile;
    const w = grahanPlace();
    const key = [profileKey(p), w.latitude, w.longitude, w.zoneId, localToday()].join('|');
    if (!state.grahan || state.grahan.key !== key) {
      let value = null, error = null;
      try {
        // from yesterday, so an eclipse that is under way today stays listed
        const fromMs = Date.parse(localToday() + 'T00:00:00Z') - 86400000;
        value = GRAHAN.forPlace({ fromMs, months: 24, latitude: w.latitude, longitude: w.longitude, ayanamsa: p.ayanamsa, chart: c });
      } catch (err) { error = err; }
      state.grahan = { key, value, error };
    }
    return state.grahan.value;
  }

  /** Shadbala for the current chart, computed once per profile. */
  function shadbalaData(c) {
    const key = profileKey(state.profile);
    if (!state.shadbala || state.shadbala.key !== key) {
      state.shadbala = { key, data: SHAD.compute(c) };
    }
    return state.shadbala.data;
  }

  /** Vimshopaka (twenty-point varga strength), computed once per profile. */
  function vimshopakaData(c) {
    const key = profileKey(state.profile);
    if (!state.vimshopaka || state.vimshopaka.key !== key) {
      state.vimshopaka = { key, data: VIMP.score(c) };
    }
    return state.vimshopaka.data;
  }

  /** Life returns for this chart, computed once per profile (~a second of
   *  ephemeris work for a century of slow-graha passes, then cached). */
  function returnsData(c) {
    const key = profileKey(state.profile);
    if (!state.returns || state.returns.key !== key) {
      state.returns = { key, data: RET.returns(c, { now: Date.now() }) };
    }
    return state.returns.data;
  }

  /** Exact transit contacts for the coming year, computed once per day. */
  function yearAheadData(c) {
    const key = profileKey(state.profile) + '|' + todayLocal();
    if (!state.yearAhead || state.yearAhead.key !== key) {
      state.yearAhead = { key, data: YEAR.contacts(c, { from: Date.now(), months: 12 }) };
    }
    return state.yearAhead.data;
  }

  /** KP layer (cusps, sub-lords, significators, ruling planets). */
  function kpData(c) {
    const key = profileKey(state.profile);
    const stamp = new Date().toISOString().slice(0, 13);   // ruling planets are for the hour
    if (!state.kp || state.kp.key !== key || state.kp.stamp !== stamp) {
      state.kp = { key, stamp, data: KP.analyse(c) };
    }
    return state.kp.data;
  }

  /** Conditional nakshatra dashas, computed once per profile. */
  function uduData(c) {
    const key = profileKey(state.profile);
    if (!state.udu || state.udu.key !== key) {
      state.udu = { key, data: UDU.compute(c, Date.now()) };
    }
    return state.udu.data;
  }

  /** Today's full panchang at the effective place (current place when set),
   * using that place's civil date rather than the device's UTC date. */
  function panchangToday() {
    const coords = todayCoords();
    const date = localToday();
    const key = [date, coords.latitude, coords.longitude, coords.utcOffsetMinutes, state.profile.ayanamsa, coords.label].join('|');
    if (!state.panchang || state.panchang.key !== key) {
      state.panchang = { key, data: PAN.panchangDay(date, coords.latitude, coords.longitude, coords.utcOffsetMinutes, state.profile.ayanamsa, Date.now()) };
    }
    return state.panchang.data;
  }

  /**
   * Today's Durmuhurta, Bhadra, Varjyam and Amrit Kaal, cached per day and place.
   * Separate from `panchangToday` on purpose: these windows cost about a dozen
   * ephemeris bisections, so they are computed once for the one day on screen
   * and never inside a calendar loop.
   */
  function dayWindowsToday() {
    const key = [todayLocal(), state.profile.latitude, state.profile.longitude,
      state.profile.utcOffsetMinutes, state.profile.ayanamsa].join('|');
    if (!state.dayWins || state.dayWins.key !== key) {
      let data = null;
      try {
        data = PAN.dayWindows(todayLocal(), state.profile.latitude, state.profile.longitude,
          state.profile.utcOffsetMinutes, state.profile.ayanamsa, Date.now(), panchangToday());
      } catch (err) { data = null; }
      state.dayWins = { key, data };
    }
    return state.dayWins.data;
  }

  /**
   * One window, as plain text. A window is printed against the day it mostly
   * occupies, so one that opened yesterday reads "until 01:14 (began 23:31
   * yesterday)" and one that runs past midnight gets a +1 — a panchang that
   * prints "23:31–01:14" without saying which day it started misleads.
   */
  function describeWindow(w) {
    let t;
    if (w.fromPreviousDay) t = 'until ' + w.end + ' (began ' + w.start + ' yesterday)';
    else t = w.start + '\u2013' + w.end + (w.intoNextDay || w.crossesMidnight ? ' +1' : '');
    if (w.kind === 'durmuhurta') return t + ' \u00b7 ' + (w.night ? 'night ' : '') + w.slot + '/15 ' + w.deity;
    if (w.kind === 'bhadra') return t + ' \u00b7 Vishti';
    return t + ' \u00b7 ' + w.nakshatra;
  }
  function windowsText(list, empty) {
    if (!list || !list.length) return empty || 'none today';
    return list.map(describeWindow).join('  \u00b7  ');
  }

  /** Transits for the current chart, cached per day. */
  function gocharNow(c) {
    const key = profileKey(state.profile) + '|' + Math.floor(Date.now() / 86400000);
    if (!state.gochar || state.gochar.key !== key) {
      state.gochar = { key, data: GOCH.transits(c, Date.now()) };
    }
    return state.gochar.data;
  }

  /** Annual (Varshphal) chart for a chosen year number. */
  function varshphalFor(c, yearNumber) {
    const key = profileKey(state.profile) + '|' + yearNumber;
    if (!state.varshphal || state.varshphal.key !== key) {
      state.varshphal = { key, data: GOCH.varshphal(c, yearNumber, state.profile) };
    }
    return state.varshphal.data;
  }

  /** Sarvashtakavarga for the current chart, computed once per profile. */
  function balaData(c) {
    const key = profileKey(state.profile);
    if (!state.bala || state.bala.key !== key) {
      state.bala = { key, data: BAL.sarvashtakavarga(c) };
    }
    return state.bala.data;
  }

  /** Five-level Vimshottari + Yogini for the current profile, cached. */
  function dashaData() {
    const key = profileKey(state.profile);
    if (!state.dashaDepth || state.dashaDepth.key !== key) {
      const now = Date.now();
      state.dashaDepth = {
        key,
        data: {
          vimsottari: DSH.vimshottariAt(state.profile, now),
          yogini: DSH.yogini(state.profile, now),
          upcoming: DSH.upcoming(state.profile, 'pratyantar', now, 3)
        }
      };
    }
    return state.dashaDepth.data;
  }

  /** The hero only needs the running period; cache it for the hour, not every click. */
  function currentDashaData() {
    const key = profileKey(state.profile) + '|' + Math.floor(Date.now() / 3600000);
    if (!state.currentDasha || state.currentDasha.key !== key) {
      state.currentDasha = { key, data: DSH.vimshottariAt(state.profile, Date.now()) };
    }
    return state.currentDasha.data;
  }

  /** A ledger claim is due when its check date or classical window has passed. */
  function isDueEntry(e, today) {
    return L.isDue(e, today || todayLocal());
  }
  function dueEntries() {
    return L.getEntries().filter(e => isDueEntry(e));
  }

  function fmtDateMs(ms) {
    return new Date(ms).toISOString().slice(0, 10);
  }

  /** Elapsed share of a dasha period at `atMs`, clamped to 0–100%. */
  function periodProgress(node, atMs) {
    const at = isFinite(atMs) ? atMs : Date.now();
    if (!node || !isFinite(node.start) || !isFinite(node.end) || node.end <= node.start) {
      return { percent: 0, daysRemaining: null, beforeStart: false };
    }
    const percent = Math.max(0, Math.min(100, (at - node.start) / (node.end - node.start) * 100));
    return {
      percent: Math.round(percent * 10) / 10,
      daysRemaining: Math.max(0, Math.ceil((node.end - at) / 86400000)),
      beforeStart: at < node.start
    };
  }

  function fmtCountdown(minutes) {
    if (!isFinite(minutes) || minutes == null) return '—';
    const m = Math.max(0, Math.round(minutes));
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60);
    const rest = m % 60;
    return rest ? `${h}h ${String(rest).padStart(2, '0')}m` : `${h}h`;
  }

  /** Birth-time sensitivity, computed once per profile (it rebuilds ~40 charts). */
  function sensitivityData() {
    const key = profileKey(state.profile);
    if (!state.sensitivity || state.sensitivity.key !== key) {
      state.sensitivity = { key, data: SENS.analyse(state.profile) };
    }
    return state.sensitivity.data;
  }

  /**
   * Candidate Lagna signs a profile's own birth-time confidence admits to.
   * Keyed on the profile *including* its certainty field, because changing
   * "Exact" to "Unknown" changes the answer even when the sky does not.
   */
  function lagnaWindowFor(profile) {
    const key = profileKey(profile) + '|' + (profile.birthTimeCertainty || 'Exact');
    if (!state.lagnaWindow || state.lagnaWindow.key !== key) {
      state.lagnaWindow = { key, data: SENS.lagnaWindow(profile) };
    }
    return state.lagnaWindow.data;
  }

  /** The same, for the partner's profile (never memoised onto the user's). */
  function partnerLagnaWindow(profile) {
    const key = profileKey(profile) + '|' + (profile.birthTimeCertainty || 'Exact');
    if (!state.partnerLagnaWindow || state.partnerLagnaWindow.key !== key) {
      state.partnerLagnaWindow = { key, data: SENS.lagnaWindow(profile) };
    }
    return state.partnerLagnaWindow.data;
  }

  /**
   * Drop every result that was computed from the chart that is about to be
   * thrown away. Kept as one function rather than inline resets so a new
   * submit-time card cannot silently forget to clear itself.
   *
   * The memoised getters (yogas, shadbala, KP, dasha…) key themselves on
   * profileKey and re-derive on their own; these four are bare state set by a
   * form or a button, so nothing else would notice the chart changing.
   */
  function invalidateChartDerived() {
    // This is also used by backup import and wipe, which replace the active
    // profile without going through activateProfile(). Clear the chart and
    // Today views here as well: profileKey deliberately excludes display
    // metadata such as name, place and birth-time certainty.
    invalidateTodayViews();
    chartCache = null;
    lastGood = null;
    state.reading = null;
    state.readingAt = null;
    state.routing = null;
    state.determinismOk = null;
    state.auditResult = null;
    state.matchResult = null;   // ashtakoota of the OLD chart × partner
    state.muhuratResult = null; // windows searched for the OLD place
    state.returns = null;       // return dates belong to the OLD natal degrees
    state.prashna = null;       // cast at the OLD place
    state.when = null;          // windows ranked for the OLD chart's janma tara and dasha
    state.whenAsked = false;
    state.labAt = null;         // a chosen local moment belongs to the old place
    state.lab = null;
    state.companion = null;     // Big Three / day plan / Moon contacts of the OLD chart
    state.rotate = 1;
    state.selectedHouse = 1;
  }

  /**
   * Which of the app's techniques survive this profile's birth-time confidence,
   * measured by re-running each one across the open Lagnas. Always measured on
   * the NATAL chart — the registry describes this person's birth data, so a
   * derived chart (solar return, varga) must never be what it samples.
   */
  function certaintyData() {
    const key = profileKey(state.profile) + '|' + (state.profile.birthTimeCertainty || 'Exact');
    if (!state.certainty || state.certainty.key !== key) {
      state.certainty = { key, data: CERT.status(safeChart(), state.profile) };
    }
    return state.certainty.data;
  }

  /** The standard "this card needs a birth time" block, in the card's own voice. */
  function certaintyNotice(techniqueId) {
    const g = CERT.gate(certaintyData(), techniqueId);
    if (!g.blocked && !g.caution) return '';
    return `<div class="notice${g.blocked ? ' hold' : ''}">
        ${g.blocked ? `<strong>${esc(g.title)}.</strong> ${esc(g.note)}` : `<strong>Read with the birth time in mind.</strong> ${esc(g.note)}`}
      </div>`;
  }

  /** Chart for rendering: falls back to the last good chart if the profile is invalid. */
  let lastGood = null;
  let chartCache = null; // { key, chart } — safeChart() is called many times per render
  let deferredInstall = null; // PWA install prompt, captured when the browser offers it
  /**
   * The chart to draw: D1 itself, or a divisional chart rendered through the
   * same renderer (varga houses already carry sign/lord/planets).
   */
  function displayChart(c) {
    if (!state.varga || state.varga === 'D1') return { view: c, varga: null };
    const v = G.vargaChart(c, state.varga);
    // The renderer needs the selected division's ascendant as well as its
    // houses and grahas. Leaving the natal ascendant/longitudes in place made
    // sign-fixed layouts mark the wrong Lagna and made the wheel emit NaN.
    const view = Object.assign({}, c, {
      houses: v.houses,
      planets: v.planets,
      byName: v.byName,
      ascendant: v.ascendant,
      ascendantSign: v.ascendantSign,
      ascendantSignName: v.ascendantSignName,
      ascendantDegreeInSign: v.ascendantDegreeInSign
    });
    return { view, varga: v };
  }

  /** "Asia/Kolkata · UTC+05:30 · IST" for the sheet hint. */
  function zoneLabel(zoneId, localDateTime) {
    if (!zoneId) return 'No time zone known — enter the offset by hand.';
    let offset = ATLAS.STANDARD[zoneId];
    try { offset = ATLAS.offsetForLocal(zoneId, localDateTime || '2000-01-01T12:00'); } catch (err) { /* keep standard */ }
    const sign = offset < 0 ? '-' : '+';
    const abs = Math.abs(offset);
    const dst = offset !== ATLAS.STANDARD[zoneId];
    return `${zoneId} · UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}${dst ? ' · daylight saving applied' : ''}`;
  }

  function safeChart() {
    // A render calls this from many cards, and buildChart recomputes the
    // planets plus 120 years of dasha every time. Memoize on the profile
    // fields that actually enter the calculation (profileKey); name/place
    // changes rebuild nothing because they change nothing.
    const key = profileKey(state.profile);
    if (chartCache && chartCache.key === key) return chartCache.chart;
    try {
      lastGood = E.buildChart(state.profile);
      chartCache = { key, chart: lastGood };
      return lastGood;
    } catch (err) {
      if (chartCache) return chartCache.chart;
      if (lastGood) return lastGood;
      // The saved profile could not be used. Show the sample chart, but say so on
      // every screen: a stranger's chart must never look like the user's own.
      // The saved profile is left in storage so it can be corrected, not erased.
      state.profile = Object.assign({}, DEFAULT_PROFILE);
      state.profileFallback = { reason: err && err.message ? err.message : 'unreadable profile' };
      lastGood = E.buildChart(state.profile);
      chartCache = { key: profileKey(state.profile), chart: lastGood };
      return lastGood;
    }
  }

  /** First-run welcome: shown until a profile is saved or the sample is accepted. */
  function welcomed() {
    try { return localStorage.getItem('satya.welcomed.v1') === '1'; } catch (err) { return true; }
  }
  function markWelcomed() {
    try { localStorage.setItem('satya.welcomed.v1', '1'); } catch (err) { /* private mode: hide for this visit only */ }
  }
  function needsOnboarding() { return !L.getProfile() && !welcomed(); }

  /** Hand-drawn empty-state art: flat strokes, no ids, safe to repeat. */
  function emptyArt(kind) {
    if (kind === 'ask') {
      return `<svg class="empty-art" viewBox="0 0 96 96" width="84" height="84" role="img" aria-label="An eight-pointed star, the spark of a question">
        <circle cx="48" cy="48" r="37" fill="none" stroke="#E4B04A" stroke-width="2" opacity=".35"/>
        <path d="M48 14l7.2 19.6L74.8 40.8l-19.6 7.2L48 67.6l-7.2-19.6L21.2 40.8l19.6-7.2L48 14Z" fill="none" stroke="#F6CE78" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="48" cy="48" r="5.5" fill="none" stroke="#E4B04A" stroke-width="2"/>
      </svg>`;
    }
    if (kind === 'match') {
      return `<svg class="empty-art" viewBox="0 0 96 96" width="84" height="84" role="img" aria-label="Two interlocked rings">
        <circle cx="36" cy="48" r="21" fill="none" stroke="#E4B04A" stroke-width="2.6" opacity=".9"/>
        <circle cx="60" cy="48" r="21" fill="none" stroke="#F6CE78" stroke-width="2.6" opacity=".9"/>
      </svg>`;
    }
    return `<svg class="empty-art" viewBox="0 0 96 96" width="84" height="84" role="img" aria-label="A blank receipt with a wax seal, waiting for its first entry">
      <path d="M29 10h38v61.5l-6.3-4.7-6.4 4.7-6.3-4.7-6.4 4.7-6.3-4.7-6.3 4.7V10Z" fill="none" stroke="#E4B04A" stroke-width="2.4" stroke-linejoin="round" opacity=".9"/>
      <path d="M39 30h18M39 41h18M39 52h11" stroke="#E4B04A" stroke-width="2" stroke-linecap="round" opacity=".6"/>
      <circle cx="67" cy="67" r="13.5" fill="none" stroke="#F6CE78" stroke-width="2.4"/>
      <path d="M61.2 67l4 4 7.4-8.6" fill="none" stroke="#F6CE78" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  /** Sticky jump-to-section chips for the long screens (Today, More). */
  function jumpBar(items) {
    return `<div class="jump-bar" role="navigation" aria-label="Jump to a section on this screen">` +
      items.map(([id, label]) => `<button class="btn sm ghost jump-chip" type="button" data-action="jump" data-value="${esc(id)}">${esc(label)}</button>`).join('') +
      `</div>`;
  }
  /** Calendar date on this device right now — the Panchang is "today", not "today at the birth place". */
  function todayLocal() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2400);
  }
  /** Subtle haptic tick — silently absent where the platform forbids vibration. */
  function haptic(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (err) { /* not permitted here */ }
  }
  const WEEK_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /** "2027-01-02" → "2 January 2027" — a civil date has no zone to lose. */
  function longDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? `${Number(m[3])} ${WEEK_MONTHS[Number(m[2]) - 1]} ${m[1]}` : String(iso || '');
  }
  const GREETINGS = [
    { from: 4, to: 11, deva: '\u0936\u0941\u092D \u092A\u094D\u0930\u092D\u093E\u0924', en: 'Good morning' },
    { from: 12, to: 16, deva: '\u0928\u092E\u0938\u094D\u0915\u093E\u0930', en: 'Good afternoon' },
    { from: 17, to: 20, deva: '\u0936\u0941\u092D \u0938\u0902\u0927\u094D\u092F\u093E', en: 'Good evening' }
  ];
  function greetingFor(hour) {
    return GREETINGS.find(g => hour >= g.from && hour <= g.to) || { deva: '\u0936\u0941\u092D \u0930\u093E\u0924\u094D\u0930\u093F', en: 'Good night' };
  }
  /** Share the Today receipt: sheet with the PNG attached, PNG download, or clipboard text. */
  function shareReceipt(model, filename) {
    if (!SHARE || !model) { toast('Sharing is not available here'); return; }
    haptic(10);
    SHARE.share(model, filename).then(outcome => {
      if (outcome === 'shared') toast('Receipt shared');
      else if (outcome === 'downloaded') toast('Receipt saved as PNG');
      else if (outcome === 'copied') toast('Share not supported — receipt text copied');
      else if (outcome === 'dismissed') { /* the sheet was dismissed; nothing was shared */ }
      else toast('Sharing is not available in this browser');
    }).catch(() => toast('Sharing is not available in this browser'));
  }
  function welcomeOverlay() { return document.getElementById('welcomeOverlay'); }
  function showWelcome() {
    const overlay = welcomeOverlay();
    if (!overlay) return;
    overlay.classList.remove('hidden');
    const cta = overlay.querySelector('[data-action="welcome-create"]');
    if (cta && cta.focus) cta.focus({ preventScroll: true });
  }
  function dismissWelcome() {
    const overlay = welcomeOverlay();
    if (overlay) overlay.classList.add('hidden');
  }
  /** Copy text to the clipboard with a graceful fallback for older WebViews. */
  function copyText(text, okMessage) {
    const done = () => toast(okMessage || 'Copied');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => legacyCopy(text, done));
      return;
    }
    legacyCopy(text, done);
  }

  function legacyCopy(text, done) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      done();
    } catch (err) {
      toast('Copy is not available in this browser');
    }
  }

  let sheetReturnFocus = null;

  function focusables(root) {
    // no layout queries here: the sheet only ever contains controls that are shown
    return Array.from(root.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
  }

  function openSheet(html) {
    const sh = document.getElementById('sheet');
    sheetReturnFocus = document.activeElement;
    sh.innerHTML = `<div class="sheet-inner">${html}</div>`;
    sh.classList.remove('hidden');
    const first = focusables(sh)[0];
    if (first) first.focus({ preventScroll: true });
  }
  function closeSheet() {
    const sh = document.getElementById('sheet');
    if (sh.classList.contains('hidden')) return;
    sh.classList.add('hidden');
    sh.innerHTML = '';
    if (sheetReturnFocus && sheetReturnFocus.focus) sheetReturnFocus.focus({ preventScroll: true });
    sheetReturnFocus = null;
  }

  /** Keep Tab inside an open dialog: the rest of the page is inert to the keyboard. */
  function trapSheetFocus(ev) {
    if (ev.key !== 'Tab') return;
    const sh = document.getElementById('sheet');
    if (sh.classList.contains('hidden')) return;
    const items = focusables(sh);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }

  /* ---------------- Chart rendering ---------------- */
  // Four regional layouts. North is house-fixed, so tapping a house rotates it
  // into the first position; the other three are sign-fixed, so the signs stay
  // where the reader expects them and the ascendant is marked instead.
  function chartSvg(c, opt) {
    const o = opt || {};
    const style = o.style || state.chartStyle;
    const degrees = o.degrees === undefined ? state.showDegrees : o.degrees;
    const rotate = o.rotate === undefined ? state.rotate : o.rotate;
    const interactive = o.interactive !== false;
    const selected = interactive ? state.selectedHouse : (o.selected || null);
    const ascLon = c.ascendant;
    const houseOfSign = sign => ((sign - c.ascendantSign) % 12 + 12) % 12 + 1;
    const planetsInSign = sign => Object.values(c.byName).filter(p => p.sign === sign);
    // Interactive houses are real controls: focusable, labelled, Enter/Space activated
    // (the keydown handler mirrors the click). Static charts stay plain groups.
    const act = h => {
      if (!interactive) return 'data-house="' + h + '"';
      const sign = ((c.ascendantSign + h - 1) % 12 + 12) % 12;
      const names = planetsInSign(sign).map(p => p.name).join(', ');
      const label = 'House ' + h + ', ' + E.SIGNS[sign].name + (names ? ', ' + names : ', empty — tap to inspect its lord');
      return 'data-action="select-house" data-house="' + h + '" tabindex="0" role="button" aria-label="' + esc(label) + '"';
    };
    const planetText = p => ABBR[p.name] + (degrees ? ' ' + Math.floor(p.degreeInSign) : '') + (p.retrograde ? '\u211e' : '');
    const cellLabel = sign => {
      const ps = planetsInSign(sign);
      const lines = ps.map(planetText);
      const shown = lines.slice(0, 4);
      return { text: shown.length ? shown.join(' ') : '\u2014', extra: lines.length - shown.length, count: lines.length };
    };
    const house = houseOfSign;

    if (style === 'east') {
      const S = 306;
      const cells = C.eastCells(S);
      let body = `<rect x="3" y="3" width="${S - 6}" height="${S - 6}" rx="4" fill="rgba(255,252,244,.55)" stroke="rgba(58,22,8,.55)"/>`;
      for (const cell of cells) {
        const h = house(cell.sign);
        const lab = cellLabel(cell.sign);
        const lagna = cell.sign === c.ascendantSign;
        const sel = selected !== null && h === selected;
        body += `<g class="chart-house${sel ? ' sel' : ''}" ${act(h)}>
          <path class="house-bg${lagna ? ' lagna-cell' : ''}" d="${cell.path}" stroke="rgba(140,45,34,.5)"/>
          <text class="house-num" x="${cell.cx.toFixed(1)}" y="${(cell.cy - 9).toFixed(1)}" text-anchor="middle">${devaNum(h)} \u00b7 ${E.SIGNS[cell.sign].short}${lagna ? ' \u0932' : ''}</text>
          <text class="house-planet" x="${cell.cx.toFixed(1)}" y="${(cell.cy + 8).toFixed(1)}" text-anchor="middle" font-size="8.4">${esc(lab.text)}</text>
        </g>`;
      }
      const mid = S / 2;
      body += `<rect x="${S / 3}" y="${S / 3}" width="${S / 3}" height="${S / 3}" fill="none" stroke="rgba(140,45,34,.5)"/>
        <text class="house-sign" x="${mid}" y="${mid - 6}" text-anchor="middle">\u0965 \u0932\u0917\u094d\u0928 \u0965</text>
        <text class="house-num" x="${mid}" y="${mid + 10}" text-anchor="middle">${esc(c.ascendantSignName)}</text>
        <text class="house-planet" x="${mid}" y="${mid + 24}" text-anchor="middle" font-size="7.5">${c.ascendantDegreeInSign.toFixed(2)}\u00b0</text>`;
      return `<svg viewBox="0 0 ${S} ${S}" role="img" aria-label="East Indian style birth chart: signs fixed, Aries top centre, anticlockwise">${body}</svg>`;
    }

    if (style === 'wheel') {
      const geo = C.wheelGeometry(340);
      const { cx, cy, rOuter, rRing, rGlyph, rAspect } = geo;
      let body = '';
      for (let sign = 0; sign < 12; sign++) {
        const h = house(sign);
        const lagna = sign === c.ascendantSign;
        const sel = selected !== null && h === selected;
        body += `<g class="chart-house${sel ? ' sel' : ''}" ${act(h)}>
          <path class="house-bg${lagna ? ' lagna-cell' : ''}" d="${C.wheelSector(sign * 30, sign * 30 + 30, rRing, rOuter, ascLon, geo)}" fill="${sign % 2 ? 'rgba(255,252,244,.42)' : 'rgba(255,244,224,.62)'}" stroke="rgba(140,45,34,.45)"/>
        </g>`;
        const lab = C.wheelPoint(sign * 30 + 15, ascLon, (rRing + rOuter) / 2 - 1, geo);
        const num = C.wheelPoint(sign * 30 + 4, ascLon, rRing - 9, geo);
        body += `<text class="house-num" x="${lab.x.toFixed(1)}" y="${(lab.y + 3).toFixed(1)}" text-anchor="middle" font-size="8">${E.SIGNS[sign].short}</text>
          <text class="house-sign" x="${num.x.toFixed(1)}" y="${(num.y + 3).toFixed(1)}" text-anchor="middle" font-size="8.5">${devaNum(h)}</text>`;
      }
      // aspects first, so glyphs sit on top of them
      const rows = Object.values(c.byName).map(p => ({ name: p.name, longitude: p.longitude }));
      for (const asp of C.aspects(rows)) {
        const a = C.wheelPoint(rows.find(p => p.name === asp.a).longitude, ascLon, rAspect, geo);
        const b = C.wheelPoint(rows.find(p => p.name === asp.b).longitude, ascLon, rAspect, geo);
        body += `<line class="aspect aspect-${asp.key}" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}"/>`;
      }
      body += `<circle cx="${cx}" cy="${cy}" r="${rRing}" fill="none" stroke="rgba(140,45,34,.4)"/>
        <circle cx="${cx}" cy="${cy}" r="${rAspect - 10}" fill="none" stroke="rgba(140,45,34,.16)" stroke-dasharray="2 4"/>`;
      // grahas, nudged inward when two share a degree, so nothing overlaps
      const placed = Object.values(c.byName).slice().sort((a, b) => a.longitude - b.longitude);
      let lastLon = null, ring = 0;
      for (const p of placed) {
        const gap = lastLon === null ? 99 : ((p.longitude - lastLon + 360) % 360);
        ring = gap < 8 ? (ring + 1) % 2 : 0;
        lastLon = p.longitude;
        const radius = rGlyph - ring * 17;
        const pt = C.wheelPoint(p.longitude, ascLon, radius, geo);
        const h = house(p.sign);
        body += `<g class="chart-house${h === selected ? ' sel' : ''}" ${act(h)}>
          <circle class="house-bg" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="11"/>
          <text class="house-planet" x="${pt.x.toFixed(1)}" y="${(pt.y + 2.6).toFixed(1)}" text-anchor="middle" font-size="7.6">${planetText(p)}</text>
        </g>`;
      }
      // ascendant marker on the left horizon
      const ascOut = C.wheelPoint(ascLon, ascLon, rOuter, geo);
      const ascIn = C.wheelPoint(ascLon, ascLon, rRing, geo);
      body += `<line x1="${ascOut.x.toFixed(1)}" y1="${ascOut.y.toFixed(1)}" x2="${ascIn.x.toFixed(1)}" y2="${ascIn.y.toFixed(1)}" stroke="rgba(214,164,74,.95)" stroke-width="2.2"/>
        <text class="house-sign" x="${(ascOut.x - 6).toFixed(1)}" y="${(ascOut.y - 6).toFixed(1)}" text-anchor="start" font-size="8">\u0932 ${c.ascendantDegreeInSign.toFixed(1)}\u00b0</text>`;
      return `<svg viewBox="0 0 ${geo.size} ${geo.size}" role="img" aria-label="Sidereal wheel chart with the ascendant on the left and major aspects drawn">${body}</svg>`;
    }

    if (style === 'south') {
      // signs are fixed: Pisces top-left, then Aries, Taurus, Gemini across the
      // top row and clockwise. Tapping a cell still selects its house.
      const S = 304;
      const cells = C.southCells(S);
      let body = `<rect x="2" y="2" width="${S - 4}" height="${S - 4}" rx="4" fill="rgba(255,252,244,.55)" stroke="rgba(58,22,8,.55)"/>
        <rect x="6" y="6" width="${S - 12}" height="${S - 12}" rx="3" fill="none" stroke="rgba(140,45,34,.32)"/>`;
      for (const cell of cells) {
        const h = house(cell.sign);
        const lab = cellLabel(cell.sign);
        const lagna = cell.sign === c.ascendantSign;
        const sel = selected !== null && h === selected;
        body += `<g class="chart-house${sel ? ' sel' : ''}" ${act(h)}>
          <rect class="house-bg${lagna ? ' lagna-cell' : ''}" x="${cell.x + 1}" y="${cell.y + 1}" width="${cell.w - 2}" height="${cell.h - 2}" rx="5"/>
          <text class="house-num" x="${cell.x + 12}" y="${cell.y + 15}">${devaNum(h)} \u00b7 ${E.SIGNS[cell.sign].short}${lagna ? ' \u0932' : ''}</text>
          <foreignObject x="${cell.x + 5}" y="${cell.y + 20}" width="${cell.w - 10}" height="${cell.h - 24}">
            <div xmlns="http://www.w3.org/1999/xhtml" style="font-size:9px;line-height:1.35;color:#EEF2FF;font-weight:700;word-break:break-word">${esc(lab.text)}${lab.extra > 0 ? ' +' + lab.extra : ''}</div>
          </foreignObject>
        </g>`;
      }
      const mid = S / 2;
      body += `<text class="house-sign" x="${mid}" y="${mid - 6}" text-anchor="middle">\u0965 \u0932\u0917\u094d\u0928 \u0965</text>
        <text class="house-num" x="${mid}" y="${mid + 10}" text-anchor="middle">${esc(c.ascendantSignName.toUpperCase())}</text>
        <text class="house-planet" x="${mid}" y="${mid + 24}" text-anchor="middle" font-size="8">${c.ascendantDegreeInSign.toFixed(1)}\u00b0</text>`;
      return `<svg viewBox="0 0 ${S} ${S}" role="img" aria-label="South Indian style birth chart: signs fixed, Pisces top-left, clockwise">${body}</svg>`;
    }

    // North Indian: houses are fixed, so the rotate affordance is real here
    const rot = rotate - 1;
    const houseAt = slot => ((rot + slot - 1) % 12) + 1;
    const byHouse = Object.fromEntries(c.houses.map(h => [h.house, h]));
    const W = 300, H = 278;
    let body = `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="4" fill="rgba(255,252,244,.55)" stroke="rgba(58,22,8,.55)"/>
      <rect x="7" y="7" width="${W - 14}" height="${H - 14}" rx="2" fill="none" stroke="rgba(140,45,34,.30)"/>
      <path d="M150 8 L292 139 L150 270 L8 139 Z" fill="none" stroke="rgba(140,45,34,.55)" stroke-width="1.1"/>
      <path d="M8 8 L292 270 M292 8 L8 270" stroke="rgba(140,45,34,.45)" stroke-width="1"/>
      <path d="M8 139 H292 M150 8 V270" stroke="rgba(140,45,34,.35)" stroke-width="1"/>`;
    for (let slot = 1; slot <= 12; slot++) {
      const actual = houseAt(slot);
      const h = byHouse[actual];
      const [cx, cy] = NORTH_POS[slot - 1];
      const ps = h.planets.map(n => c.byName[n]);
      const lines = ps.map(planetText);
      const shown = lines.slice(0, 3);
      const overflow = lines.length - shown.length;
      const txt = lines.length ? shown.join(' \u00b7 ') + (overflow > 0 ? ` +${overflow}` : '') : '\u2014';
      body += `<g class="chart-house${selected === actual ? ' sel' : ''}" ${act(actual)}>
        <circle class="house-bg" cx="${cx}" cy="${cy}" r="24"/>
        <text class="house-num" x="${cx - 13}" y="${cy - 9}" text-anchor="middle">${devaNum(actual)}</text>
        <text class="house-sign" x="${cx + 6}" y="${cy - 9}" text-anchor="middle">${E.SIGNS[h.sign].short}</text>
        <text class="house-planet" x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="7.2">${esc(txt)}</text>
      </g>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="North Indian style birth chart: houses fixed, house 1 top centre">${body}</svg>`;
  }

  /* ---------------- Today ---------------- */
  /**
   * A drawn Moon for the drawn fraction: the lit limb is one semicircle and
   * the terminator an ellipse whose width is r·|cos elongation| — a straight
   * line at the quarters, the far limb at new/full. Waning phases reuse the
   * waxing geometry mirrored, which is exactly the sky's own symmetry.
   */
  function moonSvg(phase) {
    if (!phase || !isFinite(phase.illumination)) return '';
    // Today's brief and the daily briefing use different phase labels, but both
    // carry the same elongation/illumination geometry.
    const elong = phase.waxing ? phase.elongation : 360 - phase.elongation;
    const rx = Math.max(0.1, 26 * Math.abs(Math.cos(elong * Math.PI / 180))).toFixed(1);
    const sweep = elong <= 90 ? 0 : 1;
    const lit = 'M30 4 A26 26 0 0 1 30 56 A' + rx + ' 26 0 0 ' + sweep + ' 30 4 Z';
    const flip = phase.waxing ? '' : ' transform="translate(60 0) scale(-1 1)"';
    const label = phase.name || phase.phase || 'Moon phase';
    return `<svg class="moon-svg" viewBox="0 0 60 60" role="img" aria-label="Moon phase: ${esc(label)}, ${esc(phase.illumination)}% illuminated">`
      + `<circle cx="30" cy="30" r="26" fill="#241426" stroke="var(--gold-line, #8a6d3b)" stroke-width="1"/>`
      + `<g${flip}><path d="${lit}" fill="#F3E3C3"/></g></svg>`;
  }

  function todayData(c) {
    const key = todayViewKey();
    if (state.today && state.today.key === key) return state.today.value;
    let value = null, error = null;
    try {
      // A shallow view of the natal chart measured at the *effective* place:
      // houses from Moon/Lagna are birth facts and must not move, but the
      // panchang (sunrise, tithi at sunrise, Rahu Kaal) is a fact about
      // where today is being lived. The changed-since window is measured from
      // the last visit, not from yesterday, when one is known.
      const view = chartAtTodayPlace(c);
      value = TD.brief(view, Date.now(), state.lastVisitMs);
      value.phase = TD.moonPhaseAt(Date.now(), c.ayanamsaSystem || state.profile.ayanamsa);
      try { value.dashaNow = dashaData().vimsottari.path; } catch (err) { value.dashaNow = null; }
    }
    catch (err) { error = err; }
    state.today = { key, value, error };
    return value;
  }

  /** Daily briefing (tara bala, moon phase, day numbers, dasha) — cached per
   * effective civil day and place, with the same place-aware profile as Today. */
  function dailyData(c) {
    const key = todayViewKey();
    if (state.daily && state.daily.key === key) return state.daily.value;
    let value = null, error = null;
    try { value = DAILY.briefing(chartAtTodayPlace(c), Date.now()); }
    catch (err) { error = err; }
    state.daily = { key, value, error };
    return value;
  }

  /** Daily companion (Big Three + day plan + Moon contacts) — cached per day/place. */
  function companionData(c, t) {
    const key = [profileKey(state.profile), (t && t.date) || localToday(), todayPlaceKey()].join('|');
    if (state.companion && state.companion.key === key) return state.companion.value;
    let value = null, error = null;
    try {
      const nowMin = t && t.live && isFinite(t.live.localMinutes) ? Math.round(t.live.localMinutes) : null;
      value = {
        bigThree: COMP.bigThree(c),
        plan: COMP.dayPlan(t.panchang, { nowMin, offsetMinutes: t.offsetMinutes }),
        moon: COMP.moonContactsToday(c, { atMs: Date.now(), offsetMinutes: t.offsetMinutes })
      };
    } catch (err) { error = err; }
    state.companion = { key, value, error };
    return value;
  }

  function bigThreeCard(c, comp) {
    if (!comp || !comp.bigThree) return computeError('मेरा बिग थ्री · My Big Three', state.companion && state.companion.error);
    const bt = comp.bigThree;
    const tile = p => {
      const extra = p.key === 'moon' && p.nakshatra
        ? `<div class="tiny muted">नक्षत्र ${esc(p.nakshatra.name)} pada ${esc(p.nakshatra.pada)} · lord ${esc(p.nakshatra.lord)}</div>`
        : p.key === 'lagna'
          ? `<div class="tiny muted">${esc(p.lagnaLord)} lord of the Lagna${p.provisional ? ' · <span class="gold-text">provisional — birth time not exact</span>' : ''}</div>`
          : `<div class="tiny muted">House ${p.houseFromLagna} from the Lagna</div>`;
      return `<div class="big3-tile">
        <div class="big3-sym" aria-hidden="true">${esc(p.symbol)}</div>
        <div class="big3-label">${esc(p.deva)} ${esc(p.label)}</div>
        <div class="big3-sign">${esc(p.sidereal.signName)} <span class="num">${esc(p.sidereal.formatted)}</span></div>
        <div class="tiny muted">sidereal · the Vedic sign</div>
        <div class="small" style="margin-top:5px"><strong>${esc(p.tropical.signName)}</strong> <span class="num muted">${esc(p.tropical.formatted)} tropical</span></div>
        <div class="tiny muted">${esc(p.element)} · ${esc(p.modality)} · ruled by ${esc(p.ruler)}</div>
        ${extra}
      </div>`;
    };
    return `<div class="card jump-target" id="today-bigthree" tabindex="-1">
      <div class="card-head"><h2>☉☽↑ · My Big Three</h2><span class="pill gold">both zodiacs, printed</span></div>
      <div class="big3-grid">${bt.points.map(tile).join('')}</div>
      <p class="tiny muted" style="margin-top:9px">${esc(bt.note)} Hash <code>${esc(bt.determinismHash)}</code>.</p>
      <div class="row wrap" style="margin-top:9px">
        <button class="btn sm primary" type="button" data-action="share-bigthree">Copy my Big Three</button>
        <button class="btn sm ghost" type="button" data-action="goto" data-tab="chart">Full chart ${icon('arrow')}</button>
      </div>
    </div>`;
  }

  function dayPlanCard(c, comp, t) {
    if (!comp || !comp.plan) return computeError('दिन योजना · Your day, planned', state.companion && state.companion.error);
    const plan = comp.plan;
    if (!plan.segments.length) {
      return `<div class="card jump-target" id="today-plan" tabindex="-1">
        <div class="card-head"><h2>दिन योजना · Your day, planned</h2><span class="pill">no sunrise today</span></div>
        <p class="small muted">${esc(plan.noPlanReason || 'No day-based windows exist at this latitude today.')}</p></div>`;
    }
    const nb = plan.nextBegin;
    const headline = nb
      ? (nb.when === 'now'
          ? `A favouring window is <strong>running now</strong>: ${esc(nb.deva)} ${esc(nb.name)} until <span class="num">${esc(nb.end)}</span>.`
          : `Next favouring window: <strong>${esc(nb.deva)} ${esc(nb.name)}</strong> <span class="num">${esc(nb.start)}–${esc(nb.end)}</span> — in ${esc(fmtCountdown(nb.inMinutes))}.`)
      : 'No favouring window remains in this plan — the next one is tomorrow\'s.';
    const span = plan.span;
    const nowPct = (plan.nowIndex >= 0 && t && t.live && isFinite(t.live.localMinutes) && span)
      ? Math.max(0, Math.min(100, (Number(t.live.localMinutes) - span.startMin) / Math.max(1, span.endMin - span.startMin) * 100))
      : null;
    const bar = `<div class="plan-wrap"><div class="plan-bar" role="img" aria-label="Today from sunrise to sunrise as coloured windows: gold means begin, slate routine, hatched avoid beginnings">${plan.segments.map(s =>
      `<span class="plan-seg ${esc(s.verdict)}" style="flex-grow:${Math.max(1, s.minutes)}" title="${esc(s.start)}–${esc(s.end)} · ${esc(s.deva)} ${esc(s.name)} · ${esc(s.verdictLabel)}"></span>`).join('')}</div>${nowPct != null ? `<span class="plan-nowmark" style="left:${nowPct.toFixed(1)}%" aria-hidden="true"></span>` : ''}</div>
      <div class="plan-legend tiny muted"><span class="pill gold">Begin</span><span class="pill">Routine</span><span class="pill danger">Routine only</span><span>white line = now · ${esc(plan.sunrise || '—')} → ${esc((t.panchang && t.panchang.nextSunrise) || 'next sunrise')}</span></div>`;
    const segRow = s => `<div>
      <div class="kv ${s.status === 'now' ? 'plan-now-row' : ''}"><span class="k"><span class="num">${esc(s.start)}–${esc(s.end)}</span> ${esc(s.deva)} ${esc(s.name)}${s.status === 'now' ? ' <span class="pill gold">now</span>' : ''}${s.inRahuKaal ? ' <span class="pill danger">Rahu Kaal</span>' : ''}${s.inAbhijit ? ' <span class="pill teal">Abhijit</span>' : ''}</span><span class="v tiny"><span class="pill ${s.verdict === 'begin' ? 'gold' : s.verdict === 'avoid' ? 'danger' : ''}">${esc(s.verdictLabel)}</span></span></div>
      <div class="tiny muted" style="margin:-1px 2px 6px">${esc(s.guidance)} <span class="num">Hora: ${esc(s.horaLord || '—')}</span></div>
    </div>`;
    const dayRows = plan.segments.filter(s => s.period === 'day').map(segRow).join('');
    const nightSegs = plan.segments.filter(s => s.period === 'night');
    const nightRows = nightSegs.length ? `<details style="margin-top:6px"><summary class="small">Night slots · sunset → sunrise (${nightSegs.length})</summary><div style="margin-top:6px">${nightSegs.map(segRow).join('')}</div></details>` : '';
    const rahuDowngraded = plan.segments.filter(s => s.inRahuKaal);
    return `<div class="card jump-target" id="today-plan" tabindex="-1">
      <div class="card-head"><h2>दिन योजना · Your day, planned</h2><span class="pill gold">${esc(plan.date || '')}</span></div>
      <p class="small" style="margin-top:2px">${headline}</p>
      ${bar}
      <div style="margin-top:10px">${dayRows}</div>
      ${nightRows}
      ${rahuDowngraded.length ? `<p class="tiny" style="margin-top:7px">Rahu Kaal today overlaps <strong>${rahuDowngraded.map(s => esc(s.deva) + ' ' + esc(s.name) + ' (' + esc(s.start) + '–' + esc(s.end) + ')').join(', ')}</strong> — classically avoided for beginnings, so that slot is downgraded above even when its choghadiya is favourable.</p>` : ''}
      <div class="row wrap" style="margin-top:9px">
        <button class="btn sm primary" type="button" data-action="plan-ics">Add begin windows to calendar (.ics)</button>
      </div>
      <p class="tiny muted" style="margin-top:7px">${esc(plan.note)} Hash <code>${esc(plan.determinismHash)}</code>.</p>
    </div>`;
  }

  function moonTodayCard(c, comp) {
    if (!comp || !comp.moon) return computeError('चंद्र आज · Moon today', state.companion && state.companion.error);
    const m = comp.moon;
    const ing = (m.ingresses && m.ingresses[0]) || null;
    const pathLine = `The Moon travels <strong>${esc(m.path.startSignName)} ${esc(m.path.startFormatted)}</strong> → <strong>${esc(m.path.endSignName)} ${esc(m.path.endFormatted)}</strong> today (+${esc(m.path.sweepDegrees)}°)${ing ? ` · enters <strong>${esc(ing.toSignName)}</strong> at <span class="num">${esc(ing.localTime)}</span>` : ''}.`;
    const rows = m.contacts.length
      ? m.contacts.map(ct => `<div class="kv"><span class="k"><span class="num"><strong>${esc(ct.localTime)}</strong></span> ${esc(ct.symbol)} ${esc(ct.aspectLabel)} natal ${esc(ct.pointDeva)} ${esc(ct.point)}</span><span class="v tiny num">${esc(ct.natalSignName)} ${esc(ct.natalDegree)} · exact ${esc(ct.signName)} ${esc(ct.formatted)}</span></div>`).join('')
      : `<p class="small muted">No exact contact with your Sun, Moon, Lagna or a graha falls inside today. Exact means exact — the Moon crosses each of those points about once a month, and the ingress above is the day's one dated change.</p>`;
    return `<div class="card jump-target" id="today-moon" tabindex="-1">
      <div class="card-head"><h2>चंद्र आज · Moon today, meeting your chart</h2><span class="pill gold">${m.contacts.length} exact contact${m.contacts.length === 1 ? '' : 's'}</span></div>
      <p class="small" style="margin-top:2px">${pathLine}</p>
      <div style="margin-top:8px">${rows}</div>
      <p class="tiny muted" style="margin-top:7px">${esc(m.note)} Hash <code>${esc(m.determinismHash)}</code>.</p>
    </div>`;
  }

  /**
   * "Today, in order" — the measured checklist at the top of Today. Every row
   * is a fact already computed elsewhere on this screen (check-in streak,
   * due ledger windows, the next good choghadiya, the next exact contact,
   * the running dasha); the card only sequences them and links to the card
   * that shows the working. It sequences the day; it does not foretell it.
   */
  function todayOrderCard(t, due, next, chain) {
    const today = localToday();
    const entry = L.journalFor(today);
    const streak = L.streak(today);
    let nextGood = null;
    try {
      const day = panchangToday();
      if (day) {
        const w = GL.todayWindows(day, GL.localMinutes(Date.now(), todayOffset()));
        if (w) nextGood = w.nextGood;
      }
    } catch (err) { nextGood = null; }
    const live = t.live || {};
    const maha = (chain || [])[0] || null;
    const row = (iconTxt, label, value, actionAttrs) =>
      `<button class="order-row" type="button" ${actionAttrs}><span class="order-ico" aria-hidden="true">${iconTxt}</span><span class="order-main"><strong>${esc(label)}</strong><span class="tiny muted">${value}</span></span><span class="order-go" aria-hidden="true">→</span></button>`;
    return `<div class="card jump-target" id="today-order" tabindex="-1">
      <div class="card-head"><h2>आज का क्रम · Today, in order</h2><span class="pill gold num">${esc(live.localTime || '')}</span></div>
      ${entry
        ? row('✓', 'Checked in', `${esc(entry.mood)} · ${streak ? streak + '-day streak' : 'today logged'}`, 'data-action="jump" data-value="today-checkin"')
        : row('○', 'Check in — one word', streak ? `${streak}-day streak going — keep it measured` : 'No streak yet. One word a day, on this device only.', 'data-action="jump" data-value="today-checkin"')}
      ${due.length
        ? row('⚖', `${due.length} ledger claim${due.length === 1 ? '' : 's'} due`, 'Their checkable windows have passed — confirm or refute what actually happened.', 'data-action="goto" data-tab="ledger" data-filter="due"')
        : row('⚖', 'Ledger — nothing due', 'No claim is waiting on an outcome.', 'data-action="goto" data-tab="ledger"')}
      ${live.rahuKaalActive
        ? row('☷', 'Rahu Kaal is running now', `${esc(live.rahuKaal || '')} at this place — a classical clock division, measured.`, 'data-action="jump" data-value="today-live"')
        : nextGood
          ? row('☷', `Next good window: ${nextGood.name}`, `${esc(nextGood.when || 'today')} ${esc(nextGood.start)}–${esc(nextGood.end)} (${esc(nextGood.quality || '')})`, 'data-action="jump" data-value="today-live"')
          : row('☷', 'Windows for today', 'See the running hora and choghadiya, measured at this place.', 'data-action="jump" data-value="today-live"')}
      ${next.length
        ? row('◆', 'Next exact contact', `${esc(next[0].date)} · ${esc(next[0].text)}`, 'data-action="goto" data-tab="more" data-target="more-year"')
        : row('◆', 'Next exact contact', 'None in the next two months — the full year is in Year ahead.', 'data-action="goto" data-tab="more" data-target="more-year"')}
      ${maha
        ? row('☾', `Running: ${maha.lord}`, `${(chain || []).slice(0, 2).map(x => esc(x.lord)).join(' › ')} · mahadasha ends ${esc(fmtDateMs(maha.end))}`, 'data-action="jump" data-value="today-live"')
        : row('☾', 'Running dasha', 'See the measured dasha for this instant.', 'data-action="jump" data-value="today-live"')}
      <p class="tiny muted" style="margin-top:7px">Sequenced facts, not a forecast: each row opens the card that shows its working and its rule.</p>
    </div>`;
  }

  function dailyGlanceCard(c, t, d) {
    if (!d) return computeError('दैनिक सार · Your day at a glance', state.daily && state.daily.error);
    const day = panchangToday();
    const chog = day && day.choghadiya && day.choghadiya.current;
    const hora = day && day.hora && day.hora.current;
    const tara = d.tara;
    const tl = d.timeline.summary;
    const next = nextDates(c)[0];
    const sade = (t.labels || []).find(l => String(l.id || '').startsWith('sade-sati'));
    const nowMin = GL.localMinutes(Date.now(), todayOffset());
    const beforeSunrise = day && isFinite(day.sunriseMin) && nowMin < day.sunriseMin;
    const noCurrentSlot = day && day.polar ? 'polar day/night' : beforeSunrise ? 'before sunrise' : 'not running';
    const rahuNow = (() => {
      if (!day || !day.kaal || !day.kaal.rahu) return '—';
      const r = day.kaal.rahu;
      return nowMin >= r.startMin && nowMin < r.endMin ? `now (${r.start}–${r.end})` : `${r.start}–${r.end}`;
    })();
    return `<div class="card jump-target" id="today-daily-glance">
      <div class="card-head"><h2>दैनिक सार · Your day at a glance</h2><span class="pill gold">measured, not foretold</span></div>
      <div class="glance-grid">
        <div class="glance"><div class="glance-k">Tara Bala</div><div class="glance-v">${esc(tara.deva)} ${esc(tara.name)} <span class="pill ${tara.group === 'favourable' ? 'teal' : tara.group === 'unfavourable' ? 'danger' : 'gold'}">${esc(tara.group)}</span></div><div class="glance-s">${esc(tara.todayNakshatra)} from janma ${esc(tara.janmaNakshatra)}</div></div>
        <div class="glance"><div class="glance-k">Dasha now</div><div class="glance-v">${esc(d.dasha.maha)} › ${esc(d.dasha.antara)}</div><div class="glance-s">antara to ${esc(tl.antaraEndDate || '—')}</div></div>
        <div class="glance"><div class="glance-k">Choghadiya now</div><div class="glance-v">${chog ? esc(chog.deva) + ' ' + esc(chog.name) : '—'}</div><div class="glance-s">${chog ? esc(chog.start) + '–' + esc(chog.end) : esc(noCurrentSlot)}</div></div>
        <div class="glance"><div class="glance-k">Hora now</div><div class="glance-v">${hora ? esc(hora.lord) : '—'}</div><div class="glance-s">${hora ? esc(hora.start) + '–' + esc(hora.end) : esc(noCurrentSlot)}</div></div>
        <div class="glance"><div class="glance-k">Rahu Kaal</div><div class="glance-v num">${esc(rahuNow)}</div><div class="glance-s">today, this place</div></div>
        <div class="glance"><div class="glance-k">Next contact</div><div class="glance-v num">${next ? esc(next.date) : '—'}</div><div class="glance-s">${next ? esc(next.text) : 'none in 2 months'}</div></div>
      </div>
      ${sade ? `<p class="tiny" style="margin-top:8px">Transit flag: <strong>${esc(sade.name)}</strong> — Saturn in the 12th, 1st or 2nd from your Moon, by rule.</p>` : ''}
      <p class="tiny muted" style="margin-top:7px">${esc(tara.source)}. ${esc(tara.note)} Hash <code>${esc(d.determinismHash)}</code>.</p>
    </div>`;
  }

  function dayNumbersCard(d) {
    if (!d) return '';
    const n = d.numbers;
    const row = (label, num, check) => `<div class="kv"><span class="k">${esc(label)} <span class="tiny muted num">${esc((num.steps || []).join(' → '))}</span></span><span class="v">${esc(num.display)} → ${esc(num.grahaDeva)} ${esc(num.graha)}</span></div>` +
      (check ? `<div class="tiny muted" style="margin:-2px 0 4px">${esc(check.line)}.</div>` : '');
    const checkFor = g => n.checks.find(x => x.graha === g) || null;
    return `<div class="card jump-target" id="today-numbers">
      <div class="card-head"><h2>अंक · Today's numbers</h2><span class="pill">arithmetic, not astronomy</span></div>
      ${row('Janma (birth) number', n.janma, checkFor(n.janma.graha))}
      ${n.day ? row('Day number · ' + esc(d.date), n.day, checkFor(n.day.graha)) : ''}
      ${n.combined ? row('Combined number', n.combined, checkFor(n.combined.graha)) : ''}
      <p class="tiny muted" style="margin-top:7px">${esc(n.notes[0])} ${esc(n.notes[1])}</p>
    </div>`;
  }

  function checkinCard() {
    const today = localToday();
    const entry = L.journalFor(today);
    const streak = L.streak(today);
    const selectedMood = state.checkinMood || (entry && entry.mood) || null;
    const note = state.checkinNote !== null ? state.checkinNote : (entry ? entry.note || '' : '');
    const moods = L.MOODS.map(m => `<button class="btn sm mood-btn ${selectedMood === m ? 'primary' : ''}" type="button" data-action="checkin-mood" data-value="${esc(m)}" aria-pressed="${selectedMood === m ? 'true' : 'false'}">${esc(m)}</button>`).join('');
    return `<div class="card jump-target" id="today-checkin">
      <div class="card-head"><h2>दैनिक जाँच · Daily check-in</h2><span class="pill ${streak ? 'gold' : ''}">${streak ? streak + ' day streak' : 'no streak yet'}</span></div>
      <p class="small muted">One word for today, on this device only. Descriptions, not diagnoses — nothing here is medical advice.</p>
      <div class="row wrap" style="margin-top:9px">${moods}</div>
      <label class="field" style="margin-top:9px"><span>Note (optional)</span><input id="checkinNote" maxlength="500" placeholder="A line about today…" value="${esc(note)}"></label>
      <div class="row wrap" style="margin-top:9px">
        <button class="btn primary grow" type="button" data-action="save-checkin">Save today's check-in</button>
        ${entry ? `<button class="btn sm ghost" type="button" data-action="clear-checkin">Remove</button>` : ''}
      </div>
      ${entry ? `<p class="tiny muted" style="margin-top:7px">Saved: <strong>${esc(entry.mood)}</strong> · ${esc(entry.date)}${entry.note ? ' · “' + esc(entry.note) + '”' : ''}</p>` : ''}
    </div>`;
  }

  function timelineCard(c) {
    let tl;
    try { tl = DAILY.lifeTimeline(c, Date.now()); }
    catch (err) { return computeError('जीवन रेखा · Life timeline', err); }
    const s = tl.summary;
    const blocks = tl.blocks.slice(0, 12);
    const totalMs = blocks.reduce((a, b) => a + (b.end - b.start), 0) || 1;
    const bars = blocks.map(b => {
      const w = Math.max(2, ((b.end - b.start) / totalMs) * 100);
      return `<div class="tl-block ${b.isCurrent ? 'current' : b.isPast ? 'past' : ''}" style="width:${w.toFixed(1)}%" title="${esc(b.lord)} ${esc(b.startDate)} → ${esc(b.endDate)} (age ${b.ageStart}–${b.ageEnd})"><span>${esc(b.lord.slice(0, 3))}</span></div>`;
    }).join('');
    const rows = blocks.map(b => `<div class="kv"><span class="k">${esc(b.lord)} mahadasha <span class="tiny muted">age ${b.ageStart}–${b.ageEnd}</span></span><span class="v num">${esc(b.startDate)} → ${esc(b.endDate)}${b.isCurrent ? ' · now' : ''}</span></div>`).join('');
    return `<div class="section-title">जीवन रेखा · Life timeline</div>
    <div class="card">
      <div class="card-head"><h2>120 years of Vimshottari, tiled</h2><span class="pill gold">age ${s.ageNow}</span></div>
      <div class="timeline" role="img" aria-label="Mahadasha timeline from birth to age 120, current period highlighted">${bars}</div>
      <div class="row between wrap" style="margin-top:8px">
        <span class="tiny muted">Now: <strong>${esc(s.currentLord || '—')} › ${esc(s.antara || '')}</strong> · ${s.progressPercent != null ? s.progressPercent + '% through' : '—'}</span>
        <span class="tiny muted num">Next change: ${esc(s.currentEndDate || '—')} (${s.daysToNextChange != null ? s.daysToNextChange + ' days' : '—'}) → ${esc(s.nextLord || '—')}</span>
      </div>
      <div class="bar" style="margin-top:8px"><span style="width:${s.progressPercent || 0}%"></span></div>
      <details style="margin-top:9px"><summary class="small">All mahadasha periods</summary>${rows}</details>
      <p class="tiny muted" style="margin-top:7px">${esc(tl.note)} Hash <code>${esc(tl.determinismHash)}</code>.</p>
    </div>`;
  }

  function learnCard() {
    const q = state.learnQuery || '';
    const cat = state.learnCat || 'all';
    let results = LEARN.search(q);
    if (cat !== 'all') results = results.filter(e => e.cat === cat);
    const cats = LEARN.categories();
    const shown = results.slice(0, 24);
    return `<div class="section-title">ज्ञान · Learn — free, with sources</div>
    <div class="card">
      <div class="card-head"><h2>What the terms actually mean</h2><span class="pill gold">${LEARN.ENTRIES.length} entries · free</span></div>
      <label class="field"><span>Search the hub</span><input id="learnSearch" placeholder="Try: Saturn, house 10, Revati, dasha…" value="${esc(q)}"></label>
      <div class="row wrap" style="margin-top:9px">
        <button class="btn sm ${cat === 'all' ? 'primary' : ''}" type="button" data-action="learn-cat" data-value="all">All</button>
        ${cats.map(cc => `<button class="btn sm ${cat === cc.id ? 'primary' : ''}" type="button" data-action="learn-cat" data-value="${esc(cc.id)}">${esc(cc.label)}</button>`).join('')}
      </div>
      <p class="tiny muted" style="margin-top:8px">${results.length} result${results.length === 1 ? '' : 's'}${results.length > shown.length ? ' · showing first ' + shown.length : ''}</p>
      <div style="margin-top:6px">
        ${shown.length ? shown.map(e => `<div class="learn-item"><div class="row between wrap"><strong>${esc(e.deva)} ${esc(e.title)}</strong><span class="pill">${esc((LEARN.CATEGORIES.find(x => x.id === e.cat) || {}).label || e.cat)}</span></div><p class="small muted" style="margin-top:4px">${esc(e.summary)}</p><div class="tiny muted" style="margin-top:3px">Source: ${esc(e.source)}</div></div>`).join('') : '<p class="small muted">Nothing matches. Try a graha, a house number, a nakshatra, or “dasha”.</p>'}
      </div>
      <p class="tiny muted" style="margin-top:8px">No paywall, no remedy, no fear. If a term has no agreed classical rule, the entry says so.</p>
    </div>`;
  }

  function nextDates(c) {
    const key = [profileKey(state.profile), localToday()].join('|');
    if (state.next && state.next.key === key) return state.next.value;
    let value = [];
    try {
      const near = YEAR.contacts(c, { from: Date.now(), months: 2, grahas: ['Saturn', 'Jupiter'] });
      value = near.contacts.concat(near.ingresses)
        .sort((a, b) => a.at - b.at)
        .slice(0, 3)
        .map(r => ({
          date: r.date,
          text: r.point
            ? `${DEVA[r.graha] || r.graha} ${r.graha}${r.retrograde ? ' \u211e' : ''} ${r.aspectLabel} ${r.pointLabel}`
            : `${DEVA[r.graha] || r.graha} ${r.graha}${r.retrograde ? ' \u211e' : ''} ${r.fromSignName} \u2192 ${r.toSignName}`
        }));
    } catch (err) { value = []; }
    state.next = { key, value };
    return value;
  }

  function vivahaData() {
    const key = [profileKey(state.profile), state.vivahaMonths, localToday()].join('|');
    if (state.vivaha && state.vivaha.key === key) return state.vivaha.value;
    let value = null, error = null;
    try {
      value = VIV.windows({
        from: localToday(),
        months: state.vivahaMonths,
        latitude: state.profile.latitude, longitude: state.profile.longitude,
        utcOffsetMinutes: state.profile.utcOffsetMinutes, ayanamsa: state.profile.ayanamsa,
        limit: 5
      });
    } catch (err) { error = err; }
    state.vivaha = { key, value, error };
    return value;
  }

  function vivahaCard() {
    const v = vivahaData();
    if (!v) return computeError('विवाह मुहूर्त · Marriage muhurta', state.vivaha && state.vivaha.error);
    const dayBlock = d => `<div style="margin-top:11px">
        <div class="row between wrap">
          <strong class="num">${esc(d.date)} · ${esc(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.weekday])}</strong>
          <span class="row" style="gap:5px">${d.checks.map(ch => `<span class="pill ${ch.disputed ? 'gold' : 'teal'}">${esc(ch.name)} ✓</span>`).join('')}${d.disputed ? '<span class="pill gold">disputed</span>' : ''}</span>
        </div>
        <div class="tiny muted">${esc(d.tithi)} · ${esc(d.nakshatra)}</div>
        ${d.windows.map(w => `<div class="kv"><span class="k num">${esc(w.from)} – ${esc(w.to)} <span class="muted tiny">${w.minutes} min</span></span>
          <span class="v" style="text-align:right">${esc(w.lagnaSignName)} lagna <span class="deva">${esc(w.beneficDeva.join(' · '))}</span> <span class="muted tiny">${esc(w.benefics.join(', '))} rising</span></span></div>`).join('')}
        ${d.disputed ? `<p class="tiny muted" style="margin-top:3px">${esc(d.checks.filter(ch => ch.disputed).map(ch => ch.disputed).join(' '))}</p>` : ''}
      </div>`;
    return `<div class="section-title">विवाह मुहूर्त · Marriage muhurta</div>
      <div class="card jump-target" id="match-vivaha" tabindex="-1">
        <div class="card-head"><h2>When the sky actually allows it</h2>
          <span class="pill ${v.found ? 'gold' : 'danger'}">${v.found} day${v.found === 1 ? '' : 's'} in ${v.months} months</span></div>
        <div class="row wrap" style="margin-bottom:6px">
          ${[3, 6, 12].map(m => `<button class="btn sm ${state.vivahaMonths === m ? 'primary' : ''}" data-action="vivaha-months" data-value="${m}">${m} months</button>`).join('')}
          <span class="tiny muted">searched ${esc(v.from)} → ${esc(v.to)} · ${v.rejected} days failed a screen</span>
        </div>
        ${v.found ? v.days.map(dayBlock).join('') : `<p class="small muted">No day in this range passes all four screens. Widen the range rather than lowering the rules — a muhurta that violates its own conditions is not a muhurta.</p>`}
        <div class="section-title" style="margin-top:12px">What was checked, and where it comes from</div>
        ${v.rules.map(r => `<div class="kv"><span class="k">${esc(r.name)}</span><span class="v" style="text-align:right;max-width:64%">${esc(r.rule)} <span class="muted tiny">— ${esc(r.source)}</span></span></div>`).join('')}
        <p class="tiny muted" style="margin-top:8px">${esc(v.notes[0])}</p>
        <p class="tiny muted">${esc(v.notes[2])}</p>
        <p class="tiny muted">${esc(v.notes[3])} Hash <code>${esc(v.determinismHash)}</code>.</p>
      </div>`;
  }

  /* ---------------- The When desk (कब) ----------------
   * One screen that answers "when should I do this, for me" instead of
   * "which days are auspicious" — the difference is the janma tara and the
   * running dasha, both read from the active kundli, so two people searching
   * the same month get different lists. Recomputed only when the ask changes
   * (profile, purpose, horizon, the civil date), because a year-long scan walks
   * every lagna boundary of 365 days at this latitude.
   */
  function whenData() {
    const key = [profileKey(state.profile), state.whenPurpose, state.whenDays, localToday(), todayPlaceKey()].join('|');
    if (state.when && state.when.key === key) return state.when;
    // Nothing is scanned until the button is pressed: a year-long search walks
    // every lagna boundary of 365 days at this latitude, and the More tab must
    // open instantly.
    if (!state.whenAsked) return { key, value: null, error: null };
    let value = null, error = null;
    try {
      const coords = todayCoords();
      value = WHEN.find({
        purpose: state.whenPurpose,
        from: localToday(),
        days: state.whenDays,
        latitude: coords.latitude,
        longitude: coords.longitude,
        utcOffsetMinutes: coords.utcOffsetMinutes,
        ayanamsa: state.profile.ayanamsa,
        chart: safeChart(),
        limit: 8
      });
    } catch (err) { error = err; }
    state.when = { key, value, error };
    return state.when;
  }

  function whenWindowRow(w, idx) {
    const taraPill = `<span class="pill ${w.tara.group === 'favourable' ? 'teal' : 'gold'}">${esc(w.tara.deva)} ${esc(w.tara.name)}</span>`;
    return `<div class="when-row">
      <div class="row between wrap">
        <strong class="num">${esc(w.date)} · ${esc(w.weekday.slice(0, 3))} · ${esc(w.from)}–${esc(w.to)}</strong>
        <span class="row" style="gap:5px">
          <span class="pill ${w.quality.key === 'excellent' || w.quality.key === 'strong' ? 'gold' : ''}">${esc(w.quality.label)} · ${w.score}</span>
          ${taraPill}
        </span>
      </div>
      <div class="tiny muted">${esc(w.minutes)} min · ${esc(w.lagnaSign)} rising with ${esc(w.benefics.join(', '))} ${esc(w.beneficDeva.join(' '))} · ${esc(w.choghadiya.deva)} ${esc(w.choghadiya.name)} · ${esc(w.nakshatra)} · ${esc(w.tithi)}</div>
      <div class="tiny muted" style="margin-top:2px">your ${esc(w.dasha ? w.dasha.maha + ' › ' + w.dasha.antar : '—')} dasha · Moon in house ${esc(w.moonHouse)} · ${esc(w.tara.name)} tara (${esc(w.tara.count)})</div>
      <div class="row wrap" style="margin-top:6px;gap:6px">
        <button class="btn sm ghost" type="button" data-action="when-receipt" data-value="${idx}">Receipt</button>
        <button class="btn sm ghost" type="button" data-action="when-maps-date" data-value="${idx}">Why not another minute?</button>
      </div>
    </div>`;
  }

  function whenCard() {
    const st = whenData();
    const v = st.value;
    const purposes = WHEN.PURPOSE_KEYS.map(key => {
      const p = WHEN.PURPOSES[key];
      return `<button class="btn sm ${state.whenPurpose === key ? 'primary' : ''}" type="button" data-action="when-purpose" data-value="${key}">${esc(p.deva)} ${esc(p.label)}</button>`;
    }).join('');
    const horizons = [[90, '3 months'], [180, '6 months'], [365, '12 months']].map(([d, label]) =>
      `<button class="btn sm ${state.whenDays === d ? 'primary' : ''}" type="button" data-action="when-horizon" data-value="${d}">${label}</button>`).join('');
    const purpose = WHEN.PURPOSES[state.whenPurpose];

    const body = v ? (() => {
      const top = v.windows;
      const rejectRows = v.rejectedByScreen.map(s => `<div class="kv"><span class="k">${esc(s.name)}</span><span class="v num">${s.count} day${s.count === 1 ? '' : 's'}</span></div>`).join('');
      const rejectSamples = v.rejectedSamples.slice(0, 18).map(r =>
        `<div class="kv"><span class="k num">${esc(r.date)}</span><span class="v tiny" style="text-align:right;max-width:66%">${esc(r.reason)}</span></div>`).join('');
      return `
      <div class="card gold">
        <div class="card-head"><h2>${esc(v.purposeDeva)} ${esc(v.purposeLabel)} · ${top.length ? esc(top.length) + ' window' + (top.length === 1 ? '' : 's') : 'no window'}</h2>
          <span class="pill ${top.length ? 'gold' : 'danger'}">${esc(v.from)} → ${esc(v.to)}</span></div>
        <div class="row wrap" style="margin-bottom:6px">
          <span class="pill teal">janma ${esc(v.janmaNakshatra)}</span>
          <span class="pill">${v.accepted} of ${v.scanned} day${v.scanned === 1 ? '' : 's'} passed the day screens</span>
          <span class="pill">${v.rejectedTotal} refused</span>
        </div>
        ${top.length ? top.map(whenWindowRow).join('') : `<p class="small muted">No window in this range passes all six screens for this kundli. A muhurta that violates its own conditions is not a muhurta, so Satya widens nothing and lowers nothing: pick a longer range or another undertaking.</p>`}
        ${top.length ? `<div class="row wrap" style="margin-top:10px;gap:6px">
          <button class="btn sm primary" type="button" data-action="when-ics">Add ${top.length} to calendar (.ics)</button>
          <button class="btn primary" type="button" data-action="when-listen">🔊 Listen</button>
        </div>` : ''}
      </div>

      <div class="card">
        <div class="card-head"><h2>The days that were refused, and why</h2><span class="pill">${v.rejectedTotal} of ${v.scanned}</span></div>
        ${rejectRows || '<p class="small muted">Nothing was refused in this range.</p>'}
        ${v.rejectedSamples.length ? `<details style="margin-top:8px">
          <summary class="small gold-text">Show the first ${v.rejectedSamples.length} refusals, date by date</summary>
          <div style="margin-top:6px">${rejectSamples}</div>
        </details>` : ''}
        <p class="tiny muted" style="margin-top:8px">Most apps publish the days they kept. This list is the other half of the answer: every day the desk said no to, the screen that said it, and the reason. A list of auspicious dates without its own filtering is a sales page.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>Screens — a window either passes or is refused</h2><span class="pill">${v.rules.length}</span></div>
        ${v.rules.map(r => `<div class="kv"><span class="k">${esc(r.name)}</span><span class="v" style="text-align:right;max-width:66%">${esc(r.rule)} <span class="muted tiny">— ${esc(r.source)}</span></span></div>`).join('')}
        <div class="section-title" style="margin:12px 0 4px">Factors — they rank, they never forbid</div>
        ${v.factors.map(f => `<div class="kv"><span class="k">${esc(f.name)}</span><span class="v" style="text-align:right;max-width:66%">${esc(f.rule)} <span class="muted tiny">— ${esc(f.source)}</span></span></div>`).join('')}
        <p class="tiny muted" style="margin-top:8px">${esc(v.notes[0])}</p>
        <p class="tiny muted">${esc(v.notes[1])}</p>
        <p class="tiny muted">Hash <code>${esc(v.determinismHash)}</code> · every window re-checkable from its own receipt.</p>
      </div>`;
    })() : `<div class="card"><p class="small muted">${esc((st.error && st.error.message) || 'Not computed yet.')}</p></div>`;

    return `<div class="section-title">कब · The When desk</div>
      <div class="card">
        <div class="card-head"><h2>When should <em>you</em> do it?</h2><span class="pill gold">personal</span></div>
        <p class="small muted" style="margin-bottom:9px">The same classical screens every panchang uses — nakshatra, tithi, vara, rising sign, Rahu Kaal — plus the two an almanac cannot print: <strong>your janma tara</strong>, counted from your own Moon at the minute of the window, and <strong>your running dasha</strong>, read against what the act signifies. Two people searching the same month do not get the same list, and that is the point.</p>
        <div class="row wrap" style="margin-bottom:8px">${purposes}</div>
        <div class="row wrap" style="margin-bottom:10px">${horizons}<span class="tiny muted">at ${esc(todayCoords().label || state.profile.place)}</span></div>
        <button class="btn primary block" type="button" data-action="when-find">Find windows · ${esc(purpose.label)}</button>
        <p class="tiny muted" style="margin-top:8px">${esc(purpose.note)} <span class="muted">${esc(purpose.source)}.</span></p>
        <p class="tiny muted" style="margin-top:6px">Your janma nakshatra and your Vimshottari periods are read from the birth <em>date, time and place</em> — the same facts the whole app uses. An unsettled birth <em>minute</em> does not change the Moon's nakshatra by a whole division in most cases, and where it does the desk says so rather than hiding it.</p>
      </div>
      ${body}`;
  }

  /** The full receipt for one window: every factor, and the sky re-read at its edges. */
  function whenReceiptSheet(w, v) {
    const coords = todayCoords();
    const at = ms => {
      const jd = E.julianDay(ms);
      const asc = E.ascendantLongitude(jd, coords.latitude, coords.longitude, state.profile.ayanamsa);
      return `${E.SIGNS[Math.floor(asc / 30) % 12].name} ${(asc % 30).toFixed(2)}°`;
    };
    const rows = w.factors.map(f => `<div class="kv"><span class="k">${esc(f.label)}</span>
        <span class="v" style="text-align:right;max-width:64%"><strong class="num ${f.points > 0 ? 'gold-text' : f.points < 0 ? 'muted' : ''}">${f.points > 0 ? '+' : ''}${f.points}</strong> ${esc(f.why)}</span></div>`).join('');
    openSheet(`
      <div class="sheet-head"><h2>${esc(v.purposeDeva)} ${esc(v.purposeLabel)} · receipt</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <div class="card gold" style="margin-bottom:12px">
        <div class="row between wrap"><strong class="num">${esc(w.date)} · ${esc(w.weekday)}</strong><span class="pill gold">${esc(w.from)}–${esc(w.to)} · ${w.minutes} min</span></div>
        <div class="small" style="margin-top:6px">${esc(w.lagnaSign)} rising with ${esc(w.benefics.join(', '))} · score <strong>${w.score}</strong> (${esc(w.quality.label)})</div>
        <p class="tiny muted" style="margin-top:7px">${esc(w.quality.note)}.</p>
      </div>
      <div class="card">
        <div class="card-head"><h2>The sky at the edges</h2><span class="pill">re-read now</span></div>
        <div class="kv"><span class="k">Ascendant at ${esc(w.from)}</span><span class="v num">${esc(at(w.startMs))}</span></div>
        <div class="kv"><span class="k">Ascendant at ${esc(w.to)}</span><span class="v num">${esc(at(w.endMs))}</span></div>
        <div class="kv"><span class="k">Nakshatra</span><span class="v">${esc(w.nakshatra)} · ${esc(w.tithi)}</span></div>
        <div class="kv"><span class="k">Choghadiya</span><span class="v">${esc(w.choghadiya.deva)} ${esc(w.choghadiya.name)} · ${esc(w.choghadiya.quality)}</span></div>
        <div class="kv"><span class="k">Tara Bala</span><span class="v">${esc(w.tara.deva)} ${esc(w.tara.name)} (count ${w.tara.count}) from janma ${esc(v.janmaNakshatra)} · Moon in ${esc(w.tara.moonNakshatra)}</span></div>
        <div class="kv"><span class="k">Your dasha</span><span class="v">${w.dasha ? esc(w.dasha.maha) + ' › ' + esc(w.dasha.antar) : '—'}</span></div>
        <div class="kv"><span class="k">Chandra Bala</span><span class="v">Moon in house ${w.moonHouse} from your natal Moon</span></div>
        ${w.horaLord ? `<div class="kv"><span class="k">Hora lord</span><span class="v">${esc(WHEN.DEVA[w.horaLord] || '')} ${esc(w.horaLord)}</span></div>` : ''}
        ${w.abhijit ? '<div class="kv"><span class="k">Abhijit</span><span class="v">the window sits wholly inside Abhijit muhurta</span></div>' : ''}
        ${w.retro.length ? `<div class="kv"><span class="k">Retrograde</span><span class="v">${esc(w.retro.join(', '))}</span></div>` : ''}
      </div>
      <div class="card">
        <div class="card-head"><h2>The factors, and what each is worth</h2><span class="pill num">${w.score}</span></div>
        ${rows}
        <p class="tiny muted" style="margin-top:8px">Every point above is printed beside the reason it was awarded. Nothing is weighted behind the screen: the score is the sum of the rows, and no window is offered whose six screens did not already pass.</p>
      </div>
      <div class="row wrap">
        <button class="btn sm primary" type="button" data-action="when-ics">Add all windows to calendar</button>
        <button class="btn sm ghost" type="button" data-action="close-sheet">Close</button>
      </div>
      <p class="tiny muted" style="margin-top:8px">Electional timing, not a prediction. Hash <code>${esc(v.determinismHash)}</code>.</p>
    `);
  }

  /**
   * "Why not another minute?" — the same day, every rising sign, each checked
   * against the screens at the minute it is up. This is the question a printed
   * muhurta table cannot answer, because the answer changes every few minutes.
   */
  function whenDaySheet(w, v) {
    const purpose = WHEN.PURPOSES[v.purpose];
    const coords = todayCoords();
    const p = PAN.panchangDay(w.date, coords.latitude, coords.longitude,
      coords.utcOffsetMinutes, state.profile.ayanamsa);
    const runs = VIV.lagnaRuns(w.date, {
      latitude: coords.latitude, longitude: coords.longitude,
      utcOffsetMinutes: coords.utcOffsetMinutes, ayanamsa: state.profile.ayanamsa
    });
    const dayStart = WHEN.midnightUtc(w.date, coords.utcOffsetMinutes);
    const ctx = { dayStartMs: dayStart, ayanamsa: state.profile.ayanamsa };
    const kaals = [p.kaal.rahu, p.kaal.gulika, p.kaal.yamaganda].filter(Boolean);
    const chog = [...(p.choghadiya.day || [])];
    const slotAt = min => chog.find(sl => min >= sl.startMin && min < sl.endMin) || null;
    const janma = safeChart().moonNakshatra.index;
    const moon = min => WHEN.moonAt(dayStart + min * 60000, state.profile.ayanamsa);

    // Every minute of the daylight is accounted for: each lagna run is cut at
    // the kaal windows, at the choghadiya slot changes and where the Moon's
    // nakshatra changes, so each row is an interval on which *all* the answers
    // are constant. That is why a printed muhurta table cannot answer this
    // question — its answer changes several times a day.
    const rows = [];
    for (const run of runs) {
      // Muhurta is a daylight act: the 30 minutes of rising sign that
      // `lagnaRuns` carries past sunset are shown by the vivaha card, not here.
      const runEnd = Math.min(run.endMin, p.sunsetMin == null ? run.endMin : p.sunsetMin);
      if (runEnd - run.startMin < 2) continue;
      const edges = new Set([run.startMin, runEnd]);
      for (const k of kaals) {
        if (k.startMin > run.startMin && k.startMin < runEnd) edges.add(k.startMin);
        if (k.endMin > run.startMin && k.endMin < runEnd) edges.add(k.endMin);
      }
      for (const sl of chog) {
        if (sl.startMin > run.startMin && sl.startMin < runEnd) edges.add(sl.startMin);
        if (sl.endMin > run.startMin && sl.endMin < runEnd) edges.add(sl.endMin);
      }
      for (const piece of WHEN.cutAtNakshatraChange(run.startMin, runEnd, ctx)) {
        if (piece.start > run.startMin && piece.start < runEnd) edges.add(piece.start);
      }
      const marks = [...edges].sort((a, b) => a - b);
      for (let i = 1; i < marks.length; i++) {
        const from = marks[i - 1], to = marks[i];
        if (to - from < 2) continue;
        const mid = (from + to) / 2;
        const midMs = dayStart + mid * 60000;
        const signName = E.SIGNS[run.sign].name;
        const benefics = VIV.beneficsBySign(midMs, state.profile.ayanamsa)[run.sign] || [];
        const preferred = purpose.lagnas.includes(signName);
        const kaal = kaals.find(k => from < k.endMin && to > k.startMin);
        const mo = moon(from);
        const tara = DAILY.taraBala(janma, mo.nakIndex);
        const slot = slotAt(mid);
        const goodSlot = slot && (slot.quality === 'best' || slot.quality === 'good');
        const chosen = Math.abs(Math.ceil(from) - w.startMin) <= 1 && Math.abs(Math.floor(to) - w.endMin) <= 1;
        const verdicts = [
          preferred ? null : 'not a ' + v.purposeLabel.toLowerCase() + ' lagna',
          benefics.length ? null : 'no benefic rising',
          kaal ? 'Rahu Kaal / Gulika / Yamaganda' : null,
          goodSlot ? null : 'no favourable Choghadiya',
          tara.group === 'unfavourable' ? tara.name + ' tara is refused' : null
        ].filter(Boolean);
        rows.push({ from, to, signName, benefics, slot, tara, verdicts, chosen });
      }
    }
    const body = rows.map(r => `<div class="kv ${r.chosen ? 'when-chosen' : ''}">
        <span class="k"><strong class="num">${esc(r.chosen ? w.from : hhmmSafe(r.from))}–${esc(r.chosen ? w.to : hhmmSafe(r.to))}</strong> ${esc(r.signName)}${r.chosen ? ' · <span class="pill gold">this window</span>' : ''}
          <br><span class="tiny muted">${r.benefics.length ? esc(r.benefics.join(', ')) + ' rising' : 'no benefic'} · ${r.slot ? esc(r.slot.name) + ' ' + esc(r.slot.quality) : '—'} · ${esc(r.tara.name)} tara</span></span>
        <span class="v tiny" style="text-align:right;max-width:44%;color:${r.verdicts.length ? 'var(--muted-2)' : 'var(--tulsi)'}">${r.verdicts.length ? esc(r.verdicts.join('; ')) : r.chosen ? 'offered' : 'passes every window-level screen'}</span>
      </div>`).join('');
    openSheet(`
      <div class="sheet-head"><h2>Why not another minute?</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <p class="small muted">${esc(w.date)} at ${esc(coords.label)}. The rising sign changes every couple of hours, the Moon changes nakshatra once a day, the Choghadiya slot changes every eighth of the daylight and Rahu Kaal moves with sunrise — so the same day offers a handful of usable intervals and refuses the rest. Every interval below is constant on all four answers, and the one the desk offered is marked.</p>
      <div class="card" style="margin-top:10px">${body || '<p class="small muted">No rising-sign run could be computed for this day.</p>'}</div>
      <p class="tiny muted">Sunrise ${esc(p.sunrise || '—')} · sunset ${esc(p.sunset || '—')} · Rahu Kaal ${esc(p.rahuKaal || '—')}. A window ends where a screen stops holding, which is why it can end before the lagna does.</p>
    `);
  }

  function hhmmSafe(minutes) {
    const total = Math.round(((minutes % 1440) + 1440) % 1440);
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }

  function numerologyData(c) {
    const key = [profileKey(state.profile), state.profile.name || ''].join('|');
    if (state.numerology && state.numerology.key === key) return state.numerology.value;
    let value = null, error = null;
    try { value = NUM.full(state.profile, c); } catch (err) { error = err; }
    state.numerology = { key, value, error };
    return value;
  }

  function numerologyCard(c) {
    const n = numerologyData(c);
    if (!n) return computeError('अंक ज्योतिष · Numerology', state.numerology && state.numerology.error);
    const steps = x => (x.steps && x.steps.length > 1 ? x.steps.join(' \u2192 ') : String(x.total));
    const row = (k, x) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v num">${esc(x.display || x.value)} <span class="muted tiny">${esc(steps(x))}</span></span></div>`;
    const nameRows = n.name && !n.name.empty
      ? row('Name \u00b7 Pythagorean', n.name.pythagorean) + row('Name \u00b7 Chaldean', n.name.chaldean)
        + `<div class="kv"><span class="k">Soul urge / personality</span><span class="v num">${n.name.soulUrge.value} / ${n.name.personality.value} <span class="muted tiny">vowels / consonants</span></span></div>`
        + (n.name.agree ? '' : '<p class="tiny muted" style="margin-top:5px">The two tables disagree about this spelling \u2014 that is normal, and the reason both are printed rather than one chosen for you.</p>')
      : `<p class="small muted">${esc(n.name.note)}</p>`;
    const checkRow = x => `<div class="kv"><span class="k">Number ${esc(x.display)} \u2192 ${esc(x.graha)} <span class="deva">${esc(x.grahaDeva || '')}</span></span><span class="v" style="text-align:right;max-width:62%">${esc(x.line)}</span></div>`;
    return `<div class="card jump-target" id="chart-numerology" tabindex="-1">
        <div class="card-head"><h2>\u0905\u0902\u0915 \u091c\u094d\u092f\u094b\u0924\u093f\u0937 \u00b7 Numerology</h2><span class="pill">arithmetic, not astronomy</span></div>
        ${row('Janma (birth) number', n.birth)}
        ${n.destiny ? row('Bhagya (destiny) number', n.destiny) : ''}
        ${nameRows}
        ${n.checks.length ? `<div class="section-title" style="margin-top:10px">The number's graha, in your chart</div>${n.checks.map(checkRow).join('')}` : ''}
        <p class="tiny muted" style="margin-top:8px">A number is arithmetic on a date and a spelling; the chart is not. Both are shown, and the card never converts either into advice. Hash <code>${esc(n.determinismHash)}</code>.</p>
      </div>`;
  }

  function namaksharaCard(c) {
    if (!NAMA) return computeError('नाम अक्षर · Your name syllable', 'name-syllable module not loaded');
    let expected = null;
    try { expected = NAMA.forMoon(c); } catch (err) { expected = null; }
    if (!expected) return computeError('नाम अक्षर · Your name syllable', 'birth Moon could not be read');
    const row = (k, v) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`;
    const res = state.namaResult;
    let resultBlock = '';
    if (res) {
      const matches = (res.lookup && res.lookup.matches) || [];
      if (!matches.length) {
        resultBlock = `<p class="small muted" style="margin-top:9px">${esc((res.lookup && res.lookup.note) || '')}</p>`;
      } else {
        const lines = matches.map(m => {
          const mine = m.index === expected.index;
          return `<div class="kv"><span class="k">${esc(m.deva)} ${esc(m.latin)} <span class="muted">· ${esc(m.aliases && m.aliases.length ? '(' + m.aliases.join('/') + ')' : '')}</span></span><span class="v tiny ${mine ? 'gold-text' : ''}">${esc(m.nakshatra)} pada ${m.pada} · ${esc(m.signDeva)} ${esc(m.signName)}${mine ? ' · <strong>your birth pada</strong>' : ''}</span></div>`;
        }).join('');
        const verdict = res.matchesBirthPada
          ? `<p class="small" style="margin-top:8px"><strong class="gold-text">✓ Begins with your birth-Moon syllable</strong> — ${esc(expected.deva)} ${esc(expected.latin)} (${esc(expected.nakshatra)} pada ${expected.pada}, ${esc(expected.signName)} rashi).</p>`
          : `<p class="small muted" style="margin-top:8px">Begins with the syllable above, not your birth-Moon syllable (${esc(expected.deva)} ${esc(expected.latin)} · ${esc(expected.nakshatra)} pada ${expected.pada}).${res.sameSign ? ' Same Moon sign either way.' : ''}</p>`;
        resultBlock = `<div style="margin-top:6px">${lines}</div>${verdict}
          <p class="tiny muted" style="margin-top:5px">${esc(res.lookup.note || '')}${matches.length > 1 ? ' Every candidate the spelling allows is listed; the row order is nakshatra order, not a ranking.' : ''}</p>`;
      }
    }
    /* The whole table, grouped by nakshatra. Collapsed by default: it is a
     * reference to dip into, not a wall to scroll past on the Chart tab. */
    const tableRows = [];
    for (let i = 0; i < 27; i++) {
      const rs = NAMA.byNakshatra(i);
      tableRows.push(`<div class="kv"><span class="k">${esc(rs[0].nakshatra)}</span><span class="v tiny num">${rs.map(r => `${esc(r.deva)} ${esc(r.latin)} <span class="muted">(${esc(r.signName.slice(0, 2))})</span>`).join(' · ')}</span></div>`);
    }
    return `<div class="card jump-target" id="chart-namakshara" tabindex="-1">
        <div class="card-head"><h2>नाम अक्षर · Your name syllable</h2><span class="pill gold">108 padas</span></div>
        ${row('Your birth-Moon syllable', `<strong>${esc(expected.deva)} ${esc(expected.latin)}</strong> <span class="muted tiny">the sound a name from this pada traditionally begins with</span>`)}
        ${row('Pada', `${esc(expected.nakshatra)} pada ${expected.pada} · lord ${esc(expected.nakshatraLord)}`)}
        ${row('Moon sign of the pada', `${esc(expected.signDeva)} ${esc(expected.signName)} · lord ${esc(expected.signLord)}`)}
        ${expected.aliases.length ? row('Regional spellings of the same sound', `${expected.aliases.map(esc).join(' / ')} <span class="muted tiny">accepted by the checker below, labelled as variants</span>`) : ''}
        <label class="field" style="margin-top:11px"><span>Check a name — yours, or one you are considering</span>
          <input id="namaInput" maxlength="60" placeholder="Type a name, e.g. Charu, Vaibhav, चारु…" value="${esc(state.namaName || '')}" autocomplete="off"></label>
        <div class="row wrap" style="margin-top:2px">
          <button class="btn primary grow" type="button" data-action="nama-check">Check the spelling</button>
          <button class="btn sm ghost" type="button" data-action="nama-check-profile">Use the profile name</button>
        </div>
        ${resultBlock}
        <details style="margin-top:10px">
          <summary class="tiny" style="cursor:pointer">All 108 name syllables, by nakshatra <span class="muted">(sign in brackets)</span></summary>
          <div style="margin-top:6px">${tableRows.join('')}</div>
        </details>
        <p class="tiny muted" style="margin-top:8px">${esc(NAMA.NOTES[0])} ${esc(NAMA.NOTES[1])} Hash <code>${esc(NAMA.TABLE_HASH)}</code>.</p>
      </div>`;
  }

  function calMonthKey() {
    if (state.calMonth) return state.calMonth;
    return localToday().slice(0, 7);
  }

  function calendarData(c) {
    const coords = todayCoords();
    const key = [profileKey(state.profile), calMonthKey(), todayPlaceKey()].join('|');
    if (state.calendar && state.calendar.key === key) return state.calendar.value;
    let value = null, error = null;
    try {
      const [y, m] = calMonthKey().split('-').map(Number);
      value = CAL.month(y, m - 1, {
        latitude: coords.latitude, longitude: coords.longitude,
        utcOffsetMinutes: coords.utcOffsetMinutes,
        ayanamsa: state.profile.ayanamsa, today: localToday()
      });
    } catch (err) { error = err; }
    state.calendar = { key, value, error };
    return value;
  }

  function calendarCard() {
    const m = calendarData();
    if (!m) return computeError('पंचांग पत्रिका · Panchang calendar', state.calendar && state.calendar.error);
    const today = m.today;
    const sel = state.calDay || today || (m.days[0] && m.days[0].date);
    const head = m.weekdays.map(w => `<div class="cal-head">${esc(w[0])}</div>`).join('');
    const cell = d => {
      if (!d) return '<div class="cal-cell blank"></div>';
      const t = d.tithiNumber
        ? (d.tithiNumber <= 15 ? 'S' : 'K') + (d.tithiNumber <= 15 ? d.tithiNumber : d.tithiNumber - 15)
        : '\u00b7';
      const cls = ['cal-cell', d.isToday ? 'today' : '', sel === d.date ? 'sel' : '', d.festivals.length ? 'has-fest' : ''].filter(Boolean).join(' ');
      return `<button class="${cls}" data-action="cal-day" data-value="${d.date}" title="${esc((d.tithi || '') + ' \u00b7 ' + (d.nakshatra || '') + (d.festivals.length ? ' \u00b7 ' + d.festivals.map(f => f.name).join(', ') : ''))}">
        <span class="cal-day">${d.day}</span>
        <span class="cal-tithi">${esc(t)}</span>
        <span class="cal-nak">${esc((d.nakshatra || '').slice(0, 3))}</span>
        <span class="cal-dot"></span>
      </button>`;
    };
    const grid = m.weeks.map(w => w.map(cell).join('')).join('');
    const selDay = m.days.find(d => d.date === sel);
    const detail = selDay ? `<div class="card">
        <div class="card-head"><h2>${esc(selDay.date)} \u00b7 ${esc(selDay.weekdayName)}</h2>
          <span class="pill ${selDay.festivals.length ? 'gold' : ''}">${selDay.festivals.length ? esc(selDay.festivals.map(f => f.name).join(', ')) : 'no festival'}</span></div>
        <div class="kv"><span class="k">Tithi</span><span class="v">${esc(selDay.tithi || '\u2014')}</span></div>
        <div class="kv"><span class="k">Nakshatra</span><span class="v">${esc(selDay.nakshatra || '\u2014')}</span></div>
        <div class="kv"><span class="k">Sunrise / Sunset</span><span class="v num">${selDay.sunrise ? esc(selDay.sunrise) + ' / ' + esc(selDay.sunset) : 'polar day or night'}</span></div>
        <div class="kv"><span class="k">Rahu Kaal</span><span class="v num">${esc(selDay.rahuKaal || '\u2014')}</span></div>

        ${(() => {
          // The selected day, not today: computed on tap, never inside the grid loop.
          let w = null;
          try {
            const co = todayCoords();
            w = PAN.dayWindows(selDay.date, co.latitude, co.longitude, co.utcOffsetMinutes, state.profile.ayanamsa, null);
          } catch (err) { w = null; }
          if (!w) return '';
          return `<div class="kv"><span class="k">Durmuhurta</span><span class="v tiny num">${esc(windowsText(w.durmuhurta, selDay.sunrise ? 'none that day' : 'no sunrise that day'))}</span></div>
          <div class="kv"><span class="k">Bhadra</span><span class="v tiny num">${esc(windowsText(w.bhadra))}</span></div>
          <div class="kv"><span class="k">Varjyam</span><span class="v tiny num">${esc(windowsText(w.varjyam))}</span></div>
          <div class="kv"><span class="k">Amrit Kaal</span><span class="v tiny num">${esc(windowsText(w.amrit))}</span></div>`;
        })()}
        ${selDay.festivals.map(f => `<p class="tiny" style="margin-top:7px"><strong>${esc(f.name)}</strong> <span class="deva">${esc(f.deva || '')}</span><br><span class="muted">${esc(f.rule || '')} \u2014 ${esc(f.note || '')}</span></p>`).join('')}
      </div>` : '';
    return `<div class="card jump-target" id="today-calendar">
        <div class="card-head"><h2>\u092a\u0902\u091a\u093e\u0902\u0917 \u092a\u0924\u094d\u0930\u093f\u0915\u093e \u00b7 Panchang calendar</h2>
          <span class="pill">${m.festivals.length} festival${m.festivals.length === 1 ? '' : 's'}</span></div>
        <div class="row between" style="margin-bottom:8px">
          <button class="btn sm ghost" data-action="cal-prev" aria-label="Previous month">\u2039</button>
          <span class="small num" style="font-weight:700">${esc(m.label)}</span>
          <button class="btn sm ghost" data-action="cal-next" aria-label="Next month">\u203a</button>
        </div>
        <div class="cal">${head}${grid}</div>
        <p class="tiny muted" style="margin-top:8px">Each cell is the tithi at sunrise (S = Shukla, K = Krishna, then the number within the fortnight) and the first three letters of the nakshatra; a gold dot marks a festival. Tap a day for its panchang. Hash <code>${esc(m.determinismHash)}</code>.</p>
      </div>
      ${detail}`;
  }

  function rashifalData() {
    const key = [profileKey(state.profile), localToday()].join('|');
    if (state.rashi && state.rashi.key === key) return state.rashi.value;
    let value = null, error = null;
    try { value = RF.all(Date.now(), { ayanamsa: state.profile.ayanamsa, moonSign: null }); }
    catch (err) { error = err; }
    state.rashi = { key, value, error };
    return value;
  }

  function rashifalCard(c) {
    const r = rashifalData();
    if (!r) return computeError('राशिफल · All twelve Moon signs', state.rashi && state.rashi.error);
    const mine = c.byName.Moon.sign;
    const pinned = state.rashiSign !== null && state.rashiSign !== undefined;
    const sign = pinned ? state.rashiSign : mine;
    const row = r.signs[sign];
    const basis = state.rashiBasis === 'Sun' ? 'Sun' : 'Moon';
    // Sign-first tiles (1.2): English + Devanagari name, the settled count as
    // a bar, and a Sade Sati badge where one runs — the ten-second scan a
    // first-time visitor does, with the disputed node rows kept out of the
    // headline number. Exactly one tile per sign.
    const signTiles = r.signs.map(s => {
      const pct = Math.round((s.settledFavourable / 7) * 100);
      return `<button class="sign-tile${s.sign === sign ? ' sel' : ''}" type="button" data-action="rashi" data-value="${s.sign}" aria-pressed="${s.sign === sign ? 'true' : 'false'}" title="${esc(s.tally)}">
        <span class="st-deva">${esc(s.signDeva)}</span>
        <span class="st-name">${esc(s.signName)}${s.sign === mine ? ' \u2022' : ''}</span>
        <span class="st-count">${s.settledFavourable}/7 settled favourable${s.disputedFavourable ? ' + ' + s.disputedFavourable + ' disputed' : ''}</span>
        <span class="st-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
        ${s.sadeSati ? `<span class="st-sade">Sade Sati \u00b7 ${esc(s.sadeSati)}</span>` : ''}
      </button>`;
    }).join('');
    const rows = row.rows.map(x => `<div class="kv">
        <span class="k">${esc(x.deva)} ${esc(x.graha)} ${x.retrograde ? '\u211e' : ''} <em class="deva" style="opacity:.65">· ${esc(x.signName)}</em></span>
        <span class="v tiny num">${x.house}${x.house === 1 ? 'st' : x.house === 2 ? 'nd' : x.house === 3 ? 'rd' : 'th'}
          <span class="${x.favourable ? 'gold-text' : 'muted'}">${x.favourable ? '\u00b7 favourable' : '\u00b7 not favourable'}</span>
          ${x.disputed ? '<em class="deva" style="opacity:.6">· disputed</em>' : ''}</span>
      </div>`).join('');
    const basisBtn = (v, label) => `<button class="btn sm ${basis === v ? 'primary' : ''}" type="button" data-action="rashi-basis" data-value="${v}" aria-pressed="${basis === v ? 'true' : 'false'}">${label}</button>`;
    return `<div class="card jump-target" id="today-rashifal" tabindex="-1">
        <div class="card-head"><h2>\u0930\u093e\u0936\u093f\u092b\u0932 \u00b7 Your sign today \u00b7 All twelve Moon signs \u2014 no birth details needed</h2><span class="pill">today</span></div>
        <p class="tiny muted" style="margin-bottom:8px">Tap your sign: your <strong>Moon sign</strong> if you know it (the \u2022 marks the chart\u2019s Moon), or your <strong>Sun sign</strong> from your birthday if you don\u2019t. Your pick is remembered on this device only. The count reads <em>settled</em> favourable transits \u2014 Rahu/Ketu are disputed in the texts and counted separately, never folded into the headline.</p>
        <div class="row wrap" style="gap:5px;margin-bottom:8px" role="group" aria-label="Which sign you picked">
          ${basisBtn('Moon', 'Moon sign')}
          ${basisBtn('Sun', 'Sun sign (from my birthday)')}
          ${pinned && sign !== mine ? `<button class="btn sm ghost" type="button" data-action="rashi-mine">Use my chart Moon \u00b7 ${esc(r.signs[mine].signName)}</button>` : ''}
        </div>
        <div class="sign-tiles">${signTiles}</div>
        <div class="row between wrap" style="margin-bottom:6px">
          <span class="pill gold">${esc(row.signDeva)} ${esc(row.signName)}${row.sign === mine ? ' \u00b7 your chart\u2019s Moon' : ''} \u00b7 ${basis} sign as picked</span>
          <span class="tiny muted">${esc(row.tally)}</span>
          <button class="btn sm ghost" type="button" data-action="copy-rashifal" title="Copy this sign's rashifal as plain text — for WhatsApp or status">⧉ Copy for WhatsApp</button>
        </div>
        ${rows}
        <div class="row wrap" style="margin-top:9px">
          <button class="btn sm primary" type="button" data-action="share-rashi">Share this sign\u2019s receipt</button>
          <button class="btn sm ghost" type="button" data-action="rashi-mine" ${pinned && sign !== mine ? '' : 'hidden'}>Back to my Moon sign</button>
        </div>
        <p class="tiny muted" style="margin-top:7px">Favourable houses are the classical ones (Phaladeepika 26 and the standard gochar texts) counted from the sign; Rahu and Ketu are marked disputed because the texts disagree about them. The count is a classification, not a forecast \u2014 see the notes below. Hash <code>${esc(r.determinismHash)}</code>.</p>
      </div>`;
  }

  /* -------- Day planner + next 30 days (1.2): cached like the glance -------- */
  function plannerData() {
    const tc = todayCoords();
    const key = [localToday(), todayPlaceKey(), state.profile.ayanamsa || 'Lahiri'].join('|');
    if (state.planner && state.planner.key === key) return state.planner.value;
    let value = null, error = null;
    try { value = DP.planForDate(localToday(), tc.latitude, tc.longitude, tc.utcOffsetMinutes, state.profile.ayanamsa, Date.now()); }
    catch (err) { error = err; }
    state.planner = { key, value, error };
    return value;
  }

  function plannerCard() {
    const plan = plannerData();
    if (!plan) return computeError('दिन योजना · Day planner', state.planner && state.planner.error);
    const tc = todayCoords();
    const lensKind = state.plannerLens || 'all';
    const segs = DP.lens(plan, lensKind);
    const lensBtn = (v, label) => `<button class="btn sm ${lensKind === v ? 'primary' : ''}" type="button" data-action="planner-lens" data-value="${v}" aria-pressed="${lensKind === v ? 'true' : 'false'}">${label}</button>`;
    const segRow = s => `<div class="plan-row${s.past ? ' past' : ''}${s.isNow ? ' now' : ''}">
        <span class="pr-time num">${esc(s.start)}\u2013${esc(s.end)}</span>
        <span class="pr-body"><span class="pr-name">${esc(s.deva)} ${esc(s.name)}${s.isNow ? '<span class="plan-now-badge">NOW</span>' : ''}</span>
        <span class="pr-sub"><span class="${s.quality === 'best' ? 'q-best' : s.quality === 'avoid' ? 'q-avoid' : ''}">${esc(s.quality)}</span> \u00b7 lord ${esc(s.lord || '\u2014')} \u00b7 ${esc(s.period)}${s.flags.length ? ' \u00b7 overlaps ' + esc(s.flags.join(', ')) : ''}</span></span>
      </div>`;
    const headFacts = plan.polar
      ? '<p class="small muted">No sunrise or sunset at this latitude today (polar day/night), so there are no sunrise-anchored windows to lay out \u2014 Satya prints that instead of a generic table.</p>'
      : `<div class="kv"><span class="k">Sunrise / Sunset</span><span class="v tiny num">${esc(plan.sunrise)} / ${esc(plan.sunset)} \u00b7 next sunrise ${esc(plan.nextSunrise || '\u2014')}</span></div>
        <div class="kv"><span class="k">Rahu Kaal</span><span class="v tiny num">${esc(plan.rahuKaal || '\u2014')}${plan.now.inRahuKaal ? ' \u00b7 <strong class="gold-text">active now</strong>' : ''}</span></div>
        ${plan.now.hora ? `<div class="kv"><span class="k">Hora now</span><span class="v tiny">${esc(plan.now.hora.lord)} \u00b7 ${esc(plan.now.hora.start)}\u2013${esc(plan.now.hora.end)}</span></div>` : ''}
        ${plan.nextGood ? `<div class="kv"><span class="k">${plan.nextGood.isNow ? 'Good to begin now' : 'Good to begin next'}</span><span class="v tiny">${esc(plan.nextGood.deva)} ${esc(plan.nextGood.name)} \u00b7 ${esc(plan.nextGood.start)}\u2013${esc(plan.nextGood.end)} (${esc(plan.nextGood.quality)})</span></div>` : ''}`;
    return `<div class="card jump-target" id="today-planner" tabindex="-1">
        <div class="card-head"><h2>\u0926\u093f\u0928 \u092f\u094b\u091c\u0928\u093e \u00b7 Day planner</h2><span class="pill">${esc(tc.label)}</span></div>
        ${headFacts}
        <div class="row wrap" style="gap:5px;margin:9px 0" role="group" aria-label="Planner lens">
          ${lensBtn('all', 'All day')}
          ${lensBtn('good', 'Good to begin')}
          ${lensBtn('avoid', 'Avoid windows')}
        </div>
        ${segs.length ? segs.map(segRow).join('') : '<p class="small muted">No segments match this lens today.</p>'}
        <div class="row wrap" style="margin-top:9px">
          <button class="btn sm primary" type="button" data-action="share-plan">Share today\u2019s planner</button>
        </div>
        <p class="tiny muted" style="margin-top:7px">${esc(plan.notes[1])} Computed for ${esc(tc.label)} on ${esc(plan.date)}. Hash <code>${esc(plan.determinismHash)}</code>.</p>
      </div>`;
  }

  function outlookData(c) {
    const tc = todayCoords();
    const key = [profileKey(state.profile), localToday(), todayPlaceKey()].join('|');
    if (state.outlookCache && state.outlookCache.key === key) return state.outlookCache.value;
    let value = null, error = null;
    try {
      value = DP.outlook(c, Date.now(), {
        days: 30, latitude: tc.latitude, longitude: tc.longitude,
        utcOffsetMinutes: tc.utcOffsetMinutes, ayanamsa: state.profile.ayanamsa
      });
    } catch (err) { error = err; }
    state.outlookCache = { key, value, error };
    return value;
  }

  function outlookCard(c) {
    const out = outlookData(c);
    if (!out) return computeError('अगले 30 दिन · Next 30 days', state.outlookCache && state.outlookCache.error);
    const showAll = !!state.outlookAll;
    const list = showAll ? out.events : out.events.slice(0, 12);
    const KIND_LABEL = { contact: 'Contact', ingress: 'Ingress', station: 'Station', dasha: 'Dasha', festival: 'Festival', grahan: 'Grahan' };
    const rows = list.map(e => `<div class="kv">
        <span class="k num"><strong>${esc(e.date)}</strong> <span class="outlook-kind">${esc(KIND_LABEL[e.kind] || e.kind)}</span></span>
        <span class="v tiny" style="text-align:right;max-width:64%"><strong>${esc(e.title)}</strong>${e.detail ? '<br><span class="muted">' + esc(e.detail) + '</span>' : ''}</span>
      </div>`).join('');
    const countsLine = Object.entries(out.counts || {}).map(([k, n]) => `${n} ${(KIND_LABEL[k] || k).toLowerCase()}${n === 1 ? '' : 's'}`).join(' \u00b7 ');
    return `<div class="card jump-target" id="today-outlook" tabindex="-1">
        <div class="card-head"><h2>\u0905\u0917\u0932\u0947 30 \u0926\u093f\u0928 \u00b7 Next 30 days, dated</h2><span class="pill gold">${out.events.length} dated facts</span></div>
        <p class="tiny muted" style="margin-bottom:6px">${esc(out.fromDate)} \u2192 ${esc(out.toDate)} \u00b7 ${esc(countsLine)}. The monthly page other apps sell as prose, answered with dates you can check in the sky.</p>
        ${rows || '<p class="small muted">Nothing dated falls in this window \u2014 which is itself the honest answer some months.</p>'}
        <div class="row wrap" style="margin-top:9px">
          <button class="btn sm primary" type="button" data-action="outlook-ics">Add to my calendar (.ics)</button>
          <button class="btn sm" type="button" data-action="share-outlook">Share the list</button>
          ${out.events.length > 12 ? `<button class="btn sm ghost" type="button" data-action="outlook-toggle" aria-expanded="${showAll ? 'true' : 'false'}">${showAll ? 'Show fewer' : 'Show all ' + out.events.length}</button>` : ''}
        </div>
        <p class="tiny muted" style="margin-top:7px">${esc(out.notes[1])} Hash <code>${esc(out.determinismHash)}</code>.</p>
      </div>`;
  }

  function rashifalOutlookData(c) {
    const key = [profileKey(state.profile), localToday()].join('|');
    if (state.rashifalOutlook && state.rashifalOutlook.key === key) return state.rashifalOutlook.value;
    let value = null, error = null;
    try {
      value = RF.outlook(Date.now(), {
        ayanamsa: state.profile.ayanamsa, days: 30, moonSign: c.byName.Moon.sign
      });
    } catch (err) { error = err; }
    state.rashifalOutlook = { key, value, error };
    return value;
  }

  function rashifalOutlookCard(c) {
    const o = rashifalOutlookData(c);
    if (!o) return computeError('राशिफल · The next 30 days', state.rashifalOutlook && state.rashifalOutlook.error);
    const mine = c.byName.Moon.sign;
    const rows = o.signs.map(s => `<div class="kv">
        <span class="k">${esc(s.signDeva)} ${esc(s.signName)}${s.sign === mine ? ' <span class="pill gold" style="margin-left:4px">your Moon</span>' : ''}</span>
        <span class="v tiny num">today <strong>${s.today}</strong> of 9 · week avg ${s.weekAvg} · 30d avg ${s.monthAvg} · range ${s.monthMin}–${s.monthMax} · best ${esc(s.bestDate)}${s.sadeSatiNow ? ` · <span class="gold-text">Sade Sati ${esc(s.sadeSatiNow)}</span>` : ''}</span>
      </div>`).join('');
    const changes = o.changes.length
      ? o.changes.map(ch => `<div class="kv"><span class="k num">${esc(ch.date)}</span><span class="v tiny">${esc(ch.deva)} ${esc(ch.graha)} entered ${esc(ch.toSignName)} <span class="muted">from ${esc(ch.fromSignName)}</span>${ch.retrograde ? ' ℞' : ''}</span></div>`).join('')
      : '<p class="small muted">No Sun, Mercury, Venus, Mars, Jupiter, Saturn or node changes sign in this window at daily sampling.</p>';
    return `<div class="card jump-target" id="today-rashifal-outlook" tabindex="-1">
        <div class="card-head"><h2>राशिफल · The next 30 days, as a table</h2><span class="pill num">${esc(o.fromDate)} → ${esc(o.toDate)}</span></div>
        ${rows}
        <div class="section-title" style="margin-top:10px">Sign changes that move the counts</div>
        ${changes}
        <p class="tiny muted" style="margin-top:7px">${esc(o.notes[0])} ${esc(o.notes[1])} Hash <code>${esc(o.determinismHash)}</code>.</p>
      </div>`;
  }

  /** Local datetime-local value ('YYYY-MM-DDTHH:MM') for a UTC instant at the profile offset. */
  function localInputValue(utcMs) {
    const off = Number(state.profile.utcOffsetMinutes) || 0;
    return new Date(utcMs + off * 60000).toISOString().slice(0, 16);
  }

  /** The instant the sky explorer is showing: the chosen moment, else now. */
  function skyMomentMs(c) {
    if (state.skyAt) {
      try {
        const ms = E.toUtcMs(state.skyAt, Number(state.profile.utcOffsetMinutes) || 0);
        if (isFinite(ms)) return ms;
      } catch (err) { /* fall through to now */ }
    }
    return Date.now();
  }

  function skyData(c) {
    const ms = skyMomentMs(c);
    const key = [profileKey(state.profile), Math.floor(ms / 60000)].join('|');
    if (state.sky && state.sky.key === key) return state.sky.value;
    let value = null, error = null;
    try { value = TT.explore(c, ms); } catch (err) { error = err; }
    state.sky = { key, value, error };
    return value;
  }

  function skyCard(c) {
    const s = skyData(c);
    if (!s) return computeError('\u0915\u093e\u0932 \u092f\u093e\u0924\u094d\u0930\u093e \u00b7 Sky at any moment', state.sky && state.sky.error);
    const off = Number(state.profile.utcOffsetMinutes) || 0;
    const timeLocal = new Date(s.at + off * 60000).toISOString().slice(11, 16);
    const weekdayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][s.weekday];
    const dashaText = s.beforeBirth
      ? 'before birth — no dasha running'
      : s.dasha.unavailable
        ? 'no computed dasha for this instant'
        : `${s.dasha.maha} / ${s.dasha.antara} dasha`;
    const rows = s.sky.map(r => `<div class="kv">
        <span class="k">${esc(r.deva)} ${esc(r.graha)} ${r.retrograde ? '\u211e' : ''}
          <em class="deva" style="opacity:.7"> \u00b7 ${r.fromMoon}m/${r.fromLagna}l</em></span>
        <span class="v tiny num">${esc(r.signName)} ${r.degree.toFixed(2)}\u00b0${r.sameSignAsNatal ? '' : ' <span class="gold-text">\u00b7 not natal sign</span>'}</span>
      </div>`).join('');
    const contacts = s.contacts.slice(0, 10);
    const contactBlock = contacts.length
      ? contacts.map(x => `<div class="kv">
          <span class="k">${esc(x.transitDeva)} ${esc(x.transit)} <em class="deva" style="opacity:.7">\u00b7 ${esc(x.label)}</em></span>
          <span class="v tiny num">natal ${esc(x.natalDeva)} ${esc(x.natal)} <span class="muted">\u00b7 orb ${x.orb.toFixed(2)}\u00b0</span></span>
        </div>`).join('')
      : '<p class="small muted">No transiting graha is within orb of a natal point at this instant.</p>';
    const labelBlock = s.labels.length
      ? s.labels.map(l => `<div class="kv"><span class="k">${esc(l.name)}</span><span class="v tiny ${l.tone === 'good' ? 'gold-text' : 'muted'}">${esc(l.tone)}</span></div>`).join('')
      : '';
    const p = s.panchang;
    const panchangBlock = p ? `<div class="section-title" style="margin:11px 0 4px">That day\u2019s panchang</div>
        <div class="kv"><span class="k">Tithi</span><span class="v num">${esc(p.tithi || '\u2014')}</span></div>
        <div class="kv"><span class="k">Nakshatra at sunrise</span><span class="v num">${esc(p.nakshatra || '\u2014')}</span></div>
        <div class="kv"><span class="k">Sunrise / Sunset</span><span class="v num">${p.sunrise ? esc(p.sunrise) + ' / ' + esc(p.sunset) : 'polar day or night'}</span></div>
        <div class="kv"><span class="k">Rahu Kaal</span><span class="v num">${esc(p.rahuKaal || '\u2014')}</span></div>` : '';
    return `<div class="card jump-target" id="today-sky-explorer" tabindex="-1">
        <div class="card-head"><h2>\u0915\u093e\u0932 \u092f\u093e\u0924\u094d\u0930\u093e \u00b7 Sky at any moment</h2><span class="pill gold num">${esc(s.date)} ${esc(timeLocal)}</span></div>
        <div class="row wrap" style="margin-bottom:9px">
          <input id="skyAtInput" type="datetime-local" value="${esc(state.skyAt || localInputValue(s.at))}" aria-label="Moment to measure">
          <button class="btn sm primary" data-action="sky-cast">Measure sky</button>
          <button class="btn sm ghost" data-action="sky-preset" data-value="now">Now</button>
          <button class="btn sm ghost" data-action="sky-preset" data-value="birth">Birth moment</button>
          <button class="btn sm ghost" data-action="sky-preset" data-value="+30d">+30 days</button>
          <button class="btn sm ghost" data-action="sky-preset" data-value="+365d">+1 year</button>
        </div>
        <div class="kv"><span class="k">Moment</span><span class="v num">${esc(s.date)} \u00b7 ${esc(weekdayName)} \u00b7 ${esc(timeLocal)} at ${esc(s.place)}</span></div>
        <div class="kv"><span class="k">Age then</span><span class="v num">${s.beforeBirth ? Math.abs(s.ageYears).toFixed(2) + ' years before birth' : s.ageYears.toFixed(2) + ' years'}</span></div>
        <div class="kv"><span class="k">Running then</span><span class="v">${esc(dashaText)}</span></div>
        ${s.skyAscendant ? `<div class="kv"><span class="k">Lagna at that moment</span><span class="v num">${esc(s.skyAscendant.signName)} ${s.skyAscendant.degree.toFixed(2)}\u00b0 <span class="muted tiny">at the birth place, then</span></span></div>` : ''}
        <div class="kv"><span class="k">Moon then</span><span class="v num">${esc(s.moon.signName)} \u00b7 ${esc(s.moon.nakshatra)} \u00b7 ${s.moon.illumination}% lit</span></div>
        <div class="section-title" style="margin:11px 0 4px">Transit grahas against your chart</div>
        ${rows}
        <div class="section-title" style="margin:11px 0 4px">Tightest contacts at that instant</div>
        ${contactBlock}
        ${labelBlock ? `<div class="section-title" style="margin:11px 0 4px">Classical flags then</div>${labelBlock}` : ''}
        ${panchangBlock}
        <p class="tiny muted" style="margin-top:8px">${esc(s.notes[0])} ${esc(s.notes[1])} Hash <code>${esc(s.determinismHash)}</code>.</p>
      </div>`;
  }

  /** The 30-second summary: cached per profile + day, factual rows only. */
  function glanceData(c, todayBrief) {
    const key = [profileKey(state.profile), localToday(), state.profile.birthTimeCertainty || ''].join('|');
    if (state.glance && state.glance.key === key) return state.glance.value;
    let value = null, error = null;
    try {
      const saturnRow = todayBrief && todayBrief.sky ? todayBrief.sky.find(r => r.graha === 'Saturn') : null;
      value = GL.summarize(c, {
        nowMs: Date.now(),
        shadbala: shadbalaData(c),
        yogas: yogaData(c),
        transitLabels: todayBrief ? todayBrief.labels : [],
        saturnFromMoon: saturnRow ? saturnRow.fromMoon : NaN,
        certainty: state.profile.birthTimeCertainty || 'Exact'
      });
    } catch (err) { error = err; }
    state.glance = { key, value, error };
    return value;
  }

  function glanceCard(c, todayBrief) {
    const g = glanceData(c, todayBrief);
    if (!g) return computeError('एक दृष्टि · At a glance', state.glance && state.glance.error);
    const rows = g.rows.map(r => `<div class="kv glance-row${r.tone ? ' ' + r.tone : ''}">
        <span class="k">${r.deva ? `<span class="deva">${esc(r.deva)}</span> ` : ''}${esc(r.label)}</span>
        <span class="v" style="text-align:right;max-width:62%"><strong>${esc(r.value)}</strong><br><span class="tiny muted">${esc(r.detail)}</span></span>
      </div>`).join('');
    return `<div class="card gold jump-target" id="today-glance">
      <div class="card-head"><h2>एक दृष्टि · Your chart at a glance</h2><span class="pill gold">30 seconds</span></div>
      ${rows}
      <div class="row wrap" style="margin-top:10px">
        <button class="btn sm primary" data-action="goto" data-tab="chart">Full chart</button>
        <button class="btn sm ghost" data-action="goto" data-tab="more" data-target="more-dasha">Dasha timeline</button>
        <button class="btn sm ghost" data-action="goto" data-tab="more" data-target="more-shadbala">Shadbala</button>
        <button class="btn sm ghost" data-action="share-card">Share card</button>
      </div>
      <p class="tiny muted" style="margin-top:8px">${esc(g.note)} Hash <code>${esc(g.determinismHash)}</code>.</p>
    </div>`;
  }

  function labLocation() {
    const p = state.profile;
    return {
      latitude: p.latitude, longitude: p.longitude, zoneId: p.zoneId || '',
      utcOffsetMinutes: p.utcOffsetMinutes, place: p.place
    };
  }

  function labMomentMs() {
    if (state.labAt) {
      try {
        let off = Number(state.profile.utcOffsetMinutes) || 0;
        if (state.profile.zoneId && ATLAS.STANDARD[state.profile.zoneId] !== undefined) {
          off = ATLAS.offsetForLocal(state.profile.zoneId, state.labAt);
        }
        const ms = E.toUtcMs(state.labAt, off);
        if (isFinite(ms)) return ms;
      } catch (err) { /* fall through to the current instant */ }
    }
    return Date.now();
  }

  function labData() {
    const at = labMomentMs(), p = labLocation();
    const key = JSON.stringify([p.latitude, p.longitude, p.zoneId, p.utcOffsetMinutes, Math.floor(at / 60000)]);
    if (state.lab && state.lab.key === key) return state.lab.value;
    let value = null, error = null;
    try {
      value = {
        snapshot: SKY.snapshot(at, p),
        phases: SKY.nextPhases(at, p, 8),
        moonEvents: SKY.nextMoonEvents(at, p, 4)
      };
    } catch (err) { error = err; }
    state.lab = { key, value, error };
    return value;
  }

  /* The Sky Atlas is the same instant/place as Sky Lab, projected onto a dome.
   * Keyed to the minute so re-renders (a toggle, a scroll) reuse the model
   * instead of recomputing 332 star positions each time. */
  function atlasData() {
    const at = labMomentMs(), p = labLocation();
    const key = JSON.stringify(['atlas', p.latitude, p.longitude, Math.floor(at / 60000)]);
    if (state.atlas && state.atlas.key === key) return state.atlas.value;
    let value = null, error = null;
    try { value = SKYM.build(at, p, { size: 340 }); } catch (err) { error = err; }
    state.atlas = { key, value, error };
    return value;
  }

  /* Calibration report is a pure function of the ledger, so cache it on the
   * ledger's own seal: any edit to a claim invalidates it exactly. */
  function calibrationData(entries) {
    const key = CALIB.seal(entries);
    if (state.calibration && state.calibration.key === key) return state.calibration.value;
    let value = null, error = null;
    try { value = CALIB.report(entries); } catch (err) { error = err; }
    state.calibration = { key, value, error };
    return value;
  }

  function labLocalInput(at) {
    const local = SKY.localInfo(at, labLocation());
    return local.date + 'T' + local.time;
  }

  function compass(azimuth) {
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(SKY.mod(azimuth, 360) / 45) % 8];
  }

  function utcOffsetLabel(minutes) {
    const sign = minutes < 0 ? '-' : '+';
    const abs = Math.abs(Math.round(minutes));
    return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  }

  /** A real phase drawing: the terminator is sampled from the phase angle. */
  function moonPhaseSvg(phase) {
    const r = 42, cx = 60, cy = 60, elong = SKY.mod(phase.elongation || 0, 360);
    const waxing = elong < 180, q = waxing ? elong : 360 - elong;
    const direction = waxing ? 1 : -1, terminator = Math.cos(q * Math.PI / 180);
    const samples = [];
    for (let i = 0; i <= 40; i++) samples.push(-r + (2 * r * i) / 40);
    const point = (x, y) => `${(cx + x).toFixed(2)},${(cy + y).toFixed(2)}`;
    const term = samples.map(y => point(direction * terminator * Math.sqrt(Math.max(0, r * r - y * y)), y));
    const limb = samples.slice().reverse().map(y => point(direction * Math.sqrt(Math.max(0, r * r - y * y)), y));
    const path = 'M' + term.concat(limb).join(' L') + ' Z';
    return `<svg class="moon-phase" viewBox="0 0 120 120" role="img" aria-label="${esc(phase.name)}, ${phase.illumination}% illuminated">
      <circle cx="60" cy="60" r="43" fill="#171321" stroke="#A9761F" stroke-width="1.2"/>
      <path d="${path}" fill="#F6CE78"/>
      <circle cx="45" cy="43" r="7" fill="#A9761F" opacity=".18"/><circle cx="73" cy="67" r="10" fill="#A9761F" opacity=".14"/><circle cx="51" cy="82" r="5" fill="#A9761F" opacity=".18"/>
      <circle cx="60" cy="60" r="43" fill="none" stroke="#F6CE78" stroke-opacity=".45" stroke-width=".8"/>
    </svg>`;
  }

  /* ---------------- Sky Atlas (offline all-sky chart) ----------------
   * Every other astrology app shows you wheels of symbols. This shows the sky
   * itself — the actual dome over your actual place, drawn from the same
   * ephemeris as the kundli, with 332 real stars and constellation lines.
   * It is deliberately observational: nothing here is a forecast. */
  const ATLAS_LAYERS = [
    ['figures', 'Constellations'],
    ['ecliptic', 'Ecliptic & equator'],
    ['grid', 'Altitude rings'],
    ['labels', 'Names']
  ];

  function skyAtlasCard() {
    const a = atlasData();
    if (!a) return computeError('सब आकाश · All-sky chart', state.atlas && state.atlas.error);
    const up = a.stars.filter(s => s.above);
    const named = up.filter(s => s.name).sort((x, y) => x.mag - y.mag).slice(0, 6);
    const condition = a.skyCondition === 'daylight'
      ? ['daylight', 'Sun up — stars washed out']
      : a.skyCondition === 'twilight'
        ? ['twilight', 'Civil twilight']
        : ['night', 'Dark sky'];
    return `<div class="card gold sky-atlas" id="sky-atlas">
      <div class="card-head"><h2>सब आकाश · All-sky chart</h2><span class="pill ${condition[0] === 'night' ? 'teal' : condition[0] === 'daylight' ? '' : 'gold'}">${esc(condition[1])}</span></div>
      <div class="sky-atlas-frame">${SKYM.renderSvg(a, state.atlasShow)}</div>
      <div class="row wrap" role="group" aria-label="Chart layers" style="margin-top:8px">
        ${ATLAS_LAYERS.map(([key, label]) => `<button class="btn sm ${state.atlasShow[key] ? 'primary' : 'ghost'}" data-action="sky-layer" data-value="${key}" aria-pressed="${!!state.atlasShow[key]}">${esc(label)}</button>`).join('')}
      </div>
      <p class="tiny muted" style="margin-top:8px">Zenith at the centre, horizon at the rim. North is up and <strong>east is on the left</strong>, because you are looking up at the dome rather than down at a map. Rings are 30° and 60° altitude. ${up.length} of ${a.stars.length} plotted stars are above the horizon right now; constellations are simple stick figures, not official IAU boundaries.</p>
      <div class="kv"><span class="k">Sun altitude</span><span class="v num">${a.sunAltitude.toFixed(1)}°</span></div>
      <div class="kv"><span class="k">Moon</span><span class="v num tiny">${esc(a.phase.name)} · ${a.phase.illumination.toFixed(0)}% lit · ${a.moon.aboveHorizon ? 'above ' + a.moon.altitude.toFixed(0) + '°' : 'below horizon'}</span></div>
      ${named.length ? `<div class="kv"><span class="k">Brightest stars up now</span><span class="v tiny num">${named.map(x => esc(x.name) + ' ' + x.altitude.toFixed(0) + '°').join(' · ')}</span></div>` : ''}
      <p class="tiny muted" style="margin-top:7px">Star positions: Gaia DR3 / Hipparcos / Yale BSC5 via TSC1 lite (Apache-2.0), propagated to epoch 2027.0. Chart hash <code>${esc(a.determinismHash)}</code> — the same instant and place always draw the same sky. No network request is made.</p>
    </div>`;
  }

  /** The horizon dome: real alt/az plus natal house cusps along the ecliptic. */
  function domeCard(c, s) {
    const loc = labLocation();
    const d = DOME.dome(s.at, loc, { chart: c });
    const above = d.bodies.filter(b => b.aboveHorizon).length;
    const step = (h, label) => `<button class="btn sm ghost" type="button" data-action="dome-step" data-hours="${h}">${label}</button>`;
    return `<div class="card sky-dome-card" id="sky-dome" tabindex="-1">
      <div class="card-head"><h2>खगोल गुम्बद · The sky above you</h2><span class="pill ${d.light.key === 'night' ? 'teal' : 'gold'}">${esc(d.light.label)} · ${above} above</span></div>
      <div class="sky-dome-frame">${DOME.svg(d, { showHouses: state.domeOverlay })}</div>
      <div class="row wrap" style="margin-top:9px">
        ${step(-3, '−3h')} ${step(-1, '−1h')} ${step(0, 'Now')} ${step(1, '+1h')} ${step(3, '+3h')}
        <button class="btn sm ${state.domeOverlay ? 'primary' : 'ghost'}" type="button" data-action="dome-overlay" aria-pressed="${state.domeOverlay}">Natal cusps ${state.domeOverlay ? 'on' : 'off'}</button>
      </div>
      <p class="tiny muted" style="margin-top:8px">Azimuthal equidistant horizon from your saved coordinates: north at top, horizon at the gold ring, Sun altitude ${d.sun.altitude.toFixed(1)}°. ${state.domeOverlay ? 'Teal ticks are your natal house cusps converted to this instant’s ecliptic — where those degrees lie in tonight’s sky, not your birth horizon.' : 'Natal house cusps are hidden.'} Hash <code>${esc(d.determinismHash)}</code>.</p>
    </div>`;
  }

  /** The sky dome for the Sky Lab moment, with natal grahas overlaid when a chart exists. */
  function skyDomeCard(at) {
    if (!ZENDOME) return '';
    let natal = null;
    try { const c = safeChart(); if (c && c.byName) natal = c; } catch (err) { natal = null; }
    let d = null;
    try { d = ZENDOME.dome(at, labLocation(), { natal, size: 340 }); } catch (err) { return ''; }
    const lines = d.bodies.map(b => `<li><strong>${esc(b.name)}</strong> <span class="muted">${esc(b.deva)}</span> · ${b.aboveHorizon ? `${b.altitude.toFixed(0)}° above at ${esc(b.compass)}` : 'below the horizon'}${b.meanNode ? ' <span class="muted tiny">(mean node)</span>' : ''}</li>`).join('');
    return `
      <div class="card">
        <div class="card-head"><h2>आकाश मंडल · Sky dome</h2><span class="pill teal">computed</span></div>
        <p class="small muted">Looking up from ${esc(d.location.place)}: North at top, East at left. Dashed rings and dim dots are below the horizon. ${natal ? 'Diamonds show your birth-time grahas, projected onto today\'s sky.' : 'Add a birth chart to overlay your natal grahas.'}</p>
        <div class="dome-wrap">${ZENDOME.svg(d, { showNatal: !!natal })}</div>
        <details class="small" style="margin-top:8px"><summary>Positions and method</summary>
          <ul class="dome-list">${lines}</ul>
          <p class="tiny muted">${d.notes.map(esc).join(' ')}</p>
          <p class="tiny muted">Dome hash <code>${esc(d.determinismHash)}</code> · Sun rise/set: ${(() => { const r = ZENDOME.riseSet(at, labLocation(), 'Sun'); return (r.rise ? esc(r.rise.local.time) : '—') + ' / ' + (r.set ? esc(r.set.local.time) : '—'); })()}</p>
        </details>
      </div>`;
  }

  function viewSky() {
    const d = labData();
    if (!d) return computeError('आकाश प्रयोगशाला · Sky Lab', state.lab && state.lab.error);
    const s = d.snapshot, phase = s.phase, p = s.location;
    const bodyRows = s.bodies.map(b => `<div class="kv sky-body">
      <span class="k"><strong>${esc(b.name)}</strong> <span class="muted tiny">${esc(b.signName)} ${b.degreeInSign.toFixed(1)}°</span></span>
      <span class="v num"><span class="pill ${b.aboveHorizon ? 'teal' : ''}">${b.aboveHorizon ? 'above' : 'below'}</span> ${b.altitude.toFixed(1)}° <span class="muted tiny">${compass(b.azimuth)} ${b.azimuth.toFixed(0)}°</span></span>
    </div>`).join('');
    const phaseRows = d.phases.map(e => `<div class="kv sky-event">
      <span class="k"><strong>${esc(e.name)}</strong></span>
      <span class="v num">${esc(e.local.date)} · ${esc(e.local.time)} <span class="muted tiny">${esc(utcOffsetLabel(e.local.offsetMinutes))}</span></span>
    </div>`).join('');
    const moonRows = d.moonEvents.length ? d.moonEvents.map(e => `<div class="kv sky-event">
      <span class="k"><strong>${esc(e.name)}</strong></span>
      <span class="v num">${esc(e.local.date)} · ${esc(e.local.time)}</span>
    </div>`).join('') : '<p class="small muted">No moonrise or moonset in the next 14 days at this latitude. Polar day/night can suppress both crossings; Satya does not invent a time.</p>';
    return `
      <div class="section-title">आकाश प्रयोगशाला · Sky Lab</div>
      <div class="card gold sky-hero">
        <div class="sky-hero-grid">
          ${moonPhaseSvg(phase)}
          <div>
            <div class="tiny muted" style="letter-spacing:1.5px">चंद्र चरण · MOON PHASE</div>
            <h1>${esc(phase.name)}</h1>
            <div class="sky-illumination num">${phase.illumination.toFixed(1)}<span>% illuminated</span></div>
            <p class="tiny muted">${phase.waxing ? 'Waxing' : 'Waning'} · elongation ${phase.elongation.toFixed(1)}° · Moon ${Math.round(phase.moonDistanceKm).toLocaleString('en-IN')} km from Earth</p>
          </div>
        </div>
        <div class="row between wrap" style="margin-top:10px">
          <span class="pill">${esc(s.local.date)} · ${esc(s.local.time)} at ${esc(p.place)}</span>
          <span class="pill teal">computed locally</span>
        </div>
      </div>

      ${domeCard(safeChart(), s)}

      ${skyDomeCard(s.at)}
      <div class="card">
        <div class="card-head"><h2>Measure a different moment</h2><span class="pill">your place</span></div>
        <div class="row wrap">
          <input id="labAtInput" type="datetime-local" value="${esc(state.labAt || labLocalInput(s.at))}" aria-label="Sky Lab moment">
          <button class="btn sm primary" data-action="lab-cast">Measure</button>
          <button class="btn sm ghost" data-action="lab-now">Now</button>
        </div>
        <p class="tiny muted" style="margin-top:8px">The phase, horizon and event lists below all use this same instant and your saved coordinates. Time-zone DST is evaluated at each event.</p>
      </div>

      ${skyAtlasCard()}

      <div class="card">
        <div class="card-head"><h2>Above the horizon</h2><span class="pill">geometric centre · tropical signs</span></div>
        <p class="tiny muted" style="margin-bottom:7px">Altitude is measured from the horizon; azimuth is counted north through east. Sign names are tropical, not the kundli's sidereal signs. “Above” does not mean visible through daylight, buildings or clouds.</p>
        ${bodyRows}
      </div>

      <div class="card">
        <div class="card-head"><h2>चंद्र उदय · Next moonrise & moonset</h2><span class="pill gold">standard horizon</span></div>
        ${moonRows}
        <p class="tiny muted" style="margin-top:7px">Solved from the Moon's changing altitude, including parallax and the usual upper-limb/refraction correction. These are observing times, not muhurta.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>चंद्र चरण · Next Moon phases</h2><span class="pill">next 8 exact instants</span></div>
        ${phaseRows}
        <div class="row wrap" style="margin-top:11px">
          <button class="btn sm primary" data-action="lab-export">Add events to calendar (.ics)</button>
        </div>
        <p class="tiny muted" style="margin-top:8px">New, first quarter, full and last quarter are bisected from the same ephemeris as the kundli. Calendar UIDs are stable, so re-exporting updates rather than duplicates events. Hash <code>${esc(s.determinismHash)}</code>.</p>
      </div>

      <div class="notice"><strong>Astronomy, not astrology.</strong> Sky Lab reports what the sky is doing; it does not turn a Moon phase or a planet above the horizon into a prediction about you. Positions are apparent geocentric VSOP87/ELP-2000 values with topocentric horizon correction. No network request is made.</div>`;
  }

  /* ---------------- Reminders: dated facts, on this device ---------------- */
  const REMINDER_KEY = 'satya.reminders.v1';
  function reminderPrefs() {
    try { return REMIND.normalisePrefs(JSON.parse(localStorage.getItem(REMINDER_KEY) || 'null')); }
    catch (err) { return REMIND.normalisePrefs(null); }
  }
  function saveReminderPrefs(prefs) {
    try { localStorage.setItem(REMINDER_KEY, JSON.stringify(REMIND.normalisePrefs(prefs))); } catch (err) { /* private mode */ }
  }
  function rahuReminderInput() {
    try {
      const day = panchangToday();
      if (!day || !day.kaal || !day.kaal.rahu || day.polar) return null;
      const win = day.kaal.rahu;
      const nowMin = GL.localMinutes(Date.now(), todayOffset());
      const startMs = Date.parse(localToday() + 'T00:00:00Z') - todayOffset() * 60000 + win.startMin * 60000;
      return { atMs: startMs, endAtMs: startMs + (win.endMin - win.startMin) * 60000,
               start: win.start, end: win.end, running: GL.todayWindows(day, nowMin).inRahuKaal };
    } catch (err) { return null; }
  }
  function remindersData(c) {
    let contacts = [], ingresses = [];
    try { const y = yearAheadData(c); contacts = y.contacts || []; ingresses = y.ingresses || []; }
    catch (err) { /* year-ahead unavailable: dasha, ledger and Rahu Kaal still answer */ }
    return REMIND.build({
      majors: (c.dasha && c.dasha.major) || [],
      entries: L.getEntries(),
      contacts, ingresses,
      rahu: rahuReminderInput()
    }, Date.now(), reminderPrefs());
  }
  function fireDueNotifications(c) {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const prefs = reminderPrefs();
      if (!prefs.notify) return;
      const due = REMIND.notifiable(remindersData(c), prefs);
      if (!due.length) return;
      for (const it of due) { try { new Notification('Satya · ' + it.title, { body: it.detail }); } catch (err) { /* headless */ } }
      saveReminderPrefs(REMIND.recordNotified(prefs, due));
    } catch (err) { /* notifications are an enhancement; the Today list is the feature */ }
  }
  function remindersCard(c) {
    let res;
    try { res = remindersData(c); }
    catch (err) { return computeError('सूचना · Reminders', err); }
    const prefs = reminderPrefs();
    const kindLabel = { dasha: 'Dasha changes', ledger: 'Ledger due', rahu: 'Rahu Kaal today', contacts: 'Transits & ingresses' };
    const shown = res.items.slice(0, 6);
    const rows = shown.length ? shown.map(it => `<div class="kv"><span class="k num">${esc(it.dateISO)}${it.due ? ' · <em class="deva">due</em>' : ''}<br><strong>${esc(it.title)}</strong></span><span class="v tiny" style="text-align:right;max-width:62%">${esc(it.detail)}<br><span class="muted">${esc(it.source)}</span></span></div>`).join('')
      : '<p class="small muted">Nothing dated is due. When a dasha changes, a ledger window closes, Rahu Kaal begins or a slow graha reaches your chart, it will be listed here with its date and its source.</p>';
    const notifyState = typeof Notification === 'undefined' ? 'unsupported'
      : Notification.permission === 'granted' ? 'on' : Notification.permission === 'denied' ? 'denied' : 'off';
    return `<div class="card jump-target" id="today-reminders" tabindex="-1">
        <div class="card-head"><h2>सूचना · Reminders</h2><span class="pill ${res.due.length ? 'gold' : ''}">${res.due.length ? res.due.length + ' due' : res.count + ' upcoming'}</span></div>
        ${rows}
        <div class="row wrap" style="margin-top:10px" role="group" aria-label="Reminder kinds">
          ${REMIND.KINDS.map(k => `<button class="btn sm ${prefs[k] ? 'primary' : 'ghost'}" type="button" data-action="reminder-toggle" data-value="${k}" aria-pressed="${!!prefs[k]}">${esc(kindLabel[k] || k)} ${prefs[k] ? 'on' : 'off'}</button>`).join('')}
        </div>
        <div class="row wrap" style="margin-top:7px">
          <span class="tiny muted">Look ahead:</span>
          ${[30, 90, 180].map(d => `<button class="btn sm ${prefs.horizonDays === d ? 'primary' : 'ghost'}" type="button" data-action="reminder-horizon" data-value="${d}" aria-pressed="${prefs.horizonDays === d}">${d} days</button>`).join('')}
          ${notifyState === 'on' ? '<span class="pill teal">Notifications on · once per item</span>'
            : notifyState === 'unsupported' ? '<span class="tiny muted">This browser has no Notification API — this list still works.</span>'
            : notifyState === 'denied' ? '<span class="tiny muted">Notifications are blocked in this browser — this list still works.</span>'
            : '<button class="btn sm" type="button" data-action="reminder-notify">Enable notifications</button>'}
        </div>
        <p class="tiny muted" style="margin-top:8px">Dated facts computed on this device — a dasha boundary, a ledger window closing, Rahu Kaal at your place, an exact transit. Nothing is pushed from a server, nothing is marked scary, and each item fires at most once. Hash <code>${esc(res.hash)}</code>.</p>
      </div>`;
  }

  function viewToday() {
    const c = safeChart();
    const t = todayData(c);
    if (!t) {
      return computeError('आज · Today', state.today && state.today.error);
    }
    const next = nextDates(c);
    const d = dailyData(c);
    const p = t.panchang;
    const dw = dayWindowsToday();   // Durmuhurta / Bhadra / Varjyam / Amrit Kaal, one memo
    const profile = state.profile;
    // The Moon's house (m) is a fact about the sky; the Lagna's (l) is a fact
    // about the birth *time*. When the time is not settled, mark the l numbers
    // as provisional rather than printing them with the same confidence.
    const lagnaWin = lagnaWindowFor(state.profile);
    const lagnaShaky = !lagnaWin.certain;
    const panchangRow = (label, value) => `<div class="kv"><span class="k">${esc(label)}</span><span class="v num">${esc(value || '\u2014')}</span></div>`;
    const skyRows = t.sky.map(r => `<div class="kv">
        <span class="k">${esc(r.deva)} ${esc(r.graha)} ${r.retrograde ? '\u211e' : ''}
          <em class="deva" style="opacity:.7"> \u00b7 ${r.fromMoon}m/${r.fromLagna}l${lagnaShaky ? '?' : ''}</em></span>
        <span class="v tiny num ${r.movedSign || r.flipped ? 'gold-text' : 'muted'}">${esc(r.signName)} ${r.degree.toFixed(2)}\u00b0${r.movedSign ? ' \u00b7 sign' : ''}${r.flipped ? ' \u00b7 \u211e' : ''}</span>
      </div>`).join('');
    // The "changed since" window is yesterday's 24 h unless the last visit was
    // long enough ago that naming it beats calling it yesterday.
    const changedDays = t.windowHours / 24;
    const sinceVisit = !!(t.sinceIsVisit && changedDays >= 1.5);
    const changedHead = sinceVisit
      ? '\u092a\u093f\u091b\u0932\u0940 \u092c\u093e\u0930 \u0938\u0947 \u0915\u094d\u092f\u093e \u092c\u0926\u0932\u093e \u00b7 What changed since your last visit'
      : '\u0915\u0932 \u0938\u0947 \u0915\u094d\u092f\u093e \u092c\u0926\u0932\u093e \u00b7 What changed since yesterday';
    const changedBlock = t.changed.length
      ? t.changed.map(r => `<div class="kv"><span class="k">${esc(r.deva)} ${esc(r.graha)}</span><span class="v tiny">${
          [r.movedSign ? 'entered ' + esc(r.signName) : '', r.flipped ? (r.retrograde ? 'turned retrograde' : 'turned direct') : ''].filter(Boolean).join(' \u00b7 ')
        }</span></div>`).join('')
      : `<p class="small muted">No graha changed sign and none turned retrograde ${t.sinceIsVisit ? 'since your last visit' : 'in the last 24 hours'}. Most days are like this.</p>`;
    const labelBlock = t.labels.length
      ? t.labels.map(l => `<div class="kv"><span class="k">${esc(l.name)}</span><span class="v tiny ${l.tone === 'good' ? 'gold-text' : 'muted'}">${esc(l.tone)}</span></div>`).join('')
      : '<p class="small muted">No classical transit flag applies today. That is the usual answer, and it is not a bad one.</p>';
    // "Right now, measured": the instant inside the local day, the running
    // classical day-part, the Moon's phase geometry, how far the current
    // Vimshottari periods have elapsed, and any Ledger window that has run
    // its course. Facts and clocks only — this card makes no claim about
    // how the day will go, and says so.
    const live = t.live || {};
    const phase = live.moonPhase || {};
    const hora = live.hora || null;
    const chog = live.choghadiya || null;
    let dashaNow = null;
    try { dashaNow = dashaData(); } catch (err) { dashaNow = null; }
    const chain = dashaNow && dashaNow.vimsottari ? dashaNow.vimsottari.chain : [];
    const maha = chain[0] || null;
    const antar = chain[1] || null;
    const mahaProg = periodProgress(maha, t.at);
    const antarProg = periodProgress(antar, t.at);
    const due = dueEntries();
    const plansDue = dueIntentions();
    const arcPct = live.percent == null ? null : Math.max(0, Math.min(100, live.percent));
    const arcRow = arcPct == null
      ? `<p class="tiny muted" style="margin-top:5px">${live.segment === 'night' && live.minutesToEnd != null
          ? `Night segment · sunrise in <strong>${esc(fmtCountdown(live.minutesToEnd))}</strong> (at ${esc(live.endsAt || p.sunrise || '—')})`
          : 'No sunrise/sunset segment is available at this latitude today, so no day arc is shown.'}</p>`
      : `<div class="bar live-bar" role="img" aria-label="${esc(live.segment === 'day' ? 'Daylight' : 'Night')} is ${esc(Math.round(arcPct))}% elapsed"><span style="width:${arcPct}%"></span></div>
         <div class="row between tiny muted" style="margin-top:4px"><span>${esc(live.segment === 'day' ? 'sunrise ' + (p.sunrise || '') : 'sunset ' + (p.sunset || ''))}</span><span>${esc(Math.round(arcPct))}% · ${esc(live.segment)} ends ${esc(live.endsAt || '—')}${live.minutesToEnd != null ? ' · in ' + esc(fmtCountdown(live.minutesToEnd)) : ''}</span></div>`;
    const liveCard = `
      <div class="card jump-target" id="today-live" tabindex="-1">
        <div class="card-head"><h2>अभी · Right now, measured</h2><span class="pill gold num">${esc(live.localTime || '')} ${esc(live.segment || '')}</span></div>
        ${arcRow}
        <div style="margin-top:8px">
          ${phase.name ? `<div class="kv"><span class="k">Moon phase</span><span class="v tiny">${esc(phase.name)} · ${esc(phase.illumination)}% lit · ${esc(phase.elongation)}° from the Sun${phase.daysToNextExact != null ? ` · ${phase.daysToNextExact === 0 ? 'exact phase now' : 'next exact phase in ~' + esc(phase.daysToNextExact) + 'd'}` : ''}</span></div>` : ''}
          ${hora ? `<div class="kv"><span class="k">Hora (planetary hour)</span><span class="v tiny">${esc(DEVA[hora.lord || hora.name] || '')} ${esc(hora.lord || hora.name)} · ${esc(hora.start)}–${esc(hora.end)}</span></div>` : ''}
          ${chog ? `<div class="kv"><span class="k">Choghadiya (${esc(live.choghadiyaPeriod || '')})</span><span class="v tiny">${esc(chog.deva || '')} ${esc(chog.name)} · ${esc(chog.quality || '')} · lord ${esc(chog.lord || '—')} · ${esc(chog.start)}–${esc(chog.end)}</span></div>` : ''}
          <div class="kv"><span class="k">Rahu Kaal</span><span class="v tiny ${live.rahuKaalActive ? 'gold-text' : ''}">${live.rahuKaalActive ? 'Active now' : 'Not now'} · ${esc(live.rahuKaal || p.rahuKaal || '—')}</span></div>
          <div class="kv"><span class="k">Avoid window now</span><span class="v tiny ${dw && dw.avoidNow.length ? 'gold-text' : 'muted'}">${dw
            ? (dw.avoidNow.length
              ? esc(dw.avoidNow.map(w => w.name + ' \u2014 until ' + w.end).join('  \u00b7  '))
              : 'None of Durmuhurta, Bhadra or Varjyam is running')
            : 'not computable at this latitude and date'}</span></div>
          ${maha ? `<div class="kv" style="border-bottom:0;padding-bottom:2px"><span class="k">Vimshottari now</span><span class="v tiny">${chain.slice(0, 3).map(x => esc(x.lord)).join(' › ')}</span></div>
          <div class="tiny muted row between"><span>${esc(maha.lord)} mahadasha · ${esc(mahaProg.percent)}% elapsed</span><span class="num">ends ${esc(fmtDateMs(maha.end))}</span></div>
          <div class="bar live-bar slim" role="img" aria-label="${esc(maha.lord)} mahadasha is ${esc(mahaProg.percent)} percent elapsed"><span style="width:${mahaProg.percent}%"></span></div>
          ${antar ? `<div class="tiny muted row between" style="margin-top:5px"><span>${esc(antar.lord)} antar · ${esc(antarProg.percent)}% elapsed</span><span class="num">ends ${esc(fmtDateMs(antar.end))}${antarProg.daysRemaining != null ? ' · in ' + esc(antarProg.daysRemaining) + 'd' : ''}</span></div>
          <div class="bar live-bar slim" role="img" aria-label="${esc(antar.lord)} antardasha is ${esc(antarProg.percent)} percent elapsed"><span style="width:${antarProg.percent}%"></span></div>` : ''}` : ''}
          <div class="kv" style="margin-top:6px"><span class="k">Ledger windows passed</span><span class="v tiny ${due.length ? 'gold-text' : 'muted'}">${due.length ? `<strong>${due.length} claim${due.length === 1 ? '' : 's'} ready to resolve</strong>` : 'None — nothing is waiting on an outcome'}</span></div>
          <div class="kv"><span class="k">Reading plans due</span><span class="v tiny ${plansDue.length ? 'gold-text' : 'muted'}">${plansDue.length ? `<strong>${plansDue.length} plan${plansDue.length === 1 ? '' : 's'} ready for review</strong>` : 'None — your next steps are up to date'}</span></div>
        </div>
        ${due.length ? `<button class="btn sm block" style="margin-top:9px" type="button" data-action="goto" data-tab="ledger" data-focus="ledger-due" data-filter="due">Resolve ${due.length} due claim${due.length === 1 ? '' : 's'} in the Ledger</button>` : ''}
        ${plansDue.length ? `<button class="btn sm block" style="margin-top:7px" type="button" data-action="goto" data-tab="ledger" data-focus="ledger-plans">Review ${plansDue.length} reading plan${plansDue.length === 1 ? '' : 's'}</button>` : ''}
        <p class="tiny muted" style="margin-top:7px">Measured, not predicted: hora and choghadiya are classical divisions of this place's day, and the dasha bars show elapsed time — none of it says the day will be good or bad.</p>
      </div>`;
    const weekdayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][t.weekday];
    const hourNow = new Date(t.at + (t.offsetMinutes || 0) * 60000).getUTCHours();
    const greeting = greetingFor(hourNow);
    const sunNow = t.sky.find(r => r.graha === 'Sun');
    const moonNow = t.sky.find(r => r.graha === 'Moon');
    const phaseAngle = sunNow && moonNow
      ? Math.abs(((moonNow.longitude - sunNow.longitude) % 360 + 540) % 360 - 180)
      : null;
    const illumination = phaseAngle === null ? null : Math.round((1 - Math.cos(phaseAngle * Math.PI / 180)) * 50);
    const illuminationLabel = illumination === null ? 'illumination unavailable' : illumination + '% illuminated';
    const heroMoonLabel = t.phase ? t.phase.name + ' · ' + t.phase.illumination + '% illuminated' : illuminationLabel;
    const runningDasha = currentDashaData();
    const comp = companionData(c, t);
    // The banner names the sample profile — that is state.profile (the default
    // when nothing is saved), not `p`, which above is the panchang.
    const prof = state.profile || DEFAULT_PROFILE;
    const profWhen = (prof.birthDateTime || '').slice(0, 16).replace('T', ' ');
    const welcomeHtml = needsOnboarding() ? `
      <div class="card gold">
        <div class="tiny muted" style="letter-spacing:2px">॥ स्वागत ॥ · WELCOME</div>
        <h1 style="margin:4px 0 0">This is a sample chart.</h1>
        <p class="small muted" style="margin-top:6px">Satya is showing <strong>${esc(prof.name || 'a sample')}</strong>'s chart (${esc(prof.place || '')}${profWhen ? ', ' + esc(profWhen) : ''}) so you can look around. Nothing here is yours yet — enter your own birth date, time and place and every screen recomputes for you, on this device only.</p>
        <div class="row wrap" style="margin-top:11px">
          <button class="btn primary grow" type="button" data-action="edit-profile">Enter your birth details</button>
          <button class="btn ghost" type="button" data-action="dismiss-welcome">Explore the sample</button>
        </div>
        <p class="tiny muted" style="margin-top:8px">Don't know your birth time? Save the date and place anyway — Satya marks the time <strong>Unknown</strong> and keeps that uncertainty visible instead of faking precision.</p>
      </div>` : '';

    // The spoken brief is a plain rendering of the same computed facts —
    // assembled here so "Listen" can never drift from what is on screen.
    state.todaySpeak = [
      'Today, ' + t.date + '.',
      (p.paksha ? p.paksha + ' ' : '') + (p.tithi || ''),
      'Moon in ' + t.moon.signName + ', ' + t.moon.nakshatra + ' pada ' + t.moon.pada + (t.phase ? ', ' + t.phase.name + ', ' + t.phase.illumination + ' percent lit' : '') + '.',
      t.dashaNow ? 'Current dasha: ' + t.dashaNow + '.' : '',
      p.rahuKaal ? 'Rahu Kaal today: ' + p.rahuKaal + '.' : '',
      t.changed.length ? 'Changed since yesterday: ' + t.changed.map(r => r.graha + (r.movedSign ? ' entered ' + r.signName : '') + (r.flipped ? (r.retrograde ? ', now retrograde' : ', now direct') : '')).join('; ') + '.' : 'No graha changed sign since yesterday.',
      t.labels.length ? 'Transit flags: ' + t.labels.map(l => l.name).join('; ') + '.' : ''
    ].filter(Boolean).join(' ');

    return `
      ${welcomeHtml}
      <div class="section-title">आज \u00b7 Today</div>
      ${jumpBar([['today-top', 'Overview'], ['today-order', 'In order'], ['today-bigthree', 'Big Three'], ['today-glance', 'At a glance'], ['today-live', 'Right now'], ['today-rashifal', 'Your sign'], ['today-planner', 'Day planner'], ['today-plan', 'Day plan'], ['today-moon', 'Moon today'], ['today-daily-glance', 'Daily briefing'], ['today-panchang', 'Panchang'], ['today-sky', 'Sky now'], ['today-avgochar', 'Gochara'], ['today-changed', 'Changed'], ['today-flags', 'Transit flags'], ['today-numbers', 'Numbers'], ['today-checkin', 'Check-in'], ['today-outlook', 'Next 30 days'], ['today-calendar', 'Calendar'], ['today-grahan', 'Grahan'], ['today-next', 'Next dates']])}
      <div class="card gold home-hero jump-target" id="today-top">
        <div class="today-hero-top">
          <div>
            <div class="hero-greeting">${greeting.deva} · ${greeting.en.toUpperCase()}</div>
            <h1 class="hero-date">${esc(longDate(t.date))} · ${esc(weekdayName)}</h1>
            <div class="small muted num" style="margin-top:2px">${d ? esc(d.greeting) + ', ' + esc(d.name) + ' · ' : ''}${esc(t.date)} · ${esc(weekdayName)} · ${esc(t.place)}</div>
          </div>
          <svg class="diya" viewBox="0 0 64 44" width="72" height="50" role="img" aria-label="A lit diya, a small oil lamp">
            <defs>
              <radialGradient id="diyaFlame" cx="50%" cy="64%" r="58%">
                <stop offset="0%" stop-color="#FFF6C8"/>
                <stop offset="42%" stop-color="#F6CE78"/>
                <stop offset="100%" stop-color="#E8842B"/>
              </radialGradient>
              <linearGradient id="diyaBowl" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#C84B33"/>
                <stop offset="100%" stop-color="#5E1A12"/>
              </linearGradient>
            </defs>
            <path class="flame" d="M32 2.5c5 7.4 6.6 12.6 0 17.4-6.6-4.8-5-10 0-17.4z" fill="url(#diyaFlame)"/>
            <path d="M5 29.5c7.5 8.6 46.5 8.6 54 0 .4 0-7.2 11.5-27 11.5S4.6 29.5 5 29.5z" fill="url(#diyaBowl)" stroke="#E4B04A" stroke-width="1.4" stroke-linejoin="round"/>
            <ellipse cx="32" cy="29.4" rx="23" ry="3.1" fill="#3A0F08" stroke="#E4B04A" stroke-width="1.1"/>
          </svg>
        </div>
        <div class="hero-grid">
          <div class="hero-content">
            <div class="hero-kicker">${esc(greeting.en)}, ${esc(profile.name)} <span>·</span> ${esc(t.date)}</div>
            <h1 class="hero-title">Your sky, clearly<br> understood.</h1>
            <p class="hero-description">A personal briefing for ${esc(t.place)}. Measured now, with the working visible — never a fortune-telling paragraph.</p>
            <div class="hero-actions">
              <button class="btn primary" type="button" data-action="navigate" data-value="chart">Explore my chart ${icon('arrow')}</button>
              <button class="btn ghost" type="button" data-action="navigate" data-value="ask">Ask your chart</button>
            </div>
          </div>
          <div class="hero-side">
            <div class="moon-disc">${moonSvg(t.phase) || icon('moon')}</div>
            <div class="hero-moon-copy"><span class="hero-label">MOON RIGHT NOW</span><strong>${esc(t.moon.signName)}</strong><span>${esc(heroMoonLabel)}</span></div>
          </div>
        </div>
        <div class="hero-facts">
          <div class="hero-fact"><span>Lagna</span><strong>${esc(t.natal.lagnaSignName)}</strong></div>
          <div class="hero-fact"><span>Natal Moon</span><strong>${esc(t.natal.moonSignName)}</strong></div>
          <div class="hero-fact"><span>Birth nakshatra</span><strong>${esc(t.natal.moonNakshatra)}</strong></div>
          <div class="hero-fact"><span>Running dasha</span><strong>${esc(runningDasha.chain[0].lord)} › ${esc(runningDasha.chain[1].lord)}</strong></div>
        </div>
${d ? `<div class="row between wrap" style="margin-top:11px">
          <div class="row" style="gap:10px">${moonSvg(d.moonPhase)}
            <div><div class="small"><strong>${esc(d.moonPhase.phase)}</strong> <span class="muted num">${d.moonPhase.illumination}% lit \u00b7 age ${d.moonPhase.ageDays}d</span></div>
            <div class="tiny muted num">Next new ${d.nextNew ? esc(d.nextNew.date) : '\u2014'} · Next full ${d.nextFull ? esc(d.nextFull.date) : '\u2014'}</div></div></div>
          <button class="btn sm ghost" type="button" data-action="share-briefing">Share briefing</button>
        </div>` : ''}
        <div class="row wrap" style="margin-top:10px">
          <span class="pill">\u0924\u093f\u0925\u093f ${esc(p.tithi || '\u2014')}</span>
          <span class="pill">\u0928\u0915\u094d\u0937\u0924\u094d\u0930 ${esc(p.nakshatra || '\u2014')}</span>
          <span class="pill">\u091a\u0902\u0926\u094d\u0930 ${esc(t.moon.signName)}</span>
          <span class="pill">\u0930\u093e\u0936\u093f ${esc(t.natal.moonSignName)}</span>
          <span class="pill gold">${esc(t.place)}</span>
        </div>
        <div class="hero-actions">
          <button class="btn" type="button" data-action="share-today">\u2197 Share this receipt</button>
        </div>
        <div class="today-brief">
          <div class="today-brief-facts">
            <div class="kv"><span class="k">Moon today</span><span class="v tiny">${esc(t.phase ? t.phase.name : '—')} · ${esc(t.phase ? t.phase.illumination : '—')}% lit</span></div>
            <div class="kv"><span class="k">Moon in</span><span class="v tiny">${esc(t.moon.signName)} · ${esc(t.moon.nakshatra)} pada ${esc(t.moon.pada)}</span></div>
            ${t.dashaNow ? `<div class="kv"><span class="k">Dasha running</span><span class="v tiny">${esc(t.dashaNow)}</span></div>` : ''}
            ${next.length ? `<div class="kv"><span class="k">Next dated contact</span><span class="v tiny num">${esc(next[0].date)} · ${esc(next[0].text)}</span></div>` : ''}
          </div>
        </div>
        <div class="row wrap hero-utility-actions">
          ${state.todayPlace
            ? `<span class="pill gold">📍 ${esc(todayCoords().label)}</span><button class="btn sm ghost" type="button" data-action="today-place-birth">Back to birth place</button>`
            : `<button class="btn sm ghost" type="button" data-action="today-place-current">📍 Use my current place for Today</button>`}
          <button class="btn sm ghost" type="button" data-action="listen-today">🔊 Listen to today's brief</button>
        </div>
        <p class="hero-footnote">${esc(weekdayName)} · ${esc((state.profile.ayanamsa || 'Lahiri'))} ayanamsa · Nothing on this screen is a forecast.${state.todayPlace ? ' The panchang and calendar follow your current place; natal houses still use your birth place and time.' : ''}</p>
      </div>

      ${todayOrderCard(t, due, next, chain)}
      ${bigThreeCard(c, comp)}
      ${glanceCard(c, t)}
      ${liveCard}
      ${remindersCard(c)}
      ${rashifalCard(c)}
      ${plannerCard()}
      ${dayPlanCard(c, comp, t)}
      ${moonTodayCard(c, comp)}
      ${dailyGlanceCard(c, t, d)}
      ${dayNumbersCard(d)}
      ${checkinCard()}

      <div class="card sky-teaser">
        <div class="row between wrap">
          <div><strong>Looking at the actual sky?</strong><div class="tiny muted">Moon phase, horizon and exact observing times · no interpretation</div></div>
          <button class="btn sm primary" type="button" data-action="open-sky">Open Sky Lab ☾</button>
        </div>
      </div>

      <div class="quick-actions" role="group" aria-label="Quick actions">
        <button class="quick-action" type="button" data-action="navigate" data-value="chart">${icon('chart')}<span><strong>Birth chart</strong><small>16 divisional charts</small></span>${icon('arrow', 'quick-arrow')}</button>
        <button class="quick-action" type="button" data-action="jump" data-value="today-panchang">${icon('calendar')}<span><strong>Panchang</strong><small>Today &amp; calendar</small></span>${icon('arrow', 'quick-arrow')}</button>
        <button class="quick-action" type="button" data-action="navigate" data-value="match">${icon('match')}<span><strong>Compatibility</strong><small>36 gunas, fully explained</small></span>${icon('arrow', 'quick-arrow')}</button>
        <button class="quick-action" type="button" data-action="navigate" data-value="ask">${icon('spark')}<span><strong>Ask a question</strong><small>Evidence-backed reading</small></span>${icon('arrow', 'quick-arrow')}</button>
      </div>

      <div class="dashboard-grid">
        <div class="dashboard-column">
      <div class="card jump-target" id="today-panchang">
        <div class="card-head"><h2>\u092a\u0902\u091a\u093e\u0902\u0917 \u00b7 Panchang today</h2><span class="pill">${esc(p.paksha || '')}</span></div>
        ${panchangRow('Tithi', p.tithi)}
        ${panchangRow('Nakshatra', p.nakshatra ? p.nakshatra + (p.nakshatraLord ? ' \u00b7 ' + p.nakshatraLord : '') : '\u2014')}
        ${p.yoga && p.yoga.name ? panchangRow('Yoga', p.yoga.name) : ''}
        ${p.karana && p.karana.name ? panchangRow('Karana', p.karana.name) : ''}
        ${panchangRow('Sunrise / Sunset', p.sunrise ? p.sunrise + ' / ' + p.sunset : 'polar day or night')}
        ${panchangRow('Rahu Kaal', p.rahuKaal || (p.polar ? 'no sunrise, so no Rahu Kaal' : '\u2014'))}
        ${panchangRow('Durmuhurta', dw ? windowsText(dw.durmuhurta, p.polar ? 'no sunrise, so no muhurtas' : 'none today') : '\u2014')}
        ${panchangRow('Bhadra (Vishti)', dw ? windowsText(dw.bhadra, 'none today') : '\u2014')}
        ${panchangRow('Varjyam', dw ? windowsText(dw.varjyam, 'none today') : '\u2014')}
        ${panchangRow('Amrit Kaal', dw ? windowsText(dw.amrit, 'none today') : '\u2014')}
        <p class="tiny muted" style="margin-top:7px">${dw
          ? esc('Durmuhurta slots are Muhurta Chintamani, vivaha-prakarana 52 (the Narada Purana recension is printed in More \u2192 Avoid / prefer). Bhadra is the Vishti karana, computed from the Sun-Moon elongation. Varjyam and Amrit Kaal are four ghatikas of the running nakshatra, where a ghatika is a sixtieth of that nakshatra\'s own transit — so the civil duration moves with the Moon, usually between 78 and 110 minutes.')
          : 'The window maths needs a sunrise; at this latitude and date there is none.'}</p>
      </div>

      <div class="card jump-target" id="today-sky">
        <div class="card-head"><h2>\u0906\u0915\u093e\u0936 \u0905\u092d\u0940 \u00b7 The sky now</h2><span class="pill">from Moon \u00b7 from Lagna${lagnaShaky ? ' (?)' : ''}</span></div>
        ${skyRows}
        <p class="tiny muted" style="margin-top:7px">The two small numbers after each graha are its whole-sign houses: <strong>m</strong> from your natal Moon (the gochar reading) and <strong>l</strong> from your Lagna (the chart reading).${lagnaShaky
          ? ` Your birth time is <strong>${esc(lagnaWin.basis)}</strong>, so the Lagna is not settled — the <strong>l</strong> numbers carry a <strong>?</strong> and are provisional. The <strong>m</strong> numbers and every sign and degree on this card stand regardless: they do not depend on the time of birth.`
          : ''}</p>
      </div>
        </div>
        <div class="dashboard-column">
      <div class="card jump-target" id="today-changed">
        <div class="card-head"><h2>${changedHead}</h2>
          <span class="pill ${t.changed.length ? 'gold' : ''}">${t.changed.length} change${t.changed.length === 1 ? '' : 's'}</span></div>
        ${changedBlock}
        ${sinceVisit ? `<p class="tiny muted" style="margin-top:7px">Compared with your last visit on ${TD.localDate(t.since, t.offsetMinutes)} — ${Math.max(1, Math.floor(changedDays))} day${Math.max(1, Math.floor(changedDays)) === 1 ? '' : 's'} ago. The comparison is between those two instants: a graha that entered a sign and left it again between visits will not appear here.</p>` : ''}
      </div>

      <div class="card jump-target" id="today-flags">
        <div class="card-head"><h2>\u0917\u094b\u091a\u0930 \u0938\u0902\u0915\u0947\u0924 \u00b7 Transit flags</h2><span class="pill">rule-named</span></div>
        ${labelBlock}
      </div>
        </div>
      </div>

      ${outlookCard(c)}
      ${rashifalOutlookCard(c)}
      ${avGocharCard(avGocharData(c, t))}
      ${calendarCard()}
      ${grahanTodayCard(c)}

      <div class="card jump-target" id="today-next">
        <div class="card-head"><h2>\u0906\u0917\u0947 \u0915\u0940 \u0924\u093e\u0930\u0940\u0916\u093c\u0947\u0902 \u00b7 Next exact dates</h2><span class="pill">the next 2 months</span></div>
        ${next.length
          ? next.map(r => `<div class="kv"><span class="k num"><strong>${esc(r.date)}</strong></span><span class="v tiny">${esc(r.text)}</span></div>`).join('')
          : '<p class="small muted">No Saturn or Jupiter contact in the next two months.</p>'}
        <p class="tiny muted" style="margin-top:7px">Bisected to the second from the same ephemeris as everything else; the Chart tab has the full year. Hash <code>${esc(t.determinismHash)}</code>.</p>
      </div>

      ${skyCard(c)}

      <div class="card">
        <div class="card-head"><h2>What this screen will not do</h2><span class="pill">no daily prediction</span></div>
        <ul class="list-clean">${t.notes.map(n => `<li><span class="tiny">${esc(n)}</span></li>`).join('')}</ul>
      </div>`;
  }

  /* ---------------- Views ---------------- */
  function viewChart() {
    const c = safeChart(), p = state.profile;
    let birthPanch;
    try {
      birthPanch = E.panchangForDate((p.birthDateTime || '').slice(0, 10), p.latitude, p.longitude, p.utcOffsetMinutes, p.ayanamsa);
    } catch (err) {
      birthPanch = { weekday: '—', tithi: '—', nakshatra: '—', nakshatraLord: '—', moonSign: '—', sunSign: '—', sunrise: null, sunset: null };
    }
    const dsp = displayChart(c);
    let namaPill = '';
    try {
      const nr = NAMA.forMoon(c);
      namaPill = `<span class="pill">नाम अक्षर ${esc(nr.deva)} ${esc(nr.latin)} · ${esc(nr.nakshatra)} pada ${nr.pada}</span>`;
    } catch (err) { namaPill = ''; }
    const y = yogaData(c);
    const sens = sensitivityData();
    // The inspector belongs to the chart being drawn, not always to D1.
    // Varga grahas carry sign/part degrees rather than natal formattedDegree
    // and dignity fields, so format those two display-only fields here.
    const chartView = dsp.view;
    const sel = chartView.houses[state.selectedHouse - 1] || chartView.houses[0];
    const selPlanets = sel.planets.length
      ? sel.planets.map(n => {
          const pl = chartView.byName[n];
          const degree = pl.formattedDegree || `${Number(pl.degreeInSign || 0).toFixed(2)}°`;
          const dignity = pl.dignity ? ` · ${pl.dignity}` : '';
          return `<div class="kv"><span class="v"><button class="planet-btn" type="button" data-action="planet" data-value="${esc(n)}" aria-label="Inspect ${esc(n)}">${esc(n)}</button>${pl.retrograde ? ' ℞' : ''}${esc(dignity)}</span><span class="k num">${esc(pl.signName)} ${esc(degree)}</span></div>`;
        }).join('')
      : '<p class="small muted">No graha in this house. Its lord is ' + esc(sel.lord) + '.</p>';

    return `
      <div class="section-title">जन्म विवरण · Birth profile</div>
      <div class="card gold profile-card jump-target" id="chart-profile" tabindex="-1">
        <div class="row between">
          <div>
            <div class="tiny muted" style="letter-spacing:2px">॥ जन्म कुंडली ॥</div>
            <h1>${esc(p.name)}</h1>
          </div>
          <div class="row wrap profile-actions"><button class="btn sm ghost" data-action="navigate" data-value="ask">Ask about this chart</button><button class="btn sm" data-action="edit-profile">Edit</button></div>
        </div>
        <div class="grid2" style="margin-top:11px">
          <div class="kv" style="border:0;padding:2px 0"><span class="k">Date</span><span class="v num">${esc((p.birthDateTime || '').slice(0, 10))}</span></div>
          <div class="kv" style="border:0;padding:2px 0"><span class="k">Time</span><span class="v num">${esc((p.birthDateTime || '').slice(11, 16))}</span></div>
          <div class="kv" style="border:0;padding:2px 0"><span class="k">Place</span><span class="v">${esc(p.place)}</span></div>
          <div class="kv" style="border:0;padding:2px 0"><span class="k">Ayanamsa</span><span class="v num">${esc(p.ayanamsa)} ${c.ayanamsa.toFixed(2)}°</span></div>
          <div class="kv" style="border:0;padding:2px 0"><span class="k">Time zone</span><span class="v num">UTC${p.utcOffsetMinutes < 0 ? '-' : '+'}${String(Math.floor(Math.abs(p.utcOffsetMinutes) / 60)).padStart(2, '0')}:${String(Math.abs(p.utcOffsetMinutes) % 60).padStart(2, '0')}${p.zoneId ? ' · ' + esc(p.zoneId) : ''}</span></div>
        </div>
        <div class="row wrap" style="margin-top:10px">
          <span class="pill gold">लग्न ${esc(c.ascendantSignName)} ${c.ascendantDegreeInSign.toFixed(1)}°</span>
          <span class="pill">राशि ${esc(c.byName.Moon.signName)}</span>
          <span class="pill">नक्षत्र ${esc(c.moonNakshatra.name)} ${c.moonNakshatra.pada}</span>
          ${namaPill}
          <span class="pill ${p.birthTimeCertainty === 'Exact' ? 'teal' : 'danger'}">${esc(p.birthTimeCertainty)} time</span>
        </div>
        ${p.birthTimeCertainty === 'Unknown'
          ? '<p class="small muted" style="margin-top:9px">⚠ Birth time unknown — this chart is computed for 12:00 noon, so the Lagna and all house placements can be off by up to a whole sign. Read the planet positions as reliable, the houses as provisional, and use the Ask tab\'s confidence labels accordingly.</p>'
          : p.birthTimeCertainty !== 'Exact'
          ? '<p class="small muted" style="margin-top:9px">⚠ Approximate birth time can shift your Lagna. Every answer below is labelled with this uncertainty; no fake precision.</p>'
          : ''}
      </div>

      <div class="section-title">कुंडली · ${dsp.varga ? dsp.varga.varga + ' ' + dsp.varga.label : 'D1 Rashi'} chart</div>
      <div class="card chart-card jump-target" id="chart-main" tabindex="-1">
        <div class="row wrap varga-row" style="margin-bottom:10px">
          ${Object.values(G.VARGAS).map(v => `<button class="btn sm ${state.varga === v.key ? 'primary' : ''}" data-action="varga" data-value="${v.key}" title="${esc(v.note)}">${v.key} <span class="deva">${v.deva}</span></button>`).join('')}
        </div>
        <div class="row between wrap" style="margin-bottom:10px">
          <div class="segmented style-4" style="flex:1">
            ${C.STYLES.map(st => `<button class="${state.chartStyle === st.key ? 'active' : ''}" data-action="style" data-value="${st.key}" title="${esc(st.note)}" aria-pressed="${state.chartStyle === st.key}">${esc(st.label)}</button>`).join('')}
          </div>
          <button class="btn sm ${state.showDegrees ? 'primary' : ''}" data-action="toggle-degrees">Degrees</button>
        </div>
        <div class="chart-wrap">${chartSvg(dsp.view)}</div>
        <p class="tiny muted varga-note">${(C.STYLES.find(st => st.key === state.chartStyle) || C.STYLES[0]).note} ${dsp.varga
          ? `${dsp.varga.varga} · ${esc(dsp.varga.label)} (${esc(dsp.varga.deva)}) — ${esc(dsp.varga.note)} Lagna ${esc(dsp.varga.ascendantSignName)}.`
          : 'D1 · Rashi — the birth chart itself.'} Whole sign houses throughout.</p>
        <div class="row between small muted">
          <span>Whole Sign houses · ${esc(state.profile.ayanamsa)} ayanamsa</span>
          <div class="row wrap" style="gap:6px;justify-content:flex-end">
            <button class="btn sm ghost" data-action="preview-kundli">Preview kundli</button>
            <button class="btn sm ghost" data-action="chart-image">Chart image</button>
            <button class="btn sm primary" data-action="export-kundli">Export full report</button>
            <button class="btn sm ghost" data-action="share-card">Share card</button>
            <button class="btn sm ghost" data-action="share-chart">Copy receipt</button>
            <button class="btn sm ghost" data-action="reset-rotate">Reset view</button>
          </div>
        </div>
        <p class="tiny muted" style="margin-top:6px">${state.chartStyle === 'north'
          ? 'Houses are fixed in this style, so tap any house to rotate it into the Lagna (1st) position and inspect its grahas.'
          : 'Signs are fixed in this style, so the Lagna cell is marked \u0932 and never moves; tap any cell to inspect its house.'}</p>
      </div>

      ${derivedCard(c)}

      ${timelineCard(c)}

      <div class="card jump-target" id="chart-birth-panchang" tabindex="-1">
        <div class="card-head"><h2>जन्म पंचांग · Panchang at birth</h2><span class="pill">${esc(birthPanch.weekday)}</span></div>
        <div class="kv"><span class="k">Tithi</span><span class="v">${esc(birthPanch.tithi)}</span></div>
        <div class="kv"><span class="k">Nakshatra</span><span class="v">${esc(birthPanch.nakshatra)} · ${esc(birthPanch.nakshatraLord)}</span></div>
        <div class="kv"><span class="k">Moon sign (Rashi)</span><span class="v">${esc(birthPanch.moonSign)}</span></div>
        <div class="kv"><span class="k">Sun sign</span><span class="v">${esc(birthPanch.sunSign)}</span></div>
        <div class="kv"><span class="k">Sunrise / Sunset</span><span class="v num">${birthPanch.sunrise ? esc(birthPanch.sunrise) + ' / ' + esc(birthPanch.sunset) : 'polar day/night'}</span></div>
      </div>

      ${numerologyCard(c)}

      ${namaksharaCard(c)}

      <div class="card jump-target" id="chart-house" tabindex="-1">
        <div class="card-head"><h2>House ${sel.house} · ${esc(sel.signName)}</h2><span class="pill">Lord ${sel.lord}</span></div>
        ${selPlanets}
      </div>

      <div class="card jump-target" id="chart-grahas" tabindex="-1">
        <div class="card-head"><h2>Graha positions</h2><span class="pill teal">${esc(c.ayanamsaSystem)} · ${c.ayanamsa.toFixed(2)}°</span></div>
        <div class="planet-list">
          ${c.planets.map(pl => `<div class="planet-item">
            <div><button class="planet-btn pname" type="button" data-action="planet" data-value="${esc(pl.name)}" aria-label="Inspect ${esc(pl.name)}">${DEVA[pl.name] || ''} ${pl.name}</button>${pl.retrograde ? ' <span class="retro-tag">℞</span>' : ''}<div class="pmeta">${esc(pl.signName)} · H${pl.house} · D9 ${E.SIGNS[pl.d9Sign].short} · KP ${esc(DSH.kpChain(pl.longitude).chain[1].lord)}</div></div>
            <div style="text-align:right"><div class="num small">${pl.formattedDegree}</div><div class="tiny muted">${esc(pl.nakshatra.name)}</div></div>
          </div>`).join('')}
        </div>
        <p class="tiny muted" style="margin-top:6px">Tap any graha name for its full receipt — dispositor, conjunctions, whole-sign aspects, KP chain and both strength scores.</p>
      </div>

      <div class="card jump-target" id="chart-vargas" tabindex="-1">
        <div class="card-head"><h2>षोडशवर्ग · Divisional charts</h2><span class="pill gold">${Object.keys(G.VARGAS).length} vargas</span></div>
        <div class="grid2">
          ${Object.values(G.VARGAS).map(v => {
            const vc = G.vargaChart(c, v.key);
            return `<div class="kv"><span class="k">${v.key} ${esc(v.deva)} <em class="deva">${esc(v.label)}</em></span><span class="v">${esc(vc.ascendantSignName)}</span></div>`;
          }).join('')}
        </div>
        <p class="tiny muted" style="margin-top:8px">Lagna sign in each division, computed with the classical Parashari rules (kendra step for D4, movable/fixed/dual starts for D9, D16, D20, D45, odd/even starts for D2, D7, D10, D24, D40, element starts for D27, the five unequal Trimsamsa bands for D30, and the sign itself for D60). Tap a division above to draw it.</p>
        <p class="tiny muted" style="margin-top:6px">D5, D6, D8 and D11 are <strong>not</strong> shown: BPHS gives no rule for them and published schemes disagree, so Satya refuses to print a confident wrong chart. The finest divisions (D30, D40, D45, D60) need an exact birth time — check the sensitivity card below before reading them.</p>
      </div>

      ${yogaCard(y)}

      ${ashtakavargaCard(balaData(c))}

      ${upagrahaCard(upagrahaData())}

      ${specialLagnaCard(specialLagnaData(), balaData(c))}

      ${sensitivityCard(sens)}

      <div class="notice"><strong>Why this chart is different:</strong> computed locally from VSOP87 planetary theory, the ELP-2000/82 lunar theory and IAU nutation — apparent positions good to a few arcseconds — with a visible ayanamsa (${c.ayanamsa.toFixed(2)}°), a stated house system, and zero network calls. It is a transparent interpretive tool, not a scientific predictor.</div>
    `;
  }

  /* ---------------- Yogas, sensitivity, matching ---------------- */
  function yogaItem(item) {
    // A conclusion that only holds for some of the admitted Lagnas is a coin-flip,
    // so it must not wear the same badge as one the whole window agrees on.
    const shaky = item.provisional;
    const tally = shaky || item.absentFromShownChart
      ? `<span class="pill gold">${item.holdsIn}/${item.ofLagnas} Lagnas</span>`
      : '';
    const badge = item.kind === 'dosha'
      ? (shaky ? 'dosha · uncertain' : 'dosha')
      : (shaky ? 'yoga · uncertain' : 'yoga');
    return `<div class="yoga-item">
      <div class="row between wrap"><span class="yoga-name">${esc(item.deva || '')} ${esc(item.name)}</span>
        <span class="row" style="gap:5px">${tally}<span class="pill ${shaky ? 'gold' : item.kind === 'dosha' ? 'danger' : 'teal'}">${badge}</span></span></div>
      <div class="yoga-facts">${esc(item.facts)}</div>
      ${item.absentFromShownChart ? `<div class="tiny muted" style="margin-top:5px">Not formed by the chart as drawn — but ${item.holdsIn} of the Lagnas your birth-time confidence allows do form it, so it cannot be ruled out either.</div>` : ''}
      ${item.note ? `<div class="tiny muted" style="margin-top:5px">${esc(item.note)}</div>` : ''}
      <div class="evidence" style="margin-top:6px"><code>${esc(item.source)}</code></div>
    </div>`;
  }

  function yogaCard(y) {
    const found = y.all || [];
    // count only what the window settles; provisional lines are shown, not tallied as fact
    const firmDoshas = y.doshas.filter(d => !d.provisional).length;
    const firmYogas = y.yogas.filter(g => !g.provisional).length;
    const pillText = y.windowed
      ? `${firmYogas} yoga · ${firmDoshas} dosha${found.length > firmYogas + firmDoshas ? ` · ${found.length - firmYogas - firmDoshas} uncertain` : ''}`
      : `${y.yogas.length} yoga · ${y.doshas.length} dosha`;
    return `<div class="section-title jump-target" id="chart-yogas" tabindex="-1">योग एवं दोष · Yogas &amp; doshas</div>
      <div class="card">
        <div class="card-head"><h2>${found.length ? found.length + ' found in this chart' : 'No classical yoga detected'}</h2>
          <span class="pill ${y.windowed ? 'gold' : firmDoshas ? 'danger' : 'teal'}">${esc(pillText)}</span></div>
        ${y.windowed && y.lagnaNote ? `<p class="tiny" style="margin-top:-2px">${esc(y.lagnaNote)}</p>` : ''}
        ${found.length
          ? found.map(yogaItem).join('')
          : '<p class="small muted">Satya evaluated every rule it knows (Gaja Kesari, Budha-Aditya, Chandra-Mangala, Raja, Dhana, Vipreet, Kemadruma, Sakata, Kaal Sarp, Kuja dosha, vargottama) and none is formed by this chart. No yoga is invented to make a reading feel richer.</p>'}
        <p class="tiny muted" style="margin-top:8px">Every line above is a rule with a named source (BPHS, Phaladeepika, Saravali, Uttara Kalamrita). A dosha is a placement, never a purchase: Satya sells no puja, gemstone or "dosha nivaran".</p>
      </div>`;
  }

  function sensitivityCard(s) {
    const show = s.samples.filter(x => [-60, -30, 0, 30, 60].includes(x.offset));
    return `<div class="section-title">जन्म समय संवेदनशीलता · Birth-time sensitivity</div>
      <div class="card jump-target ${s.stable ? 'teal' : ''}" id="chart-sensitivity" tabindex="-1">
        <div class="card-head"><h2>${s.stable ? 'This chart is time-stable' : 'This chart depends on your clock'}</h2>
          <span class="pill ${s.stable ? 'teal' : 'gold'}">tested ±60 min</span></div>
        <p class="small">${esc(s.verdict)}</p>
        <div class="grid2" style="margin-top:10px">
          <div class="kv"><span class="k">Lagna changes in</span><span class="v num">${s.lagnaBoundaryMinutes === null ? 'stable ±12 h' : (s.lagnaBoundaryMinutes > 0 ? '+' : '') + s.lagnaBoundaryMinutes + ' min'}</span></div>
          <div class="kv"><span class="k">Nakshatra changes in</span><span class="v num">${s.nakshatraBoundaryMinutes === null ? 'stable ±12 h' : (s.nakshatraBoundaryMinutes > 0 ? '+' : '') + s.nakshatraBoundaryMinutes + ' min'}</span></div>
        </div>
        <div class="row wrap" style="margin-top:10px">
          ${show.map(x => `<span class="pill ${x.offset === 0 ? 'gold' : ''}">${x.offset === 0 ? 'stated' : x.label} · ${esc(x.lagnaSign)}</span>`).join('')}
        </div>
        ${s.houseChanges.length ? `<div style="margin-top:10px"><div class="tiny muted" style="letter-spacing:1.5px">GRAHAS THAT CHANGE HOUSE WITHIN ±60 MIN</div>
          ${s.houseChanges.map(h => `<div class="kv"><span class="k">${esc(h.graha)}</span><span class="v num">house ${h.houses.join(' ↔ ')}</span></div>`).join('')}</div>` : ''}
        <p class="tiny muted" style="margin-top:9px">${esc(s.note)} Dasha balance shifts by ${s.dashaSpreadYears.toFixed(2)} years across this window.</p>
      </div>`;
  }

  function synastryData(c) {
    const partner = state.partner;
    if (!partner || !partner.birthDateTime) return null;
    const key = [profileKey(state.profile), partner.birthDateTime, partner.latitude, partner.longitude,
      partner.utcOffsetMinutes, partner.ayanamsa, new Date().toISOString().slice(0, 10)].join('|');
    if (state.synastry && state.synastry.key === key) return state.synastry.value;
    let value = null;
    try {
      const b = E.buildChart(partner);
      value = { chart: b, s: SYN.compute(c, b, { from: Date.now(), years: 12 }) };
    } catch (err) {
      value = null;
    }
    state.synastry = { key, value };
    return value;
  }

  const SYN_RING_A = '#8C2D22';   // native chart, inner ring (maroon)
  const SYN_RING_B = '#1F4E6B';   // partner chart, outer ring (deep blue)
  /** The two-chart overlay wheel: native inside, partner outside, the
   *  tightest cross-aspects as chords (orb printed in the list below). */
  function synWheelSvg(c, b, s) {
    const ring = (chart, color) => ({
      color,
      planets: SYN.GRAHAS.filter(n => chart.byName[n]).map(n => ({
        abbr: ABBR[n] || n, longitude: chart.byName[n].longitude, retrograde: !!chart.byName[n].retrograde
      }))
    });
    const shownChords = s.cross.pairs.slice(0, 24);
    const svg = C.synastryWheel({
      ascendant: c.ascendant,
      title: `${state.profile.name || 'Native'} × ${(state.partner && state.partner.name) || 'Partner'} — overlay wheel, ascendant on the left`,
      ascLabel: 'लग्न ' + c.ascendantDegreeInSign.toFixed(1) + '°',
      signShorts: E.SIGNS.map(x => x.short),
      houseLabels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(devaNum),
      rings: [ring(c, SYN_RING_A), ring(b, SYN_RING_B)],
      chords: shownChords.map(p => ({
        aLon: c.byName[p.aGraha].longitude, bLon: b.byName[p.bGraha].longitude, key: p.key, orb: p.orb
      }))
    });
    return { svg, shown: shownChords.length, total: s.cross.pairs.length };
  }

  function synastryCard(c) {
    const data = synastryData(c);
    if (!data) return '';
    const { chart: b, s } = data;
    const pairRows = s.cross.pairs.slice(0, 14).map(p => `<div class="kv">
        <span class="k">${esc(DEVA[p.aGraha] || p.aGraha)} ${esc(p.aGraha)} <em class="deva">${esc(p.label)}</em> ${esc(DEVA[p.bGraha] || p.bGraha)} ${esc(p.bGraha)}</span>
        <span class="v tiny num ${p.orb <= 1 ? 'gold-text' : 'muted'}">${p.separation.toFixed(2)}\u00b0 \u00b7 orb ${p.orb.toFixed(2)}\u00b0</span>
      </div>`).join('');
    const counts = Object.entries(s.cross.counts)
      .filter(([, n]) => n > 0)
      .map(([k, n]) => `<span class="pill">${esc(k)} ${n}</span>`).join(' ');
    const dashaRows = s.dasha.rows.filter((r, i) => i === 0 || r.a !== s.dasha.rows[i - 1].a || r.b !== s.dasha.rows[i - 1].b)
      .slice(0, 10).map(r => `<div class="kv">
        <span class="k">${esc(r.a || '\u2014')} <em class="deva">A</em> \u00b7 ${esc(r.b || '\u2014')} <em class="deva">B</em></span>
        <span class="v tiny num ${r.shared ? 'gold-text' : 'muted'}">${new Date(r.start).toISOString().slice(0, 7)} \u2192 ${new Date(r.end).toISOString().slice(0, 7)}${r.shared ? ' \u00b7 shared' : ''}</span>
      </div>`).join('');
    const relKind = state.overlayKind || 'overlay';
    const comp = relKind === 'composite' ? SYN.composite(c, b) : null;
    const dav = relKind === 'davison' ? SYN.davison(c, b) : null;
    const rel = comp || dav;
    const relCard = `<div class="card">
        <div class="card-head"><h2>Relationship chart</h2><span class="pill">${esc(relKind === 'composite' ? 'midpoints' : relKind === 'davison' ? 'a real sky' : 'two skies, one wheel')}</span></div>
        <div class="row wrap" style="gap:6px;margin-bottom:10px">
          ${[['overlay', 'Overlay'], ['composite', 'Composite'], ['davison', 'Davison']].map(([k, label]) => `<button class="btn sm ${relKind === k ? 'primary' : ''}" data-action="overlay-kind" data-value="${k}" aria-pressed="${relKind === k}">${esc(label)}</button>`).join('')}
        </div>
        ${rel ? `<div class="chart-wrap">${chartSvg(rel.chart, { style: 'wheel', interactive: false })}</div>
          <p class="tiny muted" style="margin-top:8px">${esc(rel.note)}</p>
          <div class="row between wrap" style="margin-top:6px">
            <span class="tiny muted">${relKind === 'davison'
              ? 'Cast for ' + esc(rel.profile.birthDateTime.replace('T', ' ')) + ' UT · ' + rel.profile.latitude.toFixed(2) + '\u00b0N ' + rel.profile.longitude.toFixed(2) + '\u00b0E'
              : 'Lagna ' + esc(rel.chart.ascendantSignName) + ' ' + rel.chart.ascendantDegreeInSign.toFixed(2) + '\u00b0'}</span>
            <span class="tiny muted num">Hash <code>${esc(rel.determinismHash)}</code></span>
          </div>`
          : `<p class="small muted">The overlay is shown above: both charts on one wheel \u2014 yours inside, theirs outside \u2014 with the cross-aspects drawn as chords and printed with their orbs below. Choose <strong>Composite</strong> for the midpoint chart, or <strong>Davison</strong> for a real chart cast at the time–space midpoint of the two births.</p>`}
      </div>`;

    const overlayRows = s.overlay.aInB.map(x => `${ABBR[x.graha]} ${x.house}`).join(' \u00b7 ');
    const overlayBack = s.overlay.bInA.map(x => `${ABBR[x.graha]} ${x.house}`).join(' \u00b7 ');
    const wheel = synWheelSvg(c, b, s);
    // Keep the original side-by-side view available as a reference while the
    // new two-ring wheel is the primary overlay. Both are non-interactive.
    const natalPair = relKind === 'overlay' ? `
      <details class="natal-pair">
        <summary>side by side natal charts</summary>
        <div class="grid2" style="gap:10px;margin-top:8px">
          <div><div class="tiny muted" style="margin-bottom:4px">${esc(state.profile.name || 'You')} · ${esc(c.ascendantSignName)} lagna</div>${chartSvg(c, { style: 'north', rotate: 1, interactive: false })}</div>
          <div><div class="tiny muted" style="margin-bottom:4px">${esc((state.partner && state.partner.name) || 'Partner')} · ${esc(E.SIGNS[b.ascendantSign].name)} lagna</div>${chartSvg(b, { style: 'north', rotate: 1, interactive: false })}</div>
        </div>
      </details>` : '';
    return `
      <div class="section-title">आकृति मिलान \u00b7 Chart overlay</div>
      <div class="card">
        <div class="card-head"><h2>Two charts, read against each other</h2>
          <span class="pill gold">${s.cross.total} cross-contacts</span></div>
        <div class="chart-wrap">${wheel.svg}</div>
        <details class="syn-side-by-side">
          <summary>side by side charts</summary>
          <div class="grid2" style="gap:10px;margin-top:8px">
            <div><div class="tiny muted" style="margin-bottom:4px">${esc(state.profile.name || 'You')} — ${esc(c.ascendantSignName)} lagna</div>${chartSvg(c, { style: 'north', rotate: 1, interactive: false })}</div>
            <div><div class="tiny muted" style="margin-bottom:4px">${esc((state.partner && state.partner.name) || 'Partner')} — ${esc(E.SIGNS[b.ascendantSign].name)} lagna</div>${chartSvg(b, { style: 'north', rotate: 1, interactive: false })}</div>
          </div>
        </details>
        <div class="syn-legend" aria-label="Wheel legend">
          <span><span class="syn-dot" style="background:${SYN_RING_A}"></span>${esc(state.profile.name || 'You')} \u2014 ${esc(c.ascendantSignName)} lagna (inner)</span>
          <span><span class="syn-dot" style="background:${SYN_RING_B}"></span>${esc((state.partner && state.partner.name) || 'Partner')} \u2014 ${esc(E.SIGNS[b.ascendantSign].name)} lagna (outer)</span>
        </div>
        <details class="source-charts" style="margin-top:10px">
          <summary class="small">Source charts, side by side</summary>
          <div class="grid2" style="margin-top:8px">
            <div class="chart-wrap">${chartSvg(c, { style: 'north', interactive: false, degrees: false })}</div>
            <div class="chart-wrap">${chartSvg(b, { style: 'north', interactive: false, degrees: false })}</div>
          </div>
          <p class="tiny muted" style="margin-top:6px">The original charts stay available for reference; the overlay above is the primary comparison view.</p>
        </details>
        <p class="tiny muted" style="margin-top:5px">One wheel, two skies: your grahas inside, theirs outside, counted from your lagna on the left. Chords are the cross-aspects below \u2014 the tighter the orb, the stronger the line (${wheel.shown} of ${wheel.total} drawn). A graha nudged along its ring to avoid a collision still sits in its true sign.</p>
        <p class="tiny muted" style="margin-top:9px">${counts || 'No major cross-aspects within orb.'}</p>
        ${pairRows || '<p class="small muted">No contacts inside the orbs. That is a result too, not an error.</p>'}
        ${s.cross.pairs.length > 14 ? `<p class="tiny muted">Showing the 14 tightest of ${s.cross.pairs.length}; the rest are wider.</p>` : ''}
        ${natalPair}
      </div>

      ${relCard}
      <div class="card">
        <div class="card-head"><h2>House overlay</h2><span class="pill">whole sign</span></div>
        <div class="kv"><span class="k">Your grahas in their houses</span><span class="v tiny num muted">${esc(overlayRows)}</span></div>
        <div class="kv"><span class="k">Their grahas in your houses</span><span class="v tiny num muted">${esc(overlayBack)}</span></div>
        <p class="tiny muted" style="margin-top:6px">${s.overlay.sameAscendantSign
          ? 'Both charts share the same rising sign, so the two house overlays are the same twelve divisions.'
          : 'The two ascendants differ, so each list is counted from that person\u2019s own rising sign \u2014 not from yours.'}</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>The shared clock</h2>
          <span class="pill ${s.dasha.sharedDays ? 'gold' : ''}">${s.dasha.sharedDays} shared days in ${s.dasha.years} years</span></div>
        ${dashaRows || '<p class="small muted">No mahadasha changes in this window.</p>'}
        <p class="tiny muted" style="margin-top:7px">Mahadasha is the only Vimshottari level both charts can be said to run at once; antardasha overlaps happen constantly and are not claimed here. Hash <code>${s.determinismHash}</code>.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>What this does not say</h2><span class="pill">no score</span></div>
        <ul class="list-clean">${s.notes.map(n => `<li><span class="tiny">${esc(n)}</span></li>`).join('')}</ul>
        <p class="tiny muted" style="margin-top:7px">${esc(s.disclaimer)}</p>
      </div>`;
  }

  function viewMatch() {
    const p = state.partner || {
      name: 'Partner',
      birthDateTime: '',
      place: '',
      latitude: state.profile.latitude,
      longitude: state.profile.longitude,
      utcOffsetMinutes: state.profile.utcOffsetMinutes,
      ayanamsa: state.profile.ayanamsa,
      birthTimeCertainty: 'Exact'
    };
    const r = state.matchResult;
    const kootaTable = r ? `
      <div class="card jump-target" id="match-kootas" tabindex="-1">
        <div class="card-head"><h2>अष्टकूट · The eight kootas</h2><span class="pill gold num">${r.total}/36</span></div>
        <div class="bar" style="margin-bottom:10px"><span style="width:${r.percent}%"></span></div>
        ${r.kootas.map(k => `<div class="koota ${k.points / k.max < 0.5 ? 'weak' : ''}">
          <div class="row between"><span class="koota-name">${esc(k.deva)} ${esc(k.title)}</span><span class="num koota-score">${k.points}/${k.max}</span></div>
          <div class="tiny muted">${esc(k.facts)}</div>
          ${k.note ? `<div class="tiny muted" style="margin-top:3px;opacity:.85">${esc(k.note)}</div>` : ''}
        </div>`).join('')}
      </div>` : '';

    // A dosha the birth time cannot settle must not wear the red of a confirmed one:
    // "Manglik" is the most monetised fear in this market, and an undetermined
    // result printed as a danger pill would be the incumbent's tactic, not a receipt.
    const manglikPill = m => `<span class="pill ${m.provisional ? 'gold' : m.manglik ? 'danger' : ''}">${esc(m.label)}</span>`;

    const result = r ? `
      <div class="section-title">मिलान · ${esc(r.boy.name)} × ${esc(r.girl.name)}</div>
      <div class="card gold">
        <div class="row between wrap"><h1 style="margin:0">${r.total}<span class="muted" style="font-size:15px">/36 gunas</span></h1>
          <span class="pill ${r.total >= 25 ? 'teal' : r.total >= 18 ? 'gold' : 'danger'}">${esc(r.verdict)}</span></div>
        <p class="small" style="margin-top:8px">${esc(r.verdictNote)}</p>
        <div class="row wrap" style="margin-top:9px">
          <span class="pill">${esc(r.boy.nakName)} · ${esc(r.boy.signName)}</span>
          <span class="pill">${esc(r.girl.nakName)} · ${esc(r.girl.signName)}</span>
          ${manglikPill(r.manglik.boy)}
          ${manglikPill(r.manglik.girl)}
        </div>
        ${r.manglikNote ? `<p class="tiny muted" style="margin-top:9px">${esc(r.manglikNote)}</p>` : ''}
        ${(r.manglik.boy.provisional || r.manglik.girl.provisional) ? `
          <div class="evidence" style="margin-top:8px">
            ${r.manglik.boy.provisional ? `<div class="tiny"><strong>${esc(r.boy.name)}</strong> — ${esc(r.manglik.boy.note)}</div>` : ''}
            ${r.manglik.girl.provisional ? `<div class="tiny" style="margin-top:5px"><strong>${esc(r.girl.name)}</strong> — ${esc(r.manglik.girl.note)}</div>` : ''}
          </div>` : ''}
        ${r.weak.length ? `<p class="tiny muted" style="margin-top:9px">Weakest kootas to actually discuss: ${r.weak.map(esc).join(', ')}.</p>` : ''}
        <div class="row wrap" style="margin-top:10px">
          <button class="btn sm primary" type="button" data-action="match-share">Share compatibility card</button>
          <button class="btn sm" type="button" data-action="match-copy">Copy match receipt</button>
        </div>
        <p class="tiny muted" style="margin-top:6px">Matching hash <code>${r.determinismHash}</code> · same inputs always give ${r.total}/36. The card carries this hash — and the Manglik wording exactly as computed, including “undetermined”.</p>
      </div>
      ${kootaTable}
      ${r ? synastryCard(safeChart()) : ''}
      <div class="notice"><strong>Read this honestly:</strong> ${esc(r.disclaimer)} No service can score respect, safety or consent, and Satya charges nothing for this calculation — there is no "unlock the full report" step.</div>
    ` : `<div class="empty">${emptyArt('match')}<div>Enter two birth details to compute the full Ashtakoota table.<br>Every koota shows its own rule and evidence.</div></div>`;

    const relTypes = [['marriage', 'Marriage'], ['friendship', 'Friendship'], ['business', 'Business'], ['sibling', 'Sibling']];
    const kootaNote = 'Varna, Vashya, Tara, Yoni, Graha Maitri, Gana, Bhakoot and Nadi — each computed from the classical tables, each with the fact that produced the score. No hidden "premium" kootas.';
    const relNote = state.relType === 'marriage'
      ? kootaNote
      : kootaNote + ' Ashtakoota is the classical marriage matching. For ' + state.relType + ', read the chart overlay and shared dasha clock below — the 36-guna total is still shown for reference, but it is not a score for this relationship.';
    return `
      <div class="section-title">मिलान · Compatibility (Ashtakoota)</div>
      <div class="card gold jump-target" id="match-top" tabindex="-1">
        <h1>36 gunas, shown in full.</h1>
        <p class="small muted" style="margin-top:5px">${esc(relNote)}</p>
        <div class="row wrap" style="margin-top:10px" role="group" aria-label="Relationship type">
          ${relTypes.map(([k, label]) => `<button class="btn sm ${state.relType === k ? 'primary' : ''}" type="button" data-action="rel-type" data-value="${k}" aria-pressed="${state.relType === k ? 'true' : 'false'}">${label}</button>`).join('')}
        </div>
      </div>
      <div class="card jump-target" id="match-partner" tabindex="-1">
        <div class="card-head"><h2>Partner's birth details</h2><button class="btn sm ghost" data-action="copy-my-details">Copy mine</button></div>
        <form id="matchForm">
          <label class="field"><span>Name</span><input name="name" value="${esc(p.name || '')}" maxlength="40" required></label>
          <div class="grid2">
            <label class="field"><span>Birth date</span><input name="date" type="date" value="${esc((p.birthDateTime || '').slice(0, 10))}" required></label>
            <label class="field"><span>Birth time (local)</span><input name="time" type="time" value="${esc((p.birthDateTime || '').slice(11, 16) || '12:00')}"></label>
          </div>
          <label class="field"><span>Place label</span><input name="placeName" maxlength="60" value="${esc(p.place || '')}" placeholder="e.g. Cuttack, Odisha"></label>
          <div class="grid3">
            <label class="field"><span>Latitude</span><input name="latitude" type="number" step="0.0001" value="${p.latitude}" required></label>
            <label class="field"><span>Longitude</span><input name="longitude" type="number" step="0.0001" value="${p.longitude}" required></label>
            <label class="field"><span>UTC offset (min)</span><input name="utcOffsetMinutes" type="number" step="15" value="${p.utcOffsetMinutes}" required></label>
          </div>
          <div class="grid2">
            <label class="field"><span>Ayanamsa</span><select name="ayanamsa">
              ${['Lahiri', 'KP', 'Raman', 'Sayan'].map(a => `<option ${a === p.ayanamsa ? 'selected' : ''}>${a}</option>`).join('')}
            </select></label>
            <label class="field"><span>Birth-time confidence</span><select name="birthTimeCertainty">
              ${['Exact', '±15 min', '±1 hour', 'Unknown'].map(a => `<option ${a === p.birthTimeCertainty ? 'selected' : ''}>${a}</option>`).join('')}
            </select></label>
          </div>
          <button class="btn primary block" type="submit">Compute Ashtakoota</button>
        </form>
        <p class="tiny muted" style="margin-top:8px">Your own chart (${esc(state.profile.name)}, ${esc((state.profile.birthDateTime || '').slice(0, 16).replace('T', ' '))}) supplies the other half. Both charts are computed on this device and neither leaves it.</p>
      </div>
      ${result}
      ${vivahaCard()}
    `;
  }

  function ashtakavargaCard(sv) {
    const max = Math.max(...sv.houses.map(h => h.points));
    return `<div class="section-title">अष्टकवर्ग · Ashtakavarga</div>
      <div class="card jump-target" id="chart-ashtakavarga" tabindex="-1">
        <div class="card-head"><h2>Sarvashtakavarga by house</h2><span class="pill gold num">${sv.total} bindus · avg ${sv.average}</span></div>
        ${sv.houses.map(h => `<div class="sav-row">
          <span class="sav-house num">H${h.house}<em class="deva">${esc(h.signShort)}</em></span>
          <span class="sav-bar"><span class="sav-fill ${h.band}" style="width:${Math.round(h.points / max * 100)}%"></span></span>
          <span class="sav-points num ${h.band}">${h.points}</span>
        </div>`).join('')}
        <p class="small" style="margin-top:9px">Strongest house: <strong>${sv.best.house}</strong> (${sv.best.points} bindus). Weakest: <strong>${sv.worst.house}</strong> (${sv.worst.points}). Bands are the classical 30+ strong / 25–29 average / under 25 weak.</p>
        <div class="grid3" style="margin-top:9px">
          ${Object.keys(sv.bav).map(g => `<div class="stat"><div class="v num">${sv.bav[g].ownSignBindus}</div><div class="k">${esc(g)} in own sign</div></div>`).join('')}
        </div>
        <p class="tiny muted" style="margin-top:9px">Bhinnashtakavarga per graha, from the BPHS tables. Rahu and Ketu have no classical bindu tables and are excluded rather than invented. Hash <code>${sv.determinismHash}</code>.</p>
        ${certaintyNotice('sav')}
      </div>`;
  }

  /**
   * Upagrahas: the eleven shadow points. Sun-fixed five plus the six cut from
   * the day's eight parts, with the part table printed so any recension of
   * Gulika/Mandi can be re-derived by hand. Nothing here is transit-able.
   */
  function upagrahaData() {
    try { return UPG.compute(state.profile); } catch (err) { return { error: err && err.message }; }
  }

  function upagrahaCard(u) {
    if (!u) return '';
    const conj = list => list && list.length ? `<em class="deva" style="opacity:.75"> · with ${list.map(n => esc(DEVA[n] || n)).join(', ')}</em>` : '';
    const sunRows = (u.sunBased || []).map(r => `<div class="kv">
        <span class="k">${esc(r.deva)} ${esc(r.name)} <em class="deva" style="opacity:.7">${esc(r.nature)}</em></span>
        <span class="v tiny num">${esc(r.signName)} ${r.formattedDegree} · H${r.house}${conj(r.conjunct)}<br><span class="tiny muted">${esc(r.formula)}</span></span>
      </div>`).join('');
    const partStrip = (u.parts || []).map(p => `<span class="pill ${p.lord ? '' : 'gold'}">${p.index} ${esc(p.lord || 'no lord')} <span class="num">${esc(p.startClock)}–${esc(p.endClock)}</span></span>`).join(' ');
    const timeRows = (u.timeBased || []).map(r => `<div class="kv">
        <span class="k">${esc(r.deva)} ${esc(r.name)} <em class="deva" style="opacity:.7">${esc(r.nature)}</em></span>
        <span class="v tiny num">${esc(r.signName)} ${r.formattedDegree} · H${r.house}${conj(r.conjunct)}<br><span class="tiny muted">${r.mode === 'start' ? 'start' : 'middle'} of part ${r.part} (${esc(r.ruler)}'s, ${esc(r.partStartClock)}–${esc(r.partEndClock)}) · ascendant at ${esc(r.instantClock)}</span></span>
      </div>`).join('');
    const headPill = u.birthKind ? (u.birthKind === 'day' ? 'day birth' : 'night birth') : 'sun-fixed only';
    const vedicDayLine = u.vedicDate ? `<p class="small" style="margin-top:2px">Vedic day <strong>${esc(u.vedicDate)}</strong> (${esc(u.weekday)}), ${u.birthKind === 'day' ? 'born by day' : 'born by night'} — the eight parts run ${esc(u.span.startClock)} → ${esc(u.span.endClock)}:</p><div class="row wrap" style="margin-top:6px">${partStrip}</div>` : '';
    return `<div class="section-title jump-target" id="chart-upagrahas" tabindex="-1">उपग्रह · Shadow points (upagrahas)</div>
      <div class="card">
        <div class="card-head"><h2>The eleven calculated points</h2><span class="pill">${esc(headPill)}</span></div>
        <p class="small muted" style="margin-top:2px">Not planets: points the arithmetic fixes, so nothing here can be "transited". Classical texts read the house each occupies the way its graha reads that house — and give no further readings, so none are invented.</p>
        ${u.error ? `<p class="small" style="margin-top:8px;color:var(--danger)">Not computed: ${esc(u.error)}</p>` : ''}
        ${u.unavailable ? `<p class="small" style="margin-top:8px">${esc(u.unavailable)}</p>` : ''}
        ${sunRows ? `<div class="section-title" style="margin-top:10px">Fixed to the Sun</div>${sunRows}` : ''}
        ${timeRows ? `<div class="section-title" style="margin-top:10px">Cut from the day itself</div>${vedicDayLine}<div style="margin-top:8px">${timeRows}</div>` : ''}
        ${timeRows ? `<p class="tiny muted" style="margin-top:8px">Recension: ${esc(u.recension)}</p>` : ''}
        <p class="tiny muted" style="margin-top:8px">${esc(u.citation || UPG.CITATION)} · Hash <code>${esc(u.determinismHash || '—')}</code>.</p>
      </div>`;
  }

  /**
   * Special lagnas from BPHS ch. 5: Bhava, Hora and Ghati anchored to the Sun
   * at sunrise, Indu from the two ninth lords' kalas, Chandra from the Moon.
   * Pranapada / Varnada / Sree Lagna are deliberately omitted with the reason.
   */
  function specialLagnaData() {
    try { return SLAG.compute(state.profile); } catch (err) { return { error: err && err.message }; }
  }

  function specialLagnaCard(s, sv) {
    if (!s) return '';
    const lagnaRow = (label, deva, row, use) => row ? `<div class="kv">
        <span class="k">${esc(deva)} ${esc(label)} <em class="deva" style="opacity:.7">${esc(use)}</em></span>
        <span class="v tiny num">${esc(row.signName)} ${row.formattedDegree} · lord ${esc(row.lord)} (natal ${row.lordSign != null ? esc(E.SIGNS[row.lordSign].name) : '—'})<br><span class="tiny muted">${esc(row.working)}</span></span>
      </div>` : '';
    const il = s.indu;
    const savPoints = sign => sv && sv.sav ? sv.sav[sign] : null;
    const savMethod = il && il.methodSigns && sv ? `<div class="tiny muted" style="margin-top:5px">Practitioner SAV method (labelled, not BPHS): 2nd from Indu Lagna ${esc(E.SIGNS[il.methodSigns[0]].name)} holds <strong class="num">${savPoints(il.methodSigns[0])}</strong> bindus, 10th ${esc(E.SIGNS[il.methodSigns[1]].name)} <strong class="num">${savPoints(il.methodSigns[1])}</strong>, 11th ${esc(E.SIGNS[il.methodSigns[2]].name)} <strong class="num">${savPoints(il.methodSigns[2])}</strong> — all three at 27+ is the threshold that method calls strong material support.</div>` : '';
    const chandraRows = s.chandra ? s.chandra.houses.map(h => `<div class="kv"><span class="k">H${h.house} ${esc(h.signName)}</span><span class="v tiny">${h.planets.length ? h.planets.map(n => esc(DEVA[n] || n)).join(', ') : '<span class="muted">empty · lord ' + esc(h.lord) + '</span>'}</span></div>`).join('') : '';
    return `<div class="section-title jump-target" id="chart-special-lagna" tabindex="-1">विशेष लग्न · Special lagnas</div>
      <div class="card">
        <div class="card-head"><h2>Five more doors on one chart</h2><span class="pill">BPHS ch. 5</span></div>
        ${s.error ? `<p class="small" style="margin-top:8px;color:var(--danger)">Not computed: ${esc(s.error)}</p>` : ''}
        ${s.sunrise ? `<p class="small muted" style="margin-top:2px">Born ${(s.elapsed || {}).birthKind === 'day' ? 'by day' : 'by night'}; the vedic day's sunrise ${esc(s.sunrise.instantClock)} → ${(s.elapsed || {}).ghatis} ghatis elapsed at birth. The Sun stood at ${esc(s.sunrise.sunSignName)} then, and BPHS anchors all three time-lagnas to it.</p>` : ''}
        ${s.unavailable ? `<p class="small" style="margin-top:8px">${esc(s.unavailable)}</p>` : ''}
        ${lagnaRow('Bhava Lagna', 'भव लग्न', s.bhava, 'the self in action')}
        ${lagnaRow('Hora Lagna', 'होरा लग्न', s.hora, 'wealth & resources')}
        ${lagnaRow('Ghati Lagna', 'घटी लग्न', s.ghati, 'power & authority')}
        ${il ? `<div class="kv">
          <span class="k">इन्दु लग्न Indu Lagna <em class="deva" style="opacity:.7">the wealth ascendant</em></span>
          <span class="v tiny num">${esc(il.signName)} · H${il.houseFromLagna} from Lagna, H${il.houseFromMoon} from Moon · lord ${esc(il.lord)} (natal ${il.lordSign != null ? esc(E.SIGNS[il.lordSign].name) : '—'})<br><span class="tiny muted">${esc(il.working)}</span></span>
        </div>${savMethod}` : ''}
        ${chandraRows ? `<div class="section-title" style="margin-top:10px">चन्द्र लग्न · Chandra Lagna — the Moon as first house</div><div class="grid2">${chandraRows}</div>
        <p class="tiny muted" style="margin-top:7px">The chart read from the mind rather than the horizon: whole-sign houses counted from the Moon's sign, the way mother, home and feelings are read classically.</p>` : ''}
        <p class="tiny muted" style="margin-top:8px">${esc(s.citation || SLAG.CITATION)}. ${esc(s.omission || SLAG.OMISSION)} Hash <code>${esc(s.determinismHash || '—')}</code>.</p>
      </div>`;
  }

  /**
   * Ashtakavarga gochara on Today: the natal bindu tables scoring the
   * transit sky. Per graha: its own BAV bindus in the sign it transits
   * (the classical <4 / =4 / >4 rule) beside the sign's SAV total.
   */
  function avGocharData(c, today) {
    try {
      const signs = Object.fromEntries(today.sky.map(r => [r.graha, r.sign]));
      return BAL.gocharBindus(c, balaData(c), signs);
    } catch (err) { return { error: err && err.message }; }
  }

  function avGocharCard(g) {
    if (!g) return '';
    if (g.error) return `<div class="card jump-target" id="today-avgochar" tabindex="-1"><div class="card-head"><h2>गोचर बल · Transit bindus</h2></div><p class="small muted">Not computed: ${esc(g.error)}</p></div>`;
    const row = r => `<div class="kv">
      <span class="k">${esc(DEVA[r.graha] || '')} ${esc(r.graha)}<span class="tiny muted"> → ${esc(r.signName)}${r.excluded ? ' · no BAV' : ''}</span></span>
      <span class="v tiny num ${r.verdict && r.verdict.tone === 'above' ? 'gold-text' : ''}">${r.excluded
        ? `<span class="tiny muted">SAV ${r.savPoints} — ${esc(r.exclusionReason)}</span>`
        : `BAV ${r.bindus} · SAV ${r.savPoints} — ${esc(r.verdict.label)}`}</span>
    </div>`;
    return `<div class="card jump-target" id="today-avgochar" tabindex="-1">
      <div class="card-head"><h2>गोचर बल · Transit bindus (Ashtakavarga gochara)</h2><span class="pill teal">your bindus, today's sky</span></div>
      <p class="small muted" style="margin-top:2px">The daily-horoscope question answered the only way Satya can: not with a paragraph for a twelfth of the country, but with your own natal bindu table scoring where each graha actually is today.</p>
      ${g.rows.map(row).join('')}
      <p class="small" style="margin-top:8px">Above 4 bindus today: <strong>${g.favourable.length ? esc(g.favourable.join(', ')) : 'none'}</strong>. Neutral: ${g.neutral.length ? esc(g.neutral.join(', ')) : 'none'}. Below 4: ${g.unfavourable.length ? esc(g.unfavourable.join(', ')) : 'none'}.</p>
      <p class="tiny muted" style="margin-top:7px">${esc(g.rule)} SAV bands are the same totals as the Chart tab's Ashtakavarga (30+ strong / 25–29 / under 25). A classification of transits, not a forecast of events. Hash <code>${esc(g.determinismHash)}</code>.</p>
    </div>`;
  }

  function prashnaCard(p) {
    if (!p) return '';
    const tone = w => w > 0 ? 'teal' : w < 0 ? 'danger' : '';
    return `<div class="section-title jump-target" id="ask-prashna" tabindex="-1">प्रश्न कुंडली · Prashna chart</div>
      <div class="card ${p.score >= 55 ? 'teal' : p.score < 45 ? 'danger' : ''}">
        <div class="row between wrap">
          <h2 style="margin:0">${esc(p.verdict)}</h2>
          <span class="pill ${p.score >= 55 ? 'teal' : p.score < 45 ? 'danger' : 'gold'} num">${p.score}/100</span>
        </div>
        <div class="bar" style="margin-top:10px"><span style="width:${p.score}%"></span></div>
        <div class="grid2" style="margin-top:10px">
          <div class="kv"><span class="k">Cast for</span><span class="v num">${esc(p.askedAt.replace('T', ' '))}</span></div>
          <div class="kv"><span class="k">Question</span><span class="v">${esc(p.topicLabel)}</span></div>
          <div class="kv"><span class="k">Lagna</span><span class="v">${esc(p.lagna.sign)} ${p.lagna.degree.toFixed(1)}° · ${esc(p.lagna.lord)}</span></div>
          <div class="kv"><span class="k">Moon</span><span class="v">${esc(p.moon.sign)} · ${esc(p.moon.nakshatra)} ${p.moon.pada} · H${p.moon.house}</span></div>
        </div>
        ${p.question ? `<p class="small" style="margin-top:8px"><strong>You asked:</strong> ${esc(p.question)}</p>` : ''}
      </div>

      <div class="card">
        <div class="card-head"><h2>What the chart shows</h2><span class="pill">${p.findings.length} rules</span></div>
        ${p.findings.map(f => `<div class="claim split" style="margin-bottom:8px">
          <div class="row between"><span class="pill ${tone(f.weight)}">${f.weight > 0 ? '+' : ''}${f.weight}</span><code class="tiny">${esc(f.source)}</code></div>
          <p style="margin-top:6px;font-size:12.5px">${esc(f.statement)}</p>
          <div class="evidence">${esc(f.fact)}</div>
        </div>`).join('')}
      </div>

      <div class="card ${p.stability.stable ? 'teal' : 'danger'}">
        <div class="card-head"><h2>Stability check</h2><span class="pill ${p.stability.stable ? 'teal' : 'danger'}">${p.stability.stable ? 'stable' : 'shifting'}</span></div>
        <p class="small">${esc(p.stability.note)}</p>
        <div class="row wrap">${p.stability.samples.map(x => `<span class="pill">${x.minutes > 0 ? '+' : ''}${x.minutes} min · ${x.score}</span>`).join('')}</div>
        <div class="row wrap" style="margin-top:10px">
          <button class="btn sm" data-action="cast-prashna">Cast again at this moment</button>
          <button class="btn sm ghost" data-action="clear-prashna">Clear</button>
        </div>
        <p class="tiny muted" style="margin-top:8px">Hash <code>${p.determinismHash}</code> · ${esc(p.disclaimer)}</p>
      </div>`;
  }

  // Quick questions are built from the current date, so the app never ships a
  // stale "August 2027" example that has already passed. The dated career
  // question is deliberately first: it is also a useful one-tap demonstration
  // of the civil-date and dated-evidence path.
  const ASK_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const ASK_TODAY = new Date();
  const ASK_YEAR = ASK_TODAY.getFullYear();
  const ASK_NEXT_MONTH_DATE = new Date(ASK_TODAY.getFullYear(), ASK_TODAY.getMonth() + 1, 1);
  const ASK_NEXT_MONTH = `${ASK_MONTHS[ASK_NEXT_MONTH_DATE.getMonth()]} ${ASK_NEXT_MONTH_DATE.getFullYear()}`;

  const QUICK_ASK = {
    career: [`What does my chart say about career growth in ${ASK_NEXT_MONTH}?`, 'When is my next career shift?', 'Should I change jobs this year?', 'What does my 10th house say?'],
    marriage: [`What does my chart say about marriage in ${ASK_YEAR + 1}?`, 'When might marriage happen?', 'What does my 7th house say?', 'Is my chart Manglik?'],
    finance: ['What does my chart say about income in the next 6 months?', 'Will my income grow?', 'What does my 2nd house say?', 'Is this a good time to invest?'],
    home: ['Is next month a good time to move house?', 'Will I own a home?', 'What does my 4th house say?', 'When should I move?'],
    wellbeing: ['How is my mind right now?', 'What does my 1st house say?', 'What helps my sleep?'],
    education: ['What do my 5th and 9th houses say about exams this year?', `How will my studies go in ${ASK_YEAR}?`, 'Will I pass my exams?', 'What does my 5th house say?'],
    children: ['What does my chart say about children in the next 3 years?', 'When might I have a child?', 'What does my 5th house say about progeny?'],
    travel: [`What does my chart say about moving abroad in ${ASK_YEAR + 1}?`, 'Will I get a visa this year?', 'Is this a good time to move abroad?', 'What does my 9th house say?'],
    spirituality: ['Is my practice deepening?', 'What does my chart say about purpose?', 'Which house governs my spiritual life?'],
    legal: ['Will the dispute resolve in my favour?', 'Is this a good time for a court case?', 'What does my 6th house say?'],
    siblings: ['Will my sibling support me?', 'What does my 3rd house say?', 'How are my friendships right now?'],
    general: ['What does my chart say about the year ahead?', 'What does my future hold?', 'Which period should I watch?']
  };

  function qaChips(p) {
    if (!p) return '';
    const chips = [`<span class="pill">${esc(topicLabel(p.topic))}</span>`];
    (p.houses || []).forEach(h => chips.push(`<span class="pill">${ordWord(h)} house</span>`));
    (p.planets || []).forEach(g => chips.push(`<span class="pill">${esc(g)}</span>`));
    if (p.time && p.time.label) chips.push(`<span class="pill">${esc(p.time.label)}</span>`);
    return chips.join('');
  }

  function qaParsedCard(p) {
    if (!p) return '';
    const tone = p.confidence === 'high' ? 'teal' : p.confidence === 'medium' ? 'gold' : '';
    return `<div class="card"><div class="card-head"><h2>How we read your question</h2><span class="pill ${tone}">${esc(p.confidence)} confidence</span></div>
      <p class="small">${esc(p.summary)}</p><div class="row wrap" style="margin-top:8px">${qaChips(p)}</div>
      <p class="tiny muted" style="margin-top:8px">The focus is visible; dated evidence and safety refusals still come from the shared question parser.</p></div>`;
  }

  function qaFocusCard(focus, parsed) {
    if (!focus || (!focus.houses.length && !focus.planets.length)) return '';
    const rows = [];
    for (const h of focus.houses) rows.push(`<div class="kv"><span class="k">${ordWord(h.house)} house · ${esc(h.signName)}</span><span class="v small">${esc(h.statement)}</span></div>`);
    for (const g of focus.planets) rows.push(`<div class="kv"><span class="k">${esc(g.planet)}</span><span class="v small">${esc(g.statement)}</span></div>`);
    return `<div class="card"><div class="card-head"><h2>What we looked at</h2><span class="pill">chart facts</span></div>
      ${parsed ? `<div class="row wrap" style="margin-bottom:8px">${qaChips(parsed)}</div>` : ''}${rows.join('')}
      <p class="tiny muted" style="margin-top:8px">These are the exact placements the question named — evidence, not additional predictions.</p></div>`;
  }

  function addQuestionFocus(reading, chart, question, topic) {
    if (!reading || !QA) return reading;
    const parsed = QA.parse(question, { topic, topicLocked: true, nowMs: Date.now() });
    reading.parsed = parsed;
    reading.focus = {
      houses: parsed.houses.map(h => QA.houseFinding(chart, h)),
      planets: parsed.planets.map(g => QA.planetFinding(chart, g)).filter(Boolean)
    };
    return reading;
  }

  function topicLabel(topic) {
    return V.TOPICS[topic] ? V.TOPICS[topic].label : topic;
  }

  function currentAskRoute(text) {
    if (ASK && typeof ASK.route === 'function') return ASK.route(text || '');
    return { topic: state.topic, fallback: true, matched: [], confidence: 'Unclear' };
  }

  function questionOpts(routedTopic) {
    const nowMs = Date.now();
    const offset = state.profile.utcOffsetMinutes || 0;
    const opts = {
      nowMs,
      refDate: new Date(nowMs + offset * 60000),
      utcOffsetMinutes: offset,
      defaultTopic: state.topic
    };
    // A matched free-text area is a fallback for the dated parser, not a
    // replacement for its date, house, person, or refusal checks.
    if (routedTopic && V.TOPICS[routedTopic]) opts.routedTopic = routedTopic;
    return opts;
  }

  function withPlanTopic(plan, topic, score) {
    const next = Object.assign({}, plan, { topic, topicScore: score || 0 });
    next.hash = Q.shortHash(JSON.stringify([
      String(plan.raw || '').trim().toLowerCase(), topic,
      plan.window ? [plan.window.start, plan.window.end] : null,
      plan.person && plan.person.role
    ]));
    return next;
  }

  function guideFromRoute(text, route) {
    let g = GUIDE ? GUIDE.classify(text, { birthTimeCertainty: state.profile.birthTimeCertainty }) : null;
    if ((!g || !g.topic) && route && !route.fallback && V.TOPICS[route.topic]) {
      const year = /\b(20\d\d)\b/.exec(text);
      g = {
        topic: route.topic,
        topicLabel: topicLabel(route.topic),
        confidence: String(route.confidence || 'unclear').toLowerCase(),
        timing: /\bwhen\b|\bnext\b|\bthis year\b|\bby\b|20\d\d/.test(text),
        decision: /\bshould i\b|\bshall i\b|\bis it\b/.test(text),
        moment: /\bright now\b|\btoday\b|\bthis moment\b/.test(text),
        year: year ? Number(year[1]) : null,
        matchedTerms: route.matched || [],
        alternatives: [],
        suggestPrashna: false,
        hash: ''
      };
    }
    return g;
  }

  /* One path for both the Generate button and the quick-question chips: parse
   * the words, refuse what a chart cannot answer, then compute. The 12-area
   * router supplies a topic fallback; question.js remains the authority for
   * civil dates, named houses, the active kundli, and honest refusals. */
  function generateReading(explicitQuestion) {
    const inp = document.getElementById('questionInput');
    if (typeof explicitQuestion === 'string') {
      state.question = explicitQuestion;
      state.topicOverride = null;
      state.topicManual = false;
      state.topicLocked = false;
      if (inp) inp.value = explicitQuestion;
    } else if (inp) {
      state.question = inp.value;
    }

    // Question receipt: the deterministic bilingual router records how the words
    // were read, the matched terms and the dated timeframe it anchored to.
    const intent = INTENT ? INTENT.parse(state.question, { topics: [state.topic], at: Date.now() }) : null;
    state.intent = intent;

    const route = currentAskRoute(state.question);
    const manual = !!(state.topicManual || state.topicLocked);
    const guide = GUIDE && state.question.trim()
      ? GUIDE.classify(state.question, { birthTimeCertainty: state.profile.birthTimeCertainty }) : null;
    const receipt = Q.parse(state.question, Object.keys(V.TOPICS), state.topic);
    const legacyTopic = receipt.matched.length && V.TOPICS[receipt.topic] ? receipt.topic : null;
    const routedTopic = route && !route.fallback && V.TOPICS[route.topic]
      ? route.topic : legacyTopic;
    const qaParsed = QA ? QA.parse(state.question, { topic: state.topic, nowMs: Date.now() }) : null;
    const qaTopic = !manual && qaParsed && V.TOPICS[qaParsed.topic]
      && (qaParsed.detectedTopic || qaParsed.inferred || qaParsed.houses.length || qaParsed.planets.length)
      ? qaParsed.topic : null;
    const guideTopic = !manual && !routedTopic && !qaTopic && guide && guide.topic && V.TOPICS[guide.topic]
      ? guide.topic : null;
    const intentTopic = intent && intent.source === 'question' && V.TOPICS[intent.primaryTopic]
      ? intent.primaryTopic : null;
    const fallbackTopic = routedTopic || qaTopic || guideTopic || intentTopic || (manual && V.TOPICS[state.topic] ? state.topic : null);
    let plan = Q.parse(state.question, questionOpts(fallbackTopic));

    if (!plan.refusal && !plan.invalidDate) {
      if (manual && V.TOPICS[state.topic]) {
        // A deliberate topic tap wins over both routers, while the parsed date
        // and all other safety checks remain attached to the reading.
        plan = withPlanTopic(plan, state.topic, 0);
      } else if (!plan.house && routedTopic && plan.topic !== routedTopic) {
        plan = withPlanTopic(plan, routedTopic, route.score || 0);
      } else if (!plan.house && qaTopic && plan.topic !== qaTopic) {
        // QA understands Indic house numbers and other focus vocabulary that
        // the dated lexicon does not; it supplies only the topic fallback.
        plan = withPlanTopic(plan, qaTopic, 0);
      } else if (!plan.house && guideTopic && plan.topic !== guideTopic) {
        // The guide covers transliterated vocabulary missing from the other
        // routers; it only supplies a topic, never a chart claim.
        plan = withPlanTopic(plan, guideTopic, 0);
      } else if (route.fallback && !qaTopic && !guideTopic && !plan.topicScore && !plan.house && V.TOPICS[state.topic] && plan.topic !== state.topic) {
        plan = withPlanTopic(plan, state.topic, 0);
      }
    }

    state.questionPlan = plan;
    state.questionParse = parseQuestion(state.question);
    if (state.questionParse) {
      state.questionParse.topic = plan.topic;
      state.questionParse.overridden = manual;
      if (!manual && guideTopic && !routedTopic && !state.questionParse.matched.length && guide) {
        state.questionParse.matched = (guide.matchedTerms || []).slice();
      }
    }
    state.reading = null;
    state.determinismOk = null;
    state.routing = null;

    // A refusal or a date that does not exist stops here: Satya will not answer
    // a different question than the one that was asked.
    if (plan.refusal || plan.invalidDate) {
      state.askGuide = null;
      state.askGuideText = '';
      render();
      return;
    }

    const textTopic = routedTopic || qaTopic || guideTopic || (plan.topicScore > 0 ? plan.topic : null);
    const matched = route && route.matched && route.matched.length
      ? route.matched : (guideTopic && guide ? guide.matchedTerms || [] : receipt.matched || []);
    state.routing = Object.assign({}, route, {
      topic: plan.topic,
      routedTopic: textTopic || plan.topic,
      manual: manual && !!textTopic && plan.topic !== textTopic,
      fallback: route ? (route.fallback && !qaTopic && !guideTopic) : true,
      matched,
      confidence: route && route.confidence !== 'Unclear' ? route.confidence : (guide ? guide.confidence : 'Unclear')
    });

    // Keep an explanation explicitly requested with "Understand my question".
    // Otherwise show the same router's explanation on Generate as well. An
    // empty question is a prompt, not a routing result.
    if (!state.question.trim()) {
      state.askGuide = null;
      state.askGuideText = '';
    } else if (!state.askGuide || state.askGuideText !== state.question) {
      state.askGuide = guideFromRoute(state.question, state.routing);
      state.askGuideText = state.question;
    }

    try {
      const chart = safeChart();
      const now = Date.now();
      const dated = Q.datedEvidence(chart, plan);
      state.topic = plan.topic;
      state.reading = V.interpret(chart, plan.topic, state.question, now,
        { questionPlan: plan, datedEvidence: dated });
      addQuestionFocus(state.reading, chart, state.question, plan.topic);
      state.savedIntentionId = null;
      state.intentionDraft = defaultIntentionDraft(state.reading);
    } catch (err) {
      toast('Could not compute: ' + err.message);
      return;
    }
    render();
  }

  function planPreviewCard(plan) {
    if (!plan || !plan.raw) return '';
    if (plan.refusal) {
      return `<div class="card" style="border-color:var(--gold)" role="status">
        <div class="row between wrap"><span class="pill gold">Honest refusal</span><span class="tiny muted">Parse hash <code>${esc(plan.hash)}</code></span></div>
        <p style="margin-top:9px;font-size:13.5px"><strong>${esc(plan.refusal.headline)}</strong></p>
        <p class="small muted" style="margin-top:5px">${esc(plan.refusal.reason)}</p>
        <p class="small" style="margin-top:7px">${esc(plan.refusal.suggestion)}</p>
      </div>`;
    }
    const w = plan.window;
    return `<div class="card" role="status">
      <div class="row between wrap"><span class="pill ${plan.invalidDate ? 'gold' : 'teal'}">${plan.invalidDate ? 'Check the date' : 'How I read your question'}</span><span class="tiny muted num">${esc(plan.hash)}</span></div>
      ${plan.invalidDate ? `<p class="small" style="margin-top:8px"><strong>${esc(plan.invalidDate)}</strong> is not a real date. Satya will not guess a different window — write a valid date and generate again.</p>` : ''}
      <div class="kv" style="margin-top:8px"><span class="k">Topic</span><span class="v">${esc(topicLabel(plan.topic))}</span></div>
      <div class="kv"><span class="k">Window</span><span class="v num">${w ? esc(w.label) + ' · ' + esc(w.start) + ' → ' + esc(w.end) : 'engine-chosen dasha window'}</span></div>
      ${plan.person ? `<div class="kv"><span class="k">Person</span><span class="v">${esc(plan.person.label)} (active kundli)</span></div>` : ''}
      ${plan.caveats.map(c => `<p class="tiny muted" style="margin-top:6px">${esc(c)}</p>`).join('')}
      <p class="tiny muted" style="margin-top:6px">Deterministic parse — the same words at the same date always resolve to the same topic and window.</p>
    </div>`;
  }

  /** Parse with the six-script receipt, while the 12-topic router covers
   * newer areas such as travel, education, legal and siblings. Manual taps
   * are applied last and therefore always win over either router. */
  function parseQuestion(text) {
    if (!Q) return null;
    const p = Q.parse(text, Object.keys(V.TOPICS), state.topic);
    const ask = ASK ? ASK.route(text || '') : null;
    if (ask && !ask.fallback && (!Q.TOPIC_ORDER.includes(ask.topic) || !p.matched.length)) {
      p.topic = ask.topic;
      p.matched = ask.matched.slice();
      p.askRoute = ask;
    }
    if (state.topicLocked || state.topicManual && V.TOPICS[state.topic]) {
      p.topic = state.topic;
      p.overridden = true;
      p.explanation = 'Manual topic override — keywords did not choose this topic.';
    }
    return p;
  }

  function parseReceiptHtml(p) {
    if (!p) return '';
    const label = V.TOPICS[p.topic] ? V.TOPICS[p.topic].label : p.topic;
    const kv = (k, v) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v tiny">${v}</span></div>`;
    const amb = p.ambiguous && p.ambiguous.length
      ? kv('Also matched (not used)', p.ambiguous.map(a => `${esc(V.TOPICS[a.topic] ? V.TOPICS[a.topic].label : a.topic)}: ${esc(a.matched.join(', '))}`).join(' · '))
      : '';
    return `<div class="card" id="parseReceipt">
      <div class="card-head"><h2>How Satya read your question</h2><span class="pill teal">${p.overridden ? 'Manual override' : 'Keywords'} · <code>${esc(p.parseHash)}</code></span></div>
      ${kv('Topic routed to', `<strong>${esc(label)}</strong>${p.overridden ? ' <span class="muted">(chosen by you)</span>' : ''}`)}
      ${kv('Words matched', p.matched.length ? esc(p.matched.join(', ')) : '<span class="muted">none — manual topic kept</span>')}
      ${amb}
      ${p.timeframe ? kv('Timeframe noticed', esc(p.timeframe.label) + ' <span class="muted">(no calendar-year forecast is invented)</span>') : ''}
      ${p.focus ? kv('Question focus', esc(p.focus.label)) : ''}
      <p class="tiny muted" style="margin-top:8px"><strong>No AI:</strong> only the exact words above were used to pick a topic and order the cards. Nothing in your question changes a chart rule or the reading's determinism hash. You can override the topic with the buttons above.</p>
    </div>`;
  }

  /** Turn interpretation into an observable, user-owned next step. */
  function readingPlanCard(reading) {
    const draft = state.intentionDraft && state.intentionDraft.reviewDate
      ? state.intentionDraft : defaultIntentionDraft(reading);
    state.intentionDraft = draft;
    const saved = state.savedIntentionId
      ? L.getIntentions().find(item => item.id === state.savedIntentionId) : null;
    if (saved) {
      return `<div class="card teal intention-card" id="reading-plan">
        <div class="card-head"><h2>Your reading plan is saved</h2><span class="pill teal">Observable</span></div>
        <p class="small"><strong>My action:</strong> ${esc(saved.action)}</p>
        <div class="evidence"><strong>Success looks like:</strong> ${esc(saved.evidence)}<br><span class="num">Review on ${esc(saved.reviewDate)}</span></div>
        <p class="tiny muted" style="margin-top:8px">This is your intention, not an astrological prediction. It is tracked separately from claim accuracy.</p>
        <div class="row wrap" style="margin-top:10px">
          <button class="btn primary" type="button" data-action="goto" data-tab="ledger" data-focus="ledger-plans">Review in Ledger</button>
          <button class="btn ghost" type="button" data-action="new-intention">Create another plan</button>
        </div>
      </div>`;
    }
    return `<div class="card intention-card" id="reading-plan">
      <div class="card-head"><h2>Turn this into a plan you can check</h2><span class="pill gold">Your choice</span></div>
      <p class="small muted">Satya will not choose your goal for you. Name one action and what would count as evidence. A date window alone does not prove that an outcome happened.</p>
      <form id="intentionForm" style="margin-top:12px">
        <label class="field"><span>What will you do?</span>
          <input id="intentionAction" name="action" required minlength="3" maxlength="240" value="${esc(draft.action)}" placeholder="e.g. Apply for two roles that match my skills"></label>
        <label class="field"><span>What will prove it worked?</span>
          <textarea id="intentionEvidence" name="evidence" required minlength="3" maxlength="280" placeholder="e.g. I receive two interview invitations by the review date">${esc(draft.evidence)}</textarea></label>
        <label class="field"><span>Review date</span>
          <input id="intentionReviewDate" name="reviewDate" type="date" required min="${esc(localToday())}" value="${esc(draft.reviewDate)}"></label>
        <button class="btn primary block" type="submit">Save my reading plan</button>
        <p class="tiny muted" style="margin-top:7px">Saved on this device and tracked separately from astrology claim accuracy.</p>
      </form>
    </div>`;
  }

  /** The live "understood as" line under the question box. */
  function askRouteHtml(route) {
    if (!route) return '';
    const label = topicLabel(route.topic);
    const words = (route.matched || []).slice(0, 4).join(', ');
    if (route.fallback) {
      const chosen = topicLabel(state.topic);
      return `<span class="tiny muted">No topic words matched yet — Generate will use the selected area (${esc(chosen)}). Tap a topic to change it.</span>`;
    }
    if ((state.topicLocked || state.topicManual) && state.topic !== route.topic) {
      const chosen = topicLabel(state.topic);
      return `<span class="pill teal">Chosen area: ${esc(chosen)}</span> <span class="tiny muted">your tapped topic will be used · text matches ${esc(label)} (${esc(words)})</span>`;
    }
    return `<span class="pill teal">Understood as: ${esc(label)}</span> <span class="tiny muted">matched ${esc(words)} · confidence ${esc(route.confidence)}</span>`;
  }

  /** The routing receipt shown on a generated reading. */
  function routingLineHtml(route) {
    if (!route) return '';
    const label = topicLabel(route.topic);
    const words = (route.matched || []).slice(0, 4).join(', ');
    if (route.fallback) {
      return `<p class="tiny muted" style="margin-top:7px"><strong>Chosen area:</strong> ${esc(label)} · no topic words matched · routing confidence ${esc(route.confidence)}</p>`;
    }
    if (route.manual) {
      const routedLabel = topicLabel(route.routedTopic);
      return `<p class="tiny muted" style="margin-top:7px"><strong>Chosen area:</strong> ${esc(label)} · your tapped topic overrides the text match (${esc(routedLabel)}) · matched ${esc(words || '—')} · routing confidence ${esc(route.confidence)}</p>`;
    }
    return `<p class="tiny muted" style="margin-top:7px"><strong>Understood as:</strong> ${esc(label)} · matched ${esc(words || '—')} · routing confidence ${esc(route.confidence)}</p>`;
  }

  /** Move the highlight to the topic the text currently routes to. */
  function syncAskTopic(topic) {
    document.querySelectorAll('#screen [data-action="topic"]').forEach(b => {
      b.classList.toggle('primary', b.dataset.value === topic);
      b.setAttribute('aria-pressed', b.dataset.value === topic ? 'true' : 'false');
    });
  }

  /** Decide the area for Prashna without changing the natal Generate path. */
  function effectiveAskTopic(text) {
    const route = currentAskRoute(text || '');
    let routedTopic = route.topic;
    let matched = route.matched || [];
    let fallback = route.fallback;
    // The twelve-area router is primary; the six-script receipt is a fallback
    // for its vocabulary. Neither can bypass the dated parser's safeguards.
    if (Q && fallback) {
      const parsed = Q.parse(text, Object.keys(V.TOPICS), state.topic);
      if (parsed.matched.length) {
        routedTopic = parsed.topic;
        matched = parsed.matched;
        fallback = false;
      }
    }
    const locked = !!(state.topicLocked || state.topicManual);
    const topic = locked ? state.topic : (fallback ? state.topic : routedTopic);
    const receipt = Object.assign({}, route, {
      topic,
      routedTopic,
      matched,
      fallback,
      manual: topic !== routedTopic,
      parse: parseQuestion(text)
    });
    return { topic, route: receipt };
  }

  function viewAsk() {
    const liveRoute = currentAskRoute(state.question || '');
    const topics = Object.entries(V.TOPICS).map(([k, t]) =>
      `<button class="btn sm ${state.topic === k ? 'primary' : ''}" data-action="topic" data-value="${k}" aria-pressed="${state.topic === k ? 'true' : 'false'}">${esc(t.label)}</button>`).join('');
    const followUps = QUICK_ASK[state.topic] || (GUIDE && GUIDE.followUps(state.topic)) || QUICK_ASK.career;
    const quick = followUps.map(q =>
      `<button class="btn sm ghost" type="button" data-action="quick-ask" data-value="${esc(q)}">${esc(q)}</button>`).join('');
    const liveRouteTopic = liveRoute && !liveRoute.fallback ? liveRoute.topic : null;
    const livePlan = state.questionPlan || (state.question && state.question.trim()
      ? Q.parse(state.question, questionOpts(liveRouteTopic)) : null);
    const g = state.askGuide;
    const guideStale = g && g.topic && (state.topicManual || state.topicLocked) && state.topic !== g.topic;
    const guideHtml = g ? `<div class="evidence ask-guide" role="status" style="margin-top:10px">
        <strong>${guideStale ? 'You overrode the routed topic.' : 'How Satya understood you:'}</strong>
        ${esc(GUIDE ? GUIDE.explain(g) : '')}
        ${guideStale ? ` Routed topic was <strong>${esc(g.topicLabel || topicLabel(g.topic))}</strong>; generating will use <strong>${esc(topicLabel(state.topic))}</strong>.` : ''}
        ${g.timing ? ` <span class="pill gold num">${g.year ? 'timing · ' + esc(g.year) : 'timing question'}</span>` : ''}
        ${g.alternatives && g.alternatives.length ? `<div class="tiny" style="margin-top:3px">Also possible: ${g.alternatives.map(a => esc((GUIDE && GUIDE.TOPIC_LABELS[a]) || topicLabel(a))).join(' · ')}</div>` : ''}
      </div>` : '';
    const it = state.intent;
    const receipt = it ? `
      <div class="card ${it.refused ? 'gold' : 'teal'}" data-intent="${esc(it.source)}">
        <div class="card-head"><h2>${it.refused ? 'Not answered by the chart' : 'How your question was read'}</h2><span class="pill">receipt ${esc(it.hash)}</span></div>
        <p class="small">${esc(it.explanation)}</p>
        ${it.refused ? `<p class="small muted" style="margin-top:8px">${esc(it.alternative)}</p>` : `
        <div class="row wrap tiny muted" style="margin-top:8px">
          ${it.matched.length ? `<span>Matched: ${it.matched.slice(0, 6).map(m => `<code>${esc(m.term)}</code>`).join(' ')}</span>` : ''}
          <span>Timeframe: <strong class="num">${esc(it.timeframe.label)}</strong>${it.timeframe.explicit ? ` (${esc(it.timeframe.start)} → ${esc(it.timeframe.end)})` : ''}</span>
        </div>
        ${it.timeframe.explicit ? '<p class="tiny muted" style="margin-top:6px">The claim windows below still come from your dasha periods; your stated timeframe is recorded in the receipt for you to compare against.</p>' : ''}`}
      </div>` : '';
    const r = state.reading;
    const parse = state.questionParse || parseQuestion('');
    // A "when" question puts the dated dasha-window claim first — the same
    // claims and the same hash, only a different presentation order.
    const claims = r ? (parse && parse.focus && parse.focus.id === 'timing'
      ? r.claims.slice().sort((a, b) => (b.evidence[0].ruleId === 'BPHS-5.2' ? 1 : 0) - (a.evidence[0].ruleId === 'BPHS-5.2' ? 1 : 0))
      : r.claims) : [];
    const readingHtml = r ? `
      <div class="section-title">फलादेश · Your evidence-backed reading</div>
      ${planPreviewCard(r.questionPlan || livePlan)}
      <div class="card teal">
        <div class="row between wrap"><span class="pill teal">${esc(r.orientation)}</span><span class="pill">Confidence: ${esc(r.confidence)}</span></div>
        ${parse ? `<p class="tiny muted" style="margin-top:7px">Question routed to <strong>${esc(V.TOPICS[r.topic] ? V.TOPICS[r.topic].label : r.topic)}</strong>${parse.focus && parse.focus.id === 'timing' ? ' · timing claim shown first' : ''}</p>` : ''}
        <p class="small" style="margin-top:10px">${esc(r.summary)}</p>
        <div class="row wrap small muted" style="margin-top:9px">
          <span>Current dasha: <strong>${r.dasha ? esc(r.dasha.maha) + '–' + esc(r.dasha.antara) : 'not available for this instant'}</strong></span>
          <span>·</span><span>Window: <strong class="num">${r.window.start} → ${r.window.end}</strong></span>
        </div>
        ${routingLineHtml(state.routing)}
        ${r.dated ? '<p class="tiny" style="margin-top:7px">Dated measurements below are computed from the sky and dasha table for the window you asked about — not prose generated for a sign.</p>' : ''}
      </div>
      ${qaParsedCard(r.parsed)}${qaFocusCard(r.focus, r.parsed)}
      ${claims.map((cl, i) => `
        <div class="claim split">
          <div class="row between"><span class="pill ${cl.confidence === 'Moderate' ? 'teal' : ''}">${esc(cl.confidence)} confidence</span><span class="tiny muted num">Claim ${i + 1}</span></div>
          <p style="margin-top:8px;font-size:12.5px">${esc(cl.statement)}</p>
          <div class="evidence"><code>${esc(cl.evidence[0].ruleId)}</code> · ${esc(cl.evidence[0].title)}<br>${esc(cl.evidence[0].fact)}</div>
          <div class="tiny muted" style="margin-top:7px"><strong>Classical window:</strong> ${esc(cl.window.start)} → ${esc(cl.window.end)} · interpretive, not a guaranteed event</div>
        </div>`).join('')}
      ${readingPlanCard(r)}
      <div class="row wrap" style="margin-top:10px">
        <button class="btn primary grow" data-action="save-claims">Save ${r.claims.length} claims to Ledger</button>
        <button class="btn" data-action="listen-reading">🔊 Listen</button>
        <button class="btn" data-action="copy-reading">Copy reading</button>
        <button class="btn" data-action="verify-determinism">Verify determinism</button>
        <button class="btn" data-action="share-reading">↗ Share this answer</button>
      </div>
      ${state.determinismOk !== null ? `<p class="small ${state.determinismOk ? 'muted' : ''}" style="margin-top:8px;color:${state.determinismOk ? '' : 'var(--danger)'}">${state.determinismOk
        ? '✓ Re-ran the engine: identical output hash <code>' + r.determinismHash + '</code>. Same chart + question always gives the same reading.'
        : '✗ Determinism check failed — please report this.'}</p>` : ''}
      <p class="tiny muted" style="margin-top:8px">Reading hash <code>${r.determinismHash}</code> · ${r.claims.length} rule-cited claims · 0 remedies sold · 0 minutes metered.</p>
    ` : (livePlan && (livePlan.refusal || livePlan.invalidDate)
      ? planPreviewCard(livePlan)
      : `<div class="empty">${emptyArt('ask')}<div>Choose a topic and generate a reading.<br>Ask a real question, with a date if you have one.<br>Every claim cites the exact chart rule behind it.</div></div>`);

    return `
      <div class="section-title">प्रश्न · Ask your chart</div>
      <div class="card gold jump-target" id="ask-top" tabindex="-1">
        <h1>Ask anything. Show your working.</h1>
        <p class="small muted" style="margin-top:5px">Type a real question as you would say it — a job, a visa, a baby, a court case. A date is optional: Satya shows how it understood your words, then computes the dasha and sky for that window and prints its evidence. No AI persona, no per-minute timer, no guaranteed event.</p>
        <label class="field" style="margin-top:12px"><span>Ask in your own words (English, हिन्दी or ଓଡ଼ିଆ — a date is optional)</span>
          <textarea id="questionInput" placeholder="e.g. “Should I change jobs this year?”, “Will I get a visa?”, “Kab milega paisa?”">${esc(state.question)}</textarea></label>
        ${VOICE && VOICE.supported(window)
          ? `<div class="row wrap" style="margin-top:8px"><button class="btn sm ghost" type="button" data-action="voice-input" aria-pressed="${!!state.listening}">${state.listening ? '⏹ Listening… tap to stop' : '🎤 Ask by voice'}</button><span class="tiny muted">Your browser's speech service may process the audio — Satya itself sends and stores nothing beyond the transcript in this box.</span></div>`
          : `<p class="tiny muted" style="margin-top:6px">Voice input needs a browser with speech recognition (Chrome or Edge); typing works everywhere, and nothing extra is sent either way.</p>`}
        <div id="askRouteLive" style="margin-top:6px">${askRouteHtml(liveRoute)}</div>
        <div class="row wrap" style="margin-top:8px">
          <button class="btn grow" type="button" data-action="understand-ask">Understand my question first</button>
        </div>
        ${guideHtml}
        <div class="tiny muted" style="margin-top:10px">Topic (tap to override the routed one):</div>
        <div class="row wrap" style="margin-top:5px">${topics}</div>
        <div class="row wrap" style="margin-top:8px">${quick}</div>
        <div class="row" style="gap:8px;margin-top:12px">
          <button class="btn primary grow" data-action="generate">Generate evidence-backed reading</button>
        </div>
        <div class="row wrap" style="margin-top:9px">
          <button class="btn grow" data-action="cast-prashna">No known birth time? Cast a Prashna</button>
        </div>
        <p class="tiny muted" style="margin-top:6px">Prashna reads the chart of the moment you ask, at your place — the classical answer when the birth time is unknown. It is a different tradition from the natal reading, and it says so.</p>
      </div>
      <div id="askPlanPreview">${livePlan && !r ? planPreviewCard(livePlan) : ''}</div>
      ${parseReceiptHtml(parse)}
      ${prashnaCard(state.prashna)}
      ${receipt}
      ${readingHtml}
      <div class="notice" style="margin-top:10px"><strong>Honest limits:</strong> Astrology is interpretive, not science. Confidence is deliberately capped at "Moderate". Medical, legal and guaranteed-investment questions are refused rather than answered from a chart. Nothing here predicts a guaranteed event or recommends paid remedies.</div>
    `;
  }

  /* ---------------- Calibration & seals ----------------
   * The Evidence Lab next door says how much of the record exists (intervals,
   * shrunk estimates, grades, confidence calibration). This card asks the
   * harder question: could that record have happened by chance, how good are
   * the forecasts in scoring terms, and is the record itself intact? Wilson
   * interval, exact binomial test against a coin flip, Brier score against the
   * no-skill baseline, integrity checks, and a SHA-256 seal that makes an
   * exported dossier tamper-evident. */
  function calibrationCard(entries) {
    const r = calibrationData(entries);
    if (!r) return `<div class="card"><div class="card-head"><h2>Calibration</h2><span class="pill danger">unavailable</span></div>
      <p class="small muted">The calibration engine did not load, so no statistics are shown rather than wrong ones.</p></div>`;
    const pct = x => (x * 100).toFixed(1) + '%';
    const ci = r.ci.center === null ? null : `${pct(r.ci.low)} – ${pct(r.ci.high)}`;
    const need = r.chance.requiredFor10PointEffect;
    const progress = need ? Math.min(100, Math.round(100 * r.resolved / need)) : 0;
    const skill = r.scoring.brierSkill;
    const issues = r.integrity.issues.length
      ? `<div class="notice warn"><strong>Ledger integrity:</strong> ${r.integrity.issues.map(esc).join('; ')}. Fix these before reading the numbers as evidence.</div>`
      : `<p class="tiny muted" style="margin-top:8px">Integrity check clean: no duplicate IDs, no outcomes dated before their window opened, every claim carries a checkable window of three years or less.</p>`;
    return `<div class="card" id="calibration-lab">
      <div class="card-head"><h2>अंशांकन · Calibration &amp; seals</h2><span class="pill ${r.resolved >= need && r.chance.pValue < 0.05 ? 'teal' : 'gold'}">${r.resolved ? r.resolved + ' resolved' : 'no outcomes yet'}</span></div>
      <p class="small muted" style="margin-bottom:8px">The Evidence Lab above says how much record there is. This says whether it could have happened by chance, scores the forecasts, and seals the ledger so an export can be checked without trusting anyone.</p>
      <p class="small" style="margin-bottom:10px">${esc(r.verdict)}</p>
      <div class="grid3">
        <div class="stat"><div class="v num">${r.accuracy === null ? '—' : pct(r.accuracy)}</div><div class="k">Confirmed</div></div>
        <div class="stat"><div class="v num">${ci || '—'}</div><div class="k">95% Wilson interval</div></div>
        <div class="stat"><div class="v num">${r.resolved ? r.chance.pValue : '—'}</div><div class="k">p vs coin flip</div></div>
      </div>
      ${r.resolved ? `<div class="bar" style="margin-top:12px" role="img" aria-label="${r.resolved} of ${need} resolved claims toward a detectable 10-point edge"><span style="width:${progress}%"></span></div>
        <p class="tiny muted" style="margin-top:5px">${r.resolved} of ${need} resolved claims needed before a 10-point edge over chance is even detectable at 80% power. Right now ${r.resolved} claims could only reveal an effect larger than ${pct(r.chance.detectableEffect)}. Test method: ${esc(r.chance.method)}.</p>` : ''}
      <div class="kv"><span class="k">Brier score</span><span class="v num">${r.scoring.brier === null ? '—' : r.scoring.brier.toFixed(4)} <span class="muted tiny">vs ${r.scoring.chanceBrier.toFixed(2)} coin flip</span></span></div>
      <div class="kv"><span class="k">Brier skill score</span><span class="v num">${skill === null ? '—' : pct(skill)}</span></div>
      <div class="kv"><span class="k">Log loss</span><span class="v num">${r.scoring.logLoss === null ? '—' : r.scoring.logLoss.toFixed(4)}</span></div>
      ${r.scoring.unscored ? `<p class="tiny muted">${r.scoring.unscored} resolved claim${r.scoring.unscored === 1 ? '' : 's'} carried no recognised confidence label and were left out of the scores rather than guessed.</p>` : ''}
      ${issues}
      <p class="tiny muted" style="margin-top:6px">Ledger seal <code>${esc(r.integrity.seal.slice(0, 8))}</code> · <span class="num">${esc(r.integrity.seal.slice(0, 24))}…</span> — SHA-256 over ${esc(String(r.integrity.verifiedFields.length))} canonical fields per claim, sorted by ID, so reordering the ledger never changes it.</p>
      <div class="row wrap" style="margin-top:10px">
        <button class="btn sm primary" data-action="dossier-export">Export evidence dossier</button>
        <button class="btn sm" data-action="dossier-verify">Verify a dossier</button>
      </div>
      <details style="margin-top:10px"><summary class="small">What this can and cannot prove</summary>
        <ul class="small muted" style="margin:6px 0 0 16px">${r.caveats.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
      </details>
    </div>`;
  }

  /** Write down what would count as "happened" before the window closes. */
  function criterionSheet(id) {
    const e = L.getEntries().find(x => x.id === id);
    if (!e) { toast('That claim is no longer in your Ledger'); return; }
    const defaultDate = e.checkDate || (e.window && e.window.end) || todayLocal();
    openSheet(`
      <div class="sheet-head"><h2>Define the test</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <p class="small muted">Claim: “${esc(e.statement)}”</p>
      <form id="criterionForm">
        <input type="hidden" name="id" value="${esc(e.id)}">
        <label class="field"><span>What concrete, observable outcome would count as “happened”?</span>
          <textarea name="criterion" required maxlength="300" placeholder="e.g. I receive a written offer in my field before this date">${esc(e.criterion || '')}</textarea></label>
        <label class="field"><span>Check on this date</span><input name="checkDate" type="date" value="${esc(defaultDate)}"></label>
        <button class="btn primary block" type="submit">Save the test</button>
      </form>
      <p class="tiny muted" style="margin-top:9px">Write this before the window passes, while you still do not know the outcome. It is self-reported on this device — Satya never claims to verify your life — but it makes hindsight much harder.</p>
    `);
  }

  const pct = x => x == null || !isFinite(x) ? '—' : Math.round(x * 100) + '%';
  const intervalText = iv => iv ? pct(iv.lower) + '–' + pct(iv.upper) : '—';

  function witnessHtml(r) {
    if (!r) return '';
    if (r.ok === false) return `<p class="small danger-text" style="margin-top:8px">${esc(r.reason)}</p>`;
    if (r.kind === 'audit') {
      return `<div class="witness-result" style="margin-top:10px">
        <div class="row between wrap"><span class="pill ${r.failed === 0 ? 'teal' : 'danger'}">${r.agreed}/${r.total} agreed within 1 second</span><span class="tiny muted num">max ${r.maxDeltaMs} ms</span></div>
        <p class="small" style="margin-top:7px">Two independently written solvers — Year Ahead’s 1-day scan and the Evidence Lab’s 6-hour scan — were run on every dated contact in the next 12 months. ${r.failed === 0 ? 'Every date re-derives to the same instant to within a second.' : r.failed + ' contact(s) did not agree; those rows are listed below.'}</p>
        ${r.failed ? r.rows.filter(x => !x.agreesWithinSecond).map(x => `<div class="kv"><span class="k num">${esc(x.date)} ${esc(x.graha)} ${esc(x.aspect)} ${esc(x.point)}</span><span class="v num">${x.deltaMilliseconds} ms</span></div>`).join('') : ''}
        <p class="tiny muted" style="margin-top:6px">Hash <code>${esc(r.hash)}</code>.</p>
      </div>`;
    }
    const pill = r.verdict === 'confirmed' ? 'teal' : r.verdict === 'off_by_days' ? '' : 'danger';
    const stamp = r.exactAt ? new Date(r.exactAt + (Number(state.profile.utcOffsetMinutes) || 0) * 60000).toISOString() : '';
    const when = stamp ? stamp.slice(0, 10) + ' · ' + stamp.slice(11, 16) + ' local' : 'not found in window';
    return `<div class="witness-result" style="margin-top:10px">
      <div class="row between wrap"><span class="pill ${pill}">${esc(r.verdict.replace(/_/g, ' '))}</span><span class="tiny muted num">${esc(r.aySystem)} ayanamsa</span></div>
      <p class="small" style="margin-top:7px">${esc(r.note)}</p>
      <div class="kv"><span class="k">Measured instant</span><span class="v num">${esc(when)}</span></div>
      <div class="kv"><span class="k">Offset from claim</span><span class="v num">${r.offsetDays == null ? '—' : (r.offsetDays >= 0 ? '+' : '') + r.offsetDays.toFixed(2) + ' days'}</span></div>
      <div class="kv"><span class="k">Separation at claimed instant</span><span class="v num">${r.separationAtClaim == null ? '—' : r.separationAtClaim.toFixed(3) + '°'}</span></div>
      <p class="tiny muted" style="margin-top:6px">${esc(r.method)} Hash <code>${esc(r.determinismHash)}</code>.</p>
    </div>`;
  }

  /** Calibrated accuracy + independent verification of dated sky claims. */
  function evidenceLabCard() {
    const cal = EV.calibrate(L.getEntries());
    const confRows = cal.byConfidence.filter(b => b.total > 0).map(b =>
      `<div class="kv"><span class="k">${esc(b.label)}</span><span class="v num">${pct(b.observed)} <span class="muted tiny">(${b.correct}/${b.total}, 95% ${intervalText(b.interval)})</span></span></div>`).join('');
    const ruleRows = cal.byRule.slice(0, 12).map(b =>
      `<div class="kv"><span class="k"><code>${esc(b.ruleId)}</code> <span class="tiny muted">${esc(b.grade.label)}</span></span><span class="v num">${pct(b.observed)} <span class="muted tiny">(${b.correct}/${b.total}, ${intervalText(b.interval)})</span></span></div>`).join('');
    return `<div class="card" id="ledger-evidence" tabindex="-1">
      <div class="card-head"><h2>प्रमाण · Evidence Lab</h2><span class="pill teal">Wilson 95% · Jeffreys prior</span></div>
      <p class="small muted">A single hit is not an accuracy rate. Satya reports the uncertainty around every score and shrinks small samples toward a neutral prior before calling a rule tested.</p>
      <div class="grid3" style="margin-top:10px">
        <div class="stat"><div class="v num">${pct(cal.accuracy)}</div><div class="k">Observed</div></div>
        <div class="stat"><div class="v num">${pct(cal.posterior)}</div><div class="k">Shrunk estimate</div></div>
        <div class="stat"><div class="v num">${intervalText(cal.interval)}</div><div class="k">95% interval</div></div>
      </div>
      <p class="small" style="margin-top:9px"><strong>${esc(cal.grade.label)}</strong> — ${esc(cal.grade.note)}</p>
      ${confRows ? `<div class="section-title" style="margin:11px 0 4px">Confidence calibration</div>${confRows}${cal.calibration ? `<p class="tiny muted" style="margin-top:5px">${esc(cal.calibration.note)}</p>` : ''}` : ''}
      ${ruleRows ? `<div class="section-title" style="margin:11px 0 4px">Rule-level reliability</div>${ruleRows}` : ''}

      <div class="section-title" style="margin:14px 0 4px">आकाश साक्षी · Sky Witness</div>
      <p class="small muted">Dated astronomical claims are measurable, not matters of belief. Paste one — from Satya or another almanac — and a second, independently written solver re-derives the exact instant from the ephemeris. Interpretations are never auto-confirmed.</p>
      <div class="row wrap" style="margin-top:8px">
        <input id="witnessInput" type="text" value="${esc(state.witnessText)}" placeholder="Saturn conjunct Moon on 2027-02-25" aria-label="Dated astronomical claim to verify" style="flex:1 1 210px;min-width:0">
        <button class="btn sm primary" type="button" data-action="witness-verify">Measure</button>
      </div>
      <div class="row wrap" style="margin-top:7px">
        <button class="btn sm ghost" type="button" data-action="witness-sample">Use next dated contact</button>
        <button class="btn sm ghost" type="button" data-action="witness-audit">Audit all 12 months</button>
      </div>
      ${witnessHtml(state.witnessResult)}
      <p class="tiny muted" style="margin-top:8px">The witness only checks positions the sky actually occupied; whether an event meant anything in your life stays a human decision in the ledger below.</p>
    </div>`;
  }

  function viewLedger() {
    const s = L.scorecard(), entries = L.getEntries();
    const intentions = L.getIntentions();
    const journal = L.getJournal();
    const journalCard = `<div class="card">
      <div class="card-head"><h2>दैनिक जाँच · Check-in history</h2><span class="pill">${journal.length} day${journal.length === 1 ? '' : 's'}</span></div>
      ${journal.length ? journal.slice(0, 14).map(j => `<div class="kv"><span class="k num">${esc(j.date)} · <strong>${esc(j.mood)}</strong></span><span class="v tiny muted">${esc(j.note || '')}</span></div>`).join('') : '<p class="small muted">No check-ins yet. Add one from the Today screen — one word a day, on this device only.</p>'}
      <p class="tiny muted" style="margin-top:7px">Descriptions, not diagnoses. Erased with “Erase everything”.</p>
    </div>`;
    const due = entries.filter(e => isDueEntry(e));
    const counts = { all: entries.length, pending: s.pending, due: due.length, confirmed: s.correct, not_happened: s.resolved - s.correct };
    const filter = ['all', 'pending', 'due', 'confirmed', 'not_happened'].includes(state.ledgerFilter) ? state.ledgerFilter : 'all';
    const visible = filter === 'all' ? entries
      : filter === 'due' ? due
      : entries.filter(e => e.status === filter);
    const filterBtn = (v, label) => `<button class="btn sm ${filter === v ? 'primary' : ''}" data-action="ledger-filter" data-value="${v}" aria-pressed="${filter === v}">${label} <span class="num">${counts[v]}</span></button>`;
    const byTopic = Object.entries(s.byTopic).map(([t, d]) =>
      `<div class="kv"><span class="k">${esc(V.TOPICS[t] ? V.TOPICS[t].label : t)}</span><span class="v num">${d.correct}/${d.total} (${Math.round(100 * d.correct / d.total)}%)</span></div>`).join('');
    const plansHtml = `<div class="section-title jump-target" id="ledger-plans" tabindex="-1">reading plans · Your observable next steps</div>
      <div class="card intention-ledger" id="reading-plans">
        <div class="card-head"><h2>What you chose to do</h2><span class="pill ${dueIntentions().length ? 'gold' : 'teal'}">${dueIntentions().length ? dueIntentions().length + ' due' : intentions.length + ' saved'}</span></div>
        <p class="tiny muted" style="margin-bottom:10px">Your plans are separate from astrology claims: completing one never changes the accuracy score above.</p>
        ${intentions.length ? intentions.map(item => {
          const due = item.status === 'pending' && item.reviewDate <= localToday();
          const statusLabel = item.status === 'completed' ? 'Completed' : item.status === 'not_completed' ? 'Not completed' : due ? 'Review due' : 'Pending';
          return `<article class="intention-item ${esc(item.status)}">
            <div class="row between wrap"><span class="pill ${item.status === 'completed' ? 'teal' : item.status === 'not_completed' ? '' : 'gold'}">${esc(statusLabel)}</span><span class="tiny muted num">Review ${esc(item.reviewDate)}</span></div>
            <p class="intention-action">${esc(item.action)}</p>
            <div class="evidence"><strong>Success looks like:</strong> ${esc(item.evidence)}</div>
            <div class="tiny muted" style="margin-top:6px">${esc(V.TOPICS[item.topic] ? V.TOPICS[item.topic].label : item.topic)}${item.profileName ? ' · Kundli: ' + esc(item.profileName) : ''}${item.readingHash ? ' · Reading <code>' + esc(item.readingHash) + '</code>' : ''}</div>
            ${item.resolutionNote ? `<p class="small" style="margin-top:7px"><strong>What happened:</strong> ${esc(item.resolutionNote)}</p>` : ''}
            <div class="entry-actions">
              <button class="btn sm" type="button" data-action="resolve-intention" data-id="${esc(item.id)}">${item.status === 'pending' ? 'Record outcome' : 'Update outcome'}</button>
              <button class="btn sm ghost" type="button" data-action="delete-intention" data-id="${esc(item.id)}">Delete</button>
            </div>
          </article>`;
        }).join('') : `<div class="empty" style="padding:18px 8px">No reading plans yet.<br>Generate a reading, then define one action and its evidence.</div>
          <button class="btn sm primary block" type="button" data-action="navigate" data-value="ask">Start from a reading</button>`}
      </div>`;
    return `
      <div class="section-title">पंजी · Prediction Ledger</div>
      <div class="card gold" id="ledger-top" tabindex="-1">
        <h1>Every reading keeps its receipts.</h1>
        <p class="small muted" style="margin-top:5px">Claims are timestamped with a checkable window. When the window passes, mark what actually happened — accuracy is computed openly on this device.</p>
        <div class="grid3" style="margin-top:12px">
          <div class="stat"><div class="v num">${s.total}</div><div class="k">Claims logged</div></div>
          <div class="stat"><div class="v num">${s.accuracy === null ? '—' : s.accuracy + '%'}</div><div class="k">Confirmed accuracy</div></div>
          <div class="stat"><div class="v num">${s.pending}</div><div class="k">Awaiting outcome</div></div>
        </div>
        ${s.resolved ? `<div class="bar" style="margin-top:12px"><span style="width:${s.accuracy}%"></span></div><p class="tiny muted" style="margin-top:5px">${s.correct} of ${s.resolved} resolved claims confirmed by you.</p>` : ''}
      </div>
      <div class="card" id="ledger-criteria">
        <div class="card-head"><h2>Make each claim testable</h2><span class="pill">${s.pendingWithCriterion}/${s.pending} awaiting · <code>${s.overdue}</code> due</span></div>
        <p class="small muted" style="margin-top:5px">A classical window alone is vague. Before the date passes, write down one concrete, observable outcome that would count as “happened” — so hindsight cannot rewrite the claim later.</p>
        ${s.total ? `<div class="bar" style="margin-top:9px"><span style="width:${Math.round(100 * s.withCriterion / s.total)}%"></span></div><p class="tiny muted" style="margin-top:5px">${s.withCriterion} of ${s.total} claims have an explicit test written down.</p>` : ''}
        <p class="tiny muted" style="margin-top:6px">Self-reported on this device: Satya cannot verify your life, and never claims to.</p>
      </div>
      ${evidenceLabCard()}
      ${byTopic ? `<div class="card"><div class="card-head"><h2>Accuracy by topic</h2><span class="pill teal">Self-reported</span></div>${byTopic}</div>` : ''}
      ${calibrationCard(entries)}
      ${journalCard}
      ${plansHtml}
      <div class="row wrap" style="margin-bottom:12px">
        <button class="btn sm" data-action="export-ledger">Export claims &amp; plans</button>
        <button class="btn sm" data-action="import-ledger">Import JSON</button>
        <button class="btn sm danger" data-action="clear-ledger">Clear claims</button>
      </div>
      <div class="row wrap" style="margin-bottom:10px" role="group" aria-label="Filter claims by outcome">
        ${filterBtn('all', 'All')} ${filterBtn('pending', 'Awaiting')} ${filterBtn('due', 'Due to resolve')} ${filterBtn('confirmed', 'Happened')} ${filterBtn('not_happened', 'Did not')}
      </div>
      <div class="section-title jump-target" id="ledger-due" tabindex="-1">${filter === 'all' ? `Logged claims (${entries.length})` : filter === 'due' ? `Due to resolve (${visible.length}) — their windows have passed` : `Showing ${visible.length} of ${entries.length} claims`}</div>
      ${entries.length ? (visible.length ? visible.map(e => `
        <div class="entry ${esc(e.status)}">
          <div class="row between wrap"><span class="pill ${e.status === 'confirmed' ? 'teal' : e.status === 'not_happened' ? 'danger' : ''}">${esc(e.status.replace('_', ' '))}</span><span class="tiny muted num">${esc((e.createdAt || '').slice(0, 10))}</span></div>
          <p style="font-size:12px;margin-top:8px">${esc(e.statement)}</p>
          <div class="evidence"><code>${esc(e.evidence && e.evidence[0] ? e.evidence[0].ruleId : 'rule')}</code> · ${esc(e.evidence && e.evidence[0] ? e.evidence[0].fact : '')}</div>
          <div class="tiny muted num" style="margin-top:6px">Window: ${esc(e.window ? e.window.start + ' → ' + e.window.end : '—')}${e.checkDate ? ' · Check by <strong>' + esc(e.checkDate) + '</strong>' : ''}</div>
          ${e.criterion ? `<div class="evidence" style="margin-top:6px"><strong>Test you defined:</strong> ${esc(e.criterion)}</div>` : ''}
          ${e.profileName ? `<div class="tiny muted" style="margin-top:4px">Kundli: ${esc(e.profileName)}</div>` : ''}
          ${e.question ? `<div class="tiny muted" style="margin-top:4px">Question: “${esc(e.question)}” · routed to ${esc(V.TOPICS[e.parsedTopic] ? V.TOPICS[e.parsedTopic].label : e.parsedTopic || state.topic)}${e.parseHash ? ' · parse <code>' + esc(e.parseHash) + '</code>' : ''}</div>` : ''}
          ${e.resolutionNote ? `<p class="small" style="margin-top:6px">Note: ${esc(e.resolutionNote)}</p>` : ''}
          <div class="entry-actions">
            ${e.status === 'pending' ? `<button class="btn sm ${e.criterion ? '' : 'primary'}" data-action="define-criterion" data-id="${esc(e.id)}">${e.criterion ? 'Edit test' : 'Define the test'}</button>` : ''}
            <button class="btn sm" data-action="resolve" data-id="${esc(e.id)}" data-status="confirmed">✓ Happened</button>
            <button class="btn sm" data-action="resolve" data-id="${esc(e.id)}" data-status="not_happened">✕ Didn't</button>
            <button class="btn sm ghost" data-action="note" data-id="${esc(e.id)}">Add note</button>
            <button class="btn sm ghost share-btn" data-action="share-claim" data-id="${esc(e.id)}">Share receipt</button>
            <button class="btn sm ghost" data-action="delete-entry" data-id="${esc(e.id)}">Delete</button>
          </div>
        </div>`).join('') : `<div class="empty">${emptyArt('ledger')}<div>No claims with this outcome yet.<br>Pick another filter above.</div></div>`) : `<div class="empty">${emptyArt('ledger')}<div>No claims yet.<br>Generate a reading in <strong>Ask</strong> and save its claims here.</div></div>`}
    `;
  }

  function viewAudit() {
    const a = state.auditResult;
    return `
      <div class="section-title">परीक्षा · Reading Audit</div>
      <div class="card gold jump-target" id="audit-top" tabindex="-1">
        <h1>Before you pay anyone for a reading…</h1>
        <p class="small muted" style="margin-top:5px">Paste a prediction from another app or astrologer. Satya checks it against your chart and flags fear framing, spend pressure and guaranteed claims.</p>
        <label class="field" style="margin-top:11px"><span>Pasted reading</span>
          <textarea id="auditInput" placeholder="e.g. You have Kaal Sarp Dosha and will face obstacles until next year. Do this puja and buy a gemstone costing ₹5,000 for relief...">${esc(state.auditText)}</textarea></label>
        <div class="row wrap">
          <button class="btn primary grow" data-action="run-audit">Audit this reading</button>
          <button class="btn sm" data-action="sample-audit">Try an example</button>
        </div>
      </div>
      ${a ? `
        <div class="card ${a.score >= 85 ? 'teal' : a.score >= 60 ? '' : 'danger'}">
          <div class="row between wrap"><h2>${esc(a.verdict)}</h2><span class="pill ${a.score >= 85 ? 'teal' : a.score >= 60 ? 'gold' : 'danger'} num">${a.score}/100</span></div>
          <div class="bar" style="margin-top:10px"><span style="width:${a.score}%"></span></div>
        </div>
        ${a.flags.length ? `<div class="section-title">Manipulation signals</div>${a.flags.map(f => `<div class="flag"><strong>${esc(f.label)}</strong> · <code>${f.hits.map(esc).join(', ')}</code></div>`).join('')}` : '<div class="card teal"><p class="small">✓ No fear, spend or certainty pressure detected in the text.</p></div>'}
        <div class="section-title">What your chart actually says</div>
        <div class="card">${a.references.length ? a.references.map(r => `<div class="kv"><span class="v">${esc(r)}</span></div>`).join('') : '<p class="small muted">No planet names detected in the pasted text, so no chart placements could be cross-checked.</p>'}
          <div class="notice" style="margin-top:10px">${esc(a.birthTimeNote)}</div>
          <p class="tiny muted" style="margin-top:8px">Audit hash <code>${esc(a.determinismHash)}</code> · same pasted reading and chart always give the same verdict.</p>
        </div>
        <div class="notice"><strong>Satya's promise:</strong> ${esc(a.promise)}</div>
      ` : ''}
    `;
  }

  /* ---------------- Panchang, transits, annual chart ---------------- */
  function qualityClass(q) {
    return q === 'best' ? 'teal' : q === 'good' ? 'gold' : q === 'neutral' ? '' : 'danger';
  }

  function panchangCard(p) {
    if (!p.choghadiya) {
      return `<div class="section-title">पंचांग · ${esc(p.date)}</div>
        <div class="card"><div class="card-head"><h2>${esc(p.weekday)}</h2><span class="pill">${esc(p.weekdayDeva)}</span></div>
        <p class="small muted">${esc(p.note)}</p>
        <div class="kv"><span class="k">Tithi</span><span class="v">${esc(p.tithi)}</span></div>
        <div class="kv"><span class="k">Nakshatra</span><span class="v">${esc(p.nakshatra)} · ${esc(p.yoga.name)} yoga</span></div>
        <div class="kv"><span class="k">Karana</span><span class="v">${esc(p.karana.name)}</span></div></div>`;
    }
    const cur = p.choghadiya.current;
    return `<div class="section-title">पंचांग · ${esc(p.date)}</div>
      <div class="card">
        <div class="row between wrap"><h2>${esc(p.weekdayDeva)} · ${esc(p.weekday)}</h2><span class="pill gold">${esc(p.weekdayLord)} vara</span></div>
        <div class="grid2" style="margin-top:9px">
          <div class="kv"><span class="k">Tithi</span><span class="v">${esc(p.tithi)} <span class="tiny muted">${p.tithiPercent}%</span></span></div>
          <div class="kv"><span class="k">Nakshatra</span><span class="v">${esc(p.nakshatra)} ${p.nakshatraPada} · ${esc(p.nakshatraLord)}</span></div>
          <div class="kv"><span class="k">Nitya yoga</span><span class="v">${esc(p.yoga.deva)} ${esc(p.yoga.name)}</span></div>
          <div class="kv"><span class="k">Karana</span><span class="v">${esc(p.karana.name)}</span></div>
          <div class="kv"><span class="k">Sunrise / Sunset</span><span class="v num">${esc(p.sunrise)} / ${esc(p.sunset)}</span></div>
          <div class="kv"><span class="k">Day length</span><span class="v num">${Math.floor(p.dayLengthMinutes / 60)}h ${p.dayLengthMinutes % 60}m</span></div>
        </div>
        <p class="tiny muted" style="margin-top:8px">Five limbs at local sunrise for ${esc(todayCoords().label || 'this place')}. Everything free — no "unlock the muhurat" step.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>चौघड़िया · Choghadiya</h2>
          <span class="pill ${cur ? qualityClass(cur.quality) : ''}">${cur ? 'now: ' + esc(cur.deva) + ' ' + esc(cur.name) : 'day &amp; night'}</span></div>
        ${p.choghadiya.day.map(w => `<div class="slot ${cur && cur.name === w.name && cur.start === w.start ? 'is-now' : ''}">
          <span class="slot-name">${esc(w.deva)} <em>${esc(w.name)}</em></span>
          <span class="slot-lord tiny muted">${esc(w.lord)}</span>
          <span class="slot-time num">${esc(w.start)} – ${esc(w.end)}</span>
          <span class="pill ${qualityClass(w.quality)}">${esc(w.quality)}</span>
        </div>`).join('')}
        ${p.choghadiya.night ? `<details style="margin-top:8px"><summary class="small">Night choghadiya (8 slots)</summary>
          ${p.choghadiya.night.map(w => `<div class="slot">
            <span class="slot-name">${esc(w.deva)} <em>${esc(w.name)}</em></span>
            <span class="slot-lord tiny muted">${esc(w.lord)}</span>
            <span class="slot-time num">${esc(w.start)} – ${esc(w.end)}</span>
            <span class="pill ${qualityClass(w.quality)}">${esc(w.quality)}</span>
          </div>`).join('')}</details>` : ''}
        <p class="tiny muted" style="margin-top:8px">Amrit, Shubh and Labh are the favourable slots; Char is neutral; Udveg, Kaal and Rog are traditionally avoided for beginnings. Slots are eighths of <em>this</em> day's daylight, so they shift with the season and the city.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>होरा · Planetary hours</h2>
          <span class="pill ${p.hora.current ? 'gold' : ''}">${p.hora.current ? 'now: ' + esc(p.hora.current.lord) : '24 horas'}</span></div>
        ${p.hora.list.slice(0, 6).map(h => `<div class="slot ${p.hora.current && p.hora.current.n === h.n ? 'is-now' : ''}">
          <span class="slot-name">${esc(h.lord)}</span>
          <span class="slot-lord tiny muted">${h.day ? 'day' : 'night'}</span>
          <span class="slot-time num">${esc(h.start)} – ${esc(h.end)}</span>
        </div>`).join('')}
        ${p.hora.list.length > 6 ? `<details style="margin-top:6px"><summary class="small">All 24 horas</summary>
          ${p.hora.list.map(h => `<div class="slot"><span class="slot-name">${esc(h.lord)}</span><span class="slot-lord tiny muted">${h.day ? 'day' : 'night'}</span><span class="slot-time num">${esc(h.start)} – ${esc(h.end)}</span></div>`).join('')}</details>` : ''}
        <p class="tiny muted" style="margin-top:8px">The first hora of the day belongs to the weekday lord, then the Chaldean order (Saturn → Jupiter → Mars → Sun → Venus → Mercury → Moon) repeats.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>काल विभाग · Avoid / prefer</h2><span class="pill">today</span></div>
        <div class="kv"><span class="k">Rahu Kaal</span><span class="v num">${esc(p.kaal.rahu.start)} – ${esc(p.kaal.rahu.end)}</span></div>
        <div class="kv"><span class="k">Gulika Kaal</span><span class="v num">${esc(p.kaal.gulika.start)} – ${esc(p.kaal.gulika.end)}</span></div>
        <div class="kv"><span class="k">Yamaganda</span><span class="v num">${esc(p.kaal.yamaganda.start)} – ${esc(p.kaal.yamaganda.end)}</span></div>
        <div class="kv"><span class="k">Abhijit (auspicious)</span><span class="v num">${esc(p.kaal.abhijit.start)} – ${esc(p.kaal.abhijit.end)}</span></div>
        ${(() => {
          if (typeof dayWindowsToday !== 'function') return '';
          const dw = dayWindowsToday();
          if (!dw) return '';
          const noonUtc = E.toUtcMs(todayLocal() + 'T12:00', state.profile.utcOffsetMinutes);
          const wd = new Date(noonUtc + state.profile.utcOffsetMinutes * 60000).getUTCDay();
          const alt = PAN.durmuhurtaWindows(wd, p.sunriseMin, p.sunsetMin, 'narada');
          const week = table => table.map((rows, i) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i] + ' ' + rows.map(r => (Array.isArray(r) ? r[0] : r)).join(', ')).join(' · ');
          const mineWeek = week(PAN.DURMUHURTA_MC), altWeek = week(PAN.DURMUHURTA_NP);
          return `<div class="kv"><span class="k">Durmuhurta</span><span class="v tiny num">${esc(windowsText(dw.durmuhurta, 'none today'))}</span></div>
        <div class="kv"><span class="k">Bhadra (Vishti)</span><span class="v tiny num">${esc(windowsText(dw.bhadra))}</span></div>
        <div class="kv"><span class="k">Varjyam (visha ghati)</span><span class="v tiny num">${esc(windowsText(dw.varjyam))}</span></div>
        <div class="kv"><span class="k">Amrit Kaal</span><span class="v tiny num">${esc(windowsText(dw.amrit))}</span></div>
        <details style="margin-top:7px"><summary class="small">Where these windows come from, and where the sources disagree</summary>
          <p class="tiny muted" style="margin-top:6px">Durmuhurta above is <strong>${esc(dw.recension.durmuhurta)}</strong> — fifteen muhurtas counted from this place's sunrise, forbidden slots taken by weekday. The other published table is the <strong>Narada Purana</strong> recension, as slots of fifteen: ${esc(altWeek)}. The table applied above reads ${esc(mineWeek)}${alt.length && dw.durmuhurta.filter(w => !w.night).map(w => w.slot).join() !== alt.map(w => w.slot).join() ? ' — so today the two disagree, and today\'s card follows the first' : ' — today the two happen to agree, which is not always true'}. A third table circulates widely on astrology sites (Sunday 6; Monday 7 and 15; Tuesday 7; Wednesday 7 and 15; Thursday 7; Friday 10; Saturday 8 and 9); it contradicts the Sanskrit verse quoted by all of them, so it is named here and not applied.</p>
          <p class="tiny muted">Bhadra is the Vishti karana, the eighth of the seven movable karanas: its window is the half-tithi during which the Sun-Moon elongation sits inside that sixth-degree segment, computed to the second here. Some traditions grade Bhadra by the lagna rising inside it — that layer is not applied.</p>
          <p class="tiny muted">Varjyam and Amrit Kaal use the visha and amrita ghatika tables printed by Drik Panchang. The editions genuinely differ: Mula is 56 here (the window then closes exactly with the nakshatra) against 20 or 57 elsewhere, and Uttara Bhadrapada is 24 here against 30 in the south. A ghatika is a sixtieth of the running nakshatra's own transit, so the civil length moves with the Moon — usually 78 to 110 minutes, never a fixed 96.</p>
          <p class="tiny muted">All three are avoided for <em>beginnings</em>. Classical practice exempts work already under way: a task begun before the window is not stopped by it.</p>
        </details>`;
        })()}
        <p class="tiny muted" style="margin-top:8px">${esc(p.note)}</p>
      </div>`;
  }

  function muhuratCard(r) {
    const purposes = Object.entries(MUM.PURPOSES).map(([key, p]) =>
      `<button class="btn sm ${state.muhuratPurpose === key ? 'primary' : ''}" data-action="muhurat-purpose" data-value="${key}">${esc(p.deva)} ${esc(p.label)}</button>`).join('');
    return `<div class="section-title">मुहूर्त · Find a time</div>
      <div class="card">
        <div class="card-head"><h2>What is the occasion?</h2><span class="pill gold">free</span></div>
        <div class="row wrap" style="margin-bottom:10px">${purposes}</div>
        <button class="btn primary block" data-action="find-muhurat">Search the next 45 days</button>
        <p class="tiny muted" style="margin-top:8px">${esc(MUM.PURPOSES[state.muhuratPurpose].note)} Tithi 4/6/8/9/14/15 and Amavasya are excluded for beginnings, and the suggested window never overlaps Rahu Kaal, Gulika or Yamaganda.</p>
      </div>
      ${r ? `<div class="card">
        <div class="card-head"><h2>${esc(r.purposeLabel)} · ${r.found} day${r.found === 1 ? '' : 's'} found</h2><span class="pill">${esc(r.from)} + ${r.days} days</span></div>
        ${r.best.length ? r.best.map(b => `<div class="muhurat-row">
          <div class="row between"><strong class="num">${esc(b.date)}</strong><span class="pill ${b.slot.quality === 'best' ? 'teal' : 'gold'}">${esc(b.slot.name)} ${esc(b.slot.start)}–${esc(b.slot.end)}</span></div>
          <div class="tiny muted">${esc(b.weekday)} · ${esc(b.nakshatra)} · ${esc(b.tithi)} · Rahu Kaal ${esc(b.rahuKaal)}</div>
          <div class="tiny" style="margin-top:3px">${b.reasons.slice(0, 3).map(esc).join(' · ')}</div>
        </div>`).join('') : `<p class="small muted">No day in this window meets all three criteria. Try a longer search or a different occasion — Satya will not invent an auspicious day.</p>`}
        <p class="tiny muted" style="margin-top:9px">${esc(r.note)} Hash <code>${r.determinismHash}</code>.</p>
      </div>` : ''}`;
  }

  function festivalCard() {
    const f = festivalsThisYear();
    const next = f.upcoming;
    return `<div class="section-title">पर्व · Festivals ${f.year.year}</div>
      <div class="card">
        <div class="card-head"><h2>Next festivals</h2><span class="pill gold">computed, not copied</span></div>
        ${next.length ? next.map(e => `<div class="fest-row">
          <div class="row between"><strong>${esc(e.deva)} ${esc(e.name)}</strong><span class="pill ${e.daysAway <= 7 ? 'teal' : ''} num">${e.daysAway === 0 ? 'today' : 'in ' + e.daysAway + 'd'}</span></div>
          <div class="tiny muted"><span class="num">${esc(e.date)}</span> · <span class="deva">${esc(e.odia)}</span> · ${esc(e.tithi)}</div>
          <div class="tiny" style="margin-top:2px">${esc(e.rule)} — ${esc(e.note)}</div>
        </div>`).join('') : '<p class="small muted">No festival in the remaining days of this year — the list rolls into the next year automatically.</p>'}
        <details style="margin-top:8px"><summary class="small">All ${f.year.count} festivals in ${f.year.year}</summary>
          ${f.year.events.map(e => `<div class="kv"><span class="k">${esc(e.deva)} ${esc(e.name)}</span><span class="v num">${esc(e.date)}</span></div>`).join('')}
        </details>
        <p class="tiny muted" style="margin-top:8px">${esc(f.year.note)} Hash <code>${f.year.determinismHash}</code>.</p>
      </div>`;
  }

  /* ---------------- ग्रहण · eclipses ---------------- */

  /**
   * UTC offset at the eclipse place (see grahanPlace) for an instant: the
   * zone's own rule on that date (daylight saving included) when the zone is
   * known, otherwise the fixed offset saved with the place.
   */
  function placeOffsetAt(ms) {
    const w = grahanPlace();
    if (w.zoneId) {
      try { return ATLAS.offsetFor(w.zoneId, ms); } catch (err) { /* unknown zone: fixed offset */ }
    }
    return w.offset;
  }
  /**
   * Where the eclipse cards are computed: the 📍 current place when one is set
   * for Today (visibility, contacts and sutak belong to where you are), else
   * the birth place. The natal houses always come from the birth chart.
   */
  function grahanPlace() {
    const w = todayCoords();
    return {
      latitude: w.latitude, longitude: w.longitude, label: w.label, current: !w.fromBirth,
      // a current place carries the fixed offset its device reported; only the
      // birth profile can carry an atlas zone with a daylight-saving rule
      zoneId: w.fromBirth ? (state.profile.zoneId || '') : '',
      offset: w.utcOffsetMinutes
    };
  }
  function utcLabel(off) {
    const abs = Math.abs(off);
    return `UTC${off < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  }
  /** 'YYYY-MM-DD HH:MM' on the wall clock of the profile's place. */
  function placeClock(ms) {
    const iso = new Date(ms + placeOffsetAt(ms) * 60000).toISOString();
    return iso.slice(0, 10) + ' ' + iso.slice(11, 16);
  }
  /** 'YYYY-MM-DD HH:MM → HH:MM', spelling out the second date only when it differs. */
  function clockRange(a, b) {
    const A = placeClock(a), B = placeClock(b);
    return `${A} → ${A.slice(0, 10) === B.slice(0, 10) ? B.slice(11) : B}`;
  }
  function spanText(ms) {
    const s = Math.round(ms / 1000);
    return s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 60)} min ${s % 60} s`;
  }
  function latLonText(g) {
    return `${Math.abs(g.latitude).toFixed(1)}°${g.latitude >= 0 ? 'N' : 'S'} ${Math.abs(g.longitude).toFixed(1)}°${g.longitude >= 0 ? 'E' : 'W'}`;
  }
  /** Whole days from today (at the place) to an instant's date (at the place). */
  function daysUntil(ms) {
    return Math.round((Date.parse(placeClock(ms).slice(0, 10)) - Date.parse(placeClock(Date.now()).slice(0, 10))) / 86400000);
  }
  function grahanPill(r, now) {
    const here = r.local;
    const begin = here.visible ? here.visibleFrom : null;
    const end = here.visible ? here.visibleTo : null;
    if (begin && now >= begin && now <= end) return '<span class="pill teal">under way here now</span>';
    if (!here.visible) return '<span class="pill">not visible here</span>';
    // penumbral shading is hard to see by eye below a penumbral magnitude of about 0.7
    if (r.kind === 'penumbral') return r.global.penumbralMagnitude >= 0.7 ? '<span class="pill">visible · faint</span>' : '<span class="pill">too faint to notice</span>';
    return '<span class="pill teal">visible here</span>';
  }

  /** One eclipse: what happens here, the global facts, sutak, and the natal context. */
  function grahanRow(r, lagnaShaky) {
    const K = GRAHAN.KIND;
    const here = r.local, e = r.global;
    const day = placeClock(r.peak).slice(0, 10);
    // a time on the eclipse's own date prints as HH:MM; any other date prints in full
    const at = ms => { const t = placeClock(ms); return t.slice(0, 10) === day ? t.slice(11) : t; };
    const kv = (k, v) => `<div class="kv"><span class="k">${k}</span><span class="v num">${v}</span></div>`;
    const lines = [];
    if (r.type === 'solar') {
      if (here.visible) {
        const c = here.contacts;
        lines.push(kv(`Here: ${esc(K[here.kind].label.toLowerCase())}`, `${Math.round(here.obscuration * 100)}% of the solar disc covered · magnitude ${here.magnitude.toFixed(3)}`));
        lines.push(kv('Sparsha → moksha', `${at(c.C1)} → ${at(c.C4)}`));
        lines.push(kv('Greatest here', `${at(c.max)} · ${here.altitude.max >= 0 ? `Sun ${Math.round(here.altitude.max)}° up` : 'Sun below the horizon'}`));
        if (c.C2) lines.push(kv(here.kind === 'total' ? 'Totality' : 'Ring of fire', `${at(c.C2)} → ${at(c.C3)} · ${spanText(c.C3 - c.C2)}`));
        const late = here.visibleFrom > c.C1 + 30000, early = here.visibleTo < c.C4 - 30000;
        if (late || early) {
          lines.push(`<p class="tiny">${late ? `The Sun rises already eclipsed, at ${at(here.visibleFrom)}. ` : ''}${early ? `The Sun sets still eclipsed, at ${at(here.visibleTo)}.` : ''}</p>`);
        }
      } else {
        lines.push(`<p class="tiny muted">Not visible here. ${esc(here.reason)}</p>`);
      }
      lines.push(`<p class="tiny muted">Globally: ${esc(K[e.kind].label.toLowerCase())}${e.central ? '' : ', non-central'}, magnitude ${e.magnitude.toFixed(3)}, γ ${e.gamma.toFixed(4)}, greatest at ${esc(placeClock(r.peak))}${e.greatestAt ? ` over ${latLonText(e.greatestAt)}` : ''}.</p>`);
    } else {
      const c = e.contacts;
      if (e.kind === 'penumbral') {
        lines.push(kv('Penumbral phase', `${at(c.P1)} → ${at(c.P4)} · magnitude ${e.penumbralMagnitude.toFixed(3)}`));
        lines.push(`<p class="tiny muted">The Moon only passes through the Earth's outer shadow and dims a little. Below a penumbral magnitude of about 0.7 the dimming is hard to notice by eye.</p>`);
      } else {
        lines.push(kv('Sparsha → moksha', `${at(c.U1)} → ${at(c.U4)} · umbral magnitude ${e.umbralMagnitude.toFixed(3)}`));
        if (c.U2) lines.push(kv('Totality', `${at(c.U2)} → ${at(c.U3)} · ${spanText(c.U3 - c.U2)}`));
        lines.push(kv('Greatest', at(r.peak)));
      }
      if (here.visible) {
        const late = here.visibleFrom > here.begin + 30000, early = here.visibleTo < here.end - 30000;
        lines.push(`<p class="tiny">${late ? `The Moon rises already eclipsed, at ${at(here.visibleFrom)}. ` : ''}${early ? `The Moon sets before the end, at ${at(here.visibleTo)}. ` : ''}${late || early ? '' : 'The Moon is above the horizon here for all of it.'}</p>`);
      } else {
        lines.push(`<p class="tiny muted">Not visible here. ${esc(here.reason)}</p>`);
      }
    }
    const s = r.sutak;
    lines.push(s.applies
      ? kv('Sutak <span class="tiny muted">(convention)</span>', `${at(s.start)} → ${at(s.end)}`)
      : `<p class="tiny muted">No sutak: ${esc(s.reason)}</p>`);
    const sid = r.sidereal, n = r.natal;
    const natal = n ? `<p class="tiny" style="margin-top:4px">In your chart: house <strong>${n.fromMoon}</strong> from the Moon · <strong>${n.fromLagna}${lagnaShaky ? '?' : ''}</strong> from the Lagna${n.near.length ? ` · within 3° of natal ${n.near.map(x => `${esc(x.graha)} (${x.orb.toFixed(1)}°)`).join(', ')}` : ''}.</p>` : '';
    return `<div class="fest-row grahan-row">
      <div class="row between wrap"><strong>${esc(r.deva)} · ${esc(r.title)}</strong>${grahanPill(r, Date.now())}</div>
      <div class="tiny muted num">${esc(day)} · ${esc(sid.signName)} ${(sid.longitude % 30).toFixed(1)}° · ${esc(sid.nakshatra)} pada ${sid.pada}</div>
      ${lines.join('\n      ')}
      ${natal}
      <div class="tiny muted">Hash <code>${esc(r.hash)}</code></div>
    </div>`;
  }

  function grahanCard() {
    const c = safeChart();
    const g = grahanData(c);
    if (!g) return computeError('ग्रहण · Eclipses', state.grahan && state.grahan.error);
    const p = state.profile;
    const w = grahanPlace();
    const lagnaShaky = !lagnaWindowFor(p).certain;
    const seen = g.rows.filter(r => r.local.visible && r.kind !== 'penumbral').length;
    const zoneText = w.zoneId
      ? ` · ${esc(w.zoneId)}${ATLAS.DST_RULE[w.zoneId] ? ', with daylight saving applied on each eclipse date' : ''}`
      : (w.current ? ', the offset your device reported when the current place was set' : ', the fixed offset saved with the profile');
    return `<div class="section-title">ग्रहण · Eclipses, the next two years</div>
      <div class="card">
        <div class="card-head"><h2>For ${esc(w.label)}</h2><span class="pill gold">${g.rows.length} eclipses · ${seen} seen here</span></div>
        <p class="tiny muted">Clock times are for ${esc(w.label)} (${esc(utcLabel(placeOffsetAt(Date.now())))}${zoneText}). A lunar eclipse happens at the same instant everywhere, so only whether the Moon is above your horizon changes. Solar contacts change from town to town, so these are computed for ${w.latitude.toFixed(2)}°, ${w.longitude.toFixed(2)}°.${w.current ? ' This is your 📍 current place from Today; the houses in your chart still come from the birth place and time.' : ''}</p>
        ${g.rows.length ? g.rows.map(r => grahanRow(r, lagnaShaky)).join('') : '<p class="small muted">No eclipse falls in the next two years.</p>'}
      </div>

      <div class="card">
        <div class="card-head"><h2>How this was computed</h2><span class="pill">NASA constants · Danjon</span></div>
        <ul class="list-clean">
          ${g.notes.map(n => `<li><span class="tiny">${esc(n)}</span></li>`).join('')}
          <li><span class="tiny">Lunar eclipses: the Moon against the Earth's shadow, with the shadow enlarged for the atmosphere by Danjon's rule, the convention of NASA's Five Millennium Canon. Solar eclipses: the Sun–Moon shadow axis (γ and the Besselian cone radii) gives the type; your contacts come from the Moon's position as seen from your coordinates.</span></li>
          <li><span class="tiny">Checked against the independent astronomy-engine library: the same 230 eclipses from 2000 to 2050, greatest eclipse within 21 seconds; local solar contacts at 20 cities typically within 5 seconds; the 7 September 2025 lunar eclipse within 16 seconds of NASA's published contacts.</span></li>
          <li><span class="tiny">${esc(GRAHAN.SUTAK_SOURCE)} Some families count sutak from the start of the penumbral phase or keep it everywhere in the country; that choice is theirs, and Satya prints its rule so it can be checked.</span></li>
          <li><span class="tiny">The house numbers are facts about where the eclipse falls. Printed panchangs add a "grahan phal" for each rashi, and their tables disagree; Satya shows the position and leaves the reading to you.</span></li>
        </ul>
        <p class="tiny muted" style="margin-top:8px">Hash <code>${esc(g.determinismHash)}</code>: the same place and dates give the same minutes on every run.</p>
      </div>`;
  }

  /** Today: the next eclipse, and the next one that can actually be seen from here. */
  function grahanTodayCard(c) {
    const g = grahanData(c);
    if (!g) return computeError('ग्रहण · Next eclipse', state.grahan && state.grahan.error);
    const now = Date.now();
    const where = grahanPlace();
    const ahead = g.rows.filter(r => (r.local.visible ? r.local.visibleTo : r.peak) >= now);
    const next = ahead[0];
    const seen = ahead.find(r => r.local.visible && r.kind !== 'penumbral');
    const inDays = r => { const d = daysUntil(r.peak); return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`; };
    const line = (label, r) => {
      const here = r.local;
      const span = here.visible ? `${esc(clockRange(here.visibleFrom, here.visibleTo))} here` : `${esc(placeClock(r.peak).slice(0, 10))} · not visible here`;
      // the title is the global type; a total eclipse is usually only partial from any one town
      const local = r.type === 'solar' && here.visible
        ? ` · ${here.kind === r.kind ? '' : esc(GRAHAN.KIND[here.kind].label.toLowerCase()) + ' here, '}${Math.round(here.obscuration * 100)}% of the solar disc covered`
        : '';
      return `<div class="kv"><span class="k">${label}</span><span class="v num">${esc(r.title)}${local}<br><span class="tiny">${span}</span></span></div>`;
    };
    const rows = [];
    if (next) rows.push(line(`Next eclipse <span class="tiny muted">${inDays(next)}</span>`, next));
    if (seen && seen !== next) rows.push(line(`Next seen here <span class="tiny muted">${inDays(seen)}</span>`, seen));
    if (seen && seen.sutak.applies) rows.push(`<div class="kv"><span class="k">Sutak <span class="tiny muted">(convention)</span></span><span class="v num">${esc(clockRange(seen.sutak.start, seen.sutak.end))}</span></div>`);
    return `<div class="card jump-target" id="today-grahan">
        <div class="card-head"><h2>ग्रहण · Next eclipse</h2>${next ? grahanPill(next, now) : '<span class="pill">none in two years</span>'}</div>
        ${rows.join('') || '<p class="small muted">No eclipse in the next two years.</p>'}
        <p class="tiny muted" style="margin-top:7px">Computed for ${esc(where.label)}${where.current ? ' (your current place)' : ''}, not copied from a city printed in a panchang. Hash <code>${esc(g.determinismHash)}</code>.</p>
        <button class="btn sm" type="button" data-action="open-more" data-value="grahan" style="margin-top:8px">Every eclipse for two years · contacts, sutak, your chart</button>
      </div>`;
  }

  function shadbalaCard() {
    const c = safeChart();
    const sb = shadbalaData(c);
    const cx = sb.context;
    const f1 = x => x.toFixed(1);
    const rows = sb.ranked.map(p => `<div class="kv">
        <span class="k">${esc(p.deva)} ${esc(p.name)} <span class="tiny muted">H${p.house} · min ${p.requiredRupas.toFixed(2)} r</span></span>
        <span class="v num">${p.rupas.toFixed(2)} r · <strong class="${p.total >= p.required ? 'teal' : 'danger'}">${p.ratio.toFixed(2)}×</strong></span>
      </div>`).join('');
    const detail = sb.planets.map(p => {
      const s = p.components;
      return `<div class="shad-row">
        <div class="row between"><strong>${esc(p.deva)} ${esc(p.name)}</strong><span class="num tiny muted">${p.total.toFixed(1)} virupas · rank ${p.rank}</span></div>
        <div class="tiny num">Sthana ${f1(s.sthana.total)} · Dig ${f1(s.dig)} · Kala ${f1(s.kala.total)} · Cheshta ${f1(s.cheshta)} · Naisargika ${f1(s.naisargika)} · Drik ${f1(s.drik)}</div>
        <div class="tiny muted num">Kala inside: nathonnata ${f1(s.kala.nathonnata)} · paksha ${f1(s.kala.paksha)} · tribhaga ${s.kala.tribhaga} · lords ${s.kala.lordTotal} · ayana ${f1(s.kala.ayana)}${(p.name === 'Sun' || p.name === 'Moon') ? ` · cheshta ${f1(s.cheshtaReported)} (already in Kala)` : ''}</div>
        <div class="tiny muted num">Sthana inside: uchcha ${f1(s.sthana.uchcha)} · saptavargaja ${f1(s.sthana.saptavargaja)} · ojayugma ${s.sthana.ojayugma} · kendradi ${s.sthana.kendradi} · drekkana ${s.sthana.drekkana}</div>
      </div>`;
    }).join('');
    const pct = (cx.elongation / 180) * 100;
    return `<div class="section-title">षड्बल · Six-fold strength</div>
      <div class="card">
        <div class="card-head"><h2>Which graha actually has strength</h2><span class="pill gold">${esc(sb.strongest.deva)} ${esc(sb.strongest.name)} leads</span></div>
        ${rows}
        <p class="tiny muted" style="margin-top:8px">Both columns matter. A graha can carry the largest total and still rank below one with a smaller minimum: the ratio is the strength <em>for that graha's job</em>. ${sb.belowMinimum.length ? `${sb.belowMinimum.join(', ')} ${sb.belowMinimum.length === 1 ? 'sits' : 'sit'} under the classical minimum for this chart.` : 'Every graha clears its classical minimum in this chart.'}</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>षड्बल विवरण · The six heads</h2><span class="pill">virupas · 60 = 1 rupa</span></div>
        <details open><summary class="small">Sthana, Dig, Kala, Cheshta, Naisargika, Drik — per graha</summary>${detail}</details>
        <p class="tiny muted" style="margin-top:8px">${esc(sb.notes[0])}</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>Time factors that moved the numbers</h2><span class="pill">${esc(cx.weekday)}</span></div>
        <div class="kv"><span class="k">Birth</span><span class="v num">${esc(cx.isDay ? 'daytime' : 'night')} · ${esc(cx.polar ? 'no sunrise at this latitude' : cx.sunrise + ' sunrise · ' + cx.sunset + ' sunset')}</span></div>
        <div class="kv"><span class="k">Tribhaga (${cx.isDay ? 'day' : 'night'} third ${cx.third + 1})</span><span class="v">${esc(cx.thirdLord || '—')}</span></div>
        <div class="kv"><span class="k">Dina lord (weekday)</span><span class="v">${esc(cx.dinaLord)}</span></div>
        <div class="kv"><span class="k">Hora lord (planetary hour)</span><span class="v">${esc(cx.horaLord)}</span></div>
        <div class="kv"><span class="k">Masa lord <span class="tiny muted">solar month from ${esc(cx.masaStart || '—')}</span></span><span class="v">${esc(cx.masaLord || '—')}</span></div>
        <div class="kv"><span class="k">Varsha lord <span class="tiny muted">solar year from ${esc(cx.varshaStart || '—')}</span></span><span class="v">${esc(cx.varshaLord || '—')}</span></div>
        <div class="kv"><span class="k">Paksha (${esc(cx.paksha)})</span><span class="v num">${cx.elongation.toFixed(1)}° from the Sun · ${pct.toFixed(0)}%</span></div>
        ${sb.wars.length ? `<p class="small" style="margin-top:8px">Graha yuddha: ${sb.wars.map(w => `${esc(w.a)}–${esc(w.b)} (${w.gap}° apart)`).join(', ')}. Named, not scored — see the notes.</p>` : ''}
        <p class="tiny muted" style="margin-top:8px">Sunrise, sunset, the thirds, the hora and the year/month lords are all computed for <strong>this</strong> birth place and date, not taken from a table printed for some other city.</p>
        ${certaintyNotice('shadbala')}
      </div>

      <div class="card">
        <div class="card-head"><h2>How this was computed</h2><span class="pill">BPHS ch. 27</span></div>
        <ul class="list-clean">${sb.notes.map(n => `<li><span class="tiny">${esc(n)}</span></li>`).join('')}</ul>
        <p class="tiny muted" style="margin-top:8px">Hash <code>${sb.determinismHash}</code> — same birth data, same rupas, every run.</p>
      </div>`;
  }

  function languageCard() {
    const current = I18N.current();
    const buttons = I18N.LANGUAGES.map(l =>
      `<button class="btn sm ${l.code === current ? 'primary' : ''}" data-action="set-lang" data-value="${l.code}">${esc(l.native)}</button>`).join('');
    return `<div class="section-title">भाषा · Language</div>
      <div class="card">
        <div class="card-head"><h2>इंटरफ़ेस की भाषा</h2><span class="pill gold">${esc(I18N.LANGUAGES.find(l => l.code === current).native)}</span></div>
        <div class="row wrap" style="margin-bottom:8px">${buttons}</div>
        <p class="tiny muted">Headings, buttons, table labels, weekday and graha names are translated. The long explanatory notes stay in English on purpose: they are the argument this app makes, and a machine-flat translation of an argument is worse than the original. Saying so is cheaper than pretending the whole interface is localised.</p>
        <p class="tiny muted" style="margin-top:6px">The technical vocabulary is not transliterated — Odia reads ଷଡବଳ, ବିଂଶୋପକ ବଳ, ଅଷ୍ଟକୂଟ, ଗୋଚର, ପ୍ରଶ୍ନ. If a term has no agreed translation it stays in English until it has one.</p>
      </div>`;
  }

  function vimshopakaCard() {
    const c = safeChart();
    const v = vimshopakaData(c);
    const tone = g => g.key === 'full' ? 'teal' : g.key === 'weak' ? 'danger' : g.key === 'medium' ? 'gold' : '';
    const rows = v.ranked.map(p => {
      const s = p.schemes;
      return `<div class="shad-row">
        <div class="row between"><strong>${esc(p.deva)} ${esc(p.name)}</strong>
          <span class="num">${s.shodashavarga.score.toFixed(2)} / 20 <span class="pill ${tone(s.shodashavarga.grade)}">${esc(s.shodashavarga.grade.label)}</span></span></div>
        <div class="tiny muted num">Shadvarga ${s.shadvarga.score.toFixed(2)} · Saptavarga ${s.saptavarga.score.toFixed(2)} · Dashavarga ${s.dashavarga.score.toFixed(2)} · Shodashavarga ${s.shodashavarga.score.toFixed(2)}</div>
        <div class="tiny muted">${s.shodashavarga.goodVargas} of 16 vargas in its own or exaltation sign</div>
      </div>`;
    }).join('');
    const breakdown = v.ranked.map(p => `<details style="margin-top:6px"><summary class="small">${esc(p.deva)} ${esc(p.name)} · Shodashavarga ${p.schemes.shodashavarga.score.toFixed(2)}</summary>
      ${p.schemes.shodashavarga.rows.map(r => `<div class="kv"><span class="k">${esc(r.varga)} <span class="tiny muted">${esc(r.signName)} · ${esc(r.dignityDeva)} ${esc(r.dignity)}</span></span>
        <span class="v num">${r.weight} × ${r.vargavishwa}/20 = ${r.contribution.toFixed(2)}</span></div>`).join('')}
    </details>`).join('');
    return `<div class="section-title">विंशोपक बल · Twenty-point strength</div>
      <div class="card">
        <div class="card-head"><h2>Does the dignity survive the vargas?</h2><span class="pill gold">${esc(v.strongest.deva)} ${esc(v.strongest.name)} leads</span></div>
        ${rows}
        <p class="tiny muted" style="margin-top:8px">Shadbala measures strength in the rasi chart; this measures the same graha across Parashara's divisions. A graha can lead one and trail the other, and that disagreement is information, not a bug. Above 15 of 20 it gives full results, 10–15 middling, 5–10 little, at the floor nothing.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>वर्ग विश्व · Where the points came from</h2><span class="pill">weight × dignity / 20</span></div>
        ${breakdown}
        <p class="tiny muted" style="margin-top:8px">${esc(v.notes[3])}</p>
      </div>`;
  }

  /**
   * Jaimini is the second classical school, and this card says so on its face.
   * The only recension choice — whether Rahu is admitted, and counted backwards —
   * is a toggle rather than a hidden default, because the texts disagree.
   */
  function jaiminiCard() {
    const c = safeChart();
    const withRahu = !!state.jaiminiRahu;
    const j = JAI.charaKarakas(c, { includeRahu: withRahu });
    const rows = j.karakas.filter(Boolean).map(k => `<div class="kv">
        <span class="k"><strong>${esc(k.deva)} ${esc(k.label)}</strong>
          <span class="tiny muted" style="display:block">${esc(k.sense)}</span></span>
        <span class="v tiny num">${esc(k.deva ? (DEVA[k.name] || k.name) : k.name)} ${esc(k.name)}${k.retrograde ? ' ℞' : ''}
          <span class="tiny muted" style="display:block">${esc(k.sign)} ${k.degreeInSign.toFixed(2)}° · H${k.house}</span></span>
      </div>`).join('');
    const ks = j.karakamsa;
    return `<div class="section-title">जैमिनी · Jaimini karakas</div>
      <div class="card">
        <div class="card-head"><h2>The seven significators, by degrees in the sign</h2>
          <span class="pill ${withRahu ? 'gold' : ''}">${withRahu ? 'Rahu admitted' : 'classical seven'}</span></div>
        <div class="row wrap" style="gap:6px;margin-bottom:10px">
          <button class="btn sm ${withRahu ? '' : 'primary'}" data-action="jaimini-rahu" data-value="0">Seven grahas (classical)</button>
          <button class="btn sm ${withRahu ? 'primary' : ''}" data-action="jaimini-rahu" data-value="1">Admit Rahu, counted backwards</button>
        </div>
        ${rows}
        <p class="tiny muted" style="margin-top:8px">${esc(j.rule)}. Karakamsa (the Atmakaraka's navamsa) is read from the D9 ascendant, not the D1 Lagna. Hash <code>${esc(j.determinismHash)}</code>.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>Karakamsa · the soul's navamsa</h2>
          <span class="pill gold">${ks ? esc(ks.sign) : '—'}</span></div>
        ${ks ? `<div class="kv"><span class="k">Atmakaraka</span><span class="v">${esc(DEVA[j.atmakaraka.name])} ${esc(j.atmakaraka.name)} · ${esc(j.atmakaraka.sign)} ${j.atmakaraka.degreeInSign.toFixed(2)}° · H${j.atmakaraka.house}</span></div>
        <div class="kv"><span class="k">Karakamsa sign</span><span class="v">${esc(ks.sign)} · lord ${esc(ks.lord)}</span></div>
        <div class="kv"><span class="k">House from D9 Lagna</span><span class="v num">H${ks.houseFromD9Lagna}${ks.sameAsLagna ? ' · same sign as the D1 Lagna' : ''}</span></div>
        <p class="tiny muted" style="margin-top:8px">${esc(ks.note)} Jaimini reads the chart through these significators rather than through house lords; where it disagrees with the Parashari reading elsewhere in this app, both are printed and neither is called the truth.</p>`
        : '<p class="small muted">Not computed.</p>'}
      </div>`;
  }

  /* ---------------- Jaimini Chara Dasha · sign-based timing ---------------- */
  function dayOf(ms) { return new Date(ms).toISOString().slice(0, 10); }

  function charaDashaCard() {
    const c = safeChart();
    const cy = CDASHA.compute(c, c.utcMs);
    const now = Date.now();
    const run = CDASHA.at(cy, now);
    const list = cy.mahadashas.map(m => `<div class="kv"><span class="k">${esc(m.signName)} <span class="tiny muted">${esc(m.lord)}</span></span>
        <span class="v num">${dayOf(m.start)} → ${dayOf(m.end)}${m.end > now ? '' : ' <span class="tiny muted">past</span>'}</span></div>`).join('');
    const ad = run ? run.antardasha : null;
    const adList = run ? run.mahadasha.antardashas.map(a => `<div class="kv"><span class="k">${esc(a.signName)}</span>
        <span class="v num tiny">${dayOf(a.start)} → ${dayOf(a.end)}</span></div>`).join('') : '';
    return `<div class="section-title">जैमिनी · Chara Dasha</div>
      <div class="card ${run ? 'teal' : ''}">
        <div class="card-head"><h2>Sign periods from ${esc(cy.lagnaSign)} Lagna</h2>
          <span class="pill ${run ? 'teal' : ''}">${run ? 'running: ' + esc(run.mahadasha.signName) + ' › ' + esc(ad.signName) : 'not started'}</span></div>
        <div class="kv"><span class="k">Direction</span><span class="v">${esc(cy.direction)} · 9th sign rule</span></div>
        <div class="kv"><span class="k">Cycle length</span><span class="v num">${cy.totalYears} years</span></div>
        <div class="kv"><span class="k">Exaltation ±1 year</span><span class="v tiny">${esc(cy.exaltationAdjustment)}</span></div>
        ${list}
        ${run ? `<details style="margin-top:8px"><summary class="small">Antardashas of the running ${esc(run.mahadasha.signName)} mahadasha</summary>${adList}</details>` : ''}
        <p class="tiny muted" style="margin-top:8px">K.N. Rao convention. Each sign runs for the distance from the sign to its lord, minus one; a lord in its own sign gives twelve years; Scorpio and Aquarius count to whichever co-lord sits in the sign. Some calculators also add or subtract a year for an exalted or debilitated lord. Satya prints that choice and does not apply it, because the schools disagree. Hash <code>${esc(cy.determinismHash)}</code>.</p>
      </div>`;
  }

  /* ---------------- Sudarshana Chakra · three rings ---------------- */
  function sudarshanaCard() {
    const c = safeChart();
    const s = SUD.chakra(c);
    const d = SUD.dashaAt(c, c.utcMs, Date.now());
    const tone = v => v === 'supportive' ? 'teal' : v === 'testing' ? 'danger' : 'gold';
    const cell = j => `<span class="pill ${tone(j.verdict)}" title="${esc(j.basis === 'lord' ? 'Read by the lord ' + j.lord + ' (' + j.lordSign + ')' : j.benefic + ' benefic, ' + j.malefic + ' malefic')}">${esc(j.verdict)}</span>`;
    const rows = s.houses.map(h => `<div class="kv">
        <span class="k num"><strong>H${h.house}</strong> <span class="tiny muted">L ${esc(h.lagnaSign)} · M ${esc(h.moonSign)} · S ${esc(h.sunSign)}</span></span>
        <span class="v tiny">${cell(h.judgement.lagna)} ${cell(h.judgement.moon)} ${cell(h.judgement.sun)}</span>
      </div>`).join('');
    const notice = s.applicability.applies ? '' : `<p class="small" style="margin-top:8px"><strong>Not applicable here.</strong> ${esc(s.applicability.note)}</p>`;
    return `<div class="section-title">सुदर्शन चक्र · Sudarshana Chakra</div>
      <div class="card ${s.applicability.applies ? '' : 'gold'}">
        <div class="card-head"><h2>Lagna, Moon and Sun, house by house</h2>
          <span class="pill ${s.applicability.applies ? 'teal' : 'gold'}">${s.applicability.applies ? 'three rings apply' : 'Rasi only'}</span></div>
        <p class="tiny muted">Columns: L = Lagna ring, M = Moon ring, S = Sun ring. Each row is the same house counted from each reference.</p>
        ${rows}
        ${notice}
        <div class="kv" style="margin-top:8px"><span class="k">Dasha now</span><span class="v num tiny">${d ? 'year ' + (d.age + 1) + ' · Lagna H' + d.lagna.yearHouse + ' · month ' + d.monthIndex + ' → H' + d.lagna.monthHouse : '—'}</span></div>
        <p class="tiny muted" style="margin-top:8px">Each house is judged by the grahas that occupy it or aspect it: benefics (Jupiter, Venus, Moon) support, malefics (Sun, Mars, Saturn, Rahu, Ketu) test, Mercury is left out as neutral. An empty, unaspected sign is read by its lord, and the tooltip says so. These are classical readings for reflection, not predictions. Hash <code>${s.determinismHash}</code>.</p>
      </div>`;
  }

  function uduBlock(d) {
    const tone = d.verdict.key === 'applies' ? 'teal' : d.verdict.key === 'partial' ? 'gold' : 'danger';
    const testRows = d.tests.map(t => `<div class="kv">
        <span class="k"><span class="${t.met ? 'teal' : 'danger'}">${t.met ? '✓' : '✗'}</span> ${esc(t.label)}</span>
        <span class="v tiny muted">${esc(t.detail)}</span>
      </div>`).join('');
    const cur = d.current;
    const list = d.periods.map(p => `<div class="kv"><span class="k">${esc(UDU.DEVA[p.lord] || '')} ${esc(p.lord)}${p.balance ? ' <span class="tiny muted">balance</span>' : ''}</span>
      <span class="v num">${new Date(p.start).toISOString().slice(0, 10)} → ${new Date(p.end).toISOString().slice(0, 10)}${p.end > Date.now() ? '' : ' <span class="tiny muted">past</span>'}</span></div>`).join('');
    return `<div class="card ${d.verdict.key === 'applies' ? 'teal' : ''}">
      <div class="card-head"><h2>${esc(d.deva)} ${esc(d.label)} <span class="tiny muted">${d.total} years</span></h2><span class="pill ${tone}">${esc(d.verdict.label)}</span></div>
      ${testRows}
      ${d.startLord ? `<div class="kv"><span class="k">Opens with</span><span class="v num">${esc(d.startLordDeva)} ${esc(d.startLord)} · ${d.balanceYears.toFixed(2)} years left at birth</span></div>
        ${cur ? `<div class="kv"><span class="k">Running now</span><span class="v num">${esc(cur.lord)} mahadasha › ${esc(cur.antara.lord)} antara · this antara to ${new Date(cur.antara.end).toISOString().slice(0, 10)}</span></div>` : ''}
        <details style="margin-top:8px"><summary class="small">All ${d.periods.length} periods</summary>${list}</details>
        <p class="tiny muted" style="margin-top:8px">${esc(d.note)}</p>`
        : `<p class="small muted">${esc(d.note)}</p>`}
    </div>`;
  }



  function derivedData(c) {
    const kind = state.derived || 'natal';
    if (kind === 'natal') return { kind, chart: c, note: CT.KINDS[0].note, determinismHash: null };
    const today = new Date().toISOString().slice(0, 10);
    const key = [profileKey(state.profile), kind, today].join('|');
    if (state.derivedCache && state.derivedCache.key === key) return state.derivedCache.value;
    let value;
    try { value = CT.build(c, kind, { at: Date.now() }); }
    catch (err) { value = { kind, chart: c, note: 'This view could not be computed for this chart.', determinismHash: null }; }
    state.derivedCache = { key, value };
    return value;
  }

  function derivedCard(c) {
    const d = derivedData(c);
    const kind = CT.KINDS.find(k => k.key === d.kind) || CT.KINDS[0];
    return `<div class="section-title">\u0935\u094d\u092f\u0941\u0924\u094d\u092a\u0928\u094d\u0928 \u0915\u0941\u0902\u0921\u0932\u0940 \u00b7 Derived charts</div>
      <div class="card jump-target" id="chart-derived" tabindex="-1">
        <div class="card-head"><h2>One sky, five ways of looking at it</h2><span class="pill">${esc(kind.deva)} ${esc(kind.label)}</span></div>
        <div class="row wrap" style="gap:6px;margin-bottom:10px">
          ${CT.KINDS.map(k => `<button class="btn sm ${state.derived === k.key ? 'primary' : ''}" data-action="derived" data-value="${k.key}" title="${esc(k.note)}" aria-pressed="${state.derived === k.key}">${esc(k.label)}</button>`).join('')}
        </div>
        <div class="chart-wrap">${chartSvg(d.chart, { interactive: false, selected: 1 })}</div>
        <p class="tiny muted" style="margin-top:8px">${esc(d.note)}</p>
        <div class="row between wrap" style="margin-top:6px">
          <span class="tiny muted">Lagna ${esc(d.chart.ascendantSignName)} ${d.chart.ascendantDegreeInSign.toFixed(2)}\u00b0</span>
          <span class="tiny muted num">${d.determinismHash ? 'Hash <code>' + esc(d.determinismHash) + '</code>' : 'Birth chart, unmodified'}</span>
        </div>
        <p class="tiny muted" style="margin-top:6px">A derived chart is arithmetic on the birth chart, not a second opinion: the same longitudes transformed by a stated rule. Dignity, houses and nakshatras are recomputed from the transformed longitudes rather than carried over.</p>
      </div>`;
  }

  function yearAheadCard() {
    const c = safeChart();
    const y = yearAheadData(c);
    const period = x => (x.maha ? `${esc(x.maha)} \u203a ${esc(x.antar)} dasha` : '');
    const contactRows = y.contacts.map((x, idx) => `<div class="kv">
        <span class="k num"><strong>${esc(x.date)}</strong> ${esc(x.grahaDeva)} ${esc(x.graha)} ${x.retrograde ? '\u211e' : ''} ${esc(x.aspectLabel)} ${esc(x.pointLabel)}</span>
        <span class="v tiny num ${x.aspect === 'conjunction' ? 'gold-text' : x.aspect === 'opposition' ? 'muted' : ''}">${esc(x.pointSignName)} ${x.pointDegree.toFixed(2)}\u00b0
          <em class="deva" style="display:block;opacity:.75">${period(x)}${x.activated ? ' \u00b7 activated' : ''}</em></span>
      </div>
      <div class="row" style="margin:-4px 0 6px;justify-content:flex-end"><button class="btn sm ghost" type="button" data-action="witness-contact" data-index="${idx}">Verify this date ↗</button></div>`);
    const ingressRows = y.ingresses.map(i => `<div class="kv">
        <span class="k num"><strong>${esc(i.date)}</strong> ${esc(i.grahaDeva)} ${esc(i.graha)} ${i.retrograde ? '\u211e' : ''} sign ingress</span>
        <span class="v tiny num muted">${esc(i.fromSignName)} \u2192 <strong>${esc(i.toSignName)}</strong></span>
      </div>`);
    const timeline = contactRows.concat(ingressRows)
      .map(html => ({ html, date: /<strong>(\d{4}-\d\d-\d\d)<\/strong>/.exec(html)[1] }))
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map(x => x.html).join('');
    const activated = y.contacts.filter(x => x.activated).length;
    return `<div class="section-title">\u0935\u0930\u094d\u0937 \u0906\u0917\u0947 \u00b7 The year ahead</div>
      <div class="card">
        <div class="card-head"><h2>The next 12 months, to the day</h2>
          <span class="pill gold">${y.contacts.length} contacts \u00b7 ${y.ingresses.length} ingresses</span></div>
        ${timeline || '<p class="small muted">No exact contacts in this window.</p>'}
        <div class="row between wrap" style="margin-top:10px">
          <button class="btn sm ghost" data-action="year-ics">Add to calendar (.ics)</button>
          <button class="btn sm ghost" data-action="witness-audit">Cross-check all dates</button>
          <span class="tiny muted">${activated} of ${y.contacts.length} fall inside a dasha that names the same graha</span>
        </div>
        <p class="tiny muted" style="margin-top:8px">Each row is a moment the transiting graha reached an exact degree \u2014 bisected to the second, not copied from an almanac. A graha that turns retrograde over a natal degree appears more than once because it really crosses more than once. The dasha under each date is the Vimshottari period running at that instant; a row is called <em>activated</em> only when that period names the transiting graha, or owns the sign being contacted. Nothing here says what the date means. Hash <code>${y.determinismHash}</code>.</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>How this was computed</h2><span class="pill">one question, answered exactly</span></div>
        <ul class="list-clean">${y.notes.map(n => `<li><span class="tiny">${esc(n)}</span></li>`).join('')}</ul>
      </div>`;
  }

  /**
   * Life returns: every dated pass of Saturn, Jupiter and Rahu over the exact
   * natal degree, grouped into returns. The dates other apps print as one
   * range per two-year birth window, bisected here — retrograde triples and
   * all — with the age at each pass and nothing sold about what it means.
   */
  function returnsCard() {
    const c = safeChart();
    const r = returnsData(c);
    const groupRows = b => b.groups.map(g => {
      const isNext = b.next && g.index === b.next.index;
      const isLast = b.last && g.index === b.last.index;
      const passList = g.passes.map(p => `${esc(p.date)}${p.retrograde ? ' \u211e' : ''}`).join(' \u00b7 ');
      return `<div class="kv">
        <span class="k num"><strong>${esc(g.firstDate)}</strong> return ${g.index}${g.infancy ? ' <span class="tiny muted">(infancy)</span>' : ''}${g.passCount > 1 ? ` <span class="tiny muted">\u00b7 ${g.passCount} passes</span>` : ''}${isNext ? ' <span class="pill gold">next</span>' : ''}${isLast ? ' <span class="pill">last</span>' : ''}</span>
        <span class="v tiny num">age ${esc(g.ageLabel)}<span class="tiny muted" style="display:block">${passList}</span></span>
      </div>`;
    }).join('');
    const grahaBlock = b => {
      const pct = b.progress == null ? null : Math.round(b.progress * 100);
      return `<div class="card">
        <div class="card-head"><h2>${esc(b.deva)} ${esc(b.graha)} returns</h2>
          <span class="pill gold num">${b.next ? `next in ${b.daysToNext}d \u00b7 age ${esc(b.next.ageLabel)}` : (b.last ? `last rise ${esc(b.last.firstDate)}` : 'none in horizon')}</span></div>
        <p class="tiny muted" style="margin-bottom:7px">Natal ${esc(b.graha)}: <span class="num">${b.degreeInSign.toFixed(2)}\u00b0 ${esc(b.signName)}</span> \u2014 the degree every return below is measured against (nominal period ${b.nominalYears}y; no date here is derived from it).</p>
        ${pct == null ? '' : `<div class="bar live-bar slim" role="img" aria-label="${esc(b.graha)} return cycle is ${pct} percent elapsed"><span style="width:${pct}%"></span></div>
        <div class="tiny muted row between" style="margin:3px 0 6px"><span>${b.last ? `last return ${esc(b.last.firstDate)} \u00b7 ${b.daysSinceLast}d ago` : 'cycle runs from birth'}</span><span class="num">${b.next ? `next ${esc(b.next.firstDate)} \u00b7 ${pct}% of the cycle elapsed` : ''}</span></div>`}
        ${groupRows(b) || '<p class="small muted">No return in this horizon.</p>'}
      </div>`;
    };
    return `<div class="section-title">\u0935\u093e\u092a\u0938\u0940 \u00b7 Life returns</div>
      ${r.grahas.map(grahaBlock).join('')}
      <div class="card">
        <div class="card-head"><h2>How this was computed</h2><span class="pill">one question, answered exactly</span></div>
        <ul class="list-clean">${r.notes.map(n => `<li><span class="tiny">${esc(n)}</span></li>`).join('')}</ul>
        <p class="tiny muted" style="margin-top:8px">Ages are from the birth instant; dates are sidereal (${esc(r.ayanamsaSystem)} ayanamsa) and bisected to the second from the same VSOP87 positions as your kundli. Hash <code>${r.determinismHash}</code>.</p>
      </div>`;
  }

  function kpCard() {
    const c = safeChart();
    const k = kpData(c);
    const deg = x => `${String(Math.floor(x)).padStart(2, '0')}\u00b0${String(Math.floor((x % 1) * 60)).padStart(2, '0')}\u2032`;
    const cuspRows = k.cusps.map(x => `<div class="kv">
        <span class="k"><strong>${x.house}</strong> ${esc(x.signName)} ${deg(x.degreeInSign)}</span>
        <span class="v tiny num">${esc(x.starLord)} › <strong>${esc(x.subLord)}</strong> › ${esc(x.subSubLord)}</span>
      </div>`).join('');
    const planetRows = k.planets.map(p => `<div class="kv">
        <span class="k">${esc(p.deva)} ${esc(p.name)}${p.retrograde ? ' <span class="tiny">\u211e</span>' : ''}</span>
        <span class="v tiny num">bhava ${p.house} · ${esc(p.signName)} ${deg(p.degreeInSign)} · ${esc(p.starLord)} › <strong>${esc(p.subLord)}</strong> › ${esc(p.subSubLord)}</span>
      </div>`).join('');
    const sigRows = k.significators.map(s => `<div class="kv">
        <span class="k"><strong>${s.house}</strong> ${esc(s.signName)}</span>
        <span class="v tiny num">B ${esc(s.B.join(' ') || '\u2014')} · A ${esc(s.A.join(' ') || '\u2014')} · D ${esc(s.D.join(' ') || '\u2014')} · C ${esc(s.C.join(' ') || '\u2014')}</span>
      </div>`).join('');
    const rp = k.ruling;
    const kpBlocked = CERT.gate(certaintyData(), 'kp').blocked;
    // The first three ruling planets are read from the live sky and need no birth
    // time at all; the last two are natal-Lagna lords. Blocked or not, the
    // knowable half stays on screen — an unusable technique is not an empty screen.
    const rpRows = [
      ['Day lord', rp.dayLord, false], ['Moon sign lord', rp.moonSignLord, false], ['Moon star lord', rp.moonStarLord, false],
      ['Lagna sign lord', rp.lagnaSignLord, true], ['Lagna star lord', rp.lagnaStarLord, true]
    ].map(([label, lord, natal]) => `<div class="kv"><span class="k">${esc(label)}</span><span class="v num">${natal && kpBlocked
      ? '<span class="muted">\u2014 needs a settled Lagna</span>'
      : `${esc(KP.DEVA[lord] || '')} ${esc(lord)}`}</span></div>`).join('');
    if (kpBlocked) {
      const st = certaintyData();
      return `<div class="section-title">\u0915\u0947\u092a\u0940 \u00b7 \u0909\u092a-\u0938\u094d\u0935\u093e\u092e\u0940 (KP)</div>
      <div class="card">
        <div class="card-head"><h2>\u0906\u0915\u093e\u0936 \u0905\u092d\u0940 \u00b7 Only the live half</h2>
          <span class="pill gold">${st.lagnaWindow.names.length} Lagnas open</span></div>
        <p class="small">KP cannot answer for this birth time, so the cusps, sub-lords and significators are not printed. Every one of them is anchored to the 1st cusp \u2014 the ascendant \u2014 and ${st.lagnaWindow.names.length} different ascendants are still admissible, which would be ${st.lagnaWindow.names.length} different sets of sub-lords, not one answer with error bars.</p>
        <p class="tiny muted" style="margin-top:7px">This is the one technique the app withholds rather than hedges. A paid service would show you a cusp table anyway; the number looks the same either way, and only the receipt would be missing. Settle the birth hour in the profile and this card computes in full.</p>
        <div class="row wrap" style="margin-top:10px">
          <span class="pill">\u0926\u0936\u093e Dasha \u2713</span><span class="pill">Graha signs \u2713</span><span class="pill">Vimshopaka \u2713</span><span class="pill gold">KP \u2014 withheld</span>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>\u091a\u0932\u093f\u0924 \u0938\u094d\u0935\u093e\u092e\u0940 \u00b7 Ruling planets, now</h2>
          <span class="pill">the part that does not need your chart</span></div>
        ${rpRows}
        <p class="tiny muted" style="margin-top:8px">${esc(k.notes[3])} Day lord and the Moon\u2019s sign and star lords come from the sky at this moment, so they hold whatever your birth time turns out to be. The two Lagna lords are marked unavailable instead of guessed.</p>
      </div>`;
    }
    return `<div class="section-title">\u0915\u0947\u092a\u0940 \u00b7 \u0909\u092a-\u0938\u094d\u0935\u093e\u092e\u0940 (KP)</div>
      <div class="card">
        <div class="card-head"><h2>\u092d\u093e\u0935 \u0915\u0941\u0938\u094d\u092a \u00b7 Placidus cusps</h2>
          <span class="pill ${k.placidus.ok ? 'teal' : 'gold'}">${k.placidus.ok ? 'Placidus' : 'whole sign'}</span></div>
        ${cuspRows}
        <p class="tiny muted" style="margin-top:8px">${esc(k.placidus.note)}</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>\u0917\u094d\u0930\u0939 \u0909\u092a-\u0938\u094d\u0935\u093e\u092e\u0940 \u00b7 Planetary sub-lords</h2><span class="pill">\u0924\u093e\u0930\u093e \u203a \u0909\u092a \u203a \u0909\u092a-\u0909\u092a</span></div>
        ${planetRows}
        <p class="tiny muted" style="margin-top:8px">${esc(k.notes[0])}</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>\u0915\u093e\u0930\u0915 \u00b7 Significators</h2><span class="pill gold">A \u00b7 B \u00b7 C \u00b7 D</span></div>
        ${sigRows}
        <p class="tiny muted" style="margin-top:8px">B the occupants, A the planets in their stars, D the owners of the sign on the cusp, C the planets in the owners' stars. A house answers through its cusp sub-lord first; the significators say which grahas are allowed to answer at all. ${esc(k.notes[2])}</p>
      </div>

      <div class="card">
        <div class="card-head"><h2>\u091a\u0932\u093f\u0924 \u0938\u094d\u0935\u093e\u092e\u0940 \u00b7 Ruling planets, now</h2>
          <span class="pill">${esc(rp.set.join(' \u00b7 '))}</span></div>
        ${rpRows}
        <p class="tiny muted" style="margin-top:8px">${esc(k.notes[3])} Hash <code>${k.determinismHash}</code> (natal part).</p>
      </div>`;
  }

  function uduCard() {
    const c = safeChart();
    const u = uduData(c);
    return `<div class="section-title">उडु दशा · Nakshatra dashas</div>
      <div class="card">
        <div class="card-head"><h2>Apply to this chart?</h2><span class="pill">${esc(u.moonNakshatra)} Moon</span></div>
        <div class="kv"><span class="k">Default udu dasha</span><span class="v">${esc(u.defaultDasha)}</span></div>
        <div class="kv"><span class="k">Conditional dashas that apply</span><span class="v">${u.applicable.length ? esc(u.applicable.join(' · ')) : 'none by both tests — Vimshottari stands alone here'}</span></div>
        <p class="tiny muted" style="margin-top:8px">${esc(u.notes[2])}</p>
      </div>
      ${uduBlock(u.ashtottari)}
      ${uduBlock(u.shodashottari)}
      <div class="card">
        <div class="card-head"><h2>How these were cast</h2><span class="pill">BPHS conditional dashas</span></div>
        <ul class="list-clean">${u.notes.map(n => `<li><span class="tiny">${esc(n)}</span></li>`).join('')}</ul>
        <p class="tiny muted" style="margin-top:8px">Hash <code>${u.determinismHash}</code>.</p>
      </div>`;
  }

  function gocharCard(g, c) {
    const tone = t => t === 'good' ? 'teal' : t === 'watch' ? 'danger' : '';
    const sade = g.sadeSati;
    const seg = sade.current;
    const today = g.atLocalDate;
    const phase = seg ? (seg.phases.find(ph => ph.from <= today && today <= ph.to) || seg.phases[seg.phases.length - 1]) : null;
    const phaseName = phase ? phase.phase : null;
    return `<div class="section-title">गोचर · Transits &amp; Sade Sati</div>
      <div class="card">
        <div class="card-head"><h2>Where the grahas are now</h2><span class="pill">${esc(g.atLocalDate)}</span></div>
        ${g.labels.length ? `<div class="row wrap" style="margin-bottom:8px">${g.labels.map(l => `<span class="pill ${tone(l.tone)}">${esc(l.name)}</span>`).join('')}</div>` : '<p class="small muted">No special Saturn or Jupiter transit is running over your Moon sign today.</p>'}
        ${g.rows.map(r => `<div class="kv"><span class="k">${esc(r.graha)}${r.retrograde ? ' ℞' : ''} <span class="tiny muted">${esc(r.signName)} ${r.degreeInSign.toFixed(1)}°</span></span>
          <span class="v num">H${r.houseFromLagna} <span class="tiny muted">· Moon ${r.houseFromMoon}</span></span></div>`).join('')}
        <p class="tiny muted" style="margin-top:8px">H = house from your Lagna · Moon = house from your Moon sign. Transits only mean something through the houses and lords of <em>your</em> chart.</p>
      </div>

      <div class="card ${sade.active ? 'danger' : 'teal'}">
        <div class="card-head"><h2>Sade Sati</h2>
          <span class="pill ${sade.active ? 'danger' : 'teal'}">${sade.active ? 'active · ' + esc(phaseName || 'phase') : 'not running'}</span></div>
        ${sade.active && seg ? `<p class="small">Saturn is at present travelling through the ${esc(phaseName || 'active')} phase of Sade Sati for your Moon (${esc(sade.natalMoonSign)}). Window: <strong class="num">${esc(seg.start)} → ${esc(seg.end)}</strong>.</p>
          ${seg.phases.map(ph => `<div class="kv"><span class="k">${esc(ph.phase)} phase</span><span class="v num">${esc(ph.from)} → ${esc(ph.to)}</span></div>`).join('')}`
          : `<p class="small">Sade Sati is not running now. ${sade.segments.length ? 'Next windows: ' + sade.segments.slice(0, 2).map(x => x.start + ' → ' + x.end).join(', ') + '.' : ''}</p>`}
        <p class="tiny muted" style="margin-top:8px">${esc(sade.note)} Sade Sati is a Saturn cycle, not a punishment: nobody here will sell you a remedy for it.</p>
      </div>`;
  }

  /**
   * The app's whole technique inventory, scored against this profile's birth-time
   * confidence. Answers the question nobody in this market lets you ask: if my
   * birth hour is wrong, what have I actually been reading?
   */
  function certaintyCard() {
    const st = certaintyData();
    const mark = {
      settled: ['teal', 'settled'], holds: ['teal', 'holds'], partial: ['gold', 'moves'],
      no: ['gold', 'differs'], structural: ['', 'by rule']
    };
    const rows = st.techniques.map(t => {
      const [cls, word] = mark[t.verdict] || ['', t.verdict];
      return `<div class="kv"><span class="k">${esc(t.label)}</span>
        <span class="v tiny">${t.measured ? `${t.holdsIn}/${t.ofLagnas}` : 'structural'} <span class="pill ${cls}">${word}</span></span></div>`;
    }).join('');
    return `<div class="section-title">\u091c\u0928\u094d\u092e \u0938\u092e\u092f \u00b7 What your birth time buys</div>
      <div class="card ${st.certain ? 'teal' : ''}">
        <div class="card-head"><h2>Every technique, re-run across the open Lagnas</h2>
          <span class="pill ${st.certain ? 'teal' : 'gold'}">${st.certain ? 'time settled' : st.lagnaWindow.names.length + ' Lagnas open'}</span></div>
        ${rows}
        <p class="tiny muted" style="margin-top:9px">${esc(CERT.survivesLine(st) || 'With the birth time settled, nothing above needed re-testing \u2014 each line is the single answer the chart gives.')} ${st.certain ? '' : 'The counts are measured by rebuilding each result from every admissible Lagna, not looked up in a table, so they cannot drift from the code they describe.'}</p>
        ${st.certain ? '' : `<div class="row wrap" style="margin-top:10px"><button class="btn sm" data-action="jump" data-value="rectify">Rectify the birth time from life events ↓</button></div>`}
      </div>`;
  }

  /**
   * Rectification is the constructive half of the certainty card above: that
   * card says which Lagnas are still open; this one tests the recorded time
   * against dated things that actually happened and ranks the windows that
   * remain. It never writes a new time by itself — the apply button is the
   * user's, and the evidence is printed either way.
   */
  function rectifyCard() {
    const chart = safeChart();
    const prof = (chart && chart.profile) || state.profile;
    const cert = prof.birthTimeCertainty || 'Exact';
    const mins = SENS.uncertaintyMinutes(cert);
    if (!state.rectifyEvents) state.rectifyEvents = [{ kind: 'marriage', date: '' }];
    const evs = state.rectifyEvents;
    const dated = evs.filter(e => e && e.date).length;
    const timeOf = stamp => (stamp || '').slice(11, 16);
    const title = `<div class="section-title">\u091c\u0928\u094d\u092e-\u0938\u092e\u092f \u0936\u094b\u0927\u0928 \u00b7 Rectify the birth time</div>`;

    if (state.profileFallback) {
      return `${title}
        <div class="card">
          <div class="card-head"><h2>Rectify the birth time from life events</h2></div>
          <p class="small muted">Your saved birth details could not be read, so the sample chart is on screen. Rectification needs <em>your</em> recorded time to test — save your birth details first, then come back.</p>
        </div>`;
    }

    if (mins === 0) {
      return `${title}
        <div class="card">
          <div class="card-head"><h2>Rectify the birth time from life events</h2><span class="pill teal">time settled</span></div>
          <p class="small muted">The birth time is recorded as <strong>Exact</strong>, and the certainty card above agrees: one Lagna is open, so there is nothing to rectify. If “exact” is really a rounded register entry or a family recollection, set the confidence to ±1 hour or Unknown in the birth details — then this card will test the recorded time against your life events instead of trusting it.</p>
          <div class="row wrap" style="margin-top:10px"><button class="btn sm" type="button" data-action="edit-profile">Edit birth details</button></div>
        </div>`;
    }

    const kindOptions = sel => RECT.KINDS.map(k =>
      `<option value="${k.key}"${k.key === sel ? ' selected' : ''}>${esc(k.label)}</option>`).join('');
    const rows = evs.map((e, i) => `<div class="row wrap" style="gap:8px;align-items:flex-end;margin-top:9px">
        <label class="field" style="margin:0"><span>Event</span><select id="rectifyKind${i}">${kindOptions(e.kind)}</select></label>
        <label class="field" style="margin:0"><span>Date</span><input type="date" id="rectifyDate${i}" value="${esc(e.date || '')}"></label>
        <button class="btn sm ghost" type="button" data-action="rectify-remove" data-value="${i}"${evs.length > 1 ? '' : ' disabled'} aria-label="Remove this event">✕</button>
      </div>`).join('');

    // A result is only shown while the event list still matches what produced
    // it — editing an event invalidates the evidence on screen.
    const r = (state.rectifyResult && state.rectifySignature === JSON.stringify(evs)) ? state.rectifyResult : null;
    let resultHtml = '';
    if (r && r.status === 'ok' && r.best) {
      const b = r.best;
      const evRow = row => `<div class="kv">
          <span class="k">${row.hit ? '<span class="teal">✓</span>' : '<span class="danger">✗</span>'} ${esc(row.label)} <span class="tiny muted num">${esc(row.date)}</span></span>
          <span class="v tiny">${row.hit
            ? `<span class="${row.hit === 2 ? 'teal' : 'gold-text'}">${esc(row.via)}</span>`
            : `antara ${esc(RECT.DEVA[row.antarLord] || row.antarLord || '—')} ${esc(row.antarLord || '—')} · maha ${esc(RECT.DEVA[row.mahaLord] || row.mahaLord || '—')} ${esc(row.mahaLord || '—')}`}
            <span class="tiny muted" style="display:block">significators: ${row.significators.map(g => esc(RECT.DEVA[g] || g) + ' ' + esc(g)).join(' · ')}</span></span>
        </div>`;
      const verdictWord = r.verdict === 'clear' ? 'one window stands out' : r.verdict === 'tied' ? 'tie at the top — undecided' : 'weak evidence';
      const verdictTone = r.verdict === 'clear' ? 'teal' : r.verdict === 'tied' ? 'gold' : 'danger';
      const segRows = r.segments.map(s => `<div class="kv">
          <span class="k">${s.signIndex === b.signIndex ? '<strong>' : ''}${esc(s.signName)}${s.signIndex === b.signIndex ? '</strong>' : ''} <span class="tiny muted num">${timeOf(s.fromLocal)}–${timeOf(s.toLocal)}</span></span>
          <span class="v tiny num">${s.antaraHits} antara · ${s.mahaHits} maha <span class="pill ${s.signIndex === b.signIndex ? 'gold' : ''}">${s.score}/${r.maxScore}</span></span>
        </div>`).join('');
      const verdictLead = r.verdict === 'tied'
        ? 'Two or more windows tie at the top score: the events do not decide between them, so the recorded time stands unless you choose otherwise. '
        : r.verdict === 'weak'
          ? 'Even the best window explains fewer than half the events at antara level: the evidence is too weak to move the time on. '
          : '';
      resultHtml = `<div class="card">
        <div class="card-head"><h2>Best-supported window: ${esc(b.signName)} Lagna</h2><span class="pill ${verdictTone}">${verdictWord}</span></div>
        <div class="kv"><span class="k">Window</span><span class="v num">${timeOf(b.fromLocal)} – ${timeOf(b.toLocal)} <span class="tiny muted">(best instant ${timeOf(b.bestLocal)})</span></span></div>
        <div class="kv"><span class="k">Score</span><span class="v num">${b.antaraHits} antara hits · ${b.mahaHits} mahadasha hits · ${b.score}/${r.maxScore}</span></div>
        ${b.best.rows.map(evRow).join('')}
        <div class="row wrap" style="margin-top:10px">
          <button class="btn sm primary" type="button" data-action="rectify-apply" data-value="${esc(b.bestLocal)}">Use ${timeOf(b.bestLocal)} as the birth time</button>
        </div>
        <details style="margin-top:10px"><summary class="small">All ${r.segments.length} candidate windows in the searched range</summary>${segRows}</details>
        <p class="tiny muted" style="margin-top:8px">${verdictLead}${esc(RECT.note)} Searched ${esc(r.windowFrom.replace('T', ' '))} → ${esc(r.windowTo.replace('T', ' '))} every ${r.stepMinutes} min · ${r.samples} candidate charts${r.dropped ? ` · ${r.dropped} event(s) not usable (undated, unknown kind, or before the birth)` : ''}. Hash <code>${esc(r.determinismHash)}</code>.</p>
      </div>`;
    } else if (r) {
      resultHtml = `<div class="card"><p class="small muted">${esc(r.note || 'Nothing to score.')}</p></div>`;
    }

    return `${title}
      <div class="card">
        <div class="card-head"><h2>The recorded time is a hypothesis — test it against your life</h2>
          <span class="pill gold">${esc(cert)} time</span></div>
        <p class="small muted">Enter a few dated milestones. Satya rebuilds the chart across every minute the declared doubt allows, runs the Vimshottari period that held on each event's date, and scores the candidate windows whose antara lord is the event's significator — the lord of its house, or its natural karaka. Nothing is changed unless you press the button under the winning window.</p>
        ${rows}
        <div class="row wrap" style="margin-top:11px">
          <button class="btn sm" type="button" data-action="rectify-add"${evs.length < 8 ? '' : ' disabled'}>Add an event</button>
          <button class="btn sm primary" type="button" data-action="rectify-run">Test the recorded time</button>
          <span class="tiny muted">${dated} of ${evs.length} events dated${mins == null ? ' · searching the whole birth day' : ''}</span>
        </div>
        <p class="tiny muted" style="margin-top:8px">What counts as a hit, per event kind: ${RECT.KINDS.map(k => `${esc(k.label.toLowerCase())} — ${esc(k.why)}`).join('; ')}. An antara hit scores 2, a mahadasha-only hit 1.</p>
      </div>
      ${resultHtml}`;
  }

  /**
   * An itemised list of everything the app has written to this device. An app
   * that says "your data stays local" without saying *which* data is making the
   * same unearned claim as a reading with no rule behind it, so this enumerates
   * the actual keys — including the partner, which is somebody else's birth data.
   */
  function dataInventory() {
    const partner = L.getPartner();
    const profile = L.getProfile();
    const rows = [
      ['Your birth profile', profile ? `stored — ${esc(profile.name || 'unnamed')}` : 'not stored (using defaults)'],
      ['Saved partner', partner ? `stored — ${esc(partner.name || 'unnamed')}, birth date and place` : 'none'],
      ['Saved kundlis (family)', `${PROF.list().length} on this device`],
      ['Current place for Today', state.todayPlace ? `stored — ${esc(todayCoords().label)}` : 'not set — Today uses your birth place'],
      ['Prediction ledger', `${L.getEntries().length} claims`],
      ['Reading plans', `${L.getIntentions().length} observable next steps`],
      ['Daily check-ins', `${L.getJournal().length} days`],
      ['Reminders', reminderPrefs().notify ? 'due-item notifications on' : 'list on Today (notifications off)'],
      ['Interface language', esc(I18N.current())]
    ];
    return rows.map(([k, v]) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v tiny">${v}</span></div>`).join('')
      + `<p class="tiny muted" style="margin-top:7px">Keys on this device: <code>satya.profile.v1</code> (active kundli), <code>satya.profiles.v1</code> + <code>satya.activeProfileId.v1</code> (saved kundlis), <code>satya.partner.v1</code>, <code>satya.ledger.v1</code>, <code>satya.journal.v1</code> (daily check-ins), <code>satya.intentions.v1</code> (reading plans), <code>satya.todayPlace.v1</code> (only if you asked for your current place), <code>satya.rashiSign.v1</code> + <code>satya.rashiBasis.v1</code> (only if you pinned a rashifal sign), <code>satya.reminders.v1</code> (reminder switches and which items already notified), and <code>satya.lang</code> (a display preference). A separate <code>satya.welcomed.v1</code> flag only remembers onboarding dismissal. No account, no analytics, no ad identifier — and “Erase everything” deletes every key that says anything about a person; language and onboarding preferences stay.</p>`;
  }

  function varshphalCard(v) {
    return `<div class="section-title">वर्षफल · Annual chart (year ${v.yearNumber})</div>
      <div class="card">
        <div class="card-head"><h2>${esc(v.year)} solar return</h2><span class="pill gold">${esc(v.localDateTime)}</span></div>
        <div class="grid2" style="margin-top:6px">
          <div class="kv"><span class="k">Sun return error</span><span class="v num">${v.errorArcsec.toFixed(2)}″</span></div>
          <div class="kv"><span class="k">Varsha Lagna</span><span class="v">${esc(v.chart.ascendantSignName)}</span></div>
          <div class="kv"><span class="k">Muntha${certaintyData().certain ? '' : ' (?)'}</span><span class="v">${esc(v.muntha.signName)} · H${v.muntha.house}${certaintyData().certain ? '' : ' <span class="tiny muted">provisional</span>'}</span></div>
          <div class="kv"><span class="k">Year lord</span><span class="v">${esc(v.varsheshwara)}</span></div>
        </div>
        ${certaintyNotice('muntha')}
        <div class="row wrap" style="margin-top:10px">
          ${[1, 5, 10, 20, 30, 40, 50, 60].map(n => `<button class="btn sm ${n === v.yearNumber ? 'primary' : ''}" data-action="varshphal-year" data-value="${n}">Year ${n}</button>`).join('')}
        </div>
        <div class="chart-wrap" style="margin-top:12px">${chartSvg(v.chart)}</div>
        <p class="tiny muted" style="margin-top:8px">${esc(v.note)}</p>
      </div>`;
  }

  /**
   * "Accurate" is a claim; a measurement is a receipt. This card re-derives the
   * same chart with a second, independent VSOP87/ELP implementation shipped on
   * the device and prints the difference, graha by graha, in arcseconds. It
   * also says what it did *not* compare: an ayanamsa is a model choice, so the
   * check is tropical, with Lahiri reported separately.
   */
  function precisionCard() {
    const c = safeChart();
    const r = PR.compare(c);
    if (r.unavailable) return `<div class="section-title">सटीकता · Precision receipt</div>
      <div class="card"><div class="card-head"><h2>Measured agreement</h2><span class="pill">unavailable</span></div>
      <p class="small muted">${esc(r.reason)}. No number is printed in its place.</p></div>`;
    const rows = r.rows.map(x => `<div class="kv"><span class="k">${esc(x.name)}</span>
      <span class="v num">${esc(x.deltaArcsec.toFixed(2))}″ <span class="tiny muted">${esc(x.ours.toFixed(4))}° vs ${esc(x.theirs.toFixed(4))}°</span></span></div>`).join('');
    return `<div class="section-title">सटीकता · Precision receipt</div>
      <div class="card">
        <div class="card-head"><h2>How accurate is this chart, actually?</h2><span class="pill gold">max ${esc(r.maxDeltaArcsec.toFixed(2))}″ · ${esc(r.grade)}</span></div>
        <p class="small muted">Satya does not ask you to trust its precision claim. Every graha below was recomputed with an independent implementation of the same published theory — <strong>${esc(r.engine)}</strong> — bundled into this app, and the difference is printed in arcseconds (3600″ = 1°).</p>
        <div style="margin-top:8px">${rows}</div>
        <div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:6px"><span class="k"><strong>Ascendant (tropical)</strong></span>
          <span class="v num">${esc(r.lagna.deltaArcsec.toFixed(2))}″ <span class="tiny muted">${esc(r.lagna.ours.toFixed(4))}° vs ${esc(r.lagna.theirs.toFixed(4))}°</span></span></div>
        <p class="tiny muted" style="margin-top:9px">${esc(r.note)}</p>
        <div class="kv"><span class="k">Ayanamsa applied to your chart</span><span class="v num">${esc(r.ayanamsaSystem)} · ${esc(r.ayanamsa.toFixed(4))}°</span></div>
        <div class="kv"><span class="k">Receipt hash</span><span class="v num">${esc(r.determinismHash)}</span></div>
      </div>`;
  }

  function viewMore() {
    const c = safeChart();
    const now = Date.now();
    const cur = E.dashaAt(c.dasha, now);
    const dd = dashaData();
    const day = panchangToday();
    const go = gocharNow(c);
    const age = Math.max(1, Math.floor((Date.now() - c.utcMs) / (365.25 * 86400000)) + 1);
    const vp = varshphalFor(c, state.varshphalYear || (isFinite(age) ? age : 1));
    const upcoming = c.dasha.major.filter(m => m.end > now).slice(0, 6).map(m =>
      `<div class="kv"><span class="k">${esc(m.lord)} mahadasha</span><span class="v num">${new Date(m.start).toISOString().slice(0, 10)} → ${new Date(m.end).toISOString().slice(0, 10)}</span></div>`).join('');
    const s = L.scorecard();
    // The More tab holds the whole reference shelf; a jump index keeps it
    // navigable on a phone instead of a long blind scroll.
    const dashaBlock = `
      <div class="section-title">विंशोत्तरी दशा · Vimshottari, five levels</div>
      <div class="card">
        <div class="row between wrap"><span class="pill gold">Now: ${esc(dd.vimsottari.path)}</span><span class="tiny muted">Balanced at birth by Moon</span></div>
        <div style="margin-top:9px">
          ${dd.vimsottari.chain.map(c => `<div class="kv"><span class="k">${esc(c.deva)} <em class="deva">${esc(c.level)}</em></span><span class="v num">${esc(c.lord)} · to ${new Date(c.end).toISOString().slice(0, 10)}</span></div>`).join('')}
        </div>
        <div class="section-title" style="margin:14px 0 4px">जीवन रेखा · Your dasha timeline</div>
        <div class="timeline-wrap">${DTL.svg(c, Date.now())}</div>
        <p class="tiny muted" style="margin-top:5px">${esc(DTL.timeline(c, Date.now()).note)} Now: <strong>${esc(DTL.timeline(c, Date.now()).path)}</strong>.</p>
        <div class="section-title" style="margin:12px 0 4px">Next pratyantardashas</div>
        ${dd.upcoming.map(u => `<div class="kv"><span class="k">${esc(u.lord)}</span><span class="v num">${new Date(u.start).toISOString().slice(0, 10)} → ${new Date(u.end).toISOString().slice(0, 10)}</span></div>`).join('')}
      </div>

      <div class="card">
        <div class="card-head"><h2>योगिनी दशा · Yogini</h2><span class="pill gold">${esc(dd.yogini.current.deva)} ${esc(dd.yogini.current.name)}</span></div>
        <p class="small muted">${esc(dd.yogini.note)}</p>
        ${dd.yogini.periods.map(y => `<div class="kv"><span class="k">${esc(y.deva)} ${esc(y.name)} · ${y.years}y</span><span class="v num">${new Date(y.start).toISOString().slice(0, 10)} → ${new Date(y.end).toISOString().slice(0, 10)}</span></div>`).join('')}
      </div>

      <div class="card">
        <div class="card-head"><h2>महादशा क्रम · Mahadasha sequence</h2><span class="pill">Moon-based</span></div>
        <div style="margin-top:4px">${upcoming}</div>
        <div class="section-title" style="margin:12px 0 4px">कृष्णमूर्ति पद्धति · KP star-lords</div>
        ${['Moon', 'Sun'].map(n => `<div class="kv"><span class="k">${n}</span><span class="v num">${esc(DSH.kpChain(c.byName[n].longitude).path)}</span></div>`).join('')}
        <div class="kv"><span class="k">Lagna</span><span class="v num">${esc(DSH.kpChain(c.ascendant).path)}</span></div>
      </div>`;

    const promiseBlock = `
      <div class="section-title">हमारा संकल्प · Our promise</div>
      <div class="card teal">
        <ul class="list-clean">
          <li><span>No per-minute meter</span><strong class="teal">✓</strong></li>
          <li><span>No wallet, minimum balance or lock-in</span><strong class="teal">✓</strong></li>
          <li><span>No fear-based remedies or remedy shop</span><strong class="teal">✓</strong></li>
          <li><span>No ads on your birth data</span><strong class="teal">✓</strong></li>
          <li><span>Deterministic, rule-cited answers</span><strong class="teal">✓</strong></li>
          <li><span>Every prediction trackable in a public-to-you ledger</span><strong class="teal">✓</strong></li>
        </ul>
        <p class="tiny muted" style="margin-top:10px">Pricing concept: flat ₹99/month or ₹19/question with instant refunds. This open-source build has <strong>no subscription, billing integration or paid unlocks</strong> — every calculation and explanation is free and local. No meter, wallet, subscription or remedy shop.</p>
      </div>`;

    const dataBlock = `
      <div class="section-title">आपका डेटा · Your data</div>
      <div class="card">
        <div class="kv"><span class="k">Storage</span><span class="v">This device only (localStorage)</span></div>
        ${dataInventory()}
        <div class="kv"><span class="k">Network calls</span><span class="v">Zero in core app</span></div>
        <div class="kv"><span class="k">Offline cache</span><span class="v">${esc(offlineState())}</span></div>
        <div class="kv"><span class="k">Claims logged</span><span class="v num">${s.total}</span></div>
        <div class="row wrap" style="margin-top:11px">
          <button class="btn sm" data-action="edit-profile">Edit birth profile</button>
          <button class="btn sm" data-action="manage-profiles">Your kundlis (family)</button>
          <button class="btn sm" data-action="export-kundli">Kundli page (PDF-ready)</button>
          <button class="btn sm" data-action="export-all">Export all data</button>
          <button class="btn sm danger" data-action="wipe-all">Erase everything</button>
          <button class="btn sm" data-action="install-app" ${deferredInstall ? '' : 'style="display:none"'}>Install app</button>
          <button class="btn sm ghost" data-action="shortcuts-help">Keyboard shortcuts</button>
        </div>
      </div>

      <div class="notice"><strong>Satya</strong> is an open-source interpretive astrology prototype, not science or medical/financial/legal advice. Astronomical positions are computed locally from VSOP87/ELP-2000 theory (apparent positions accurate to a few arcseconds, Lahiri ayanamsa, Whole Sign houses) with no network calls; for ritual or legal decisions, consult qualified professionals. If you are in distress, please reach out to a real human helpline.</div>`;

    const sections = [
      ['language', 'Language', languageCard()],
      ['learn', 'Learn', learnCard()],
      ['timeline', 'Life timeline', timelineCard(c)],
      ['panchang', 'Panchang', panchangCard(day)],
      ['when', 'When desk', whenCard()],
      ['muhurat', 'Muhurat', muhuratCard(state.muhuratResult)],
      ['festivals', 'Festivals', festivalCard()],
      ['grahan', 'Eclipses', grahanCard()],
      ['gochar', 'Transits', gocharCard(go, c)],
      ['year', 'Year ahead', yearAheadCard()],
      ['returns', 'Life returns', returnsCard()],
      // before the cards that carry its notices, so the reader meets the rule
      // before the exceptions
      ['certainty', 'Birth time', certaintyCard()],
      ['rectify', 'Rectify time', rectifyCard()],
      ['varshphal', 'Varshphal', varshphalCard(vp)],
      ['shadbala', 'Shadbala', shadbalaCard()],
      ['vimshopaka', 'Vimshopaka', vimshopakaCard()],
      ['jaimini', 'Jaimini', jaiminiCard()],
      ['chara', 'Chara Dasha', charaDashaCard()],
      ['sudarshana', 'Sudarshana', sudarshanaCard()],
      ['udu', 'Udu dasha', uduCard()],
      ['kp', 'KP', kpCard()],
      ['dasha', 'Dasha', dashaBlock],
      ['sky', 'Sky Lab', `<div class="card gold"><div class="card-head"><h2>आकाश प्रयोगशाला · Sky Lab</h2><span class="pill gold">astronomy</span></div><p class="small muted">Exact Moon phases, moonrise/moonset, the bright planets above your horizon, and an all-sky chart of the dome over your place with 332 real stars and the constellations — measured locally, with no astrological interpretation attached.</p><button class="btn primary" data-action="open-sky">Open Sky Lab ☾</button></div>`],
      ['precision', 'Precision', precisionCard()],
      ['promise', 'Our promise', promiseBlock],
      ['data', 'Your data', dataBlock]
    ];
    return `
      <div class="section-title">अधिक · Your toolkit</div>
      <div class="card gold more-intro">
        <div class="hero-kicker">THE REFERENCE SHELF</div>
        <h1>Everything you need.<br> Nothing hidden.</h1>
        <p class="small muted">Advanced techniques, calendars and your own accountability tools — all in one place, all free.</p>
      </div>
      <div class="shortcut-grid" role="group" aria-label="Your personal tools">
        <button class="shortcut-card" type="button" data-action="navigate" data-value="ledger">${icon('ledger')}<span><strong>Prediction Ledger</strong><small>${s.total} claim${s.total === 1 ? '' : 's'} · track what happened</small></span>${icon('arrow', 'quick-arrow')}</button>
        <button class="shortcut-card" type="button" data-action="navigate" data-value="audit">${icon('audit')}<span><strong>Reading Audit</strong><small>Check fear, certainty and spend pressure</small></span>${icon('arrow', 'quick-arrow')}</button>
        <button class="shortcut-card" type="button" data-action="jump-more" data-value="when">${icon('calendar')}<span><strong>When desk</strong><small>Personal muhurta windows, with the days it refused</small></span>${icon('arrow', 'quick-arrow')}</button>
        <button class="shortcut-card" type="button" data-action="navigate" data-value="ask">${icon('ask')}<span><strong>Ask your chart</strong><small>Generate a rule-cited reading</small></span>${icon('arrow', 'quick-arrow')}</button>
      </div>
      <div class="card jump-index">
        <div class="card-head"><h2>Jump to a reference tool</h2><span class="pill">${sections.length} tools</span></div>
        <label class="field" style="margin:0 0 9px"><span>Filter the tools below</span><input id="moreFilter" type="search" placeholder="Try “dasha”, “rectify”, “panchang”…" autocomplete="off"></label>
        <div class="row wrap" style="gap:6px">
          ${sections.map(([key, label]) => `<button class="btn sm ghost" data-action="jump" data-value="${key}" data-label="${esc(label.toLowerCase())}">${esc(label)}</button>`).join('')}
        </div>
        <p class="tiny muted" id="moreFilterCount" style="margin-top:8px"></p>
      </div>
      ${sections.map(([key, label, html]) => `<section id="more-${key}" tabindex="-1" data-label="${esc(label.toLowerCase())}">${html}</section>`).join('')}`;
  }

  /**
   * The live sky pill in the top bar: tonight's Moon sign, today's tithi,
   * and Rahu Kaal only when it is actually running this minute. One tap
   * lands on Today. It reads the same cached todayData every other card
   * uses — no second computation, and it hides itself rather than guess.
   */
  function updateLiveSkyPill() {
    const pill = document.getElementById('liveSkyPill');
    if (!pill) return;
    try {
      const t = todayData(safeChart());
      if (!t || !t.moon) { pill.style.display = 'none'; return; }
      const live = t.live || {};
      const rahu = live.rahuKaalActive ? ' · Rahu Kaal now' : '';
      pill.textContent = `☾ ${t.moon.signName} · ${(t.panchang && t.panchang.tithi) || '—'}${rahu}`;
      pill.style.display = '';
      pill.setAttribute('aria-label', `Today: Moon in ${t.moon.signName}, tithi ${t.panchang && t.panchang.tithi}${live.rahuKaalActive ? ', Rahu Kaal running now' : ''}`);
    } catch (err) { pill.style.display = 'none'; }
  }

  function render() {
    const views = { today: viewToday, chart: viewChart, match: viewMatch, ask: viewAsk, ledger: viewLedger, audit: viewAudit, sky: viewSky, more: viewMore };
    const screen = document.getElementById('screen');
    const scroll = screen.scrollTop;
    const changedTab = state.lastTab !== state.tab;
    // Render the view first: building it is what can set profileFallback.
    const body = (views[state.tab] || viewChart)();
    const fallback = state.profileFallback ? `<div class="notice profile-fallback" role="alert">
        <strong>This is not your chart.</strong> Your saved birth details could not be read (${esc(state.profileFallback.reason)}), so Satya is showing the sample profile for ${esc(DEFAULT_PROFILE.name)}.
        <button class="btn sm" data-action="edit-profile">Enter your details</button>
      </div>` : '';
    screen.innerHTML = fallback + body;
    screen.scrollTop = changedTab ? 0 : scroll;
    state.lastTab = state.tab;
    const pageNames = { today: 'Today', chart: 'Birth chart', match: 'Compatibility', ask: 'Ask your chart', ledger: 'Prediction Ledger', audit: 'Reading Audit', sky: 'Sky Lab', more: 'Tools & reference' };
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle) pageTitle.textContent = pageNames[state.tab] || 'Satya';
    const app = document.getElementById('app');
    if (app) app.dataset.tab = state.tab;
    const compactDock = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 820px)').matches;
    const semanticTab = compactDock && (state.tab === 'ledger' || state.tab === 'audit') ? 'more' : state.tab;
    screen.setAttribute('aria-labelledby', 'tab-' + semanticTab);
    document.querySelectorAll('.tab').forEach(b => {
      const current = b.dataset.tab === state.tab;
      const selected = b.dataset.tab === semanticTab;
      b.classList.toggle('active', current || selected);
      b.setAttribute('aria-selected', selected ? 'true' : 'false');
      b.tabIndex = selected ? 0 : -1;
      // On the phone dock Ledger and Audit live under More. The visible parent
      // owns selection and the panel label; the hidden child is not a tab stop.
      b.classList.toggle('mobile-parent-active', (state.tab === 'ledger' || state.tab === 'audit') && b.dataset.tab === 'more');
      if (selected) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    // segmented controls announce which option is on
    document.querySelectorAll('[data-action="style"]').forEach(b => {
      b.setAttribute('aria-pressed', b.classList.contains('active') ? 'true' : 'false');
    });
    document.querySelectorAll('[data-action="varga"]').forEach(b => {
      b.setAttribute('aria-pressed', b.classList.contains('primary') ? 'true' : 'false');
    });
    const c = safeChart();
    document.getElementById('profileChip').textContent = `${state.profile.name} · ${E.SIGNS[c.ascendantSign].short} · ${E.SIGNS[c.byName.Moon.sign].short}`;
    // The screen is rebuilt in English every time; the language layer swaps the
    // chrome afterwards, so a new card is translated the moment it appears.
    I18N.apply(document);
    updateLiveSkyPill();
  }

  /** Plain reading results must never survive a change of person or birth data. */
  function clearReadingState() {
    state.reading = null;
    state.determinismOk = null;
    state.questionPlan = null;
    state.routing = null;
    state.askGuide = null;
    state.askGuideText = '';
    state.savedIntentionId = null;
    state.intentionDraft = { action: '', evidence: '', reviewDate: '' };
    state.matchResult = null;
    state.synastry = null;
    state.prashna = null;
    state.rectifyResult = null;
    state.rectifySignature = null;
  }

  /**
   * Make a plain profile the active kundli everywhere: state, the mirror
   * key older readers use, and every memoised card. Anything computed for
   * the previous person is dropped rather than re-labelled.
   */
  function activateProfile(plainProfile, id) {
    state.profile = plainProfile;
    state.profileId = id || null;
    state.profileFallback = null;
    L.saveProfile(plainProfile);
    state.next = null; state.numerology = null;
    clearReadingState();
    invalidateChartDerived();
  }

  /** The "Your kundlis" manager: list, switch, edit, copy, delete, add. */
  function profilesSheet() {
    const entries = PROF.list();
    const aid = state.profileId || PROF.activeId();
    const row = e => {
      const isActive = e.id === aid;
      let lagna = '—';
      try { lagna = E.buildChart(PROF.plain(e)).ascendantSignName; } catch (err) { lagna = '—'; }
      return `<div class="kv profile-row">
        <span class="k"><strong>${esc(e.name)}</strong>${isActive ? ' <span class="pill gold">active</span>' : ''}<br><span class="tiny muted num">${esc((e.birthDateTime || '').replace('T', ' '))} · ${esc(e.place || '')} · Lagna ${esc(lagna)}${e.birthTimeCertainty ? ' · ' + esc(e.birthTimeCertainty) : ''}</span></span>
        <span class="v row wrap">
          ${isActive ? '' : `<button class="btn sm primary" type="button" data-action="switch-profile" data-id="${esc(e.id)}">Switch</button>`}
          <button class="btn sm" type="button" data-action="edit-profile-for" data-id="${esc(e.id)}">Edit</button>
          <button class="btn sm ghost" type="button" data-action="duplicate-profile" data-id="${esc(e.id)}">Copy</button>
          <button class="btn sm ghost danger" type="button" data-action="delete-profile" data-id="${esc(e.id)}" ${entries.length <= 1 ? 'disabled title="Keep at least one kundli — edit it instead"' : ''}>Delete</button>
        </span></div>`;
    };
    openSheet(`
      <div class="sheet-head"><h2>Your kundlis</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <p class="tiny muted" style="margin-bottom:10px">Family, partner, children — each kundli stays on this device. Switching changes the chart on every screen; the Prediction Ledger is shared, and new claims record which kundli they were saved from. The Match tab's partner slot is unchanged.</p>
      <div class="stack">${entries.length ? entries.map(row).join('') : '<p class="small muted">No saved kundli yet — the app is showing the sample chart.</p>'}</div>
      <button class="btn primary block" type="button" style="margin-top:12px" data-action="new-profile">＋ New kundli</button>
    `);
  }

  /* ---------------- Profile sheet ----------------
   * One form, three jobs: edit the active kundli (header chip), edit a
   * saved-but-inactive one (manager), or add a new person. The hidden
   * profileId/isNew fields tell submit which job it is; only the active
   * kundli (or a brand-new one) becomes the chart being shown. */
  /**
   * Keep the place dropdown fast with thousands of offline places: the curated
   * atlas plus the largest extra towns load immediately; typing narrows the
   * whole gazetteer and pulls in matches on demand.
   */
  const PLACE_DEFAULT_COUNT = ATLAS.curatedTotal + 150;
  function placeSelectHtml(p, query) {
    const q = String(query || '').trim().toLowerCase();
    const base = PLACES.slice(0, PLACE_DEFAULT_COUNT);
    const extra = PLACES.slice(PLACE_DEFAULT_COUNT);
    const current = p && p.place ? extra.find(x => x[0] === p.place) : null;
    const matches = (q ? extra.filter(x => x[0].toLowerCase().includes(q)).slice(0, 100) : [])
      .concat(current ? [current] : []);
    const seen = new Set();
    const opts = base.concat(matches).filter(x => !seen.has(x[0]) && seen.add(x[0])).map(([name, , , , , region]) => {
      const hide = !!q && !name.toLowerCase().includes(q);
      return `<option value="${esc(name)}" title="${esc(region)}"${hide ? ' hidden' : ''}${name === p.place ? ' selected' : ''}>${esc(name)}</option>`;
    }).join('');
    const known = PLACES.some(([name]) => name === p.place);
    return opts + `<option value="__custom" ${known ? '' : 'selected'}>Custom location…</option>`;
  }

  function profileSheet(opts) {
    const o = opts || {};
    const isNew = !!o.isNew;
    const savedEntry = isNew ? null : (o.id ? PROF.get(o.id) : null);
    const p = isNew ? Object.assign({}, DEFAULT_PROFILE, { name: '' })
      : (savedEntry || (o.id ? null : state.profile));
    if (!p) { toast('That kundli no longer exists'); return; }
    const targetId = isNew ? '' : (o.id || state.profileId || '');
    const editingInactive = targetId && targetId !== state.profileId;
    const known = PLACES.some(([name]) => name === p.place);
    const placeOptions = placeSelectHtml(p, '');
    const preset = PLACES.find(([name]) => name === p.place);
    const zoneId = p.zoneId || (preset ? preset[4] : '');
    const dstOn = p.autoDst !== false;
    openSheet(`
      <div class="sheet-head"><h2>${isNew ? 'New kundli' : 'Birth profile'}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <button class="btn sm ghost block" type="button" data-action="manage-profiles" style="margin-bottom:12px">Manage all saved kundlis</button>
      ${editingInactive ? '<p class="tiny muted" style="margin-bottom:10px">You are editing a saved kundli that is not on screen. Saving keeps it saved; tap <strong>Switch</strong> in “Your kundlis” to view its chart.</p>' : ''}
      <form id="profileForm">
        <input type="hidden" name="profileId" value="${esc(targetId)}">
        ${isNew ? '<input type="hidden" name="isNew" value="1">' : ''}
        <label class="field"><span>Name</span><input name="name" value="${esc(p.name)}" required maxlength="40"></label>
        <div class="grid2">
          <label class="field"><span>Birth date</span><input name="date" type="date" value="${esc((p.birthDateTime || '').slice(0, 10))}" required></label>
          <label class="field"><span>Birth time (local)</span><input name="time" type="time" value="${p.birthTimeCertainty === 'Unknown' ? '' : esc((p.birthDateTime || '').slice(11, 16) || '12:00')}" ${p.birthTimeCertainty === 'Unknown' ? 'disabled' : ''}></label>
        </div>
        <label class="field checkbox-row"><input type="checkbox" id="unknownTime" ${p.birthTimeCertainty === 'Unknown' ? 'checked' : ''}> <span>I don't know my birth time — mark it <strong>Unknown</strong> (12:00 placeholder) and keep the uncertainty visible in every reading</span></label>
        <div class="tiny muted" style="margin-top:8px">Popular birthplaces — one tap fills place, coordinates and time zone:</div>
        <div class="row wrap" style="margin:5px 0 8px">${['Cuttack', 'Bhubaneswar', 'Kolkata', 'Delhi', 'Mumbai', 'Chennai', 'Bengaluru', 'Hyderabad', 'Patna', 'Jaipur'].filter(n => PLACES.some(([pn]) => pn === n)).map(n => `<button class="btn sm ghost" type="button" data-action="popular-place" data-value="${esc(n)}">${esc(n)}</button>`).join('')}</div>
        <label class="field"><span>Search ${PLACES.length} places</span><input id="placeFilter" type="search" placeholder="Type to filter (e.g. “cuttack”, “lon”) — picking a place fills its time zone" autocomplete="off"></label>
        <label class="field"><span>Place (${PLACES.length} places)</span><select name="place" id="placeSelect">${placeOptions}</select></label>
        <p class="tiny muted" id="placeCount" style="margin-top:-6px;margin-bottom:8px">Showing curated &amp; major places · ${PLACES.length} offline places available. Type above to search all.</p>
        <button class="btn sm ghost block" type="button" data-action="use-location" style="margin-bottom:8px">Use my location (fills coordinates)</button>
        <input type="hidden" name="zoneId" id="zoneId" value="${esc(zoneId)}">
        <label class="field"><span>Place name as you want it saved</span><input name="placeName" maxlength="60" value="${esc(known ? p.place : p.place || '')}" placeholder="e.g. Cuttack, Odisha"></label>
        <div class="grid3">
          <label class="field"><span>Latitude</span><input name="latitude" id="lat" type="number" step="0.0001" value="${p.latitude}" required></label>
          <label class="field"><span>Longitude</span><input name="longitude" id="lon" type="number" step="0.0001" value="${p.longitude}" required></label>
          <label class="field"><span>UTC offset (min)</span><input name="utcOffsetMinutes" id="tz" type="number" step="15" value="${p.utcOffsetMinutes}" required></label>
        </div>
        <label class="field checkbox-row"><input type="checkbox" name="autoDst" ${dstOn ? 'checked' : ''}> <span>Apply daylight saving for this birth date automatically</span></label>
        <p class="tiny muted" id="tzHint" style="margin-top:-4px;margin-bottom:8px">${zoneId ? esc(zoneLabel(zoneId, p.birthDateTime)) : 'Pick a preset to get its real time zone.'}</p>
        <div class="grid2">
          <label class="field"><span>Ayanamsa</span><select name="ayanamsa">
            ${['Lahiri', 'KP', 'Raman', 'Sayan'].map(a => `<option ${a === p.ayanamsa ? 'selected' : ''}>${a}</option>`).join('')}
          </select></label>
          <label class="field"><span>Birth-time confidence</span><select name="birthTimeCertainty">
            ${['Exact', '±15 min', '±1 hour', 'Unknown'].map(a => `<option ${a === p.birthTimeCertainty ? 'selected' : ''}>${a}</option>`).join('')}
          </select></label>
        </div>
        <button class="btn primary block" type="submit">${isNew ? 'Save kundli & show its chart' : 'Save profile & recompute chart'}</button>
        <p class="tiny muted" style="margin-top:8px">Don't know your birth time? Clear the time field: Satya will use 12:00 and mark the profile <strong>Unknown</strong>, then keep the uncertainty visible in every reading instead of pretending to be exact.</p>
      </form>
      <p class="tiny muted" style="margin-top:10px">All values stay on this device. Coordinates come from the selected place preset; edit them manually if needed. The ${PLACES.length}-place offline atlas includes GeoNames-derived data (CC BY 4.0) with statutory time-zone and daylight-saving rules; the curated presets take precedence.</p>
    `);
  }

  /** Honest one-liner about the service worker: ready, installing, or unusable. */
  function offlineState() {
    if (!('serviceWorker' in navigator)) return 'Not supported in this WebView';
    if (!location.protocol.startsWith('http')) return 'Needs http:// or the installed app, not a local file';
    if (navigator.serviceWorker.controller) return 'Ready — every page works with the network off';
    return navigator.onLine === false
      ? 'Offline, but the cache has not finished installing yet'
      : 'Installing the cache — reopen once to finish';
  }

  /** The printable kundli document, built once and reused by Export and Preview. */
  function kundliHtml() {
    const c = safeChart();
    let panchang = null;
    try {
      panchang = E.panchangForDate((state.profile.birthDateTime || '').slice(0, 10),
        state.profile.latitude, state.profile.longitude, state.profile.utcOffsetMinutes, state.profile.ayanamsa);
    } catch (err) { panchang = null; }
    return REP.kundliDocument({
      profile: state.profile, chart: c, panchang,
      yogas: yogaData(c), ashtakavarga: balaData(c), vargas: G,
      dasha: dashaData().vimsottari, sensitivity: sensitivityData(),
      shadbala: shadbalaData(c), vimshopaka: vimshopakaData(c),
      kp: kpData(c), udu: uduData(c), gochar: gocharNow(c), yogini: dashaData().yogini
    });
  }
  function kundliSlug() {
    return String(state.profile.name || 'kundli').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kundli';
  }
  function downloadBlob(blob, filename) {
    if (typeof URL.createObjectURL !== 'function') { toast('Download is not supported in this browser'); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /** Render the current chart (style/varga/degrees as shown) to a PNG image. */
  function downloadChartImage() {
    try {
      const dsp = displayChart(safeChart());
      let svg = chartSvg(dsp.view, { interactive: false });
      const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
      if (!m) throw new Error('chart geometry');
      const scale = 3, w = Math.round(Number(m[1]) * scale), h = Math.round(Number(m[2]) * scale);
      svg = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `);
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('canvas');
          ctx.fillStyle = '#F3E3C3'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          if (canvas.toBlob) canvas.toBlob(blob => {
            if (!blob) { toast('Could not render the chart image'); return; }
            const fname = `satya-chart-${kundliSlug()}-${(state.profile.birthDateTime || '').slice(0, 10)}-${state.varga || 'D1'}.png`;
            let file = null;
            try { file = new File([blob], fname, { type: 'image/png' }); } catch (err) { file = null; }
            if (file && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
              navigator.share({ files: [file], title: 'Satya kundli' })
                .then(() => toast('Chart image shared'))
                .catch(err => { if (!(err && err.name === 'AbortError')) { downloadBlob(blob, fname); toast('Chart image downloaded'); } });
            } else {
              downloadBlob(blob, fname);
              toast('Chart image downloaded');
            }
          }, 'image/png');
          else toast('Image export is not supported in this browser');
        } catch (err) { toast('Could not render the chart image'); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast('Could not render the chart image'); };
      img.src = url;
    } catch (err) { toast('Could not render the chart image'); }
  }
  /** Shareable daily briefing as text (Web Share when available, else clipboard). */
  function shareBriefing() {
    const c = safeChart();
    const d = dailyData(c);
    if (!d) { toast('Briefing is not available'); return; }
    const lines = [
      `सत्य Satya · ${d.date}`,
      `${d.greeting}, ${d.name} — ${d.place}`,
      `Moon: ${d.moonPhase.phase} (${d.moonPhase.illumination}% lit) · Next new ${d.nextNew ? d.nextNew.date : '—'} · Next full ${d.nextFull ? d.nextFull.date : '—'}`,
      `Tara Bala: ${d.tara.name} (${d.tara.todayNakshatra} from janma ${d.tara.janmaNakshatra})`,
      `Dasha: ${d.dasha.maha} › ${d.dasha.antara}`,
      `Numbers: janma ${d.numbers.janma.display} · day ${d.numbers.day ? d.numbers.day.display : '—'} · combined ${d.numbers.combined ? d.numbers.combined.display : '—'}`,
      `Hash ${d.determinismHash} · No meter, no ads, no fear — computed on this device.`
    ];
    const text = lines.join('\n');
    if (navigator.share) {
      navigator.share({ title: 'Satya daily briefing', text }).catch(() => copyText(text, 'Briefing copied'));
    } else {
      copyText(text, 'Briefing copied');
    }
  }

  /** Beautiful share card PNG: maroon/gold frame, chart, key facts, hash. */
  function downloadShareCard() {
    try {
      const c = safeChart();
      const dsp = displayChart(c);
      let svg = chartSvg(dsp.view, { interactive: false });
      const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
      if (!m) throw new Error('chart geometry');
      const scale = 2, cw = Math.round(Number(m[1]) * scale), ch = Math.round(Number(m[2]) * scale);
      svg = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" `);
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = () => {
        try {
          const W = 1080, H = 1350;
          const canvas = document.createElement('canvas');
          canvas.width = W; canvas.height = H;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('canvas');
          const grad = ctx.createLinearGradient(0, 0, 0, H);
          grad.addColorStop(0, '#3A1119'); grad.addColorStop(1, '#17060A');
          ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = 'rgba(228,176,74,.6)'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, W - 48, H - 48);
          ctx.strokeStyle = 'rgba(228,176,74,.25)'; ctx.lineWidth = 1; ctx.strokeRect(36, 36, W - 72, H - 72);
          ctx.fillStyle = '#F6CE78'; ctx.textAlign = 'center';
          ctx.font = '700 54px Georgia, serif';
          ctx.fillText('सत्य SATYA', W / 2, 110);
          ctx.font = '28px Georgia, serif'; ctx.fillStyle = '#C9A98F';
          ctx.fillText('Kundli that keeps its receipts', W / 2, 152);
          ctx.fillStyle = '#F3E3C3';
          const chartW = 760, chartH = Math.round(chartW * ch / cw);
          ctx.fillRect((W - chartW) / 2 - 14, 190, chartW + 28, chartH + 28);
          ctx.drawImage(img, (W - chartW) / 2, 204, chartW, chartH);
          URL.revokeObjectURL(url);
          ctx.fillStyle = '#F7EBDA'; ctx.font = '700 44px Georgia, serif';
          ctx.fillText(String(state.profile.name || 'Satya'), W / 2, 190 + chartH + 80);
          ctx.font = '30px Georgia, serif'; ctx.fillStyle = '#C9A98F';
          ctx.fillText(`${c.ascendantSignName} Lagna · ${c.byName.Moon.signName} Moon · ${c.moonNakshatra.name}`, W / 2, 190 + chartH + 126);
          ctx.font = '26px Georgia, serif';
          ctx.fillText(`${(state.profile.birthDateTime || '').slice(0, 10)} · ${esc(state.profile.place || '')}`, W / 2, 190 + chartH + 168);
          ctx.fillStyle = '#E4B04A'; ctx.font = '24px monospace';
          ctx.fillText(`Hash ${DAILY.hash(String(state.profile.name) + c.ascendantSign + c.byName.Moon.sign)} · ${c.ayanamsaSystem} ${c.ayanamsa.toFixed(2)}°`, W / 2, H - 110);
          ctx.fillStyle = '#C9A98F'; ctx.font = '24px Georgia, serif';
          ctx.fillText('No meter · No wallet · No ads · No fear', W / 2, H - 70);
          if (canvas.toBlob) canvas.toBlob(blob => {
            if (!blob) { toast('Could not render the share card'); return; }
            if (navigator.share && navigator.canShare) {
              try {
                const file = new File([blob], `satya-${kundliSlug()}.png`, { type: 'image/png' });
                if (navigator.canShare({ files: [file] })) {
                  navigator.share({ files: [file], title: 'Satya kundli' }).catch(() => downloadBlob(blob, `satya-share-${kundliSlug()}.png`));
                  return;
                }
              } catch (err) { /* fall through to download */ }
            }
            downloadBlob(blob, `satya-share-${kundliSlug()}.png`);
            toast('Share card downloaded');
          }, 'image/png');
          else toast('Image export is not supported in this browser');
        } catch (err) { toast('Could not render the share card'); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast('Could not render the share card'); };
      img.src = url;
    } catch (err) { toast('Could not render the share card'); }
  }

  /** Fill the profile form from the device location (coordinates only — no network). */
  function useMyLocation() {
    if (!navigator.geolocation) { toast('Location is not available in this browser'); return; }
    toast('Asking for location…');
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = Math.round(pos.coords.latitude * 10000) / 10000;
      const lon = Math.round(pos.coords.longitude * 10000) / 10000;
      const latEl = document.getElementById('lat');
      const lonEl = document.getElementById('lon');
      if (latEl) latEl.value = lat;
      if (lonEl) lonEl.value = lon;
      // Coordinates do not identify a time zone offline. Do not silently keep
      // the previous city's zone: that could overwrite the typed offset on save.
      const zoneEl = document.getElementById('zoneId');
      if (zoneEl) zoneEl.value = '';
      const autoDst = document.querySelector('#profileForm [name="autoDst"]');
      if (autoDst) autoDst.checked = false;
      const placeSelect = document.getElementById('placeSelect');
      if (placeSelect) placeSelect.value = '__custom';
      // offset from the device timezone at the chosen birth date, as a starting
      // point only; the user can correct it for the actual birthplace
      try {
        const dateInput = document.querySelector('#profileForm [name="date"]');
        const timeInput = document.querySelector('#profileForm [name="time"]');
        const when = `${(dateInput && dateInput.value) || '2000-01-01'}T${(timeInput && timeInput.value) || '12:00'}`;
        const d = new Date(when);
        const off = -d.getTimezoneOffset();
        const tzEl = document.getElementById('tz');
        if (tzEl) tzEl.value = off;
        const hint = document.getElementById('tzHint');
        if (hint) hint.textContent = `Coordinates ${lat}, ${lon} · device offset ${off} min for ${when}. Name the place and check the offset for its birth date.`;
      } catch (err) {
        const hint = document.getElementById('tzHint');
        if (hint) hint.textContent = `Coordinates ${lat}, ${lon}. Name the place and check the UTC offset for its birth date.`;
      }
      toast('Location filled — name the place and check the UTC offset');
    }, () => toast('Location was not shared — enter coordinates manually'), { timeout: 8000 });
  }

  function refreshInstallButtons() {
    document.querySelectorAll('[data-action="install-app"]').forEach(b => {
      b.style.display = deferredInstall ? '' : 'none';
    });
  }

  /* ---------------- Listen (on-device voice) & share ----------------
   * Reading aloud uses the browser's built-in speech synthesis: no audio
   * leaves the device, no voice is rented by the minute — the exact
   * opposite of a paid "talk to an astrologer" call, for the text Satya
   * already computed deterministically. Where the platform has no voice,
   * the button says so instead of silently doing nothing. */
  const SPEECH_LANGS = { en: 'en-IN', hi: 'hi-IN', od: 'or-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN' };
  function speakText(text) {
    const clean = String(text || '')
      .replace(/℞/g, 'retrograde').replace(/→/g, ' to ').replace(/[·•]/g, ', ')
      .replace(/\s+/g, ' ').trim();
    if (!clean) { toast('Nothing to read yet — generate a reading first'); return; }
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance !== 'function') {
      toast('No on-device voice in this browser — speech is unsupported here, the text is all on screen');
      return;
    }
    if (state.speaking) { window.speechSynthesis.cancel(); state.speaking = false; toast('Stopped'); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean.slice(0, 4000));
    u.lang = SPEECH_LANGS[I18N.current()] || 'en-IN';
    u.rate = 1;
    u.onend = () => { state.speaking = false; };
    u.onerror = () => { state.speaking = false; };
    state.speaking = true;
    window.speechSynthesis.speak(u);
    toast('Reading aloud on this device — tap Listen again to stop');
  }

  /** Share text via the platform sheet when there is one; copy otherwise. A cancelled share sheet is not an error. */
  function shareText(text, title) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      navigator.share({ title: title || 'Satya', text }).catch(err => {
        if (err && err.name === 'AbortError') return;
        copyText(text, 'Chart receipt copied');
      });
      return;
    }
    copyText(text, 'Chart receipt copied');
  }

  /* ---------------- Find anything (Ctrl+K) ----------------
   * The More tab is a reference shelf of fifteen sections; scrolling to
   * "Sade Sati" inside it is a chore no incumbent solves either. This is a
   * plain index over destinations that already exist — every hit lands on
   * a computed screen, never on an ad or an unlock wall. */
  const SEARCH_INDEX = [
    { title: 'Chart at a glance — 30-second summary', hint: 'Today · Lagna lord, dasha, strongest graha', tab: 'today', target: 'today-glance', q: 'glance summary at a glance lagna lord moon strongest graha shadbala yogas doshas dasha running sade sati one card who am i' },
    { title: 'Daily briefing — tara bala, numbers & check-in', hint: 'Today · daily computed brief', tab: 'today', target: 'today-daily-glance', q: 'daily briefing tara bala numbers check in journal moon phase next contacts' },
    { title: 'Right now — hora, choghadiya & kaal windows', hint: 'Today · this minute at your place', tab: 'today', target: 'today-live', q: 'right now hora choghadiya rahu kaal abhijit yamaganda gulika this minute windows next good time shubh amrit' },
    { title: 'My Big Three — Sun, Moon, Rising (both zodiacs)', hint: 'Today · sidereal + tropical with the ayanamsa gap printed', tab: 'today', target: 'today-bigthree', q: 'big three sun moon rising lagna sign western tropical sidereal ayanamsa both zodiacs scorpio' },
    { title: 'Your day, planned — begin windows today', hint: 'Today · choghadiya timeline, Rahu Kaal downgrade, calendar export', tab: 'today', target: 'today-plan', q: 'day plan planned windows begin favouring shubh amrit labh choghadiya timeline today when start ics calendar export' },
    { title: 'Moon today — exact contacts with your chart', hint: 'Today · clock times, bisected to the second', tab: 'today', target: 'today-moon', q: 'moon today contacts exact conjunct opposite square trine sextile natal sun moon lagna clock time ingress enters sign' },
    { title: 'Share card — kundli card image', hint: 'Chart · designed card to download', action: 'share-card', q: 'share card kundli card image png download picture send whatsapp status' },
    { title: "Today's panchang & Rahu Kaal", hint: 'Today', tab: 'today', target: 'today-panchang', q: 'panchang rahu kaal tithi sunrise sunset daily today durmuhurta bhadra varjyam amrit' },
    { title: 'Durmuhurta, Bhadra & Varjyam — what to avoid today', hint: 'Today · computed from this sunrise', tab: 'today', target: 'today-panchang', q: 'durmuhurta bhadra vishti varjyam varjya amrit kaal avoid inauspicious window beginning muhurta today thyajyam' },
    { title: 'Where the muhurta tables disagree', hint: 'More · avoid / prefer, with both recensions', tab: 'more', target: 'more-panchang', q: 'durmuhurta recension muhurta chintamani narada purana disagreement table source vishti bhadra varjyam ghatika mula uttara bhadrapada' },
    { title: 'The sky right now', hint: 'Today · live transit positions', tab: 'today', target: 'today-sky', q: 'sky now transit graha gochar live positions planets' },
    { title: 'Transit bindus — Ashtakavarga gochara', hint: 'Today · your bindus scoring today\'s sky', tab: 'today', target: 'today-avgochar', q: 'ashtakavarga gochara transit bindus sav bav daily strength gochar bala today favourable unfavourable four' },
    { title: 'Upagrahas — the eleven shadow points', hint: 'Chart · Gulika, Mandi, Dhuma & co. with the part table', tab: 'chart', target: 'chart-upagrahas', q: 'upagraha shadow planet gulika mandi dhuma vyatipata parivesha indrachapa upaketu kaala mrityu arthaprahara yamaghantaka invisible sub planets bphs' },
    { title: 'Special lagnas — Bhava, Hora, Ghati, Indu, Chandra', hint: 'Chart · BPHS ch. 5 with the working printed', tab: 'chart', target: 'chart-special-lagna', q: 'special lagna bhava hora ghati indu chandra wealth ascendant dhana jaimini bphs kalas moon chart' },
    { title: 'What changed since yesterday', hint: 'Today', tab: 'today', target: 'today-changed', q: 'changed yesterday sign retrograde flip news' },
    { title: 'Transit flags (Sade Sati & co.)', hint: 'Today · rule-named', tab: 'today', target: 'today-flags', q: 'sade sati flags transit classical kantaka jupiter gochar rules' },
    { title: 'Rashifal — all twelve Moon signs', hint: 'Today · Phaladeepika table', tab: 'today', target: 'today-rashifal', q: 'rashifal daily horoscope moon sign rashi twelve signs favourable' },
    { title: 'Day planner — the whole day, hour by hour', hint: 'Today · good-to-begin & avoid windows at your place', tab: 'today', target: 'today-planner', q: 'day planner hour by hour today good time to begin avoid windows rahu kaal when shubh amrit labh yog schedule timing' },
    { title: 'Next 30 days, dated — plus calendar export', hint: 'Today · contacts, Moon ingresses, stations, dasha changes, festivals, grahan', tab: 'today', target: 'today-outlook', q: 'next 30 days month outlook monthly horoscope when dates calendar ics add to calendar moon enters retrograde station mercury turns dasha changes festivals this month upcoming' },
    { title: 'Your sign today — rashifal without a birth form', hint: 'Today · pick Moon sign or Sun sign, pinned on this device', tab: 'today', target: 'today-rashifal', q: 'my sign today rashifal no birth details sun sign moon sign birthday pick sign zodiac sign horoscope today fourfold' },
    { title: 'Panchang calendar (month view)', hint: 'Today', tab: 'today', target: 'today-calendar', q: 'calendar month grid panchang festivals tithi nakshatra day' },
    { title: 'Next exact dates', hint: 'Today · next 2 months', tab: 'today', target: 'today-next', q: 'next dates contacts upcoming exact when antardasha' },
    { title: 'Next eclipse (grahan) & sutak', hint: 'Today · computed for where you are', tab: 'today', target: 'today-grahan', q: 'grahan eclipse next solar lunar surya chandra sutak sparsha moksha visible' },
    { title: 'Sky at any moment', hint: 'Today · time explorer', tab: 'today', target: 'today-sky-explorer', q: 'sky at moment time travel date past future transit then' },
    { title: 'Birth chart D1', hint: 'Chart', tab: 'chart', q: 'kundli chart d1 rashi lagna birth north south east wheel' },
    { title: 'Navamsa D9', hint: 'Chart · divisional', tab: 'chart', varga: 'D9', q: 'navamsa d9 divisional spouse soul chart' },
    { title: 'Career chart D10', hint: 'Chart · divisional', tab: 'chart', varga: 'D10', q: 'career d10 dasamsa karma profession chart' },
    { title: 'All sixteen divisional charts (D1–D60)', hint: 'Chart · Shodashavarga', tab: 'chart', q: 'vargas divisional charts all shodashavarga d2 d3 d4 d7 d12 d16 d20 d24 d27 d30 d40 d45 d60' },
    { title: 'Numerology', hint: 'Chart · numbers with working', tab: 'chart', target: 'chart-numerology', q: 'numerology number name janma bhagya destiny lucky number' },
    { title: 'Name syllable (janma-akshara) — check a name', hint: 'Chart · your birth-Moon pada syllable + all 108', tab: 'chart', target: 'chart-namakshara', q: 'name syllable janma akshara baby name namkaran spelling pada check name rashi from name moon sign first letter naam akshar pada syllables' },
    { title: 'Rashifal outlook — this week & the next 30 days', hint: 'Today · per-sign counts, sign changes', tab: 'today', target: 'today-rashifal-outlook', q: 'rashifal weekly monthly outlook next 30 days week ahead favourable count sign changes ingress moon sign table' },
    { title: 'Yogas & doshas', hint: 'Chart · cited rules', tab: 'chart', target: 'chart-yogas', q: 'yoga dosha manglik kaal sarp gajakesari formed rules' },
    { title: 'Sidereal wheel chart', hint: 'Chart · style', tab: 'chart', style: 'wheel', q: 'wheel round chart style zodiac circle aspects chords western' },
    { title: 'South Indian chart', hint: 'Chart · style', tab: 'chart', style: 'south', q: 'south indian chart style tamil telugu malayalam layout' },
    { title: 'East Indian chart', hint: 'Chart · style', tab: 'chart', style: 'east', q: 'east indian bengali odia chart style layout' },
    { title: 'Match kundli (Ashtakoota, 36 gunas)', hint: 'Match', tab: 'match', q: 'match kundli milan ashtakoota guna compatibility marriage partner manglik' },
    { title: 'Marriage muhurta', hint: 'Match · real windows', tab: 'match', target: 'match-vivaha', q: 'marriage muhurta wedding shubh vivaha dates lagna benefic' },
    { title: 'Relationship overlay & composite', hint: 'Match · synastry', tab: 'match', q: 'synastry overlay composite davison relationship two charts cross aspects' },
    { title: 'Ask your chart (reading)', hint: 'Ask · evidence-backed', tab: 'ask', q: 'ask anything question reading career marriage finance home mind education exam children baby travel visa abroad purpose meditation legal court dispute siblings brother sister future prediction' },
    { title: 'Prashna — chart of this moment', hint: 'Ask · no birth time needed', tab: 'ask', q: 'prashna horary question moment unknown birth time cast now' },
    { title: 'Ask with a date — “career growth in August 2027”', hint: 'Ask · your words, computed', tab: 'ask', q: 'ask question typed date window month year parse career marriage finance travel relocation education studies children house tenth 10th seventh 7th house dated evidence' },
    { title: 'Honest refusals — medical, legal, guaranteed returns', hint: 'Ask · what a chart cannot answer', tab: 'ask', q: 'refuse refusal medical cancer diagnosis doctor death legal court lawsuit lawyer lottery investment stock guaranteed returns' },
    { title: 'Prediction Ledger & your accuracy', hint: 'Ledger', tab: 'ledger', q: 'ledger predictions accuracy scorecard track record claims happened outcome' },
    { title: 'Define the test for a claim', hint: 'Ledger · make it falsifiable', tab: 'ledger', target: 'ledger-criteria', q: 'falsifiable test criterion check date observable outcome define proof hindsight' },
    { title: 'Reading Audit — check another app’s reading', hint: 'Audit', tab: 'audit', q: 'audit check other app reading fake manipulation fear remedy astrologer genuine' },
    { title: 'Dasha — five levels, Yogini, KP chain', hint: 'More · timing', tab: 'more', target: 'more-dasha', q: 'dasha vimshottari five levels mahadasha antardasha yogini timing period when lords timeline drawn life' },
    { title: 'KP sub-lords & significators', hint: 'More', tab: 'more', target: 'more-kp', q: 'kp krishnamurti sub lord significators ruling planets star lord cusp' },
    { title: 'Shadbala — six-fold strength', hint: 'More', tab: 'more', target: 'more-shadbala', q: 'shadbala strength sixfold rupas bala planets strong weak' },
    { title: 'Vimshopaka — twenty-point strength', hint: 'More', tab: 'more', target: 'more-vimshopaka', q: 'vimshopaka twenty point varga strength satya' },
    { title: 'Udu dashas — Ashtottari & Shodashottari', hint: 'More', tab: 'more', target: 'more-udu', q: 'udu ashtottari shodashottari conditional dasha nakshatra' },
    { title: 'Transits, Sade Sati windows & Varshphal', hint: 'More', tab: 'more', target: 'more-gochar', q: 'gochar transit sade sati windows saturn jupiter varshphal annual chart muntha' },
    { title: 'Year ahead — the next 12 months, dated', hint: 'More · exact contacts + calendar export', tab: 'more', target: 'more-year', q: 'year ahead 12 months dated contacts ingresses calendar ics forecast when' },
    { title: 'When desk — personal muhurta windows', hint: 'More · ranked windows, with every refused day and why', tab: 'more', target: 'more-when', q: 'when desk muhurta auspicious dates windows personal tara bala janma dasha electional timing marriage travel business griha pravesh property vehicle naming surgery interview refused rejected screens' },
    { title: 'Life returns — Saturn, Jupiter & Rahu return dates', hint: 'More · exact-degree returns with your age at each', tab: 'more', target: 'more-returns', q: 'saturn return jupiter return rahu return life returns milestone age 29 12 18 when is my return my age degree birth' },
    { title: 'Muhurat finder', hint: 'More · search', tab: 'more', target: 'more-muhurat', q: 'muhurat finder shubh days search occasions travel purchase griha naamkaran' },
{ title: 'Muhurat finder', hint: 'More · search', tab: 'more', target: 'more-muhurat', q: 'muhurat finder shubh days search occasions travel purchase griha naamkaran namkaran baby naming annaprashan mundan first haircut first food upanayana thread ceremony' },
    { title: 'Festival calendar (computed)', hint: 'More', tab: 'more', target: 'more-festivals', q: 'festivals calendar dates computed diwali holi ram navami year' },
    { title: 'Eclipses — every grahan for two years', hint: 'More · local contacts, sutak, your chart', tab: 'more', target: 'more-grahan', q: 'grahan eclipses solar lunar total annular partial penumbral hybrid ring of fire blood moon sutak contacts visible two years' },
    { title: 'Full panchang — Choghadiya, Hora, Abhijit', hint: 'More', tab: 'more', target: 'more-panchang', q: 'panchang full choghadiya hora abhijit gulika yamaganda day night timings' },
    { title: 'Birth-time certainty & sensitivity', hint: 'More · honesty about time', tab: 'more', target: 'more-certainty', q: 'birth time unknown certainty sensitivity lagna window minutes flips provisional rectification' },
    { title: 'Language / interface language', hint: 'More', tab: 'more', target: 'more-language', q: 'language hindi odia tamil telugu bengali translate interface' },
    { title: 'Your kundlis (family)', hint: 'Saved charts on this device', action: 'manage-profiles', q: 'family kundlis multiple profiles saved people partner children switch new add delete yours' },
    { title: 'Export, backup & erase', hint: 'More · your data', tab: 'more', target: 'more-data', q: 'export pdf backup download share print report json erase privacy data delete all' },
    { title: 'Right now, measured', hint: 'Today · day arc, hora, choghadiya, Moon phase, dasha progress', tab: 'today', target: 'today-live', q: 'right now measured live day arc hora choghadiya moon phase rahu kaal active dasha progress elapsed due claims' },
    { title: 'Today, in order — your measured checklist', hint: 'Today · check-in, due claims, next good window, next contact', tab: 'today', target: 'today-order', q: 'today in order checklist sequence what to do first check-in streak due claims next good window next contact morning routine' },
    { title: 'Ask in your own words', hint: 'Ask · type the question, Satya routes it and shows its working', tab: 'ask', target: 'ask-top', topic: 'career', q: 'ask in your own words type question free text understand my question kab hoga should i change jobs routing' },
    { title: 'Share compatibility card', hint: 'Match · the 36-guna result as a picture with its hash', tab: 'match', target: 'match-top', q: 'share compatibility card match picture image download gunas whatsapp share' },
    { title: 'Birth profile', hint: 'Chart · your saved details', tab: 'chart', target: 'chart-profile', q: 'profile birth details edit name place ayanamsa certainty saved' },
    { title: 'Derived charts — one sky, five views', hint: 'Chart · harmonic · draconic · progressions · solar arc', tab: 'chart', target: 'chart-derived', q: 'derived harmonic draconic secondary progression solar arc formula views' },
    { title: 'Panchang at birth', hint: 'Chart · the day you were born', tab: 'chart', target: 'chart-birth-panchang', q: 'panchang at birth tithi nakshatra sunrise born day limbs' },
    { title: 'Selected house — lord & grahas', hint: 'Chart · tap a house to inspect', tab: 'chart', target: 'chart-house', q: 'selected house lord inspect tap occupied grahas' },
    { title: 'Graha positions — tap a graha for its receipt', hint: 'Chart · planet inspector', tab: 'chart', target: 'chart-grahas', q: 'graha positions planets degrees dignity nakshatra inspector tap receipt dispositor ruled houses aspects' },
    { title: 'Every varga Lagna in one table', hint: 'Chart · divisional quick table', tab: 'chart', target: 'chart-vargas', q: 'varga lagna table every division list shodashavarga quick' },
    { title: 'Birth-time sensitivity (±60 min)', hint: 'Chart · what flips near your stated time', tab: 'chart', target: 'chart-sensitivity', q: 'sensitivity sixty minutes lagna changes house flips stated time chart' },
    { title: "Partner's birth details", hint: 'Match · the second profile', tab: 'match', target: 'match-partner', q: 'partner details spouse second birth profile matching form' },
    { title: 'Due claims — windows passed', hint: 'Ledger · ready to resolve', tab: 'ledger', target: 'ledger-due', filter: 'due', q: 'due resolve overdue pending outcome happened windows passed waiting claims' },
    { title: 'Current place for Today', hint: 'Today · where I am now', tab: 'today', target: 'today-top', q: 'current place where i am location today here panchang place tap' },
    { title: 'Reminders — dasha change, Rahu Kaal, due claims', hint: 'Today · dated facts, on-device', tab: 'today', target: 'today-reminders', q: 'reminders alerts notifications dasha change rahu kaal due claims upcoming transit ingress' },
    { title: 'Voice input — ask by speaking', hint: 'Ask · microphone where supported', tab: 'ask', target: 'ask-top', q: 'voice input speak microphone speech ask question dictation' },
    { title: 'Sky Lab — astronomy, not astrology', hint: 'Sky Lab · Moon phase, horizon, observing times', tab: 'sky', q: 'sky lab astronomy moon phase horizon observing telescope planets above horizon moonrise moonset' },
    { title: 'Sky Atlas — the dome over your place', hint: 'Sky Lab · all-sky chart, 332 stars, constellations', tab: 'sky', target: 'sky-atlas', q: 'sky atlas all sky chart dome stars constellations planetarium star map constellation ecliptic equator zenith horizon night sky looking up' },
    { title: 'Calibration Lab — your ledger, graded', hint: 'Ledger · interval, chance test, Brier, sealed dossier', tab: 'ledger', target: 'calibration-lab', q: 'calibration lab statistics wilson interval confidence binomial p value chance brier score log loss sample size evidence dossier seal sha256 verify tamper integrity calibration curve' },
    { title: 'Sky Dome — the sky above you', hint: 'Sky · horizon map with natal house cusps', tab: 'sky', target: 'sky-dome', q: 'sky dome planetarium horizon map stars ecliptic above azimuth altitude natal cusps visualization' },
    { title: 'Evidence Lab & Sky Witness', hint: 'Ledger · Wilson intervals, calibrated rules, independent date check', tab: 'ledger', target: 'ledger-evidence', q: 'evidence lab sky witness wilson confidence interval bayesian calibration accuracy reliability verify date contact almanac independent check' },
    { title: 'Precision receipt — measured arcseconds', hint: 'More · two independent ephemerides', tab: 'more', target: 'more-precision', q: 'precision accuracy arcsecond measured crosscheck independent astronomy engine ephemeris error delta hash' },

  ];

  function renderSearchResults(query) {
    const host = document.getElementById('searchResults');
    if (!host) return;
    const terms = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits = terms.length
      ? SEARCH_INDEX.filter(e => terms.every(t => (e.title + ' ' + e.hint + ' ' + e.q).toLowerCase().includes(t)))
      : SEARCH_INDEX.slice(0, 14);
    host.innerHTML = hits.length ? `<div class="stack">${hits.map(e => {
      const attrs = e.action
        ? `data-action="${esc(e.action)}"`
        : `data-action="goto" data-tab="${esc(e.tab || 'today')}"${e.target ? ` data-target="${esc(e.target)}" data-focus="${esc(e.target)}"` : ''}${e.filter ? ` data-filter="${esc(e.filter)}"` : ''}${e.varga ? ` data-varga="${esc(e.varga)}"` : ''}${e.style ? ` data-style="${esc(e.style)}"` : ''}${e.topic ? ` data-topic="${esc(e.topic)}"` : ''}`;
      return `<button class="btn block search-hit" type="button" ${attrs}><span><strong>${esc(e.title)}</strong><br><span class="tiny muted">${esc(e.hint)}</span></span><span aria-hidden="true">→</span></button>`;
    }).join('')}</div>`
      : `<p class="small muted">Nothing matches “${esc(query)}”. Try a tool (“panchang”), a chart (“d9”), or a worry (“sade sati”).</p>`;
  }

  function searchSheet() {
    openSheet(`
      <div class="sheet-head"><h2>Find anything</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <label class="field"><span>Search every tool, chart and report in Satya</span><input id="searchInput" type="search" placeholder="Try “sade sati”, “d9”, “muhurat”, “export”…" autocomplete="off"></label>
      <div class="row" style="gap:8px;margin-top:6px">
        <button class="btn sm ghost" type="button" data-action="dictate-search"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-mic"></use></svg> Speak it</button>
        <span class="tiny muted">Uses the browser's speech engine — Satya records nothing.</span>
      </div>
      <div id="searchResults" style="margin-top:10px"></div>
      <p class="tiny muted" style="margin-top:10px">Every result is a real computed screen already in this app — no ads, no unlock wall. Press Ctrl+K anywhere to open this.</p>
    `);
    renderSearchResults('');
  }

  /* ---------------- Planet inspector: one graha, full receipt ---------------- */
  function planetSheet(name) {
    const c = safeChart();
    const pl = c.byName[name];
    if (!pl) { toast('That graha is not in this chart'); return; }
    const sun = c.byName.Sun;
    const sepSun = name === 'Sun' || !sun ? null
      : Math.round(Math.abs((((pl.longitude - sun.longitude) % 360) + 540) % 360 - 180) * 100) / 100;
    const signLord = E.SIGNS[pl.sign].lord;
    const signLordPl = c.byName[signLord];
    const houseLord = c.houses[pl.house - 1].lord;
    const houseLordPl = c.byName[houseLord];
    const owns = c.houses.filter(h => h.lord === name)
      .map(h => `H${h.house} ${h.signName}`);
    const nak = pl.nakshatra || E.nakshatraFor(pl.longitude);
    const kp = DSH.kpChain(pl.longitude);
    const measured = (PR.compare(c).rows || []).find(x => x.name === name) || null;

    // Whole-sign Parashari drishti: every graha aspects the 7th from itself;
    // Mars adds the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th.
    const aspectOffsets = g => {
      const set = [7];
      if (g === 'Mars') set.push(4, 8);
      if (g === 'Jupiter') set.push(5, 9);
      if (g === 'Saturn') set.push(3, 10);
      return set;
    };
    const houseOffset = (from, to) => ((to - from + 12) % 12) + 1;
    const conjunctions = c.planets.filter(q => q.name !== name && q.house === pl.house)
      .map(q => q.name);
    const thrown = c.planets
      .filter(q => q.name !== name && q.house !== pl.house && aspectOffsets(name).includes(houseOffset(pl.house, q.house)))
      .map(q => `${q.name} (H${q.house}, ${houseOffset(pl.house, q.house)}th from here)`);
    const received = c.planets
      .filter(q => q.name !== name && q.house !== pl.house && aspectOffsets(q.name).includes(houseOffset(q.house, pl.house)))
      .map(q => `${q.name} (H${q.house})`);

    let shad = null;
    let vim = null;
    try { const sb = shadbalaData(c); shad = (sb.ranked || []).find(p => p.name === name) || null; } catch (err) { shad = null; }
    try { const vv = vimshopakaData(c); vim = (vv.ranked || []).find(p => p.name === name) || null; } catch (err) { vim = null; }

    const row = (k, v) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v tiny" style="text-align:right;max-width:62%">${v}</span></div>`;
    openSheet(`<div class="sheet-head"><h2>${esc(DEVA[name] || '')} ${esc(name)}</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <div class="row wrap" style="margin-bottom:8px">
        <span class="pill gold">${esc(pl.signName)} · H${pl.house}</span>
        <span class="pill">${esc(pl.dignity || '—')}</span>
        ${pl.retrograde ? '<span class="pill danger">℞ retrograde</span>' : '<span class="pill teal">direct</span>'}
      </div>
      ${row('Position', `${esc(pl.signName)} ${esc(pl.formattedDegree)} · ${esc((Math.round(pl.longitude * 100) / 100).toFixed(2))}° absolute`)}
      ${measured ? row('Measured cross-check', `${esc(measured.deltaArcsec.toFixed(2))}″ from an independent VSOP87/ELP engine on this device`) : ''}
      ${row('House & lord', `House ${pl.house} (${esc(c.houses[pl.house - 1].signName)}) · lord ${esc(DEVA[houseLord] || '')} ${esc(houseLord)}${houseLordPl ? ` in ${esc(houseLordPl.signName)}, H${houseLordPl.house}` : ''}`)}
      ${row('Sign lord (dispositor)', `${esc(DEVA[signLord] || '')} ${esc(signLord)}${signLordPl ? ` in ${esc(signLordPl.signName)}, H${signLordPl.house}` : ''}`)}
      ${row('Rules', owns.length ? esc(owns.join(' · ')) : 'Rahu/Ketu rule no sign in this scheme')}
      ${row('Nakshatra', `${esc(nak.name)} pada ${esc(nak.pada)} · lord ${esc(nak.lord)}`)}
      ${row('Navamsa (D9)', `${esc(E.SIGNS[pl.d9Sign].name)}${pl.d9Sign === pl.sign ? ' · vargottama (same sign in D1 and D9)' : ''}`)}
      ${row('KP chain', esc(kp.path))}
      ${sepSun != null ? row('Distance from the Sun', `${esc(sepSun)}°${name === 'Mercury' && sepSun < 14 ? ' · inside the 14° range Satya treats as combust for Mercury' : ''}`) : ''}
      ${row('With it in H' + pl.house, conjunctions.length ? esc(conjunctions.join(', ')) : 'Nothing — it stands alone in this house')}
      ${row('Aspects it throws (whole-sign)', thrown.length ? esc(thrown.join(' · ')) : 'No other graha in its 7th/special-aspect houses')}
      ${row('Aspected by', received.length ? esc(received.join(' · ')) : 'No graha aspects this house')}
      ${shad ? row('Shadbala', `${esc(shad.rupas.toFixed(2))} rupas · ${esc(shad.ratio.toFixed(2))}× its minimum · rank ${esc(shad.rank)} of 7`) : ''}
      ${vim ? row('Vimshopaka (16-varga)', `${esc(vim.schemes.shodashavarga.score.toFixed(2))} / 20 · ${esc(vim.schemes.shodashavarga.grade.label)} · rank ${esc(vim.rank)} of 7`) : ''}
      <p class="tiny muted" style="margin-top:9px">Placements are computed from your birth profile in the ${esc(c.ayanamsaSystem || state.profile.ayanamsa)} ayanamsa; aspects are whole-sign Parashari drishti. This sheet prints the geometry — what it means is interpretation, and Satya will not sell you the meaning by the minute.</p>`);
  }

  function shortcutsSheet() {
    openSheet(`<div class="sheet-head"><h2>Keyboard shortcuts</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <div class="stack">
        ${[['/ or Ctrl+K', 'Find anything — search every tool and chart'], ['1', 'Today'], ['2', 'Chart'], ['3', 'Match'], ['4', 'Ask'], ['5', 'Ledger'], ['6', 'Audit'], ['7', 'Sky Lab'], ['8', 'More'], ['← →', 'Walk the tab bar (when a tab is focused)'], ['Enter / Space', 'Select the focused chart house'], ['?', 'This list'], ['Esc', 'Close dialogues/sheets']].map(([k, v]) => `<div class="kv"><span class="k"><code>${esc(k)}</code></span><span class="v">${esc(v)}</span></div>`).join('')}
        <p class="tiny muted">Number keys never fire while you are typing in a field.</p>
      </div>`);
  }

  /* ---------------- Share card image ---------------- */
  function shareCardSvgText() {
    const c = safeChart();
    const dr = GL.dashaRunning(c, Date.now());
    let strongest = '';
    try { const s = shadbalaData(c); if (s && s.strongest) strongest = `${s.strongest.name} (${Math.round(s.strongest.total)} rupas)`; } catch (err) { strongest = ''; }
    const p = state.profile;
    return SHC.cardSvg(c, {
      name: p.name,
      birthLine: `${(p.birthDateTime || '').slice(0, 10)} · ${(p.birthDateTime || '').slice(11, 16)}`,
      place: p.place || '',
      dashaPath: dr ? `${dr.maha} / ${dr.antara}` : '',
      dashaTo: dr ? new Date(dr.antaraEnd).toISOString().slice(0, 10) : '',
      strongest,
      ayanamsa: p.ayanamsa
    });
  }

  function shareCardSheet() {
    openSheet(`<div class="sheet-head"><h2>Share your kundli card</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
      <p class="tiny muted" style="margin-bottom:10px">One designed card, drawn from this exact chart — Lagna, Moon, all nine grahas, the running dasha and its receipt hash. Download it as a picture and share it anywhere.</p>
      <div class="share-preview">${shareCardSvgText()}</div>
      <div class="row wrap" style="margin-top:11px">
        <button class="btn primary grow" data-action="share-card-download">Download card image</button>
        <button class="btn" data-action="share-chart-card">Download chart layout card</button>
        <button class="btn" data-action="close-sheet">Close</button>
      </div>`);
  }

  /** Rasterise any of our SVG strings (chart, share card) to a PNG download. */
  function downloadSvgPng(svgText, filename, bg) {
    const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svgText);
    if (!m) { toast('Could not render the image'); return; }
    const scale = 2, w = Math.round(Number(m[1]) * scale), h = Math.round(Number(m[2]) * scale);
    let svg = svgText;
    if (!/xmlns=/.test(svg)) svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    svg = svg.replace('<svg ', `<svg width="${w}" height="${h}" `);
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('canvas');
        ctx.fillStyle = bg || '#240A10'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        if (canvas.toBlob) canvas.toBlob(blob => {
          if (!blob) { toast('Could not render the image'); return; }
          downloadBlob(blob, filename);
          toast('Image downloaded');
        }, 'image/png');
        else toast('Image export is not supported in this browser');
      } catch (err) { toast('Could not render the image'); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Could not render the image'); };
    img.src = url;
  }


  function download(filename, text, mime) {
    const type = mime || 'application/json';
    if (window.SatyaNative && typeof window.SatyaNative.saveText === 'function') {
      window.SatyaNative.saveText(filename, text, type);
      return;
    }
    if (window.SatyaNative && typeof window.SatyaNative.saveJson === 'function' && type === 'application/json') {
      window.SatyaNative.saveJson(filename, text);
      return;
    }
    if (typeof URL.createObjectURL !== 'function') { toast('Export is not supported in this browser'); return; }
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------------- Event wiring ---------------- */
  document.addEventListener('click', ev => {
    const tab = ev.target.closest('.tab');
    if (tab) { state.tab = tab.dataset.tab; haptic(6); render(); return; }
    const el = ev.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    switch (a) {
      case 'navigate': {
        const destination = el.dataset.value;
        if (['today', 'chart', 'match', 'ask', 'ledger', 'audit', 'sky', 'more'].includes(destination)) {
          state.tab = destination;
          render();
        }
        break;
      }
      case 'edit-profile': profileSheet(); break;
      case 'manage-profiles': profilesSheet(); break;
      case 'new-profile': profileSheet({ isNew: true }); break;
      case 'edit-profile-for': profileSheet({ id: el.dataset.id }); break;
      case 'switch-profile': {
        const plainP = PROF.setActive(el.dataset.id);
        if (!plainP) { toast('That kundli no longer exists'); break; }
        activateProfile(plainP, el.dataset.id);
        closeSheet(); render();
        toast('Now showing ' + plainP.name + ' — every screen recomputed');
        break;
      }
      case 'duplicate-profile': {
        const copy = PROF.duplicate(el.dataset.id);
        toast(copy ? 'Kundli copied — edit the copy for the other person' : 'Could not copy that kundli');
        if (copy) profilesSheet();
        break;
      }
      case 'delete-profile': {
        const victim = PROF.get(el.dataset.id);
        if (!victim) { profilesSheet(); break; }
        if (!confirm('Delete ' + victim.name + "'s kundli from this device? This cannot be undone (your ledger claims are kept).")) break;
        const res = PROF.removeEntry(el.dataset.id);
        if (!res.removed) { toast(res.reason || 'Could not delete that kundli'); break; }
        if (res.wasActive && res.active) {
          activateProfile(res.active, PROF.activeId());
          closeSheet(); render();
          toast(victim.name + "'s kundli deleted — now showing " + res.active.name);
        } else {
          profilesSheet();
          toast(victim.name + "'s kundli deleted");
        }
        break;
      }
      case 'today-place-current': {
        if (!navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
          toast('Geolocation is not available in this browser — enter coordinates in your birth profile instead');
          break;
        }
        toast('Asking the browser for your current place…');
        navigator.geolocation.getCurrentPosition(pos => {
          const lat = Math.round(pos.coords.latitude * 10000) / 10000;
          const lon = Math.round(pos.coords.longitude * 10000) / 10000;
          // The device's own zone offset: the place the browser reports is
          // in the zone the browser is in, so this is the honest conversion.
          const off = -new Date().getTimezoneOffset();
          saveTodayPlace({
            label: 'Current place (' + lat.toFixed(2) + ', ' + lon.toFixed(2) + ')',
            latitude: lat, longitude: lon, utcOffsetMinutes: off,
            savedAt: new Date().toISOString()
          });
          render();
          toast('Today is now measured at your current place — coordinates stay on this device');
        }, err => {
          toast('Could not use your current place: ' + (err && err.message ? err.message : 'permission declined'));
        }, { maximumAge: 600000, timeout: 10000 });
        break;
      }
      case 'today-place-birth':
        clearTodayPlace();
        render();
        toast('Today is measured at your birth place again');
        break;
      case 'listen-today':
        speakText(state.todaySpeak || '');
        break;
      case 'voice-input': {
        const inp = document.getElementById('questionInput');
        if (inp) state.question = inp.value;
        if (state.voiceCtrl && state.voiceCtrl.active()) {
          state.voiceCtrl.stop(); state.listening = false; render();
          toast('Voice input stopped'); break;
        }
        if (!VOICE || !VOICE.supported(window)) { toast('Voice input is not available in this browser — typing still works'); break; }
        const ctrl = VOICE.createController(window, {
          lang: VOICE.langFor(I18N.current()),
          onFinal: text => {
            const ta = document.getElementById('questionInput');
            const base = ta ? ta.value : state.question;
            const next = ((base || '').replace(/\s+$/, '') + (base ? ' ' : '') + text).trim();
            state.question = next; state.listening = false;
            toast('Heard you — check the text, then generate');
            render();
          },
          onError: why => { state.listening = false; toast('Voice input failed (' + why + ') — typing still works'); render(); },
          onEnd: () => { if (state.listening) { state.listening = false; render(); } }
        });
        state.voiceCtrl = ctrl;
        if (ctrl.start()) { state.listening = true; render(); toast('Listening… ask your question'); }
        else toast('Voice input could not start in this browser — typing still works');
        break;
      }
      case 'reminder-toggle': {
        const kind = el.dataset.value;
        if (REMIND.KINDS.includes(kind)) {
          const prefs = reminderPrefs(); prefs[kind] = !prefs[kind]; saveReminderPrefs(prefs); render();
        }
        break;
      }
      case 'reminder-horizon': {
        const prefs = reminderPrefs(); prefs.horizonDays = Number(el.dataset.value); saveReminderPrefs(prefs); render();
        break;
      }
      case 'reminder-notify': {
        if (typeof Notification === 'undefined') { toast('This browser has no Notification API — the reminder list on Today still works'); break; }
        if (Notification.permission === 'granted') { toast('Notifications already on — due items fire once each'); break; }
        Notification.requestPermission().then(perm => {
          if (perm === 'granted') {
            const prefs = reminderPrefs(); prefs.notify = true; saveReminderPrefs(prefs);
            toast('Notifications on — dated facts only, once per item, nothing from a server');
            fireDueNotifications(safeChart());
          } else toast('Notifications not granted — the Today list still shows everything');
          render();
        }).catch(() => toast('Notification permission could not be requested here'));
        break;
      }
      case 'listen-reading': {
        const r = state.reading;
        if (!r) break;
        speakText(r.summary + ' ' + r.claims.map((cl, i) => 'Claim ' + (i + 1) + '. ' + cl.statement + ' Classical window, interpretive: ' + cl.window.start + ' to ' + cl.window.end + '.').join(' '));
        break;
      }
      /* ---- dictate into Find: the browser's engine, never Satya's ---- */
      case 'dictate-search': {
        if (!VOICE || !VOICE.supported(window)) { toast('Voice input needs a browser with speech recognition (Chrome or Edge) — typing works everywhere'); break; }
        if (state.searchCtrl && state.searchCtrl.active()) {
          state.searchCtrl.stop(); state.searchCtrl = null; state.voiceBusy = false;
          toast('Stopped listening'); break;
        }
        if (state.voiceBusy) { toast('Still listening — speak, or stop first'); break; }
        const ctrl = VOICE.createController(window, {
          lang: VOICE.langFor(I18N && I18N.current ? I18N.current() : 'en'),
          onFinal: text => {
            const inp = document.getElementById('searchInput');
            state.voiceBusy = false;
            if (inp) {
              inp.value = text;
              inp.dispatchEvent(new Event('input', { bubbles: true }));
            }
            renderSearchResults(text);
            toast('Heard: ' + text);
          },
          onError: why => { state.voiceBusy = false; toast('Voice input failed (' + why + ') — typing still works'); },
          onEnd: () => { state.voiceBusy = false; }
        });
        state.searchCtrl = ctrl;
        if (ctrl.start()) { state.voiceBusy = true; toast('Listening… say what you are looking for'); }
        else { state.voiceBusy = false; toast('Voice input could not start in this browser — typing still works'); }
        break;
      }
      case 'open-search': searchSheet(); break;
      case 'search-go':
      case 'goto': {
        closeSheet();
        state.tab = el.dataset.tab || state.tab;
        if (el.dataset.filter) state.ledgerFilter = el.dataset.filter;
        if (el.dataset.varga) { state.varga = el.dataset.varga; state.rotate = 1; state.selectedHouse = 1; }
        if (el.dataset.style) state.chartStyle = el.dataset.style;
        if (el.dataset.topic) { state.topic = el.dataset.topic; state.reading = null; }
        render();
        const targetId = el.dataset.target || el.dataset.focus || '';
        const target = targetId ? document.getElementById(targetId) : null;
        if (target) {
          if (target.scrollIntoView) { try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* older WebView */ } }
          if (target.focus) { try { target.focus({ preventScroll: true }); } catch (err) { /* static card */ } }
        }
        break;
      }
      case 'dismiss-welcome': markWelcomed(); render(); break;
      case 'welcome-create': markWelcomed(); dismissWelcome(); haptic(12); profileSheet(); break;
      case 'welcome-sample': markWelcomed(); dismissWelcome(); toast('Exploring the sample chart — enter your own birth details when ready'); break;
      case 'welcome-sign': {
        // the ten-second door: no birth form, land on the sign picker
        markWelcomed(); dismissWelcome();
        state.tab = 'today';
        render();
        const target = document.getElementById('today-rashifal');
        if (target) {
          if (target.scrollIntoView) { try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* older WebView */ } }
          if (target.focus) { try { target.focus({ preventScroll: true }); } catch (err) { /* static card */ } }
        }
        toast('Tap your Moon sign — or your Sun sign from your birthday');
        break;
      }
      case 'share-today': {
        const t = todayData(safeChart());
        if (!t) { toast('The sky is not computed yet'); break; }
        shareReceipt(SHARE.todayReceipt(t, state.profile), `satya-today-${t.date}.png`);
        break;
      }
      case 'share-claim': {
        const entry = L.getEntries().find(e => e.id === el.dataset.id);
        if (!entry) { toast('That claim is no longer in the ledger'); break; }
        const safeId = String(entry.id || 'claim').replace(/[^a-zA-Z0-9-]/g, '_').slice(0, 48);
        shareReceipt(SHARE.claimReceipt(entry), `satya-receipt-${safeId}.png`);
        break;
      }
      case 'open-sky': state.tab = 'sky'; render(); break;
      case 'share-bigthree': {
        const c = safeChart();
        const comp = companionData(c, todayData(c));
        if (comp && comp.bigThree) copyText(COMP.bigThreeText(comp.bigThree, state.profile.name), 'Big Three copied — paste it anywhere');
        else toast('Big Three unavailable right now');
        break;
      }
      case 'plan-ics': {
        const c = safeChart();
        const comp = companionData(c, todayData(c));
        if (comp && comp.plan) {
          download(`satya-day-plan-${comp.plan.date || 'today'}.ics`, COMP.planToICS(comp.plan, { name: state.profile.name }), 'text/calendar;charset=utf-8');
          toast('Begin windows exported to your calendar');
        } else toast('Day plan unavailable right now');
        break;
      }
      case 'lab-now': state.labAt = null; render(); break;
      case 'lab-cast': {
        const inp = document.getElementById('labAtInput');
        state.labAt = inp && inp.value ? inp.value : null;
        render();
        break;
      }
      case 'sky-layer': {
        const key = String(el.dataset.value || '');
        if (!key || !(key in state.atlasShow)) break;
        state.atlasShow[key] = !state.atlasShow[key];
        const focusSel = `[data-action="sky-layer"][data-value="${key}"]`;
        render();
        // render() rebuilds the panel, so restore the toggle's focus and
        // scroll position — otherwise a keyboard user loses their place.
        const again = document.querySelector(focusSel);
        if (again && again.focus) { try { again.focus({ preventScroll: true }); } catch (err) { /* older WebView */ } }
        break;
      }
      case 'dossier-export': {
        const entries = L.getEntries();
        if (!entries.length) { toast('Log a claim first — an empty dossier proves nothing'); break; }
        const doc = CALIB.dossier(entries);
        download(`satya-evidence-dossier-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(doc, null, 2));
        toast(`Dossier sealed · ${doc.entries.length} claims · ${doc.seal.slice(0, 8)}`);
        break;
      }
      case 'dossier-verify': {
        openSheet(`<div class="sheet-head"><h2>Verify a dossier</h2><button class="icon-btn" data-action="close-sheet">×</button></div>
          <form id="dossierForm"><label class="field"><span>Paste an exported Satya dossier</span><textarea name="json" placeholder='{"app":"Satya","type":"evidence-dossier", ...}'></textarea></label>
          <button class="btn primary block" type="submit">Check the seal</button></form>
          <p class="tiny muted" style="margin-top:8px">The seal is a SHA-256 over every claim's ID, statement, confidence, window, outcome, note and cited rule, sorted by ID. If even one character was edited after export, the check fails. Nothing is imported by verifying.</p>
          <div id="dossierResult" role="status" aria-live="polite"></div>`);
        document.getElementById('dossierForm').addEventListener('submit', e => {
          e.preventDefault();
          const out = document.getElementById('dossierResult');
          if (!out) return;
          let parsed;
          try { parsed = JSON.parse(String(new FormData(e.target).get('json'))); }
          catch (err) {
            out.innerHTML = '<div class="notice warn"><strong>Not JSON.</strong> Paste the whole file, including the curly braces.</div>';
            return;
          }
          let check;
          try { check = CALIB.verifyDossier(parsed); }
          catch (err) { out.innerHTML = '<div class="notice warn"><strong>Could not read that dossier.</strong> ' + esc(err.message) + '</div>'; return; }
          if (!check.ok) {
            out.innerHTML = `<div class="notice warn"><strong>✕ ${esc(check.reason)}</strong>
              <p class="tiny muted" style="margin-top:6px">Expected <code>${esc(String(check.expected || 'none').slice(0, 16))}…</code>, recomputed <code>${esc(String(check.actual || 'none').slice(0, 16))}…</code>.</p></div>`;
            return;
          }
          // A verified dossier is not automatically *this* device's ledger; say
          // whether the claims match what is stored here.
          const local = CALIB.seal(L.getEntries());
          const same = local === check.actual;
          const rep = parsed.report || {};
          out.innerHTML = `<div class="notice teal"><strong>✓ ${esc(check.reason)}</strong></div>
            <div class="kv"><span class="k">Seal</span><span class="v num tiny">${esc(String(check.actual).slice(0, 24))}…</span></div>
            <div class="kv"><span class="k">Generated</span><span class="v num tiny">${esc(parsed.generatedAt || 'not recorded')}</span></div>
            <div class="kv"><span class="k">Resolved claims</span><span class="v num tiny">${esc(String(rep.resolved == null ? '—' : rep.resolved))}</span></div>
            <div class="kv"><span class="k">This device</span><span class="v tiny">${same ? 'holds exactly this ledger' : 'holds a different ledger — the dossier is intact, but not from this device\'s current claims'}</span></div>`;
        });
        break;
      }
      case 'lab-export': {
        const d = labData();
        if (d) {
          const events = d.phases.concat(d.moonEvents);
          download(`satya-sky-events-${d.snapshot.local.date}.ics`, SKY.toICS(events, {
            name: 'Satya · Sky Lab'
          }), 'text/calendar;charset=utf-8');
          toast('Sky events exported');
        }
        break;
      }
      case 'dome-step': {
        const hours = Number(el.dataset.hours) || 0;
        state.labAt = hours === 0 ? null : labLocalInput(labMomentMs() + hours * 3600000);
        render();
        break;
      }
      case 'dome-overlay': state.domeOverlay = !state.domeOverlay; render(); break;
      case 'witness-verify': {
        const input = document.getElementById('witnessInput');
        state.witnessText = input ? String(input.value || '').trim() : state.witnessText;
        const c = safeChart();
        state.witnessResult = EV.verify(c, state.witnessText, {
          utcOffsetMinutes: Number(state.profile.utcOffsetMinutes) || 0
        });
        render();
        break;
      }
      case 'witness-sample':
      case 'witness-contact': {
        const c = safeChart();
        const rows = yearAheadData(c).contacts;
        const row = el.dataset.index != null ? rows[Number(el.dataset.index)] : rows[0];
        if (!row) { toast('No dated contact in the next 12 months for this chart'); break; }
        state.witnessText = `${row.graha} ${row.aspectLabel} ${row.pointLabel} on ${row.date}`;
        state.witnessResult = EV.verify(c, state.witnessText, {
          utcOffsetMinutes: Number(state.profile.utcOffsetMinutes) || 0
        });
        if (el.dataset.index != null) state.tab = 'ledger';
        render();
        break;
      }
      case 'witness-audit': {
        state.tab = 'ledger';
        const c = safeChart();
        const rows = yearAheadData(c).contacts.map(r => Object.assign({ date: r.date }, EV.crossCheck(c, r)));
        const okRows = rows.filter(r => r.ok && r.agreesWithinSecond);
        state.witnessResult = {
          kind: 'audit', total: rows.length, agreed: okRows.length,
          failed: rows.length - okRows.length,
          maxDeltaMs: rows.reduce((m, r) => Math.max(m, r.deltaMilliseconds || 0), 0),
          rows,
          hash: EV.hash(JSON.stringify(rows.map(r => [r.determinismHash, r.deltaMilliseconds])))
        };
        render();
        break;
      }
      case 'jump': {
        // Today chips carry full ids (today-panchang); the More index carries bare
        // keys (language) whose sections are id'd more-<key> and take focus.
        const raw = String(el.dataset.value || '');
        const key = raw.replace(/[^a-z-]/g, '');
        const target = document.getElementById(raw) || document.getElementById('more-' + key);
        if (target) {
          if (target.scrollIntoView) { try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* older WebView */ } }
          if (target.focus) { try { target.focus({ preventScroll: true }); } catch (err) { /* static card */ } }
        }
        break;
      }
      case 'open-more': {
        // a card on another tab pointing into the More shelf: switch, then land on the section
        const key = String(el.dataset.value || '').replace(/[^a-z-]/g, '');
        state.tab = 'more';
        render();
        const target = document.getElementById('more-' + key);
        if (target) {
          if (target.scrollIntoView) { try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* older WebView */ } }
          if (target.focus) { try { target.focus({ preventScroll: true }); } catch (err) { /* static card */ } }
        }
        break;
      }
      case 'close-sheet': closeSheet(); break;
      case 'share-card': shareCardSheet(); break;
      case 'popular-place': {
        const sel = document.getElementById('placeSelect');
        if (sel) {
          sel.value = el.dataset.value || '';
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        break;
      }
      case 'match-share': {
        const r = state.matchResult;
        if (!r || !SHC || !SHC.matchCardSvg) { toast('Compute the match first'); break; }
        let svg = '';
        try { svg = SHC.matchCardSvg(r); } catch (err) { toast('Could not draw the card: ' + err.message); break; }
        openSheet(`<div class="sheet-head"><h2>Share this compatibility card</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
          <p class="tiny muted" style="margin-bottom:10px">The exact result on screen — ${esc(r.total)}/36, all eight kootas, both Manglik labels as computed — drawn as one picture with its receipt hash. No unlock step, as ever.</p>
          <div class="share-preview">${svg}</div>
          <div class="row wrap" style="margin-top:11px">
            <button class="btn primary grow" data-action="match-share-download">Download card image</button>
            <button class="btn" data-action="close-sheet">Close</button>
          </div>`);
        break;
      }
      case 'match-share-download': {
        const r = state.matchResult;
        if (!r || !SHC || !SHC.matchCardSvg) { toast('Compute the match first'); break; }
        const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'match';
        try { downloadSvgPng(SHC.matchCardSvg(r), `satya-match-${slug(r.boy.name)}-${slug(r.girl.name)}.png`); }
        catch (err) { toast('Could not draw the card: ' + err.message); }
        break;
      }
      case 'match-copy': {
        const r = state.matchResult;
        if (!r) { toast('Compute the match first'); break; }
        const text = [
          `सत्य Satya · मिलान Compatibility`,
          `${r.boy.name} (${r.boy.nakName} · ${r.boy.signName}) × ${r.girl.name} (${r.girl.nakName} · ${r.girl.signName})`,
          `${r.total}/36 gunas · ${r.verdict} · ${r.percent}%`,
          ...r.kootas.map(k => `${k.deva} ${k.title}: ${k.points}/${k.max}`),
          r.manglik ? `${r.boy.name}: ${r.manglik.boy.label} · ${r.girl.name}: ${r.manglik.girl.label}` : '',
          `Hash ${r.determinismHash} · same birth details, same score. No meter, no unlock wall — Satya.`
        ].filter(Boolean).join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => toast('Match receipt copied'), () => toast('Copy blocked by the browser'));
        } else {
          const ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); toast('Match receipt copied'); } catch (err) { toast('Copy is not supported here'); }
          ta.remove();
        }
        break;
      }
      case 'share-card-download':
        downloadSvgPng(shareCardSvgText(), `satya-kundli-card-${kundliSlug()}-${(state.profile.birthDateTime || '').slice(0, 10)}.png`, '#240A10');
        break;
      case 'planet': planetSheet(el.dataset.value); break;
      case 'style': state.chartStyle = el.dataset.value; render(); break;
      case 'derived': state.derived = el.dataset.value; state.derivedCache = null; render(); break;
      case 'jaimini-rahu': state.jaiminiRahu = el.dataset.value === '1'; render(); break;
      case 'rectify-add':
        if (state.rectifyEvents && state.rectifyEvents.length < 8) state.rectifyEvents.push({ kind: 'career', date: '' });
        render(); break;
      case 'rectify-remove': {
        const i = Number(el.dataset.value);
        if (state.rectifyEvents && state.rectifyEvents.length > 1 && isFinite(i)) state.rectifyEvents.splice(i, 1);
        state.rectifyResult = null;
        render(); break;
      }
      case 'rectify-run': {
        const rc = safeChart();
        const prof = (rc && rc.profile) || state.profile;
        try {
          state.rectifyResult = RECT.analyse(prof, state.rectifyEvents || []);
          state.rectifySignature = JSON.stringify(state.rectifyEvents || []);
        }
        catch (err) { toast('Rectification failed — ' + err.message); }
        render(); break;
      }
      case 'rectify-apply': {
        const when = el.dataset.value;
        if (!when || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when) || state.profileFallback) break;
        const corrected = Object.assign({}, state.profile, { birthDateTime: when });
        if (state.profileId) PROF.update(state.profileId, corrected);
        activateProfile(corrected, state.profileId);
        render();
        toast('Birth time set to ' + when.replace('T', ' ') + ' — the centre of the best-scoring window');
        break;
      }
      case 'overlay-kind': state.overlayKind = el.dataset.value; render(); break;
      case 'rashi':
        state.rashiSign = Number(el.dataset.value);
        saveRashiPin(state.rashiSign, state.rashiBasis);
        render(); break;
      case 'rashi-basis':
        state.rashiBasis = el.dataset.value === 'Sun' ? 'Sun' : 'Moon';
        if (state.rashiSign !== null && state.rashiSign !== undefined) saveRashiPin(state.rashiSign, state.rashiBasis);
        render(); break;
      case 'rashi-mine':
        state.rashiSign = null; state.rashiBasis = 'Moon';
        saveRashiPin(null, 'Moon');
        render(); break;
      case 'share-rashi': {
        const c = safeChart();
        const r = rashifalData();
        if (!r) { toast('Rashifal is not computed yet'); break; }
        const mine = c.byName.Moon.sign;
        const sign = state.rashiSign === null || state.rashiSign === undefined ? mine : state.rashiSign;
        const basis = state.rashiBasis === 'Sun' ? 'Sun sign (as picked)' : (sign === mine ? 'your Moon sign' : 'Moon sign (as picked)');
        shareText(RF.shareText(r.signs[sign], { basis }), 'Satya rashifal');
        break;
      }
      case 'planner-lens': state.plannerLens = el.dataset.value || 'all'; render(); break;
      case 'share-plan': {
        const plan = plannerData();
        if (!plan) { toast('Planner is not computed yet'); break; }
        shareText(DP.plannerText(plan, { placeLabel: todayCoords().label }), 'Satya day planner');
        break;
      }
      case 'outlook-ics': {
        const out = outlookData(safeChart());
        if (!out) { toast('Next 30 days is not computed yet'); break; }
        download(`satya-next30-${out.fromDate}.ics`, DP.toICS(out, { name: state.profile.name }), 'text/calendar');
        toast('Calendar file downloaded — import it in your calendar app');
        break;
      }
      case 'share-outlook': {
        const out = outlookData(safeChart());
        if (!out) { toast('Next 30 days is not computed yet'); break; }
        shareText(DP.outlookText(out, { limit: 15 }), 'Satya · next 30 days');
        break;
      }
      case 'outlook-toggle': state.outlookAll = !state.outlookAll; render(); break;
      case 'copy-rashifal': {
        const c = safeChart();
        const r = rashifalData();
        const mine = c.byName.Moon.sign;
        const sign = state.rashiSign === null || state.rashiSign === undefined ? mine : state.rashiSign;
        copyText(RF.todayText(sign, r ? r.at : Date.now(), { ayanamsa: state.profile.ayanamsa }), 'Rashifal copied — paste it into WhatsApp or anywhere');
        break;
      }
      case 'nama-check':
      case 'nama-check-profile': {
        const typed = el.dataset.action === 'nama-check-profile'
          ? (state.profile.name || '')
          : ((document.getElementById('namaInput') || {}).value || '');
        state.namaName = typed;
        try {
          state.namaResult = NAMA.checkNameForMoon(safeChart(), typed);
        } catch (err) {
          state.namaResult = null;
          toast('Could not check that name: ' + err.message);
          break;
        }
        render();
        break;
      }
      case 'cal-day': state.calDay = el.dataset.value; render(); break;
      case 'vivaha-months': state.vivahaMonths = Number(el.dataset.value); render(); break;
      case 'sky-cast': {
        const inp = document.getElementById('skyAtInput');
        state.skyAt = inp && inp.value ? inp.value : null;
        render();
        break;
      }
      case 'sky-preset': {
        const c = safeChart();
        const base = skyMomentMs(c);
        const preset = el.dataset.value;
        const ms = preset === 'now' ? Date.now()
          : preset === 'birth' ? c.utcMs
          : preset === '+30d' ? base + 30 * 86400000
          : preset === '+365d' ? base + 365 * 86400000
          : base;
        state.skyAt = localInputValue(ms);
        render();
        break;
      }
      case 'cal-prev':
      case 'cal-next': {
        const [y, m] = calMonthKey().split('-').map(Number);
        const idx = (y * 12 + (m - 1)) + (el.dataset.action === 'cal-next' ? 1 : -1);
        state.calMonth = String(Math.floor(idx / 12)) + '-' + String((idx % 12) + 1).padStart(2, '0');
        state.calDay = null;
        render();
        break;
      }
      case 'varshphal-year':
        state.varshphalYear = Number(el.dataset.value) || 1;
        state.tab = 'more';
        render();
        break;
      case 'varga':
        state.varga = el.dataset.value;
        state.rotate = 1; state.selectedHouse = 1;
        render();
        break;
      case 'copy-my-details': {
        const me = state.profile;
        state.partner = Object.assign({}, me, { name: 'Partner' });
        L.savePartner(state.partner);
        render();
        toast('Copied your birth details — edit the ones that differ');
        break;
      }
      case 'export-kundli': {
        download(`satya-kundli-${kundliSlug()}-${(state.profile.birthDateTime || '').slice(0, 10)}.html`, kundliHtml(), 'text/html');
        toast('Report exported — open it and use Print → Save as PDF (A4)');
        break;
      }
      case 'preview-kundli': {
        openSheet(`<div class="sheet-head"><h2>Kundli preview</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
          <p class="tiny muted" style="margin-bottom:10px">Exactly the page that Export downloads — scroll it here first. Print or save it as PDF from the downloaded file (A4).</p>
          <div id="reportPreview"></div>
          <div class="row wrap" style="margin-top:11px">
            <button class="btn primary grow" data-action="export-kundli">Download this page</button>
            <button class="btn" data-action="close-sheet">Close</button>
          </div>`);
        const holder = document.getElementById('reportPreview');
        if (holder) {
          const frame = document.createElement('iframe');
          frame.className = 'report-frame';
          frame.title = 'Kundli report preview';
          frame.setAttribute('sandbox', 'allow-same-origin');
          frame.srcdoc = kundliHtml();
          holder.appendChild(frame);
        }
        break;
      }
      case 'chart-image': downloadChartImage(); break;
      case 'share-chart-card': downloadShareCard(); break;
      case 'share-briefing': shareBriefing(); break;
      case 'rel-type': state.relType = el.dataset.value || 'marriage'; render(); break;
      case 'quick-ask':
        generateReading(el.dataset.value || '');
        break;
      case 'new-intention':
        state.savedIntentionId = null;
        state.intentionDraft = defaultIntentionDraft(state.reading);
        render();
        break;
      case 'checkin-mood': {
        const noteEl = document.getElementById('checkinNote');
        if (noteEl) state.checkinNote = noteEl.value;
        state.checkinMood = el.dataset.value || null;
        render();
        break;
      }
      case 'save-checkin': {
        const noteEl = document.getElementById('checkinNote');
        const mood = state.checkinMood || (L.journalFor(localToday()) || {}).mood || 'Steady';
        const note = noteEl ? noteEl.value : (state.checkinNote || '');
        L.addJournal({ date: localToday(), mood, note });
        state.checkinMood = null;
        state.checkinNote = null;
        render(); toast('Check-in saved — ' + mood);
        break;
      }
      case 'clear-checkin':
        L.removeJournal(localToday());
        state.checkinMood = null;
        state.checkinNote = null;
        render(); toast('Check-in removed');
        break;
      case 'learn-cat': state.learnCat = el.dataset.value || 'all'; render(); break;
      case 'use-location': useMyLocation(); break;
      case 'ledger-filter': state.ledgerFilter = el.dataset.value || 'all'; render(); break;
      case 'install-app': {
        if (!deferredInstall) { toast('Install is not available right now — use your browser menu (Add to Home screen)'); break; }
        deferredInstall.prompt();
        deferredInstall.userChoice.then(choice => {
          if (choice.outcome === 'accepted') toast('Installing Satya…');
          deferredInstall = null; refreshInstallButtons();
        }).catch(() => {});
        break;
      }
      case 'shortcuts-help': shortcutsSheet(); break;
      case 'share-chart': {
        const c = safeChart();
        const y = yogaData(c);
        const sens = sensitivityData();
        const lines = [
          `Satya · ${state.profile.name} · ${state.profile.birthDateTime.replace('T', ' ')} · ${state.profile.place}`,
          `Lagna ${c.ascendantSignName} ${c.ascendantDegreeInSign.toFixed(2)}° · Moon ${c.byName.Moon.signName} ${c.moonNakshatra.name} pada ${c.moonNakshatra.pada}`,
          `Ayanamsa ${c.ayanamsaSystem} ${c.ayanamsa.toFixed(4)}° · Whole sign houses`,
          ...c.planets.map(pl => `${pl.name}: ${pl.signName} ${pl.formattedDegree} · H${pl.house}${pl.retrograde ? ' ℞' : ''} · D9 ${G.SIGN_SHORT[G.vargaPosition(pl.longitude, 'D9').sign]}`),
          `Yogas: ${y.all.length ? y.all.map(x => x.name).join(', ') : 'none formed'}`,
          `Birth-time check: ${sens.verdict}`,
          `Rules cited, zero remedies sold. Computed offline.`
        ];
        shareText(lines.join('\n'), 'Satya kundli — ' + state.profile.name);
        break;
      }
      case 'toggle-degrees': state.showDegrees = !state.showDegrees; render(); break;
      case 'reset-rotate': state.rotate = 1; state.selectedHouse = 1; render(); break;
      case 'select-house':
        state.selectedHouse = Number(el.dataset.house);
        state.rotate = state.selectedHouse; // rotate selected house into Lagna slot
        render();
        toast(`House ${state.selectedHouse} is now the Lagna view`);
        break;
      case 'topic':
        state.topic = el.dataset.value;
        state.topicOverride = state.topic;
        state.topicLocked = true;
        state.topicManual = true;   // an explicit tap outranks both routers until the text changes or "Understand" runs again
        state.reading = null; state.routing = null; state.determinismOk = null; state.questionPlan = null;
        state.questionParse = parseQuestion(state.question);
        if (state.questionParse) {
          state.questionParse.topic = state.topic;
          state.questionParse.overridden = true;
        }
        state.savedIntentionId = null;
        state.intentionDraft = { action: '', evidence: '', reviewDate: '' };
        render();
        break;
      /* ---- the When desk ---- */
      case 'jump-more': {
        state.tab = 'more';
        render();
        const target = document.getElementById('more-' + (el.dataset.value || ''));
        if (target) {
          target.scrollIntoView({ block: 'start' });
          target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
        }
        break;
      }
      case 'when-purpose':
        state.whenPurpose = WHEN.PURPOSES[el.dataset.value] ? el.dataset.value : state.whenPurpose;
        state.when = null; state.whenAsked = false;
        render();
        break;
      case 'when-horizon':
        state.whenDays = Number(el.dataset.value) || 180;
        state.when = null; state.whenAsked = false;
        render();
        break;
      case 'when-find': {
        state.whenAsked = true;
        state.when = null;
        render();
        const st = whenData();
        if (st.error) { toast('The desk could not search: ' + st.error.message); break; }
        toast(st.value && st.value.found
          ? `${st.value.found} window${st.value.found === 1 ? '' : 's'} for ${st.value.purposeLabel.toLowerCase()} · ${st.value.accepted} of ${st.value.scanned} days passed the screens`
          : 'No window passes all six screens in this range — widening the range is the honest answer');
        break;
      }
      case 'when-receipt': {
        const st = whenData();
        const w = st.value && st.value.windows[Number(el.dataset.value)];
        if (!w) { toast('That window is no longer on screen'); break; }
        whenReceiptSheet(w, st.value);
        break;
      }
      case 'when-day':
      case 'when-maps-date': {
        const st = whenData();
        const w = st.value && st.value.windows[Number(el.dataset.value)];
        if (!w) { toast('That window is no longer on screen'); break; }
        whenDaySheet(w, st.value);
        break;
      }
      case 'when-ics': {
        const st = whenData();
        if (!st.value || !st.value.windows.length) { toast('Nothing to export'); break; }
        const slug = String(state.profile.name || 'chart').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        download(`satya-when-${st.value.purpose}-${slug || 'chart'}.ics`,
          WHEN.toICS(st.value, { name: state.profile.name }), 'text/calendar');
        toast(`Calendar exported · ${st.value.windows.length} windows with a 30-minute reminder`);
        break;
      }
      case 'when-listen': {
        const st = whenData();
        if (!st.value || !st.value.windows.length) { toast('Nothing to read'); break; }
        const v = st.value;
        const lines = v.windows.slice(0, 3).map((w, i) =>
          `Window ${i + 1}. ${w.weekday} ${w.date}, ${w.from} to ${w.to}, ${w.minutes} minutes. ${w.lagnaSign} rising with ${w.benefics.join(' and ')}. ${w.tara.name} tara from your janma nakshatra. Score ${w.score}, ${w.quality.label}.`);
        speakText(`The When desk for ${v.purposeLabel}, ${v.from} to ${v.to}. ${v.found} windows, ranked. ` + lines.join(' '));
        break;
      }
      case 'understand-ask': {
        const inp = document.getElementById('questionInput');
        const text = inp ? inp.value : state.question;
        state.question = text;
        state.topicOverride = null;
        state.topicLocked = false;
        state.topicManual = false;
        if (!GUIDE && !ASK && !Q) { toast('Question routing is unavailable in this build'); break; }
        let g = GUIDE ? GUIDE.classify(text, { birthTimeCertainty: state.profile.birthTimeCertainty }) : null;
        const effective = effectiveAskTopic(text);
        state.topic = effective.topic;
        state.routing = effective.route;
        // GUIDE also covers transliterated questions. If neither router found
        // a topic, its explanation is the honest fallback; otherwise show the
        // same routed area in both the live hint and the parse receipt.
        if ((!g || !g.topic) && !effective.route.fallback) {
          g = { topic: effective.route.topic, topicLabel: V.TOPICS[effective.route.topic].label,
            confidence: String(effective.route.confidence || 'medium').toLowerCase(), timing: false,
            decision: false, moment: false, year: null, matchedTerms: effective.route.matched || [],
            alternatives: [], suggestPrashna: false, hash: '' };
        } else if (g && g.topic && effective.route.fallback) {
          state.topic = g.topic;
          state.routing = Object.assign({}, effective.route, { topic: g.topic, routedTopic: g.topic, fallback: false, manual: false });
        }
        state.questionParse = parseQuestion(text);
        if (state.questionParse) {
          state.questionParse.topic = state.topic;
          state.questionParse.overridden = false;
        }
        state.askGuide = g;
        state.askGuideText = text;
        render();
        break;
      }
      case 'copy-reading': {
        const r = state.reading;
        if (!r) break;
        const lines = [
          `सत्य Satya · ${r.topicLabel}`,
          r.question,
          '',
          r.summary,
          '',
          ...r.claims.map((cl, i) => `${i + 1}. ${cl.statement} (${cl.evidence[0].ruleId} · window ${cl.window.start} → ${cl.window.end})`),
          '',
          `Hash ${r.determinismHash} · same chart + question always gives this reading. No meter, no remedies — Satya.`
        ];
        const text = lines.join('\n');
        const done = () => toast('Reading copied — paste it anywhere');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, () => toast('Copy blocked by the browser — long-press the reading to copy'));
        } else {
          const ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (err) { toast('Copy is not supported here'); }
          ta.remove();
        }
        break;
      }
      case 'muhurat-purpose':
        state.muhuratPurpose = el.dataset.value;
        state.muhuratResult = null;
        render();
        break;
      case 'set-lang': {
        const code = I18N.setLanguage(el.dataset.value, document);
        render();
        const chosen = I18N.LANGUAGES.find(l => l.code === code) || I18N.LANGUAGES[0];
        toast(`${chosen.native} · ${code === 'en' ? 'interface language' : 'language set'}`);
        break;
      }
      case 'find-muhurat': {
        try {
          state.muhuratResult = MUM.find({
            purpose: state.muhuratPurpose,
            fromDate: todayLocal(),
            days: 45,
            latitude: state.profile.latitude,
            longitude: state.profile.longitude,
            utcOffsetMinutes: state.profile.utcOffsetMinutes,
            ayanamsa: state.profile.ayanamsa,
            limit: 6
          });
        } catch (err) {
          toast('Could not search muhurats: ' + err.message);
          break;
        }
        render();
        toast(state.muhuratResult.found
          ? `${state.muhuratResult.found} suitable days in the next 45 days`
          : 'No day in the next 45 days meets all three criteria');
        break;
      }
      case 'cast-prashna': {
        const inp = document.getElementById('questionInput');
        if (inp) state.question = inp.value;
        const effective = effectiveAskTopic(state.question);
        state.topic = effective.topic;
        state.routing = effective.route;
        const p = state.profile;
        const localNow = new Date(Date.now() + (p.utcOffsetMinutes || 0) * 60000).toISOString().slice(0, 16);
        try {
          state.prashna = PRE.cast({
            birthDateTime: localNow,
            place: p.place,
            latitude: p.latitude,
            longitude: p.longitude,
            utcOffsetMinutes: p.utcOffsetMinutes,
            ayanamsa: p.ayanamsa,
            topic: effective.topic,
            question: state.question
          });
        } catch (err) {
          toast('Could not cast the prashna chart: ' + err.message);
          break;
        }
        render();
        toast('Prashna chart cast for ' + localNow.replace('T', ' '));
        break;
      }
      case 'clear-prashna': state.prashna = null; render(); break;
      case 'generate':
        generateReading();
        break;
      case 'verify-determinism': {
        if (!state.reading) break;
        const plan = state.reading.questionPlan || state.questionPlan;
        const chart = safeChart();
        const again = V.interpret(chart, state.reading.topic, state.reading.question, Date.now(),
          plan ? { questionPlan: plan, datedEvidence: Q.datedEvidence(chart, plan) } : undefined);
        again.parsed = state.reading.parsed;
        again.focus = state.reading.focus;
        state.determinismOk = again.determinismHash === state.reading.determinismHash;
        render();
        break;
      }
      case 'share-reading': {
        if (!state.reading) break;
        shareReceipt(SHARE.readingReceipt(state.reading), `satya-answer-${state.reading.topic}-${state.reading.determinismHash}.png`);
        break;
      }
      case 'save-claims': {
        if (!state.reading) break;
        const before = L.getEntries().length;
        const p = state.questionParse;
        const tagged = state.reading.claims.map(cl => Object.assign({}, cl, {
          profileName: state.profile.name,
          profileKey: profileKey(state.profile),
          question: state.question || '',
          parsedTopic: p ? p.topic : state.topic,
          parseHash: p ? p.parseHash : null,
          parseMatched: p ? p.matched : []
        }));
        const added = L.addClaims(tagged);
        const fresh = Array.isArray(added) ? added.length : L.getEntries().length - before;
        toast(fresh ? `${fresh} new claims saved to Ledger` : 'These claims are already in your Ledger');
        state.tab = 'ledger'; render();
        break;
      }
      case 'resolve':
        L.resolve(el.dataset.id, el.dataset.status);
        haptic(el.dataset.status === 'confirmed' ? [12, 60, 12] : 10);
        if (el.dataset.status === 'confirmed' && PETALS) PETALS.burst(16);
        render(); toast(el.dataset.status === 'confirmed' ? 'Recorded — confirmed. The ledger is honest because of you.' : 'Outcome recorded');
        break;
      case 'define-criterion': criterionSheet(el.dataset.id); break;
      case 'delete-entry': L.remove(el.dataset.id); render(); break;
      case 'note': {
        const id = el.dataset.id;
        openSheet(`<div class="sheet-head"><h2>Resolution note</h2><button class="icon-btn" data-action="close-sheet">×</button></div>
          <form id="noteForm"><label class="field"><span>What actually happened?</span><textarea name="note" placeholder="Be specific — this makes your ledger useful"></textarea></label>
          <button class="btn primary block" type="submit">Save note</button></form>`);
        document.getElementById('noteForm').addEventListener('submit', e => {
          e.preventDefault();
          const entry = L.getEntries().find(x => x.id === id);
          L.resolve(id, entry ? entry.status : 'pending', new FormData(e.target).get('note'));
          closeSheet(); render(); toast('Note saved');
        });
        break;
      }
      case 'resolve-intention': {
        const item = L.getIntentions().find(x => x.id === el.dataset.id);
        if (!item) { toast('That reading plan is no longer saved'); break; }
        openSheet(`<div class="sheet-head"><h2>Record what happened</h2><button class="icon-btn" data-action="close-sheet" aria-label="Close">×</button></div>
          <p class="small muted" style="margin-bottom:10px">${esc(item.action)}</p>
          <form id="intentionOutcomeForm" data-id="${esc(item.id)}">
            <label class="field"><span>Outcome</span><select name="status">
              <option value="completed" ${item.status === 'completed' ? 'selected' : ''}>Completed — the evidence was observed</option>
              <option value="not_completed" ${item.status === 'not_completed' ? 'selected' : ''}>Not completed</option>
            </select></label>
            <label class="field"><span>What actually happened?</span><textarea name="note" required minlength="3" maxlength="500" placeholder="Be specific about the evidence you observed">${esc(item.resolutionNote || '')}</textarea></label>
            <button class="btn primary block" type="submit">Save outcome</button>
          </form>
          <p class="tiny muted" style="margin-top:8px">This records your intention only. It does not change astrology claim accuracy.</p>`);
        document.getElementById('intentionOutcomeForm').addEventListener('submit', event => {
          event.preventDefault();
          const data = new FormData(event.target);
          try {
            L.resolveIntention(el.dataset.id, String(data.get('status')), String(data.get('note') || ''));
            closeSheet(); render();
            toast('Reading plan outcome saved — separate from astrology accuracy');
          } catch (err) { toast(err.message); }
        });
        break;
      }
      case 'delete-intention':
        if (confirm('Delete this reading plan from this device?')) {
          L.removeIntention(el.dataset.id);
          if (state.savedIntentionId === el.dataset.id) state.savedIntentionId = null;
          render(); toast('Reading plan deleted');
        }
        break;
      case 'year-ics': {
        const c = safeChart(); const y = yearAheadData(c);
        const slug = String(state.profile.name || 'chart').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        download(`satya-year-ahead-${slug || 'chart'}-${new Date(y.from).toISOString().slice(0, 10)}.ics`,
          YEAR.toICS(y, { name: state.profile.name, ayanamsa: c.ayanamsaSystem || state.profile.ayanamsa }), 'text/calendar');
        toast(`Calendar exported \u00b7 ${y.contacts.length + y.ingresses.length} dated events`);
        break;
      }
      case 'export-ledger': download('satya-ledger.json', L.exportEntries()); toast('Ledger exported'); break;
      // "Export all data" must actually be all of it. The partner was missing, so
      // a user migrating phones lost a stored person silently and a user auditing
      // what the app holds on them got an incomplete answer.
      case 'export-all': download('satya-backup.json', JSON.stringify({
        app: 'Satya', version: 1, exportedAt: new Date().toISOString(),
        profile: L.getProfile(), partner: L.getPartner(), entries: L.getEntries(), intentions: L.getIntentions(), journal: L.getJournal(),
        profiles: PROF.list(), activeProfileId: PROF.activeId(), reminders: reminderPrefs()
      }, null, 2)); toast('Backup exported (all kundlis, partner, claims, reading plans, check-ins, reminders)'); break;
      case 'import-ledger': {
        openSheet(`<div class="sheet-head"><h2>Import backup</h2><button class="icon-btn" data-action="close-sheet">×</button></div>
          <form id="importForm"><label class="field"><span>Paste exported JSON</span><textarea name="json" placeholder='{"app":"Satya", ...}'></textarea></label>
          <button class="btn primary block" type="submit">Import</button></form>
          <p class="tiny muted" style="margin-top:8px">Restores the birth profile, every saved kundli, the saved partner, ledger claims, reading plans and daily check-ins. A pasted profile is validated the same way the form validates one — bad coordinates are refused rather than loaded. Anything the file does not carry is left exactly as it is.</p>`);
        document.getElementById('importForm').addEventListener('submit', e => {
          e.preventDefault();
          let parsed;
          try { parsed = JSON.parse(String(new FormData(e.target).get('json'))); }
          catch (err) { toast('Invalid JSON'); return; }
          if (!parsed || typeof parsed !== 'object') { toast('Invalid backup'); return; }
          const notes = [];
          // Validate by building the chart: buildChart throws on impossible latitude,
          // longitude, offset or date, which is the same gate the profile form uses.
          const restore = (obj, label, save, apply) => {
            if (!obj || typeof obj !== 'object') return;
            try {
              E.buildChart(obj);
              save(obj); apply(obj);
              notes.push(label);
            } catch (err) { notes.push(`${label} rejected (${err.message})`); }
          };
          restore(parsed.profile, 'profile', p => L.saveProfile(p), p => { state.profile = Object.assign({}, p); });
          restore(parsed.partner, 'partner', p => L.savePartner(p), p => { state.partner = p; });
          if (Array.isArray(parsed.profiles) && parsed.profiles.length) {
            const valid = parsed.profiles.filter(obj => { try { E.buildChart(obj); return true; } catch (err) { return false; } });
            if (valid.length) {
              const rr = PROF.replaceAll(valid, parsed.activeProfileId);
              const act = PROF.active();
              if (act) { state.profile = act; state.profileId = rr.activeId; }
              notes.push(rr.restored + (rr.restored === valid.length ? '' : ' of ' + parsed.profiles.length) + ' kundlis');
            } else {
              notes.push('kundlis rejected (invalid birth details)');
            }
          }
          const hasEntries = Array.isArray(parsed) || Array.isArray(parsed.entries);
          if (hasEntries) { const r = L.importEntries(String(new FormData(e.target).get('json'))); notes.push(`${r.added} claims`); }
          if (Array.isArray(parsed.intentions)) {
            const r = L.importIntentions(String(new FormData(e.target).get('json')));
            notes.push(`${r.added} reading plans${r.rejected ? `, ${r.rejected} rejected` : ''}`);
          }
          if (Array.isArray(parsed.journal)) {
            const r = L.importJournal(String(new FormData(e.target).get('json')));
            notes.push(`${r.added} check-ins${r.rejected ? `, ${r.rejected} rejected` : ''}`);
          }
          if (parsed.reminders && typeof parsed.reminders === 'object') {
            saveReminderPrefs(REMIND.normalisePrefs(parsed.reminders));
            notes.push('reminder preferences');
          }
          clearReadingState();
          invalidateChartDerived();
          closeSheet(); render();
          toast(notes.length ? `Imported ${notes.join(', ')}` : 'Nothing importable in that file');
        });
        break;
      }
      case 'clear-ledger':
        if (confirm('Erase all logged claims from this device?')) { L.clear(); render(); toast('Ledger cleared'); }
        break;
      case 'run-audit': {
        state.auditText = (document.getElementById('auditInput') || {}).value || '';
        state.auditResult = V.auditReading(state.auditText, safeChart());
        render();
        break;
      }
      case 'sample-audit':
        state.auditText = 'You have severe Kaal Sarp Dosha and Manglik. You will definitely face obstacles in marriage and career until next year. To remove this curse, do this puja and buy a ₹5,000 gemstone remedy. Recharge your wallet for a detailed per minute consultation.';
        state.auditResult = null;
        render();
        break;
      case 'wipe-all':
        if (confirm('Erase every saved kundli, the saved partner, all ledger claims, reading plans, daily check-ins, current-place coordinates and reminder preferences from this device?')) {
          // one call owns every key that stores a fact about a person, so a new
          // kind of stored data cannot be left behind by this button
          L.eraseAll();
          PROF.eraseAll();
          state.profile = Object.assign({}, DEFAULT_PROFILE);
          state.profileId = null;
          clearTodayPlace();
          state.rashiSign = null; state.rashiBasis = 'Moon';
          state.partner = null;
          state.synastry = null;
          state.profileFallback = null;
          clearReadingState();
          invalidateChartDerived();
          lastGood = null;
          state.tab = 'chart'; render(); toast('All local data erased');
        }
        break;
    }
  });

  document.getElementById('sheet').addEventListener('click', ev => {
    if (ev.target.id === 'sheet') closeSheet();
  });
  document.addEventListener('change', ev => {
    if (ev.target.id === 'unknownTime') {
      const form = ev.target.form;
      const timeEl = form && form.querySelector('[name="time"]');
      const certEl = form && form.querySelector('[name="birthTimeCertainty"]');
      if (ev.target.checked) {
        if (timeEl) { timeEl.value = ''; timeEl.disabled = true; }
        if (certEl) certEl.value = 'Unknown';
      } else {
        if (timeEl) timeEl.disabled = false;
        if (certEl && certEl.value === 'Unknown') certEl.value = 'Exact';
      }
    }
    if (ev.target.id === 'placeSelect') {
      const found = PLACES.find(p => p[0] === ev.target.value);
      const nameInput = ev.target.form && ev.target.form.querySelector('[name="placeName"]');
      if (found) {
        document.getElementById('lat').value = found[1];
        document.getElementById('lon').value = found[2];
        const zoneField = document.getElementById('zoneId');
        if (zoneField) zoneField.value = found[4];
        const dateInput = ev.target.form.querySelector('[name="date"]');
        const timeInput = ev.target.form.querySelector('[name="time"]');
        const when = `${(dateInput && dateInput.value) || '2000-01-01'}T${(timeInput && timeInput.value) || '12:00'}`;
        let offset = found[3];
        try { offset = ATLAS.offsetForLocal(found[4], when); } catch (err) { /* keep standard */ }
        document.getElementById('tz').value = offset;
        const hint = document.getElementById('tzHint');
        if (hint) hint.textContent = zoneLabel(found[4], when);
        if (nameInput) nameInput.value = found[0];
      }
    }
    if (ev.target.id === 'profileForm' || (ev.target.form && ev.target.form.id === 'profileForm')) {
      if (['date', 'time'].includes(ev.target.name)) {
        const zoneField = document.getElementById('zoneId');
        const hint = document.getElementById('tzHint');
        const dateInput = ev.target.form.querySelector('[name="date"]');
        const timeInput = ev.target.form.querySelector('[name="time"]');
        const when = `${(dateInput && dateInput.value) || '2000-01-01'}T${(timeInput && timeInput.value) || '12:00'}`;
        if (zoneField && zoneField.value) {
          try { document.getElementById('tz').value = ATLAS.offsetForLocal(zoneField.value, when); } catch (err) { /* keep */ }
          if (hint) hint.textContent = zoneLabel(zoneField.value, when);
        }
      }
    }
  });
  document.addEventListener('submit', ev => {
    if (ev.target.id === 'criterionForm') {
      ev.preventDefault();
      const f = new FormData(ev.target);
      const saved = L.setCriterion(f.get('id'), f.get('criterion'), f.get('checkDate'));
      if (!saved) { toast('Write a concrete test before saving'); return; }
      closeSheet(); render(); toast('Test recorded — it stays with the claim until you resolve it');
      return;
    }
    if (ev.target.id === 'intentionForm') {
      ev.preventDefault();
      if (!state.reading) { toast('Generate a reading first'); return; }
      const data = new FormData(ev.target);
      const draft = {
        action: String(data.get('action') || ''),
        evidence: String(data.get('evidence') || ''),
        reviewDate: String(data.get('reviewDate') || '')
      };
      state.intentionDraft = draft;
      try {
        const entry = L.addIntention({
          topic: state.topic,
          readingHash: state.reading.determinismHash,
          profileName: state.profile.name,
          profileKey: profileKey(state.profile),
          action: draft.action,
          evidence: draft.evidence,
          reviewDate: draft.reviewDate
        }, { today: localToday() });
        state.savedIntentionId = entry.id;
        render();
        toast('Reading plan saved — your action, your evidence, your review date');
      } catch (err) { toast(err.message); }
      return;
    }
    if (ev.target.id === 'matchForm') {
      ev.preventDefault();
      const f = new FormData(ev.target);
      const date = String(f.get('date') || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('Enter a valid birth date'); return; }
      let time = String(f.get('time') || '').trim();
      let certainty = String(f.get('birthTimeCertainty') || 'Exact');
      if (!time) { time = '12:00'; certainty = 'Unknown'; }
      const partner = {
        name: String(f.get('name') || 'Partner').trim().slice(0, 40) || 'Partner',
        birthDateTime: `${date}T${time}`,
        place: String(f.get('placeName') || '').trim() || 'Custom location',
        latitude: Number(f.get('latitude')),
        longitude: Number(f.get('longitude')),
        utcOffsetMinutes: Number(f.get('utcOffsetMinutes')),
        ayanamsa: String(f.get('ayanamsa') || 'Lahiri'),
        birthTimeCertainty: certainty
      };
      if (!isFinite(partner.latitude) || partner.latitude < -90 || partner.latitude > 90) { toast('Latitude must be between -90 and 90'); return; }
      if (!isFinite(partner.longitude) || partner.longitude < -180 || partner.longitude > 180) { toast('Longitude must be between -180 and 180'); return; }
      let partnerChart;
      try { partnerChart = E.buildChart(partner); }
      catch (err) { toast('Check the partner birth details: ' + err.message); return; }
      const res = MATCH.ashtakoota(safeChart(), partnerChart, {
        boyLagna: lagnaWindowFor(state.profile).signs,
        girlLagna: partnerLagnaWindow(partner).signs
      });
      res.boy = Object.assign({}, res.boy, { name: state.profile.name });
      res.girl = Object.assign({}, res.girl, { name: partner.name });
      state.partner = partner;
      state.matchResult = res;
      state.synastry = null;
      L.savePartner(partner);
      render();
      toast(`Ashtakoota: ${res.total}/36 — ${res.verdict}`);
      return;
    }
    if (ev.target.id !== 'profileForm') return;
    ev.preventDefault();
    const f = new FormData(ev.target);
    const date = String(f.get('date') || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('Enter a valid birth date'); return; }
    let time = String(f.get('time') || '').trim();
    let certainty = String(f.get('birthTimeCertainty') || 'Exact');
    if (!time) { time = '12:00'; certainty = 'Unknown'; }   // honest fallback, never a fake exact time
    const lat = Number(f.get('latitude'));
    const lon = Number(f.get('longitude'));
    const zoneId = String(f.get('zoneId') || '').trim();
    const autoDst = f.get('autoDst') !== null;
    let off = Number(f.get('utcOffsetMinutes'));
    if (autoDst && zoneId && ATLAS.STANDARD[zoneId] !== undefined) {
      try { off = ATLAS.offsetForLocal(zoneId, `${date}T${time}`); } catch (err) { /* fall back to typed offset */ }
    }
    if (!isFinite(lat) || lat < -90 || lat > 90) { toast('Latitude must be between -90 and 90'); return; }
    if (!isFinite(lon) || lon < -180 || lon > 180) { toast('Longitude must be between -180 and 180'); return; }
    if (!isFinite(off) || off < -840 || off > 840) { toast('UTC offset must be between -840 and 840 minutes'); return; }
    const preset = String(f.get('place') || '');
    const typed = String(f.get('placeName') || '').trim();
    const place = typed || (preset && preset !== '__custom' ? preset : 'Custom location');

    const next = {
      name: String(f.get('name') || 'You').trim().slice(0, 40) || 'You',
      birthDateTime: `${date}T${time}`,
      place,
      latitude: lat,
      longitude: lon,
      utcOffsetMinutes: off,
      zoneId: zoneId || undefined,
      autoDst,
      ayanamsa: String(f.get('ayanamsa') || 'Lahiri'),
      birthTimeCertainty: certainty
    };
    try { E.buildChart(next); }
    catch (err) { toast('Check the birth details: ' + err.message); return; }

    // Which kundli did this form mean? Hidden fields: profileId (the entry
    // being edited, '' when there is no saved entry yet) and isNew (only
    // rendered for a brand-new person). An inactive edit must never silently
    // become the on-screen chart; a new kundli always does.
    const targetId = String(f.get('profileId') || '');
    const isNew = f.get('isNew') !== null;
    const becomesActive = isNew || !targetId || targetId === state.profileId;
    if (!isNew && targetId) {
      PROF.update(targetId, next);
    } else {
      const entry = PROF.add(next);
      if (entry) { PROF.setActive(entry.id); state.profileId = entry.id; }
    }
    if (becomesActive) {
      // Anything computed from the previous chart is now a claim about a
      // different person. The memoised modules key themselves on the
      // profile and re-derive, but the results a submit button produced are
      // plain state — if they are not cleared here the Match tab keeps
      // certifying an old couple with a hash that says "same inputs always
      // give N", for inputs the user just replaced.
      activateProfile(next, state.profileId);
    }
    closeSheet(); render();
    haptic([14, 70, 14]);
    if (PETALS) PETALS.burst(26);
    toast(!becomesActive ? 'Kundli saved — tap Switch to view it'
      : certainty === 'Unknown' ? 'Chart computed for 12:00 — birth time unknown'
      : isNew ? 'Kundli saved and shown' : 'Chart recomputed');
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      closeSheet();
      if (needsOnboarding()) { markWelcomed(); dismissWelcome(); }
    }
    /* the first-run welcome is a dialog: Tab stays inside it, and the
       app-level shortcuts stand down while it is up */
    const overlay = welcomeOverlay();
    const welcomeOpen = overlay && !overlay.classList.contains('hidden');
    if (welcomeOpen && ev.key === 'Tab') {
      const items = focusables(overlay);
      if (items.length) {
        const first = items[0], last = items[items.length - 1];
        if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus({ preventScroll: true }); }
        else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus({ preventScroll: true }); }
      }
    }
    if (welcomeOpen) return;
    trapSheetFocus(ev);
    // Ctrl/⌘+K: Find anything, from anywhere — even while typing elsewhere.
    if ((ev.ctrlKey || ev.metaKey) && String(ev.key || '').toLowerCase() === 'k') {
      ev.preventDefault();
      searchSheet();
      return;
    }
    // chart houses are SVG groups, not buttons: Enter/Space mirrors the click for them
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest) {
      const house = ev.target.closest('[data-action="select-house"]');
      if (house && house.tagName !== 'BUTTON' && house.tagName !== 'button') {
        ev.preventDefault();
        state.selectedHouse = Number(house.dataset.house);
        state.rotate = state.selectedHouse;
        render();
        toast(`House ${state.selectedHouse} is now the Lagna view`);
      }
    }
    // '/' opens Find anything too (Ctrl+K is handled above; never while typing)
    const typingNow = ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA' || ev.target.tagName === 'SELECT' || ev.target.isContentEditable);
    const sheetNow = !document.getElementById('sheet').classList.contains('hidden');
    if (!typingNow && !sheetNow && ev.key === '/' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault(); searchSheet(); return;
    }
    // digits jump between screens (1 = Today … 7 = More); never while typing or with a sheet open
    // digits jump between screens (1 = Today … 8 = More); never while typing or with a sheet open
    const typing = ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA' || ev.target.tagName === 'SELECT' || ev.target.isContentEditable);
    const sheetOpen = !document.getElementById('sheet').classList.contains('hidden');
    if (!typing && !sheetOpen && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      if (/^[1-8]$/.test(ev.key)) {
        state.tab = ['today', 'chart', 'match', 'ask', 'ledger', 'audit', 'sky', 'more'][Number(ev.key) - 1];
        render();
        return;
      }
      if (ev.key === '?') { shortcutsSheet(); return; }
    }
    // Arrow keys, Home and End walk only the visible tabs in the tablist.
    const tab = ev.target.closest && ev.target.closest('.tab');
    if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) {
      const all = Array.from(document.querySelectorAll('.tab'));
      const visible = all.filter(b => window.getComputedStyle(b).display !== 'none');
      const tabs = visible.length ? visible : all;
      const current = Math.max(0, tabs.indexOf(tab));
      const nextIndex = ev.key === 'Home' ? 0
        : ev.key === 'End' ? tabs.length - 1
        : (current + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
      const next = tabs[nextIndex];
      ev.preventDefault();
      state.tab = next.dataset.tab;
      render();
      const landed = document.querySelector(`.tab[data-tab="${state.tab}"]`);
      if (landed) landed.focus({ preventScroll: true });
    }
  });
  document.addEventListener('input', ev => {
    if (ev.target.id === 'searchInput') renderSearchResults(ev.target.value);
    if (ev.target.id === 'placeFilter') {
      const query = String(ev.target.value || '');
      const q = query.trim().toLowerCase();
      const selEl = document.getElementById('placeSelect');
      if (selEl) {
        const keep = selEl.value && selEl.value !== '__custom' ? selEl.value : (state.profile && state.profile.place) || '';
        selEl.innerHTML = placeSelectHtml({ place: keep }, q);
        const firstVisible = [...selEl.options].find(op => op.value !== '__custom' && !op.hidden);
        const current = [...selEl.options].find(o => o.value === selEl.value);
        if (q && firstVisible && current && current.hidden) {
          selEl.value = firstVisible.value;
          selEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const count = document.getElementById('placeCount');
        if (count) count.textContent = q
          ? `${[...selEl.options].filter(op => op.value !== '__custom' && !op.hidden).length} matching of ${PLACES.length} places`
          : `Showing curated & major places · ${PLACES.length} offline places available. Type to search all.`;
      }
    }
    if (ev.target.id === 'questionInput') {
      state.question = ev.target.value;
      state.topicOverride = null;
      state.topicLocked = false;
      state.topicManual = false;
      state.askGuide = null;
      state.askGuideText = '';
      const route = currentAskRoute(state.question);
      const effective = effectiveAskTopic(state.question);
      state.questionParse = parseQuestion(state.question);
      if (state.questionParse) state.questionParse.topic = effective.topic;
      const live = document.getElementById('askRouteLive');
      if (live) live.innerHTML = askRouteHtml(effective.route);
      syncAskTopic(effective.route.fallback ? state.topic : effective.topic);
      if (!state.reading) {
        state.questionPlan = null;
        const host = document.getElementById('askPlanPreview');
        if (host) {
          const routedTopic = route && !route.fallback ? route.topic : null;
          const plan = state.question.trim() ? Q.parse(state.question, questionOpts(routedTopic)) : null;
          host.innerHTML = plan ? planPreviewCard(plan) : '';
        }
      }
      const receiptHost = document.getElementById('parseReceipt');
      if (receiptHost) receiptHost.outerHTML = parseReceiptHtml(state.questionParse);
    }
    if (ev.target.id === 'intentionAction' && state.intentionDraft) state.intentionDraft.action = ev.target.value;
    if (ev.target.id === 'intentionEvidence' && state.intentionDraft) state.intentionDraft.evidence = ev.target.value;
    if (ev.target.id === 'intentionReviewDate' && state.intentionDraft) state.intentionDraft.reviewDate = ev.target.value;
    if (ev.target.id === 'auditInput') state.auditText = ev.target.value;
    if (ev.target.id === 'skyAtInput') state.skyAt = ev.target.value || null;
    if (ev.target.id === 'checkinNote') state.checkinNote = ev.target.value;
    if (ev.target.id === 'learnSearch') {
      state.learnQuery = ev.target.value;
      // re-render only the learn results, keeping focus in the search box
      const pos = ev.target.selectionStart;
      render();
      const again = document.getElementById('learnSearch');
      if (again) { again.focus({ preventScroll: true }); try { again.setSelectionRange(pos, pos); } catch (err) {} }
    }
    if (ev.target.id === 'moreFilter') {
      // The More tab is the whole reference shelf in one scroll; filtering is
      // pure DOM visibility (no render) so the input keeps focus while typing.
      const q = ev.target.value.trim().toLowerCase();
      const secs = Array.from(document.querySelectorAll('#screen section[data-label]'));
      const vis = {};
      let shown = 0;
      for (const el of secs) {
        const on = !q || el.dataset.label.includes(q) || (el.textContent || '').toLowerCase().includes(q);
        el.style.display = on ? '' : 'none';
        vis[el.id.replace('more-', '')] = on;
        if (on) shown++;
      }
      document.querySelectorAll('#screen [data-action="jump"][data-label]').forEach(chip => {
        chip.style.display = !q || vis[chip.dataset.value] ? '' : 'none';
      });
      const count = document.getElementById('moreFilterCount');
      if (count) count.textContent = q ? shown + ' of ' + secs.length + ' tools match "' + ev.target.value.trim() + '"' : '';
    }
    const dm = /^rectifyDate(\d+)$/.exec(ev.target.id || '');
    if (dm && state.rectifyEvents && state.rectifyEvents[Number(dm[1])]) {
      // Re-render only to retire a displayed result the edit just invalidated;
      // re-rendering on every keystroke would steal focus from the date field.
      const hadResult = !!(state.rectifyResult && state.rectifySignature === JSON.stringify(state.rectifyEvents));
      state.rectifyEvents[Number(dm[1])].date = ev.target.value;
      if (hadResult) { state.rectifyResult = null; render(); }
    }
    if (ev.target.id === 'labAtInput') state.labAt = ev.target.value || null;
  });
  document.addEventListener('change', ev => {
    const km = /^rectifyKind(\d+)$/.exec(ev.target.id || '');
    if (km && state.rectifyEvents && state.rectifyEvents[Number(km[1])]) {
      const hadResult = !!(state.rectifyResult && state.rectifySignature === JSON.stringify(state.rectifyEvents));
      state.rectifyEvents[Number(km[1])].kind = ev.target.value;
      if (hadResult) { state.rectifyResult = null; render(); }
    }
  });

  // "Changed since your last visit": read the previous visit once, then stamp
  // this one. At boot rather than per render, so the window stays stable all
  // session and tab-hopping cannot shrink it.
  try {
    const prevVisit = Number(localStorage.getItem('satya.lastVisit.v1'));
    if (isFinite(prevVisit) && prevVisit > 0) state.lastVisitMs = prevVisit;
    localStorage.setItem('satya.lastVisit.v1', String(Date.now()));
  } catch (err) { /* storage unavailable: Today falls back to the 24-hour window */ }

  render();
  try { fireDueNotifications(safeChart()); } catch (err) { /* enhancements only */ }
  // No pill timer: updateLiveSkyPill runs on every render (every tap/tab
  // change), and its per-day cache key recomputes the sky on the first
  // render of a new civil day. A background timer would keep WebView/jsdom
  // hosts alive for no user-visible gain.
  if (needsOnboarding()) showWelcome();
  if (typeof window.matchMedia === 'function') {
    const dockQuery = window.matchMedia('(max-width: 820px)');
    const syncDockSemantics = () => render();
    if (typeof dockQuery.addEventListener === 'function') dockQuery.addEventListener('change', syncDockSemantics);
    else if (typeof dockQuery.addListener === 'function') dockQuery.addListener(syncDockSemantics);
  }
  /* cold-start brand moment: fade once the first view is on screen */
  (function hideSplash() {
    const splash = document.getElementById('splash');
    if (!splash) return;
    const drop = () => { splash.classList.add('splash-out'); setTimeout(() => splash.remove(), 900); };
    setTimeout(drop, 620);
  })();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast('A newer Satya is ready — reopen the app to update');
          }
        });
      });
    }).catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault();
    deferredInstall = ev;
    refreshInstallButtons();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    refreshInstallButtons();
    toast('Satya installed — every screen works fully offline');
  });
})();
