/* Satya · स्थान · city atlas with real time-zone and DST handling (UMD, pure)
 *
 * The most common silent error in astrology apps: a birth time entered in local
 * clock time for a date when that zone was on daylight saving. Satya stores a
 * zone, computes the offset *for that birth date*, and shows what it applied.
 *
 * The DST rules are the statutory ones, encoded rather than guessed:
 *   EU/UK    last Sunday of March 01:00 UTC → last Sunday of October 01:00 UTC
 *   US/Canada  2007+: 2nd Sunday of March → 1st Sunday of November (local 02:00)
 *              earlier: 1st Sunday of April → last Sunday of October
 *   Australia 1st Sunday of October → 1st Sunday of April (NSW, VIC, TAS, SA, ACT)
 *   New Zealand last Sunday of September → 1st Sunday of April
 * India has had no DST since 1945 and a single zone, so IST is constant — which
 * is why most Indian charts are safe and every chart born abroad may not be.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaPlaces = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const HOUR = 3600000;

  /** [name, latitude, longitude, zoneId] — India first, then the diaspora. */
  const CITIES = [
    // Odisha (the user's own region, and the deepest coverage on purpose)
    ['Bhubaneswar', 20.2961, 85.8245, 'Asia/Kolkata'],
    ['Cuttack', 20.4625, 85.8830, 'Asia/Kolkata'],
    ['Keonjhar', 21.6289, 85.5813, 'Asia/Kolkata'],
    ['Rourkela', 22.2604, 84.8536, 'Asia/Kolkata'],
    ['Sambalpur', 21.4669, 83.9812, 'Asia/Kolkata'],
    ['Puri', 19.8135, 85.8312, 'Asia/Kolkata'],
    ['Balasore', 21.4934, 86.9335, 'Asia/Kolkata'],
    ['Berhampur', 19.3150, 84.7941, 'Asia/Kolkata'],
    ['Angul', 20.8400, 85.1019, 'Asia/Kolkata'],
    ['Baripada', 21.9333, 86.7333, 'Asia/Kolkata'],
    // India
    ['Delhi', 28.6139, 77.2090, 'Asia/Kolkata'],
    ['Mumbai', 19.0760, 72.8777, 'Asia/Kolkata'],
    ['Bengaluru', 12.9716, 77.5946, 'Asia/Kolkata'],
    ['Chennai', 13.0827, 80.2707, 'Asia/Kolkata'],
    ['Kolkata', 22.5726, 88.3639, 'Asia/Kolkata'],
    ['Hyderabad', 17.3850, 78.4867, 'Asia/Kolkata'],
    ['Pune', 18.5204, 73.8567, 'Asia/Kolkata'],
    ['Jaipur', 26.9124, 75.7873, 'Asia/Kolkata'],
    ['Ahmedabad', 23.0225, 72.5714, 'Asia/Kolkata'],
    ['Lucknow', 26.8467, 80.9462, 'Asia/Kolkata'],
    ['Kanpur', 26.4499, 80.3319, 'Asia/Kolkata'],
    ['Nagpur', 21.1458, 79.0882, 'Asia/Kolkata'],
    ['Indore', 22.7196, 75.8577, 'Asia/Kolkata'],
    ['Bhopal', 23.2599, 77.4126, 'Asia/Kolkata'],
    ['Patna', 25.5941, 85.1376, 'Asia/Kolkata'],
    ['Ranchi', 23.3441, 85.3096, 'Asia/Kolkata'],
    ['Guwahati', 26.1445, 91.7362, 'Asia/Kolkata'],
    ['Varanasi', 25.3176, 82.9739, 'Asia/Kolkata'],
    ['Prayagraj', 25.4358, 81.8463, 'Asia/Kolkata'],
    ['Agra', 27.1767, 78.0081, 'Asia/Kolkata'],
    ['Amritsar', 31.6340, 74.8723, 'Asia/Kolkata'],
    ['Chandigarh', 30.7333, 76.7794, 'Asia/Kolkata'],
    ['Dehradun', 30.3165, 78.0322, 'Asia/Kolkata'],
    ['Shimla', 31.1048, 77.1734, 'Asia/Kolkata'],
    ['Jammu', 32.7266, 74.8570, 'Asia/Kolkata'],
    ['Srinagar', 34.0837, 74.7973, 'Asia/Kolkata'],
    ['Raipur', 21.2514, 81.6296, 'Asia/Kolkata'],
    ['Jabalpur', 23.1815, 79.9864, 'Asia/Kolkata'],
    ['Surat', 21.1702, 72.8311, 'Asia/Kolkata'],
    ['Vadodara', 22.3072, 73.1812, 'Asia/Kolkata'],
    ['Rajkot', 22.3039, 70.8022, 'Asia/Kolkata'],
    ['Kochi', 9.9312, 76.2673, 'Asia/Kolkata'],
    ['Thiruvananthapuram', 8.5241, 76.9366, 'Asia/Kolkata'],
    ['Coimbatore', 11.0168, 76.9558, 'Asia/Kolkata'],
    ['Madurai', 9.9252, 78.1198, 'Asia/Kolkata'],
    ['Mysuru', 12.2958, 76.6394, 'Asia/Kolkata'],
    ['Visakhapatnam', 17.6868, 83.2185, 'Asia/Kolkata'],
    ['Vijayawada', 16.5062, 80.6480, 'Asia/Kolkata'],
    ['Tirupati', 13.6288, 79.4192, 'Asia/Kolkata'],
    ['Pondicherry', 11.9416, 79.8083, 'Asia/Kolkata'],
    ['Shillong', 25.5788, 91.8933, 'Asia/Kolkata'],
    ['Imphal', 24.8170, 93.9368, 'Asia/Kolkata'],
    ['Aizawl', 23.7271, 92.7176, 'Asia/Kolkata'],
    ['Agartala', 23.8315, 91.2868, 'Asia/Kolkata'],
    ['Itanagar', 27.0844, 93.6053, 'Asia/Kolkata'],
    ['Gangtok', 27.3389, 88.6065, 'Asia/Kolkata'],
    ['Panaji', 15.4909, 73.8278, 'Asia/Kolkata'],
    ['Port Blair', 11.6234, 92.7265, 'Asia/Kolkata'],
    ['Leh', 34.1526, 77.5771, 'Asia/Kolkata'],
    // neighbours
    ['Kathmandu', 27.7172, 85.3240, 'Asia/Kathmandu'],
    ['Colombo', 6.9271, 79.8612, 'Asia/Colombo'],
    ['Dhaka', 23.8103, 90.4125, 'Asia/Dhaka'],
    ['Karachi', 24.8607, 67.0011, 'Asia/Karachi'],
    ['Lahore', 31.5204, 74.3587, 'Asia/Karachi'],
    ['Dubai', 25.2048, 55.2708, 'Asia/Dubai'],
    ['Muscat', 23.5880, 58.3829, 'Asia/Muscat'],
    ['Doha', 25.2854, 51.5310, 'Asia/Qatar'],
    ['Riyadh', 24.7136, 46.6753, 'Asia/Riyadh'],
    ['Kuwait City', 29.3759, 47.9774, 'Asia/Kuwait'],
    ['Singapore', 1.3521, 103.8198, 'Asia/Singapore'],
    ['Kuala Lumpur', 3.1390, 101.6869, 'Asia/Kuala_Lumpur'],
    ['Bangkok', 13.7563, 100.5018, 'Asia/Bangkok'],
    ['Hong Kong', 22.3193, 114.1694, 'Asia/Hong_Kong'],
    ['Tokyo', 35.6762, 139.6503, 'Asia/Tokyo'],
    ['Sydney', -33.8688, 151.2093, 'Australia/Sydney'],
    ['Melbourne', -37.8136, 144.9631, 'Australia/Melbourne'],
    ['Brisbane', -27.4698, 153.0251, 'Australia/Brisbane'],
    ['Perth', -31.9505, 115.8605, 'Australia/Perth'],
    ['Auckland', -36.8485, 174.7633, 'Pacific/Auckland'],
    // Europe / UK
    ['London', 51.5074, -0.1278, 'Europe/London'],
    ['Birmingham', 52.4862, -1.8904, 'Europe/London'],
    ['Manchester', 53.4808, -2.2426, 'Europe/London'],
    ['Dublin', 53.3498, -6.2603, 'Europe/Dublin'],
    ['Paris', 48.8566, 2.3522, 'Europe/Paris'],
    ['Berlin', 52.5200, 13.4050, 'Europe/Berlin'],
    ['Frankfurt', 50.1109, 8.6821, 'Europe/Berlin'],
    ['Amsterdam', 52.3676, 4.9041, 'Europe/Amsterdam'],
    ['Brussels', 50.8503, 4.3517, 'Europe/Brussels'],
    ['Rome', 41.9028, 12.4964, 'Europe/Rome'],
    ['Madrid', 40.4168, -3.7038, 'Europe/Madrid'],
    ['Lisbon', 38.7223, -9.1393, 'Europe/Lisbon'],
    ['Zurich', 47.3769, 8.5417, 'Europe/Zurich'],
    ['Stockholm', 59.3293, 18.0686, 'Europe/Stockholm'],
    ['Oslo', 59.9139, 10.7522, 'Europe/Oslo'],
    ['Copenhagen', 55.6761, 12.5683, 'Europe/Copenhagen'],
    ['Warsaw', 52.2297, 21.0122, 'Europe/Warsaw'],
    ['Moscow', 55.7558, 37.6173, 'Europe/Moscow'],
    // North America
    ['New York', 40.7128, -74.0060, 'America/New_York'],
    ['New Jersey (Edison)', 40.5187, -74.4121, 'America/New_York'],
    ['Boston', 42.3601, -71.0589, 'America/New_York'],
    ['Washington DC', 38.9072, -77.0369, 'America/New_York'],
    ['Atlanta', 33.7490, -84.3880, 'America/New_York'],
    ['Chicago', 41.8781, -87.6298, 'America/Chicago'],
    ['Dallas', 32.7767, -96.7970, 'America/Chicago'],
    ['Houston', 29.7604, -95.3698, 'America/Chicago'],
    ['Austin', 30.2672, -97.7431, 'America/Chicago'],
    ['Denver', 39.7392, -104.9903, 'America/Denver'],
    ['Phoenix', 33.4484, -112.0740, 'America/Phoenix'],
    ['Los Angeles', 34.0522, -118.2437, 'America/Los_Angeles'],
    ['San Francisco', 37.7749, -122.4194, 'America/Los_Angeles'],
    ['Seattle', 47.6062, -122.3321, 'America/Los_Angeles'],
    ['Toronto', 43.6532, -79.3832, 'America/Toronto'],
    ['Vancouver', 49.2827, -123.1207, 'America/Vancouver'],
    ['Calgary', 51.0447, -114.0719, 'America/Edmonton'],
    ['Montreal', 45.5017, -73.5673, 'America/Toronto'],
    ['Mexico City', 19.4326, -99.1332, 'America/Mexico_City'],
    // Gulf / Africa / South America
    ['Nairobi', -1.2921, 36.8219, 'Africa/Nairobi'],
    ['Johannesburg', -26.2041, 28.0473, 'Africa/Johannesburg'],
    ['Lagos', 6.5244, 3.3792, 'Africa/Lagos'],
    ['Cairo', 30.0444, 31.2357, 'Africa/Cairo'],
    ['Port Louis', -20.1609, 57.5012, 'Indian/Mauritius'],
    ['Sao Paulo', -23.5505, -46.6333, 'America/Sao_Paulo'],
    ['Buenos Aires', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires']
  ];

  /** Standard (winter) offsets in minutes, per zone. */
  const STANDARD = {
    'Asia/Kolkata': 330, 'Asia/Kathmandu': 345, 'Asia/Colombo': 330, 'Asia/Dhaka': 360,
    'Asia/Karachi': 300, 'Asia/Dubai': 240, 'Asia/Muscat': 240, 'Asia/Qatar': 180,
    'Asia/Riyadh': 180, 'Asia/Kuwait': 180, 'Asia/Singapore': 480, 'Asia/Kuala_Lumpur': 480,
    'Asia/Bangkok': 420, 'Asia/Hong_Kong': 480, 'Asia/Tokyo': 540,
    'Australia/Sydney': 600, 'Australia/Melbourne': 600, 'Australia/Brisbane': 600,
    'Australia/Perth': 480, 'Pacific/Auckland': 720,
    'Europe/London': 0, 'Europe/Dublin': 0, 'Europe/Paris': 60, 'Europe/Berlin': 60,
    'Europe/Amsterdam': 60, 'Europe/Brussels': 60, 'Europe/Rome': 60, 'Europe/Madrid': 60,
    'Europe/Lisbon': 0, 'Europe/Zurich': 60, 'Europe/Stockholm': 60, 'Europe/Oslo': 60,
    'Europe/Copenhagen': 60, 'Europe/Warsaw': 60, 'Europe/Moscow': 180,
    'America/New_York': -300, 'America/Chicago': -360, 'America/Denver': -420,
    'America/Phoenix': -420, 'America/Los_Angeles': -480, 'America/Toronto': -300,
    'America/Vancouver': -480, 'America/Edmonton': -420, 'America/Mexico_City': -360,
    'Africa/Nairobi': 180, 'Africa/Johannesburg': 120, 'Africa/Lagos': 60, 'Africa/Cairo': 120,
    'Indian/Mauritius': 240, 'America/Sao_Paulo': -180, 'America/Argentina/Buenos_Aires': -180
  };

  /** Zones whose DST rule we encode. */
  const DST_RULE = {
    'Europe/London': 'EU', 'Europe/Dublin': 'EU', 'Europe/Paris': 'EU', 'Europe/Berlin': 'EU',
    'Europe/Amsterdam': 'EU', 'Europe/Brussels': 'EU', 'Europe/Rome': 'EU', 'Europe/Madrid': 'EU',
    'Europe/Zurich': 'EU', 'Europe/Stockholm': 'EU', 'Europe/Oslo': 'EU', 'Europe/Copenhagen': 'EU',
    'Europe/Warsaw': 'EU', 'Europe/Lisbon': 'EU',
    'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
    'America/Toronto': 'US', 'America/Vancouver': 'US', 'America/Edmonton': 'US',
    'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU',
    'Pacific/Auckland': 'NZ'
  };

  const n = v => Number(v);

  /** nth (1-based) weekday of a month, e.g. 2nd Sunday of March. */
  function nthWeekday(year, month, weekday, nth) {
    const first = new Date(Date.UTC(year, month, 1));
    const offset = (weekday - first.getUTCDay() + 7) % 7;
    return Date.UTC(year, month, 1 + offset + (nth - 1) * 7);
  }

  /** Last weekday of a month. */
  function lastWeekday(year, month, weekday) {
    const last = new Date(Date.UTC(year, month + 1, 0));
    const back = (last.getUTCDay() - weekday + 7) % 7;
    return Date.UTC(year, month, last.getUTCDate() - back);
  }

  /**
   * UTC offset in minutes for a zone at an instant.
   * @param {string} zoneId e.g. 'Europe/London'
   * @param {number} utcMs
   */
  function offsetFor(zoneId, utcMs) {
    const std = STANDARD[zoneId];
    if (std === undefined) throw new Error('Unknown time zone: ' + zoneId);
    const rule = DST_RULE[zoneId];
    if (!rule) return std;
    const d = new Date(utcMs);
    const year = d.getUTCFullYear();

    if (rule === 'EU') {
      // Britain ran permanent summer time ("British Standard Time", UTC+1)
      // from 27 October 1968 to 31 October 1971 — a real trap for 1969–71 births.
      if (zoneId === 'Europe/London' || zoneId === 'Europe/Dublin') {
        const bstStart = Date.UTC(1968, 9, 27);
        const bstEnd = Date.UTC(1971, 9, 31);
        if (utcMs >= bstStart && utcMs < bstEnd) return std + 60;
      }
      const start = lastWeekday(year, 2, 0) + 1 * HOUR;   // last Sun Mar, 01:00 UTC
      const end = lastWeekday(year, 9, 0) + 1 * HOUR;     // last Sun Oct, 01:00 UTC
      return utcMs >= start && utcMs < end ? std + 60 : std;
    }
    if (rule === 'US') {
      const start = year >= 2007 ? nthWeekday(year, 2, 0, 2) : nthWeekday(year, 3, 0, 1);
      const end = year >= 2007 ? nthWeekday(year, 10, 0, 1) : lastWeekday(year, 9, 0);
      // transitions happen at 02:00 local; using 07:00–09:00 UTC standard-ish window is enough for a birth time
      const startUtc = start + (2 - std / 60) * HOUR;
      const endUtc = end + (2 - (std + 60) / 60) * HOUR;
      return utcMs >= startUtc && utcMs < endUtc ? std + 60 : std;
    }
    if (rule === 'AU') {
      const start = nthWeekday(year, 9, 0, 1) + (2 - std / 60) * HOUR;   // 1st Sun Oct, 02:00 local
      const end = nthWeekday(year, 3, 0, 1) + (3 - (std + 60) / 60) * HOUR; // 1st Sun Apr, 03:00 DST local
      return utcMs >= start || utcMs < end ? std + 60 : std;
    }
    if (rule === 'NZ') {
      const start = lastWeekday(year, 8, 0) + (2 - std / 60) * HOUR;
      const end = nthWeekday(year, 3, 0, 1) + (3 - (std + 60) / 60) * HOUR;
      return utcMs >= start || utcMs < end ? std + 60 : std;
    }
    return std;
  }

  /**
   * Offset for a *local* wall-clock birth time. The offset depends on the instant,
   * so this converges: guess with the standard offset, then re-evaluate.
   * @param {string} zoneId
   * @param {string} localDateTime 'YYYY-MM-DDTHH:MM'
   */
  function offsetForLocal(zoneId, localDateTime) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(localDateTime || '');
    if (!m) throw new Error('Invalid local date/time: ' + localDateTime);
    const [, y, mo, d, h, mi] = m.map(n);
    const wall = Date.UTC(y, mo - 1, d, h, mi);
    let offset = STANDARD[zoneId] === undefined ? 0 : STANDARD[zoneId];
    for (let i = 0; i < 3; i++) {
      const next = offsetFor(zoneId, wall - offset * 60000);
      if (next === offset) break;
      offset = next;
    }
    return offset;
  }

  function city(name) {
    const hit = CITIES.find(c => c[0].toLowerCase() === String(name || '').toLowerCase());
    if (!hit) return null;
    return { name: hit[0], latitude: hit[1], longitude: hit[2], zoneId: hit[3], utcOffsetMinutes: STANDARD[hit[3]] };
  }

  function search(query, limit) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return CITIES.slice(0, limit || 8).map(c => city(c[0]));
    return CITIES
      .filter(c => c[0].toLowerCase().includes(q))
      .slice(0, limit || 8)
      .map(c => city(c[0]));
  }

  /** True when the zone was on daylight saving at that local time. */
  function isDst(zoneId, localDateTime) {
    const std = STANDARD[zoneId];
    if (std === undefined) return false;
    return offsetForLocal(zoneId, localDateTime) !== std;
  }

  return {
    CITIES, STANDARD, DST_RULE,
    city, search, offsetFor, offsetForLocal, isDst,
    nthWeekday, lastWeekday,
    total: CITIES.length,
    note: 'Offsets are computed per birth date, including daylight saving, so a 1971 London birth gets +60 when Britain was on BST rather than the standard +0.'
  };
});
