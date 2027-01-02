/**
 * UI smoke tests: boots index.html in jsdom, drives every tab and the risky flows
 * (profile validation, ledger resolve/import, audit, wipe) and fails on any
 * uncaught error or leaked HTML entity.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');
// Boot with EXACTLY the scripts index.html loads, in index.html's order. This
// used to be a hand-copied list, and the copy included four modules (rashifal,
// calendar, numerology, vivaha) that index.html never loaded — so every UI
// test passed while those four cards were silently dead in the browser and
// the APK. Deriving the list from the page makes that drift impossible;
// tests/assets.test.js and tests/packaging.test.js additionally pin the page
// list to the files on disk and the offline cache.
function boot(opts) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  // opts.storedProfile seeds the saved birth profile before the app starts
  const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, {
    url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc
  });
  const { window } = dom;
  // A fixed clock makes place/civil-date regressions reproducible at UTC
  // boundaries and before sunrise without changing the application code.
  if (opts && opts.now != null) {
    const NativeDate = window.Date;
    const fixed = Number(opts.now);
    window.Date = class extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [fixed])); }
      static now() { return fixed; }
    };
  }
  window.confirm = () => true;
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  if (opts && opts.storedProfile !== undefined) window.localStorage.setItem('satya.profile.v1', JSON.stringify(opts.storedProfile));
  // opts.storage seeds any other keys (e.g. the current place) before the app starts
  if (opts && opts.storage) for (const [k, v] of Object.entries(opts.storage)) window.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  // the app lands on Today; most tests want the chart tab, so open it unless
  // the test is specifically about the landing screen
  const startTab = (opts && opts.tab) || 'chart';
  if (startTab !== 'today') click(`[data-tab="${startTab}"]`);
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('ui: every tab renders without throwing', () => {
    const { doc, click, errors, screen } = boot();
    assert.match(screen(), /Birth profile/);
    assert.match(screen(), /Graha positions/);
    for (const tab of ['match', 'ask', 'ledger', 'audit', 'sky', 'more', 'today', 'chart']) click(`[data-tab="${tab}"]`);
    assert.match(screen(), /Birth profile/);
    assert.deepEqual(errors, []);
  });

  test('ui: the responsive shell keeps quick actions and personal tools one tap away', () => {
    const { doc, click, errors, screen } = boot({ tab: 'today' });
    assert.ok(doc.querySelector('.sidebar .tabbar'), 'desktop navigation rail is present');
    assert.ok(doc.querySelector('.app-main #screen'), 'main content has its own responsive column');
    assert.equal(doc.querySelectorAll('.quick-action').length, 4, 'four useful shortcuts on Today');
    assert.match(screen(), /Aarav/, 'the greeting and sample welcome use the actual profile, not the panchang object');
    assert.ok(doc.querySelector('.svg-sprite #i-chart'), 'icons are local SVG symbols');
    click('.quick-action[data-value="chart"]');
    assert.match(screen(), /Birth profile/, 'quick action opens the chart');
    click('[data-tab="more"]');
    assert.equal(doc.querySelectorAll('.shortcut-card').length, 4, 'Ledger, Audit, the When desk and Ask are reachable from More');
    click('.shortcut-card[data-value="ledger"]');
    assert.match(screen(), /Prediction Ledger/);
    assert.equal(doc.getElementById('app').dataset.tab, 'ledger');
    assert.ok(doc.querySelector('[data-tab="more"]').classList.contains('mobile-parent-active'), 'phone dock keeps the parent destination visible');
    assert.deepEqual(errors, []);
  });

  test('ui: the app lands on Today, and Today shows a real panchang and sky', () => {
    const { doc, screen, errors } = boot({ tab: 'today' });
    assert.equal(doc.querySelector('.tab.active').dataset.tab, 'today');
    const text = screen();
    assert.match(text, /Today/);
    assert.match(text, /Panchang today/);
    assert.match(text, /\d{4}-\d{2}-\d{2}/, 'a dated brief');
    // the panchang limbs are present and are not placeholders
    assert.match(text, /Tithi(Shukla|Krishna)/);
    assert.match(text, /Sunrise \/ Sunset\d{2}:\d{2} \/ \d{2}:\d{2}/);
    assert.match(text, /Rahu Kaal\d{2}:\d{2} – \d{2}:\d{2}/);
    // nine grahas, each with its two house numbers
    assert.equal((text.match(/[ml]\b/g) || []).length >= 9, true);
    for (const g of ['सूर्य Sun', 'चंद्र Moon', 'मंगल Mars', 'बुध Mercury', 'गुरु Jupiter', 'शुक्र Venus', 'शनि Saturn', 'राहु Rahu', 'केतु Ketu']) {
      assert.ok(text.includes(g), 'today lists ' + g);
    }
    assert.match(text, /The sky now/);
    assert.match(text, /What changed since yesterday/);
    assert.match(text, /Transit flags/);
    assert.match(text, /Next exact dates/);
    assert.match(text, /Hash [0-9a-f]{8}/);
    assert.match(text, /no daily prediction/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: every module app.js expects is actually loaded by the page', () => {
    // Regression: index.html once omitted rashifal/calendar/numerology/vivaha.
    // app.js catches the resulting TypeErrors and renders '' for those cards,
    // so the failure was silent. boot() now loads only what the page loads,
    // and this test pins the four modules (and their two Today cards) in place.
    const { window, screen, errors } = boot({ tab: 'today' });
    for (const g of ['SatyaRashifal', 'SatyaCalendar', 'SatyaNumerology', 'SatyaVivaha']) {
      assert.ok(window[g], g + ' is defined');
    }
    const text = screen();
    assert.match(text, /All twelve Moon signs/, 'the rashifal card renders on Today');
    assert.match(text, /Panchang calendar/, 'the calendar card renders on Today');
    assert.deepEqual(errors, []);
  });

  test('ui: the sky explorer measures any moment against the natal chart', () => {
    const { doc, window, click, screen, errors } = boot({ tab: 'today' });
    assert.match(screen(), /Sky at any moment/);
    assert.ok(window.SatyaTimeTravel, 'SatyaTimeTravel is loaded by the page');

    // a preset moves the moment (and re-renders without throwing)
    click('[data-action="sky-preset"][data-value="+30d"]');
    assert.match(screen(), /Sky at any moment/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);

    // typing a moment and casting shows that moment's sky, dasha and date
    const input = doc.getElementById('skyAtInput');
    assert.ok(input, 'datetime input present');
    input.value = '2000-01-01T12:00';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    click('[data-action="sky-cast"]');
    const text = screen();
    assert.match(text, /2000-01-01/, 'the chosen date is shown');
    assert.match(text, /Running then/, 'the dasha of that moment is printed');
    assert.match(text, /Tightest contacts at that instant/);
    assert.match(text, /Hash [0-9a-f]{8}/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the marriage muhurta card lists windows and the rules behind them', () => {
    const { doc, click, screen, errors } = boot({ tab: 'match' });
    const text = screen();
    assert.match(text, /Marriage muhurta/);
    assert.match(text, /When the sky actually allows it/);
    assert.match(text, /\d+ days? in 3 months/);
    // a window is a clock range with a lagna and the benefic standing in it
    const windows = [...text.matchAll(/(\d{2}:\d{2})\s*–\s*(\d{2}:\d{2})\s+(\d+)\s+min\s+(\w+)\s+lagna/g)];
    assert.ok(windows.length >= 1, 'at least one window is offered');
    for (const m of windows) assert.ok(Number(m[3]) >= 15, 'a window is a real interval');
    // the rules, with their sources, are on the card
    assert.match(text, /What was checked, and where it comes from/);
    assert.match(text, /Muhurta Chintamani/);
    assert.match(text, /computed here/);
    // widening the search changes the answer
    click('[data-action="vivaha-months"][data-value="6"]');
    assert.match(screen(), /days? in 6 months/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the numerology card shows the working and then the chart', () => {
    const { doc, screen, errors } = boot({ tab: 'chart' });
    const text = screen();
    assert.match(text, /Numerology/);
    assert.match(text, /Janma \(birth\) number/);
    assert.match(text, /Bhagya \(destiny\) number/);
    // the reduction is printed, not just its result
    assert.match(text, /\d+ \u2192 \d+/);
    // and every number's graha is looked up in the real chart
    const lines = [...text.matchAll(/Number (\d+) \u2192 (\w+)/g)];
    assert.ok(lines.length >= 2, 'a graha per number');
    for (const m of lines) {
      assert.match(text, new RegExp(m[2] + ' is in the \\d+(st|nd|rd|th) house from your Lagna'), m[2] + ' is placed');
    }
    assert.match(text, /arithmetic, not astronomy/);
    assert.doesNotMatch(text, /lucky|you will/i);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: every script the page loads is cached by the service worker', () => {
    // The app promises to work offline. A module added to index.html but not to
    // the service worker breaks that promise silently, so check the two lists.
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
    assert.ok(scripts.length > 20, 'the page loads its modules: ' + scripts.length);
    const missing = scripts.filter(src => !sw.includes("'./" + src + "'"));
    assert.deepEqual(missing, [], 'these scripts are not in the offline cache');
    // and the cache name must change when the asset list does, or old clients keep the old files
    const cached = [...sw.matchAll(/'(\.\/js\/[^']+)'/g)].map(m => m[1].replace('./', ''));
    for (const src of scripts) assert.ok(cached.includes(src) || sw.includes("'./" + src + "'"), src + ' is cached');
    assert.match(sw, /const CACHE = 'satya-v\d+';/);
  });

  test('ui: the panchang calendar pages months and opens any day', () => {
    const { doc, click, screen, errors } = boot({ tab: 'today' });
    assert.match(screen(), /Panchang calendar/);
    const heads = doc.querySelectorAll('.cal-head');
    assert.equal(heads.length, 7, 'seven weekday columns');
    const cells = [...doc.querySelectorAll('[data-action="cal-day"]')];
    assert.ok(cells.length >= 28 && cells.length <= 31, 'a month of cells: ' + cells.length);
    // the first cell of the month is the 1st, and today is marked
    const firstDay = cells.map(c => Number(c.dataset.value.slice(8))).sort((a, b) => a - b)[0];
    assert.equal(firstDay, 1);
    assert.equal(doc.querySelectorAll('.cal-cell.today').length, 1, 'today is marked once');
    // a month back and forward again returns the same label
    const label = () => doc.querySelector('.cal').previousElementSibling.textContent.trim();
    const start = label();
    click('[data-action="cal-prev"]');
    const prev = label();
    assert.notEqual(prev, start);
    click('[data-action="cal-next"]');
    assert.equal(label(), start, 'next undoes prev');
    // opening a day shows its panchang, and the day is marked selected
    const cell = doc.querySelector('[data-action="cal-day"]');
    const date = cell.dataset.value;
    click(cell);
    assert.equal(doc.querySelector('.cal-cell.sel').dataset.value, date);
    const text = screen();
    assert.ok(text.includes(date), 'the detail names the date');
    assert.match(text, /Tithi|Rahu Kaal/);
    assert.match(text, /Hash [0-9a-f]{8}/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the rashifal card pages through all twelve Moon signs', () => {
    const { doc, click, screen, errors } = boot({ tab: 'today' });
    assert.match(screen(), /All twelve Moon signs/);
    const buttons = doc.querySelectorAll('[data-action="rashi"]');
    assert.equal(buttons.length, 12, 'one button per sign');
    // the app opens on your own Moon sign and says so
    assert.match(screen(), /your Moon/);
    let seen = new Set();
    for (let s = 0; s < 12; s++) {
      click(`[data-action="rashi"][data-value="${s}"]`);
      const text = screen();
      const tally = /(\d) of 9 transits in the classically favourable houses/.exec(text);
      assert.ok(tally, 'sign ' + s + ' has a tally');
      seen.add(tally[1] + '|' + s);
      assert.match(text, /favourable/);
      assert.match(text, /Phaladeepika 26/);
      assert.match(text, /disputed/);
      const pressed = [...doc.querySelectorAll('[data-action="rashi"]')].filter(b => b.getAttribute('aria-pressed') === 'true');
      assert.equal(pressed.length, 1);
      assert.equal(pressed[0].dataset.value, String(s));
      assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    }
    assert.equal(seen.size, 12, 'every sign produced its own line');
    assert.deepEqual(errors, []);
  });

  test('ui: chart interactions (style, degrees, all 12 houses, reset)', () => {
    const { doc, click, errors, screen } = boot();
    click('[data-action="style"][data-value="south"]');
    assert.match(screen(), /South Indian/);
    click('[data-action="toggle-degrees"]');
    for (let h = 1; h <= 12; h++) {
      const el = doc.querySelector(`[data-action="select-house"][data-house="${h}"]`);
      assert.ok(el, 'house slot ' + h);
      click(el);
      assert.match(screen(), new RegExp(`House ${h} `));
    }
    click('[data-action="reset-rotate"]');
    assert.match(screen(), /House 1 /);
    assert.deepEqual(errors, []);
  });

  test('ui: all four chart styles draw the same chart', () => {
    const { doc, click, errors } = boot();
    const grahas = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'];
    const seen = {};
    for (const style of ['north', 'south', 'east', 'wheel']) {
      click(`[data-action="style"][data-value="${style}"]`);
      const svg = doc.querySelector('.chart-wrap svg');
      assert.ok(svg, style + ' renders an svg');
      assert.match(svg.getAttribute('aria-label'), /chart|wheel/, style + ' is labelled for screen readers');
      assert.doesNotMatch(svg.outerHTML, /NaN|undefined/);
      // the twelve houses are always selectable, whichever cells they live in
      for (let h = 1; h <= 12; h++) {
        assert.ok(doc.querySelector(`[data-action="select-house"][data-house="${h}"]`), `${style}: house ${h} reachable`);
      }
      const text = svg.textContent;
      // every graha is drawn somewhere, exactly once as a label
      const drawn = grahas.filter(g => new RegExp('(^|[^A-Za-z])' + g + '([^A-Za-z]|$)').test(text));
      assert.deepEqual(drawn.sort(), grahas.slice().sort(), style + ' draws all nine grahas');
      seen[style] = text.replace(/\s+/g, ' ').trim();
      // the active style is the one the reader pressed, and it says so
      const pressed = [...doc.querySelectorAll('[data-action="style"]')].filter(b => b.getAttribute('aria-pressed') === 'true');
      assert.equal(pressed.length, 1);
      assert.equal(pressed[0].dataset.value, style);
    }
    // the sign-fixed layouts carry the same sign vocabulary as each other
    for (const style of ['south', 'east']) assert.match(seen[style], /Ar|Ta|Ge|Cn/);
    // the wheel is the only style with aspect chords
    assert.equal(doc.querySelectorAll('.aspect').length > 0, true);
    click('[data-action="style"][data-value="north"]');
    assert.equal(doc.querySelectorAll('.aspect').length, 0);
    // and the caption tells the reader what the chosen style holds fixed
    assert.match(doc.querySelector('.varga-note').textContent, /Houses are fixed/);
    click('[data-action="style"][data-value="east"]');
    assert.match(doc.querySelector('.varga-note').textContent, /corner cells split diagonally/);
    assert.deepEqual(errors, []);
  });

  test('ui: the relationship chart switches between overlay, composite and Davison', () => {
    const { doc, click, window, screen, errors } = boot();
    click('[data-tab="match"]');
    const form = doc.getElementById('matchForm');
    form.querySelector('[name="name"]').value = 'Priya';
    form.querySelector('[name="date"]').value = '1998-11-02';
    form.querySelector('[name="time"]').value = '14:20';
    form.querySelector('[name="latitude"]').value = '20.4625';
    form.querySelector('[name="longitude"]').value = '85.8830';
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.match(screen(), /Relationship chart/);
    const text = screen();
    // since the synastry wheels landed (1.2.1) the overlay is one wheel —
    // native grahas inside, partner's outside — not two charts side by side
    assert.match(text, /two skies, one wheel/);
    assert.match(text, /One wheel, two skies/);
    assert.match(text, /both charts on one wheel/);
    click('[data-action="overlay-kind"][data-value="composite"]');
    assert.match(screen(), /midpoints/);
    assert.match(screen(), /Hash [0-9a-f]{8}/);
    assert.match(screen(), /The midpoint of every pair of grahas/);
    click('[data-action="overlay-kind"][data-value="davison"]');
    assert.match(screen(), /a real sky/);
    assert.match(screen(), /Cast for \d{4}-\d{2}-\d{2} \d{2}:\d{2} UT/);
    assert.match(screen(), /computed in UT so no local-time convention is invented/);
    const pressed = [...doc.querySelectorAll('[data-action="overlay-kind"]')].filter(b => b.getAttribute('aria-pressed') === 'true');
    assert.equal(pressed.length, 1);
    assert.equal(pressed[0].dataset.value, 'davison');
    // relationship charts are pictures: no house taps added by them
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the derived-chart card switches views and never claims to be natal', () => {
    const { doc, click, screen, errors } = boot();
    assert.match(screen(), /Derived charts/);
    const natalHouses = doc.querySelectorAll('[data-action="select-house"]').length;
    assert.equal(natalHouses, 12, 'the natal chart stays interactive');
    for (const kind of ['harmonic', 'draconic', 'progressed', 'solararc']) {
      click(`[data-action="derived"][data-value="${kind}"]`);
      const text = screen();
      assert.match(text, /Derived charts/);
      assert.match(text, /Hash [0-9a-f]{8}/, kind + ' prints its hash');
      assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
      // the derived chart is a picture, not a second interactive chart
      assert.equal(doc.querySelectorAll('[data-action="select-house"]').length, 12, kind + ' adds no house taps');
      // what the view is, is stated on the card
      const pill = /One sky, five ways of looking at it([\s\S]{0,40})/.exec(text);
      assert.ok(pill, kind + ': card head present');
      const pressed = [...doc.querySelectorAll('[data-action="derived"]')].filter(b => b.getAttribute('aria-pressed') === 'true');
      assert.equal(pressed.length, 1);
      assert.equal(pressed[0].dataset.value, kind);
    }
    click('[data-action="derived"][data-value="natal"]');
    assert.match(screen(), /Birth chart, unmodified/);
    assert.deepEqual(errors, []);
  });

  test('ui: the Matching tab overlays the two charts after Ashtakoota', () => {
    const { doc, click, window, screen, errors } = boot();
    click('[data-tab="match"]');
    const form = doc.getElementById('matchForm');
    form.querySelector('[name="name"]').value = 'Priya';
    form.querySelector('[name="date"]').value = '1998-11-02';
    form.querySelector('[name="time"]').value = '14:20';
    form.querySelector('[name="placeName"]').value = 'Cuttack';
    form.querySelector('[name="latitude"]').value = '20.4625';
    form.querySelector('[name="longitude"]').value = '85.8830';
    form.querySelector('[name="utcOffsetMinutes"]').value = '330';
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    const text = screen();
    assert.match(text, /Chart overlay/);
    assert.match(text, /\d+ cross-contacts/);
    for (const need of ['House overlay', 'Your grahas in their houses', 'Their grahas in your houses',
      'The shared clock', 'shared days', 'What this does not say', 'No total is printed on purpose']) {
      assert.ok(text.includes(need), 'missing: ' + need);
    }
    // both people's charts are drawn on the one overlay wheel (1.2.1),
    // inner ring native, outer ring partner, cross-aspects as chords
    const svgs = doc.querySelectorAll('.chart-wrap svg, .card svg');
    assert.ok(svgs.length >= 1, 'the overlay wheel is drawn');
    assert.match(text, /One wheel, two skies/);
    assert.equal(doc.querySelectorAll('.syn-dot').length, 2, 'legend names both rings');
    assert.match(text, /both charts on one wheel/);
    // the overlay charts must not steal the house-selection interaction
    const selector = doc.querySelectorAll('#screen [data-action="select-house"]');
    assert.equal(selector.length, 0, 'no house taps inside the overlay');
    // and the card prints a hash, with no literal escapes leaking through
    assert.match(text, /Hash [0-9a-f]{8}/);
    assert.doesNotMatch(text, /\\u[0-9a-f]{4}/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: profile names with markup are escaped, never rendered as HTML', () => {
    const { doc, window, click, screen } = boot();
    click('[data-action="edit-profile"]');
    const form = doc.getElementById('profileForm');
    form.querySelector('[name="name"]').value = '<img src=x onerror=alert(1)>A & B';
    form.querySelector('[name="date"]').value = '2000-02-29';
    form.querySelector('[name="time"]').value = '23:59';
    form.requestSubmit();
    assert.match(screen(), /2000-02-29/);
    const chip = doc.getElementById('profileChip');
    assert.ok(!chip.textContent.includes('&amp;'), 'chip must not show HTML entities');
    assert.equal(doc.querySelectorAll('#screen img').length, 0, 'markup must not become DOM');
    assert.deepEqual(window.SatyaLedger.getProfile().name.includes('<img'), true);
  });

  test('ui: unknown birth time falls back to 12:00 and stays labelled Unknown', () => {
    const { doc, window, click } = boot();
    click('[data-action="edit-profile"]');
    const form = doc.getElementById('profileForm');
    form.querySelector('[name="date"]').value = '1988-11-02';
    form.querySelector('[name="time"]').value = '';
    form.requestSubmit();
    const saved = window.SatyaLedger.getProfile();
    assert.equal(saved.birthDateTime, '1988-11-02T12:00');
    assert.equal(saved.birthTimeCertainty, 'Unknown');
  });

  test('ui: invalid coordinates are rejected and the old chart survives', () => {
    const { doc, window, click } = boot();
    const before = window.SatyaLedger.getProfile();
    click('[data-action="edit-profile"]');
    const form = doc.getElementById('profileForm');
    form.querySelector('[name="latitude"]').value = '999';
    form.requestSubmit();
    assert.equal(window.SatyaLedger.getProfile(), before, 'profile must not change');
    assert.match(doc.getElementById('toast').textContent, /Latitude/);
  });


  test('ui: divisional chart selector redraws the kundli for every varga', () => {
    const { doc, click, screen, errors } = boot();
    assert.match(screen(), /D1 Rashi chart/);
    for (const key of ['D9', 'D10', 'D7', 'D4', 'D3', 'D12', 'D2', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60', 'D1']) {
      click(`[data-action="varga"][data-value="${key}"]`);
      assert.ok(doc.querySelector('.chart-wrap svg'), key + ' chart rendered');
    }
    click('[data-action="varga"][data-value="D9"]');
    assert.match(screen(), /D9 Navamsa chart/);
    assert.match(screen(), /Lagna Cancer/);
    // The inspector must describe the division being drawn, not the natal
    // Taurus chart that was visible before this selector was changed.
    const inspector = doc.getElementById('chart-house').textContent;
    assert.match(inspector, /House 1 · Cancer/);
    assert.match(inspector, /Lord Moon/);
    assert.match(inspector, /Rahu/);
    assert.doesNotMatch(inspector, /House 1 · Taurus|Lord Venus|NaN|undefined/);
    // Every renderer consumes the varga ascendant and planet longitudes. In
    // particular the wheel used to emit NaN coordinates and lose its chords.
    for (const style of ['north', 'south', 'east', 'wheel']) {
      click(`[data-action="style"][data-value="${style}"]`);
      const svg = doc.querySelector('#chart-main .chart-wrap svg');
      assert.ok(svg, style + ' renders the D9 chart');
      assert.doesNotMatch(svg.outerHTML, /NaN|undefined/, style + ' has finite SVG geometry');
      assert.equal(svg.querySelectorAll('.chart-house').length >= 12, true, style + ' keeps all houses');
    }
    assert.ok(doc.querySelectorAll('#chart-main .aspect').length > 0, 'D9 wheel draws aspect chords');
    // the varga chart itself remains present above the derived charts
    assert.ok(doc.querySelector('#chart-main .chart-wrap svg'));
    assert.deepEqual(errors, []);
  });

  test('ui: yogas, varga table and birth-time sensitivity are on the chart screen', () => {
    const { click, screen, errors } = boot();
    assert.match(screen(), /Yogas & doshas/);
    assert.match(screen(), /Gaja Kesari Yoga/);
    assert.match(screen(), /classical source|BPHS|Phaladeepika/);
    assert.match(screen(), /Divisional charts/);
    assert.match(screen(), /16 vargas/);
    assert.match(screen(), /Birth-time sensitivity/);
    assert.match(screen(), /Lagna changes in/);
    assert.doesNotMatch(screen(), /undefined|NaN|null/);
    assert.deepEqual(errors, []);
  });

  test('ui: ashtakavarga card, KP sub-lords and five-level dasha render', () => {
    const { doc, click, screen, errors } = boot();
    assert.match(screen(), /Sarvashtakavarga by house/);
    assert.match(screen(), /337 bindus/);
    assert.equal(doc.querySelectorAll('.sav-row').length, 12);
    assert.match(screen(), /KP /);
    click('[data-tab="more"]');
    assert.match(screen(), /Vimshottari, five levels/);
    assert.match(screen(), /महादशा|Mahadasha|pratyantar/i);
    assert.match(screen(), /Yogini/);
    assert.match(screen(), /KP star-lords/);
    assert.doesNotMatch(screen(), /NaN|undefined/);
    assert.deepEqual(errors, []);
  });

  test('ui: kundli page export produces a printable document', () => {
    const { doc, click, window, errors } = boot();
    const blobs = [];
    const realBlob = window.Blob;
    window.Blob = function (parts, opts) { blobs.push({ parts, opts }); return new realBlob(parts, opts); };
    click('[data-action="export-kundli"]');
    assert.equal(blobs.length, 1, 'one document created');
    const html = blobs[0].parts.join('');
    assert.ok(html.includes('<!DOCTYPE html>') && html.includes('<svg'), 'document has the chart');
    assert.equal(blobs[0].opts.type, 'text/html');
    assert.match(html, /@page \{ size: A4/, 'paginated for print');
    assert.ok((html.match(/<section class="page/g) || []).length >= 12, 'the whole report, not one long page');
    assert.ok(html.includes('South Indian birth chart'), 'both chart styles');
    assert.ok(html.includes('KP sub-lords'), 'the KP layer is in the document');
    assert.ok(html.includes('Provenance'), 'the provenance page is in the document');
    assert.match(doc.getElementById('toast').textContent, /Save as PDF/);
    assert.deepEqual(errors, []);
  });

  test('ui: full panchang, choghadiya, hora, transits and varshphal render', () => {
    const { doc, click, screen, errors } = boot();
    click('[data-tab="more"]');
    assert.match(screen(), /Choghadiya/);
    assert.match(screen(), /Planetary hours/);
    assert.match(screen(), /Abhijit \(auspicious\)/);
    assert.match(screen(), /Rahu Kaal/);
    assert.equal(doc.querySelectorAll('.slot').length >= 8, true);
    assert.match(screen(), /Transits & Sade Sati/);
    assert.match(screen(), /Where the grahas are now/);
    assert.match(screen(), /Annual chart/);
    assert.match(screen(), /Muntha/);
    click('[data-action="varshphal-year"][data-value="20"]');
    assert.match(screen(), /Annual chart \(year 20\)/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: festival calendar renders computed dates for the year', () => {
    const { doc, click, screen, errors } = boot();
    click('[data-tab="more"]');
    assert.match(screen(), /Festivals \d{4}/);
    assert.match(screen(), /Next festivals/);
    assert.match(screen(), /computed, not copied/);
    const details = [...doc.querySelectorAll('details')].map(d => d.textContent).join(' ');
    assert.match(details, /Diwali|Holi|Janmashtami/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: shadbala shows all seven grahas against their minimums', () => {
    const { click, screen, errors } = boot();
    click('[data-tab="more"]');
    const text = screen();
    assert.match(text, /Six-fold strength/);
    assert.match(text, /Which graha actually has strength/);
    assert.match(text, /Time factors that moved the numbers/);
    assert.match(text, /60 = 1 rupa/);
    for (const n of ['सूर्य', 'चन्द्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि']) assert.ok(text.includes(n), n);
    assert.match(text, /\d+\.\d\d r · /);
    assert.match(text, /Dina lord/);
    assert.match(text, /Hora lord/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: vimshopaka and the nakshatra dashas render', () => {
    const { click, screen, errors } = boot();
    click('[data-tab="more"]');
    const text = screen();
    assert.match(text, /Twenty-point strength/);
    assert.match(text, /Does the dignity survive the vargas/);
    assert.match(text, /\d+\.\d\d \/ 20/);
    for (const scheme of ['Shadvarga', 'Saptavarga', 'Dashavarga', 'Shodashavarga']) assert.ok(text.includes(scheme), scheme);
    assert.match(text, /Nakshatra dashas/);
    assert.match(text, /Ashtottari/);
    assert.match(text, /Shodashottari/);
    assert.match(text, /Opens with/);
    assert.match(text, /Running now/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the year-ahead card lists exact contacts, not prose', () => {
    const { click, screen, errors } = boot();
    click('[data-tab="more"]');
    const text = screen();
    assert.match(text, /The year ahead/);
    assert.match(text, /The next 12 months, to the day/);
    assert.match(text, /\d+ contacts · \d+ ingresses/);
    // dated rows, in the future, with a graha and an aspect word
    const dates = text.match(/20\d\d-\d\d-\d\d/g) || [];
    assert.ok(dates.length >= 8, 'dated rows: ' + dates.length);
    assert.match(text, /(conjunct|opposite|square) (Lagna|Moon|Sun|Saturn return|Jupiter return)/);
    assert.match(text, /sign ingress/);
    assert.match(text, /not copied from an almanac/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the year-ahead card exports a real .ics calendar, not a placeholder', async () => {
    const { window, click, screen, errors } = boot();
    click('[data-tab="more"]');
    const html = window.document.getElementById('screen').innerHTML;
    // the year-ahead card states its own hash; other cards state theirs, so
    // read the one inside this card rather than the first on the page
    const cardHtml = html.slice(html.indexOf('The next 12 months, to the day'));
    const hashOnCard = /Hash <code>([0-9a-f]{8})<\/code>/.exec(cardHtml);
    assert.ok(hashOnCard, 'the card prints its hash');
    const blobs = [];
    window.URL.createObjectURL = b => { blobs.push(b); return 'blob:test'; };
    click('[data-action="year-ics"]');
    assert.equal(blobs.length, 1, 'one file offered');
    assert.match(blobs[0].type, /text\/calendar/);
    const text = await blobs[0].text();
    assert.ok(text.startsWith('BEGIN:VCALENDAR\r\n'), 'valid header');
    assert.ok(text.trimEnd().endsWith('END:VCALENDAR'), 'valid footer');
    assert.match(text, new RegExp('X-SATYA-HASH:' + hashOnCard[1]));
    const events = text.match(/BEGIN:VEVENT/g) || [];
    assert.ok(events.length >= 8, 'events for the dated rows: ' + events.length);
    for (const line of text.split('\r\n')) {
      assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'line over 75 octets: ' + line);
    }
    const toastEl = window.document.getElementById('toast') || window.document.querySelector('[role="status"]');
    assert.ok(toastEl, 'there is a status region');
    assert.match(toastEl.textContent, /Calendar exported/);
    assert.deepEqual(errors, []);
  });

  test('ui: the KP card shows cusps, sub-lords, significators and ruling planets', () => {
    const { click, screen, errors } = boot();
    click('[data-tab="more"]');
    const text = screen();
    assert.match(text, /केपी · उप-स्वामी \(KP\)/);
    assert.match(text, /Placidus cusps/);
    assert.match(text, /Planetary sub-lords/);
    assert.match(text, /Significators/);
    assert.match(text, /Ruling planets, now/);
    // twelve cusps, each with a star › sub › sub-sub chain
    const cusps = text.match(/\b(?:[1-9]|1[0-2]) (?:Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces) \d\d°\d\d′/g) || [];
    assert.ok(cusps.length >= 12, 'twelve cusps with degrees: ' + cusps.length);
    assert.match(text, /Day lord/);
    assert.match(text, /Lagna star lord/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the language switch re-renders the chrome in Hindi and Odia', () => {
    const { doc, click, screen, errors } = boot();
    click('[data-tab="more"]');
    click('[data-action="set-lang"][data-value="hi"]');
    let text = screen();
    assert.match(text, /षड्बल/);
    assert.match(text, /इंटरफ़ेस की भाषा/);
    assert.match(text, /जन्म विवरण बदलें/, 'buttons are translated');
    assert.equal(doc.body.className.includes('lang-hi'), true);
    assert.equal(doc.documentElement.getAttribute('lang'), 'hi');
    const tab = doc.querySelector('[data-tab="chart"] .tab-label').childNodes[0].nodeValue;
    assert.equal(tab, 'कुंडली');

    click('[data-action="set-lang"][data-value="od"]');
    text = screen();
    assert.match(text, /ଷଡବଳ/);
    assert.match(text, /ବିଂଶୋପକ ବଳ/);
    assert.match(text, /ଇଣ୍ଟରଫେସ ଭାଷା/);
    assert.equal(doc.documentElement.getAttribute('lang'), 'or');
    assert.equal(doc.querySelector('[data-tab="chart"] .tab-label').childNodes[0].nodeValue, 'କୁଣ୍ଡଳୀ');
    assert.match(doc.getElementById('screen').innerHTML, /lang/, 'sanity');
    assert.deepEqual(errors, []);

    click('[data-action="set-lang"][data-value="en"]');
    text = screen();
    assert.match(text, /Six-fold strength/, 'English comes back');
    assert.equal(doc.documentElement.getAttribute('lang'), 'en');
  });

  test('ui: Tamil, Telugu and Bengali render with no Devanagari left behind', () => {
    const { doc, click, screen, errors } = boot();
    click('[data-tab="more"]');
    const cases = [
      ['ta', 'ஜாதகம்', 'ஷட்பலம்', 'ta'],
      ['te', 'జాతకం', 'షడ్బలం', 'te'],
      ['bn', 'জাতক', 'ষড়বল', 'bn']
    ];
    for (const [code, tabWord, shadbala, htmlLang] of cases) {
      click(`[data-action="set-lang"][data-value="${code}"]`);
      assert.equal(doc.documentElement.getAttribute('lang'), htmlLang, code + ' html lang');
      assert.ok(doc.body.className.includes('lang-' + code));
      assert.equal(doc.querySelector('[data-tab="chart"] .tab-label').childNodes[0].nodeValue, tabWord);
      const text = screen();
      assert.ok(text.includes(shadbala), code + ' shadbala title');
      // the whole UI, all eight tabs: not one Devanagari character may survive
      let deva = 0;
      for (const tab of ['today', 'chart', 'match', 'ask', 'ledger', 'audit', 'sky', 'more']) {
        click(`[data-tab="${tab}"]`);
        deva += (screen().match(/[\u0900-\u097F]/g) || []).length;
      }
      assert.equal(deva, 0, code + ' left no Devanagari in the interface');
    }
    assert.deepEqual(errors, []);
  });

  test('ui: muhurta search from the Panchang tab', () => {
    const { doc, click, screen, errors } = boot();
    click('[data-tab="more"]');
    assert.match(screen(), /Find a time/);
    assert.match(screen(), /Search the next 45 days/);
    click('[data-action="muhurat-purpose"][data-value="travel"]');
    click('[data-action="find-muhurat"]');
    assert.match(screen(), /45 days|days found/);
    assert.match(screen(), /Rahu Kaal/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: ashtakoota matching form computes a full 36-guna table', () => {
    const { doc, window, click, screen, errors } = boot();
    click('[data-tab="match"]');
    assert.match(screen(), /Compatibility \(Ashtakoota\)/);
    assert.match(screen(), /Enter two birth details/);
    const form = doc.getElementById('matchForm');
    form.querySelector('[name="name"]').value = 'Test Partner';
    form.querySelector('[name="date"]').value = '1994-11-02';
    form.querySelector('[name="time"]').value = '14:20';
    form.requestSubmit();
    assert.match(screen(), /\/36 gunas/);
    assert.match(screen(), /22\/36/);
    assert.match(screen(), /The eight kootas/);
    assert.equal(doc.querySelectorAll('.koota').length, 8);
    assert.match(screen(), /not a verdict/);
    assert.ok(window.localStorage.getItem('satya.partner.v1'), 'partner saved locally');
    // invalid date is refused without touching state
    const form2 = doc.getElementById('matchForm');
    form2.querySelector('[name="date"]').value = '';
    form2.requestSubmit();
    assert.match(screen(), /The eight kootas/, 'previous result survives a bad submission');
    assert.deepEqual(errors, []);
  });

  const PROFILE = (certainty, extra) => Object.assign({
    name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar', latitude: 20.2961,
    longitude: 85.8245, utcOffsetMinutes: 330, zoneId: 'Asia/Kolkata', autoDst: true,
    ayanamsa: 'Lahiri', birthTimeCertainty: certainty
  }, extra || {});

  // submit the partner form in the UI, the way a user does
  const matchWith = (doc, window, certainty) => {
    const form = doc.getElementById('matchForm');
    form.querySelector('[name="name"]').value = 'Priya';
    form.querySelector('[name="date"]').value = '1994-11-02';
    form.querySelector('[name="time"]').value = '14:20';
    form.querySelector('[name="latitude"]').value = '20.2961';
    form.querySelector('[name="longitude"]').value = '85.8245';
    form.querySelector('[name="utcOffsetMinutes"]').value = '330';
    form.querySelector('[name="birthTimeCertainty"]').value = certainty;
    form.requestSubmit();
  };

  test('ui: an unknown birth time stops the app asserting a Manglik dosha', () => {
    const exact = boot({ tab: 'match', storedProfile: PROFILE('Exact') });
    matchWith(exact.doc, exact.window, 'Exact');
    // with a settled time the classical claim is printed plainly, in the dosha colour
    assert.match(exact.screen(), /Manglik \(Mars in \d+\)/, 'exact time still states its finding');
    assert.match(exact.doc.getElementById('screen').innerHTML,
      /class="pill danger"[^>]*>Manglik \(Mars/, 'a settled dosha keeps its red pill');
    assert.deepEqual(exact.errors, []);

    const unknown = boot({ tab: 'match', storedProfile: PROFILE('Unknown') });
    matchWith(unknown.doc, unknown.window, 'Unknown');
    const html = unknown.doc.getElementById('screen').innerHTML;
    assert.match(unknown.screen(), /Manglik undetermined/, 'the card admits it cannot answer');
    assert.doesNotMatch(unknown.screen(), /Manglik \(Mars in \d+\)/, 'no fabricated dosha house');
    // the fear colour is reserved for doshas the chart can actually settle
    assert.doesNotMatch(html, /class="pill danger"[^>]*>Manglik/, 'no red pill on an undetermined dosha');
    assert.match(html, /class="pill gold"[^>]*>Manglik undetermined/, 'it reads as uncertain instead');
    assert.match(unknown.screen(), /cannot be settled without a better birth time/);
    assert.match(unknown.screen(), /counts from the two Moons, not from a Lagna/);
    assert.deepEqual(unknown.errors, []);
  });

  test('ui: an unknown birth time leaves the 36-guna score itself alone', () => {
    const scores = ['Exact', 'Unknown'].map(certainty => {
      const b = boot({ tab: 'match', storedProfile: PROFILE(certainty) });
      matchWith(b.doc, b.window, certainty);
      const m = /(\d+)\/36 gunas/.exec(b.screen());
      return { certainty, total: m && m[1], kootas: [...b.doc.querySelectorAll('.koota-score')].map(e => e.textContent) };
    });
    assert.equal(scores[0].total, '22');
    assert.equal(scores[1].total, scores[0].total, 'guna score is Moon-based, so time doubt must not move it');
    assert.deepEqual(scores[1].kootas, scores[0].kootas, 'not one koota shifts');
  });

  test('ui: Today marks Lagna-derived houses as provisional when the time is unknown', () => {
    const b = boot({ tab: 'today', storedProfile: PROFILE('Unknown') });
    const html = b.doc.getElementById('screen').innerHTML;
    assert.match(html, /\d+m\/\d+l\?/, 'the from-Lagna numbers carry a question mark');
    assert.match(b.screen(), /provisional/, 'and the card says so in words');
    assert.match(b.screen(), /do not depend on the time of birth/, 'the trustworthy half is kept');
    assert.deepEqual(b.errors, []);

    const firm = boot({ tab: 'today', storedProfile: PROFILE('Exact') });
    assert.doesNotMatch(firm.doc.getElementById('screen').innerHTML, /\d+m\/\d+l\?/, 'an exact time is not hedged');
    assert.deepEqual(firm.errors, []);
  });

  test('ui: the yoga card counts Lagnas instead of asserting doshas when the time is unknown', () => {
    const b = boot({ storedProfile: PROFILE('Unknown') });
    const html = b.doc.getElementById('screen').innerHTML;
    assert.match(b.screen(), /re-tested against the 12 Lagnas/);
    assert.match(b.screen(), /\d+ uncertain/, 'the header tallies the hedged findings separately');
    assert.match(html, /class="pill gold">\d+\/12 Lagnas/, 'each finding carries its own count');
    assert.doesNotMatch(html, /class="pill danger">dosha</, 'no dosha is printed as settled');
    assert.deepEqual(b.errors, []);

    const firm = boot({ storedProfile: PROFILE('Exact') });
    assert.match(firm.doc.getElementById('screen').innerHTML, /class="pill danger">dosha</, 'an exact time still says dosha plainly');
    assert.doesNotMatch(firm.screen(), /re-tested against the/, 'and hedges nothing');
    assert.deepEqual(firm.errors, []);
  });

  test('ui: changing birth-time confidence alone re-computes the Lagna-dependent cards', () => {
    const b = boot({ storedProfile: PROFILE('Exact') });
    b.click('[data-tab="chart"]');
    assert.match(b.screen(), /Kuja Dosha \(Manglik\)/);
    const firmPill = b.doc.getElementById('screen').innerHTML;
    assert.doesNotMatch(firmPill, /Lagnas<\/span>/, 'nothing is counted at first');
    // same sky, same saved time, only the declared confidence changes
    b.window.localStorage.setItem('satya.profile.v1', JSON.stringify(PROFILE('±1 hour')));
    b.window.eval(fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8'));
    b.doc.querySelector('[data-tab="chart"]').dispatchEvent(new b.window.MouseEvent('click', { bubbles: true }));
    assert.match(b.doc.getElementById('screen').innerHTML, /\/2 Lagnas/, 'the window is now two Lagnas wide');
  });

  // replace the user's own birth data through the profile sheet, like a person would
  const reprofile = (b, patch) => {
    b.click('#profileChip');
    const pf = b.doc.getElementById('profileForm');
    Object.entries(patch).forEach(([name, value]) => {
      const el = pf.querySelector(`[name="${name}"]`);
      assert.ok(el, 'profile field: ' + name);
      el.value = value;
    });
    pf.requestSubmit();
  };

  test('ui: changing birth data invalidates a match computed from the old chart', () => {
    const b = boot({ tab: 'match', storedProfile: PROFILE('Exact') });
    matchWith(b.doc, b.window, 'Exact');
    assert.match(b.screen(), /22\/36 gunas/, 'a match exists to become stale');

    reprofile(b, { name: 'Someone Else', date: '1971-02-03', time: '22:45', birthTimeCertainty: 'Unknown' });
    b.click('[data-tab="match"]');
    const t = b.screen();
    // a verdict for a person who no longer exists is worse than no verdict,
    // especially under a line that claims "same inputs always give N"
    assert.doesNotMatch(t, /\/36 gunas/, 'the old score is gone');
    assert.doesNotMatch(t, /Aarav × Priya/, 'no result naming a person who was replaced');
    assert.doesNotMatch(t, /same inputs always give/, 'and no determinism receipt about inputs that changed');
    assert.match(t, /Enter two birth details/, 'the tab asks to be run again');
    assert.deepEqual(b.errors, []);
  });

  test('ui: changing only the birth-time confidence invalidates the Manglik verdict', () => {
    const b = boot({ tab: 'match', storedProfile: PROFILE('Exact') });
    matchWith(b.doc, b.window, 'Exact');
    assert.match(b.screen(), /Manglik \(Mars in \d+\)/);
    // same sky, same clock — only the declared confidence moves, and with it the answer
    reprofile(b, { birthTimeCertainty: 'Unknown' });
    b.click('[data-tab="match"]');
    assert.doesNotMatch(b.screen(), /Manglik \(Mars in \d+\)/, 'the settled verdict did not survive');
    assert.deepEqual(b.errors, []);
  });

  test('ui: erase everything deletes the partner, not just the profile and ledger', () => {
    const b = boot({ tab: 'match', storedProfile: PROFILE('Exact') });
    matchWith(b.doc, b.window, 'Exact');
    const w = b.window;
    assert.ok(w.localStorage.getItem('satya.partner.v1'), 'partner was saved');
    assert.ok(w.localStorage.getItem('satya.profile.v1'), 'profile was saved');

    b.click('[data-tab="more"]');
    b.click('[data-action="wipe-all"]');
    assert.equal(w.localStorage.getItem('satya.profile.v1'), null, 'profile erased');
    assert.equal(w.localStorage.getItem('satya.ledger.v1'), null, 'ledger erased');
    // the partner is a third party's name, exact birth time and coordinates to
    // four decimals, and it is not in the ledger — the old wipe left it behind
    assert.equal(w.localStorage.getItem('satya.partner.v1'), null, 'PARTNER ERASED');
    assert.equal(w.SatyaLedger.getPartner(), null, 'and not reachable from the running app');
    // a display preference is not a fact about a person, so it survives
    assert.deepEqual(b.errors, []);
  });

  test('ui: the backup contains every stored record and round-trips', () => {
    const b = boot({ tab: 'match', storedProfile: PROFILE('Exact') });
    matchWith(b.doc, b.window, 'Exact');
    b.window.SatyaLedger.addJournal({ date: '2027-01-01', mood: 'Steady', note: 'backup check-in' });
    const dump = JSON.parse(JSON.stringify({
      profile: b.window.SatyaLedger.getProfile(),
      partner: b.window.SatyaLedger.getPartner(),
      entries: b.window.SatyaLedger.getEntries(),
      journal: b.window.SatyaLedger.getJournal()
    }));
    assert.equal(dump.partner.name, 'Priya', 'the backup shape carries the partner');
    assert.equal(dump.journal[0].note, 'backup check-in', 'the backup shape carries check-ins');

    // restore it into an empty app
    const fresh = boot({});
    fresh.click('[data-tab="ledger"]');
    fresh.click('[data-action="import-ledger"]');
    const form = fresh.doc.getElementById('importForm');
    form.querySelector('[name="json"]').value = JSON.stringify({ app: 'Satya', ...dump });
    form.requestSubmit();
    const restored = JSON.parse(fresh.window.localStorage.getItem('satya.profile.v1'));
    assert.equal(restored.name, 'Aarav', 'profile restored');
    assert.equal(JSON.parse(fresh.window.localStorage.getItem('satya.partner.v1')).name, 'Priya', 'partner restored');
    assert.equal(JSON.parse(fresh.window.localStorage.getItem('satya.journal.v1'))[0].note, 'backup check-in', 'check-ins restored');
    assert.deepEqual(fresh.errors, []);
  });

  test('ui: backup import invalidates cached chart metadata and Today views', () => {
    const before = PROFILE('Exact');
    const imported = PROFILE('±1 hour', { name: 'Imported', place: 'Imported place' });
    const b = boot({ storedProfile: before });
    b.click('[data-tab="ledger"]');
    b.click('[data-action="import-ledger"]');
    const form = b.doc.getElementById('importForm');
    form.querySelector('[name="json"]').value = JSON.stringify({ app: 'Satya', profile: imported });
    form.requestSubmit();

    b.click('[data-tab="today"]');
    assert.match(b.doc.querySelector('.home-hero').textContent, /Imported/);
    assert.match(b.doc.querySelector('.home-hero').textContent, /Imported place/);
    b.click('[data-tab="more"]');
    const rectify = b.doc.getElementById('more-rectify').textContent;
    assert.match(rectify, /±1 hour/);
    assert.doesNotMatch(rectify, /time settled|recorded as Exact/);
    assert.deepEqual(b.errors, []);
  });

  test('ui: importing a backup with impossible coordinates is refused, not loaded', () => {
    const b = boot({});
    b.click('[data-tab="ledger"]');
    b.click('[data-action="import-ledger"]');
    const form = b.doc.getElementById('importForm');
    form.querySelector('[name="json"]').value = JSON.stringify({
      profile: { name: 'Evil', latitude: 999, longitude: 0, utcOffsetMinutes: 0, birthDateTime: '1990-01-01T00:00' }
    });
    form.requestSubmit();
    assert.equal(b.window.localStorage.getItem('satya.profile.v1'), null, 'bad profile never written');
    assert.match(b.doc.getElementById('toast').textContent, /Latitude must be between -90 and 90/);
    assert.deepEqual(b.errors, []);
  });

  test('ui: KP is withheld when the birth time cannot fix a cusp', () => {
    const b = boot({ storedProfile: PROFILE('Unknown') });
    b.click('[data-tab="more"]');
    const t = b.screen();
    assert.match(t, /What your birth time buys/, 'the registry card is present');
    assert.match(t, /KP cannot answer for this birth time/, 'KP says it cannot answer');
    assert.match(t, /withholds rather than hedges/, 'and names that as the deliberate choice');
    assert.doesNotMatch(t, /Placidus cusps/, 'no twelve cusps printed from a guessed ascendant');
    assert.doesNotMatch(t, /Bhava sub-lords|Planetary sub-lords/, 'no sub-lord table');
    // the live-sky half does not depend on birth time, so it stays
    assert.match(t, /Ruling planets, now/, 'the knowable half is still given');
    assert.match(t, /needs a settled Lagna/, 'and the natal two are marked unavailable');
    assert.match(t, /Day lord/, 'day lord still shown');
    assert.deepEqual(b.errors, []);

    const firm = boot({ storedProfile: PROFILE('Exact') });
    firm.click('[data-tab="more"]');
    assert.match(firm.screen(), /Placidus cusps/, 'an exact time gets the full KP layer');
    assert.doesNotMatch(firm.screen(), /KP cannot answer for this birth time/);
    assert.deepEqual(firm.errors, []);
  });

  test('ui: the certainty registry distinguishes what survives from what does not', () => {
    const b = boot({ storedProfile: PROFILE('Unknown') });
    b.click('[data-tab="more"]');
    const t = b.screen();
    const row = label => {
      const i = t.indexOf(label);
      assert.ok(i >= 0, 'row present: ' + label);
      return t.slice(i, i + 90);
    };
    assert.match(row('Vimshopaka Bala'), /12\/12/, 'Lagna-free techniques are verified, not asserted');
    assert.match(row('Natal house placements'), /moves/, 'Lagna-based ones are flagged');
    assert.match(row('KP cusps'), /by rule/, 'the expensive one is labelled structural');
    assert.match(t, /not counted from the ascendant/, 'the card states what the birth hour does not damage');
    assert.deepEqual(b.errors, []);
  });

  test('ui: an exact birth time shows no uncertainty notices anywhere', () => {
    const firm = boot({ storedProfile: PROFILE('Exact') });
    const seen = [];
    for (const tab of ['today', 'chart', 'match', 'ask', 'ledger', 'audit', 'sky', 'more']) {
      firm.click(`[data-tab="${tab}"]`);
      seen.push(firm.screen());
    }
    const all = seen.join('\n');
    assert.doesNotMatch(all, /Needs a birth time this profile does not have/);
    assert.doesNotMatch(all, /KP cannot answer for this birth time/);
    assert.doesNotMatch(all, /Read with the birth time in mind/, 'no hedging when there is nothing to hedge');
    assert.doesNotMatch(all, /re-tested against the/, 'the yoga window note stays off');
    assert.deepEqual(firm.errors, []);
  });

  test('ui: the More tab itemises exactly what is stored on the device', () => {
    const b = boot({ tab: 'match', storedProfile: PROFILE('Exact') });
    matchWith(b.doc, b.window, 'Exact');
    b.click('[data-tab="more"]');
    const t = b.screen();
    assert.match(t, /Your birth profile/, 'profile listed');
    assert.match(t, /Saved partner/, 'the partner is listed as stored data');
    assert.match(t, /satya\.partner\.v1/, 'the actual keys are named');
    assert.match(t, /satya\.profiles\.v1/, 'the family-kundli collection key is named too');
    assert.match(t, /satya\.journal\.v1/, 'daily check-ins are itemised too');
    assert.match(t, /Erase everything” deletes every key that says anything about a person/, 'the erase promise is stated for every personal key');
    assert.deepEqual(b.errors, []);
  });

  test('ui: copy-my-details prefills the partner form with the saved profile', () => {
    const { doc, click, window, errors } = boot();
    click('[data-tab="match"]');
    click('[data-action="copy-my-details"]');
    const form = doc.getElementById('matchForm');
    // "Copy mine" mirrors the active profile; the default sample birthplace is Bhubaneswar
    assert.equal(form.querySelector('[name="name"]').value, 'Partner');
    assert.equal(Number(form.querySelector('[name="latitude"]').value), 20.2961);
    assert.equal(form.querySelector('[name="utcOffsetMinutes"]').value, '330');
    assert.equal(window.SatyaLedger.getPartner().name, 'Partner');
    assert.deepEqual(errors, []);
  });

  test('ui: choosing a city fills its time zone and applies daylight saving', () => {
    const { doc, window, click, errors } = boot();
    click('[data-action="edit-profile"]');
    const form = doc.getElementById('profileForm');
    assert.ok(form.querySelector('[name="zoneId"]'), 'zone field exists');
    assert.ok(doc.getElementById('zoneId').value, 'default profile carries a zone');
    // Find the London option and select it — Britain in June is UTC+1.
    const select = doc.getElementById('placeSelect');
    const london = [...select.options].find(o => o.value === 'London');
    assert.ok(london, 'London is in the atlas');
    select.value = 'London';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(doc.getElementById('zoneId').value, 'Europe/London');
    form.querySelector('[name="date"]').value = '2026-06-15';
    form.querySelector('[name="time"]').value = '10:00';
    form.querySelector('[name="date"]').dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(Number(doc.getElementById('tz').value), 60, 'BST applied');
    assert.match(doc.getElementById('tzHint').textContent, /daylight saving/);
    // Winter in the same city is the standard offset
    form.querySelector('[name="date"]').value = '2026-01-15';
    form.querySelector('[name="date"]').dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(Number(doc.getElementById('tz').value), 0);
    form.querySelector('[name="date"]').value = '1996-06-15';
    form.querySelector('[name="date"]').dispatchEvent(new window.Event('change', { bubbles: true }));
    form.requestSubmit();
    assert.equal(window.SatyaLedger.getProfile().utcOffsetMinutes, 60);
    assert.equal(window.SatyaLedger.getProfile().zoneId, 'Europe/London');
    assert.deepEqual(errors, []);
  });

  test('ui: prashna casts a horary chart from the Ask tab', () => {
    const { doc, click, screen, errors } = boot();
    click('[data-tab="ask"]');
    assert.match(screen(), /Cast a Prashna/);
    click('[data-action="cast-prashna"]');
    assert.match(screen(), /Prashna chart/);
    assert.match(screen(), /Prashna Marga|Shatpanchashika/);
    assert.match(screen(), /Stability check/);
    assert.match(screen(), /separate tradition/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    click('[data-action="clear-prashna"]');
    assert.doesNotMatch(screen(), /Stability check/);
    assert.deepEqual(errors, []);
  });

  test('ui: a typed question routes live, generates that area, and saves claims under it', () => {
    const { doc, window, click, screen, errors } = boot();
    click('[data-tab="ask"]');
    const input = doc.getElementById('questionInput');
    assert.ok(input, 'question box is present');
    input.focus();
    input.value = 'Will I get a visa this year?';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(doc.getElementById('questionInput'), input, 'typing updates the hint without re-rendering the box away');
    assert.equal(input.value, 'Will I get a visa this year?');
    assert.match(doc.getElementById('askRouteLive').textContent, /Understood as: Travel & life abroad/);
    assert.match(doc.getElementById('askRouteLive').textContent, /matched visa/);
    assert.equal(doc.querySelector('[data-action="topic"][data-value="travel"]').classList.contains('primary'), true,
      'the routed topic lights up while typing');
    click('[data-action="generate"]');
    assert.match(screen(), /Understood as: Travel & life abroad/);
    assert.match(screen(), /matched visa/);
    assert.match(screen(), /BPHS-/);
    click('[data-action="verify-determinism"]');
    assert.match(screen(), /identical output hash/);
    click('[data-action="save-claims"]');
    const entries = window.SatyaLedger.getEntries();
    assert.ok(entries.length >= 2);
    assert.ok(entries.every(e => e.topic === 'travel'), 'saved claims carry the routed topic, not the default');
    assert.deepEqual(errors, []);
  });

  test('ui: tapping a topic after typing locks that choice until the text changes', () => {
    const { doc, window, click, screen, errors } = boot();
    click('[data-tab="ask"]');
    const input = doc.getElementById('questionInput');
    input.value = 'Will I get a visa this year?';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    click('[data-action="topic"][data-value="career"]');
    assert.match(doc.getElementById('askRouteLive').textContent, /Chosen area: Career & vocation/);
    click('[data-action="generate"]');
    assert.match(screen(), /Chosen area: Career & vocation/);
    assert.match(screen(), /overrides the text match \(Travel & life abroad\)/);
    assert.deepEqual(errors, []);
  });

  test('ui: reading, determinism check, ledger resolve and audit flow', () => {
    const { doc, window, click, screen, errors } = boot();
    click('[data-tab="ask"]');
    click('[data-action="generate"]');
    assert.match(screen(), /evidence-backed reading/);
    assert.match(screen(), /BPHS-/);
    click('[data-action="verify-determinism"]');
    assert.match(screen(), /identical output hash/);
    click('[data-action="save-claims"]');
    assert.match(screen(), /Prediction Ledger/);
    const entries = window.SatyaLedger.getEntries();
    assert.ok(entries.length >= 3);
    click(`[data-action="resolve"][data-id="${entries[0].id}"][data-status="confirmed"]`);
    assert.equal(window.SatyaLedger.getEntries()[0].status, 'confirmed');
    click('[data-tab="audit"]');
    click('[data-action="sample-audit"]');
    click('[data-action="run-audit"]');
    assert.match(screen(), /Manipulation signals/);
    click('[data-tab="ledger"]');
    click('[data-action="export-ledger"]');   // must not throw without a real download
    click('[data-action="clear-ledger"]');
    assert.equal(window.SatyaLedger.getEntries().length, 0);
    assert.deepEqual(errors, []);
  });

  test('ui: bad import JSON is refused, good import is accepted', () => {
    const { doc, window, click, screen } = boot();
    click('[data-tab="ledger"]');
    click('[data-action="import-ledger"]');
    doc.getElementById('importForm').querySelector('[name="json"]').value = 'not json';
    doc.getElementById('importForm').requestSubmit();
    assert.equal(window.SatyaLedger.getEntries().length, 0);
    click('[data-action="import-ledger"]');
    doc.getElementById('importForm').querySelector('[name="json"]').value = JSON.stringify({
      app: 'Satya', entries: [{ id: 'imp-1', topic: 'career', statement: 'imported claim', evidence: [{ ruleId: 'BPHS-1', fact: 'f' }], window: { start: '2026-01-01', end: '2027-01-01' }, status: 'pending' }]
    });
    doc.getElementById('importForm').requestSubmit();
    assert.equal(window.SatyaLedger.getEntries().length, 1);
    assert.match(screen(), /imported claim/);
  });

  test('ui: erase everything resets profile, partner and ledger', () => {
    const { doc, window, click } = boot();
    window.SatyaLedger.savePartner({ name: 'Private partner', birthDateTime: '2000-01-01T12:00' });
    click('[data-tab="more"]');
    click('[data-action="wipe-all"]');
    assert.equal(window.SatyaLedger.getEntries().length, 0);
    assert.equal(window.localStorage.getItem('satya.profile.v1'), null);
    assert.equal(window.localStorage.getItem('satya.partner.v1'), null);
    assert.equal(window.SatyaLedger.getPartner(), null);
  });

  test('ui: Sky Lab opens from Today, measures a chosen moment and exports events', () => {
    const { doc, click, screen, errors } = boot({ tab: 'today' });
    click('[data-action="open-sky"]');
    assert.equal(doc.querySelector('.tab.active').dataset.tab, 'sky');
    let text = screen();
    assert.match(text, /Sky Lab/);
    assert.match(text, /Above the horizon/);
    assert.match(text, /Next Moon phases/);
    assert.match(text, /Moonrise|Moonset/);
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);

    const input = doc.getElementById('labAtInput');
    input.value = '2027-01-02T05:30';
    input.dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }));
    click('[data-action="lab-cast"]');
    text = screen();
    assert.match(text, /2027-01-02/);
    assert.match(text, /05:30/);
    click('[data-action="lab-export"]');
    assert.match(doc.getElementById('toast').textContent, /Sky events exported/);
    click('[data-action="lab-now"]');
    assert.match(screen(), /Sky Lab/);
    assert.deepEqual(errors, []);
  });

/* ---------------- finish & accessibility pass ---------------- */
const CSS = fs.readFileSync(path.join(ROOT, 'css/styles.css'), 'utf8');

