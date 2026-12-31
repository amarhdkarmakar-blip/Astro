/**
 * Festival calendar tests. The 2027 dates below come from published panchangs
 * (Indian Express / Times of India / Jagannatha Hora calendar); where sources
 * themselves differ by a day the assertion allows ±1 day, because that is the
 * honest tolerance for a tithi that spans sunrise.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const F = require('../www/js/festival.js');

const OPTS = { latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
const year2027 = () => F.festivalsForYear(2027, OPTS);
const day = (r, name) => {
  const hit = r.events.find(e => e.name.toLowerCase().includes(name.toLowerCase()));
  assert.ok(hit, 'festival not found: ' + name);
  return hit.date;
};
const near = (actual, expected, toleranceDays, label) => {
  const diff = Math.abs(Date.parse(actual) - Date.parse(expected)) / 86400000;
  assert.ok(diff <= toleranceDays, `${label}: computed ${actual}, published ${expected}`);
};

test('festivals: the 2027 calendar matches published dates', () => {
  const r = year2027();
  near(day(r, 'Makar Sankranti'), '2027-01-14', 1, 'Makar Sankranti');
  near(day(r, 'Vasant Panchami'), '2027-02-11', 1, 'Vasant Panchami');
  near(day(r, 'Maha Shivratri'), '2027-03-06', 1, 'Maha Shivratri');
  near(day(r, 'Holi'), '2027-03-22', 1, 'Holi');
  near(day(r, 'Gudi Padwa'), '2027-04-07', 1, 'Gudi Padwa');
  near(day(r, 'Ram Navami'), '2027-04-15', 1, 'Ram Navami');
  near(day(r, 'Raksha Bandhan'), '2027-08-17', 1, 'Raksha Bandhan');
  near(day(r, 'Janmashtami'), '2027-08-24', 1, 'Janmashtami');
  near(day(r, 'Ganesh Chaturthi'), '2027-09-04', 1, 'Ganesh Chaturthi');
  near(day(r, 'Durga Ashtami'), '2027-10-07', 1, 'Durga Ashtami');
  near(day(r, 'Vijayadashami'), '2027-10-09', 1, 'Vijayadashami');
  near(day(r, 'Diwali'), '2027-10-29', 1, 'Diwali');
  near(day(r, 'Govardhan'), '2027-10-30', 1, 'Govardhan Puja');
  near(day(r, 'Bhai Dooj'), '2027-10-31', 1, 'Bhai Dooj');
  near(day(r, 'Chhath'), '2027-11-04', 1, 'Chhath Puja');
  near(day(r, 'Kartik Purnima'), '2027-11-14', 1, 'Kartik Purnima');
});

test('festivals: solar festivals fall on the real ingress day', () => {
  const r = year2027();
  for (const name of ['Makar Sankranti', 'Pana Sankranti', 'Raja Parba', 'Kanya Sankranti']) {
    const e = r.events.find(x => x.name.includes(name.split(' ')[0]));
    assert.ok(e, name);
    const noon = Date.parse(e.date + 'T06:00:00Z');
    const signToday = F.sunSignAt(noon, 'Lahiri');
    const signTomorrow = F.sunSignAt(noon + 86400000, 'Lahiri');
    assert.notEqual(signToday, signTomorrow, name + ' is not an ingress day');
  }
  const makar = r.events.find(e => e.name === 'Makar Sankranti');
  assert.equal(F.sunSignAt(Date.parse(makar.date + 'T06:00:00Z') + 86400000, 'Lahiri'), 9, 'Sun in Capricorn the next day');
});

test('festivals: each festival appears once and the list is chronological', () => {
  const r = year2027();
  const names = r.events.map(e => e.name);
  assert.equal(new Set(names).size, names.length, 'no duplicates (a tithi spanning two sunrises is one festival)');
  assert.ok(r.count >= 25, 'a useful calendar: ' + r.count);
  for (let i = 1; i < r.events.length; i++) {
    assert.ok(r.events[i - 1].date <= r.events[i].date, 'sorted by date');
  }
  for (const e of r.events) {
    assert.ok(e.deva && e.odia, e.name + ' is labelled in Devanagari and Odia');
    assert.ok(e.rule.includes('checked at') || e.rule.includes('Sun enters'), e.name + ' states its rule');
  }
});

test('festivals: Odia festivals are present, since this is the home region', () => {
  const r = year2027();
  for (const name of ['Raja Parba', 'Kumar Purnima', 'Prathamashtami', 'Pana Sankranti']) {
    assert.ok(r.events.some(e => e.name.includes(name)), name);
  }
});

test('festivals: upcoming rolls into the next year and counts days', () => {
  const up = F.upcoming('2027-12-20', OPTS, 4);
  assert.ok(up.length >= 3);
  assert.ok(up.every(e => e.date >= '2027-12-20'));
  for (const e of up) assert.ok(e.daysAway >= 0);
  assert.ok(up.some(e => e.date.startsWith('2028')), 'rolls into 2028');
  assert.ok(up[0].daysAway <= up[1].daysAway, 'nearest first');
});

test('festivals: every year is computed, deterministic and quick', () => {
  const a = F.festivalsForYear(2026, OPTS);
  const b = F.festivalsForYear(2026, OPTS);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.ok(a.count >= 25);
  const other = F.festivalsForYear(2026, Object.assign({}, OPTS, { latitude: 51.5, longitude: -0.13, utcOffsetMinutes: 0 }));
  assert.ok(other.count >= 25, 'works outside India too');
  const t0 = Date.now();
  F.festivalsForYear(2029, OPTS);
  assert.ok(Date.now() - t0 < 3000, 'under three seconds on a phone');
  // new moons drive the lunar month and must be found, not assumed
  const nm = F.newMoons(Date.UTC(2027, 0, 1), Date.UTC(2027, 11, 31), 'Lahiri');
  assert.ok(nm.length >= 11 && nm.length <= 13, '11–13 new moons in a year, got ' + nm.length);
});
