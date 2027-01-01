/**
 * Asset parity — the lists that must agree, checked against each other.
 *
 * Satya has three separate inventories of its own JavaScript:
 *   1. the files under www/js/,
 *   2. the <script> tags in www/index.html (what a browser/Android loads),
 *   3. the ASSETS list in www/sw.js (what works offline).
 *
 * Nothing used to tie list 1 to list 2, so rashifal.js, calendar.js,
 * numerology.js and vivaha.js sat on disk and in the service worker while
 * index.html never loaded them. app.js catches the resulting TypeErrors and
 * renders '' for those cards, so four advertised features were silently
 * absent from the shipped app — and every UI test passed, because the test
 * harness loaded its own hand-copied list instead of the page's. These tests
 * pin the three lists together and pin app.js's expected globals to real
 * <script> tags, in both directions.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', 'www');
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');

function walkJs(dir, base) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base + '/' + e.name;
    if (e.isDirectory()) out.push(...walkJs(path.join(dir, e.name), rel));
    else if (e.name.endsWith('.js')) out.push(rel);
  }
  return out;
}

const onDisk = walkJs(path.join(ROOT, 'js'), 'js').sort();
const pageScripts = [...INDEX.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const swAssets = [...SW.matchAll(/'\.\/([^']+)'/g)].map(m => m[1]);

test('assets: index.html loads every js file on disk, exactly once', () => {
  assert.equal(new Set(pageScripts).size, pageScripts.length, 'no script is loaded twice');
  const notLoaded = onDisk.filter(f => !pageScripts.includes(f));
  assert.deepEqual(notLoaded, [], 'on disk but never loaded by the page');
  const notOnDisk = pageScripts.filter(f => !onDisk.includes(f));
  assert.deepEqual(notOnDisk, [], 'loaded by the page but missing on disk');
});

test('assets: every referenced file exists (scripts, cache, manifest icons)', () => {
  for (const rel of [...pageScripts, ...swAssets]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), rel + ' exists');
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), 'manifest icon ' + icon.src + ' exists');
  }
});

test('assets: the service worker caches everything the page needs offline', () => {
  const needed = [...pageScripts, 'css/styles.css', 'manifest.webmanifest', 'icon.svg'];
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) needed.push(icon.src);
  const missing = needed.filter(rel => !swAssets.includes(rel));
  assert.deepEqual(missing, [], 'not in the offline cache');
});

test('assets: every Satya global app.js reads is provided by a loaded script', () => {
  // SatyaNative is injected by the Android WebView bridge, not a web script.
  const expected = [...new Set([...APP.matchAll(/window\.(Satya[A-Za-z0-9]+)/g)].map(m => m[1]))]
    .filter(g => g !== 'SatyaNative');
  const providerSource = pageScripts
    .filter(src => src !== 'js/app.js')
    .map(src => fs.readFileSync(path.join(ROOT, src), 'utf8'))
    .join('\n');
  for (const g of expected) {
    assert.match(providerSource, new RegExp('\\b' + g + '\\s*='), g + ' is assigned by a loaded script');
  }
});

test('assets: the manifest is installable (real 192 and 512 PNG icons)', () => {
  // An SVG-only manifest is rejected by Chrome's installability checks.
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  const pngSizes = manifest.icons.filter(i => i.type === 'image/png').map(i => i.sizes);
  assert.ok(pngSizes.includes('192x192'), 'has a 192x192 PNG: ' + pngSizes.join(', '));
  assert.ok(pngSizes.includes('512x512'), 'has a 512x512 PNG: ' + pngSizes.join(', '));
});