// These two boot the app, so they belong under the same jsdom guard as the
// rest of the suite above — outside it they failed with
// "VirtualConsole is not a constructor" whenever jsdom was not installed,
// instead of skipping. The stylesheet test below needs no DOM and stays out.
if (JSDOM) {
test('ui: the app is reachable by keyboard, and says so', () => {
  const { doc, window, click } = boot({ storedProfile: PROFILE('Exact') });

  // a skip link is the first thing in the tab order
  const skip = doc.querySelector('.skip-link');
  assert.ok(skip, 'skip link present');
  assert.equal(skip.getAttribute('href'), '#screen');
  assert.equal(doc.getElementById('screen').getAttribute('tabindex'), '-1', 'main is focusable as a target');

  // the tab bar is a tablist, and the active view is announced
  assert.equal(doc.querySelector('.tabbar').getAttribute('role'), 'tablist');
  const tabs = [...doc.querySelectorAll('.tab')];
  assert.equal(tabs.length, 8);
  for (const t of tabs) assert.equal(t.getAttribute('role'), 'tab');
  assert.equal(doc.querySelector('.tab.active').getAttribute('aria-current'), 'page');

  // arrow keys walk the tab bar
  const first = doc.querySelector('.tab[data-tab="chart"]');
  first.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'match');
  assert.equal(doc.querySelector('.tab[data-tab="match"]').getAttribute('aria-current'), 'page');
  const back = doc.querySelector('.tab[data-tab="match"]');
  back.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'chart');

  // segmented controls report their state
  const styleBtns = [...doc.querySelectorAll('[data-action="style"]')];
  assert.ok(styleBtns.length >= 2);
  for (const b of styleBtns) assert.ok(['true', 'false'].includes(b.getAttribute('aria-pressed')));
  assert.equal(styleBtns.find(b => b.classList.contains('active')).getAttribute('aria-pressed'), 'true');

  // the toast is a live region so a screen reader hears it
  const toast = doc.getElementById('toast');
  assert.equal(toast.getAttribute('role'), 'status');
  assert.equal(toast.getAttribute('aria-live'), 'polite');
});

