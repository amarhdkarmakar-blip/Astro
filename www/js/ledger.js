/**
 * Satya · Local-first Prediction Ledger
 * -------------------------------------
 * No account, no server, no analytics. Everything lives in this device's
 * localStorage and can be exported or erased in one tap.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaLedger = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KEY = 'satya.ledger.v1';
  const PROFILE_KEY = 'satya.profile.v1';

  function read(key, fallback) {
    try {
      const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem(key) : null;
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  }
  function write(key, value) {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  }

  const PARTNER_KEY = 'satya.partner.v1';

  function getProfile() { return read(PROFILE_KEY, null); }
  function getPartner() { return read(PARTNER_KEY, null); }
  function savePartner(p) { return write(PARTNER_KEY, p); }
  function saveProfile(p) { return write(PROFILE_KEY, p); }
  function getEntries() { return read(KEY, []); }
  function saveEntries(list) { return write(KEY, list); }

  function addClaims(claims) {
    const entries = getEntries();
    const existing = new Set(entries.map(e => e.id));
    for (const c of claims) {
      if (!existing.has(c.id)) { entries.push(c); existing.add(c.id); }
    }
    // newest first
    entries.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    saveEntries(entries);
    return entries;
  }

  function resolve(id, status, note) {
    const entries = getEntries().map(e => e.id === id ? {
      // No note argument (the Happened/Didn't buttons) keeps any note already saved;
      // an explicit note — even an empty one from the form — replaces it.
      ...e, status, resolutionNote: note === undefined ? (e.resolutionNote || '') : String(note).trim(), resolvedAt: new Date().toISOString()
    } : e);
    saveEntries(entries);
    return entries;
  }

  function remove(id) {
    const entries = getEntries().filter(e => e.id !== id);
    saveEntries(entries);
    return entries;
  }

  function clear() { saveEntries([]); return []; }

  /**
   * The one-tap erase the app promises. Removes every key that stores a fact
   * about a person — the birth profile, the logged claims, and the partner.
   *
   * The partner matters most: it is a *third party's* name, exact birth time and
   * coordinates to four decimals, held for a person who never agreed to anything.
   * Deleting the profile while leaving a spouse's birth details behind is the
   * failure mode this whole app exists to point out in other people's software.
   *
   * Language is deliberately kept: it is a display preference like a theme, not
   * information about anybody.
   */
  function eraseAll() {
    if (typeof localStorage === 'undefined') return false;
    // The family-kundli collection (profiles.js) and the "current place for
    // Today" coordinates are also facts about a person — a saved relative's
    // birth date and where you are standing today. This function is the
    // app's one promised wipe, so it owns those keys too; a new kind of
    // stored personal data must never be able to hide behind a second path.
    [PROFILE_KEY, PARTNER_KEY, KEY,
     'satya.profiles.v1', 'satya.activeProfileId.v1', 'satya.todayPlace.v1'].forEach(k => localStorage.removeItem(k));
    return true;
  }

  function importEntries(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = Array.isArray(parsed) ? parsed : (parsed.entries || []);
    const entries = getEntries();
    const existing = new Set(entries.map(e => e.id));
    let added = 0;
    for (const e of incoming) {
      if (e && e.id && e.statement && !existing.has(e.id)) { entries.push(e); existing.add(e.id); added++; }
    }
    saveEntries(entries);
    return { added, total: entries.length };
  }

  function exportEntries() {
    return JSON.stringify({ app: 'Satya', version: 1, exportedAt: new Date().toISOString(), entries: getEntries() }, null, 2);
  }

  function scorecard() {
    const entries = getEntries();
    const resolved = entries.filter(e => e.status === 'confirmed' || e.status === 'not_happened');
    const correct = resolved.filter(e => e.status === 'confirmed').length;
    const byTopic = {};
    for (const e of resolved) {
      const t = e.topic || 'general';
      byTopic[t] = byTopic[t] || { correct: 0, total: 0 };
      byTopic[t].total++;
      if (e.status === 'confirmed') byTopic[t].correct++;
    }
    const byRule = {};
    for (const e of resolved) {
      const rule = e.evidence && e.evidence[0] ? e.evidence[0].ruleId : 'unknown';
      byRule[rule] = byRule[rule] || { correct: 0, total: 0 };
      byRule[rule].total++;
      if (e.status === 'confirmed') byRule[rule].correct++;
    }
    return {
      total: entries.length,
      pending: entries.filter(e => e.status === 'pending').length,
      resolved: resolved.length,
      correct,
      accuracy: resolved.length ? Math.round(100 * correct / resolved.length) : null,
      byTopic, byRule
    };
  }

  return { getProfile, saveProfile, getPartner, savePartner, getEntries, addClaims, resolve, remove, clear, eraseAll, importEntries, exportEntries, scorecard };
});
