#!/usr/bin/env node
/**
 * Generate www/js/vendor/astro-data.js — compact high-precision ephemeris tables.
 *
 * Sources (all MIT, see www/js/vendor/ATTRIBUTION.md):
 *   • VSOP87D planetary theory (Bretagnon & Francou 1988) via the `astronomia` package
 *   • ELP-2000/82 lunar tables (Meeus, Astronomical Algorithms ch. 47) via `astronomia`
 *   • IAU 1980 nutation series (Meeus ch. 22, table 22.A) via `astronomia`
 *
 * The full VSOP87D series are ~8 MB; we keep the terms that matter and verify the
 * truncation error against the full series over 1800–2100 before writing anything.
 *
 * Usage: npm run data   (dev-only; the generated file is committed)
 */
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');
const ASTRONOMIA = path.join(ROOT, 'node_modules', 'astronomia');
const OUT = path.join(ROOT, 'www', 'js', 'vendor', 'astro-data.js');

// truncation thresholds: radians for L/B, AU for R
const EPS_L = 7e-7;  // ≈ 0.14" worst-case truncation total truncation error
const EPS_B = 7e-7;
const EPS_R = 1.2e-7; // AU

const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];

const D2R = Math.PI / 180;
const mod = (x, m) => ((x % m) + m) % m;

async function loadData(name) {
  const url = pathToFileURL(path.join(ASTRONOMIA, 'data', name)).href;
  return (await import(url)).default;
}

function cleanRows(terms) {
  // some upstream data files contain placeholder rows such as [null, null, null]
  return terms.filter(r => Array.isArray(r) && r.length === 3 && r.every(v => typeof v === 'number' && isFinite(v)));
}

/**
 * Keep the strongest terms until the total amplitude of everything dropped is below
 * `tol`. This bounds the worst-case truncation error directly (unlike a per-term
 * threshold, which can silently drop a whole small series such as Neptune's latitude).
 */
function truncateSeries(terms, tol) {
  terms = cleanRows(terms);
  if (!terms.length) return [];
  const sorted = [...terms].sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  let dropped = sorted.reduce((sum, t) => sum + Math.abs(t[0]), 0);
  const keep = [];
  for (const term of sorted) {
    if (dropped <= tol && keep.length) break;
    keep.push(term);
    dropped -= Math.abs(term[0]);
  }
  return keep;
}

function evalSeries(series, tau) {
  let sum = 0, power = 1;
  for (const terms of series) {
    let s = 0;
    for (const [a, b, c] of terms) s += a * Math.cos(b + c * tau);
    sum += s * power;
    power *= tau;
  }
  return sum;
}

function fullPosition(planet, tau) {
  return {
    L: evalSeries([0, 1, 2, 3, 4, 5].map(i => cleanRows(planet.L[String(i)] || [])), tau),
    B: evalSeries([0, 1, 2, 3, 4, 5].map(i => cleanRows(planet.B[String(i)] || [])), tau),
    R: evalSeries([0, 1, 2, 3, 4, 5].map(i => cleanRows(planet.R[String(i)] || [])), tau)
  };
}

function truncPosition(planet, tau) {
  return {
    L: evalSeries([0, 1, 2, 3, 4, 5].map(i => planet.L['t' + i] || []), tau),
    B: evalSeries([0, 1, 2, 3, 4, 5].map(i => planet.B['t' + i] || []), tau),
    R: evalSeries([0, 1, 2, 3, 4, 5].map(i => planet.R['t' + i] || []), tau)
  };
}

