/**
 * Life-returns tests. The claim this module makes is "least one date is the
 * day the graha was exactly on your natal degree" — so the tests recompute
 * the sky independently (straight from the ephemeris, not through the
 * module's own longitude helper) and, separately, re-derive the pass list
 * with a plain fine-step scan to prove the coarse-then-refine search misses
 * nothing and invents nothing.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../www/js/ephemeris.js');
const R = require('../www/js/returns.js');

const DAY = 86400000;
const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const NOW = Date.UTC(2027, 0, 2, 6, 0, 0);
const res = R.returns(chart, { now: NOW });
const block = g => res.grahas.find(b => b.graha === g);

/** Independent sidereal longitude, straight from the ephemeris primitives. */
function lonIndependent(graha, ms) {
  const jd = ms / DAY + 2440587.5;
  const ay = E.ayanamsa(jd, 'Lahiri');
  if (graha === 'Rahu') return ((E.moonNodeLongitude(jd) - ay) % 360 + 360) % 360;
  return ((E.planetGeocentricLongitude(graha, jd) - ay) % 360 + 360) % 360;
}
const wrapErr = (a, b) => Math.abs((((a - b) + 540) % 360) - 180);

/** Independent gold scan: plain fixed-step sampling + bisection. */
function goldPasses(graha, target, from, to, stepMs) {
  const f = t => (((lonIndependent(graha, t) - target) + 540) % 360) - 180;
  const out = [];
  let pt = from, pf = f(from);
  for (let t = from + stepMs; t <= to; t += stepMs) {
    const ft = f(t);
    if (Math.abs(pf) < 10 && Math.abs(ft) < 10 && pf !== 0 && (pf < 0) !== (ft < 0)) {
      let lo = pt, hi = t, flo = pf;
      for (let i = 0; i < 42; i++) {
        const m = (lo + hi) / 2, fm = f(m);
        if (flo * fm > 0) { lo = m; flo = fm; } else hi = m;
        if (hi - lo < 500) break;
      }
      out.push(Math.round((lo + hi) / 2));
    }
    pt = t; pf = ft;
  }
  return out.filter((v, i, a) => i === 0 || v - a[i - 1] > 2 * DAY);
}

test('returns: every pass puts the graha exactly on the natal degree', () => {
  for (const b of res.grahas) {
    assert.ok(b.passes.length >= 3, b.graha + ' returns repeatedly: ' + b.passes.length);
    for (const p of b.passes) {
      const got = lonIndependent(b.graha, p.at);
      assert.ok(wrapErr(got, b.natalLongitude) < 1e-4,
        `${b.graha} off by ${wrapErr(got, b.natalLongitude)}° at ${p.date}`);
      assert.ok(Math.abs(p.longitude - got) < 1e-4, b.graha + ' stored longitude agrees at ' + p.date);
    }
  }
});

test('returns: passes are chronological, inside the horizon, never twinned, never at birth', () => {
  for (const b of res.grahas) {
    for (let i = 0; i < b.passes.length; i++) {
      const p = b.passes[i];
      assert.ok(p.at > res.from && p.at <= res.to, b.graha + ' ' + p.date + ' inside the window');
      assert.ok(p.at - res.birthMs > 20 * DAY, b.graha + ' birth-instant crossing excluded');
      if (i) assert.ok(p.at - b.passes[i - 1].at > 2 * DAY, b.graha + ' no duplicate passes');
    }
  }
});

/* Two independent bisections of the same crossing land within a second of
 * each other, not on the same millisecond — so pass lists are compared with
 * a one-minute tolerance, which still pins every date (and pass count). */
function assertSamePasses(mine, gold, label) {
  assert.equal(mine.length, gold.length, label + ': same pass count (' + mine.length + ' vs ' + gold.length + ')');
  mine.forEach((v, i) => assert.ok(Math.abs(v - gold[i]) < 60000,
    `${label}: pass ${i} within a minute (${new Date(v).toISOString()} vs ${new Date(gold[i]).toISOString()})`));
}

