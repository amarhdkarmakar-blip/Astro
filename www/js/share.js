/* Satya · share — shareable receipt images (UMD, no dependencies)
 *
 * Every other astrology app exports a paragraph of prose, usually a screenshot of
 * a meter running. Satya exports what it actually produces: a *receipt* — the
 * same computed facts the screen shows, plus the hash (or the ledger reference)
 * that lets anyone recompute and check it. The image is drawn on a canvas, on
 * device, and shared through the system share sheet where available; where it
 * is not, it is downloaded as a PNG. Nothing leaves the device except what the
 * user chooses to share.
 *
 * The drawing code is honest about its medium: canvas text uses the system's
 * serif stack, and no claim appears on the card that was not computed.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaShare = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  /* ------------------------------------------------------------ models
     A receipt model is plain data: no DOM, no canvas, fully testable. */

  function spokenDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return String(iso || '');
    const d = Number(m[3]);
    const suffix = (d % 10 === 1 && d !== 11) ? 'st' : (d % 10 === 2 && d !== 12) ? 'nd'
      : (d % 10 === 3 && d !== 13) ? 'rd' : 'th';
    return `${d}${suffix} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  }

  /** Receipt model for the Today screen: what the sky holds, at this place. */
  function todayReceipt(t, profile) {
    if (!t) return null;
    const p = t.panchang || {};
    const ayanamsa = (profile && profile.ayanamsa) || 'Lahiri';
    const rows = [];
    if (p.tithi) rows.push(['Tithi', String(p.tithi)]);
    if (p.nakshatra) rows.push(['Nakshatra', String(p.nakshatra) + (p.nakshatraLord ? ' · ' + p.nakshatraLord : '')]);
    if (p.yoga && p.yoga.name) rows.push(['Yoga', String(p.yoga.name)]);
    if (p.karana && p.karana.name) rows.push(['Karana', String(p.karana.name)]);
    if (p.sunrise) rows.push(['Sunrise / Sunset', `${p.sunrise} / ${p.sunset}`]);
    if (p.rahuKaal) rows.push(['Rahu Kaal', String(p.rahuKaal)]);
    if (t.moon && t.moon.signName) rows.push(['Moon in', String(t.moon.signName)]);
    if (t.natal && t.natal.moonSignName) rows.push(['Your Moon sign', String(t.natal.moonSignName)]);
    if (Array.isArray(t.changed) && t.changed.length) {
      rows.push(['Changed since yesterday', t.changed.map(c =>
        `${c.graha}${c.movedSign ? ` → ${c.signName}` : ''}${c.flipped ? (c.retrograde ? ' ℞' : ' direct') : ''}`).join(', ')]);
    } else {
      rows.push(['Changed since yesterday', 'Nothing — most days are like this']);
    }
    return {
      kicker: 'Today at a glance',
      title: String(t.place || 'This place'),
      subtitle: `${WEEKDAYS[t.weekday] || ''}, ${spokenDate(t.date)} · ${ayanamsa} ayanamsa`.replace(/^, /, ''),
      rows,
      block: null,
      refLabel: 'Determinism hash',
      refValue: String(t.determinismHash || ''),
      seal: null,
      foot: 'Computed from the sky at this place. Not a forecast — the traditional tables, measured, never guessed.'
    };
  }

  /** Receipt model for one ledger entry — the accountability product itself. */
  function claimReceipt(entry) {
    if (!entry) return null;
    const status = entry.status || 'pending';
    const seal = status === 'confirmed' ? 'Confirmed' : status === 'not_happened' ? 'Refuted' : 'Pending';
    const evidence = Array.isArray(entry.evidence) && entry.evidence[0] ? entry.evidence[0] : null;
    const rows = [];
    if (entry.question) rows.push(['Asked', String(entry.question)]);
    if (entry.topic) rows.push(['Topic', String(entry.topic)]);
    rows.push(['Logged', String((entry.createdAt || '').slice(0, 10) || '—')]);
    if (entry.window) rows.push(['Checkable window', `${entry.window.start} → ${entry.window.end}`]);
    if (entry.checkDate) rows.push(['Check on', String(entry.checkDate)]);
    if (entry.criterion) rows.push(['Test defined', String(entry.criterion).slice(0, 140)]);
    if (entry.confidence) rows.push(['Confidence', String(entry.confidence)]);
    if (evidence && evidence.ruleId) rows.push(['Classical rule', String(evidence.ruleId)]);
    if (entry.resolutionNote) rows.push(['What happened', String(entry.resolutionNote)]);
    return {
      kicker: status === 'pending' ? 'Prediction, on the record' : 'Prediction, sealed',
      title: status === 'pending' ? 'Awaiting its window' : (status === 'confirmed' ? 'It happened' : "It didn't"),
      subtitle: `Logged ${spokenDate(String((entry.createdAt || '').slice(0, 10)))}${entry.window ? ` · window ${entry.window.start} → ${entry.window.end}` : ''}`,
      rows,
      block: String(entry.statement || ''),
      refLabel: 'Ledger reference',
      refValue: String(entry.id || ''),
      seal,
      foot: 'A claim kept until reality answers it — then marked openly on this device. Falsifiable by design.'
    };
  }

  /**
   * A question-and-answer receipt: the question, how it was read, the window,
   * the claims and the determinism hash — the answer as evidence, not prose.
   */
  function readingReceipt(reading) {
    if (!reading) return null;
    const rows = [];
    if (reading.parsed) rows.push(['We read your question', String(reading.parsed.summary)]);
    if (reading.dasha) rows.push(['Running dasha', `${reading.dasha.maha}–${reading.dasha.antara}`]);
    if (reading.window) rows.push(['Checkable window', `${reading.window.start} → ${reading.window.end}`]);
    if (reading.claims) rows.push(['Rule-cited claims', String(reading.claims.length)]);
    const block = [reading.summary, '']
      .concat((reading.claims || []).map((c, i) => `${i + 1}. ${c.statement}`))
      .join('\n');
    return {
      kicker: 'A question, answered on the record',
      title: reading.topicLabel || 'Your chart reading',
      subtitle: reading.question ? `“${reading.question}”` : '',
      rows,
      block,
      refLabel: 'Determinism hash',
      refValue: String(reading.determinismHash || ''),
      seal: reading.parsed ? String(reading.parsed.confidence) : '',
      foot: 'Same question + chart → same answer, every run. No AI, no meter, no remedies.'
    };
  }

  /** Wrap `text` into lines no wider than `maxWidth`, measuring with `measure`. */
  function wrapText(text, maxWidth, measure) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const attempt = line ? line + ' ' + word : word;
      if (line && measure(attempt) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = attempt;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  /** The same card as plain text — the share caption and the clipboard fallback. */
  function modelToText(model) {
    if (!model) return '';
    const out = ['SATYA — Astrology that keeps its receipts', String(model.kicker || '').toUpperCase(),
      `${model.title}${model.subtitle ? ' — ' + model.subtitle : ''}`, ''];
    if (model.block) { out.push(model.block, ''); }
    for (const [k, v] of model.rows || []) out.push(`${k}: ${v}`);
    if (model.refValue) out.push('', `${model.refLabel}: ${model.refValue}`);
    if (model.foot) out.push('', model.foot);
    return out.join('\n');
  }

  /* ---------------------------------------------------------- drawing */

  const SIZE = { w: 1080, h: 1350, pad: 84 };

  function drawMandala(ctx, cx, cy, radius, alpha) {
    ctx.save();
    ctx.strokeStyle = `rgba(228,176,74,${alpha})`;
    ctx.fillStyle = `rgba(228,176,74,${alpha})`;
    ctx.lineWidth = 2;
    for (const fraction of [0.35, 0.62, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * fraction, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * radius * 0.35, cy + Math.sin(a) * radius * 0.35);
      ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.lineWidth = i % 2 ? 1 : 2;
      ctx.stroke();
    }
    for (let i = 0; i < 24; i += 1) {
      const a = ((i + 0.5) / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * radius * 0.82, cy + Math.sin(a) * radius * 0.82, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const SERIF = 'Georgia, "Iowan Old Style", "Times New Roman", serif';
  const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

  /** Render the receipt model to a canvas. Returns null when canvas is unavailable. */
  function receiptCanvas(model) {
    if (typeof document === 'undefined' || !model) return null;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE.w;
    canvas.height = SIZE.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const { w, h, pad } = SIZE;

    // ground
    const ground = ctx.createLinearGradient(0, 0, 0, h);
    ground.addColorStop(0, '#43101A');
    ground.addColorStop(0.55, '#2C0C13');
    ground.addColorStop(1, '#1C060B');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, w, h);
    drawMandala(ctx, w / 2, 445, 640, 0.055);

    // double temple rule + corner dots
    ctx.strokeStyle = 'rgba(228,176,74,.78)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.lineWidth = 1.25;
    ctx.strokeRect(38, 38, w - 76, h - 76);
    ctx.fillStyle = 'rgba(246,206,120,.9)';
    for (const [x, y] of [[26, 26], [w - 26, 26], [26, h - 26], [w - 26, h - 26]]) {
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    }

    // header: ॐ in a gold disc, wordmark, tagline
    const cx = w / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(242,163,60,.55)';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#E4B04A';
    ctx.beginPath(); ctx.arc(cx, 148, 46, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // the eight-pointed yantra — drawn, never typed, so the brand mark
    // cannot render as tofu on a system without Devanagari fonts
    ctx.save();
    ctx.translate(cx, 148);
    ctx.strokeStyle = '#2A0B12';
    ctx.lineWidth = 5;
    for (const rot of [0, Math.PI / 4]) {
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeRect(-25, -25, 50, 50);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2A0B12';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#F6CE78';
    ctx.font = `700 40px ${SERIF}`;
    ctx.fillText('S A T Y A', cx, 232);
    ctx.fillStyle = 'rgba(201,169,143,.85)';
    ctx.font = `600 15px ${SERIF}`;
    try { if ('letterSpacing' in ctx) ctx.letterSpacing = '4px'; } catch (err) { /* older WebViews */ }
    ctx.fillText('ASTROLOGY THAT KEEPS ITS RECEIPTS', cx, 262);
    try { if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; } catch (err) { /* restore */ }

    // kicker + title + subtitle
    ctx.fillStyle = '#E4B04A';
    ctx.font = `600 17px ${SERIF}`;
    ctx.fillText(String(model.kicker || '').toUpperCase().split('').join(' '), cx, 336);
    ctx.fillStyle = '#F3E3C3';
    ctx.font = `700 54px ${SERIF}`;
    const titleLines = wrapText(model.title || '', w - pad * 2, s => ctx.measureText(s).width);
    let y = 396;
    for (const line of titleLines.slice(0, 2)) { ctx.fillText(line, cx, y); y += 62; }
    if (model.subtitle) {
      ctx.fillStyle = 'rgba(243,227,195,.72)';
      ctx.font = `400 22px ${SERIF}`;
      ctx.fillText(model.subtitle, cx, y + 2);
      y += 40;
    }

    // separator
    y += 18;
    ctx.strokeStyle = 'rgba(228,176,74,.5)';
    ctx.setLineDash([2, 7]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
    ctx.setLineDash([]);
    y += 26;

    // optional wrapped statement block
    if (model.block) {
      ctx.fillStyle = '#F3E3C3';
      ctx.font = `italic 400 25px ${SERIF}`;
      ctx.textAlign = 'left';
      const lines = wrapText(model.block, w - pad * 2, s => ctx.measureText(s).width).slice(0, 6);
      for (const line of lines) { ctx.fillText(line, pad, y); y += 36; }
      ctx.textAlign = 'center';
      y += 8;
    }

    // rows: dashed pick-list, like the receipt paper in the app
    ctx.textBaseline = 'middle';
    for (const [k, v] of model.rows || []) {
      ctx.fillStyle = 'rgba(201,169,143,.9)';
      ctx.font = `600 15px ${SERIF}`;
      ctx.textAlign = 'left';
      ctx.fillText(String(k).toUpperCase(), pad, y);
      ctx.fillStyle = '#F3E3C3';
      ctx.font = `600 22px ${SERIF}`;
      const valueLines = wrapText(String(v), w - pad - 320, s => ctx.measureText(s).width).slice(0, 2);
      let vy = y - (valueLines.length - 1) * 13;
      for (const line of valueLines) { ctx.fillText(line, pad + 300, vy); vy += 26; }
      ctx.strokeStyle = 'rgba(228,176,74,.14)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad, y + 22); ctx.lineTo(w - pad, y + 22); ctx.stroke();
      y += 46;
      if (y > h - 220) break;
    }

    // reference box: the hash or the ledger ref, in monospace — checkable
    if (model.refValue) {
      const boxY = h - 268;
      ctx.fillStyle = 'rgba(0,0,0,.32)';
      ctx.strokeStyle = 'rgba(228,176,74,.4)';
      ctx.lineWidth = 1.5;
      const boxH = 74;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(pad, boxY, w - pad * 2, boxH, 10); else ctx.rect(pad, boxY, w - pad * 2, boxH);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(201,169,143,.85)';
      ctx.font = `600 13px ${SERIF}`;
      ctx.textAlign = 'left';
      ctx.fillText(String(model.refLabel || 'Reference').toUpperCase(), pad + 22, boxY + 24);
      ctx.fillStyle = '#F6CE78';
      ctx.font = `600 24px ${MONO}`;
      ctx.fillText(String(model.refValue), pad + 22, boxY + 51);
    }

    // seal: a stamped ring, only for sealed predictions
    if (model.seal) {
      const sx = w - pad - 66, sy = h - 268 + 37, r = 52;
      const tone = model.seal === 'Confirmed' ? '111,174,123' : model.seal === 'Refuted' ? '226,112,94' : '228,176,74';
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.16);
      ctx.strokeStyle = `rgba(${tone},.9)`;
      ctx.fillStyle = `rgba(${tone},.16)`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, r - 10, 0, Math.PI * 2); ctx.stroke();
      const word = String(model.seal).toUpperCase();
      ctx.fillStyle = `rgba(${tone},1)`;
      ctx.font = `700 ${word.length > 8 ? 13 : 16}px ${SERIF}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }

    // footer
    ctx.fillStyle = 'rgba(201,169,143,.75)';
    ctx.font = `400 16px ${SERIF}`;
    ctx.textAlign = 'center';
    const foot = wrapText(model.foot || '', w - pad * 2, s => ctx.measureText(s).width).slice(0, 2);
    let fy = h - 148;
    for (const line of foot) { ctx.fillText(line, cx, fy); fy += 22; }
    ctx.fillStyle = 'rgba(228,176,74,.6)';
    ctx.font = `600 13px ${SERIF}`;
    ctx.fillText('SATYA · FREE · OFFLINE · OPEN SOURCE', cx, h - 66);

    return canvas;
  }

  function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * Share the receipt: the system share sheet with the PNG attached where the
   * platform supports files, otherwise a PNG download, otherwise the clipboard.
   * Resolves to 'shared' | 'downloaded' | 'copied' | 'dismissed' | null (canvas unavailable).
   */
  async function share(model, filename) {
    const canvas = receiptCanvas(model);
    if (!canvas || typeof canvas.toBlob !== 'function') {
      // No canvas — still hand over the text, which is the honest fallback.
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(modelToText(model));
          return 'copied';
        }
      } catch (err) { /* clipboard blocked */ }
      return null;
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return null;
    const name = filename || 'satya-receipt.png';
    try {
      const file = typeof File !== 'undefined' ? new File([blob], name, { type: 'image/png' }) : null;
      if (file && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file], title: (model.kicker || 'Satya'), text: modelToText(model) });
        return 'shared';
      }
    } catch (err) {
      // user dismissed the sheet — say so honestly, don't claim a share happened
      if (err && err.name === 'AbortError') return 'dismissed';
      // anything else: fall through to the download fallback
    }
    try {
      saveBlob(blob, name);
      return 'downloaded';
    } catch (err) {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(modelToText(model));
          return 'copied';
        }
      } catch (clipErr) { /* clipboard blocked too */ }
      return null;
    }
  }

  return { todayReceipt, claimReceipt, readingReceipt, wrapText, modelToText, receiptCanvas, share, spokenDate, SIZE };
});
