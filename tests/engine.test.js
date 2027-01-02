const test = require('node:test');
const assert = require('node:assert/strict');

const E = require('../www/js/ephemeris.js');
const V = require('../www/js/vedic.js');
const L = require('../www/js/ledger.js');

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

test('astronomy: solar longitudes match the seasons within 1.5 degrees', () => {
  const checks = [
    ['2026-03-20T14:00', 0],
    ['2026-06-21T08:00', 90],
    ['2026-09-23T00:00', 180],
    ['2026-12-21T20:00', 270]
  ];
  for (const [local, expected] of checks) {
    const jd = E.julianDay(E.toUtcMs(local, 0));
    const diff = Math.abs(E.mod(E.sunLongitude(jd) - expected + 180, 360) - 180);
    assert.ok(diff < 1.5, `${local}: sun longitude off by ${diff.toFixed(2)}°`);
  }
});

test('astronomy: Moon moves 11-16 degrees per day', () => {
  const jd = E.julianDay(E.toUtcMs('2026-06-01T00:00', 0));
  const delta = E.mod(E.moonLongitude(jd + 1) - E.moonLongitude(jd) + 180, 360) - 180;
  assert.ok(delta > 11 && delta < 16, `lunar daily motion ${delta.toFixed(2)}°`);
});

test('astronomy: ayanamsa values are in expected ranges', () => {
  const jd = E.julianDay(E.toUtcMs('2026-01-01T00:00', 0));
  const lahiri = E.ayanamsa(jd, 'Lahiri');
  assert.ok(lahiri > 23.5 && lahiri < 25.5, `Lahiri ${lahiri}`);
  assert.equal(E.ayanamsa(jd, 'Sayan'), 0);
  assert.ok(E.ayanamsa(jd, 'Raman') < lahiri);
});

test('chart: deterministic, internally consistent, 9 grahas and 12 houses', () => {
  const a = E.buildChart(PROFILE);
  const b = E.buildChart(PROFILE);
  assert.deepEqual(a, b);
  assert.equal(a.planets.length, 9);
  assert.equal(a.houses.length, 12);
  assert.equal(new Set(a.houses.map(h => h.sign)).size, 12);
  for (const p of a.planets) {
    assert.ok(p.sign >= 0 && p.sign < 12);
    assert.ok(p.house >= 1 && p.house <= 12);
    assert.ok(p.degreeInSign >= 0 && p.degreeInSign < 30);
    assert.ok(p.d9Sign >= 0 && p.d9Sign < 12);
    assert.equal(a.houses[p.house - 1].planets.includes(p.name), true);
    assert.equal(a.houses[p.house - 1].sign, p.sign);
  }
});

test('dasha: Vimshottari periods total 120 years and antardashas are contiguous', () => {
  assert.equal(Object.values(E.DASHA_YEARS).reduce((s, y) => s + y, 0), 120);
  assert.equal(E.DASHA_ORDER.length, 9);
  const c = E.buildChart(PROFILE);
  const m = c.dasha.major[2];
  let cursor = m.start;
  const total = m.antardashas.reduce((s, ad) => s + (ad.end - ad.start), 0);
  for (const ad of m.antardashas) {
    assert.ok(Math.abs(ad.start - cursor) < 1, 'antardasha gap');
    cursor = ad.end;
  }
  assert.ok(Math.abs(total - m.years * 365.25 * 86400000) < 60000, 'antardasha sum');
});

test('interpret: deterministic, rule-cited, capped confidence, no remedies', () => {
  const c = E.buildChart(PROFILE);
  const now = Date.UTC(2026, 11, 31);
  const a = V.interpret(c, 'career', 'Should I change jobs?', now);
  const b = V.interpret(c, 'career', 'Should I change jobs?', now);
  assert.equal(a.determinismHash, b.determinismHash);
  assert.deepEqual(a.claims, b.claims);
  assert.ok(a.claims.length >= 2);
  for (const cl of a.claims) {
    assert.ok(cl.evidence[0].ruleId.startsWith('BPHS-'));
    assert.ok(cl.evidence[0].fact.length > 5);
    assert.ok(['Moderate', 'Low–moderate', 'Low'].includes(cl.confidence));
    assert.ok(cl.window.start <= cl.window.end);
    assert.ok(cl.statement.length > 20);
  }
  assert.match(a.summary, /No remedies are recommended or sold/);
  for (const topic of Object.keys(V.TOPICS)) {
    assert.ok(V.interpret(c, topic, '', now).claims.length >= 2, topic);
  }
});

