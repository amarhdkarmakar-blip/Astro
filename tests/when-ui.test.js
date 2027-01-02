/**
 * When-desk UI tests. Booting the real index.html is the only way to catch the
 * failure modes a pure engine test cannot: a card that never renders because a
 * module was not loaded, a button with no handler, a receipt sheet that throws,
 * and — the point of the feature — a refusal log that is visibly on screen
 * beside the dates it kept.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('When-desk UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');

function boot(opts) {
  opts = opts || {};
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  if (opts.now != null) {
    const NativeDate = window.Date;
    const fixed = Number(opts.now);
    window.Date = class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [fixed])); }
      static now() { return fixed; }
    };
  }
  window.confirm = () => true;
  if (opts.storedProfile) window.localStorage.setItem('satya.profile.v1', JSON.stringify(opts.storedProfile));
  if (opts.storage) for (const [key, value] of Object.entries(opts.storage)) {
    window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  }
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    return el;
  };
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('when UI: the desk is on More, in the jump index and in global search', () => {
    const { window, doc, click, screen, errors } = boot();
    click('.tab[data-tab="more"]');
    assert.match(screen(), /The When desk/, 'the desk renders in the More shelf');
    assert.match(screen(), /When should/, 'with its own heading');
    assert.ok(doc.getElementById('more-when'), 'and its own jump target');
    // the jump chip and the shortcut card both reach it
    const chips = [...doc.querySelectorAll('.jump-index .btn')].map(b => b.textContent);
    assert.ok(chips.includes('When desk'), 'listed in the More jump index: ' + chips.join(', '));
    assert.deepEqual(errors, []);
    // global search finds it by its own vocabulary
    click('#searchBtn');
    const input = doc.querySelector('#searchInput') || doc.querySelector('.sheet input[type="search"]');
    assert.ok(input, 'search box opens');
    input.value = 'muhurta when';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.match(doc.getElementById('sheet').textContent, /When desk/, 'search offers the desk for “muhurta when”');
  });

  test('when UI: pressing Find renders ranked windows and the days it refused', () => {
    const { doc, click, screen, errors } = boot();
    click('.tab[data-tab="more"]');
    click('[data-action="when-find"]');
    const text = screen();
    assert.match(text, /janma /, 'the personal janma nakshatra is shown');
    assert.match(text, /passed the day screens/, 'the acceptance count is shown');
    assert.match(text, /The days that were refused, and why/, 'the refusal log is on screen beside the windows');
    assert.match(text, /Screens — a window either passes or is refused/, 'the screens are printed');
    assert.match(text, /Factors — they rank, they never forbid/, 'and the ranking factors are separated from them');
    assert.match(text, /Hash <code>|[Hh]ash [0-9a-f]{8}/, 'the receipt hash is printed');
    assert.deepEqual(errors, []);
  });

  test('when UI: a window opens its receipt, and the day sheet answers "why not another minute"', () => {
    const { doc, click, screen, errors } = boot();
    click('.tab[data-tab="more"]');
    // a narrower, faster ask, so the test stays quick
    const threeMonths = [...doc.querySelectorAll('[data-action="when-horizon"]')].find(b => /3 months/.test(b.textContent));
    click(threeMonths);
    click('[data-action="when-find"]');
    const receipt = doc.querySelector('[data-action="when-receipt"]');
    if (!receipt) {
      // no window in three months is a legitimate answer; the refusal log must explain it
      assert.match(screen(), /No window in this range passes all six screens/);
      return;
    }
    click(receipt);
    const sheet = doc.getElementById('sheet');
    assert.match(sheet.textContent, /receipt/, 'the receipt sheet opens');
    assert.match(sheet.textContent, /The sky at the edges/, 'the ascendant is re-read at the window edges');
    assert.match(sheet.textContent, /The factors, and what each is worth/, 'every factor and its points');
    click('[data-action="close-sheet"]');
    click(doc.querySelector('[data-action="when-maps-date"]'));
    assert.match(doc.getElementById('sheet').textContent, /Why not another minute/, 'the day sheet opens');
    assert.deepEqual(errors, []);
  });

  test('when UI: receipts and day sheets use the same current place as the search', () => {
    const profile = {
      name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
      latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
      zoneId: 'Asia/Kolkata', autoDst: true, ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
    };
    const current = { label: 'New York (current)', latitude: 40.7128, longitude: -74.006, utcOffsetMinutes: -300 };
    const { window, doc, click, errors } = boot({
      now: Date.UTC(2027, 0, 2, 11, 30), storedProfile: profile,
      storage: { 'satya.todayPlace.v1': current }
    });
    click('.tab[data-tab="more"]');
    click([...doc.querySelectorAll('[data-action="when-horizon"]')].find(b => /3 months/.test(b.textContent)));
    click('[data-action="when-find"]');
    const receiptButton = doc.querySelector('[data-action="when-receipt"]');
    assert.ok(receiptButton, 'the fixture has a window to inspect');
    click(receiptButton);
    const E = window.SatyaEphemeris;
    const expectedAsc = (hour, minute) => {
      const ms = Date.UTC(2027, 0, 4, hour, minute);
      const asc = E.ascendantLongitude(E.julianDay(ms), current.latitude, current.longitude, 'Lahiri');
      return `${E.SIGNS[Math.floor(asc / 30) % 12].name} ${(asc % 30).toFixed(2)}°`;
    };
    const receipt = doc.getElementById('sheet').textContent;
    assert.match(receipt, /2027-01-04/);
    assert.ok(receipt.includes(expectedAsc(12, 21)), 'start ascendant is re-read at New York coordinates');
    assert.ok(receipt.includes(expectedAsc(13, 4)), 'end ascendant is re-read at New York coordinates');
    click('[data-action="close-sheet"]');
    click(doc.querySelector('[data-action="when-maps-date"]'));
    const day = doc.getElementById('sheet').textContent;
    assert.match(day, /2027-01-04 at New York \(current\)/);
    assert.match(day, /Sunrise 07:20 · sunset 16:42 · Rahu Kaal 08:30 – 09:41/);
    assert.doesNotMatch(day, /NaN|undefined/);
    assert.deepEqual(errors, []);
  });

  test('when UI: changing the purpose or the horizon resets the answer instead of showing a stale list', () => {
    const { doc, click, screen } = boot();
    click('.tab[data-tab="more"]');
    click('[data-action="when-find"]');
    assert.match(screen(), /janma /);
    const travel = [...doc.querySelectorAll('[data-action="when-purpose"]')].find(b => /Travel/.test(b.textContent));
    click(travel);
    assert.doesNotMatch(screen(), /passed the day screens/, 'a stale window list is dropped, not re-labelled for another act');
    click('[data-action="when-find"]');
    assert.match(screen(), /Travel/, 'the new ask computes for the new purpose');
  });
}
