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
  const JOURNAL_KEY = 'satya.journal.v1';
  const INTENTIONS_KEY = 'satya.intentions.v1';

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
   * Falsifiability contract: before a window closes, the reader writes down
   * what concrete, observable outcome would count as "happened". This cannot
   * make astrology scientific, but it stops hindsight from rewriting a vague
   * sentence after the fact — the entire point of the Ledger.
   */
  function setCriterion(id, criterion, checkDate) {
    const text = String(criterion || '').trim().slice(0, 300);
    if (!text) return null;
    const day = validJournalDate(checkDate);
    const entries = getEntries();
    const target = entries.find(e => e.id === id);
    if (!target) return null;
    const resolved = { ...target, criterion: text, criterionSetAt: new Date().toISOString() };
    if (day) resolved.checkDate = day;
    else delete resolved.checkDate;
    saveEntries(entries.map(e => e.id === id ? resolved : e));
    return resolved;
  }

  /** A pending claim is due once the earliest of its check date and classical window end has passed. */
  function isDue(e, todayISO) {
    if (!e || e.status !== 'pending') return false;
    const day = validJournalDate(todayISO) || new Date().toISOString().slice(0, 10);
    // An explicit review date must not postpone a claim beyond the window it
    // was written for. If both dates exist, the earlier one is the deadline.
    const deadlines = [
      e.checkDate && validJournalDate(e.checkDate),
      e.window && validJournalDate(e.window.end)
    ].filter(Boolean).sort();
    const deadline = deadlines[0] || null;
    return !!(deadline && deadline < day);
  }

  /**
   * The one-tap erase the app promises. Removes every key that stores a fact
   * about a person — the birth profile, the logged claims, the partner, and check-ins.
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
    // The family-kundli collection (profiles.js), daily check-ins, and the
    // "current place for Today" coordinates are all facts about a person.
    // This function is the app's one promised wipe, so it owns those keys too;
    // a new kind of stored personal data must never hide behind a second path.
    [PROFILE_KEY, PARTNER_KEY, KEY, JOURNAL_KEY, INTENTIONS_KEY,
     'satya.profiles.v1', 'satya.activeProfileId.v1', 'satya.todayPlace.v1',
     'satya.rashiSign.v1', 'satya.rashiBasis.v1', 'satya.reminders.v1'].forEach(k => localStorage.removeItem(k));
    return true;
  }

  /* ---------------- Reading plans / observable intentions ----------------
   * A chart reading can offer context, but "something good will happen" is not
   * a falsifiable claim. A reading plan belongs to the user instead: one action,
   * one observable result and one review date. These records are deliberately
   * stored separately from prediction claims so a completed personal goal can
   * never inflate the app's astrology accuracy score.
   */
  const INTENTION_STATUSES = ['pending', 'completed', 'not_completed'];

  function validIntentionDate(value) {
    const date = String(value || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const parsed = new Date(date + 'T00:00:00Z');
    if (!isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
    return date;
  }

  function intentionHash(value) {
    const text = String(value || '');
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  function cleanIntentionText(value, max, label) {
    const text = String(value == null ? '' : value).trim().replace(/\s+/g, ' ');
    if (text.length < 3) throw new Error(label + ' needs at least 3 characters');
    if (text.length > max) throw new Error(label + ' must be ' + max + ' characters or fewer');
    return text;
  }

  /** Validate and normalise a plan without touching storage. */
  function normaliseIntention(input) {
    if (!input || typeof input !== 'object') throw new Error('Reading plan details are required');
    const action = cleanIntentionText(input.action, 240, 'What will you do?');
    const evidence = cleanIntentionText(input.evidence, 280, 'Observable evidence');
    const reviewDate = validIntentionDate(input.reviewDate);
    if (!reviewDate) throw new Error('Choose a real review date');
    const topic = String(input.topic || 'general').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'general';
    const readingHash = /^[0-9a-f]{8}$/i.test(String(input.readingHash || ''))
      ? String(input.readingHash).toLowerCase() : 'manual';
    const profileName = String(input.profileName || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const profileKey = String(input.profileKey || '').slice(0, 500);
    return {
      id: 'plan-' + intentionHash(JSON.stringify([readingHash, topic, action, evidence, reviewDate, profileKey])),
      kind: 'reading-plan', topic, readingHash, action, evidence, reviewDate, profileName, profileKey
    };
  }

  function getIntentions() {
    const list = read(INTENTIONS_KEY, []);
    return Array.isArray(list) ? list : [];
  }
  function saveIntentions(list) { return write(INTENTIONS_KEY, list); }

  /**
   * Save one observable intention. Re-saving the same reading + action + evidence
   * + review date is idempotent; editing any part creates a distinct plan.
   * options.today and options.createdAt make the operation testable.
   */
  function addIntention(input, options) {
    const opts = options || {};
    const plan = normaliseIntention(input);
    const today = validIntentionDate(opts.today) || new Date().toISOString().slice(0, 10);
    if (plan.reviewDate < today) throw new Error('Choose a review date today or later');
    const existing = getIntentions().find(e => e.id === plan.id);
    if (existing) return existing;
    const createdAt = String(opts.createdAt || new Date().toISOString());
    const record = Object.assign(plan, {
      status: 'pending', resolutionNote: '', createdAt, resolvedAt: null
    });
    const list = getIntentions();
    list.push(record);
    list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    saveIntentions(list);
    return record;
  }

  function resolveIntention(id, status, note) {
    if (!INTENTION_STATUSES.includes(status)) return getIntentions();
    const cleanNote = String(note == null ? '' : note).trim().slice(0, 500);
    if (status !== 'pending' && cleanNote.length < 3) {
      throw new Error('Add a short note about what actually happened');
    }
    const list = getIntentions().map(e => e.id === id ? Object.assign({}, e, {
      status,
      resolutionNote: status === 'pending' ? '' : cleanNote,
      resolvedAt: status === 'pending' ? null : new Date().toISOString()
    }) : e);
    saveIntentions(list);
    return list;
  }

  function removeIntention(id) {
    const list = getIntentions().filter(e => e.id !== id);
    saveIntentions(list);
    return list;
  }
  function clearIntentions() { saveIntentions([]); return []; }

  /** Merge plans from a full Satya backup without trusting malformed records. */
  function importIntentions(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = Array.isArray(parsed) ? parsed : (parsed && parsed.intentions);
    if (!Array.isArray(incoming)) return { added: 0, total: getIntentions().length, rejected: 0 };
    const list = getIntentions();
    const existing = new Set(list.map(e => e.id));
    let added = 0, rejected = 0;
    for (const raw of incoming) {
      try {
        if (!raw || typeof raw !== 'object') throw new Error('not an object');
        const plan = normaliseIntention(raw);
        const id = typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{1,90}$/.test(raw.id) ? raw.id : plan.id;
        if (existing.has(id)) continue;
        const status = INTENTION_STATUSES.includes(raw.status) ? raw.status : 'pending';
        list.push(Object.assign(plan, {
          id, status,
          resolutionNote: String(raw.resolutionNote || '').trim().slice(0, 500),
          createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
          resolvedAt: typeof raw.resolvedAt === 'string' ? raw.resolvedAt : null
        }));
        existing.add(id); added++;
      } catch (_) { rejected++; }
    }
    list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    saveIntentions(list);
    return { added, total: list.length, rejected };
  }

  /* ---------------- Daily check-in journal ----------------
   * The daily loop competitors use is a mood journal. Satya's version is
   * deliberately plain: one neutral word + an optional note per day, stored
   * on this device, with a streak counted from real consecutive dates.
   * Moods are descriptions, not diagnoses — nothing here is medical advice.
   */
  const MOODS = ['Steady', 'Bright', 'Quiet', 'Restless', 'Heavy'];

  /** Return a real ISO calendar day, rejecting values such as 2027-02-30. */
  function validJournalDate(value) {
    const date = String(value || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const parsed = new Date(date + 'T00:00:00Z');
    if (!isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
    return date;
  }

  function getJournal() {
    const list = read(JOURNAL_KEY, []);
    return Array.isArray(list) ? list : [];
  }
  function saveJournal(list) { return write(JOURNAL_KEY, list); }

  function addJournal(entry) {
    const input = entry && typeof entry === 'object' ? entry : {};
    const list = getJournal();
    const date = validJournalDate(input.date);
    if (!date) return list;
    const mood = MOODS.includes(input.mood) ? input.mood : 'Steady';
    const note = String(input.note || '').slice(0, 500);
    const existing = list.find(e => e.date === date);
    if (existing) {
      existing.mood = mood;
      existing.note = note;
      existing.updatedAt = new Date().toISOString();
    } else {
      list.push({ id: 'j-' + date, date, mood, note, createdAt: new Date().toISOString() });
    }
    list.sort((a, b) => b.date.localeCompare(a.date));
    saveJournal(list);
    return list;
  }

  function journalFor(date) {
    const key = validJournalDate(date);
    return key ? getJournal().find(e => e.date === key) || null : null;
  }

  function removeJournal(date) {
    const list = getJournal().filter(e => e.date !== date);
    saveJournal(list);
    return list;
  }

  function clearJournal() { saveJournal([]); return []; }

  /** Merge check-ins from a full Satya backup, without trusting bad dates. */
  function importJournal(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = Array.isArray(parsed) ? parsed : (parsed && parsed.journal);
    if (!Array.isArray(incoming)) return { added: 0, total: getJournal().length, rejected: 0 };
    let added = 0, rejected = 0;
    for (const entry of incoming) {
      if (!entry || typeof entry !== 'object' || !validJournalDate(entry.date) || !MOODS.includes(entry.mood)) {
        rejected++;
        continue;
      }
      const isNew = !journalFor(entry.date);
      addJournal(entry);
      if (isNew) added++;
    }
    return { added, total: getJournal().length, rejected };
  }

  function addDays(dateISO, n) {
    const d = new Date(dateISO + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  /** Consecutive-day streak ending today (or yesterday, if today is not yet logged). */
  function streak(todayISO) {
    const dates = new Set(getJournal().map(e => e.date));
    const today = validJournalDate(todayISO);
    if (!today) return 0;
    let cursor = dates.has(today) ? today : addDays(today, -1);
    if (!dates.has(cursor)) return 0;
    let n = 0;
    while (dates.has(cursor)) { n++; cursor = addDays(cursor, -1); }
    return n;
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
    return JSON.stringify({
      app: 'Satya', version: 1, exportedAt: new Date().toISOString(),
      entries: getEntries(), intentions: getIntentions()
    }, null, 2);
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
    const pending = entries.filter(e => e.status === 'pending');
    return {
      total: entries.length,
      pending: pending.length,
      withCriterion: entries.filter(e => !!e.criterion).length,
      pendingWithCriterion: pending.filter(e => !!e.criterion).length,
      overdue: pending.filter(e => isDue(e)).length,
      resolved: resolved.length,
      correct,
      accuracy: resolved.length ? Math.round(100 * correct / resolved.length) : null,
      byTopic, byRule
    };
  }

  return {
    getProfile, saveProfile, getPartner, savePartner,
    getEntries, addClaims, resolve, remove, clear, setCriterion, isDue, eraseAll, importEntries, exportEntries, scorecard,
    getIntentions, addIntention, resolveIntention, removeIntention, clearIntentions, importIntentions,
    normaliseIntention, validIntentionDate, INTENTION_STATUSES, INTENTIONS_KEY,
    getJournal, addJournal, journalFor, removeJournal, clearJournal, importJournal, streak, addDays,
    MOODS, JOURNAL_KEY
  };
});
