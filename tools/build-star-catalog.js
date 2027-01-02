#!/usr/bin/env node
/**
 * Build the offline bright-star dataset for Satya's Sky Atlas.
 *
 * Source: `star-catalog-lite` 1.5.0 (Apache-2.0), TSC1 lite v1 derived from
 * Gaia DR3, ESA Hipparcos and the Yale Bright Star Catalogue (BSC5).
 *   npm pack star-catalog-lite@1.5.0 && tar -xzf star-catalog-lite-1.5.0.tgz
 *   node tools/build-star-catalog.js /path/to/package
 *
 * The generated `www/js/vendor/bright-stars.js` is self-contained — no fetch,
 * no runtime dependency, no compressed binary to inflate on an old WebView.
 * Proper motion is applied to J2027.0 at build time; over a decade the residual
 * is well below an arcsecond for these bright stars.
 */
const fs = require('node:fs');
const path = require('node:path');

const PROPER_NAMES = {
  32349: 'Sirius', 91262: 'Vega', 69673: 'Arcturus', 24436: 'Rigel', 27989: 'Betelgeuse',
  24608: 'Capella', 37279: 'Procyon', 97649: 'Altair', 102098: 'Deneb', 65474: 'Spica',
  21421: 'Aldebaran', 80763: 'Antares', 36850: 'Castor', 37826: 'Pollux', 49669: 'Regulus',
  30324: 'Mirzam', 34444: 'Wezen', 33579: 'Adhara', 25336: 'Bellatrix', 26311: 'Alnilam',
  26727: 'Alnitak', 25930: 'Mintaka', 54061: 'Dubhe', 67301: 'Alkaid', 62956: 'Alioth',
  3179: 'Schedar', 746: 'Caph', 100453: 'Sadr', 95947: 'Albireo', 57632: 'Denebola',
  25428: 'Elnath', 113368: 'Fomalhaut', 7588: 'Achernar', 30438: 'Canopus',
  60718: 'Acrux', 62434: 'Mimosa', 61084: 'Gacrux', 113963: 'Markab', 113881: 'Scheat',
  1067: 'Algenib', 677: 'Alpheratz', 107315: 'Enif', 14576: 'Algol', 15863: 'Mirfak',
  28360: 'Menkalinan', 92855: 'Nunki', 90185: 'Kaus Australis', 90496: 'Kaus Borealis',
  80112: 'Sargas', 85927: 'Shaula', 86228: 'Sargas', 82396: 'Larawag'
};
// Shaula is lambda Sco (85927); Sargas is theta Sco (86228). Correct the two names below.
PROPER_NAMES[85927] = 'Shaula';
PROPER_NAMES[86228] = 'Sargas';
delete PROPER_NAMES[80112]; // sigma Sco has no widely used proper name

/** Constellation stick figures, defined by HIP number. */
const FIGURE_HIPS = [
  ['Orion', [27989, 25336, 26727, 26311, 25930, 24436, 27366, 26207, 26241],
    [[7, 0], [7, 1], [0, 1], [0, 2], [1, 4], [4, 3], [3, 2], [2, 6], [4, 5], [3, 8]]],
  ['Ursa Major', [54061, 53910, 58001, 59774, 62956, 65378, 67301],
    [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]]],
  ['Cassiopeia', [746, 3179, 4427, 6686, 8886], [[0, 1], [1, 2], [2, 3], [3, 4]]],
  ['Cygnus', [102098, 100453, 95947, 102488, 97165], [[0, 1], [1, 2], [3, 1], [1, 4]]],
  ['Lyra', [91262, 91971, 92420, 93194, 92791], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]]],
  ['Scorpius', [78265, 78820, 78401, 80112, 80763, 81266, 82396, 82514, 82729, 84143, 86228, 87073, 86670, 85927, 85696],
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14]]],
  ['Leo', [49669, 49583, 50583, 50335, 48455, 47908, 54872, 54879, 57632],
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [5, 6], [6, 7], [7, 8], [6, 8]]],
  ['Taurus', [21421, 20889, 20205, 20894, 20455, 18724, 25428],
    [[5, 1], [1, 0], [0, 2], [2, 3], [3, 4], [4, 6]]],
  ['Canis Major', [32349, 30324, 34444, 33579, 35904, 30122],
    [[1, 0], [0, 3], [3, 2], [2, 4], [0, 5], [5, 2]]],
  ['Aquila', [97649, 97278, 98036, 95501, 93747, 99473, 93805],
    [[1, 0], [0, 2], [0, 3], [3, 6], [6, 4], [3, 5]]],
  ['Pegasus', [113963, 113881, 1067, 677, 107315, 112158, 112029],
    [[0, 1], [1, 3], [3, 2], [2, 0], [2, 6], [6, 4]]],
  ['Andromeda', [677, 5447, 9640, 3092], [[0, 1], [1, 2], [1, 3]]],
  ['Crux', [60718, 62434, 61084, 59747, 60260], [[0, 2], [1, 3], [0, 4]]],
  ['Auriga', [24608, 28360, 28380, 23015, 23416, 23767], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5]]],
  ['Boötes', [69673, 71075, 74666, 73555, 67927, 71053], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [1, 5]]],
  ['Gemini', [36850, 37826, 31681, 30343, 32246, 35550, 34088],
    [[0, 1], [0, 4], [4, 3], [3, 2], [2, 0], [1, 5], [5, 6], [6, 4]]],
  ['Sagittarius', [90185, 92855, 93506, 89931, 90496, 92041, 93864, 88635],
    [[4, 5], [5, 3], [3, 0], [0, 1], [1, 2], [2, 6], [6, 5], [3, 7]]]
];

