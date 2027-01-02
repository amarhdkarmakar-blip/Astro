/**
 * City atlas and daylight-saving tests.
 *
 * A wrong UTC offset moves every graha, so these are pinned to statutory rules:
 * the 1968–71 British permanent summer time, the 2007 US rule change, the
 * southern-hemisphere seasons, and zones that never observe DST.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../www/js/places.js');

test('places: the atlas is complete, coherent and India-first', () => {
  assert.ok(P.total >= 120, 'at least 120 cities');
  const names = P.CITIES.map(c => c[0]);
  assert.equal(new Set(names).size, names.length, 'no duplicate cities');
  for (const [name, lat, lon, zone] of P.CITIES) {
    assert.ok(lat >= -90 && lat <= 90, name + ' latitude');
    assert.ok(lon >= -180 && lon <= 180, name + ' longitude');
    assert.notEqual(P.STANDARD[zone], undefined, name + ' has a known zone');
  }
  for (const city of ['Bhubaneswar', 'Cuttack', 'Keonjhar', 'Rourkela', 'Sambalpur', 'Puri']) {
    assert.ok(P.city(city), city + ' is in the atlas');
  }
  assert.equal(P.city('Keonjhar').utcOffsetMinutes, 330);
  assert.equal(P.city('nope'), null);
  assert.equal(P.search('cutt')[0].name, 'Cuttack');
  assert.ok(P.search('', 5).length === 5);
});

test('places: the expanded offline gazetteer is thousands of valid, uniquely named places', () => {
  assert.ok(P.total >= 4000, 'at least four thousand offline places');
  assert.equal(P.total, P.CITIES.length);
  assert.ok(P.curatedTotal >= 400, 'curated presets are retained');
  const names = P.CITIES.map(c => c[0].toLowerCase());
  assert.equal(new Set(names).size, names.length, 'no duplicate names anywhere in the merged atlas');
  // Curated coordinates win on a collision, so a well-known city keeps its
  // hand-checked coordinates rather than a gazetteer approximation.
  const cuttack = P.city('Cuttack');
  assert.equal(cuttack.latitude, 20.4625);
  assert.equal(cuttack.longitude, 85.8830);
  // Small Indian towns and major world cities are both searchable offline.
  assert.ok(P.city('Ziro') && P.city('Ziro').zoneId === 'Asia/Kolkata', 'Indian town');
  assert.ok(P.city('Navi Mumbai') && P.city('Navi Mumbai').zoneId === 'Asia/Kolkata', 'Indian suburb');
  const burgos = P.city('Burgos');
  assert.ok(burgos && burgos.zoneId === 'Europe/Madrid' && burgos.region, 'world city with region');
  assert.equal(P.offsetForLocal(burgos.zoneId, '2026-07-01T12:00'), 120, 'DST for a generated city');
  assert.ok(P.search('ziro', 5).some(c => c.name === 'Ziro'), 'search reaches generated places');
});

test('places: India has no daylight saving', () => {
  for (const when of ['1947-08-15T12:00', '1965-01-01T09:00', '1996-05-14T06:35', '2026-07-01T12:00', '2026-12-31T12:00']) {
    assert.equal(P.offsetForLocal('Asia/Kolkata', when), 330, when);
    assert.equal(P.isDst('Asia/Kolkata', when), false, when);
  }
  assert.equal(P.offsetForLocal('Asia/Kathmandu', '2026-01-01T12:00'), 345);   // UTC+5:45
});

test('places: British summer time, including the 1968–71 permanent BST', () => {
  assert.equal(P.offsetForLocal('Europe/London', '2026-06-15T12:00'), 60);
  assert.equal(P.offsetForLocal('Europe/London', '2026-01-15T12:00'), 0);
  assert.equal(P.offsetForLocal('Europe/London', '1969-01-15T12:00'), 60, 'permanent BST began Oct 1968');
  assert.equal(P.offsetForLocal('Europe/London', '1970-07-15T12:00'), 60);
  assert.equal(P.offsetForLocal('Europe/London', '1971-11-15T12:00'), 0, 'permanent BST ended Oct 1971');
});

test('places: EU transitions land on the last Sunday of March and October', () => {
  // 2026: last Sunday of March is the 29th, of October the 25th.
  assert.equal(P.offsetForLocal('Europe/Berlin', '2026-03-28T12:00'), 60);
  assert.equal(P.offsetForLocal('Europe/Berlin', '2026-03-30T12:00'), 120);
  assert.equal(P.offsetForLocal('Europe/Berlin', '2026-10-24T12:00'), 120);
  assert.equal(P.offsetForLocal('Europe/Berlin', '2026-10-26T12:00'), 60);
  const lastSunMar = new Date(P.lastWeekday(2026, 2, 0)).toISOString().slice(0, 10);
  assert.equal(lastSunMar, '2026-03-29');
  assert.equal(new Date(P.nthWeekday(2026, 2, 0, 2)).toISOString().slice(0, 10), '2026-03-08');
});

test('places: US rules before and after the 2007 change', () => {
  assert.equal(P.offsetForLocal('America/New_York', '1990-07-04T12:00'), -240);
  assert.equal(P.offsetForLocal('America/New_York', '1990-01-04T12:00'), -300);
  // 2006: DST began 1st Sunday of April (2 April), so 20 March was still standard
  assert.equal(P.offsetForLocal('America/New_York', '2006-03-20T12:00'), -300);
  assert.equal(P.offsetForLocal('America/New_York', '2006-04-10T12:00'), -240);
  // 2007 onward: 2nd Sunday of March (11 March 2007)
  assert.equal(P.offsetForLocal('America/New_York', '2007-03-05T12:00'), -300);
  assert.equal(P.offsetForLocal('America/New_York', '2007-03-15T12:00'), -240);
  assert.equal(P.offsetForLocal('America/Phoenix', '2026-07-01T12:00'), -420, 'Arizona never observes DST');
  assert.equal(P.offsetForLocal('America/Chicago', '2026-07-01T12:00'), -300);
});

test('places: southern-hemisphere seasons are inverted', () => {
  assert.equal(P.offsetForLocal('Australia/Sydney', '2026-01-15T12:00'), 660);
  assert.equal(P.offsetForLocal('Australia/Sydney', '2026-07-15T12:00'), 600);
  assert.equal(P.offsetForLocal('Australia/Brisbane', '2026-01-15T12:00'), 600, 'Queensland has no DST');
  assert.equal(P.offsetForLocal('Pacific/Auckland', '2026-01-15T12:00'), 780);
  assert.equal(P.offsetForLocal('Pacific/Auckland', '2026-07-15T12:00'), 720);
});

test('places: offsetForLocal is stable and never returns nonsense', () => {
  for (const zone of Object.keys(P.STANDARD)) {
    const offset = P.offsetForLocal(zone, '2026-06-15T12:00');
    assert.ok(Number.isFinite(offset) && Math.abs(offset) <= 840, zone + ' offset ' + offset);
    assert.equal(P.offsetForLocal(zone, '1996-05-14T06:35'), Math.round(P.offsetForLocal(zone, '1996-05-14T06:35')));
  }
  // an instant just after the spring-forward gap must still resolve
  const gap = P.offsetForLocal('Europe/London', '2026-03-29T01:30');
  assert.ok([0, 60].includes(gap));
  assert.throws(() => P.offsetFor('Mars/Olympus', Date.now()), /Unknown time zone/);
});
