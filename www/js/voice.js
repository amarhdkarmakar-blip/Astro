/* Satya · स्वर · voice input (UMD, pure)
 *
 * Typing a question in Odia on a phone keyboard is slow, and speaking it is
 * what people actually do. This module is a thin, honest wrapper around the
 * browser's own speech engine — Web Speech API — and nothing else:
 *
 *  • It never records, uploads or stores anything itself. Satya has no server
 *    and makes no network call from this file.
 *  • The *browser's* engine is a different matter: on several browsers that
 *    engine is cloud-based, so the words you speak may leave the device to the
 *    browser vendor. The UI says exactly that in DISCLOSURE, and typing stays
 *    the default.
 *  • Where the API does not exist (Firefox, many Android WebViews, the APK's
 *    embedded browser), it reports `unsupported` rather than failing silently,
 *    and the app falls back to the keyboard.
 *
 * The engine object is resolved at call time, not at load time, so a page can
 * install its own implementation after this file has loaded (the tests do).
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaVoice = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** UI language code → the BCP-47 tag a speech engine expects. */
  const LOCALES = {
    en: 'en-IN', hi: 'hi-IN', od: 'or-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN'
  };

  const DISCLOSURE = 'Voice input uses your browser\'s own speech engine. On several browsers that engine '
    + 'is cloud-based, so the words you speak may be sent to the browser vendor — Satya itself sends nothing, '
    + 'stores nothing and never records audio. Type instead if you would rather not.';

  const UNSUPPORTED = 'This browser has no speech input. Type the question instead — everything works the same.';

  function recognitionCtor() {
    const w = typeof window !== 'undefined' ? window : null;
    if (!w) return null;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    return typeof Ctor === 'function' ? Ctor : null;
  }

  function supported() { return !!recognitionCtor(); }

  function localeFor(code) { return LOCALES[String(code || 'en').toLowerCase().slice(0, 2)] || LOCALES.en; }

  /**
   * Start one dictation.
   *
   * @param {object} opts {lang, onPartial, onFinal, onError, onEnd}
   * @returns {object|null} the recognition object, or null when there is no engine
   *
   * onPartial(text) is called for interim results, onFinal(text) once the engine
   * settles on a phrase, onError(code) with 'unsupported' | the engine's own
   * error code, and onEnd() when the session closes for any reason.
   */
  function listen(opts) {
    const o = opts || {};
    const Ctor = recognitionCtor();
    if (!Ctor) {
      if (typeof o.onError === 'function') o.onError('unsupported');
      return null;
    }
    let rec;
    try {
      rec = new Ctor();
    } catch (err) {
      if (typeof o.onError === 'function') o.onError('init');
      return null;
    }
    rec.lang = o.lang || LOCALES.en;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    rec.onresult = ev => {
      const results = (ev && ev.results) || [];
      for (let i = ev && ev.resultIndex != null ? ev.resultIndex : 0; i < results.length; i++) {
        const result = results[i];
        const text = result && result[0] ? String(result[0].transcript || '').trim() : '';
        if (!text) continue;
        if (result.isFinal) {
          if (typeof o.onFinal === 'function') o.onFinal(text);
        } else if (typeof o.onPartial === 'function') o.onPartial(text);
      }
    };
    rec.onerror = ev => {
      if (typeof o.onError === 'function') o.onError((ev && ev.error) || 'error');
    };
    rec.onend = () => {
      if (typeof o.onEnd === 'function') o.onEnd();
    };
    try {
      rec.start();
    } catch (err) {
      if (typeof o.onError === 'function') o.onError('start');
      return null;
    }
    return rec;
  }

  /** Human-readable reason for an engine error code, in plain language. */
  function explain(code) {
    switch (String(code || '')) {
      case 'unsupported': return UNSUPPORTED;
      case 'not-allowed':
      case 'service-not-allowed': return 'Microphone access was refused. Satya cannot ask twice — allow the microphone in the browser for this page, or type instead.';
      case 'no-speech': return 'Nothing was heard. Tap the microphone again, or type.';
      case 'audio-capture': return 'No microphone was found on this device.';
      case 'network': return 'The browser\'s speech engine needed the network and could not reach it. Typing works offline.';
      case 'aborted': return 'Listening stopped before anything was heard. Tap the microphone again, or type the question.';
      default: return 'Speech input stopped (' + String(code || 'unknown') + '). You can type instead.';
    }
  }

  return { LOCALES, DISCLOSURE, UNSUPPORTED, supported, localeFor, listen, explain, recognitionCtor };
});