async function main() {
  const pkgDir = process.argv[2];
  if (!pkgDir) throw new Error('Pass the extracted star-catalog-lite package directory');
  const loader = path.resolve(pkgDir, 'src/node.js');
  const { loadLiteStarCatalog } = await import('file://' + loader);
  const catalog = await loadLiteStarCatalog();
  const neededHips = new Set();
  for (const [, hips] of FIGURE_HIPS) for (const h of hips) neededHips.add(h);
  for (const h of Object.keys(PROPER_NAMES)) neededHips.add(Number(h));

  const targetEpoch = 2027.0;
  const stars = [];
  for (const s of catalog) {
    if (!(s.hipId > 0) || !Number.isFinite(s.magnitude)) continue;
    if (!Number.isFinite(s.rightAscensionDeg) || !Number.isFinite(s.declinationDeg)) continue;
    if (s.magnitude > 3.6 && !neededHips.has(s.hipId)) continue;
    // Gaia-sourced rows can carry NaN proper motion and a 2016 reference
    // epoch; treat a missing motion as zero (a few arcseconds over a decade,
    // invisible at this plot size) rather than letting NaN poison the row.
    const dt = targetEpoch - (Number.isFinite(s.referenceEpoch) ? s.referenceEpoch : 2000);
    const pmRa = Number.isFinite(s.properMotionRaMasPerYear) ? s.properMotionRaMasPerYear : 0;
    const pmDec = Number.isFinite(s.properMotionDecMasPerYear) ? s.properMotionDecMasPerYear : 0;
    const pmRaDeg = pmRa * dt / (3600000 * Math.cos(s.declinationDeg * Math.PI / 180));
    const pmDecDeg = pmDec * dt / 3600000;
    const row = [
      Number((s.rightAscensionDeg + pmRaDeg).toFixed(4)),
      Number((s.declinationDeg + pmDecDeg).toFixed(4)),
      Number(s.magnitude.toFixed(2))
    ];
    if (PROPER_NAMES[s.hipId]) row.push(PROPER_NAMES[s.hipId]);
    stars.push({ hip: s.hipId, row });
  }
  stars.sort((a, b) => a.row[0] - b.row[0]);
  const indexByHip = new Map(stars.map((s, i) => [s.hip, i]));
  for (const [, hips] of FIGURE_HIPS) {
    for (const h of hips) {
      if (!indexByHip.has(h)) throw new Error('Missing HIP ' + h + ' in source catalog');
    }
  }
  const figures = FIGURE_HIPS.map(([name, hips, lines]) => ({
    name,
    lines: lines.map(([a, b]) => [indexByHip.get(hips[a]), indexByHip.get(hips[b])])
  }));
  const compact = stars.map(s => '    ' + JSON.stringify(s.row)).join(',\n');
  const out = `/* Satya · bright-star dataset for the offline Sky Atlas (J2027.0)
 *
 * Derived from TSC1 lite v1 via star-catalog-lite 1.5.0 (Apache-2.0), whose
 * astrometry comes from Gaia DR3, ESA Hipparcos and the Yale Bright Star
 * Catalogue (BSC5). Proper motion applied to epoch 2027.0 by
 * tools/build-star-catalog.js. Star positions are equatorial ICRS J2000
 * propagated linearly; constellations are our own simple stick figures.
 *
 * Each star: [rightAscensionDeg, declinationDeg, visualMagnitude, properName?]
 * Figures reference indices into STARS.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaBrightStars = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const EPOCH = 2027.0;
  const STARS = [
${compact}
  ];
  const FIGURES = ${JSON.stringify(figures)};
  const SOURCE = 'Gaia DR3 / Hipparcos / Yale BSC5 via TSC1 lite (star-catalog-lite 1.5.0, Apache-2.0)';
  return { EPOCH, STARS, FIGURES, SOURCE };
});
`;
  const target = path.join(__dirname, '..', 'www', 'js', 'vendor', 'bright-stars.js');
  fs.writeFileSync(target, out);
  console.log(`Wrote ${stars.length} stars and ${figures.length} figures to ${target} (${(out.length / 1024).toFixed(1)} KiB)`);
}

main().catch(err => { console.error(err); process.exit(1); });