test('interpret: windows are short enough to be checkable and text is grammatical', () => {
  const c = E.buildChart(PROFILE);
  const now = Date.UTC(2026, 11, 31);
  for (const topic of Object.keys(V.TOPICS)) {
    const r = V.interpret(c, topic, '', now);
    for (const cl of r.claims) {
      const years = (Date.parse(cl.window.end) - Date.parse(cl.window.start)) / (365.25 * 86400000);
      assert.ok(years <= 3.05, `${topic} window too long: ${years.toFixed(1)}y`);
      const badOrdinal = [...cl.statement.matchAll(/\b(\d+)th\b/g)]
        .some(m => { const n = Number(m[1]) % 100; return [1, 2, 3].includes(n % 10) && ![11, 12, 13].includes(n); });
      assert.ok(!badOrdinal, `bad ordinal in: ${cl.statement}`);
      assert.ok(!/\b1 chart rules\b/.test(r.summary));
    }
  }
});

test('audit: flags fear and remedy upsells, rewards neutral text', () => {
  const c = E.buildChart(PROFILE);
  const bad = V.auditReading('You have Kaal Sarp Dosha and will definitely suffer. Buy a ₹5000 gemstone remedy and recharge your wallet.', c);
  assert.ok(bad.score < 60);
  assert.ok(bad.flags.some(f => f.id === 'fear'));
  assert.ok(bad.flags.some(f => f.id === 'upsell'));
  assert.ok(bad.flags.some(f => f.id === 'certainty'));
  const good = V.auditReading('Your chart shows a steady career period with room for growth.', c);
  assert.ok(good.score >= 85);
  const refs = V.auditReading('Moon and Jupiter are in your chart.', c);
  assert.equal(refs.references.length, 2);
});

test('audit: flags urgency pressure and karmic blame, and does not over-flag neutral wording', () => {
  const c = E.buildChart(PROFILE);
  const pressure = V.auditReading('Act now, this is your last chance. Your past life karmic debt is why things fail.', c);
  assert.ok(pressure.flags.some(f => f.id === 'urgency'), 'urgency category should fire');
  assert.ok(pressure.flags.some(f => f.id === 'karma-blame'), 'karma-blame category should fire');
  assert.ok(pressure.score < 85);
  // Ordinary wording that merely contains similar letters must not trip the new lists.
  const plain = V.auditReading('Jupiter supports study this year; a single focused plan using your existing skills should help.', c);
  assert.ok(!plain.flags.some(f => f.id === 'urgency' || f.id === 'karma-blame'));
  assert.ok(plain.score >= 85);
});

test('audit: cross-checks grahas named in any of the six interface languages', () => {
  const c = E.buildChart(PROFILE);
  // English names still resolve, and the result carries a determinism hash.
  const en = V.auditReading('The Sun and Saturn are in your chart.', c);
  assert.equal(en.references.length, 2);
  assert.ok(en.determinismHash, 'audit result carries a determinism hash');
  assert.equal(en.determinismHash, V.auditReading('The Sun and Saturn are in your chart.', c).determinismHash,
    'same text + chart gives the same audit hash');
  // A Devanagari reading is cross-checked, not skipped.
  const hi = V.auditReading('गुरु और शनि आपकी कुंडली में हैं।', c);
  assert.equal(hi.references.length, 2, 'Hindi graha names are cross-checked');
  assert.ok(hi.references.some(r => r.startsWith('Jupiter')), 'Jupiter resolved from Hindi');
  assert.ok(hi.references.some(r => r.startsWith('Saturn')), 'Saturn resolved from Hindi');
  // A weekday that merely extends a graha name is not misread as a planet.
  const wd = V.auditReading('गुरुवार शनिवार की बात है।', c);
  assert.equal(wd.references.length, 0, 'weekday-only text names no graha');
  // Other scripts resolve too.
  const ta = V.auditReading('குரு மற்றும் சனி உங்கள் ஜாதகத்தில் உள்ளன.', c);
  assert.equal(ta.references.length, 2, 'Tamil graha names are cross-checked');
});

