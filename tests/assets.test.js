/**
 * Asset-loading invariants.
 *
 * The real bug this guards: index.html must <script> every application
 * module, because the app is loaded as plain scripts (no bundler). A module
 * that exists but is never referenced leaves its global undefined at runtime,
 * so the cards that use it throw — and the headless UI tests can miss it
 * because they load the module files directly by path. These checks read the
 * real index.html and service worker so the shipped HTML cannot drift from the
 * code it claims to load.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', 'www');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

/** Script srcs in document order, e.g. ['js/app.js', 'js/ephemeris.js']. */
function scriptSrcs(html) {
  return [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
}

/** All non-vendor module files under www/js, relative, e.g. 'js/app.js'. */
function moduleFiles() {
  const jsDir = path.join(ROOT, 'js');
  return fs.readdirSync(jsDir)
    .filter(f => f.endsWith('.js'))
    .map(f => 'js/' + f)
    .sort();
}

test('assets: index.html loads every application module exactly once', () => {
  const srcs = scriptSrcs(indexHtml);
  const loaded = new Set(srcs);
  const expected = new Set(moduleFiles());

  // every module must be referenced
  for (const mod of expected) {
    assert.ok(loaded.has(mod), `index.html does not load ${mod} — its global will be undefined at runtime`);
  }
  // no duplicate script tags
  assert.equal(srcs.length, loaded.size, 'index.html has duplicate <script src> tags');
});

test('assets: every module dependency is loaded before the modules that use it', () => {
  const srcs = scriptSrcs(indexHtml);
  const order = new Map(srcs.map((s, i) => [s, i]));

  // app.js is the consumer; every module it pulls in must load before it.
  const appIdx = order.get('js/app.js');
  assert.ok(appIdx != null, 'js/app.js is not loaded');
  for (const s of srcs) {
    if (s !== 'js/app.js') {
      assert.ok(order.get(s) < appIdx, `${s} loads after js/app.js but app.js uses it at init`);
    }
  }
});

test('assets: the service worker caches every loaded asset', () => {
  const cached = new Set();
  for (const m of swJs.matchAll(/'\.\/[^']+'/g)) {
    cached.add(m[0].slice(1, -1)); // strip the surrounding quotes, keep './'
  }
  const missing = scriptSrcs(indexHtml)
    .map(s => './' + s)
    .filter(s => !cached.has(s));
  assert.deepEqual(missing, [], `service worker does not cache: ${missing.join(', ')}`);
});

test('assets: the page references only files that exist', () => {
  const missing = scriptSrcs(indexHtml)
    .filter(s => !fs.existsSync(path.join(ROOT, s)));
  assert.deepEqual(missing, [], `index.html references missing files: ${missing.join(', ')}`);
});
