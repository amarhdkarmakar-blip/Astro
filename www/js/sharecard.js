/* Satya · कुंडली कार्ड · the shareable kundli card, drawn from the real chart (UMD, pure)
 *
 * Incumbents spread because their kundli screenshots are pretty. Satya could
 * never be shared that way — the chart is parchment-and-diamond by design, and
 * a screenshot of it says nothing. This module renders the same computed facts
 * as one designed portrait card (1080 × 1350, the size feeds actually show):
 * Lagna / Moon / Sun tiles, all nine grahas with sign, degree, house and
 * dignity, the running dasha, and the receipt hash — so a shared card carries
 * its own proof and anyone can re-derive it from the same birth details.
 * The card is an SVG string (pure, testable); the app rasterises it to PNG
 * for download, exactly as it already does for chart images.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaShareCard = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEVA = {
    Sun: 'सूर्य', Moon: 'चंद्र', Mars: 'मंगल', Mercury: 'बुध',
    Jupiter: 'गुरु', Venus: 'शुक्र', Saturn: 'शनि', Rahu: 'राहु', Ketu: 'केतु'
  };
  const ORDER = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch]));
  const clip = (s, n) => { const v = String(s || ''); return v.length > n ? v.slice(0, n - 1) + '…' : v; };

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  /** Receipt hash over rounded positions — the same chart always hashes alike. */
  function chartHash(chart) {
    return hash(JSON.stringify({
      asc: Math.round(chart.ascendant * 1e5),
      p: ORDER.map(g => { const pl = chart.byName[g]; return pl ? Math.round(pl.longitude * 1e5) : 0; }),
      ay: chart.ayanamsaSystem || ''
    }));
  }

  const DIGNITY_SHORT = { 'Exalted': 'Exalted', 'Own sign': 'Own sign', 'Debilitated': 'Debilitated', 'Neutral': 'Neutral' };

  /**
   * @param {object} chart   buildChart output
   * @param {object} extras  {name, place, birthLine, dashaPath, dashaTo, strongest, ayanamsa}
   */
  function cardSvg(chart, extras) {
    if (!chart || !chart.byName || !chart.byName.Moon) throw new Error('Share card needs a built chart');
    const ex = extras || {};
    const W = 1080, H = 1350;
    const moon = chart.byName.Moon;
    const nak = chart.moonNakshatra || moon.nakshatra || {};
    const receipt = ex.receiptHash || chartHash(chart);
    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Satya kundli card for ${esc(ex.name || 'native')}">`);
    parts.push(`<defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0%" stop-color="#3A1119"/><stop offset="55%" stop-color="#240A10"/><stop offset="100%" stop-color="#17060A"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="18%"><stop offset="0%" stop-color="#F6CE78" stop-opacity=".28"/><stop offset="100%" stop-color="#F6CE78" stop-opacity="0"/></radialGradient>
    </defs>`);
    parts.push(`<rect width="${W}" height="${H}" fill="url(#bg)"/>`);
    parts.push(`<rect width="${W}" height="${H}" fill="url(#glow)"/>`);
    // mandala echo: temple-card rings, top right
    for (let i = 0; i < 5; i++) {
      parts.push(`<circle cx="960" cy="130" r="${52 + i * 34}" fill="none" stroke="#E4B04A" stroke-opacity="${0.4 - i * 0.06}" stroke-width="1.4"/>`);
    }
    parts.push(`<rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="#E4B04A" stroke-opacity=".75" stroke-width="2.5"/>`);
    parts.push(`<rect x="48" y="48" width="${W - 96}" height="${H - 96}" fill="none" stroke="#E4B04A" stroke-opacity=".3" stroke-width="1"/>`);

    // masthead
    parts.push(`<circle cx="140" cy="138" r="44" fill="#E4B04A"/>`);
    parts.push(`<text x="140" y="157" text-anchor="middle" font-size="46" fill="#2A0B12" font-family="serif">ॐ</text>`);
    parts.push(`<text x="208" y="124" font-size="30" letter-spacing="10" fill="#F6CE78" font-family="sans-serif" font-weight="700">SATYA</text>`);
    parts.push(`<text x="210" y="158" font-size="19" fill="#C9A98F" font-family="sans-serif">कुंडली जो अपने प्रमाण रखती है</text>`);
    parts.push(`<text x="${W - 76}" y="122" text-anchor="end" font-size="17" letter-spacing="3" fill="#C9A98F" font-family="sans-serif">जन्म कुंडली · NATAL CHART</text>`);

    // name block
    parts.push(`<text x="76" y="252" font-size="64" font-weight="700" fill="#F7EBDA" font-family="serif">${esc(clip(ex.name || '—', 26))}</text>`);
    parts.push(`<text x="78" y="300" font-size="25" fill="#E4B04A" font-family="sans-serif">${esc(clip(ex.birthLine || '', 64))}</text>`);
    parts.push(`<text x="78" y="338" font-size="20" fill="#C9A98F" font-family="sans-serif">${esc(clip(ex.place || '', 64))}</text>`);
    parts.push(`<line x1="76" y1="372" x2="${W - 76}" y2="372" stroke="#E4B04A" stroke-opacity=".5" stroke-width="1.4"/>`);

    // four tiles: Lagna / Moon / Sun / (running dasha or nakshatra lord)
    const tiles = [
      ['लग्न · LAGNA', `${chart.ascendantSignName} ${chart.ascendantDegreeInSign.toFixed(1)}°`, `Lord ${chart.lagnaLord}`],
      ['राशि · MOON', `${moon.signName}`, `${nak.name || '—'} · pada ${nak.pada || '—'}`],
      ['सूर्य · SUN', `${chart.byName.Sun ? chart.byName.Sun.signName : '—'}`, chart.byName.Sun ? chart.byName.Sun.formattedDegree : ''],
      ['दशा · RUNNING', clip(ex.dashaPath || '—', 22), ex.dashaTo ? `to ${ex.dashaTo}` : 'Vimshottari']
    ];
    const tw = (W - 152 - 24) / 2, th = 128, ty = 402;
    tiles.forEach((t, i) => {
      const x = 76 + (i % 2) * (tw + 24), y = ty + Math.floor(i / 2) * (th + 22);
      parts.push(`<rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="14" fill="#F3E3C3" fill-opacity=".07" stroke="#E4B04A" stroke-opacity=".45"/>`);
      parts.push(`<text x="${x + 26}" y="${y + 38}" font-size="17" letter-spacing="2.5" fill="#C9A98F" font-family="sans-serif">${esc(t[0])}</text>`);
      parts.push(`<text x="${x + 26}" y="${y + 80}" font-size="33" font-weight="700" fill="#F7EBDA" font-family="serif">${esc(clip(t[1], 26))}</text>`);
      parts.push(`<text x="${x + 26}" y="${y + 108}" font-size="18" fill="#E4B04A" font-family="sans-serif">${esc(clip(t[2], 34))}</text>`);
    });

    // graha table
    let y = ty + 2 * th + 70;
    parts.push(`<text x="76" y="${y - 18}" font-size="17" letter-spacing="3" fill="#C9A98F" font-family="sans-serif">NAVAGRAHA · GRAHA POSITIONS (${esc(ex.ayanamsa || chart.ayanamsaSystem || 'Lahiri')})</text>`);
    parts.push(`<line x1="76" y1="${y}" x2="${W - 76}" y2="${y}" stroke="#E4B04A" stroke-opacity=".5"/>`);
    ORDER.forEach(g => {
      const pl = chart.byName[g];
      if (!pl) return;
      y += 40;
      const retro = pl.retrograde ? ' ℞' : '';
      const high = (pl.dignity === 'Exalted' || pl.dignity === 'Own sign');
      parts.push(`<text x="76" y="${y}" font-size="23" fill="#F7EBDA" font-family="serif" font-weight="700">${esc(DEVA[g] || g)} <tspan fill="#C9A98F" font-size="19" font-weight="400">${esc(g)}${retro}</tspan></text>`);
      parts.push(`<text x="${W / 2 - 60}" y="${y}" font-size="22" fill="#F7EBDA" font-family="sans-serif">${esc(pl.signName)} ${esc(pl.formattedDegree)}${retro}</text>`);
      parts.push(`<text x="${W - 76}" y="${y}" text-anchor="end" font-size="20" fill="${high ? '#F6CE78' : '#C9A98F'}" font-family="sans-serif">H${pl.house} · ${esc(DIGNITY_SHORT[pl.dignity] || pl.dignity || '')}</text>`);
    });

    // footer: receipt
    const fy = H - 128;
    parts.push(`<line x1="76" y1="${fy - 26}" x2="${W - 76}" y2="${fy - 26}" stroke="#E4B04A" stroke-opacity=".5"/>`);
    const mid = [
      ex.strongest ? `Strongest by Shadbala: ${ex.strongest}` : '',
      `Computed on-device · VSOP87 + ELP-2000 · whole-sign houses`
    ].filter(Boolean).join('   ·   ');
    parts.push(`<text x="76" y="${fy + 8}" font-size="19" fill="#C9A98F" font-family="sans-serif">${esc(clip(mid, 92))}</text>`);
    parts.push(`<text x="76" y="${fy + 42}" font-size="19" fill="#C9A98F" font-family="sans-serif">Receipt <tspan fill="#F6CE78" font-family="monospace">#${esc(receipt)}</tspan> — same birth details, same chart, every time. No ads · no meter · no remedies sold.</text>`);
    parts.push(`</svg>`);
    return parts.join('');
  }

  return { cardSvg, chartHash, ORDER, DEVA };
});
