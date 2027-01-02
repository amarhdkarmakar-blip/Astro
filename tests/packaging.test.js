/**
 * Packaging tests: the app that ships (index.html + sw.js + APK assets) must
 * load every engine module it depends on. UI tests boot from index.html's
 * <script> list; these tests assert that list is complete and that the offline
 * cache covers it too.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// jsdom is a dev dependency. The two static packaging checks below must run on
// a bare clone (that is the point: the shipped shell is checked without any
// install), so only the two DOM-boot checks are guarded — the same split
// tests/ui.test.js uses. Requiring it unconditionally here made `npm test`
// fail, not skip, on a machine without dev dependencies.
let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  JSDOM = null;
}

const ROOT = path.join(__dirname, '..', 'www');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SCRIPTS = [...HTML.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);

function jsFiles(dir, prefix = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix + e.name;
    if (e.isDirectory()) out.push(...jsFiles(path.join(dir, e.name), rel + '/'));
    else if (rel.endsWith('.js')) out.push('js/' + rel);
  }
  return out.sort();
}

test('packaging: index.html loads every JS module in www/js exactly once', () => {
  const all = jsFiles(path.join(ROOT, 'js'));
  assert.equal(new Set(SCRIPTS).size, SCRIPTS.length, 'no duplicate script tags');
  assert.deepEqual([...SCRIPTS].sort(), all, 'every module is loaded, including vendor and feature modules');
  for (const src of SCRIPTS) {
    assert.ok(fs.existsSync(path.join(ROOT, src)), 'missing script file: ' + src);
  }
  assert.equal(SCRIPTS[SCRIPTS.length - 1], 'js/app.js', 'the UI controller boots last');
});

test('packaging: the service worker precaches every script and stylesheet the shell uses', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const refs = [...HTML.matchAll(/<(?:script|link)\s+(?:src|href)="([^"]+)"/g)]
    .map(m => m[1])
    .filter(r => !r.startsWith('#') && !r.startsWith('http'));
  for (const ref of refs) {
    assert.ok(sw.includes("'./" + ref + "'") || sw.includes('"./' + ref + '"'),
      'service worker does not precache ' + ref);
  }
  assert.match(sw, /const CACHE = 'satya-v\d+';/, 'versioned cache');
});

test('packaging: CI attaches the verified APK to GitHub Releases', () => {
  const wf = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'android.yml'), 'utf8');
  assert.match(wf, /release:\s*\n\s*types:\s*\[published\]/, 'publishing a release triggers the build');
  const verify = wf.indexOf('Verify APK contents and permissions');
  const attach = wf.indexOf('Attach APK to GitHub Release');
  assert.ok(verify > 0 && attach > verify, 'the APK is verified before it is attached to a release');
  assert.match(wf, /contents:\s*write/, 'the job can write release assets');
  assert.match(wf, /android\/app\/build\/outputs\/apk\/debug\/app-debug\.apk/, 'the built APK is what gets released');
  assert.match(wf, /gh release (upload|create)/, 'the APK is published to a GitHub Release');
});

test('packaging: the real index.html renders all four recently wired cards', { skip: JSDOM ? false : 'jsdom not installed — run npm install' }, () => {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(HTML, {
    url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc
  });
  const { window } = dom;
  window.confirm = () => true;
  for (const src of SCRIPTS) window.eval(fs.readFileSync(path.join(ROOT, src), 'utf8'));
  const doc = window.document;
  const screen = () => doc.getElementById('screen').textContent;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };

  click('[data-tab="today"]');
  assert.match(screen(), /All twelve Moon signs/, 'rashifal card is present');
  assert.match(screen(), /Phaladeepika 26/, 'rashifal cites its table');
  assert.equal(doc.querySelectorAll('[data-action="rashi"]').length, 12, 'all twelve signs selectable');
  assert.match(screen(), /Panchang calendar/, 'calendar card is present');
  assert.ok(doc.querySelectorAll('.cal-cell').length >= 28, 'month grid rendered');
  click('[data-action="rashi"][data-value="3"]');
  click('[data-action="cal-prev"]');
  click('[data-action="cal-next"]');
  click('[data-action="cal-day"]:not(.blank)');
  assert.match(screen(), /The next 30 days, as a table/, 'rashifal outlook card is present');
  assert.match(screen(), /week avg/, 'outlook prints weekly averages');
  assert.match(screen(), /Sign changes that move the counts/, 'outlook lists dated sign changes');
  click('[data-action="copy-rashifal"]'); // clipboard is absent in jsdom; the fallback must not throw

  click('[data-tab="chart"]');
  assert.match(screen(), /Numerology/, 'numerology card is present');
  assert.match(screen(), /Janma \(birth\) number/, 'reductions printed');
  assert.match(screen(), /Your name syllable/, 'name-syllable card is present');
  assert.match(screen(), /All 108 name syllables/, 'the full pada table is on the card');
  // the sample chart's Moon is Revati pada 1 (syllable De): 'Deepa' must be
  // confirmed against the birth pada, 'Xavier' must be honestly refused
  let namaInput = doc.getElementById('namaInput');
  assert.ok(namaInput, 'name checker input is present');
  namaInput.value = 'Deepa';
  click('[data-action="nama-check"]');
  assert.match(screen(), /Begins with your birth-Moon syllable/, 'checker confirms a name on the birth pada');
  namaInput = doc.getElementById('namaInput');
  namaInput.value = 'Xavier';
  click('[data-action="nama-check"]');
  assert.match(screen(), /No classical name syllable/, 'checker refuses a name with no syllable');
  namaInput = doc.getElementById('namaInput');
  click('[data-action="nama-check-profile"]');
  assert.match(screen(), /not your birth-Moon syllable|Begins with your birth-Moon syllable/, 'profile-name check runs');

  click('[data-tab="match"]');
  assert.match(screen(), /Marriage muhurta/, 'marriage muhurta card is present');
  assert.match(screen(), /Muhurta Chintamani/, 'rules with sources printed');
  assert.match(screen(), /\d+ days? in 3 months/, 'real windows counted');
  click('[data-action="vivaha-months"][data-value="6"]');
  assert.match(screen(), /days? in 6 months/);

  click('[data-tab="more"]');
  assert.match(screen(), /Naming the baby/, 'baby-naming muhurta purpose is offered');
  assert.match(screen(), /First haircut/, 'mundan muhurta purpose is offered');

  assert.doesNotMatch(screen(), /not computed|Reason:/, 'no loader silently failed');
  assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
  assert.deepEqual(errors, []);
});

test('packaging: the More tab jump index reaches every reference section', { skip: JSDOM ? false : 'jsdom not installed — run npm install' }, () => {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(HTML, {
    url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc
  });
  const { window } = dom;
  window.confirm = () => true;
  for (const src of SCRIPTS) window.eval(fs.readFileSync(path.join(ROOT, src), 'utf8'));
  const doc = window.document;
  doc.querySelector('[data-tab="more"]')
    .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

  const jumps = [...doc.querySelectorAll('[data-action="jump"]')];
  assert.ok(jumps.length >= 10, 'jump index lists the reference tools');
  for (const b of jumps) {
    const target = doc.getElementById('more-' + b.dataset.value);
    assert.ok(target, 'jump target exists for ' + b.dataset.value);
    assert.equal(target.getAttribute('tabindex'), '-1', 'section is focusable');
    assert.ok(target.textContent.trim().length > 0, 'section has content');
  }
  // Clicking a jump moves focus to the section (keyboard/reader friendly).
  const dashaBtn = jumps.find(b => b.dataset.value === 'dasha');
  dashaBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  assert.equal(doc.activeElement.id, 'more-dasha');
  assert.deepEqual(errors, []);
});
