/**
 * Calendar tests. A month grid is mostly presentation, so what matters is the
 * arithmetic underneath it: the right number of days, the right weekday in the
 * right column, a tithi and a nakshatra on every date, and festivals that fall
 * in the month and nowhere else.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../www/js/calendar.js');

const OPT = { latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri', today: '2027-01-01' };
const jan = K.month(2027, 0, OPT);

test('calendar: a month has every day, in the right column', () => {
  assert.equal(jan.days.length, 31);
  assert.equal(jan.label, 'January 2027');
  assert.equal(jan.weeks.length * 7, jan.weeks.flat().length, 'a rectangular grid');
  assert.ok(jan.weeks.every(w => w.length === 7), 'seven columns');
  // 2027-01-01 is a Friday, so the grid starts with five blanks
  assert.equal(jan.weeks[0].filter(Boolean)[0].day, 1);
  assert.equal(jan.weeks[0].filter(Boolean)[0].weekday, 5);
  for (let i = 0; i < 5; i++) assert.equal(jan.weeks[0][i], null, 'blank before the first');
  // every day's weekday matches the date, and the numbers run 1..31 in order
  const flat = jan.weeks.flat().filter(Boolean);
  assert.deepEqual(flat.map(d => d.day), Array.from({ length: 31 }, (_, i) => i + 1));
  for (const d of flat) {
    assert.equal(d.weekday, new Date(d.date + 'T00:00:00Z').getUTCDay());
    assert.equal(d.weekdayName, K.WEEKDAYS[d.weekday]);
  }
  // February 2028 is a leap month: 29 days, and the grid must say so
  const feb = K.month(2028, 1, OPT);
  assert.equal(feb.days.length, 29);
  assert.equal(K.month(2027, 1, OPT).days.length, 28);
});

test('calendar: every date carries a tithi and a nakshatra at sunrise', () => {
  for (const d of jan.days) {
    assert.match(d.tithi, /^(Shukla|Krishna) \w+$/, d.date + ' tithi');
    assert.ok(d.nakshatra && d.nakshatra.length > 2, d.date + ' nakshatra');
    assert.match(d.sunrise, /^\d{2}:\d{2}$/);
    if (d.tithiNumber <= 15) assert.match(d.tithi, /^Shukla/);
    else assert.match(d.tithi, /^Krishna/);
  }
  // the tithi only ever moves forward (a skipped number is allowed, going back is not)
  const numbers = jan.days.map(d => d.tithiNumber);
  for (let i = 1; i < numbers.length; i++) {
    const prev = numbers[i - 1], cur = numbers[i];
    const forward = cur >= prev || (prev > 15 && cur <= 15);
    assert.ok(forward, `tithi went backwards on ${jan.days[i].date}: ${prev} -> ${cur}`);
    assert.ok(cur - prev <= 2, `tithi cannot jump more than one number overnight on ${jan.days[i].date}`);
  }
});

test('calendar: festivals belong to the month they are printed in', () => {
  assert.ok(jan.festivals.length >= 1, 'January has Makar Sankranti');
  for (const f of jan.festivals) {
    assert.ok(f.date >= '2027-01-01' && f.date <= '2027-01-31', f.name + ' is inside January');
    assert.ok(f.name && f.rule, f.name + ' explains its rule');
  }
  // the same festival is attached to its own cell
  for (const f of jan.festivals) {
    const day = jan.days.find(d => d.date === f.date);
    assert.ok(day.festivals.some(x => x.name === f.name), f.name + ' appears on its cell');
  }
  // a month with no festivals says so rather than borrowing one
  const quiet = K.month(2027, 5, OPT);
  for (const f of quiet.festivals) assert.ok(f.date.startsWith('2027-06'));
});

test('calendar: a day detail is the same panchang the month shows', () => {
  for (const date of ['2027-01-01', '2027-01-14', '2027-01-31']) {
    const d = K.day(date, OPT);
    const cell = jan.days.find(x => x.date === date);
    assert.equal(d.panchang.tithi, cell.tithi, date + ' tithi agrees with the grid');
    assert.equal(d.panchang.nakshatra, cell.nakshatra);
    assert.equal(d.panchang.rahuKaal, cell.rahuKaal);
    assert.match(d.hash, /^[0-9a-f]{8}$/);
  }
  // the solar festival on the 14th is found by the day lookup too
  const sankranti = K.day('2027-01-14', OPT);
  assert.ok(sankranti.festivals.some(f => /Sankranti/.test(f.name)));
});

test('calendar: the same month and place give the same grid, another place does not', () => {
  assert.match(jan.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(K.month(2027, 0, OPT).determinismHash, jan.determinismHash);
  assert.notEqual(K.month(2027, 1, OPT).determinismHash, jan.determinismHash);
  const delhi = K.month(2027, 0, Object.assign({}, OPT, { latitude: 28.6139, longitude: 77.209 }));
  assert.notEqual(delhi.determinismHash, jan.determinismHash, 'the grid is computed for a place');
  assert.equal(delhi.days.length, jan.days.length);
  assert.notEqual(delhi.days[0].sunrise, jan.days[0].sunrise, 'and the sunrise is local');
});
