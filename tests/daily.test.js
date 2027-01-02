/**
 * Daily briefing tests: tara bala arithmetic, moon phase from the ephemeris,
 * next full/new moons bisected to the phase, day numbers with chart
 * cross-checks, life-timeline tiling, and the no-prediction boundary.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const D = require('../www/js/daily.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const AT = Date.UTC(2027, 0, 1, 3, 0); // 08:30 IST 2027-01-01
const mod = (x, m) => ((x % m) + m) % m;

test('daily: tara bala counts the nine taras from the janma nakshatra', () => {
  // same nakshatra is always Janma (1)
  assert.equal(D.taraBala(5, 5).count, 1);
  assert.equal(D.taraBala(5, 5).name, 'Janma');
  assert.equal(D.taraBala(5, 5).group, 'mixed', 'Janma is not a universal promise either way');
  // +1 is Sampat, +2 is Vipad, and the cycle wraps every 9
  assert.equal(D.taraBala(0, 1).name, 'Sampat');
  assert.equal(D.taraBala(0, 2).name, 'Vipad');
  assert.equal(D.taraBala(0, 8).name, 'Param Mitra');
  assert.equal(D.taraBala(0, 9).count, 1, 'the 9-tara cycle wraps');
  // the 27-nakshatra distance matters, not just the 9-cycle: +9 is Janma again
  // in tara count but a different nakshatra, and the names are printed
  const t = D.taraBala(26, 13); // Revati -> Chitra (the briefing case)
  assert.equal(t.janmaNakshatra, 'Revati');
  assert.equal(t.todayNakshatra, 'Chitra');
  assert.equal(t.count, 6);
  assert.equal(t.name, 'Sadhaka');
  assert.equal(t.group, 'favourable');
  assert.equal(D.taraBala(0, 2).group, 'unfavourable');
  assert.match(t.source, /Muhurta Chintamani/);
  // every count 1..9 is reachable and grouped exactly as the texts group them
  const groups = [];
  for (let i = 0; i < 9; i++) groups.push(D.taraBala(0, i).group);
  assert.deepEqual(groups, ['mixed', 'favourable', 'unfavourable', 'favourable', 'unfavourable', 'favourable', 'unfavourable', 'favourable', 'favourable']);
});

test('daily: moon phase is the ephemeris elongation, with sane illumination', () => {
  const ph = D.moonPhaseAt(AT, 'Lahiri');
  const jd = E.julianDay(AT);
  const pos = E.siderealPositions(jd, 'Lahiri');
  const elong = mod(pos.Moon - pos.Sun, 360);
  assert.ok(Math.abs(ph.elongation - elong) < 0.05, 'elongation matches Sun/Moon longitudes');
  const expectedIllum = (1 - Math.cos(elong * Math.PI / 180)) / 2 * 100;
  assert.ok(Math.abs(ph.illumination - expectedIllum) < 0.2, 'illumination is (1-cos)/2');
  assert.ok(ph.illumination >= 0 && ph.illumination <= 100);
  assert.equal(ph.waxing, elong < 180);
  assert.ok(ph.ageDays >= 0 && ph.ageDays < 29.6);
  assert.equal(ph.phase, D.phaseName(elong));
  // phase names cover the whole cycle in order
  assert.equal(D.phaseName(0), 'New Moon');
  assert.equal(D.phaseName(90), 'First Quarter');
  assert.equal(D.phaseName(180), 'Full Moon');
  assert.equal(D.phaseName(270), 'Last Quarter');
  // equal 45-degree sectors, centred on the eight named phases
  assert.equal(D.phaseName(45), 'Waxing Crescent');
  assert.equal(D.phaseName(135), 'Waxing Gibbous');
  assert.equal(D.phaseName(225), 'Waning Gibbous');
  assert.equal(D.phaseName(315), 'Waning Crescent');
  assert.equal(D.phaseName(22.5), 'Waxing Crescent');
  assert.equal(D.phaseName(337.5), 'New Moon');
});

test('daily: next full and new moons land on the phase, within a month', () => {
  const full = D.nextPhase(AT, 180, 'Lahiri', 330);
  const newMoon = D.nextPhase(AT, 0, 'Lahiri', 330);
  assert.ok(full && newMoon, 'both phases found');
  assert.ok(full.at > AT && full.at - AT < 40 * 86400000, 'full moon is in the future, within 40 days');
  assert.ok(newMoon.at > AT && newMoon.at - AT < 40 * 86400000, 'new moon is in the future, within 40 days');
  const fullElong = D.elongationAt(full.at, 'Lahiri');
  const newElong = D.elongationAt(newMoon.at, 'Lahiri');
  assert.ok(Math.abs(fullElong - 180) < 1.5, `full moon elongation ${fullElong} is ~180`);
  assert.ok(newElong < 1.5 || newElong > 358.5, `new moon elongation ${newElong} is ~0`);
  assert.match(full.date, /^\d{4}-\d{2}-\d{2}$/);
  // full follows new by roughly half a lunation when new comes first
  if (newMoon.at < full.at) {
    const gap = (full.at - newMoon.at) / 86400000;
    assert.ok(gap > 10 && gap < 18, `new->full gap ${gap.toFixed(1)}d is half a lunation`);
  }
});

test('daily: a phase just ahead is returned, not skipped a lunation later', () => {
  const full = D.nextPhase(AT, 180, 'Lahiri', 330);
  const newMoon = D.nextPhase(AT, 0, 'Lahiri', 330);
  assert.ok(full && newMoon);
  // Twelve hours before a phase is less than a degree of elongation away.
  // The old one-degree tolerance accidentally jumped to the next lunation.
  const imminentFull = D.nextPhase(full.at - 12 * 3600000, 180, 'Lahiri', 330);
  const imminentNew = D.nextPhase(newMoon.at - 12 * 3600000, 0, 'Lahiri', 330);
  assert.ok(imminentFull && imminentNew);
  assert.ok(Math.abs(imminentFull.at - full.at) < 2 * 3600000, 'the same imminent full moon');
  assert.ok(Math.abs(imminentNew.at - newMoon.at) < 2 * 3600000, 'the same imminent new moon');
});

test('daily: day numbers reduce with printed working and chart cross-checks', () => {
  const nums = D.dailyNumbers(profile, chart, '2027-01-01');
  // janma: day 14 -> 1+4 = 5 (Mercury)
  assert.equal(nums.janma.value, 5);
  assert.equal(nums.janma.graha, 'Mercury');
  assert.deepEqual(nums.janma.steps, [14, 5]);
  // day: digits of 20270101 sum to 13 -> 4 (Rahu)
  assert.equal(nums.day.value, 4);
  assert.equal(nums.day.total, 13);
  assert.deepEqual(nums.day.steps, [13, 4]);
  // combined: 5 + 4 = 9 (Mars)
  assert.equal(nums.combined.value, 9);
  assert.equal(nums.combined.graha, 'Mars');
  // every number's graha is placed in the real chart
  assert.equal(nums.checks.length, 3);
  for (const chk of nums.checks) {
    const planet = chart.byName[chk.graha];
    assert.equal(chk.house, planet.house, chk.graha + ' house matches the chart');
    assert.match(chk.line, new RegExp(chk.graha + ' is in the \\d+(st|nd|rd|th) house'));
  }
  // hand-worked: 1996-05-14 -> digits sum 35 -> 8
  assert.equal(D.dayNumberFor('1996-05-14').value, 8);
  assert.equal(D.dayNumberFor('1996-05-14').total, 35);
});

test('daily: life timeline tiles without gaps and the current block contains now', () => {
  const tl = D.lifeTimeline(chart, AT);
  assert.ok(tl.blocks.length >= 8, 'a full life of mahadashas');
  for (let i = 1; i < tl.blocks.length; i++) {
    assert.equal(tl.blocks[i].start, tl.blocks[i - 1].end, `block ${i} starts where ${i - 1} ends (no gap)`);
  }
  assert.equal(tl.blocks[0].start, chart.utcMs, 'the timeline starts at birth');
  const cycleEnd = chart.utcMs + 120 * 365.25 * 86400000;
  assert.equal(tl.cycleEnd, cycleEnd);
  assert.equal(tl.blocks[tl.blocks.length - 1].end, cycleEnd, 'the displayed cycle ends at exactly age 120');
  assert.equal(tl.blocks.reduce((sum, b) => sum + b.end - b.start, 0), 120 * 365.25 * 86400000, 'no gap or overrun');
  assert.ok(tl.current, 'a current mahadasha exists');
  assert.ok(AT >= tl.current.start && AT < tl.current.end, 'now is inside the current block');
  assert.equal(tl.current.lord, tl.summary.currentLord);
  assert.ok(tl.summary.progressPercent >= 0 && tl.summary.progressPercent <= 100);
  assert.ok(tl.summary.daysToNextChange > 0, 'the next change is in the future');
  assert.equal(tl.summary.nextLord, tl.blocks[tl.blocks.indexOf(tl.current) + 1].lord);
  // ages are monotonic and the first block is the balance period
  for (let i = 1; i < tl.blocks.length; i++) {
    assert.ok(tl.blocks[i].ageStart >= tl.blocks[i - 1].ageStart, 'ages increase');
  }
  assert.match(tl.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(D.lifeTimeline(chart, AT).determinismHash, tl.determinismHash, 'deterministic');
});

test('daily: briefing synthesises measured facts with a stable hash', () => {
  const b = D.briefing(chart, AT);
  assert.equal(b.date, '2027-01-01');
  assert.equal(b.greeting, 'Good morning', '08:30 IST is morning');
  assert.equal(b.name, 'Aarav');
  assert.equal(b.tara.janmaNakshatra, chart.moonNakshatra.name);
  assert.equal(b.tara.todayNakshatra, E.nakshatraFor(E.siderealPositions(E.julianDay(AT), 'Lahiri').Moon).name);
  assert.equal(b.dasha.maha, E.dashaAt(chart.dasha, AT).maha);
  assert.ok(b.nextFull && b.nextNew);
  assert.match(b.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(D.briefing(chart, AT).determinismHash, b.determinismHash, 'same instant, same hash');
  assert.notEqual(D.briefing(chart, AT + 86400000).determinismHash, b.determinismHash, 'a different day differs');
  assert.ok(b.ageYears > 30 && b.ageYears < 31, 'age is measured from birth');
});

test('daily: greeting follows the local hour', () => {
  assert.equal(D.greetingFor(6), 'Good morning');
  assert.equal(D.greetingFor(13), 'Good afternoon');
  assert.equal(D.greetingFor(19), 'Good evening');
  assert.equal(D.greetingFor(23), 'Good night');
  assert.equal(D.greetingFor(2), 'Good night');
});

test('daily: the briefing refuses to predict', () => {
  const b = D.briefing(chart, AT);
  const flat = JSON.stringify(b).toLowerCase();
  for (const banned of ['"luck"', '"good day"', '"bad day"', '"forecast"', '"prediction"', 'you will']) {
    assert.ok(!flat.includes(banned), 'no ' + banned + ' in the payload');
  }
  const notes = b.notes.join(' ');
  assert.match(notes, /Nothing here states how the day will turn out/);
  assert.match(b.tara.note, /not a verdict/);
});
