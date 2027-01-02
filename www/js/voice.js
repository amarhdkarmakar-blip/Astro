/* Satya · आवाज़ से प्रश्न · voice input for the Ask box (UMD)
 *
 * Reading aloud shipped in 1.1; speaking the question is the other half of
 * the same loop, and the roadmap's last unfinished accessibility item.
 * The Web Speech API is supported in Chromium browsers and not in others,
 * so this module is built to be absent without trace:
 *
 *   · supported(win) — false means the UI says so plainly and offers typing
 *     instead. Satya never fakes a microphone.
 *   · transcriptFromEvent(ev) — a pure extraction: final results only, so
 *     interim guesses never land in the question box as if they were words.
 *   · createController(win, opts) — recognition lifecycle with the result,
 *     error and end routed to callbacks. All browser-object access goes
 *     through the passed window, which is how the tests drive it with a
 *     fake recogniser in jsdom.
 *
 * Disclosure, because this app's premise is receipts: in Chrome the speech
 * service may process the audio off-device. Satya itself stores and sends
 * nothing — the transcript lands in the same on-device question box as
 * typing — but the button says, in the UI, that the browser's speech
 * service is involved where it is not on-device. An app that audits other
 * people's fine print does not hide its own.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SatyaVoice = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // UI language → BCP-47 speech tag. Same table speakText uses for output,
  // so ears and mouth agree on the language.
  const LANGS = { en: 'en-IN', hi: 'hi-IN', od: 'or-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN' };

  function langFor(code) {
    return LANGS[code] || 'en-IN';
  }

  function ctorOf(win) {
    if (!win) return null;
    return win.SpeechRecognition || win.webkitSpeechRecognition || null;
  }

  function supported(win) {
    return typeof ctorOf(win) === 'function';
  }

  /**
   * Final transcript text from a SpeechRecognitionEvent-shaped object.
   * Interim results are ignored by design; if an engine reports no
   * isFinal flags at all, fall back to the last result so a result is
   * never silently dropped.
   */
  function transcriptFromEvent(ev) {
    if (!ev || !ev.results) return '';
    const parts = [];
    let sawFlag = false;
    let lastText = '';
    for (let i = 0; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (!r) continue;
      if ('isFinal' in r) sawFlag = true;
      const alt = r[0];
      const text = alt && typeof alt.transcript === 'string' ? alt.transcript.trim() : '';
      if (!text) continue;
      lastText = text;
      if (r.isFinal) parts.push(text);
    }
    if (parts.length) return parts.join(' ').replace(/\s+/g, ' ').trim();
    // An engine that explicitly marks results non-final is streaming
    // interims: returning one would leak a guess into the question box.
    // The lastText fallback is only for engines with no isFinal at all.
    return sawFlag ? '' : lastText;
  }

  /**
   * opts: { lang, onFinal(text), onError(err), onEnd() }
   * Returns { start(), stop(), active() } — start() returns false when the
   * engine is unavailable, so the caller can explain instead of failing.
   */
  function createController(win, opts) {
    const o = opts || {};
    let rec = null;
    let listening = false;
    return {
      active() { return listening; },
      start() {
        const Ctor = ctorOf(win);
        if (!Ctor) return false;
        try {
          if (rec) { try { rec.abort(); } catch (e) { /* stale instance */ } }
          rec = new Ctor();
          rec.lang = o.lang || 'en-IN';
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          rec.onresult = ev => {
            const text = transcriptFromEvent(ev);
            if (text && typeof o.onFinal === 'function') o.onFinal(text);
          };
          rec.onerror = ev => {
            listening = false;
            if (typeof o.onError === 'function') {
              o.onError(ev && ev.error ? String(ev.error) : 'speech error');
            }
          };
          rec.onend = () => {
            listening = false;
            if (typeof o.onEnd === 'function') o.onEnd();
          };
          rec.start();
          listening = true;
          return true;
        } catch (err) {
          listening = false;
          if (typeof o.onError === 'function') o.onError(String(err && err.message || err));
          return false;
        }
      },
      stop() {
        if (!rec) { listening = false; return; }
        try { rec.stop(); } catch (e) { /* already stopped */ }
        listening = false;
      }
    };
  }

  return { LANGS, langFor, ctorOf, supported, transcriptFromEvent, createController };
});