test('ui: the profile sheet takes focus, keeps Tab inside, and gives focus back', t => {
  if (!JSDOM) return t.skip('jsdom not installed — run npm install');
  const { doc, window, click } = boot({ storedProfile: PROFILE('Exact') });
  const chip = doc.getElementById('profileChip');
  chip.focus();
  click('#profileChip');
  const sheet = doc.getElementById('sheet');
  assert.equal(sheet.classList.contains('hidden'), false, 'sheet opened');
  assert.ok(sheet.contains(doc.activeElement), 'focus moved into the dialog');

  // Tab from the last element wraps to the first
  const items = [...sheet.querySelectorAll('button, input, select, a[href]')];
  assert.ok(items.length > 2);
  items[items.length - 1].focus();
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  assert.equal(doc.activeElement, items[0], 'Tab wraps inside the dialog');

  // Escape closes it and returns the reader to the chip
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(sheet.classList.contains('hidden'), true);
  assert.equal(doc.activeElement, chip, 'focus returned to the control that opened it');
});
}

test('ui: ledger outcome filters narrow the list and keep their counts', () => {
  const { doc, window, click, screen, errors } = boot();
  const seed = (id, statement, status, day) => ({
    id, topic: 'career', statement, status,
    evidence: [{ ruleId: 'BPHS-1', fact: 'f' }],
    window: { start: '2026-01-01', end: '2027-01-01' },
    createdAt: '2026-01-0' + day + 'T00:00:00Z'
  });
  window.SatyaLedger.addClaims([
    seed('flt-1', 'alpha pending claim', 'pending', 3),
    seed('flt-2', 'bravo confirmed claim', 'confirmed', 2),
    seed('flt-3', 'charlie missed claim', 'not_happened', 1)
  ]);
  click('[data-tab="ledger"]');
  assert.equal(doc.querySelectorAll('[data-action="ledger-filter"]').length, 5, 'five outcome chips (including Due)');
  assert.match(screen(), /alpha pending claim/);
  assert.match(screen(), /bravo confirmed claim/);
  click('[data-action="ledger-filter"][data-value="confirmed"]');
  assert.match(screen(), /Showing 1 of 3 claims/);
  assert.match(screen(), /bravo confirmed claim/);
  assert.doesNotMatch(screen(), /alpha pending claim|charlie missed claim/);
  click('[data-action="ledger-filter"][data-value="pending"]');
  assert.match(screen(), /alpha pending claim/);
  assert.doesNotMatch(screen(), /bravo confirmed claim/);
  click('[data-action="ledger-filter"][data-value="all"]');
  assert.match(screen(), /charlie missed claim/);
  assert.deepEqual(errors, []);
});

