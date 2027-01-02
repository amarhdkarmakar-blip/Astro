/* Sky Lab: independent Meeus checks, horizon crossings, DST and calendar output. */
const test = require('node:test');
const assert = require('node:assert/strict');
// astronomia is a dev dependency used only by the independent Meeus check.
// On a bare clone (no npm install) that one check must skip, not fail the
// whole suite — the same split the jsdom UI tests use. Every other test
// here runs on the bare clone.
let A = null;
try { A = require('astronomia'); } catch { A = null; }
const skyTest = (name, fn) => test(name, A ? undefined : { skip: 'astronomia not installed — run npm install' }, fn);
const E = require('../www/js/ephemeris.js');
const PLACES = require('../www/js/places.js');
const SKY = require('../www/js/sky.js');

const DAY = 86400000;
const CUTTACK = { latitude: 20.4625, longitude: 85.883, zoneId: 'Asia/Kolkata', utcOffsetMinutes: 330, place: 'Cuttack' };
const START = Date.UTC(2027, 0, 2, 0, 0);

function jdeToUtc(jde) {
  let utc = (jde - 2440587.5) * DAY;
  for (let i = 0; i < 3; i++) {
    const jd = utc / DAY + 2440587.5;
    utc = (jde - E.deltaT(jd) / 86400 - 2440587.5) * DAY;
  }
  return utc;
}

test('sky: a snapshot is deterministic, finite and location-aware', () => {
  const a = SKY.snapshot(START, CUTTACK), b = SKY.snapshot(START, CUTTACK);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.equal(a.bodies.length, 7);
  assert.equal(a.local.offsetMinutes, 330);
  assert.equal(a.local.date, '2027-01-02');
  assert.ok(a.phase.illumination >= 0 && a.phase.illumination <= 100);
  for (const body of a.bodies) {
    assert.ok(Number.isFinite(body.altitude) && body.altitude >= -90 && body.altitude <= 90, body.name);
    assert.ok(Number.isFinite(body.azimuth) && body.azimuth >= 0 && body.azimuth < 360, body.name);
    assert.equal(body.aboveHorizon, body.altitude > 0);
    assert.ok(body.distanceKm > 0);
  }
  assert.doesNotMatch(JSON.stringify(a), /NaN|undefined|\[object Object\]/);
  assert.throws(() => SKY.snapshot(START, { latitude: 999, longitude: 0 }), /Latitude/);
});

skyTest('sky: solved Moon phases agree with the independent Meeus chapter 49 implementation', () => {
  const events = SKY.nextPhases(START, CUTTACK, 8);
  assert.equal(events.length, 8);
  const fn = { new: 'newMoon', first: 'first', full: 'full', last: 'last' };
  for (const event of events) {
    const d = new Date(event.at), year = d.getUTCFullYear();
    const yearStart = Date.UTC(year, 0, 1), yearEnd = Date.UTC(year + 1, 0, 1);
    const decimalYear = year + (event.at - yearStart) / (yearEnd - yearStart);
    const reference = jdeToUtc(A.moonphase[fn[event.key]](decimalYear));
    assert.ok(Math.abs(event.at - reference) < 10 * 60000,
      `${event.name}: Satya ${new Date(event.at).toISOString()} vs Meeus ${new Date(reference).toISOString()}`);
    const residual = Math.abs(SKY.angleDelta(SKY.elongationAt(event.at), event.target));
    assert.ok(residual < 0.001, `${event.name} residual ${residual}`);
    assert.equal(event.local.offsetMinutes, 330);
  }
  for (let i = 1; i < events.length; i++) {
    const days = (events[i].at - events[i - 1].at) / DAY;
    assert.ok(days > 6 && days < 9, `phase spacing ${days}`);
  }
});

test('sky: moonrise and moonset are real crossings, not clock guesses', () => {
  const events = SKY.nextMoonEvents(START, CUTTACK, 4);
  assert.ok(events.length >= 2);
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    assert.ok(event.at > START);
    assert.ok(['rise', 'set'].includes(event.kind));
    assert.ok(Math.abs(SKY.moonHorizonSignal(event.at, CUTTACK)) < 0.002, event.kind + ' horizon residual');
    if (i) assert.ok(event.at > events[i - 1].at, 'chronological');
    assert.equal(event.local.offsetMinutes, 330);
  }
  assert.ok(events.some(e => e.kind === 'rise'));
  assert.ok(events.some(e => e.kind === 'set'));
});

