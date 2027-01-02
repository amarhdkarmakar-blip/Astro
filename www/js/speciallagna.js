/* Satya · विशेष लग्न · special lagnas (UMD, pure)
 *
 * Five additional reference points from Brihat Parashara Hora Shastra ch. 5
 * (Special Lagnas) and the Indu Lagna passage:
 *
 *   • Bhava Lagna  — one sign per 5 ghatis (120 min) from sunrise, added to
 *                    the Sun's longitude at sunrise (BPHS 5.2–3).
 *   • Hora Lagna   — one sign per 2½ ghatis (60 min) (BPHS 5.4–5). Wealth.
 *   • Ghati Lagna  — one sign per ghati (24 min) (BPHS 5.6–8). Power.
 *   • Indu Lagna   — the wealth ascendant: add the kalas of the lords of the
 *                    9th from the Lagna and the 9th from the Moon
 *                    (Sun 30, Moon 16, Mars 6, Mercury 8, Jupiter 10,
 *                    Venus 12, Saturn 1 — Rahu/Ketu have none), take the
 *                    remainder mod 12 (0 counts as 12), and count that many
 *                    signs from the Moon's sign, the Moon's sign counting as 1.
 *   • Chandra Lagna — the Moon's own sign read as the first house; the chart
 *                    the way the mind reads it, not the way the horizon does.
 *
 * BPHS anchors the first three to the Sun *as at sunrise* — not to the natal
 * Lagna — and the vedic day runs sunrise to sunrise, so a birth after
 * midnight but before sunrise measures from the previous morning's sunrise.
 * The elapsed ghatis and every advance are printed so the arithmetic can be
 * checked by hand.
 *
 * Pranapada, Varnada and Sree Lagna are deliberately NOT computed: their
 * published recensions genuinely disagree (Pranapada's count and Varnada's
 * odd/even direction both differ between printings), and Satya does not
 * print a confident wrong number — the same reason D5/D6/D8/D11 are left out.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(E);
  if (isNode) module.exports = api;
  else root.SatyaSpecialLagna = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const CITATION = 'BPHS ch. 5, verses 2–8 (Bhava, Hora, Ghati Lagna) · the BPHS Indu Lagna (Moon-yoga) passage';
  const OMISSION = 'Pranapada, Varnada and Sree Lagna are omitted on purpose: their recensions disagree, and Satya does not print a confident wrong point.';

  /** BPHS Indu Lagna kalas. Rahu and Ketu carry none, and only sign lords enter. */
  const KALAS = { Sun: 30, Moon: 16, Mars: 6, Mercury: 8, Jupiter: 10, Venus: 12, Saturn: 1 };

  const GHATI_MIN = 24;                 // one ghati = 24 minutes
  const RATE_PER_GHATI = { Bhava: 5, Hora: 2.5, Ghati: 1 };   // ghatis per sign

  const mod = (x, m) => ((x % m) + m) % m;

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /**
   * Indu Lagna sign (0-based), pure and table-testable.
   * Remainder 0 counts as 12; the Moon's sign counts as 1.
   */
  function induLagnaSign(lagnaSign, moonSign) {
    const ninthFrom = s => mod(s + 8, 12);
    const kala = s => KALAS[E.SIGNS[ninthFrom(s)].lord];
    const total = kala(lagnaSign) + kala(moonSign);
    const remainder = total % 12 || 12;
    return {
      lagnaNinthLord: E.SIGNS[ninthFrom(lagnaSign)].lord,
      moonNinthLord: E.SIGNS[ninthFrom(moonSign)].lord,
      lagnaKala: kala(lagnaSign), moonKala: kala(moonSign),
      total, remainder,
      sign: mod(moonSign + remainder - 1, 12)
    };
  }

  /** Houses from any reference sign (whole-sign, 1-based). */
  const houseFrom = (sign, fromSign) => mod(sign - fromSign, 12) + 1;

  function fmtDeg(lon) {
    const d = mod(lon, 30);
    return `${String(Math.floor(d)).padStart(2, '0')}°${String(Math.floor((d % 1) * 60)).padStart(2, '0')}'`;
  }

  /** Sunrise/sunset of a local civil date as UTC instants + clock labels. */
  function sunTimesFor(localDate, latitude, longitudeEast, utcOffsetMinutes) {
    const jd = E.julianDay(E.toUtcMs(localDate + 'T12:00', utcOffsetMinutes));
    const times = E.sunTimes(jd, latitude, longitudeEast, utcOffsetMinutes);
    if (times.sunrise == null) return { polar: times.polar || 'day', sunrise: null, sunset: null };
    // sunTimes returns local clock minutes for that civil date; the UTC instant
    // is UTC-midnight of the date plus (local minutes − offset).
    const day0 = E.toUtcMs(localDate + 'T00:00', 0);
    return {
      polar: null,
      sunrise: day0 + (times.sunrise - utcOffsetMinutes) * 60000,
      sunset: day0 + (times.sunset - utcOffsetMinutes) * 60000,
      sunriseClock: `${String(Math.floor(mod(times.sunrise, 1440) / 60)).padStart(2, '0')}:${String(mod(Math.round(times.sunrise), 1440) % 60).padStart(2, '0')}`
    };
  }

  function shiftDate(localDate, days) {
    const d = new Date(localDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }

  /**
   * The five special lagnas for a birth profile. Polar sunrise returns
   * `unavailable` with the reason; the Lagna-dependent points (Indu, Chandra)
   * still work, so only the sunrise-anchored three are withheld.
   */
  function compute(profile) {
    if (!profile || typeof profile !== 'object') throw new Error('Birth profile is required');
    const lat = Number(profile.latitude), lon = Number(profile.longitude);
    if (!isFinite(lat) || lat < -90 || lat > 90) throw new Error('Latitude must be between -90 and 90');
    if (!isFinite(lon) || lon < -180 || lon > 180) throw new Error('Longitude must be between -180 and 180');
    const tz = Number(profile.utcOffsetMinutes);
    const ay = profile.ayanamsa || 'Lahiri';
    const birthUtc = E.toUtcMs(profile.birthDateTime, tz);
    const birthJd = E.julianDay(birthUtc);
    const localDate = String(profile.birthDateTime).slice(0, 10);

    const lagna = E.ascendantLongitude(birthJd, lat, lon, ay);
    const lagnaSign = Math.floor(lagna / 30);
    const pos = E.siderealPositions(birthJd, ay);
    const moon = mod(pos.Moon, 360);
    const moonSign = Math.floor(moon / 30);

    // Natal lord → natal sign lookup, so each card can say where the lord sits.
    const lordSign = {};
    for (const g of Object.keys(pos)) {
      if (g === 'ayanamsa') continue;
      lordSign[g] = Math.floor(mod(pos[g], 360) / 30);
    }

    const rowFor = (name, longitude, elapsedGhatis, ratePerGhati, use) => ({
      name, longitude,
      sign: Math.floor(mod(longitude, 360) / 30),
      signName: E.SIGNS[Math.floor(mod(longitude, 360) / 30)].name,
      formattedDegree: fmtDeg(longitude),
      lord: E.SIGNS[Math.floor(mod(longitude, 360) / 30)].lord,
      lordSign: lordSign[E.SIGNS[Math.floor(mod(longitude, 360) / 30)].lord],
      working: `${elapsedGhatis.toFixed(2)} ghatis ÷ ${ratePerGhati} = ${(elapsedGhatis / ratePerGhati).toFixed(2)} signs`,
      use
    });

    const indu = induLagnaSign(lagnaSign, moonSign);
    const chandraHouses = Array.from({ length: 12 }, (_, i) => {
      const sign = mod(moonSign + i, 12);
      return {
        house: i + 1, sign, signName: E.SIGNS[sign].name, lord: E.SIGNS[sign].lord,
        planets: Object.keys(pos).filter(g => g !== 'ayanamsa' && Math.floor(mod(pos[g], 360) / 30) === sign)
      };
    });

    const out = {
      lagna: { longitude: lagna, sign: lagnaSign, signName: E.SIGNS[lagnaSign].name, formattedDegree: fmtDeg(lagna) },
      moon: { longitude: moon, sign: moonSign, signName: E.SIGNS[moonSign].name, formattedDegree: fmtDeg(moon) },
      indu: {
        ...indu,
        signName: E.SIGNS[indu.sign].name,
        lord: E.SIGNS[indu.sign].lord,
        lordSign: lordSign[E.SIGNS[indu.sign].lord],
        houseFromLagna: houseFrom(indu.sign, lagnaSign),
        houseFromMoon: houseFrom(indu.sign, moonSign),
        working: `9th from Lagna is ${E.SIGNS[mod(lagnaSign + 8, 12)].name} → ${indu.lagnaNinthLord} (${indu.lagnaKala} kalas); 9th from Moon is ${E.SIGNS[mod(moonSign + 8, 12)].name} → ${indu.moonNinthLord} (${indu.moonKala}); ${indu.lagnaKala}+${indu.moonKala} = ${indu.total}, ÷ 12 leaves ${indu.remainder}; count ${indu.remainder} from ${E.SIGNS[moonSign].name}`,
        method: 'SAV method some practitioners add: read the Sarvashtakavarga of the 2nd, 10th and 11th from the Indu Lagna; all three at 27+ bindus is the classical-reading threshold for strong material support. A practitioner method, not BPHS — labelled as such.',
        methodSigns: [mod(indu.sign + 1, 12), mod(indu.sign + 9, 12), mod(indu.sign + 10, 12)]
      },
      chandra: {
        sign: moonSign, signName: E.SIGNS[moonSign].name, houses: chandraHouses
      },
      citation: CITATION, omission: OMISSION, kalas: KALAS
    };

    // The sunrise-anchored trio. The vedic day runs sunrise to sunrise, so the
    // elapsed time is measured from the sunrise at or before the birth.
    const today = sunTimesFor(localDate, lat, lon, tz);
    let sunriseUtc = null, sunriseClock = null, vedicDate = localDate;
    if (birthUtc < today.sunrise) {
      // Born after midnight but before sunrise: measure from yesterday's sunrise.
      vedicDate = shiftDate(localDate, -1);
      const previous = sunTimesFor(vedicDate, lat, lon, tz);
      if (previous.polar) {
        out.unavailable = 'No sunrise the day before the birth at this latitude — the sunrise-anchored lagnas cannot be measured.';
      } else {
        sunriseUtc = previous.sunrise;
        sunriseClock = previous.sunriseClock;
      }
    } else if (today.polar) {
      out.unavailable = 'No sunrise on the birth date at this latitude — Bhava, Hora and Ghati Lagna are anchored to sunrise and do not exist there. Indu and Chandra Lagna above are unaffected.';
    } else {
      sunriseUtc = today.sunrise;
      sunriseClock = today.sunriseClock;
    }
    if (sunriseUtc) {
      const elapsedMin = (birthUtc - sunriseUtc) / 60000;
      if (elapsedMin < 0) throw new Error('Elapsed time from sunrise must not be negative');
      const elapsedGhatis = elapsedMin / GHATI_MIN;
      const sunriseJd = E.julianDay(sunriseUtc);
      const sunAtSunrise = mod(E.sunLongitude(sunriseJd) - E.ayanamsa(sunriseJd, ay), 360);
      out.sunrise = {
        instantClock: sunriseClock,
        vedicDate,
        sunLongitude: sunAtSunrise,
        sunSignName: E.SIGNS[Math.floor(sunAtSunrise / 30)].name
      };
        out.elapsed = { minutes: elapsedMin, ghatis: Math.round(elapsedGhatis * 100) / 100, birthKind: birthUtc < today.sunrise ? 'night (measured from the previous sunrise)' : 'day' };
        out.bhava = rowFor('Bhava Lagna', mod(sunAtSunrise + 30 * elapsedMin / 120, 360), elapsedGhatis, RATE_PER_GHATI.Bhava, 'The self in action');
        out.hora = rowFor('Hora Lagna', mod(sunAtSunrise + 30 * elapsedMin / 60, 360), elapsedGhatis, RATE_PER_GHATI.Hora, 'Wealth and resources (Jaimini reads this for gains)');
        out.ghati = rowFor('Ghati Lagna', mod(sunAtSunrise + 30 * elapsedMin / 24, 360), elapsedGhatis, RATE_PER_GHATI.Ghati, 'Power, status, authority');
        out.determinismHash = hash(JSON.stringify({
          birthUtc, ay, sunAtSunrise: Math.round(sunAtSunrise * 1e6), lagna: Math.round(lagna * 1e6), moon: Math.round(moon * 1e6),
          bhava: Math.round(out.bhava.longitude * 1e6), hora: Math.round(out.hora.longitude * 1e6), ghati: Math.round(out.ghati.longitude * 1e6),
          indu: indu.sign
        }));
    }
    if (!out.determinismHash) {
      out.determinismHash = hash(JSON.stringify({ birthUtc, ay, lagna: Math.round(lagna * 1e6), moon: Math.round(moon * 1e6), indu: indu.sign }));
    }
    return out;
  }

  return { compute, induLagnaSign, houseFrom, KALAS, RATE_PER_GHATI, CITATION, OMISSION, hash };
});
