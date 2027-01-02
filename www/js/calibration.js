/* Satya · Calibration & Evidence Lab (UMD, pure, offline)
 *
 * The part of an astrology app that is hardest to fake: it grades its own
 * predictions with the methods used for any other forecast.
 *
 *   • Wilson score 95% intervals on every accuracy figure (a 3/3 rule is not
 *     "100% accurate", it is "3 of 3, 95% CI 44–100%")
 *   • exact two-sided binomial test against a 50% chance baseline, plus the
 *     sample size required before an observed hit rate means anything
 *   • Brier score and log loss against nominal confidence bands, compared with
 *     a no-skill "always 50%" predictor
 *   • empirical-Bayes shrinkage of rule-level track records (a rule tested
 *     twice does not outrank one tested 200 times)
 *   • a SHA-256 seal over the canonical ledger, so an exported dossier can be
 *     checked outside the app for silent edits to a resolved outcome
 *
 * Everything here is a pure function of the ledger entries: no clock, no
 * randomness, no network, no storage. The caveats are part of the output,
 * because the honest answer to "is it working?" is often "not enough data".
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaCalibration = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Nominal midpoints assigned by this audit for the confidence labels the
   * reading engine prints. These are audit bands, NOT probabilities promised
   * by the engine — reported explicitly on the card so the scoring is fair
   * and reproducible rather than fitted after the fact. */
  const BANDS = [
    { label: 'Low', min: 0.50, max: 0.65, nominal: 0.575 },
    { label: 'Low–moderate', min: 0.65, max: 0.75, nominal: 0.70 },
    { label: 'Moderate', min: 0.75, max: 0.90, nominal: 0.825 },
    { label: 'High', min: 0.90, max: 1.00, nominal: 0.95 }
  ];
  const Z95 = 1.959963984540054;
  const SHRINK_PRIOR = 5; // pseudo-observations of the overall base rate

  const round = (x, n) => {
    const f = Math.pow(10, n);
    return Math.round(x * f) / f;
  };
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  /* ---------------- Pure SHA-256 (FIPS 180-4) ----------------
   * Synchronous on every platform including the offline Android WebView;
   * WebCrypto's subtle.digest is async and unavailable on insecure origins.
   */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  function sha256(text) {
    const bytes = new TextEncoder().encode(String(text));
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(x => ('00000000' + x.toString(16)).slice(-8)).join('');
  }

  function shortHash(text) {
    const hex = sha256(text);
    return hex.slice(0, 8);
  }

  /* ---------------- Helpers ---------------- */
  function resolvedEntries(entries) {
    return (Array.isArray(entries) ? entries : []).filter(e =>
      e && (e.status === 'confirmed' || e.status === 'not_happened'));
  }

  /** Wilson score interval for a binomial proportion. Exact at n = 0. */
  function wilson(k, n, z) {
    const zz = z == null ? Z95 : z;
    if (!(n > 0)) return { center: null, low: 0, high: 1, width: 1 };
    const kk = clamp(k, 0, n), p = kk / n, denom = 1 + zz * zz / n;
    const center = (p + zz * zz / (2 * n)) / denom;
    const half = zz * Math.sqrt(p * (1 - p) / n + zz * zz / (4 * n * n)) / denom;
    return {
      center: round(center, 6), low: round(clamp(center - half, 0, 1), 6),
      high: round(clamp(center + half, 0, 1), 6), width: round(2 * half, 6)
    };
  }

  // Lanczos approximation of log Gamma, good to ~1e-10 for z > 0.
  const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function logGamma(z) {
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    z -= 1;
    let x = LANCZOS[0];
    for (let i = 1; i < LANCZOS.length; i++) x += LANCZOS[i] / (z + i);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }
  const logChoose = (n, k) => logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);

  function binomialPmf(k, n, p) {
    if (p <= 0) return k === 0 ? 1 : 0;
    if (p >= 1) return k === n ? 1 : 0;
    return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }

  /** Standard normal CDF via Abramowitz & Stegun 7.1.26 (error < 7.5e-8). */
  function normalCdf(x) {
    const sign = x < 0 ? -1 : 1, z = Math.abs(x) / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * z);
    const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return 0.5 * (1 + sign * erf);
  }

  /**
   * Exact two-sided binomial test ("small p-value" method): sum the
   * probabilities of every outcome no more likely than the observed one.
   * For very large ledgers (> 4000 resolved claims) a continuity-corrected
   * normal approximation keeps the UI instant, and this is stated in the output.
   */
  function binomialTwoSided(k, n, p) {
    const pp = p == null ? 0.5 : p;
    if (!(n > 0)) return { pValue: 1, method: 'none' };
    const kk = clamp(k, 0, n);
    if (n <= 4000) {
      const target = binomialPmf(kk, n, pp) * (1 + 1e-9);
      let sum = 0;
      for (let i = 0; i <= n; i++) {
        const v = binomialPmf(i, n, pp);
        if (v <= target) sum += v;
      }
      return { pValue: round(clamp(sum, 0, 1), 8), method: 'exact' };
    }
    const mean = n * pp, sd = Math.sqrt(n * pp * (1 - pp));
    const z = (Math.abs(kk - mean) - 0.5) / sd;
    return { pValue: round(clamp(2 * (1 - normalCdf(Math.max(0, z))), 0, 1), 8), method: 'normal-approximation' };
  }

  /** Sample size for 80% power, two-sided alpha = 0.05, to detect |p - 0.5| >= delta. */
  function requiredSampleSize(delta, baseline) {
    const p0 = baseline == null ? 0.5 : baseline;
    if (!(delta > 0)) return Infinity;
    return Math.ceil(Math.pow(Z95 + 0.84162123357, 2) * p0 * (1 - p0) / (delta * delta));
  }

  /** Smallest deviation from 50% that n resolved claims could detect at 80% power. */
  function detectableEffect(n) {
    if (!(n > 0)) return 1;
    return round((Z95 + 0.84162123357) * Math.sqrt(0.25 / n), 4);
  }

  function bandFor(confidence) {
    const c = String(confidence || '').trim();
    return BANDS.find(b => b.label === c) || null;
  }

  /** Brier score and log loss on nominal confidence bands. */
  function scoring(entries) {
    const scored = resolvedEntries(entries).map(e => ({ entry: e, band: bandFor(e.confidence) }))
      .filter(x => x.band);
    const n = scored.length;
    if (!n) return { n: 0, unscored: resolvedEntries(entries).length, brier: null, chanceBrier: 0.25, baseBrier: null, brierSkill: null, baseSkill: null, logLoss: null };
    let se = 0, ll = 0, k = 0;
    for (const { entry, band } of scored) {
      const y = entry.status === 'confirmed' ? 1 : 0;
      const p = band.nominal;
      se += (p - y) * (p - y);
      ll -= y * Math.log(p) + (1 - y) * Math.log(1 - p);
      k += y;
    }
    const brier = se / n, baseRate = k / n, baseBrier = baseRate * (1 - baseRate);
    return {
      n, unscored: resolvedEntries(entries).length - n,
      brier: round(brier, 4), chanceBrier: 0.25,
      baseBrier: round(baseBrier, 4),
      brierSkill: round(1 - brier / 0.25, 4),
      baseSkill: baseBrier > 0 ? round(1 - brier / baseBrier, 4) : null,
      logLoss: round(ll / n, 4)
    };
  }

  /** Reliability table: what the stated confidence bands actually delivered. */
  function calibrationBands(entries) {
    const resolved = resolvedEntries(entries);
    return BANDS.map(band => {
      const rows = resolved.filter(e => bandFor(e.confidence) === band);
      const k = rows.filter(e => e.status === 'confirmed').length;
      const n = rows.length;
      const ci = wilson(k, n);
      return {
        label: band.label, nominal: band.nominal, min: band.min, max: band.max,
        n, correct: k,
        observed: n ? round(k / n, 4) : null,
        low: ci.low, high: ci.high,
        gap: n ? round(k / n - band.nominal, 4) : null,
        interpretable: n >= 5
      };
    });
  }

  /** Rule-level evidence: Wilson interval + shrinkage toward the overall rate. */
  function ruleReliability(entries) {
    const resolved = resolvedEntries(entries);
    if (!resolved.length) return [];
    const baseRate = resolved.filter(e => e.status === 'confirmed').length / resolved.length;
    const groups = new Map();
    for (const e of resolved) {
      const rule = e.evidence && e.evidence[0] && e.evidence[0].ruleId ? e.evidence[0].ruleId : 'unknown';
      if (!groups.has(rule)) groups.set(rule, { rule, n: 0, correct: 0 });
      const g = groups.get(rule);
      g.n++;
      if (e.status === 'confirmed') g.correct++;
    }
    return [...groups.values()].map(g => {
      const ci = wilson(g.correct, g.n);
      const shrunk = (g.correct + SHRINK_PRIOR * baseRate) / (g.n + SHRINK_PRIOR);
      return {
        rule: g.rule, n: g.n, correct: g.correct,
        raw: round(g.correct / g.n, 4),
        low: ci.low, high: ci.high,
        shrunk: round(shrunk, 4),
        maturity: g.n >= 20 ? 'tested' : g.n >= 5 ? 'early' : 'too few'
      };
    }).sort((a, b) => b.low - a.low || b.n - a.n || a.rule.localeCompare(b.rule));
  }

  /** Audit of the ledger's own consistency — no silent mutations go unnoticed. */
  function integrity(entries) {
    const list = Array.isArray(entries) ? entries : [];
    const seen = new Set(), issues = [];
    let duplicates = 0, premature = 0, missingWindow = 0, unbounded = 0;
    for (const e of list) {
      if (!e || !e.id) continue;
      if (seen.has(e.id)) duplicates++;
      seen.add(e.id);
      const w = e.window;
      if (!w || !w.start || !w.end) missingWindow++;
      else {
        const start = Date.parse(w.start), end = Date.parse(w.end);
        if (Number.isFinite(start) && Number.isFinite(end) && end - start > 3 * 365.25 * 86400000) unbounded++;
        if ((e.status === 'confirmed' || e.status === 'not_happened') && e.resolvedAt) {
          const at = Date.parse(e.resolvedAt);
          if (Number.isFinite(at) && Number.isFinite(start) && at + 86400000 < start) premature++;
        }
      }
    }
    if (duplicates) issues.push(`${duplicates} duplicate claim ID${duplicates === 1 ? '' : 's'}`);
    if (premature) issues.push(`${premature} claim${premature === 1 ? '' : 's'} resolved more than a day before their window opened`);
    if (missingWindow) issues.push(`${missingWindow} claim${missingWindow === 1 ? '' : 's'} with no checkable date window`);
    if (unbounded) issues.push(`${unbounded} claim${unbounded === 1 ? '' : 's'} with a window longer than 3 years`);
    return {
      seal: seal(list), duplicates, premature, missingWindow, unbounded, issues,
      verifiedFields: ['id', 'createdAt', 'statement', 'topic', 'confidence', 'window', 'status', 'resolvedAt', 'resolutionNote', 'profileKey', 'ruleId']
    };
  }

  /** Canonical, order-independent representation of the whole ledger. */
  function canonicalEntries(entries) {
    return (Array.isArray(entries) ? entries : [])
      .filter(e => e && e.id)
      .slice().sort((a, b) => String(a.id).localeCompare(String(b.id)))
      .map(e => [
        String(e.id), String(e.createdAt || ''), String(e.statement || ''),
        String(e.topic || ''), String(e.confidence || ''),
        e.window ? String(e.window.start || '') : '', e.window ? String(e.window.end || '') : '',
        String(e.status || 'pending'), String(e.resolvedAt || ''),
        String(e.resolutionNote || ''), String(e.profileName || ''), String(e.profileKey || ''),
        String(e.evidence && e.evidence[0] && e.evidence[0].ruleId || '')
      ]);
  }

  function seal(entries) { return sha256(JSON.stringify(canonicalEntries(entries))); }

  /** Does an exported dossier still match its own seal? */
  function verifyDossier(doc) {
    const entries = Array.isArray(doc) ? doc : (doc && doc.entries);
    const expected = (doc && (doc.seal || (doc.report && doc.report.seal))) || null;
    if (!Array.isArray(entries) || !expected) {
      return { ok: false, reason: 'This file is not a Satya evidence dossier (missing entries or seal).' };
    }
    const actual = seal(entries);
    return {
      ok: actual === expected, actual, expected,
      reason: actual === expected
        ? `Seal verified: ${entries.length} claim${entries.length === 1 ? '' : 's'} unchanged since export.`
        : 'SEAL MISMATCH: at least one claim, outcome or note was edited after this dossier was sealed.'
    };
  }

  function report(entries) {
    const all = Array.isArray(entries) ? entries : [];
    const resolved = resolvedEntries(all);
    const k = resolved.filter(e => e.status === 'confirmed').length;
    const n = resolved.length;
    const rate = n ? k / n : null;
    const ci = wilson(k, n);
    const chance = binomialTwoSided(k, n, 0.5);
    const pValue = chance.pValue;
    const required = requiredSampleSize(0.10);
    const verdict = n === 0
      ? 'No outcomes recorded yet. The ledger has nothing to grade.'
      : n < 8
        ? `Too few resolved claims (${n}) to distinguish skill from chance. Even ${n}/${n} gives p = ${pValue} against a coin flip.`
        : pValue < 0.01 && rate > 0.5
          ? `Above chance at the 1% level (p = ${pValue}), with ${n} self-reported outcomes. This is evidence to examine, not proof of astrological skill.`
          : pValue < 0.05 && rate > 0.5
            ? `Above chance at the 5% level (p = ${pValue}). Fragile — replication with more claims is needed.`
            : `Indistinguishable from a 50% coin flip (p = ${pValue}) with ${n} resolved claims.`;
    return {
      total: all.length, resolved: n, correct: k,
      accuracy: rate === null ? null : round(rate, 4),
      ci, chance: { pValue, method: chance.method, baseline: 0.5, requiredFor10PointEffect: required, detectableEffect: detectableEffect(n) },
      verdict,
      scoring: scoring(all),
      bands: calibrationBands(all),
      rules: ruleReliability(all),
      integrity: integrity(all),
      caveats: [
        'Outcomes are confirmed or refuted by you on this device; there is no independent adjudication of what "happened".',
        'Self-selection: people tend to save readings that feel plausible and forget to resolve claims that did not.',
        'Multiple testing: the more rules and topics inspected, the more some will look good by luck alone.',
        'Nominal confidence bands are fixed audit midpoints for the engine\'s labels, not calibrated promises.',
        'A small sample of confirmed claims is not evidence of predictive skill; the binomial p-value and Wilson interval are the honest readout.'
      ]
    };
  }

  /** Exportable, verifiable evidence dossier. generatedAt is outside the seal. */
  function dossier(entries) {
    const list = Array.isArray(entries) ? entries : [];
    const rep = report(list);
    return {
      app: 'Satya', type: 'evidence-dossier', version: 1,
      generatedAt: new Date().toISOString(),
      seal: rep.integrity.seal,
      report: rep,
      entries: list.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)))
    };
  }

  return {
    BANDS, SHRINK_PRIOR, sha256, shortHash, canonicalEntries, seal, verifyDossier,
    resolvedEntries, wilson, logGamma, logChoose, binomialPmf, binomialTwoSided,
    normalCdf, requiredSampleSize, detectableEffect, bandFor,
    scoring, calibrationBands, ruleReliability, integrity, report, dossier
  };
});
