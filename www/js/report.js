/* Satya · कुंडली पत्र · printable kundli document (UMD, pure)
 *
 * Builds a single self-contained HTML file: inline CSS, inline SVG chart, every
 * table. Open it anywhere and "Print → Save as PDF" — that is the PDF export,
 * without shipping a 2 MB PDF library or asking a server to render anything.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const ephemeris = isNode ? require('./ephemeris.js') : root.SatyaEphemeris;
  const api = factory(ephemeris);
  if (isNode) module.exports = api;
  else root.SatyaReport = api;
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const SIGN_SHORT = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'];

  /** North Indian diamond chart as standalone SVG (no external CSS). */
  function northChart(chart) {
    // same canonical North Indian slot positions the app draws
    const P = [[150, 24], [75, 56], [20, 96], [20, 168], [75, 224], [150, 254],
      [225, 224], [280, 168], [280, 96], [225, 56], [225, 124], [75, 124]];
    const byHouse = Object.fromEntries(chart.houses.map(h => [h.house, h]));
    let body = `<rect x="2" y="2" width="296" height="276" rx="4" fill="#FFF9EC" stroke="#3A1608" stroke-width="1.2"/>
      <rect x="8" y="8" width="284" height="264" fill="none" stroke="#C0392B" stroke-opacity=".35"/>
      <path d="M150 8 L292 139 L150 270 L8 139 Z" fill="none" stroke="#8C2D22" stroke-width="1.1"/>
      <path d="M8 8 L292 270 M292 8 L8 270" stroke="#8C2D22" stroke-opacity=".7"/>
      <path d="M8 139 H292 M150 8 V270" stroke="#8C2D22" stroke-opacity=".5"/>`;
    for (let house = 1; house <= 12; house++) {
      const h = byHouse[house];
      const [cx, cy] = P[house - 1];
      const names = h.planets.map(n => (chart.byName[n] || {}).name || n);
      const txt = names.length ? names.join(' ') : '—';
      body += `<g><circle cx="${cx}" cy="${cy}" r="21" fill="#FFFDF7" stroke="#E4B04A" stroke-opacity=".5"/>
        <text x="${cx}" y="${cy - 7}" text-anchor="middle" font-size="9" fill="#A9761F">${house} · ${SIGN_SHORT[h.sign]}</text>
        <text x="${cx}" y="${cy + 8}" text-anchor="middle" font-size="8" fill="#3A1608">${esc(txt)}</text></g>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 278" width="300" height="278" role="img" aria-label="North Indian birth chart">${body}</svg>`;
  }

  /**
   * Full printable document.
   * @param {object} opts {profile, chart, panchang, yogas, ashtakavarga, vargas, dasha, sensitivity}
   */
  function kundliDocument(opts) {
    const { profile, chart, panchang, yogas, ashtakavarga, vargas, dasha, sensitivity, shadbala, vimshopaka } = opts;
    const generated = new Date().toISOString().slice(0, 10);
    const rows = chart.planets.map(p => `<tr>
      <td>${esc(p.name)}</td><td>${esc(p.signName)}</td><td>${esc(p.formattedDegree)}</td>
      <td>${p.house}</td><td>${esc(p.nakshatra.name)} ${p.nakshatra.pada}</td>
      <td>${esc(p.dignity)}</td><td>${p.retrograde ? '℞' : ''}</td>
      <td>${SIGN_SHORT[p.d9Sign]}</td></tr>`).join('');

    const vargaRows = vargas ? Object.values(vargas.VARGAS).map(v => {
      const vc = vargas.vargaChart(chart, v.key);
      return `<tr><td>${v.key}</td><td>${esc(v.deva)} ${esc(v.label)}</td><td>${esc(vc.ascendantSignName)}</td></tr>`;
    }).join('') : '';

    const yogaItems = yogas ? yogas.all.map(y =>
      `<li><strong>${esc(y.name)}</strong> <span class="tag">${y.kind}</span><br>${esc(y.facts)}<br><em>${esc(y.source)}</em></li>`).join('') : '';

    const savRows = ashtakavarga ? ashtakavarga.houses.map(h =>
      `<tr><td>${h.house}</td><td>${h.signShort}</td><td>${h.points}</td><td>${h.band}</td></tr>`).join('') : '';

    const dashaLayers = dasha ? (dasha.chain || (dasha.vimsottari && dasha.vimsottari.chain) || []) : [];
    const dashaRows = dashaLayers.length ? dashaLayers.map(c =>
      `<tr><td>${esc(c.deva)} ${esc(c.level)}</td><td>${esc(c.lord)}</td><td>${new Date(c.end).toISOString().slice(0, 10)}</td></tr>`).join('') : '';

    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Satya kundli — ${esc(profile.name)} — ${esc((profile.birthDateTime || '').slice(0, 10))}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px; background: #F7EEDC; color: #2A0B12;
         font-family: Georgia, "Noto Serif", "Times New Roman", serif; font-size: 12.5px; line-height: 1.55; }
  h1 { font-size: 21px; margin: 0 0 2px; letter-spacing: .3px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 1.6px; color: #8C2D22;
       margin: 22px 0 8px; border-bottom: 1px solid rgba(140,45,34,.35); padding-bottom: 4px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;
          border-bottom: 2px solid #A9761F; padding-bottom: 10px; }
  .seal { font-size: 26px; color: #A9761F; }
  .muted { color: #6B5340; }
  .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px 14px; margin-top: 12px; }
  .meta div span { display: block; font-size: 9.5px; letter-spacing: 1.2px; text-transform: uppercase; color: #8C2D22; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid rgba(58,22,8,.12); }
  th { font-size: 9.5px; text-transform: uppercase; letter-spacing: 1px; color: #8C2D22; }
  .cols { display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap; }
  .cols > div { flex: 1 1 260px; }
  ul { margin: 0; padding-left: 18px; }
  li { margin-bottom: 7px; }
  .tag { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; border: 1px solid #A9761F;
         border-radius: 9px; padding: 1px 6px; color: #A9761F; }
  .note { font-size: 10.5px; color: #6B5340; margin-top: 10px; }
  footer { margin-top: 26px; border-top: 1px solid rgba(140,45,34,.3); padding-top: 10px;
           font-size: 10px; color: #6B5340; }
  @media print { body { padding: 0; background: #fff; } h2 { break-after: avoid; } }
</style></head>
<body>
  <div class="head">
    <div>
      <h1>${esc(profile.name)} · जन्म कुंडली</h1>
      <div class="muted">${esc(profile.birthDateTime.replace('T', ' '))} · ${esc(profile.place)}
        · ${chart.ascendantSignName} Lagna ${chart.ascendantDegreeInSign.toFixed(2)}°
        · ${esc(chart.ayanamsaSystem)} ayanamsa ${chart.ayanamsa.toFixed(4)}°</div>
    </div>
    <div class="seal">ॐ</div>
  </div>

  <div class="meta">
    <div><span>Moon sign</span>${esc(chart.byName.Moon.signName)}</div>
    <div><span>Nakshatra</span>${esc(chart.moonNakshatra.name)} pada ${chart.moonNakshatra.pada}</div>
    <div><span>Lagna lord</span>${esc(chart.lagnaLord)}</div>
    <div><span>Birth-time confidence</span>${esc(profile.birthTimeCertainty || 'Exact')}</div>
  </div>

  <h2>कुंडली · D1 chart</h2>
  <div class="cols">
    <div>${northChart(chart)}</div>
    <div>
      <table>
        <thead><tr><th>Graha</th><th>Sign</th><th>Degree</th><th>House</th><th>Nakshatra</th><th>Dignity</th><th>℞</th><th>D9</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${panchang ? `<p class="note">Panchang at birth: ${esc(panchang.weekday)}, tithi ${esc(panchang.tithi)},
        nakshatra ${esc(panchang.nakshatra)}, sunrise ${esc(panchang.sunrise || '—')}, sunset ${esc(panchang.sunset || '—')}.</p>` : ''}
    </div>
  </div>

  ${vargaRows ? `<h2>षोडशवर्ग · Divisional charts</h2>
  <table><thead><tr><th>Varga</th><th>Division</th><th>Lagna</th></tr></thead><tbody>${vargaRows}</tbody></table>` : ''}

  ${savRows ? `<h2>अष्टकवर्ग · Sarvashtakavarga</h2>
  <table><thead><tr><th>House</th><th>Sign</th><th>Bindus</th><th>Band</th></tr></thead><tbody>${savRows}</tbody></table>
  <p class="note">Total ${ashtakavarga.total} bindus (classical total). Rahu and Ketu have no classical ashtakavarga.</p>` : ''}

  ${shadbala ? `<h2>षड्बल · Shadbala (virupas, 60 = 1 rupa)</h2>
  <table><thead><tr><th>Graha</th><th>Sthana</th><th>Dig</th><th>Kala</th><th>Cheshta</th><th>Naisargika</th><th>Drik</th><th>Total</th><th>Rupas</th><th>vs minimum</th></tr></thead><tbody>${shadbala.planets.map(p => `<tr>
    <td>${esc(p.name)}</td><td>${p.components.sthana.total.toFixed(1)}</td><td>${p.components.dig.toFixed(1)}</td>
    <td>${p.components.kala.total.toFixed(1)}</td><td>${p.components.cheshta.toFixed(1)}</td>
    <td>${p.components.naisargika.toFixed(1)}</td><td>${p.components.drik.toFixed(1)}</td>
    <td><strong>${p.total.toFixed(1)}</strong></td><td>${p.rupas.toFixed(2)}</td>
    <td>${p.ratio.toFixed(2)}× (min ${p.requiredRupas.toFixed(2)})</td></tr>`).join('')}</tbody></table>
  <p class="note">Strongest by ratio: ${esc(shadbala.strongest.name)}. ${esc(shadbala.belowMinimum.length
    ? shadbala.belowMinimum.join(', ') + ' sit below the classical minimum.'
    : 'Every graha clears its classical minimum.')} Cheshta for the Sun and Moon is shown inside Kala Bala (BPHS 27.18) rather than counted twice. Hash ${esc(shadbala.determinismHash)}.</p>` : ''}

  ${vimshopaka ? `<h2>विंशोपक बल · Vimshopaka Bala (out of 20)</h2>
  <table><thead><tr><th>Graha</th><th>Shadvarga</th><th>Saptavarga</th><th>Dashavarga</th><th>Shodashavarga</th><th>Grade</th></tr></thead><tbody>${vimshopaka.planets.map(p => `<tr>
    <td>${esc(p.name)}</td><td>${p.schemes.shadvarga.score.toFixed(2)}</td><td>${p.schemes.saptavarga.score.toFixed(2)}</td>
    <td>${p.schemes.dashavarga.score.toFixed(2)}</td><td>${p.schemes.shodashavarga.score.toFixed(2)}</td>
    <td>${esc(p.schemes.shodashavarga.grade.label)}</td></tr>`).join('')}</tbody></table>
  <p class="note">Ranked by the sixteen-chart scheme, strongest first: ${esc(vimshopaka.ranked.map(p => p.name).join(' › '))}. Above 15 of 20 a graha delivers fully; below 5 it cannot deliver at all. Hash ${esc(vimshopaka.determinismHash)}.</p>` : ''}

  ${yogaItems ? `<h2>योग एवं दोष · Yogas &amp; doshas</h2><ul>${yogaItems}</ul>` : ''}

  ${dashaRows ? `<h2>विंशोत्तरी दशा · Vimshottari (five levels at time of export)</h2>
  <table><thead><tr><th>Level</th><th>Lord</th><th>Until</th></tr></thead><tbody>${dashaRows}</tbody></table>` : ''}

  ${sensitivity ? `<h2>जन्म समय संवेदनशीलता · Birth-time sensitivity</h2>
  <p>${esc(sensitivity.verdict)} The Lagna changes sign within ${sensitivity.lagnaBoundaryMinutes === null ? '±12 hours' : Math.abs(sensitivity.lagnaBoundaryMinutes) + ' minutes'} of the stated time.</p>` : ''}

  <footer>
    Generated offline by Satya on ${generated} — no network calls, no account, no ads.
    Positions: VSOP87D + ELP-2000/82 + IAU nutation, ${esc(chart.ayanamsaSystem)} ayanamsa,
    whole-sign houses. Astakavarga and varga tables follow BPHS (Sharma/Santhanam).
    Astrology is an interpretive tradition, not science; this page is not medical, legal or financial advice.
    Every number here can be re-derived from the birth data alone.
  </footer>
</body></html>`;
  }

  return { kundliDocument, northChart, esc };
});
