/* Satya · आकाश · Sky Lab (UMD, pure, offline)
 *
 * A factual astronomy layer, deliberately separate from the interpretive
 * astrology rules. It measures the Moon and the bright planets in the sky at
 * one instant, solves the next Moon phases and moonrise/moonset crossings, and
 * exports those events to a calendar. No almanac, account, network or randomness.
 *
 * Coordinates are apparent geocentric ecliptic-of-date positions from the same
 * VSOP87 / ELP-2000 core as the kundli. Horizontal coordinates include the
 * observer's geocentric parallax; rise/set uses Meeus' standard lunar horizon
 * (upper limb + ordinary refraction). Altitudes are geometric unless a rise/set
 * event is explicitly named.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const E = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const PLACES = isNode ? require('./places.js') : root.SatyaPlaces;
  const api = factory(E, PLACES);
  if (isNode) module.exports = api;
  else root.SatyaSky = api;
})(typeof self !== 'undefined' ? self : this, function (E, PLACES) {
  'use strict';

  const P = E.precise;
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const DAY = 86400000;
  const AU_KM = 149597870.7;
  const EARTH_RADIUS_KM = 6378.14;
  const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
  const PHASES = [
    { target: 0, key: 'new', name: 'New Moon' },
    { target: 90, key: 'first', name: 'First Quarter' },
    { target: 180, key: 'full', name: 'Full Moon' },
    { target: 270, key: 'last', name: 'Last Quarter' }
  ];

  const mod = (x, m) => ((x % m) + m) % m;
  const round = (x, n) => { const f = Math.pow(10, n); return Math.round(x * f) / f; };
  const angleDelta = (a, b) => mod(a - b + 180, 360) - 180;
  const sin = d => Math.sin(d * DEG);
  const cos = d => Math.cos(d * DEG);
  const tan = d => Math.tan(d * DEG);

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  function checkLocation(input) {
    const p = input || {};
    const latitude = Number(p.latitude), longitude = Number(p.longitude);
    if (!isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error('Latitude must be between -90 and 90');
    if (!isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error('Longitude must be between -180 and 180');
    return {
      latitude, longitude,
      zoneId: p.zoneId || '',
      utcOffsetMinutes: Number(p.utcOffsetMinutes) || 0,
      place: p.place || 'this place'
    };
  }

  /** The zone's actual offset at the event, not the birth date's fixed offset. */
  function offsetAt(location, at) {
    const p = checkLocation(location);
    if (p.zoneId && PLACES.STANDARD[p.zoneId] !== undefined) return PLACES.offsetFor(p.zoneId, at);
    return p.utcOffsetMinutes;
  }

  function localInfo(at, location) {
    const off = offsetAt(location, at);
    const d = new Date(at + off * 60000);
    const iso = d.toISOString();
    return { at, offsetMinutes: off, date: iso.slice(0, 10), time: iso.slice(11, 16), utc: new Date(at).toISOString() };
  }

  /** Geocentric apparent position. Distances are km for every body. */
  function bodyPosition(name, at) {
    const jd = E.julianDay(at), jdTT = P.toTT(jd);
    let lon, lat, distKm;
    if (name === 'Sun') {
      const earth = P.heliocentric('Earth', jdTT);
      lon = P.sunLongitude(jd);
      lat = -earth.lat;
      distKm = earth.r * AU_KM;
    } else if (name === 'Moon') {
      const moon = P.moonPosition(jd);
      lon = moon.lon; lat = moon.lat; distKm = moon.dist;
    } else {
      if (!BODIES.includes(name)) throw new Error('Unsupported sky body: ' + name);
      const planet = P.geocentric(name, jdTT);
      lon = planet.lon; lat = planet.lat; distKm = planet.dist * AU_KM;
    }
    return { name, at, jd, jdTT, lon: mod(lon, 360), lat, distKm };
  }

  /** Ecliptic of date -> equatorial of date, using true obliquity. */
  function equatorial(body) {
    const eps = P.trueObliquity(body.jdTT) * DEG;
    const l = body.lon * DEG, b = body.lat * DEG;
    const x = Math.cos(b) * Math.cos(l);
    const y = Math.cos(b) * Math.sin(l) * Math.cos(eps) - Math.sin(b) * Math.sin(eps);
    const z = Math.cos(b) * Math.sin(l) * Math.sin(eps) + Math.sin(b) * Math.cos(eps);
    return { ra: mod(Math.atan2(y, x) * RAD, 360), dec: Math.asin(z) * RAD, x, y, z };
  }

  function horizontalFromVector(x, y, z, at, location, theta) {
    const p = checkLocation(location);
    const phi = p.latitude * DEG;
    const range = Math.hypot(x, y, z);
    const ra = mod(Math.atan2(y, x) * RAD, 360);
    const dec = Math.asin(z / range) * RAD;
    const hour = (theta - ra) * DEG;
    const altitude = Math.asin(Math.sin(phi) * Math.sin(dec * DEG)
      + Math.cos(phi) * Math.cos(dec * DEG) * Math.cos(hour)) * RAD;
    // North through east, with the conventional meridian atan2 correction.
    const azimuth = mod(Math.atan2(Math.sin(hour),
      Math.cos(hour) * Math.sin(phi) - Math.tan(dec * DEG) * Math.cos(phi)) * RAD + 180, 360);
    return { altitude, azimuth, rightAscension: ra, declination: dec, distanceKm: range, hourAngle: mod(theta - ra + 180, 360) - 180 };
  }

  /**
   * Horizontal coordinates at a place. With topocentric=true (the default), the
   * observer's Earth-radius vector is subtracted, which matters for the Moon.
   */
  function horizontal(body, at, location, topocentric) {
    const p = checkLocation(location);
    const eq = equatorial(body);
    const theta = mod(P.gast(E.julianDay(at)) + p.longitude, 360);
    const r = body.distKm;
    let x = r * eq.x, y = r * eq.y, z = r * eq.z;
    if (topocentric !== false) {
      const phi = p.latitude * DEG, th = theta * DEG;
      x -= EARTH_RADIUS_KM * Math.cos(phi) * Math.cos(th);
      y -= EARTH_RADIUS_KM * Math.cos(phi) * Math.sin(th);
      z -= EARTH_RADIUS_KM * Math.sin(phi);
    }
    return horizontalFromVector(x, y, z, at, p, theta);
  }

  function phaseName(elongation) {
    const a = mod(elongation, 360);
    if (a < 22.5 || a >= 337.5) return 'New Moon';
    if (a < 67.5) return 'Waxing Crescent';
    if (a < 112.5) return 'First Quarter';
    if (a < 157.5) return 'Waxing Gibbous';
    if (a < 202.5) return 'Full Moon';
    if (a < 247.5) return 'Waning Gibbous';
    if (a < 292.5) return 'Last Quarter';
    return 'Waning Crescent';
  }

  /** Elongation at Earth, in degrees, increasing from new -> full -> new. */
  function elongationAt(at) {
    return mod(bodyPosition('Moon', at).lon - bodyPosition('Sun', at).lon, 360);
  }

  /** Moon phase and illuminated fraction, including the finite Sun/Moon distances. */
  function phaseAt(at) {
    const sun = bodyPosition('Sun', at), moon = bodyPosition('Moon', at);
    const elongation = mod(moon.lon - sun.lon, 360);
    const cosElong = cos(moon.lat) * cos(angleDelta(moon.lon, sun.lon));
    const sinElong = Math.sqrt(Math.max(0, 1 - cosElong * cosElong));
    // Meeus 48.3: phase angle i at the Moon; k=(1+cos i)/2.
    let phaseAngle = Math.atan((sun.distKm * sinElong) / (moon.distKm - sun.distKm * cosElong)) * RAD;
    if (phaseAngle < 0) phaseAngle += 180;
    const illumination = (1 + Math.cos(phaseAngle * DEG)) / 2;
    return {
      at, elongation: round(elongation, 5), phaseAngle: round(phaseAngle, 5),
      illumination: round(illumination * 100, 2), fraction: round(illumination, 5),
      name: phaseName(elongation), waxing: elongation < 180,
      moonDistanceKm: round(moon.distKm, 1), sunDistanceKm: round(sun.distKm, 1)
    };
  }

  function snapshot(at, location) {
    const when = isFinite(at) ? at : Date.now();
    const p = checkLocation(location);
    const bodies = BODIES.map(name => {
      const b = bodyPosition(name, when);
      const h = horizontal(b, when, p, true);
      return {
        name, longitude: round(b.lon, 5), latitude: round(b.lat, 5),
        signName: E.SIGNS[Math.floor(b.lon / 30)].name,
        degreeInSign: round(mod(b.lon, 30), 3),
        distanceKm: round(b.distKm, 1),
        altitude: round(h.altitude, 3), azimuth: round(h.azimuth, 3),
        rightAscension: round(h.rightAscension, 4), declination: round(h.declination, 4),
        aboveHorizon: h.altitude > 0,
        // A geometric centre above the horizon is not a promise of visibility:
        // daylight, terrain, twilight and atmospheric extinction are separate.
        visibleGeometrically: h.altitude > -0.833
      };
    });
    const phase = phaseAt(when);
    const result = {
      at: when, location: p, local: localInfo(when, p), bodies, phase,
      notes: [
        'Astronomy, not astrology: these are measured positions, not a prediction about your day.',
        'Altitude and azimuth are geometric and topocentric; they do not include terrain, clouds or local light pollution.',
        'Rise/set events use the standard upper-limb/refraction horizon; the live altitude readout does not.'
      ]
    };
    result.determinismHash = hash(JSON.stringify({
      at: Math.floor(when / 1000), lat: p.latitude, lon: p.longitude,
      bodies: bodies.map(b => [b.name, Math.round(b.longitude * 1e5), Math.round(b.altitude * 1e3)]),
      phase: [phase.elongation, phase.illumination]
    }));
    return result;
  }

  function solvePhaseCrossing(a, b, target) {
    let lo = a, hi = b;
    let flo = angleDelta(elongationAt(lo), target);
    for (let i = 0; i < 42; i++) {
      const mid = (lo + hi) / 2, fm = angleDelta(elongationAt(mid), target);
      if ((flo < 0 && fm >= 0) || (flo >= 0 && fm < 0)) hi = mid;
      else { lo = mid; flo = fm; }
    }
    return Math.round((lo + hi) / 2 / 1000) * 1000;
  }

  /** The next exact new/quarter/full/quarter instants, solved from the ephemeris. */
  function nextPhases(from, location, count) {
    const start = isFinite(from) ? from : Date.now();
    const p = checkLocation(location);
    const wanted = Math.max(1, Math.min(24, count || 8));
    const events = [];
    const step = 6 * 3600000;
    const end = start + wanted * 16 * DAY;
    let previousAt = start, previousPhase = elongationAt(start);
    for (let at = start + step; at <= end && events.length < wanted; at += step) {
      const currentPhase = elongationAt(at);
      for (const phase of PHASES) {
        const before = angleDelta(previousPhase, phase.target);
        const after = angleDelta(currentPhase, phase.target);
        // A negative-to-positive crossing is the increasing phase reaching the
        // target. The span guard rejects a wrap at 0/360, not a real crossing.
        if (before < 0 && after >= 0 && after - before < 45) {
          const solved = solvePhaseCrossing(previousAt, at, phase.target);
          if (solved > start + 500 && !events.some(e => e.at === solved && e.key === phase.key)) {
            events.push({ at: solved, key: phase.key, name: phase.name, target: phase.target, local: localInfo(solved, p) });
          }
        }
      }
      previousAt = at; previousPhase = currentPhase;
    }
    events.sort((a, b) => a.at - b.at);
    return events.slice(0, wanted);
  }

  /** Meeus' standard geocentric lunar horizon signal (upper limb + refraction). */
  function moonHorizonSignal(at, location) {
    const p = checkLocation(location);
    const moon = bodyPosition('Moon', at);
    const h = horizontal(moon, at, p, false);
    const parallax = Math.asin(EARTH_RADIUS_KM / moon.distKm) * RAD;
    const standardHorizon = 0.7275 * parallax - 0.5667;
    return h.altitude - standardHorizon;
  }

  function solveMoonCrossing(a, b, location, kind) {
    let lo = a, hi = b;
    let flo = moonHorizonSignal(lo, location);
    for (let i = 0; i < 38; i++) {
      const mid = (lo + hi) / 2, fm = moonHorizonSignal(mid, location);
      if (kind === 'rise' ? (flo < 0 && fm >= 0) || (flo >= 0 && fm < 0) : (flo > 0 && fm <= 0) || (flo <= 0 && fm > 0)) hi = mid;
      else { lo = mid; flo = fm; }
    }
    return Math.round((lo + hi) / 2 / 1000) * 1000;
  }

  /** Next rise/set crossings, in chronological order. Polar no-event is honest. */
  function nextMoonEvents(from, location, count) {
    const start = isFinite(from) ? from : Date.now();
    const p = checkLocation(location);
    const wanted = Math.max(1, Math.min(12, count || 4));
    const events = [], step = 3600000, end = start + 14 * DAY;
    let previousAt = start, previous = moonHorizonSignal(start, p);
    for (let at = start + step; at <= end && events.length < wanted; at += step) {
      const current = moonHorizonSignal(at, p);
      for (const kind of ['rise', 'set']) {
        const crossed = kind === 'rise'
          ? previous < 0 && current >= 0
          : previous > 0 && current <= 0;
        if (crossed) {
          const solved = solveMoonCrossing(previousAt, at, p, kind);
          if (solved > start + 500 && !events.some(e => e.at === solved && e.kind === kind)) {
            events.push({ at: solved, kind, name: kind === 'rise' ? 'Moonrise' : 'Moonset', local: localInfo(solved, p) });
          }
        }
      }
      previousAt = at; previous = current;
    }
    events.sort((a, b) => a.at - b.at);
    return events.slice(0, wanted);
  }

  /* ---------------- RFC 5545 calendar export ---------------- */
  const pad2 = n => String(n).padStart(2, '0');
  function icsStamp(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate())
      + 'T' + pad2(d.getUTCHours()) + pad2(d.getUTCMinutes()) + pad2(d.getUTCSeconds()) + 'Z';
  }
  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function utf8Length(ch) {
    const c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  function fold(line) {
    const parts = []; let cur = '', bytes = 0;
    for (const ch of String(line)) {
      const w = utf8Length(ch);
      if (bytes + w > 75) { parts.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += w;
    }
    parts.push(cur);
    return parts.join('\r\n');
  }

  /** Stable-UID, CRLF, 75-octet-folded calendar for phases or moon events. */
  function toICS(events, opts) {
    const list = (events || []).slice().sort((a, b) => a.at - b.at);
    const o = opts || {};
    const stamp = icsStamp(o.stamp == null ? (list.length ? list[0].at : 0) : o.stamp);
    const uidBase = o.hash || hash(JSON.stringify(list.map(e => [e.at, e.key || e.kind])));
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Satya//Sky Lab//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEscape(o.name || 'Satya · Sky Lab'),
      'X-WR-CALDESC:' + icsEscape('Astronomical events computed locally by Satya; not astrological predictions.'),
      'X-SATYA-HASH:' + uidBase
    ];
    list.forEach((event, i) => {
      const kind = event.key || event.kind || 'event';
      const summary = event.name || kind;
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + uidBase + '-' + i + '@satya',
        'DTSTAMP:' + stamp,
        'DTSTART:' + icsStamp(event.at),
        'DURATION:PT15M',
        'SUMMARY:' + icsEscape('Satya · ' + summary),
        'DESCRIPTION:' + icsEscape('Computed from Satya\'s local VSOP87/ELP-2000 ephemeris. Astronomical event, not an astrological prediction.'),
        'CATEGORIES:' + icsEscape('Satya,' + kind),
        'TRANSP:TRANSPARENT', 'STATUS:CONFIRMED', 'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  return {
    BODIES, PHASES, DAY, AU_KM, EARTH_RADIUS_KM,
    mod, angleDelta, hash, checkLocation, offsetAt, localInfo,
    bodyPosition, equatorial, horizontalFromVector, horizontal, phaseAt, elongationAt, snapshot,
    nextPhases, nextMoonEvents, moonHorizonSignal, toICS,
    icsStamp, icsEscape, fold
  };
});
