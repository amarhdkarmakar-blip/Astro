/* Satya · सूचना · factual reminders — dated events, never dread (UMD, pure)
 *
 * Every big astrology app pushes: "Saturn is angry, chat now". Satya pushes
 * nothing, because a push that cannot be checked is just a meter with better
 * timing. What it can do — all on this device, from facts the app already
 * computed — is tell you when a dated, checkable thing is about to happen:
 *
 *   · the running Vimshottari period changes (the next antardasha within
 *     60 days, the next mahadasha within your horizon);
 *   · a Prediction Ledger claim's checkable window closes, or has closed
 *     (so the accountability loop actually gets closed, not just opened);
 *   · Rahu Kaal begins today, or is running now, at your place;
 *   · the next exact transit contacts and slow-graha sign ingresses from
 *     the Year Ahead engine, bisected to the second.
 *
 * Each item carries its source line and a stable id. The id is what makes
 * browser notifications safe to fire: an item is notified once, ever, until
 * the user erases it. No network, no account, no push service — the browser
 * Notification API is the only door, it is opt-in, and the in-app list works
 * whether or not permission was granted.
 *
 * The inputs are deliberately already-computed shapes (chart.dasha majors,
 * ledger entries, year-ahead contacts, the panchang-plus Rahu Kaal window
 * with its instant supplied by the caller), so this module stays a pure
 * function of facts and can be tested against a synthetic sky.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaReminders = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 86400000;
  const STORAGE_KEY = 'satya.reminders.v1';
  const KINDS = ['dasha', 'ledger', 'rahu', 'contacts'];

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8);
  }

  const iso = ms => (isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '—');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  /**
   * Preferences arrive from storage or a backup file — both untrusted.
   * Anything that is not a recognised boolean kind switch or a sane
   * horizon falls back to the default, and the notified-id list is capped
   * so a restored file cannot grow storage without bound.
   */
  function normalisePrefs(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const horizonDays = isFinite(Number(r.horizonDays))
      ? clamp(Math.trunc(Number(r.horizonDays)), 7, 365) : 90;
    const notified = Array.isArray(r.notified)
      ? r.notified.filter(x => typeof x === 'string').slice(-200) : [];
    const out = { horizonDays, notified };
    for (const k of KINDS) out[k] = r[k] === undefined ? true : r[k] === true;
    out.notify = r.notify === true;
    return out;
  }

  function item(kind, atMs, title, detail, source, extra) {
    const it = Object.assign({
      kind, atMs: Math.round(atMs), dateISO: iso(atMs), title, detail, source
    }, extra || {});
    it.id = hash(kind + '|' + it.atMs + '|' + title);
    return it;
  }

  /**
   * Build the reminder list.
   * input: {
   *   majors:    chart.dasha.major — [{lord, start, end, antardashas:[{lord,start,end}]}]
   *   entries:   ledger entries — [{id, status, statement, window:{start,end}}]
   *   contacts:  year-ahead contacts — [{graha, pointLabel, aspectLabel, at, activated}]
   *   ingresses: year-ahead ingresses — [{graha, at, fromSignName, toSignName}]
   *   rahu:      {atMs, endAtMs, start, end, running} — today's window at this place
   * }
   */
  function build(input, nowMs, prefsRaw) {
    const now = isFinite(nowMs) ? nowMs : Date.now();
    const prefs = normalisePrefs(prefsRaw);
    const horizonMs = prefs.horizonDays * DAY;
    const inp = input || {};
    const items = [];

    if (prefs.dasha && Array.isArray(inp.majors)) {
      // Future period boundaries only: a reminder about a change that
      // already happened is a bug, not a nudge.
      let pendingMaha = null;
      for (const m of inp.majors) {
        if (!m || !isFinite(m.start)) continue;
        if (m.start > now && m.start <= now + horizonMs) {
          items.push(item('dasha', m.start,
            `${m.lord} mahadasha begins`,
            `Your Vimshottari mahadasha changes to ${m.lord} on ${iso(m.start)}.`,
            'Vimshottari dasha, Moon-based balance at birth', {}));
        }
        if (m.start <= now && now < m.end) pendingMaha = m;
      }
      if (pendingMaha && Array.isArray(pendingMaha.antardashas)) {
        for (const a of pendingMaha.antardashas) {
          if (a && isFinite(a.start) && a.start > now && a.start <= now + 60 * DAY) {
            items.push(item('dasha', a.start,
              `${pendingMaha.lord}–${a.lord} antardasha begins`,
              `Your running ${pendingMaha.lord} mahadasha moves into ${a.lord} antardasha on ${iso(a.start)}.`,
              'Vimshottari antardasha', {}));
          }
        }
      }
    }

    if (prefs.ledger && Array.isArray(inp.entries)) {
      for (const e of inp.entries) {
        if (!e || e.status !== 'pending' || !e.window || !isFinite(Date.parse(e.window.end))) continue;
        const endMs = Date.parse(e.window.end);
        const label = String(e.statement || 'A logged claim').slice(0, 90);
        if (endMs <= now) {
          items.push(item('ledger', endMs,
            'A claim is due to resolve',
            `The checkable window for “${label}” closed on ${iso(endMs)}. Mark it confirmed or not happened in the Ledger.`,
            'Prediction Ledger — your own logged claims', { entryId: e.id || null, due: true }));
        } else if (endMs <= now + 7 * DAY) {
          items.push(item('ledger', endMs,
            'A claim window closes soon',
            `The checkable window for “${label}” closes on ${iso(endMs)}.`,
            'Prediction Ledger — your own logged claims', { entryId: e.id || null }));
        }
      }
    }

    if (prefs.rahu && inp.rahu && isFinite(inp.rahu.atMs)) {
      const r = inp.rahu;
      if (r.running) {
        items.push(item('rahu', now,
          'Rahu Kaal is running now',
          `Rahu Kaal at your place runs ${r.start}–${r.end} today; it is in force at this minute.`,
          'Panchang at your place — the weekday Rahu Kaal window', { due: true }));
      } else if (r.atMs > now && r.atMs <= now + DAY) {
        items.push(item('rahu', r.atMs,
          'Rahu Kaal today',
          `Rahu Kaal at your place today: ${r.start}–${r.end}.`,
          'Panchang at your place — the weekday Rahu Kaal window', {}));
      }
    }

    if (prefs.contacts) {
      const future = (Array.isArray(inp.contacts) ? inp.contacts : [])
        .filter(c => c && isFinite(c.at) && c.at >= now && c.at <= now + horizonMs)
        .sort((a, b) => a.at - b.at)
        .slice(0, 3);
      for (const c of future) {
        items.push(item('contacts', c.at,
          `${c.graha} ${c.aspectLabel || ''} ${c.pointLabel || 'natal point'}`.replace(/\s+/g, ' ').trim(),
          `${c.graha} reaches the ${c.aspectLabel || ''} degree of your ${c.pointLabel || ''} on ${iso(c.at)}${c.activated ? ' — marked activated because the running dasha names the same graha (reason printed in Year Ahead)' : ''}. A degree, not a prediction.`,
          'Year Ahead — exact transit contact, bisected to the second', {}));
      }
      const nextIng = (Array.isArray(inp.ingresses) ? inp.ingresses : [])
        .filter(g => g && isFinite(g.at) && g.at >= now && g.at <= now + horizonMs)
        .sort((a, b) => a.at - b.at)
        .slice(0, 2);
      for (const g of nextIng) {
        items.push(item('contacts', g.at,
          `${g.graha} enters ${g.toSignName}`,
          `${g.graha} changes sign from ${g.fromSignName} to ${g.toSignName} on ${iso(g.at)}${g.retrograde ? ' (crossing while retrograde)' : ''}.`,
          'Year Ahead — slow-graha sign ingress', {}));
      }
    }

    const seen = new Set();
    const deduped = items.filter(it => {
      if (seen.has(it.id)) return false;
      seen.add(it.id);
      return true;
    }).sort((a, b) => a.atMs - b.atMs);

    return {
      items: deduped,
      due: deduped.filter(it => it.due || it.atMs <= now),
      upcoming: deduped.filter(it => !it.due && it.atMs > now),
      count: deduped.length,
      horizonDays: prefs.horizonDays,
      hash: hash(deduped.map(it => it.id).join(',') + '|' + Math.floor(now / DAY))
    };
  }

  /** Items a notification may fire for: due now, and never notified before. */
  function notifiable(result, prefsRaw) {
    const prefs = normalisePrefs(prefsRaw);
    if (!prefs.notify) return [];
    const already = new Set(prefs.notified);
    return (result && result.due ? result.due : [])
      .filter(it => !already.has(it.id));
  }

  /** Preferences to persist after firing: append ids, keep the list capped. */
  function recordNotified(prefsRaw, items) {
    const prefs = normalisePrefs(prefsRaw);
    const already = new Set(prefs.notified);
    for (const it of items || []) if (it && it.id && !already.has(it.id)) { prefs.notified.push(it.id); already.add(it.id); }
    prefs.notified = prefs.notified.slice(-200);
    return prefs;
  }

  return { build, normalisePrefs, notifiable, recordNotified, hash, KINDS, STORAGE_KEY };
});
