/* Satya · पर्व · festival calendar computed from tithi, not copied from a list (UMD, pure)
 *
 * Festivals are not a static table here: the lunar month is derived from the new
 * moon and the Sun's sidereal sign at that moment, the tithi is computed at local
 * sunrise, and solar festivals are found from the actual ingress of the Sun.
 * That means the calendar works for any year and any place — and it can disagree
 * with a panchang that uses a different ayanamsa or a different sunrise rule,
 * which the output says out loud instead of pretending to be the only answer.
 *
 * Amanta reckoning: a lunar month runs from one new moon to the next and is named
 * by the sign the Sun occupies at that new moon (Pisces → Chaitra, Aries →
 * Vaishakha, … Aquarius → Phalguna). Most of India and all of Odisha use amanta.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(ephemeris);
  if (isNode) module.exports = api;
  else root.SatyaFestival = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const DAY = 86400000;
  const MONTHS = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada',
    'Ashwin', 'Kartik', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];
  const MONTHS_DEVA = ['चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ', 'श्रावण', 'भाद्रपद',
    'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'];
  const MONTHS_ODIA = ['ଚୈତ୍ର', 'ବୈଶାଖ', 'ଜ୍ୟେଷ୍ଠ', 'ଆଷାଢ଼', 'ଶ୍ରାବଣ', 'ଭାଦ୍ରବ',
    'ଆଶ୍ୱିନ', 'କାର୍ତ୍ତିକ', 'ମାର୍ଗଶିର', 'ପୌଷ', 'ମାଘ', 'ଫାଲ୍ଗୁନ'];

  /**
   * Lunar festivals. Month is the *amanta* month of the lunation (0 = Chaitra),
   * which for a Krishna-paksha festival named in purnimanta reckoning is one less
   * than the popular name — e.g. Janmashtami (purnimanta Bhadrapada) is amanta
   * Shravana. `at` is when the tithi must be current for the festival to fall on
   * that date: sunrise (default), midday (madhyahna puja), or night (nishita puja).
   */
  const LUNAR = [
    ['Vasant Panchami', 'वसन्त पञ्चमी', 'ବସନ୍ତ ପଞ୍ଚମୀ', 10, 'Shukla', 5, 'sunrise', 'Saraswati puja; the start of spring.'],
    ['Maha Shivratri', 'महाशिवरात्रि', 'ମହାଶିବରାତ୍ରି', 10, 'Krishna', 14, 'night', 'Chaturdashi at midnight decides the day (nishita puja).'],
    ['Holika Dahan / Holi', 'होलिका दहन', 'ହୋଲି', 11, 'Shukla', 15, 'sunrise', 'Phalguna Purnima; the bonfire is lit that evening, colours the next day.'],
    ['Gudi Padwa / Ugadi', 'गुड़ी पड़वा', 'ପାନ ସଂକ୍ରାନ୍ତି', 0, 'Shukla', 1, 'sunrise', 'The lunar new year for most of India.'],
    ['Ram Navami', 'राम नवमी', 'ରାମ ନବମୀ', 0, 'Shukla', 9, 'midday', 'Navami at midday (madhyahna).'],
    ['Akshaya Tritiya', 'अक्षय तृतीया', 'ଅକ୍ଷୟ ତୃତୀୟା', 1, 'Shukla', 3, 'sunrise', 'Vaishakha Shukla Tritiya, for anything that should not decay.'],
    ['Nag Panchami', 'नाग पञ्चमी', 'ନାଗ ପଞ୍ଚମୀ', 4, 'Shukla', 5, 'sunrise', 'Shravana Shukla Panchami.'],
    ['Guru Purnima', 'गुरु पूर्णिमा', 'ଗୁରୁ ପୂର୍ଣ୍ଣିମା', 3, 'Shukla', 15, 'sunrise', 'Ashadha Purnima.'],
    ['Raksha Bandhan', 'रक्षाबन्धन', 'ରାଖୀ', 4, 'Shukla', 15, 'sunrise', 'Shravana Purnima.'],
    ['Krishna Janmashtami', 'कृष्ण जन्माष्टमी', 'ଜନ୍ମାଷ୍ଟମୀ', 4, 'Krishna', 8, 'night', 'Ashtami at midnight; Smarta and Vaishnava calendars can differ by a day.'],
    ['Hartalika Teej', 'हरतालिका तीज', 'ହରତାଳିକା', 5, 'Shukla', 3, 'sunrise', 'Bhadrapada Shukla Tritiya.'],
    ['Ganesh Chaturthi', 'गणेश चतुर्थी', 'ଗଣେଶ ଚତୁର୍ଥୀ', 5, 'Shukla', 4, 'midday', 'Chaturthi at midday (madhyahna puja).'],
    ['Anant Chaturdashi', 'अनन्त चतुर्दशी', 'ଅନନ୍ତ ଚତୁର୍ଦ୍ଦଶୀ', 5, 'Shukla', 14, 'sunrise', 'Ganesh visarjan.'],
    ['Sharad Navratri begins', 'शारदीय नवरात्रि', 'ଦୁର୍ଗା ପୂଜା ଆରମ୍ଭ', 6, 'Shukla', 1, 'sunrise', 'Ashwin Shukla Pratipada; Durga Puja starts.'],
    ['Durga Ashtami', 'दुर्गाष्टमी', 'ଦୁର୍ଗାଷ୍ଟମୀ', 6, 'Shukla', 8, 'midday', 'Ashtami at midday; sandhi puja at the turn into Navami.'],
    ['Vijayadashami / Dussehra', 'विजयादशमी', 'ଦଶହରା', 6, 'Shukla', 10, 'midday', 'Dashami at midday.'],
    ['Kumar Purnima', 'कुमार पूर्णिमा', 'କୁମାର ପୂର୍ଣ୍ଣିମା', 6, 'Shukla', 15, 'sunrise', 'Odisha: Ashwin Purnima.'],
    ['Karva Chauth', 'करवा चौथ', 'କରବା ଚଉଥ', 6, 'Krishna', 4, 'evening', 'Kartik Krishna Chaturthi (purnimanta); the fast is kept while Chaturthi is current at moonrise.'],
    ['Dhanteras', 'धनतेरस', 'ଧନତେରସ', 6, 'Krishna', 13, 'sunrise', 'Kartik Krishna Trayodashi (purnimanta).'],
    ['Narak Chaturdashi', 'नरक चतुर्दशी', 'ନରକ ଚତୁର୍ଦ୍ଦଶୀ', 6, 'Krishna', 14, 'sunrise', 'Chhoti Diwali.'],
    ['Diwali / Lakshmi Puja', 'दीपावली', 'ଦୀପାବଳୀ', 6, 'Krishna', 30, 'sunrise', 'The amavasya that ends Ashwin — called Kartik Amavasya in purnimanta reckoning.'],
    ['Govardhan Puja', 'गोवर्धन पूजा', 'ଗୋବର୍ଦ୍ଧନ ପୂଜା', 7, 'Shukla', 1, 'sunrise', 'Kartik Shukla Pratipada, the day after Diwali.'],
    ['Bhai Dooj', 'भाई दूज', 'ଭାଇ ଦୁଇଜ', 7, 'Shukla', 2, 'sunrise', 'Kartik Shukla Dwitiya.'],
    ['Chhath Puja', 'छठ पूजा', 'ଛଠ ପୂଜା', 7, 'Shukla', 6, 'sunrise', 'Kartik Shukla Shashthi.'],
    ['Dev Uthani Ekadashi', 'देव उठनी एकादशी', 'ଦେବ ଉଠାଣି ଏକାଦଶୀ', 7, 'Shukla', 11, 'sunrise', 'Chaturmas ends.'],
    ['Kartik Purnima', 'कार्तिक पूर्णिमा', 'କାର୍ତ୍ତିକ ପୂର୍ଣ୍ଣିମା', 7, 'Shukla', 15, 'sunrise', 'Kartik Purnima.'],
    ['Prathamashtami', 'प्रथमाष्टमी', 'ପ୍ରଥମାଷ୍ଟମୀ', 8, 'Shukla', 8, 'sunrise', 'Odisha: Margashirsha Shukla Ashtami.']
  ];

  /** Solar festivals: [name, deva, odia, target sign index, note] */
  const SOLAR = [
    ['Makar Sankranti', 'मकर संक्रान्ति', 'ମକର ସଂକ୍ରାନ୍ତି', 9, 'The Sun enters Capricorn — a solar date, not a lunar one.'],
    ['Pana Sankranti (Odia new year)', 'मेष संक्रान्ति', 'ପାନ ସଂକ୍ରାନ୍ତି', 0, 'The Sun enters Aries; the Odia new year.'],
    ['Raja Parba begins', 'रज पर्व', 'ରଜ ପର୍ବ', 3, 'The Sun enters Cancer; Odisha celebrates three days of the earth and of womanhood.'],
    ['Kanya Sankranti', 'कन्या संक्रान्ति', 'କନ୍ୟା ସଂକ୍ରାନ୍ତି', 5, 'The Sun enters Virgo.']
  ];

  const signIndex = lon => Math.floor(E.mod(lon, 360) / 30);

  /** Sidereal Sun sign at an instant. */
  function sunSignAt(utcMs, ayanamsa) {
    const jd = E.julianDay(utcMs);
    return signIndex(E.mod(E.sunLongitude(jd) - E.ayanamsa(jd, ayanamsa || 'Lahiri'), 360));
  }

  /** Elongation (Moon − Sun) at an instant, in degrees. */
  function elongation(utcMs, ayanamsa) {
    const jd = E.julianDay(utcMs);
    const ay = E.ayanamsa(jd, ayanamsa || 'Lahiri');
    const sun = E.mod(E.sunLongitude(jd) - ay, 360);
    const moon = E.mod(E.moonLongitude(jd) - ay, 360);
    return E.mod(moon - sun, 360);
  }

  /** New moons between two instants, bisected to the minute. */
  function newMoons(fromMs, toMs, ayanamsa) {
    const out = [];
    let prev = elongation(fromMs, ayanamsa);
    for (let t = fromMs + DAY; t <= toMs; t += DAY) {
      const cur = elongation(t, ayanamsa);
      if (cur < prev) {                    // wrapped through 0 → a new moon happened
        let lo = t - DAY, hi = t;
        for (let i = 0; i < 40 && hi - lo > 60000; i++) {
          const mid = Math.floor((lo + hi) / 2);
          if (elongation(mid, ayanamsa) < 180) hi = mid; else lo = mid;
        }
        out.push({ at: hi, sunSign: sunSignAt(hi, ayanamsa) });
      }
      prev = cur;
    }
    return out;
  }

  /**
   * The full festival calendar for a year at a place.
   * @param {number} year
   * @param {object} opts {latitude, longitude, utcOffsetMinutes, ayanamsa}
   */
  function festivalsForYear(year, opts) {
    const tz = opts.utcOffsetMinutes || 0;
    const ay = opts.ayanamsa || 'Lahiri';
    const lat = opts.latitude, lon = opts.longitude;
    const newMoonsList = newMoons(Date.UTC(year - 1, 10, 1) - tz * 60000, Date.UTC(year + 1, 2, 1) - tz * 60000, ay);
    // Pisces (11) at the new moon → Chaitra (0)
    const monthOf = sunSign => E.mod(sunSign - 11, 12);

    const events = [];

    // one pass over the year, at local sunrise
    for (let d = 0; d < 366; d++) {
      const noonUtc = Date.UTC(year, 0, 1 + d, 12) - tz * 60000;
      const localDate = new Date(noonUtc + tz * 60000);
      if (localDate.getUTCFullYear() !== year) continue;
      const dateStr = localDate.toISOString().slice(0, 10);
      const jd = E.julianDay(noonUtc);
      const times = E.sunTimes(jd, lat, lon, tz);
      const sunriseUtc = times.sunrise == null
        ? Date.UTC(year, 0, 1 + d, 6) - tz * 60000
        : Date.UTC(year, 0, 1 + d, 0) + times.sunrise * 60000 - tz * 60000;
      const tithiAt = ms => {
        const j = E.julianDay(ms);
        const a = E.ayanamsa(j, ay);
        const d = E.mod(E.moonLongitude(j) - a - (E.sunLongitude(j) - a), 360);
        const idx = Math.min(29, Math.floor(d / 12));
        return { idx, paksha: idx < 15 ? 'Shukla' : 'Krishna', number: idx + 1, rel: (idx % 15) + 1 };
      };
      const midnightOffset = times.sunset == null ? 0 : 0;
      void midnightOffset;
      const at = {
        sunrise: tithiAt(sunriseUtc),
        midday: tithiAt(Date.UTC(year, 0, 1 + d, 12) - tz * 60000),
        evening: tithiAt(Date.UTC(year, 0, 1 + d, 18) + 30 * 60000 - tz * 60000),
        night: tithiAt(Date.UTC(year, 0, 1 + d, 23) + 59 * 60000 - tz * 60000)
      };
      const riseJd = E.julianDay(sunriseUtc);
      const ayR = E.ayanamsa(riseJd, ay);
      const sun = E.mod(E.sunLongitude(riseJd) - ayR, 360);
      const tithi = at.sunrise.idx;
      const paksha = at.sunrise.paksha;
      const tithiNo = at.sunrise.number;

      // the lunation in progress
      let nm = null;
      for (const candidate of newMoonsList) if (candidate.at <= sunriseUtc) nm = candidate;
      const month = nm ? monthOf(nm.sunSign) : null;

      if (month != null) {
        for (const f of LUNAR) {
          const m = f[3], p = f[4], t = f[5], when = f[6];
          const sample = at[when] || at.sunrise;
          // t is the tithi number within its paksha (1..15); 30 means Amavasya
          const matches = m === month && p === sample.paksha && (t === 30 ? sample.idx === 29 : sample.rel === t);
          if (matches) {
            const label = t === 30 ? 'Amavasya' : t === 15 ? 'Purnima' : E.TITHIS[(t - 1) % 15];
            events.push({
              date: dateStr, name: f[0], deva: f[1], odia: f[2],
              kind: 'lunar',
              tithi: `${sample.paksha} ${label}`,
              rule: `${MONTHS[m]} ${p} ${label} · checked at ${when}`,
              note: f[7]
            });
          }
        }
      }

      // solar ingresses: compare today's Sun sign with tomorrow's
      const tomorrowNoon = noonUtc + DAY;
      const todaySign = sunSignAt(noonUtc, ay);
      const tomorrowSign = sunSignAt(tomorrowNoon, ay);
      if (todaySign !== tomorrowSign) {
        for (const s of SOLAR) {
          if (s[3] === tomorrowSign) {
            events.push({
              date: dateStr, name: s[0], deva: s[1], odia: s[2], kind: 'solar',
              tithi: `${paksha} ${tithi === 29 ? 'Amavasya' : tithi === 14 ? 'Purnima' : E.TITHIS[tithi % 15]}`,
              rule: `Sun enters ${E.SIGNS[tomorrowSign].name} (sidereal)`,
              note: s[4]
            });
          }
        }
      }
    }

    // de-duplicate and sort
    const seen = new Set();
    const list = events
      .sort((a, b) => a.date.localeCompare(b.date))
      .filter(e => {
        if (seen.has(e.name)) return false;   // a tithi spanning two sunrises is one festival
        seen.add(e.name);
        return true;
      });

    return {
      year,
      count: list.length,
      events: list,
      upcoming: null,
      months: MONTHS,
      note: 'Computed here from tithi and solar ingress (amanta reckoning), each festival checked at the time the tradition observes it — sunrise, midday (madhyahna) or midnight (nishita). Where a tithi spans two sunrises a panchang may still differ by a day, so the tithi and the check-time are printed with every entry.',
      determinismHash: hash(JSON.stringify({ year, tz, ay, list: list.map(e => e.date + e.name) }))
    };
  }

  /** The next N festivals from a date, possibly rolling into the next year. */
  function upcoming(fromDate, opts, limit) {
    const year = Number(String(fromDate).slice(0, 4));
    const a = festivalsForYear(year, opts).events;
    const b = festivalsForYear(year + 1, opts).events;
    const all = [...a, ...b].filter(e => e.date >= fromDate);
    return all.slice(0, limit || 6).map(e => Object.assign({}, e, {
      daysAway: Math.round((Date.parse(e.date) - Date.parse(fromDate)) / DAY)
    }));
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  return { LUNAR, SOLAR, MONTHS, MONTHS_DEVA, MONTHS_ODIA, festivalsForYear, upcoming, newMoons, sunSignAt, hash };
});