test('panchang: deterministic, structurally complete, daylight hours sane', () => {
  const a = E.panchangForDate('2026-12-31', 20.2961, 85.8245, 330, 'Lahiri');
  const b = E.panchangForDate('2026-12-31', 20.2961, 85.8245, 330, 'Lahiri');
  assert.deepEqual(a, b);
  assert.match(a.sunrise, /^\d{2}:\d{2}$/);
  assert.match(a.sunset, /^\d{2}:\d{2}$/);
  assert.match(a.rahuKaal, /^\d{2}:\d{2} – \d{2}:\d{2}$/);
  // Bhubaneswar in December: sunrise ~06:18 IST, sunset ~17:25 IST
  const toMin = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  assert.ok(toMin(a.sunrise) > 5 * 60 + 45 && toMin(a.sunrise) < 6 * 60 + 45, a.sunrise);
  assert.ok(toMin(a.sunset) > 16 * 60 + 45 && toMin(a.sunset) < 17 * 60 + 45, a.sunset);
  assert.ok(a.tithi && a.nakshatra);
  assert.ok(!a.tithi.includes('Purnima / Amavasya'));
});

test('panchang: tithi matches known new/full moons and is never clamped', () => {
  const at = d => E.panchangForDate(d, 20.2961, 85.8245, 330, 'Lahiri');
  assert.equal(at('2026-01-03').tithi, 'Shukla Purnima');   // full moon 3 Jan 2026
  assert.equal(at('2026-01-18').tithi, 'Krishna Amavasya'); // new moon 18 Jan 2026
  assert.ok(at('2026-12-31').tithiNumber > 15, 'waning fortnight must exceed tithi 15');
  assert.equal(at('2026-12-31').paksha, 'Krishna');
  assert.ok(!/Purnima \/ Amavasya/.test(at('2026-12-31').tithi));
});

test('panchang: polar day and night return null timings instead of nonsense', () => {
  const summer = E.panchangForDate('1990-06-21', 78.2, 15.6, 60, 'Lahiri');
  const winter = E.panchangForDate('1990-12-21', 78.2, 15.6, 60, 'Lahiri');
  assert.equal(summer.sunrise, null);
  assert.equal(summer.polar, 'day');
  assert.equal(winter.sunrise, null);
  assert.equal(winter.polar, 'night');
  assert.equal(summer.rahuKaal, null);
  assert.equal(winter.rahuKaal, null);
});

test('buildChart: rejects impossible birth data instead of returning a wrong chart', () => {
  const base = { birthDateTime: '1990-01-01T12:00', latitude: 20, longitude: 85, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
  assert.throws(() => E.buildChart({ ...base, latitude: 999 }), /Latitude/);
  assert.throws(() => E.buildChart({ ...base, longitude: -200 }), /Longitude/);
  assert.throws(() => E.buildChart({ ...base, utcOffsetMinutes: 'x' }), /UTC offset/);
  assert.throws(() => E.buildChart({ ...base, birthDateTime: 'nope' }), /Invalid local date/);
  assert.throws(() => E.buildChart(null), /required/);
});

test('ascendant: degree within sign is reported in 0..30 range', () => {
  const c = E.buildChart(PROFILE);
  assert.ok(c.ascendantDegreeInSign >= 0 && c.ascendantDegreeInSign < 30);
  assert.ok(Math.abs(c.ascendant - (c.ascendantSign * 30 + c.ascendantDegreeInSign)) < 1e-9);
});

// Minimal localStorage stub for ledger tests
const store = new Map();
global.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};

test('ledger: dedupes claims, resolves outcomes, computes accuracy, clears', () => {
  L.clear();
  const c = E.buildChart(PROFILE);
  const reading = V.interpret(c, 'marriage', '', Date.UTC(2026, 11, 31));
  assert.equal(L.addClaims(reading.claims).length, reading.claims.length);
  assert.equal(L.addClaims(reading.claims).length, reading.claims.length); // no duplicates
  const first = L.getEntries()[0];
  L.resolve(first.id, 'confirmed', 'It happened');
  L.resolve(L.getEntries()[1].id, 'not_happened', '');
  const sc = L.scorecard();
  assert.equal(sc.total, reading.claims.length);
  assert.equal(sc.resolved, 2);
  assert.equal(sc.correct, 1);
  assert.equal(sc.accuracy, 50);
  // The engine tallies a per-rule track record so the reader can see which
  // cited rule held up, not just an aggregate by topic.
  assert.ok(sc.byRule && Object.keys(sc.byRule).length >= 1, 'per-rule track record is computed');
  for (const r of Object.values(sc.byRule)) {
    assert.ok(r.total >= 1);
    assert.ok(r.correct <= r.total);
    assert.equal(Math.round(100 * r.correct / r.total) >= 0, true);
  }
  const parsed = JSON.parse(L.exportEntries());
  assert.equal(parsed.app, 'Satya');
  assert.equal(parsed.entries.length, reading.claims.length);
  assert.equal(L.clear().length, 0);
});
