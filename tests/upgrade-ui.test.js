/**
 * Upgrade UI tests: the glance card and right-now windows on Today, global
 * search (open → filter → land on a real section), the dasha timeline in
 * More, the share-card preview, the city filter in the profile sheet, and
 * the Listen button on a generated reading. Boots the real index.html the
 * same way tests/ui.test.js does.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('upgrade UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');

function boot(opts) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  const typeIn = (sel, value) => {
    const el = doc.querySelector(sel);
    assert.ok(el, 'missing element: ' + sel);
    el.value = value;
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  if (opts && opts.tab && opts.tab !== 'today') click(`.tab[data-tab="${opts.tab}"]`);
  return { window, doc, click, typeIn, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('upgrade UI: Today opens on the glance card and right-now windows', () => {
    const { doc, errors, screen } = boot();
    const text = screen();
    assert.match(text, /Your chart at a glance/, '30-second summary card is on the landing screen');
    assert.match(text, /Lagna lord Venus/, 'glance rows carry the chart facts');
    assert.match(text, /Running dasha/, 'current dasha is in the summary');
    assert.match(text, /Right now/, 'right-now windows card present');
    assert.match(text, /Moon phase/, 'Moon phase facts present (cockpit + dial)');
    assert.match(text, /Hora \(planetary hour\)/, 'hora named with its window');
    assert.ok(doc.querySelector('.moon-svg'), 'the Moon is actually drawn');
    assert.match(text, /Saturn transit|No classical transit flag/, 'transit line present or honestly absent');
    assert.doesNotMatch(text, /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: search opens, filters, and lands on the dasha timeline', () => {
    const { doc, click, typeIn, errors, screen } = boot();
    click('[data-action="open-search"]');
    const sheet = doc.getElementById('sheet');
    assert.equal(sheet.classList.contains('hidden'), false, 'search sheet opens');
    assert.ok(doc.querySelectorAll('.search-hit').length >= 10, 'Find anything opens with the quick list');
    typeIn('#searchInput', 'dasha timeline');
    const hits = [...doc.querySelectorAll('.search-hit')];
    assert.ok(hits.length >= 1 && hits.length <= 5, 'filter narrows to the dasha tools');
    const dashaHit = hits.find(h => /Dasha/.test(h.textContent));
    assert.ok(dashaHit, 'the dasha tool is the timeline hit');
    click(dashaHit);
    assert.equal(sheet.classList.contains('hidden'), true, 'sheet closes on selection');
    assert.ok(doc.querySelector('.tab[data-tab="more"]').classList.contains('active'), 'lands on More');
    assert.ok(doc.getElementById('more-dasha'), 'dasha section exists');
    assert.ok(doc.querySelector('.dasha-timeline-svg'), 'the drawn life timeline is in the dasha section');
    assert.match(screen(), /NOW ·/, 'timeline NOW marker is labelled');
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: search with no match says so, and jumping to Yogas lands on the chart card', () => {
    const { doc, click, typeIn, errors } = boot();
    click('[data-action="open-search"]');
    typeIn('#searchInput', 'zzzznope');
    assert.match(doc.getElementById('searchResults').textContent, /Nothing matches/);
    typeIn('#searchInput', 'yogas');
    const hit = [...doc.querySelectorAll('.search-hit')].find(h => /Yogas/.test(h.textContent));
    assert.ok(hit, 'yogas tool is indexed');
    click(hit);
    assert.ok(doc.querySelector('.tab[data-tab="chart"]').classList.contains('active'));
    assert.ok(doc.getElementById('chart-yogas'), 'the yogas section target exists on the chart screen');
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: the share card previews from the Chart tab', () => {
    const { doc, click, errors } = boot({ tab: 'chart' });
    click('[data-action="share-card"]');
    const svg = doc.querySelector('.share-preview svg');
    assert.ok(svg, 'share preview renders an SVG card');
    assert.match(svg.getAttribute('viewBox'), /0 0 1080 1350/);
    assert.match(svg.textContent, /Receipt/, 'the card carries its receipt hash');
    assert.ok(doc.querySelector('[data-action="share-card-download"]'), 'download button offered');
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: the profile city filter narrows the place list', () => {
    const { doc, click, errors } = boot({ tab: 'chart' });
    click('[data-action="edit-profile"]');
    const sel = doc.getElementById('placeSelect');
    assert.ok(sel, 'place select present');
    const opt = name => [...sel.options].find(o => o.textContent === name);
    assert.ok(opt('Cuttack') && opt('Bhubaneswar'), 'both cities are in the atlas');
    const filter = doc.getElementById('placeFilter');
    assert.ok(filter, 'city filter input present');
    filter.value = 'cuttack';
    filter.dispatchEvent(new doc.defaultView.Event('input', { bubbles: true }));
    assert.equal(opt('Cuttack').hidden, false, 'matching city stays visible');
    assert.equal(opt('Bhubaneswar').hidden, true, 'non-matching cities hide (main’s filter uses hidden)');
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: a generated reading offers Listen, and does not crash without speech', () => {
    const { doc, click, errors, screen } = boot({ tab: 'ask' });
    click('[data-action="generate"]');
    assert.match(screen(), /evidence-backed reading/);
    const listen = doc.querySelector('[data-action="listen-reading"]');
    assert.ok(listen, 'Listen button appears with the reading');
    click(listen); // jsdom has no speechSynthesis → a toast, never a throw
    assert.deepEqual(errors, []);
  });
  test('upgrade UI 1.2: sign tiles, day planner lenses, next-30-days and search landings', () => {
    const { window, doc, click, typeIn, errors, screen } = boot();
    const text = screen();
    assert.match(text, /Day planner/, 'day planner card is on Today');
    assert.match(text, /Good to begin/, 'planner names its good windows');
    assert.match(text, /Next 30 days, dated/, 'the dated outlook card is on Today');
    assert.match(text, /Add to my calendar/, 'calendar export offered');
    const tiles = doc.querySelectorAll('[data-action="rashi"]');
    assert.equal(tiles.length, 12, 'one sign tile per sign');
    assert.match(tiles[0].textContent, /Aries/, 'tiles carry English names for a first-time visitor');
    assert.match(tiles[0].textContent, /मेष/, 'and the Devanagari name');

    // picking a sign pins it on this device (labelled by basis)
    click('[data-action="rashi"][data-value="3"]');
    assert.equal(window.localStorage.getItem('satya.rashiSign.v1'), '3', 'the pick is pinned');
    const pressed = [...doc.querySelectorAll('[data-action="rashi"]')].filter(b => b.getAttribute('aria-pressed') === 'true');
    assert.equal(pressed.length, 1);
    assert.equal(pressed[0].dataset.value, '3');
    click('[data-action="rashi-basis"][data-value="Sun"]');
    assert.equal(window.localStorage.getItem('satya.rashiBasis.v1'), 'Sun', 'Sun-sign basis is remembered honestly');

    // planner lenses filter the day arc
    const rowsAll = doc.querySelectorAll('#today-planner .plan-row').length;
    assert.ok(rowsAll >= 8, 'all-day lens shows the day arc: ' + rowsAll);
    click('[data-action="planner-lens"][data-value="good"]');
    const rowsGood = doc.querySelectorAll('#today-planner .plan-row').length;
    assert.ok(rowsGood >= 1 && rowsGood < rowsAll, 'good lens narrows to good windows');
    assert.match(screen(), /Good to begin/);
    click('[data-action="planner-lens"][data-value="avoid"]');
    assert.match(screen(), /Rahu Kaal|Yamaganda/, 'avoid lens surfaces the kaal windows');

    // the .ics download goes through the shared download() path without throwing
    click('[data-action="outlook-ics"]');
    assert.match(doc.getElementById('toast').textContent, /Calendar file downloaded/);

    // Find anything lands on the new cards
    click('[data-action="open-search"]');
    typeIn('#searchInput', 'day planner');
    const hit = [...doc.querySelectorAll('.search-hit')].find(h => /Day planner/.test(h.textContent));
    assert.ok(hit, 'search finds the day planner');
    click(hit);
    assert.ok(doc.getElementById('today-planner'), 'landed on the planner section');
    assert.deepEqual(errors, []);
  });

}
