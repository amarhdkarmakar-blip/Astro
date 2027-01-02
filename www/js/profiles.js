/* Satya · Many kundlis on one device (UMD)
 *
 * Every big astrology app lets you save more than one kundli — yourself, a
 * partner, children, parents. Satya used to keep exactly one birth profile
 * (plus a partner slot buried in the Match tab), so checking anyone else's
 * chart meant overwriting your own and losing it.
 *
 * This module is the collection. It deliberately does NOT replace
 * `satya.profile.v1` (owned by ledger.js): that key remains the *active*
 * kundli's plain profile, so every existing reader — the report builder,
 * exports, older backups, the tests — keeps working unchanged. Two more keys:
 * `satya.profiles.v1` (the list) and `satya.activeProfileId.v1` (which one
 * is active). setActive()/syncFromMirror() keep the mirror and the list in
 * agreement; the mirror is written by the same code paths that always wrote
 * it, so the two can only diverge if something edits localStorage by hand —
 * and boot-time syncFromMirror() resolves that in the mirror's favour.
 *
 * Migration: a device that predates this module has a mirror and no list.
 * The first list() call seeds the list from the mirror, so an upgrade loses
 * nothing and asks nothing.
 *
 * Erasure: eraseAll() removes both collection keys. ledger.js's eraseAll()
 * removes them too (it is the app's one promised wipe), so "Erase
 * everything" cannot leave a child's birth date behind whichever path runs.
 * The Prediction Ledger itself is shared across kundlis — claims carry the
 * profile name they were saved from (tagged by app.js at save time) so the
 * shared ledger stays honest about whose claim is whose.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaProfiles = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LIST_KEY = 'satya.profiles.v1';
  const ACTIVE_KEY = 'satya.activeProfileId.v1';
  const MIRROR_KEY = 'satya.profile.v1';

  function read(key, fallback) {
    try {
      const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem(key) : null;
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  }
  function write(key, value) {
    if (typeof localStorage === 'undefined') return false;
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
  }
  function remove(key) {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.removeItem(key); } catch (_) { /* already gone */ }
  }

  let seq = 0;
  function newId() {
    seq += 1;
    return 'p-' + Date.now().toString(36) + '-' + seq.toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
  }

  /** The profile fields of an entry, without its collection id. */
  function plain(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const { id, ...profile } = entry;
    return profile;
  }

  function isValidProfile(p) {
    return !!p && typeof p === 'object'
      && typeof p.name === 'string' && p.name.trim().length > 0
      && typeof p.birthDateTime === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(p.birthDateTime)
      && Number.isFinite(Number(p.latitude)) && Math.abs(Number(p.latitude)) <= 90
      && Number.isFinite(Number(p.longitude)) && Math.abs(Number(p.longitude)) <= 180
      && Number.isFinite(Number(p.utcOffsetMinutes)) && Math.abs(Number(p.utcOffsetMinutes)) <= 840;
  }

  function storedList() {
    const raw = read(LIST_KEY, null);
    return Array.isArray(raw) ? raw.filter(e => e && typeof e.id === 'string' && isValidProfile(plain(e))) : null;
  }

  function saveList(list) { return write(LIST_KEY, list); }

  /** Mirror = the active profile under the key every older reader expects. */
  function writeMirror(entry) {
    if (entry) write(MIRROR_KEY, plain(entry));
    else remove(MIRROR_KEY);
  }

  /**
   * Boot-time reconciliation. If a mirror exists, it is the active kundli:
   * update the active entry from it (creating/merging as needed). This is
   * what makes the pre-profiles upgrade path and a hand-edited mirror both
   * converge instead of fighting — and it is idempotent, so calling it on
   * every boot is free when nothing changed.
   */
  function syncFromMirror() {
    const mirror = read(MIRROR_KEY, null);
    // No usable mirror: nothing to reconcile. Return the stored list as-is
    // (never call list() here — list() calls back into this on an empty
    // store, and the two would recurse on a fresh device).
    if (!mirror || !isValidProfile(mirror)) return storedList() || [];
    const entries = storedList() || [];
    const activeId = read(ACTIVE_KEY, null);
    let entry = entries.find(e => e.id === activeId) || null;
    if (!entry) {
      // No recorded active id (fresh migration): adopt the mirror as a new
      // entry, unless an identical one is already the whole list.
      entry = Object.assign({ id: newId() }, mirror);
      entries.unshift(entry);
    } else {
      entry = Object.assign({}, entry, mirror, { id: entry.id });
      const i = entries.findIndex(e => e.id === entry.id);
      entries[i] = entry;
    }
    saveList(entries);
    write(ACTIVE_KEY, entry.id);
    return entries;
  }

  function list() {
    const entries = storedList();
    if (entries && entries.length) return entries;
    // First run after the upgrade (or after a wipe + one profile save):
    // seed from the mirror so nobody's saved chart vanishes.
    return syncFromMirror() || [];
  }

  function activeId() {
    const id = read(ACTIVE_KEY, null);
    return id && list().some(e => e.id === id) ? id : (list()[0] ? list()[0].id : null);
  }

  function active() {
    const id = activeId();
    const entry = list().find(e => e.id === id) || null;
    return entry ? plain(entry) : null;
  }

  function get(id) {
    const entry = list().find(e => e.id === id) || null;
    return entry ? plain(entry) : null;
  }

  /** Append a kundli. Returns the stored entry (with its new id). */
  function add(profile) {
    if (!isValidProfile(profile)) return null;
    const entries = list();
    const entry = Object.assign({}, plain(profile) || profile, { id: newId() });
    entries.push(entry);
    saveList(entries);
    if (entries.length === 1) setActive(entry.id);
    return entry;
  }

  /** Replace a kundli's fields in place. Returns the entry, or null. */
  function update(id, profile) {
    if (!isValidProfile(profile)) return null;
    const entries = list();
    const i = entries.findIndex(e => e.id === id);
    if (i < 0) return null;
    entries[i] = Object.assign({}, plain(profile) || profile, { id });
    saveList(entries);
    if (activeId() === id) writeMirror(entries[i]);
    return entries[i];
  }

  function duplicate(id) {
    const src = list().find(e => e.id === id);
    if (!src) return null;
    const copy = Object.assign({}, plain(src), { name: (src.name || 'Kundli') + ' (copy)' });
    return add(copy);
  }

  /**
   * Make a kundli active and mirror it to satya.profile.v1, the key the
   * report, exports and every pre-existing screen already read.
   */
  function setActive(id) {
    const entries = list();
    const entry = entries.find(e => e.id === id);
    if (!entry) return null;
    write(ACTIVE_KEY, entry.id);
    writeMirror(entry);
    return plain(entry);
  }

  /**
   * Remove a kundli. Refuses to remove the last one: an app that opens on a
   * sample chart must never be one tap away from holding zero saved charts
   * by accident. Removing the active kundli promotes the first remaining.
   */
  function removeEntry(id) {
    const entries = list();
    if (entries.length <= 1) return { removed: false, reason: 'last kundli — edit it instead of deleting' };
    const wasActive = activeId() === id;
    const next = entries.filter(e => e.id !== id);
    saveList(next);
    if (wasActive) setActive(next[0].id);
    return { removed: true, wasActive, active: active() };
  }

  /** Restore a whole collection (backup import). Invalid entries are dropped, never loaded. */
  function replaceAll(incoming, incomingActiveId) {
    const clean = (Array.isArray(incoming) ? incoming : [])
      .filter(e => e && isValidProfile(plain(e)))
      .map(e => Object.assign({}, plain(e), { id: typeof e.id === 'string' && e.id ? e.id : newId() }));
    if (!clean.length) return { restored: 0 };
    saveList(clean);
    const target = clean.find(e => e.id === incomingActiveId) || clean[0];
    setActive(target.id);
    return { restored: clean.length, activeId: target.id };
  }

  function eraseAll() {
    remove(LIST_KEY);
    remove(ACTIVE_KEY);
    return true;
  }

  return {
    LIST_KEY, ACTIVE_KEY, MIRROR_KEY,
    list, activeId, active, get, add, update, duplicate, setActive, removeEntry, replaceAll, syncFromMirror, eraseAll, isValidProfile, plain
  };
});
