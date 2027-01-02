/**
 * Generation-three UI tests: the upagraha card and the special-lagnas card on
 * the Chart tab, the Ashtakavarga gochara card on Today, and the Find-anything
 * entries that land on them. Boots the real index.html the same way
 * tests/ui.test.js does, so the shipped script list is what gets tested.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('generation UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');

function boot(opts) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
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
  if (opts && opts.tab && opts.tab !== 'today') click(`[data-tab="${opts.tab}"]`);
  return { window, doc, click, typeIn, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('ui: the upagraha card prints all eleven points with the part table', () => {
    const { doc, errors, screen } = boot({ tab: 'chart' });
    assert.ok(doc.getElementById('chart-upagrahas'), 'the upagraha section exists on the Chart tab');
    const text = screen();
    for (const name of ['Dhuma', 'Vyatipata', 'Parivesha', 'Indrachapa', 'Upaketu', 'Kaala', 'Mrityu', 'Arthaprahara', 'Yamaghantaka', 'Gulika', 'Mandi']) {
      assert.ok(text.includes(name), 'names ' + name);
    }
    assert.match(text, /Sun \+ 133°20′/, 'the Dhuma formula is printed');
    assert.match(text, /Vedic day/, 'the vedic day is named');
    assert.match(text, /born by (day|night)/, 'the birth kind is stated');
    assert.match(screen(), /Recension/, 'the recension note is on the screen');
    assert.match(text, /BPHS ch\. 3/, 'cited');
    assert.match(text, /[0-9a-f]{8}/, 'hash stamped');
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the special-lagnas card shows the five lagnas and the printed working', () => {
    const { doc, errors, screen } = boot({ tab: 'chart' });
    assert.ok(doc.getElementById('chart-special-lagna'), 'the special-lagnas section exists on the Chart tab');
    const text = screen();
    assert.match(text, /Bhava Lagna/);
    assert.match(text, /Hora Lagna/);
    assert.match(text, /Ghati Lagna/);
    assert.match(text, /Indu Lagna/);
    assert.match(text, /Chandra Lagna/);
    assert.match(text, /ghatis elapsed/, 'the elapsed ghati working is printed');
    assert.match(text, /÷ 12 leaves/, 'the Indu remainder working is printed');
    assert.match(text, /Pranapada/, 'the omission is stated with its reason');
    assert.match(text, /BPHS ch\. 5/);
    assert.match(text, /[0-9a-f]{8}/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: the Today tab scores the transit sky with natal bindus', () => {
    const { doc, click, errors, screen } = boot({ tab: 'today' });
    assert.match(screen(), /Transit bindus \(Ashtakavarga gochara\)/, 'the gochara card is present');
    const card = doc.getElementById('today-avgochar');
    assert.ok(card, 'the card is a real jump target');
    const text = card.textContent;
    for (const g of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
      assert.ok(text.includes(g), 'names ' + g);
    }
    assert.match(text, /BAV \d+ · SAV \d+ — (above 4 bindus — favourable|exactly 4 bindus — neutral|below 4 bindus — unfavourable)/, 'each scored row carries BAV + SAV + verdict');
    assert.match(text, /no BAV table/, 'Rahu/Ketu exclusion is stated');
    assert.match(screen(), /Above 4 bindus today:/, 'the summary line is present');
    assert.match(text, /not a forecast/, 'it stays a classification, not a forecast');
    assert.match(text, /[0-9a-f]{8}/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: Find anything reaches the three new cards and lands focus on them', () => {
    const { doc, window, click, typeIn, errors } = boot({ tab: 'today' });
    click('[data-action="open-search"]');
    for (const [query, target] of [
      ['upagraha', 'chart-upagrahas'],
      ['indu', 'chart-special-lagna'],
      ['gochara bindus', 'today-avgochar']
    ]) {
      typeIn('#searchInput', query);
      const hit = [...doc.querySelectorAll('#searchResults .search-hit')].find(b => b.dataset.target === target);
      assert.ok(hit, 'search "' + query + '" finds ' + target);
      hit.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      assert.equal(doc.activeElement.id, target, 'lands focused on ' + target);
      click('[data-action="open-search"]');
    }
    assert.deepEqual(errors, []);
  });
}