test('ui: digit keys switch screens, but never while typing', () => {
  const { doc, window, click, errors } = boot({ storedProfile: PROFILE('Exact') });
  doc.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: '3', bubbles: true }));
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'match');
  click('[data-tab="ask"]');
  const input = doc.getElementById('questionInput');
  input.focus();
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: '5', bubbles: true }));
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'ask', 'a digit typed into a field does not switch screens');
  doc.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: '?', bubbles: true }));
  assert.match(doc.getElementById('sheet').textContent, /Keyboard shortcuts/);
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(doc.getElementById('sheet').classList.contains('hidden'), true);
  assert.deepEqual(errors, []);
});

test('ui: kundli preview opens the report in a sheet, and export still works from there', () => {
  const { doc, window, click, errors } = boot();
  click('[data-action="preview-kundli"]');
  const sheet = doc.getElementById('sheet');
  assert.equal(sheet.classList.contains('hidden'), false, 'sheet opened');
  const frame = sheet.querySelector('iframe.report-frame');
  assert.ok(frame, 'preview iframe present');
  assert.match(frame.getAttribute('srcdoc') || '', /Aarav/, 'preview carries the same report the export downloads');
  click('[data-action="export-kundli"]');
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(sheet.classList.contains('hidden'), true);
  assert.deepEqual(errors, []);
});

