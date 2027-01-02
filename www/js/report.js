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

  /** South Indian square chart as standalone SVG — fixed signs, house = count from lagna. */
  function southChart(chart) {
    const CELL = {
      0: [1, 0], 1: [2, 0], 2: [3, 0], 3: [3, 1], 4: [3, 2], 5: [3, 3],
      6: [2, 3], 7: [1, 3], 8: [0, 3], 9: [0, 2], 10: [0, 1], 11: [0, 0]
    };
    const W = 76, asc = chart.ascendantSign;
    let body = `<rect x="1" y="1" width="${W * 4 - 2}" height="${W * 4 - 2}" fill="#FFF9EC" stroke="#3A1608" stroke-width="1.2"/>`;
    for (let sign = 0; sign < 12; sign++) {
      const [c, r] = CELL[sign], x = c * W, y = r * W;
      const house = ((sign - asc + 12) % 12) + 1;
      const names = chart.planets.filter(p => p.sign === sign).map(p => p.name);
      body += `<g><rect x="${x}" y="${y}" width="${W}" height="${W}" fill="none" stroke="#8C2D22" stroke-opacity=".55"/>
        <text x="${x + 5}" y="${y + 14}" font-size="8.5" fill="#A9761F">${house} · ${SIGN_SHORT[sign]}</text>
        <text x="${x + 5}" y="${y + 32}" font-size="8.5" fill="#3A1608">${esc(names.join(' ') || '—')}</text>
        ${sign === asc ? `<text x="${x + 5}" y="${y + W - 7}" font-size="8" fill="#C0392B">lagna</text>` : ''}</g>`;
    }
    const mid = W * 2;
    body += `<text x="${mid}" y="${mid - 4}" text-anchor="middle" font-size="11" fill="#8C2D22">राशि · D1</text>
      <text x="${mid}" y="${mid + 13}" text-anchor="middle" font-size="9" fill="#A9761F">${esc(chart.ascendantSignName)} lagna</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * 4} ${W * 4}" width="${W * 4}" height="${W * 4}" role="img" aria-label="South Indian birth chart">${body}</svg>`;
  }

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  const iso = ms => (ms ? new Date(ms).toISOString().slice(0, 10) : '—');

  /** One A4 page: running head, body, and an explicit page number in the footer. */
  function page(num, title, body, opts) {
    const o = opts || {};
    return `<section class="page">
  <header class="run"><span>${esc(title)}</span><span>${esc(o.who || '')}</span></header>
  ${body}
  <footer class="pn"><span>${esc(o.left || 'Satya · free, offline, no watermark')}</span><span>${num}</span></footer>
</section>`;
  }

  /**
   * Full printable document — paginated for A4.
   * @param {object} opts {profile, chart, panchang, yogas, ashtakavarga, vargas, dasha,
   *                       sensitivity, shadbala, vimshopaka, kp, udu, gochar, yogini}
   */
  function kundliDocument(opts) {
    const { profile, chart, panchang, yogas, ashtakavarga, vargas, dasha, sensitivity,
      shadbala, vimshopaka, kp, udu, gochar, yogini, argument } = opts;
    const generated = new Date().toISOString().slice(0, 10);
    const who = `${profile.name} · ${(profile.birthDateTime || '').slice(0, 10)}`;

    /* ---------------- D1 chart ---------------- */
    const rows = chart.planets.map(p => `<tr>
      <td>${esc(p.name)}</td><td>${esc(p.signName)}</td><td>${esc(p.formattedDegree)}</td>
      <td>${p.house}</td><td>${esc(p.nakshatra.name)} ${p.nakshatra.pada}</td>
      <td>${esc(p.dignity)}</td><td>${p.retrograde ? '℞' : ''}</td>
      <td>${SIGN_SHORT[p.d9Sign]}</td></tr>`).join('');

    const d1Body = `
    <h2>कुंडली · D1 chart</h2>
    <div class="cols">
      <div class="chart">${northChart(chart)}<div class="cap">North Indian · fixed houses, signs rotate</div></div>
      <div class="chart">${southChart(chart)}<div class="cap">South Indian · fixed signs, houses rotate</div></div>
    </div>
    <table class="tight">
      <thead><tr><th>Graha</th><th>Sign</th><th>Degree</th><th>House</th><th>Nakshatra</th><th>Dignity</th><th>℞</th><th>D9</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="note">Whole-sign houses. Two chart styles are drawn from the same numbers so a reader trained on either can check the other — they cannot disagree, because both are a projection of the table above.</p>`;

    /* ---------------- Panchang ---------------- */
    const panchangBody = panchang ? `
    <h2>पंचांग · The five limbs at birth</h2>
    <table>
      <tbody>
        <tr><th>Weekday</th><td>${esc(panchang.weekday)}</td></tr>
        <tr><th>Tithi</th><td>${esc(panchang.tithi)}</td></tr>
        <tr><th>Nakshatra</th><td>${esc(panchang.nakshatra)}</td></tr>
        <tr><th>Yoga</th><td>${esc(panchang.yoga || '—')}</td></tr>
        <tr><th>Karana</th><td>${esc(panchang.karana || '—')}</td></tr>
        <tr><th>Sunrise · sunset</th><td>${esc(panchang.sunrise || '—')} · ${esc(panchang.sunset || '—')}</td></tr>
        <tr><th>Paksha</th><td>${esc(panchang.paksha || '—')}</td></tr>
      </tbody>
    </table>
    <p class="note">Computed for the birth place and date from the Sun's and Moon's longitudes at sunrise, not looked up in an almanac. Where a tithi or nakshatra spans two sunrises, the one current at sunrise is the one named — that is the classical rule, and it is why printed almanacs occasionally differ by a day.</p>` : '';

    /* ---------------- Vargas ---------------- */
    const vargaRows = vargas ? Object.values(vargas.VARGAS).map(v => {
      const vc = vargas.vargaChart(chart, v.key);
      return `<tr><td>${v.key}</td><td>${esc(v.deva)} ${esc(v.label)}</td><td>${esc(vc.ascendantSignName)}</td></tr>`;
    }).join('') : '';

    /* ---------------- Ashtakavarga ---------------- */
    const savRows = ashtakavarga ? ashtakavarga.houses.map(h =>
      `<tr><td>${h.house}</td><td>${h.signShort}</td><td>${h.points}</td><td>${h.band}</td></tr>`).join('') : '';

    /* ---------------- Shadbala ---------------- */
    const shadBody = shadbala ? `
    <h2>षड्बल · Shadbala (virupas, 60 = 1 rupa)</h2>
    <table>
      <thead><tr><th>Graha</th><th>Sthana</th><th>Dig</th><th>Kala</th><th>Cheshta</th><th>Naisargika</th><th>Drik</th><th>Total</th><th>Rupas</th><th>vs minimum</th></tr></thead>
      <tbody>${shadbala.planets.map(p => `<tr>
        <td>${esc(p.name)}</td><td>${p.components.sthana.total.toFixed(1)}</td><td>${p.components.dig.toFixed(1)}</td>
        <td>${p.components.kala.total.toFixed(1)}</td><td>${p.components.cheshta.toFixed(1)}</td>
        <td>${p.components.naisargika.toFixed(1)}</td><td>${p.components.drik.toFixed(1)}</td>
        <td><strong>${p.total.toFixed(1)}</strong></td><td>${p.rupas.toFixed(2)}</td>
        <td>${p.ratio.toFixed(2)}× (min ${p.requiredRupas.toFixed(2)})</td></tr>`).join('')}</tbody>
    </table>
    <p class="note">Strongest by ratio: ${esc(shadbala.strongest.name)}. ${esc(shadbala.belowMinimum.length
      ? shadbala.belowMinimum.join(', ') + ' sit below the classical minimum.'
      : 'Every graha clears its classical minimum.')} Cheshta for the Sun and Moon is shown inside Kala Bala (BPHS 27.18) rather than counted twice. Hash ${esc(shadbala.determinismHash)}.</p>` : '';

    /* ---------------- Vimshopaka ---------------- */
    const vimBody = vimshopaka ? `
    <h2>विंशोपक बल · Vimshopaka Bala (out of 20)</h2>
    <table>
      <thead><tr><th>Graha</th><th>Shadvarga</th><th>Saptavarga</th><th>Dashavarga</th><th>Shodashavarga</th><th>Grade</th></tr></thead>
      <tbody>${vimshopaka.planets.map(p => `<tr>
        <td>${esc(p.name)}</td><td>${p.schemes.shadvarga.score.toFixed(2)}</td><td>${p.schemes.saptavarga.score.toFixed(2)}</td>
        <td>${p.schemes.dashavarga.score.toFixed(2)}</td><td>${p.schemes.shodashavarga.score.toFixed(2)}</td>
        <td>${esc(p.schemes.shodashavarga.grade.label)}</td></tr>`).join('')}</tbody>
    </table>
    <p class="note">Ranked by the sixteen-chart scheme, strongest first: ${esc(vimshopaka.ranked.map(p => p.name).join(' › '))}. Above 15 of 20 a graha delivers fully; below 5 it cannot deliver at all. Hash ${esc(vimshopaka.determinismHash)}.</p>` : '';

    /* ---------------- KP ---------------- */
    const deg = x => `${String(Math.floor(x)).padStart(2, '0')}°${String(Math.floor((x % 1) * 60)).padStart(2, '0')}′`;
    const kpBody = kp ? `
    <h2>केपी · KP sub-lords and Placidus cusps</h2>
    <table class="tight">
      <thead><tr><th>Cusp</th><th>Sign · degree</th><th>Star</th><th>Sub</th><th>Sub-sub</th></tr></thead>
      <tbody>${kp.cusps.map(c => `<tr><td>${c.house}</td><td>${esc(c.signName)} ${deg(c.degreeInSign)}</td>
        <td>${esc(c.starLord)}</td><td><strong>${esc(c.subLord)}</strong></td><td>${esc(c.subSubLord)}</td></tr>`).join('')}</tbody>
    </table>
    <table class="tight">
      <thead><tr><th>Graha</th><th>Bhava</th><th>Position</th><th>Star</th><th>Sub</th><th>Sub-sub</th></tr></thead>
      <tbody>${kp.planets.map(p => `<tr><td>${esc(p.name)}${p.retrograde ? ' ℞' : ''}</td><td>${p.house}</td>
        <td>${esc(p.signName)} ${deg(p.degreeInSign)}</td><td>${esc(p.starLord)}</td>
        <td><strong>${esc(p.subLord)}</strong></td><td>${esc(p.subSubLord)}</td></tr>`).join('')}</tbody>
    </table>
    <h2 style="margin-top:14px">कारक · Significators, houses 1–12</h2>
    <table class="tight">
      <thead><tr><th>House</th><th>Sign</th><th>B occupants</th><th>A in their stars</th><th>D owners</th><th>C in owners' stars</th></tr></thead>
      <tbody>${kp.significators.map(s => `<tr><td>${s.house}</td><td>${esc(s.signName)}</td>
        <td>${esc(s.B.join(' ') || '—')}</td><td>${esc(s.A.join(' ') || '—')}</td>
        <td>${esc(s.D.join(' ') || '—')}</td><td>${esc(s.C.join(' ') || '—')}</td></tr>`).join('')}</tbody>
    </table>
    <p class="note">The sub-lord is the Vimshottari 120-year proportion applied inside the nakshatra and again inside the sub. Cusps are Placidus, so a graha can sit in a different house here than in the whole-sign chart on page 3 — that is the difference between the two house systems, not an error. ${esc(kp.placidus.ok ? '' : kp.placidus.note)} Ruling planets at the time of export: ${esc(kp.ruling.set.join(' · '))}.</p>` : '';

    /* ---------------- Dashas ---------------- */
    const dashaLayers = dasha ? (dasha.chain || (dasha.vimsottari && dasha.vimsottari.chain) || []) : [];
    const dashaRows = dashaLayers.length ? dashaLayers.map(c =>
      `<tr><td>${esc(c.deva)} ${esc(c.level)}</td><td>${esc(c.lord)}</td><td>${iso(c.end)}</td></tr>`).join('') : '';
    const majorRows = dasha && dasha.major ? dasha.major.slice(0, 10).map(m =>
      `<tr><td>${esc(m.lord)}</td><td>${iso(m.start)}</td><td>${iso(m.end)}</td></tr>`).join('') : '';
    const uduBody = udu ? `
      <h2 style="margin-top:16px">उडु दशा · Conditional nakshatra dashas</h2>
      ${['ashtottari', 'shodashottari'].map(key => {
        const d = udu[key];
        if (!d) return '';
        return `<h3>${esc(d.label)} <span class="tag">${d.total} years</span> <span class="tag">${esc(d.verdict.label)}</span></h3>
        <table class="tight"><tbody>${d.tests.map(t => `<tr><td>${t.met ? '✓' : '✗'}</td><td>${esc(t.label)}</td><td class="muted">${esc(t.detail)}</td></tr>`).join('')}</tbody></table>
        ${d.startLord ? `<p class="note">Opens with ${esc(d.startLord)} — ${d.balanceYears.toFixed(2)} years left at birth. ${esc(d.note)}</p>` : `<p class="note">${esc(d.note)}</p>`}`;
      }).join('')}` : '';
    const yoginiRows = yogini && yogini.periods ? yogini.periods.map(y =>
      `<tr><td>${esc(y.deva)} ${esc(y.name)}</td><td>${iso(y.start)}</td><td>${iso(y.end)}</td></tr>`).join('') : '';

    const dashaBody = `
    <h2>विंशोत्तरी दशा · Vimshottari</h2>
    <table class="tight">
      <thead><tr><th>Level</th><th>Lord</th><th>Until</th></tr></thead>
      <tbody>${dashaRows || '<tr><td colspan="3">—</td></tr>'}</tbody>
    </table>
    ${majorRows ? `<h3>Mahadasha sequence</h3><table class="tight"><thead><tr><th>Lord</th><th>From</th><th>To</th></tr></thead><tbody>${majorRows}</tbody></table>` : ''}
    ${yoginiRows ? `<h3>योगिनी दशा · Yogini</h3><table class="tight"><thead><tr><th>Yogini</th><th>From</th><th>To</th></tr></thead><tbody>${yoginiRows}</tbody></table>` : ''}
    ${uduBody}`;

    /* ---------------- Yogas ---------------- */
    // A printed yoga is one claim, but an unsettled birth time makes it a set of
    // them — the page says how many of the admitted Lagnas actually form it.
    const yogaItems = yogas ? yogas.all.map(y =>
      `<li><strong>${esc(y.name)}</strong> <span class="tag">${esc(y.kind)}</span>`
      + (y.provisional ? ` <span class="tag">uncertain · ${y.holdsIn}/${y.ofLagnas} Lagnas</span>` : '')
      + `<br>${esc(y.facts)}`
      + (y.absentFromShownChart ? '<br>Not formed by the chart as drawn; some Lagnas the birth time allows do form it.' : '')
      + `<br><em>${esc(y.source)}</em></li>`).join('') : '';
    const yogaWindowNote = yogas && yogas.windowed ? `<p class="note">${esc(yogas.lagnaNote)}</p>` : '';

    /* ---------------- The argued reading ---------------- */
    // A printed reading is the four strongest rules. This page prints the rest
    // of the ledger, including every rule that argues the other way, and the
    // measured answer to "would this survive a wrong birth minute?". A document
    // that only carries the supporting evidence is a brochure, not a receipt.
    const argItem = r => '<li><strong>' + esc(r.id) + '</strong> ' + esc(r.title)
      + ' <span class="tag">' + (r.side === 'against' ? '−' : '+') + r.weight + '</span><br>'
      + esc(r.statement) + '<br><em>' + esc(r.fact) + '</em></li>';
    const argFor = argument && argument.support.length
      ? argument.support.map(argItem).join('')
      : '<li>No rule supports this reading.</li>';
    const argAgainst = argument && argument.oppose.length
      ? argument.oppose.map(argItem).join('')
      : '<li>No rule in the engine argues the other way — a fact about the engine’s coverage, not proof that the chart agrees.</li>';
    const argumentBody = argument && !argument.empty ? `
    <h2>दोनों पक्ष · The argued reading — ${esc(argument.topicLabel)}</h2>
    <table class="tight">
      <tbody>
        <tr><th>Verdict as printed</th><td>${esc(argument.verdict)} · confidence ${esc(argument.confidence)}</td></tr>
        <tr><th>Weighed ledger</th><td>${esc(argument.ledgerVerdict)} — ${argument.support.length} rule${argument.support.length === 1 ? '' : 's'} for (${argument.forWeight}), ${argument.oppose.length} against (${argument.againstWeight})${argument.tension ? ', which disagrees with the printed verdict above' : ''}</td></tr>
        <tr><th>Survives the birth minute?</th><td>${esc(argument.fragility.line)}</td></tr>
        <tr><th>Ledger hash</th><td><code>${esc(argument.determinismHash)}</code></td></tr>
      </tbody>
    </table>
    <h3>For</h3>
    <ul>${argFor}</ul>
    <h3>Against</h3>
    <ul>${argAgainst}</ul>
    <p class="note">${esc(argument.note)}${argument.context.length ? ' ' + esc(argument.contextLine) : ''}</p>` : '';

    /* ---------------- Transits ---------------- */
    const gocharBody = gochar ? `
    <h2>गोचर · Transits today</h2>
    <table class="tight">
      <thead><tr><th>Graha</th><th>Sign</th><th>Degree</th><th>From lagna</th><th>From Moon</th><th>℞</th></tr></thead>
      <tbody>${gochar.rows.map(r => `<tr><td>${esc(r.graha)}</td><td>${esc(r.signName)}</td>
        <td>${r.degreeInSign.toFixed(2)}°</td><td>${r.houseFromLagna}</td><td>${r.houseFromMoon}</td>
        <td>${r.retrograde ? '℞' : ''}</td></tr>`).join('')}</tbody>
    </table>
    <p class="note">${esc(gochar.sadeSati.note)} ${esc(gochar.note || '')}</p>` : '';

    /* ---------------- Sensitivity ---------------- */
    const sensBody = sensitivity ? `
    <h2>जन्म समय संवेदनशीलता · Birth-time sensitivity</h2>
    <p>${esc(sensitivity.verdict)} The Lagna changes sign within ${sensitivity.lagnaBoundaryMinutes === null
      ? '±12 hours' : Math.abs(sensitivity.lagnaBoundaryMinutes) + ' minutes'} of the stated time.</p>
    <p class="note">If the birth time is uncertain, read the Moon-based and dasha-based sections as the durable parts of this chart and treat the house-based ones as provisional. This page tells you which is which instead of printing both with the same confidence.</p>` : '';

    /* ---------------- Provenance ---------------- */
    const provenanceBody = `
    <h2>How every number here was produced</h2>
    <table class="tight">
      <tbody>
        <tr><th>Positions</th><td>VSOP87D for the planets, ELP-2000/82 for the Moon, IAU 1980 nutation, apparent sidereal time for the ascendant</td></tr>
        <tr><th>Ayanamsa</th><td>${esc(chart.ayanamsaSystem)} — ${chart.ayanamsa.toFixed(4)}° at birth</td></tr>
        <tr><th>Houses</th><td>Whole sign for the kundli and the vargas; Placidus for the KP cusps, computed from the semi-arc definition</td></tr>
        <tr><th>Tropical / sidereal</th><td>Everything sidereal, converted once from the tropical longitude; the ayanamsa is printed, never hidden</td></tr>
        <tr><th>Tables</th><td>Ashtakavarga bindu tables, Vimshopaka weights and dasha proportions follow BPHS (Sharma/Santhanam); disputed readings are named in the notes above</td></tr>
        <tr><th>Determinism</th><td>Same birth data → same page, byte for byte apart from the export date. Document hash <code>${hash(JSON.stringify({
          n: profile.name, b: profile.birthDateTime, p: profile.place, a: chart.ayanamsa, asc: chart.ascendant
        }))}</code></td></tr>
        <tr><th>Network</th><td>None. This file has no scripts, no fonts, no trackers and no external links — it opens correctly in a browser with the connection switched off</td></tr>
      </tbody>
    </table>
    <h2 style="margin-top:16px">What this document is not</h2>
    <ul>
      <li><strong>Not a prediction.</strong> Jyotisha is an interpretive tradition. What is reproduced here is the arithmetic — where the grahas were, what the texts say follows, and which reading was used. Whether that describes a life is a judgement the tradition makes and this app does not.</li>
      <li><strong>Not medical, legal or financial advice.</strong> No page here should replace a doctor, a lawyer or an accountant.</li>
      <li><strong>Not complete.</strong> Nothing that sells a remedy, a gemstone, a puja or a "report" is included, because that is the part of this industry that costs people money for nothing.</li>
    </ul>
    <p class="note">Printed free, with no watermark and no unlock step. Every number on these pages can be re-derived from the birth data alone.</p>`;

    /* ---------------- assemble ---------------- */
    const sections = [
      { title: 'Kundli · D1', body: d1Body },
      { title: 'Panchang at birth', body: panchangBody },
      { title: 'Divisional charts · षोडशवर्ग', body: vargaRows ? `<h2>षोडशवर्ग · Divisional charts</h2>
        <table><thead><tr><th>Varga</th><th>Division</th><th>Lagna</th></tr></thead><tbody>${vargaRows}</tbody></table>
        <p class="note">D5, D6, D8 and D11 are deliberately absent: the sources genuinely disagree about their construction, and a wrong division is worse than no division. The app says which vargas it will not fake.</p>` : '' },
      { title: 'Ashtakavarga · अष्टकवर्ग', body: savRows ? `<h2>अष्टकवर्ग · Sarvashtakavarga</h2>
        <table><thead><tr><th>House</th><th>Sign</th><th>Bindus</th><th>Band</th></tr></thead><tbody>${savRows}</tbody></table>
        <p class="note">Total ${ashtakavarga.total} bindus (classical total). Rahu and Ketu have no classical ashtakavarga and are excluded rather than invented.</p>` : '' },
      { title: 'Shadbala · षड्बल', body: shadBody },
      { title: 'Vimshopaka Bala · विंशोपक', body: vimBody },
      { title: 'KP · sub-lords and cusps', body: kpBody },
      { title: 'Dashas · दशा', body: dashaBody },
      { title: 'Yogas & doshas · योग एवं दोष', body: yogaItems ? `<h2>योग एवं दोष · Yogas &amp; doshas</h2>${yogaWindowNote}<ul>${yogaItems}</ul>` : '' },
      { title: 'The argued reading · दोनों पक्ष', body: argumentBody },
      { title: 'Transits · गोचर', body: gocharBody },
      { title: 'Birth-time sensitivity', body: sensBody },
      { title: 'Provenance', body: provenanceBody }
    ].filter(s => s.body);

    const cover = `<section class="page cover">
  <div class="seal">ॐ</div>
  <h1>${esc(profile.name)}</h1>
  <div class="sub">जन्म कुंडली · birth chart</div>
  <div class="when">${esc((profile.birthDateTime || '').replace('T', ' '))} · ${esc(profile.place)}</div>
  <div class="latlon">${Number(profile.latitude).toFixed(4)}°, ${Number(profile.longitude).toFixed(4)}° · UTC${(profile.utcOffsetMinutes >= 0 ? '+' : '−')}${String(Math.floor(Math.abs(profile.utcOffsetMinutes) / 60)).padStart(2, '0')}:${String(Math.abs(profile.utcOffsetMinutes) % 60).padStart(2, '0')}</div>
  <div class="cover-chart">${northChart(chart)}</div>
  <table class="meta">
    <tr><th>Lagna</th><td>${esc(chart.ascendantSignName)} ${chart.ascendantDegreeInSign.toFixed(2)}°</td>
        <th>Moon</th><td>${esc(chart.byName.Moon.signName)} · ${esc(chart.moonNakshatra.name)} ${chart.moonNakshatra.pada}</td></tr>
    <tr><th>Lagna lord</th><td>${esc(chart.lagnaLord)}</td>
        <th>Birth-time confidence</th><td>${esc(profile.birthTimeCertainty || 'Exact')}</td></tr>
    <tr><th>Ayanamsa</th><td>${esc(chart.ayanamsaSystem)} ${chart.ayanamsa.toFixed(4)}°</td>
        <th>Houses</th><td>Whole sign · Placidus for KP</td></tr>
  </table>
  <footer class="pn"><span>Free and complete — no watermark, no unlock, no account, no ads</span><span>1</span></footer>
</section>`;

    const contents = `<section class="page">
  <header class="run"><span>Contents</span><span>${esc(who)}</span></header>
  <h2>What is in this document</h2>
  <ol class="toc">
    ${sections.map((s, i) => `<li><span>${esc(s.title)}</span><span>${i + 3}</span></li>`).join('')}
  </ol>
  <h2 style="margin-top:18px">How to read it</h2>
  <p>Each page stands alone, so a page can be handed to someone without the rest. Numbers that cannot be re-derived are not printed, and every table names the text it follows. Where the tradition disagrees with itself — the Ascendant boundary, Ashtottari eligibility, the Vimshopaka weights, Rahu's ownership — the page says which reading was used instead of silently choosing one.</p>
  <p class="note">Print at A4 with default margins. "Save as PDF" in the print dialog is the PDF export; nothing here needs a server.</p>
  <footer class="pn"><span>Satya · free, offline, no watermark</span><span>2</span></footer>
</section>`;

    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Satya kundli — ${esc(profile.name)} — ${esc((profile.birthDateTime || '').slice(0, 10))}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Satya">
<style>
  @page { size: A4; margin: 13mm 13mm 12mm; }
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 0; background: #EDE3D1; color: #2A0B12;
         font-family: Georgia, "Noto Serif", "Times New Roman", serif; font-size: 12px; line-height: 1.5; }
  .page { background: #FBF6EA; width: 210mm; min-height: 297mm; padding: 13mm 13mm 12mm;
          margin: 0 auto 6mm; display: flex; flex-direction: column; break-after: page; position: relative; }
  .page:last-child { break-after: auto; }
  .page > h2:first-of-type { margin-top: 6px; }
  .run { display: flex; justify-content: space-between; font-size: 9px; letter-spacing: 1.4px;
         text-transform: uppercase; color: #A9761F; border-bottom: 1px solid rgba(169,118,31,.4);
         padding-bottom: 5px; margin-bottom: 12px; }
  .pn { margin-top: auto; display: flex; justify-content: space-between; align-items: baseline;
        border-top: 1px solid rgba(140,45,34,.28); padding-top: 6px; font-size: 9px; color: #6B5340; }
  .pn span:last-child { font-size: 11px; color: #8C2D22; }
  h1 { font-size: 26px; margin: 0 0 2px; letter-spacing: .3px; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #8C2D22;
       margin: 16px 0 7px; border-bottom: 1px solid rgba(140,45,34,.35); padding-bottom: 4px; break-after: avoid; }
  h3 { font-size: 11.5px; margin: 12px 0 5px; color: #3A1608; break-after: avoid; }
  p { margin: 7px 0; }
  .muted { color: #6B5340; }
  .note { font-size: 10px; color: #6B5340; margin-top: 8px; }
  .cap { font-size: 9px; color: #6B5340; text-align: center; margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-top: 4px; }
  table.tight { font-size: 10px; }
  th, td { text-align: left; padding: 3px 5px; border-bottom: 1px solid rgba(58,22,8,.12); vertical-align: top; }
  th { font-size: 8.5px; text-transform: uppercase; letter-spacing: .9px; color: #8C2D22; }
  tr { break-inside: avoid; }
  .cols { display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
  .cols > div { flex: 1 1 240px; }
  .chart svg { width: 100%; height: auto; }
  ul { margin: 4px 0 0; padding-left: 17px; }
  li { margin-bottom: 6px; break-inside: avoid; }
  .tag { font-size: 8.5px; text-transform: uppercase; letter-spacing: .9px; border: 1px solid #A9761F;
         border-radius: 8px; padding: 1px 5px; color: #A9761F; }
  .toc { list-style: none; padding: 0; margin: 0; }
  .toc li { display: flex; justify-content: space-between; border-bottom: 1px dotted rgba(58,22,8,.25);
            padding: 5px 0; margin: 0; }
  .toc li span:last-child { color: #8C2D22; }
  .cover { align-items: center; text-align: center; justify-content: flex-start; }
  .cover .seal { font-size: 34px; color: #A9761F; margin: 10mm 0 2mm; }
  .cover .sub { font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #8C2D22; }
  .cover .when { margin-top: 8px; font-size: 13px; }
  .cover .latlon { font-size: 10px; color: #6B5340; }
  .cover-chart { width: 108mm; margin: 8mm auto 4mm; }
  .cover-chart svg { width: 100%; height: auto; }
  .cover .meta { width: 100%; text-align: left; margin-top: 2mm; }
  .cover .meta th { width: 18%; }
  @media print {
    body { background: #fff; }
    .page { margin: 0; min-height: auto; background: #fff; padding: 0; width: auto; }
    .cover { min-height: 250mm; display: flex; }
  }
</style></head>
<body>
${cover}
${contents}
${sections.map((s, i) => page(i + 3, s.title, s.body, { who })).join('\n')}
</body></html>`;
  }

  return { kundliDocument, northChart, southChart, esc, hash };
});