test('sky: illumination and rise/set match independent SunCalc reference values', () => {
  // SunCalc 2.1.4 at the same instant/place, used as an independent fixture.
  const phase = SKY.phaseAt(START);
  assert.ok(Math.abs(phase.fraction - 0.2843770858) < 0.001);
  const snap = SKY.snapshot(START, CUTTACK);
  const sun = snap.bodies.find(b => b.name === 'Sun'), moon = snap.bodies.find(b => b.name === 'Moon');
  assert.ok(Math.abs(sun.altitude - (-11.7659041323)) < 0.5);
  assert.ok(Math.abs(SKY.angleDelta(sun.azimuth, 110.1775578900)) < 0.5);
  assert.ok(Math.abs(moon.altitude - 42.8127642523) < 0.5);
  assert.ok(Math.abs(SKY.angleDelta(moon.azimuth, 145.4095194086)) < 0.5);
  const events = SKY.nextMoonEvents(START, CUTTACK, 4);
  const references = [
    { kind: 'set', at: Date.UTC(2027, 0, 2, 7, 25, 28) },
    { kind: 'rise', at: Date.UTC(2027, 0, 2, 20, 58, 8) },
    { kind: 'set', at: Date.UTC(2027, 0, 3, 8, 6, 28) },
    { kind: 'rise', at: Date.UTC(2027, 0, 3, 21, 52, 44) }
  ];
  for (const ref of references) {
    const candidates = events.filter(e => e.kind === ref.kind);
    const nearest = candidates.reduce((best, e) => Math.abs(e.at - ref.at) < Math.abs(best.at - ref.at) ? e : best, candidates[0]);
    assert.ok(nearest && Math.abs(nearest.at - ref.at) < 5 * 60000,
      `${ref.kind} differs from SunCalc by ${nearest ? Math.abs(nearest.at - ref.at) / 60000 : 'missing'} min`);
  }
});

test('sky: event-local offsets use the zone rules on that date', () => {
  const london = { latitude: 51.5074, longitude: -0.1278, zoneId: 'Europe/London', utcOffsetMinutes: 0, place: 'London' };
  assert.equal(SKY.offsetAt(london, Date.UTC(2027, 0, 15)), 0);
  assert.equal(SKY.offsetAt(london, Date.UTC(2027, 6, 15)), 60);
  const events = SKY.nextPhases(Date.UTC(2027, 5, 1), london, 4);
  for (const event of events) assert.equal(event.local.offsetMinutes, PLACES.offsetFor('Europe/London', event.at));
});

test('sky: calendar export is RFC-shaped, folded and stable across re-exports', () => {
  const events = SKY.nextPhases(START, CUTTACK, 4).concat(SKY.nextMoonEvents(START, CUTTACK, 2));
  const one = SKY.toICS(events, { name: 'Satya · Sky Lab', hash: 'abc12345', stamp: START });
  const two = SKY.toICS(events, { name: 'Satya · Sky Lab', hash: 'abc12345', stamp: START });
  assert.equal(one, two);
  assert.match(one, /^BEGIN:VCALENDAR\r\n/);
  assert.match(one, /END:VCALENDAR\r\n$/);
  assert.equal((one.match(/BEGIN:VEVENT/g) || []).length, events.length);
  assert.ok(one.includes('UID:abc12345-0@satya'));
  const automaticA = SKY.toICS(events, { stamp: START });
  const automaticB = SKY.toICS(events, { stamp: START + DAY });
  const uid = text => /UID:([^@\r\n]+)@satya/.exec(text)[1];
  assert.equal(uid(automaticA), uid(automaticB), 'UIDs depend on events, not export time or snapshot hash');
  assert.ok(!one.replace(/\r\n/g, '').includes('\n'));
  for (const line of one.split('\r\n')) {
    let bytes = 0;
    for (const ch of line) {
      const cp = ch.codePointAt(0);
      bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
    }
    assert.ok(bytes <= 75, 'folded line is at most 75 octets: ' + bytes);
  }
});