test('ui: the stylesheet ships focus rings, motion that respects preferences and contrast support', () => {
  assert.match(CSS, /:focus-visible/, 'keyboard focus ring');
  assert.match(CSS, /prefers-reduced-motion:\s*no-preference/, 'animation is opt-in by preference');
  assert.match(CSS, /prefers-reduced-motion:\s*reduce/, 'and switched off when the reader asks');
  assert.match(CSS, /prefers-contrast:\s*more/, 'high-contrast support');
  assert.match(CSS, /\.skip-link/, 'skip link styling');
  assert.match(CSS, /--tap:\s*44px/, 'touch targets sized for a thumb');
  assert.doesNotMatch(CSS, /url\(http/, 'still no remote assets in the stylesheet');
});
test('ui: a saved profile that cannot be used is never shown as the user\'s own chart', () => {
  const bad = { name: 'Test', birthDateTime: '1990-01-01T10:00', place: 'X', latitude: 200, longitude: 85, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
  const { doc, errors, screen, window } = boot({ storedProfile: bad });
  assert.match(screen(), /This is not your chart/, 'warning shown on the chart tab');
  assert.ok(doc.querySelector('.profile-fallback [data-action="edit-profile"]'), 'warning links to the birth form');
  assert.deepEqual(errors, [], 'no uncaught errors');
  // the saved profile is kept, so it can be corrected rather than lost
  assert.deepEqual(JSON.parse(window.localStorage.getItem('satya.profile.v1')), bad, 'saved profile not erased');
});

test('ui: a valid saved profile shows no fallback warning', () => {
  const good = { name: 'Test', birthDateTime: '1990-01-01T10:00', place: 'Cuttack', latitude: 20.46, longitude: 85.88, utcOffsetMinutes: 330, ayanamsa: 'Lahiri' };
  const { screen } = boot({ storedProfile: good });
  assert.doesNotMatch(screen(), /This is not your chart/);
});

test('ui: Today names the next grahan and jumps to the full eclipse list on More', () => {
  const { doc, click, errors } = boot({ tab: 'today' });
  const card = doc.getElementById('today-grahan');
  assert.ok(card, 'Today has a grahan card');
  assert.ok(doc.querySelector('[data-action="jump"][data-value="today-grahan"]'), 'with a jump chip');
  const text = card.textContent;
  assert.match(text, /Next eclipse/);
  assert.match(text, /(Solar|Lunar) eclipse · (Total|Partial|Annular|Hybrid|Penumbral)/);
  assert.match(text, /\d{4}-\d{2}-\d{2}/);
  assert.match(text, /Hash [0-9a-f]{8}/);
  click('#today-grahan [data-action="open-more"]');
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'more');
  assert.equal(doc.activeElement && doc.activeElement.id, 'more-grahan', 'lands on the eclipse section');
  assert.deepEqual(errors, []);
});

test('ui: the eclipse list shows local contacts, sutak with its source, and the natal houses', () => {
  const { doc, errors } = boot({ tab: 'more' });
  assert.ok(doc.querySelector('[data-action="jump"][data-value="grahan"]'), 'the More index lists Eclipses');
  const sec = doc.getElementById('more-grahan');
  const text = sec.textContent;
  const rows = sec.querySelectorAll('.grahan-row');
  // any two-year window holds at least four eclipse seasons of two or three eclipses each
  assert.ok(rows.length >= 7 && rows.length <= 15, rows.length + ' eclipses in two years');
  assert.match(text, /Clock times are for Bhubaneswar \(UTC\+05:30 · Asia\/Kolkata\)/);
  assert.match(text, /In your chart: house \d+ from the Moon · \d+\??\s*from the Lagna/);
  assert.match(text, /Dharmasindhu/);
  assert.match(text, /no health claim/i);
  for (const r of rows) {
    assert.match(r.textContent, /Sutak \(convention\)|No sutak:/, 'each eclipse has a sutak window or says why not');
    assert.match(r.textContent, /visible here|not visible here|visible · faint|too faint to notice|under way here now/);
    assert.match(r.textContent, /Hash [0-9a-f]{8}/);
  }
  assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
  assert.deepEqual(errors, []);
});

test('ui: eclipse times follow the profile\'s own zone, daylight saving included', () => {
  const ny = { name: 'NY', birthDateTime: '1985-07-04T09:30', place: 'New York', latitude: 40.7128, longitude: -74.006, utcOffsetMinutes: -240, zoneId: 'America/New_York', ayanamsa: 'Lahiri' };
  const { doc, errors } = boot({ tab: 'more', storedProfile: ny });
  const text = doc.getElementById('more-grahan').textContent;
  assert.match(text, /Clock times are for New York \(UTC-0[45]:00 · America\/New_York, with daylight saving applied on each eclipse date\)/);
  assert.match(text, /computed for 40\.71°, -74\.01°/);
  assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
  assert.deepEqual(errors, []);
});

test('ui: Today uses one effective place everywhere and clears stale place caches', () => {
  const profile = {
    name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
    latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
    zoneId: 'Asia/Kolkata', autoDst: true, ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
  };
  const current = { label: 'New York (current)', latitude: 40.7128, longitude: -74.006, utcOffsetMinutes: -300 };
  // 06:30 in New York, before its 07:20 sunrise; 17:00 in Bhubaneswar.
  const { doc, click, screen, errors } = boot({
    tab: 'today', now: Date.UTC(2027, 0, 2, 11, 30), storedProfile: profile,
    storage: { 'satya.todayPlace.v1': current }
  });
  assert.match(doc.querySelector('.home-hero').textContent, /New York \(current\)/);
  assert.match(doc.getElementById('today-panchang').textContent, /07:20 \/ 16:40/);
  assert.match(doc.getElementById('today-panchang').textContent, /09:40 – 10:50/);
  assert.match(doc.getElementById('today-daily-glance').textContent, /Choghadiya now—before sunrise/);
  assert.match(doc.getElementById('today-daily-glance').textContent, /Hora now—before sunrise/);
  assert.match(doc.getElementById('today-order').textContent, /06:30/);

  click('[data-action="today-place-birth"]');
  assert.match(doc.querySelector('.home-hero').textContent, /Bhubaneswar/);
  assert.match(doc.getElementById('today-panchang').textContent, /06:23 \/ 17:18/);
  assert.match(doc.getElementById('today-panchang').textContent, /09:07 – 10:29/);
  assert.match(doc.getElementById('today-daily-glance').textContent, /Choghadiya now[\s\S]*?15:56–17:18/);
  assert.match(doc.getElementById('today-order').textContent, /17:00/);
  assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
  assert.deepEqual(errors, []);
});

test('ui: with a current place set for Today, eclipses are computed there and the houses still come from the chart', () => {
  const london = { label: 'Current place (51.51, -0.13)', latitude: 51.5074, longitude: -0.1278, utcOffsetMinutes: 0 };
  const { doc, click, errors } = boot({ tab: 'more', storage: { 'satya.todayPlace.v1': london } });
  const text = doc.getElementById('more-grahan').textContent;
  assert.match(text, /For Current place \(51\.51, -0\.13\)/);
  assert.match(text, /UTC\+00:00, the offset your device reported when the current place was set/);
  assert.match(text, /computed for 51\.51°, -0\.13°/);
  assert.match(text, /current place from Today; the houses in your chart still come from the birth place and time/);
  assert.match(text, /In your chart: house \d+ from the Moon/);
  assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
  click('[data-tab="today"]');
  assert.match(doc.getElementById('today-grahan').textContent, /Computed for Current place \(51\.51, -0\.13\) \(your current place\)/);
  assert.deepEqual(errors, []);
});

test('ui: Find anything finds the eclipse cards by "sutak" and "grahan" and lands on them', async () => {
  const { doc, window, click, errors } = boot({ tab: 'chart' });
  click('#searchBtn');
  const input = doc.getElementById('searchInput');
  input.value = 'sutak';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  const results = doc.getElementById('searchResults');
  assert.ok(results.querySelector('[data-action="goto"][data-target="today-grahan"]'), 'the Today card');
  assert.ok(results.querySelector('[data-action="goto"][data-target="more-grahan"]'), 'the two-year list');
  input.value = 'blood moon';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.match(results.textContent, /Eclipses/, 'a common name for a total lunar eclipse finds it too');
  click('[data-action="goto"][data-target="more-grahan"]');
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'more');
  await new Promise(r => setTimeout(r, 80));
  assert.equal(doc.activeElement && doc.activeElement.id, 'more-grahan', 'focus landed on the eclipse section');
  assert.deepEqual(errors, []);
});