(async () => {
  const dates = [];
  for (let y = 1800; y <= 2100; y += 7) dates.push((y - 2000) * 365.25 / 365250 + 0.37);

  const out = { generated: new Date().toISOString().slice(0, 10), planets: {} };
  let worstPlanetArcsec = 0;
  let totalTerms = 0;

  for (const name of PLANETS) {
    const data = await loadData(`vsop87D${name}.js`);
    const compressed = {};
    for (const coord of ['L', 'B', 'R']) {
      const eps = coord === 'R' ? EPS_R : (coord === 'B' ? EPS_B : EPS_L);
      compressed[coord] = {};
      for (let i = 0; i <= 5; i++) {
        const terms = data[coord][String(i)] || [];
        const kept = truncateSeries(terms, eps);
        compressed[coord]['t' + i] = kept;
        totalTerms += kept.length;
      }
    }
    // verify truncation against the full series
    let worst = 0;
    for (const tau of dates) {
      const full = fullPosition(data, tau);
      const cut = truncPosition(compressed, tau);
      worst = Math.max(worst,
        Math.abs(mod(full.L - cut.L + Math.PI, 2 * Math.PI) - Math.PI),
        Math.abs(full.B - cut.B));
    }
    const arcsec = worst / D2R * 3600;
    worstPlanetArcsec = Math.max(worstPlanetArcsec, arcsec);
    console.log(`${name.padEnd(8)} error ${arcsec.toFixed(3)}"  terms ${Object.values(compressed).reduce((s, c) => s + Object.values(c).reduce((a, b) => a + b.length, 0), 0)}`);
    out.planets[name] = compressed;
  }

  // ---- Moon (Meeus ch. 47 tables) and nutation table 22.A, extracted from MIT sources ----
  const moonSrc = fs.readFileSync(path.join(ASTRONOMIA, 'lib', 'moonposition.cjs'), 'utf8');
  const taBlock = moonSrc.slice(moonSrc.indexOf('const ta = (function () {'), moonSrc.indexOf('const tb = (function () {'));
  const tbBlock = moonSrc.slice(moonSrc.indexOf('const tb = (function () {'), moonSrc.indexOf('function node'));
  const numRow = n => new RegExp('\\[\\s*(-?\\d+(?:\\.\\d+)?)' + '(?:,\\s*(-?\\d+(?:\\.\\d+)?))'.repeat(n - 1) + '\\s*\\]', 'g');
  out.moonL = [...taBlock.matchAll(numRow(6))].map(m => m.slice(1, 7).map(Number));
  out.moonB = [...tbBlock.matchAll(numRow(5))].map(m => m.slice(1, 6).map(Number));

  const nutSrc = fs.readFileSync(path.join(ASTRONOMIA, 'lib', 'nutation.cjs'), 'utf8');
  const nutStart = nutSrc.indexOf('const table22A');
  const nutBlock = nutSrc.slice(nutStart, nutSrc.indexOf('return tab', nutStart));
  out.nutation = [...nutBlock.matchAll(numRow(9))].map(m => m.slice(1, 10).map(Number));

  console.log(`moon terms L ${out.moonL.length}, B ${out.moonB.length}; nutation ${out.nutation.length}`);
  if (out.moonL.length !== 60 || out.nutation.length !== 63) {
    throw new Error('table extraction failed: expected 60 moon longitude terms and 63 nutation terms');
  }

  const header = `/* AUTO-GENERATED by tools/build-ephemeris-data.js on ${out.generated} — do not edit by hand.
 *
 * High-precision ephemeris data:
 *   • VSOP87D planetary theory (Bretagnon & Francou 1988), truncated and verified
 *     to < ${worstPlanetArcsec.toFixed(2)}" against the full series over 1800-2100
 *   • ELP-2000/82 lunar tables (Meeus, Astronomical Algorithms ch. 47)
 *   • IAU 1980 nutation series (Meeus ch. 22, table 22.A)
 * Derived from the MIT-licensed "astronomia" package. See ATTRIBUTION.md.
 */
`;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const body = header +
    '(function (root, factory) {\n' +
    "  if (typeof module === 'object' && module.exports) module.exports = factory();\n" +
    '  else root.SatyaAstroData = factory();\n' +
    "})(typeof self !== 'undefined' ? self : this, function () {\n  return " + JSON.stringify(out) + ';\n});\n';
  fs.writeFileSync(OUT, body);
  const kb = (fs.statSync(OUT).size / 1024).toFixed(0);
  console.log(`\nwrote ${path.relative(ROOT, OUT)} — ${kb} KB, ${totalTerms} planetary terms, worst error ${worstPlanetArcsec.toFixed(2)}"`);
})();
