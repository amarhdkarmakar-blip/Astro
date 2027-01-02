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

  test('upgrade UI: the reading prints the whole argument, including its dissent', () => {
    const { doc, click, errors, screen } = boot({ tab: 'ask' });
    click('[data-action="generate"]');
    const text = screen();
    assert.match(text, /दोनों पक्ष · The whole argument/, 'the ledger card is on the page');
    assert.match(text, /Every rule that matched/, 'it names what it lists');
    assert.match(text, /Does it survive your birth minute\?/, 'and asks the question that matters');
    // the two-sided bar: both halves exist and together describe 100%
    const forBar = doc.querySelector('.balance-for');
    const againstBar = doc.querySelector('.balance-against');
    assert.ok(forBar && againstBar, 'the balance is drawn as two sides, not one fill');
    const width = el => Number((el.getAttribute('style') || '').replace(/[^0-9.]/g, ''));
    assert.ok(width(forBar) + width(againstBar) > 99.5 && width(forBar) + width(againstBar) < 100.5,
      'the two halves add up to the whole');
    // the default career reading for the sample chart has an objection; it must
    // be quoted with its citation rather than softened into "however"
    assert.match(text, /strongest case against/, 'dissent is labelled as dissent');
    const dissent = doc.querySelector('.arg.dissent');
    assert.ok(dissent, 'and rendered as its own block');
    assert.match(dissent.textContent, /BPHS-/, 'carrying the rule id');
    // every rule is in the collapsed list, so nothing can be hidden behind the summary
    assert.match(text, /All \d+ rules?, strongest first/);
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: the argument is regenerated with the reading, not left stale', () => {
    const { doc, click, errors } = boot({ tab: 'ask' });
    const card = () => doc.getElementById('ask-argument');
    assert.equal(card(), null, 'no ledger before a reading exists');
    click('[data-action="generate"]');
    const hashOf = () => (card().textContent.match(/Ledger hash ([0-9a-f]{8})/) || [])[1];
    const first = hashOf();
    assert.ok(first, 'the card carries its own hash');
    // changing the topic discards the reading — and the ledger with it
    click('[data-action="topic"][data-value="finance"]');
    assert.equal(card(), null, 'the old ledger cannot survive a topic change');
    click('[data-action="generate"]');
    assert.notEqual(hashOf(), first, 'a different topic is a different argument');
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: the words in the question box actually route the reading', () => {
    const { doc, click, typeIn, errors, screen } = boot({ tab: 'ask' });
    typeIn('#questionInput', 'When will I get married?');
    click('[data-action="generate"]');
    const text = screen();
    assert.match(text, /How the question was read/, 'the app says how it read the words');
    assert.match(text, /Read as Marriage & partnerships/, 'and routes to the topic asked about');
    assert.match(text, /read as Marriage & partnerships/, 'the answer names the topic it came from');
    // the ledger was built for that topic too, not the one that was selected
    assert.ok(doc.getElementById('ask-argument'), 'the argument follows the routed topic');
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: an explicit topic wins over a guessed one, out loud', () => {
    const { doc, click, typeIn, errors, screen } = boot({ tab: 'ask' });
    typeIn('#questionInput', 'when will I marry');
    click('[data-action="topic"][data-value="career"]');   // a deliberate choice
    click('[data-action="generate"]');
    const text = screen();
    assert.match(text, /Your words point at Marriage & partnerships/, 'the conflict is printed');
    assert.match(text, /the reading follows your selection/, 'and the choice is honoured');
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: a quick question is read through the same router as typing', () => {
    const { doc, click, errors, screen } = boot({ tab: 'ask' });
    assert.equal(doc.querySelector('[data-action="topic"].primary').dataset.value, 'career', 'starts on career');
    click('[data-action="quick-ask"][data-value="What does my 10th house say?"]');
    // the quick question is not a label any more: it is read, and the reading
    // of it is on screen before anything is generated
    assert.equal(doc.getElementById('questionInput').value, 'What does my 10th house say?');
    assert.match(screen(), /How the question was read/);
    assert.match(screen(), /10th house/, 'the house it named is the reason given');
    assert.equal(doc.querySelector('[data-action="topic"].primary').dataset.value, 'career',
      'and it agrees with the topic it belongs to');
    click('[data-action="generate"]');
    assert.match(screen(), /read as Career & vocation/);
    assert.deepEqual(errors, []);
  });

  test('upgrade UI: "Read the case against it" jumps to the ledger', () => {
    const { doc, click, errors } = boot({ tab: 'ask' });
    click('[data-action="generate"]');
    const jump = doc.querySelector('[data-action="jump-argument"]');
    assert.ok(jump, 'the summary card links to its own counter-evidence');
    click(jump); // jsdom has no scrollIntoView — must not throw
    assert.equal(doc.activeElement.id, 'ask-argument', 'focus lands on the ledger for keyboard users');
    assert.deepEqual(errors, []);
  });
}