test('ui: global search lands on the exact card, from the button and from Ctrl+K', async () => {
  const { doc, window, click, errors } = boot({ tab: 'today', storedProfile: PROFILE('Exact') });
  click('#searchBtn');
  const sheet = doc.getElementById('sheet');
  assert.equal(sheet.classList.contains('hidden'), false, 'search sheet opened');
  assert.match(sheet.textContent, /Find anything/);
  const input = doc.getElementById('searchInput');
  assert.ok(input, 'search input present');
  input.value = 'shadbala';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.match(doc.getElementById('searchResults').textContent, /Shadbala/);
  assert.doesNotMatch(doc.getElementById('searchResults').textContent, /Vimshopaka/, 'the filter narrows to the matching tool');
  click('[data-action="goto"][data-target="more-shadbala"]');
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'more', 'search switched to the More tab');
  assert.equal(sheet.classList.contains('hidden'), true, 'the sheet closed');
  await new Promise(r => setTimeout(r, 80));
  assert.equal(doc.activeElement && doc.activeElement.id, 'more-shadbala', 'focus landed on the Shadbala section');

  // Ctrl+K reopens it from anywhere.
  doc.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
  assert.match(doc.getElementById('sheet').textContent, /Find anything/);
  assert.deepEqual(errors, []);
});

