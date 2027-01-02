/**
 * Printable report tests. The document is the product AstroSage sells; here it
 * is free, offline and has to be correct: paginated for A4, no scripts, no
 * external requests, and every section it claims in its contents really there.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const R = require('../www/js/report.js');
const Y = require('../www/js/yogas.js');
const G = require('../www/js/vargas.js');
const B = require('../www/js/bala.js');
const D = require('../www/js/dasha.js');
const S = require('../www/js/sensitivity.js');
const SB = require('../www/js/shadbala.js');
const V = require('../www/js/vimshopaka.js');
const KP = require('../www/js/kp.js');
const U = require('../www/js/udu.js');
const GC = require('../www/js/gochar.js');
const A = require('../www/js/argument.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri',
  birthTimeCertainty: 'Exact'
};
const chart = E.buildChart(profile);
const now = Date.UTC(2026, 11, 31, 6, 0);

const full = (over) => R.kundliDocument(Object.assign({
  profile, chart,
  panchang: E.panchangForDate('1996-05-14', profile.latitude, profile.longitude, 330, 'Lahiri'),
  yogas: Y.detect(chart, G),
  ashtakavarga: B.sarvashtakavarga(chart),
  vargas: G,
  dasha: D.vimshottariAt(profile, now),
  sensitivity: S.analyse(profile),
  shadbala: SB.compute(chart),
  vimshopaka: V.score(chart),
  kp: KP.analyse(chart, now),
  udu: U.compute(chart),
  yogini: D.yogini(profile, now),
  gochar: GC.transits(chart, now),
  argument: A.analyse(chart, 'career', now, profile)
}, over || {}));

test('report: every page is an A4 page with its own number', () => {
  const html = full();
  const pages = html.match(/<section class="page[^"]*">/g) || [];
  assert.ok(pages.length >= 12, 'a real report: ' + pages.length + ' pages');
  assert.match(html, /@page \{ size: A4/, 'A4 page box');
  assert.match(html, /break-after: page/, 'sections break across pages');
  // every page carries a footer, and the numbers run 1..N without gaps
  const numbers = [...html.matchAll(/<footer class="pn"><span>[^<]*<\/span><span>(\d+)<\/span><\/footer>/g)]
    .map(m => Number(m[1]));
  assert.equal(numbers.length, pages.length, 'one footer per page');
  assert.deepEqual(numbers, Array.from({ length: pages.length }, (_, i) => i + 1), 'sequential page numbers');
  assert.equal(numbers[0], 1);
});

test('report: the contents list points at the pages that exist', () => {
  const html = full();
  const toc = /<ol class="toc">([\s\S]*?)<\/ol>/.exec(html)[1];
  const entries = [...toc.matchAll(/<li><span>([^<]*)<\/span><span>(\d+)<\/span><\/li>/g)]
    .map(m => ({ title: m[1], page: Number(m[2]) }));
  assert.ok(entries.length >= 10, 'contents lists the sections: ' + entries.length);
  // page 3 is the first section, and the numbering is consecutive
  assert.equal(entries[0].page, 3);
  entries.forEach((e, i) => assert.equal(e.page, 3 + i, 'entry ' + e.title));
  const pages = (html.match(/<section class="page[^"]*">/g) || []).length;
  assert.equal(entries[entries.length - 1].page, pages, 'the last section is the last page');
});

test('report: both chart styles are drawn, from the same numbers', () => {
  const html = full();
  assert.equal((html.match(/<svg /g) || []).length, 3, 'cover, north and south charts');
  assert.match(html, /North Indian birth chart/);
  assert.match(html, /South Indian birth chart/);
  // the south chart is a fixed-sign square: all twelve signs appear with a house number
  const south = /aria-label="South Indian birth chart">([\s\S]*?)<\/svg>/.exec(html)[1];
  for (const sign of ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']) {
    assert.ok(south.includes(' · ' + sign), 'sign cell for ' + sign);
  }
  assert.ok(south.includes('lagna'));
  assert.ok(html.includes(chart.ascendantSignName + ' lagna'));
});

test('report: self-contained — no scripts, no fonts, no network', () => {
  const html = full();
  assert.doesNotMatch(html, /<script|<link|@import|src=/);
  const refs = (html.match(/https?:\/\/[^\s"']+/g) || []).filter(u => !u.includes('www.w3.org'));
  assert.deepEqual(refs, [], 'no external references at all');
  assert.match(html, /<meta charset="utf-8">/);
});

test('report: the new sections are there, and each says where its numbers came from', () => {
  const html = full();
  for (const section of ['D1 chart', 'Panchang', 'Divisional charts', 'Sarvashtakavarga', 'Shadbala',
    'Vimshopaka Bala', 'KP sub-lords', 'Vimshottari', 'Yogini', 'Yogas', 'Transits', 'Birth-time sensitivity',
    'Provenance']) {
    assert.ok(html.includes(section), 'missing section: ' + section);
  }
  assert.match(html, /Placidus/, 'KP cusps named');
  assert.match(html, /[Ss]ub-sub/, 'the sub-sub chain is printed');
  assert.match(html, /Not a prediction/, 'the honesty page');
  assert.match(html, /no watermark/i);
  assert.match(html, /Document hash <code>[0-9a-f]{8}<\/code>/);
});

test('report: the printed reading carries its own dissent, not just its support', () => {
  const html = full();
  assert.ok(html.includes('The argued reading'), 'the argument page exists');
  const arg = A.analyse(chart, 'career', now, profile);
  assert.ok(arg.oppose.length > 0, 'the sample career reading has an objection to print');
  // the page must name the objection by rule id, with the rule’s own words
  for (const r of arg.oppose) assert.ok(html.includes(r.id), 'opposing rule printed: ' + r.id);
  assert.ok(html.includes(arg.oppose[0].statement.slice(0, 40)), 'the objection is quoted');
  assert.match(html, /Survives the birth minute\?/, 'and the fragility question is on the page');
  // a document without a ledger must not print an empty page for it
  const bare = R.kundliDocument({ profile, chart });
  assert.ok(!bare.includes('The argued reading'), 'no ledger, no page');
});

test('report: the document degrades gracefully when later modules are absent', () => {
  const minimal = R.kundliDocument({ profile, chart });
  assert.ok(minimal.startsWith('<!DOCTYPE html>') && minimal.trimEnd().endsWith('</html>'));
  assert.ok(minimal.includes('D1 chart'));
  assert.ok(!minimal.includes('KP sub-lords'));
  assert.ok(minimal.includes('Provenance'), 'the provenance page is never optional');
  const pages = (minimal.match(/<section class="page[^"]*">/g) || []).length;
  assert.ok(pages >= 4 && pages < (full().match(/<section class="page[^"]*">/g) || []).length);
});

test('report: names are escaped, and the same chart gives the same document', () => {
  const nasty = Object.assign({}, profile, { name: '<script>alert(1)</script>' });
  const html = R.kundliDocument({ profile: nasty, chart });
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.equal(R.kundliDocument({ profile, chart }), R.kundliDocument({ profile, chart }));
  const a = full();
  const b = full();
  assert.equal(a, b, 'same data, same bytes');
});