test('returns: the coarse-refine scan finds the same passes as independent fine scans', () => {
  // Rahu's node is cheap enough for a full one-day gold scan over a century.
  const rahuGold = goldPasses('Rahu', block('Rahu').natalLongitude, res.from, res.to, DAY);
  assertSamePasses(block('Rahu').passes.map(p => p.at), rahuGold, 'Rahu daily gold');
  // Saturn and Jupiter: a seven-day gold scan over the whole horizon (a miss
  // anywhere would show), plus a daily gold scan around every found group.
  for (const g of ['Saturn', 'Jupiter']) {
    const gold7 = goldPasses(g, block(g).natalLongitude, res.from, res.to, 7 * DAY);
    assertSamePasses(block(g).passes.map(p => p.at), gold7, g + ' 7-day gold');
    for (const grp of block(g).groups) {
      const daily = goldPasses(g, block(g).natalLongitude,
        Math.max(res.from, grp.firstAt - 350 * DAY), Math.min(res.to, grp.lastAt + 350 * DAY), DAY);
      const mine = block(g).passes.filter(p => p.at >= grp.firstAt - 350 * DAY && p.at <= grp.lastAt + 350 * DAY).map(p => p.at);
      assertSamePasses(mine, daily, `${g} daily gold around the ${grp.firstDate} group`);
    }
  }
});

test('returns: grouping counts the returns a life actually contains', () => {
  const saturn = block('Saturn');
  assert.equal(saturn.groups.length, 4, 'infancy group + ages ~30, ~59, ~89');
  assert.equal(saturn.groups[0].infancy, true, 'the first-year hover is labelled infancy');
  const firstReturn = saturn.groups.find(g => !g.infancy);
  assert.ok(firstReturn.ageYears >= 28 && firstReturn.ageYears <= 31,
    'first adult Saturn return in the classic window: ' + firstReturn.ageYears);
  assert.deepEqual(saturn.groups.map(g => g.passCount), [2, 1, 3, 1]);
  const jupiter = block('Jupiter');
  assert.equal(jupiter.groups.length, 9, 'infancy + eight adult returns in a century');
  assert.ok(jupiter.groups.some(g => g.passCount === 3), 'Jupiter retrograde triples are grouped, not split');
  const rahu = block('Rahu');
  assert.equal(rahu.groups.length, 5);
  assert.ok(rahu.groups.every(g => g.passCount === 1), 'the node returns once per cycle here');
  for (const b of res.grahas) {
    for (let i = 1; i < b.groups.length; i++) {
      const gapYears = (b.groups[i].firstAt - b.groups[i - 1].firstAt) / (365.25 * DAY);
      assert.ok(gapYears > b.nominalYears * 0.8 && gapYears < b.nominalYears * 1.2,
        `${b.graha} group spacing near its ${b.nominalYears}y period: ${gapYears.toFixed(1)}`);
    }
  }
});

test('returns: a retrograde triple is three passes — direct, retrograde, direct', () => {
  const triple = block('Saturn').groups.find(g => g.passCount === 3);
  assert.ok(triple, 'sample chart has a triple Saturn return');
  const flags = triple.passes.map(p => p.retrograde);
  assert.deepEqual(flags, [false, true, false]);
});

test('returns: last, next and progress are consistent at a fixed now', () => {
  const saturn = block('Saturn');
  assert.equal(saturn.last.firstDate, '2026-03-23');
  assert.equal(saturn.next.firstDate, '2055-05-02');
  assert.ok(saturn.daysToNext > 0 && saturn.daysSinceLast >= 0);
  assert.ok(saturn.progress > 0 && saturn.progress < 1);
  // the next pass anywhere is Saturn's second 2055 pass? No — Jupiter's next
  // group starts earlier; whatever it is, it must be the soonest future pass.
  const soonest = res.grahas
    .flatMap(b => b.passes.filter(p => p.at > NOW).map(p => ({ graha: b.graha, at: p.at })))
    .sort((a, b) => a.at - b.at)[0];
  assert.equal(res.nextPass.graha, soonest.graha);
  assert.equal(res.nextPass.at, soonest.at);
  // before any return: last is null and progress runs from the birth instant
  const young = R.returns(chart, { now: res.birthMs + 365 * DAY, grahas: ['Rahu'] });
  assert.equal(young.grahas[0].last, null);
  assert.ok(young.grahas[0].next.firstDate.startsWith('2014'));
  assert.ok(young.grahas[0].progress > 0.04 && young.grahas[0].progress < 0.06);
  assert.equal(young.grahas[0].daysSinceLast, null);
});