test('ui: tapping a graha opens its inspector receipt', () => {
  const { doc, click, errors } = boot();
  click('[data-action="planet"][data-value="Moon"]');
  const sheet = doc.getElementById('sheet');
  assert.equal(sheet.classList.contains('hidden'), false, 'inspector opened');
  const text = sheet.textContent;
  assert.match(text, /Moon/);
  assert.match(text, /✓|Nakshatra/, 'nakshatra line present');
  assert.match(text, /KP chain/, 'KP chain printed');
  assert.match(text, /Shadbala/, 'strength score cited');
  assert.match(text, /whole-sign/i, 'the aspect convention is stated');
  assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
  click('[data-action="close-sheet"]');
  assert.deepEqual(errors, []);
});

test('ui: Today surfaces due ledger claims and the Due filter isolates them', () => {
  const { doc, window, click, screen, errors } = boot({ tab: 'today' });
  const claim = (id, statement, end) => ({
    id, statement, topic: 'career', status: 'pending',
    evidence: [{ ruleId: 'BPHS-TEST', fact: 'test fact' }],
    window: { start: '2000-01-01', end },
    createdAt: '2020-01-01T00:00:00Z'
  });
  window.SatyaLedger.addClaims([
    claim('due-1', 'the claim whose window has passed', '2001-01-01'),
    claim('due-2', 'the claim still running', '2999-01-01')
  ]);
  click('.tab[data-tab="today"]');   // re-render with the seeded ledger
  assert.match(screen(), /Right now, measured/);
  assert.match(screen(), /1 claim ready to resolve/);
  click('[data-action="goto"][data-filter="due"]');
  assert.equal(doc.querySelector('.tab.active').dataset.tab, 'ledger');
  assert.match(screen(), /Due to resolve \(1\)/);
  assert.match(screen(), /the claim whose window has passed/);
  assert.doesNotMatch(screen(), /the claim still running/);
  assert.deepEqual(errors, []);
});

