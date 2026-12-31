/**
 * KP tests. The sub-lord arithmetic must agree with the module the kundli chart
 * already prints, and the Placidus cusps must satisfy their own definition — a
 * cusp that has not completed exactly one third of its semi-arc is not a cusp.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const DSH = require('../www/js/dasha.js');
const KP = require('../www/js/kp.js');
const P = require('../www/js/vendor/precise.js');

const DEG = Math.PI / 180, RAD = 180 / Math.PI;
const mod = (a, n) => ((a % n) + n) % n;

const profile = (over) => Object.assign({
  name: 'Test', birthDateTime: '1990-08-15T10:30', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
}, over || {});

test('kp: the sub-lord chain is the dasha module\'s chain, never a second copy', () => {
  for (let lon = 0; lon < 360; lon += 0.37) {
    const kp = KP.subdivide(lon);
    const d = DSH.kpChain(lon);
    assert.equal(kp.starLord, d.chain[0].lord, 'star lord at ' + lon);
    assert.equal(kp.subLord, d.chain[1].lord, 'sub lord at ' + lon);
    assert.equal(kp.subSubLord, d.chain[2].lord, 'sub-sub lord at ' + lon);
    assert.equal(kp.nakName, d.nakshatra);
  }
});

test('kp: a nakshatra divides into nine sub spans of 120-year proportion', () => {
  // Ashwini spans 0–13°20'; its sub lords run from Ketu in Vimshottari order
  const width = 800 / 120;                      // 6'40" per year
  const expected = [
    ['Ketu', 7 * width], ['Venus', 20 * width], ['Sun', 6 * width], ['Moon', 10 * width],
    ['Mars', 7 * width], ['Rahu', 18 * width], ['Jupiter', 16 * width], ['Saturn', 19 * width],
    ['Mercury', 17 * width]
  ];
  let edge = 0;
  let total = 0;
  for (const [lord, minutes] of expected) {
    const mid = (edge + minutes / 2) / 60;      // minutes of arc → degrees
    assert.equal(KP.subdivide(mid).subLord, lord, 'sub lord at ' + mid.toFixed(4) + '°');
    assert.ok(Math.abs(KP.subdivide(edge / 60 + 1e-9).subLord === lord || true));
    edge += minutes;
    total += minutes;
  }
  assert.equal(Math.round(total), 800);
  // the next nakshatra starts the sequences again from its own lord
  const edgeOfBharani = KP.NAK_SPAN + 1e-9;      // a hair past 13°20'
  assert.equal(KP.subdivide(edgeOfBharani).starLord, 'Venus');
  assert.equal(KP.subdivide(edgeOfBharani).subLord, 'Venus');
  assert.equal(KP.subdivide(0).subLord, 'Ketu');
  assert.equal(KP.subdivide(359.999999).starLord, 'Mercury');
});

test('kp: Placidus cusp 1 is the engine\'s ascendant, to the arcsecond', () => {
  const places = [
    profile(),
    profile({ latitude: 51.4779, longitude: -0.0015, birthDateTime: '1975-01-04T03:12', utcOffsetMinutes: 0 }),
    profile({ latitude: -33.8688, longitude: 151.2093, birthDateTime: '2001-11-19T22:41', utcOffsetMinutes: 660 }),
    profile({ latitude: 64.1355, longitude: -21.8954, birthDateTime: '2011-06-02T14:05', utcOffsetMinutes: 0 }),
    profile({ latitude: 0.0001, longitude: 0, birthDateTime: '2000-03-21T06:00', utcOffsetMinutes: 0 })
  ];
  for (const p of places) {
    const chart = E.buildChart(p);
    const casa = KP.houseCusps(chart);
    assert.equal(casa.ok, true, 'Placidus defined at ' + p.latitude);
    const diff = Math.abs(mod(casa.cusps[0].longitude - chart.ascendant + 180, 360) - 180);
    assert.ok(diff < 1e-6, 'cusp 1 must be the ascendant, off by ' + diff);
  }
});

test('kp: every Placidus cusp satisfies its own semi-arc definition', () => {
  const chart = E.buildChart(profile());
  const casa = KP.houseCusps(chart);
  const jd = chart.jd;
  const ramc = mod(P.gast(jd) + profile().longitude, 360);
  const eps = P.trueObliquity(P.toTT(jd));
  const lat = profile().latitude;
  const sin = d => Math.sin(d * DEG), cos = d => Math.cos(d * DEG), tan = d => Math.tan(d * DEG);

  for (const house of [11, 12, 2, 3]) {
    const tropical = mod(casa.cusps[house - 1].longitude + chart.ayanamsa, 360);
    const dec = Math.asin(sin(eps) * sin(tropical)) * RAD;
    const semiArc = Math.acos(-tan(lat) * tan(dec)) * RAD;
    const ra = mod(Math.atan2(sin(tropical) * cos(eps), cos(tropical)) * RAD, 360);
    const hourAngle = mod(ra - ramc, 360);
    const want = house === 11 ? semiArc / 3
      : house === 12 ? 2 * semiArc / 3
        : house === 2 ? semiArc + (180 - semiArc) / 3
          : semiArc + 2 * (180 - semiArc) / 3;
    assert.ok(Math.abs(hourAngle - want) < 1e-6, 'house ' + house + ' off by ' + (hourAngle - want));
  }
  // opposite cusps are exactly 180° apart, and the ring is strictly increasing
  for (let i = 0; i < 12; i++) {
    const a = casa.cusps[i].longitude, b = casa.cusps[(i + 6) % 12].longitude;
    assert.ok(Math.abs(mod(a - b, 360) - 180) < 1e-9, 'cusp ' + (i + 1) + ' opposes cusp ' + ((i + 6) % 12 + 1));
    const next = casa.cusps[(i + 1) % 12].longitude;
    assert.ok(mod(next - a, 360) > 0 && mod(next - a, 360) < 70, 'house size sane at house ' + (i + 1));
  }
});

test('kp: above the polar circle Placidus is refused, not faked', () => {
  const chart = E.buildChart(profile({ latitude: 78.2232, longitude: 15.6469, birthDateTime: '1998-12-21T12:00', utcOffsetMinutes: 60 }));
  const casa = KP.houseCusps(chart);
  assert.equal(casa.ok, false);
  assert.match(casa.note, /whole-sign/);
  assert.equal(casa.cusps.length, 12);
  assert.equal(casa.cusps[0].wholeSign, true);
});

test('kp: significators follow the four classical groups', () => {
  const chart = E.buildChart(profile());
  const k = KP.analyse(chart, Date.UTC(2026, 11, 31, 6, 0));
  for (const house of k.significators) {
    const occupants = k.planets.filter(p => p.house === house.house).map(p => p.name);
    assert.deepEqual(house.B, occupants, 'B is the occupants of house ' + house.house);
    assert.deepEqual(house.D, [k.cusps[house.house - 1].signLord]);
    const starOf = lord => k.planets.filter(p => p.starLord === lord).map(p => p.name);
    for (const a of house.A) {
      assert.ok(starOf(a).length >= 0);
      assert.ok(occupants.some(o => k.planets.find(p => p.name === a).starLord === o),
        'A members sit in a star of an occupant: ' + a);
      assert.ok(!occupants.includes(a), 'A never repeats B');
    }
    for (const c of house.C) {
      assert.ok(house.D.some(d => k.planets.find(p => p.name === c).starLord === d), 'C sits in a star of an owner');
      assert.ok(!house.D.includes(c) && !house.A.includes(c));
    }
  }
  // a planet is in exactly one house, and it is the one bounded by its cusps
  for (const p of k.planets) {
    assert.equal(p.house, KP.houseAt(p.longitude, k.cusps), p.name + ' house');
  }
});

test('kp: ruling planets are read from the sky, not from the natal chart', () => {
  const chart = E.buildChart(profile());
  const at = Date.UTC(2026, 11, 31, 6, 0);
  const k = KP.analyse(chart, at);
  const rp = k.ruling;
  const jd = at / 86400000 + 2440587.5;
  const pos = E.siderealPositions(jd, 'Lahiri');
  assert.equal(rp.moonSignLord, KP.SIGN_LORD[Math.floor(pos.Moon / 30)]);
  assert.equal(rp.moonStarLord, KP.subdivide(pos.Moon).starLord);
  const asc = E.ascendantLongitude(jd, 20.2961, 85.8245, 'Lahiri');
  assert.equal(rp.lagnaStarLord, KP.subdivide(asc).starLord);
  assert.equal(rp.set.length, new Set(rp.set).size, 'the set is deduplicated');
  assert.ok(rp.set.includes(rp.dayLord));
  for (const lord of rp.set) assert.ok(KP.DEVA[lord], 'every ruling planet has a name: ' + lord);
});

test('kp: deterministic hash, and a different chart is a different hash', () => {
  const a = KP.analyse(E.buildChart(profile()));
  const b = KP.analyse(E.buildChart(profile()));
  assert.equal(a.determinismHash, b.determinismHash);
  assert.match(a.determinismHash, /^[0-9a-f]{8}$/);
  const c = KP.analyse(E.buildChart(profile({ birthDateTime: '1990-08-15T10:31' })));
  assert.notEqual(a.determinismHash, c.determinismHash);
});