test('returns: the same chart gives the same hash, a different birth minute does not', () => {
  assert.match(res.determinismHash, /^[0-9a-f]{8}$/);
  assert.equal(R.returns(chart, { now: NOW }).determinismHash, res.determinismHash);
  const other = R.returns(E.buildChart(Object.assign({}, profile, { birthDateTime: '1996-05-15T06:35' })),
    { now: NOW, grahas: ['Saturn'] });
  assert.notEqual(other.grahas[0].natalLongitude, block('Saturn').natalLongitude);
  assert.notEqual(other.determinismHash, res.determinismHash);
});

test('returns: horizon and graha subset options behave, bad charts are rejected', () => {
  const forty = R.returns(chart, { now: NOW, years: 40, grahas: ['Saturn'] });
  assert.equal(forty.grahas.length, 1);
  assert.ok(forty.grahas[0].passes.every(p => p.ageYears < 40));
  assert.equal(forty.grahas[0].passes.length, 3, 'infancy pair + the age-30 return');
  assert.throws(() => R.returns(null), /birth chart/);
  assert.throws(() => R.returns({ byName: {} }), /birth chart/);
});

test('returns: the module is wired into the shell, the cache and search', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
  assert.match(html, /<script src="js\/returns\.js" defer><\/script>/);
  assert.ok(html.indexOf('js/yearahead.js') < html.indexOf('js/returns.js'), 'loads after the ephemeris consumers it mirrors');
  assert.ok(html.indexOf('js/returns.js') < html.indexOf('js/app.js'), 'loads before the UI controller');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'www', 'sw.js'), 'utf8');
  assert.ok(sw.includes("'./js/returns.js'"), 'service worker precaches returns.js');
  const app = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'app.js'), 'utf8');
  assert.match(app, /SatyaReturns/, 'app binds the module');
  assert.match(app, /more-returns|returnsCard/, 'app renders the card');
  assert.match(app, /saturn return/, 'search index can find it by the name people use');
  assert.match(app, /\['returns', 'Life returns'/, 'jump index lists the section');
});

/* The jsdom click-through, guarded like the other UI suites so a bare clone
 * still passes the static checks above. */
let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch { JSDOM = null; }

test('returns: the More tab card and Ctrl+K search land on real dates', { skip: JSDOM ? false : 'jsdom not installed — run npm install' }, async () => {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const ROOT = path.join(__dirname, '..', 'www');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  for (const src of scripts) window.eval(fs.readFileSync(path.join(ROOT, src), 'utf8'));
  const doc = window.document;
  const click = sel => doc.querySelector(sel)
    .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

  click('[data-tab="more"]');
  const section = doc.getElementById('more-returns');
  assert.ok(section, 'returns section exists on the More tab');
  assert.match(section.textContent, /Life returns/);
  assert.match(section.textContent, /2055-05-02/, 'the sample chart\u2019s next Saturn return passes are dated');
  assert.match(section.textContent, /not a character reading|degree, not/, 'the no-doom framing is printed');
  assert.doesNotMatch(section.textContent, /NaN|undefined|\[object Object\]/);

  click('#searchBtn');
  const input = doc.getElementById('searchInput');
  input.value = 'saturn return';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const hit = doc.querySelector('#searchResults [data-target="more-returns"]');
  assert.ok(hit, 'Find anything finds Life returns by "saturn return"');
  hit.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await new Promise(r => setTimeout(r, 80));
  assert.equal(doc.activeElement && doc.activeElement.id, 'more-returns', 'focus landed on the section');
  assert.deepEqual(errors, []);
});