test('ui: Today renders the live strip — day arc, hora, moon phase, dasha progress', () => {
  const { screen, errors } = boot({ tab: 'today' });
  const text = screen();
  assert.match(text, /Right now, measured/);
  assert.match(text, /Moon phase/);
  assert.match(text, /Hora \(planetary hour\)/);
  assert.match(text, /Choghadiya/);
  assert.match(text, /Rahu Kaal/);
  assert.match(text, /Vimshottari now/);
  assert.match(text, /mahadasha · [\d.]+% elapsed/, 'dasha elapsed share printed');
  assert.match(text, /Measured, not predicted/);
  assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
  assert.deepEqual(errors, []);
});

} // end if (JSDOM)

if (JSDOM) {
test('ui: daily check-in keeps its mood and note through re-renders', () => {
  const { doc, window, click, errors } = boot({ tab: 'today' });
  const note = doc.getElementById('checkinNote');
  note.value = 'A quiet day';
  note.dispatchEvent(new window.Event('input', { bubbles: true }));
  click('[data-action="checkin-mood"][data-value="Quiet"]');
  assert.equal(doc.querySelector('[data-action="checkin-mood"][data-value="Quiet"]').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('checkinNote').value, 'A quiet day', 'choosing a mood does not erase the note');
  click('[data-action="save-checkin"]');
  const entries = window.SatyaLedger.getJournal();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].mood, 'Quiet');
  assert.equal(entries[0].note, 'A quiet day');
  assert.match(doc.getElementById('screen').textContent, /1 day streak/);
  click('[data-action="clear-checkin"]');
  assert.equal(window.SatyaLedger.getJournal().length, 0);
  assert.deepEqual(errors, []);
});

test('ui: Learn search and category filters work in the More tab', () => {
  const { doc, window, click, screen, errors } = boot({ tab: 'more' });
  assert.match(screen(), /What the terms actually mean/);
  const input = doc.getElementById('learnSearch');
  input.value = 'saturn';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.match(screen(), /Saturn/);
  assert.equal(doc.activeElement.id, 'learnSearch', 'search keeps keyboard focus');
  click('[data-action="learn-cat"][data-value="grahas"]');
  assert.match(screen(), /1 result/);
  assert.doesNotMatch(screen(), /Nothing matches/);
  assert.deepEqual(errors, []);
});

test('ui: device location fills coordinates without inheriting an old time zone', () => {
  const { doc, window, click, errors } = boot();
  click('#profileChip');
  Object.defineProperty(window.navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition(success) { success({ coords: { latitude: 20.4625, longitude: 85.883 } }); } }
  });
  click('[data-action="use-location"]');
  assert.equal(doc.getElementById('lat').value, '20.4625');
  assert.equal(doc.getElementById('lon').value, '85.883');
  assert.equal(doc.getElementById('zoneId').value, '', 'the previous city zone is cleared');
  assert.equal(doc.querySelector('#profileForm [name="autoDst"]').checked, false);
  assert.equal(doc.getElementById('placeSelect').value, '__custom');
  assert.deepEqual(errors, []);
});

test('ui: Today carries the daily companion — Big Three, day plan and Moon contacts', () => {
  const { doc, window, click, screen, errors } = boot({ tab: 'today' });
  const text = screen();
  // Big Three: both zodiacs printed for the sample chart (Taurus lagna, Pisces Moon)
  assert.match(text, /My Big Three/);
  assert.match(text, /✓|☉/, 'Sun tile renders');
  assert.ok(text.includes('Taurus'), 'sidereal Lagna sign');
  assert.match(text, /tropical/, 'the tropical sign is printed next to the sidereal one');
  assert.match(text, /ayanamsa/, 'the gap between the zodiacs is named, with its size');
  assert.ok(doc.querySelectorAll('.big3-tile').length === 3, 'three Big Three tiles');
  assert.ok(doc.querySelector('[data-action="share-bigthree"]'), 'Big Three copy action exists');
  // Day plan: timeline bar, verdicts, Rahu Kaal downgrade, calendar export
  assert.match(text, /Your day, planned/);
  assert.ok(doc.querySelector('.plan-bar'), 'the day is drawn as one timeline');
  assert.ok(doc.querySelectorAll('.plan-seg').length >= 8, 'day slots are drawn');
  assert.match(text, /Begin|Routine only/, 'slots carry verdicts');
  assert.ok(doc.querySelector('[data-action="plan-ics"]'), 'calendar export action exists');
  // Moon today: path through the zodiac with any ingress, hash-stamped
  assert.match(text, /Moon today, meeting your chart/);
  assert.match(text, /The Moon travels/);
  assert.match(text, /Hash [0-9a-f]{8}/);
  assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
  // the copy action must not throw (clipboard is stubbed by jsdom absence — the app toasts either way)
  click('[data-action="share-bigthree"]');
  assert.deepEqual(errors, []);
  void window;
});
}

if (JSDOM) {
  test('ui: the panchang card prints the windows a printed almanac carries', () => {
    // 1.3.0 surface: Durmuhurta, Bhadra, Varjyam and Amrit Kaal on Today, and a
    // right-now line answering the only question that matters at 11 a.m.
    const { doc, errors } = boot({ tab: 'today' });
    const row = label => [...doc.querySelectorAll('.kv')].find(el =>
      el.querySelector('.k') && el.querySelector('.k').textContent.trim() === label);
    for (const label of ['Durmuhurta', 'Bhadra (Vishti)', 'Varjyam', 'Amrit Kaal']) {
      const el = row(label);
      assert.ok(el, label + ' row exists on Today');
      const value = el.querySelector('.v').textContent.trim();
      assert.ok(value.length > 3, label + ' is filled in');
      assert.match(value, /(\d\d:\d\d|none|no sunrise)/, label + ' shows a clock time or says there is none');
    }
    const live = row('Avoid window now');
    assert.ok(live, 'the right-now strip answers "is a window running?"');
    assert.ok(/None of Durmuhurta|until|not computable/.test(live.querySelector('.v').textContent));
    assert.equal(errors.length, 0, 'no console errors while rendering the new rows');
  });
}
