/**
 * Voice-input tests. Two promises are being kept here: Satya itself never
 * records or sends anything (the module is a wrapper, and the disclosure says
 * so out loud), and a browser without a speech engine gets a plain "type
 * instead", not a dead button. The engine is faked in Node so both paths are
 * testable without a microphone.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../www/js/voice.js');

test('voice: no engine is reported plainly, with a way forward', () => {
  assert.equal(V.supported(), false, 'Node has no speech engine');
  const seen = [];
  const rec = V.listen({ onError: code => seen.push(code) });
  assert.equal(rec, null);
  assert.deepEqual(seen, ['unsupported']);
  assert.match(V.UNSUPPORTED, /Type the question instead/);
  assert.match(V.explain('unsupported'), /no speech input/);
});

test('voice: the disclosure names the browser engine, not Satya, as the cloud risk', () => {
  assert.match(V.DISCLOSURE, /browser's own speech engine/);
  assert.match(V.DISCLOSURE, /cloud-based/);
  assert.match(V.DISCLOSURE, /Satya itself sends nothing/);
  assert.match(V.DISCLOSURE, /never records audio/);
  assert.doesNotMatch(V.DISCLOSURE, /we (send|store|record)/i, 'no claim is made in the app\'s own name');
});

test('voice: the UI language picks the engine locale', () => {
  assert.equal(V.localeFor('en'), 'en-IN');
  assert.equal(V.localeFor('hi'), 'hi-IN');
  assert.equal(V.localeFor('od'), 'or-IN', 'Odia is or-IN for engines too');
  assert.equal(V.localeFor('ta'), 'ta-IN');
  assert.equal(V.localeFor('te'), 'te-IN');
  assert.equal(V.localeFor('bn'), 'bn-IN');
  assert.equal(V.localeFor('fr'), 'en-IN', 'an unknown language falls back to English India');
  assert.equal(V.localeFor(), 'en-IN');
});

test('voice: interim results fill as you speak, the final one settles', () => {
  class FakeRec {
    constructor() { FakeRec.last = this; this.started = false; }
    start() { this.started = true; }
    emit(text, isFinal) {
      this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] });
    }
  }
  global.window = { SpeechRecognition: FakeRec };
  try {
    assert.equal(V.supported(), true);
    const partials = [], finals = [];
    const rec = V.listen({ lang: 'hi-IN', onPartial: t => partials.push(t), onFinal: t => finals.push(t) });
    assert.ok(rec instanceof FakeRec);
    assert.equal(rec.started, true, 'listening actually started');
    assert.equal(rec.lang, 'hi-IN');
    assert.equal(rec.interimResults, true);
    rec.emit('मेरा', false);
    rec.emit('मेरा करियर', false);
    rec.emit('मेरा करियर कैसा रहेगा', true);
    assert.deepEqual(partials, ['मेरा', 'मेरा करियर']);
    assert.deepEqual(finals, ['मेरा करियर कैसा रहेगा']);
    // a blank transcript is never passed on as an answer
    rec.emit('   ', true);
    assert.equal(finals.length, 1);
    // engine errors and the end of the session are reported, not swallowed
    const errors = [];
    let ended = 0;
    const outro = V.listen({ onError: c => errors.push(c), onEnd: () => ended++ });
    outro.onerror({ error: 'not-allowed' });
    assert.deepEqual(errors, ['not-allowed']);
    assert.equal(ended, 0, 'a permission error does not by itself end the session');
    outro.onend();
    assert.equal(ended, 1, 'the session end is reported once');
  } finally {
    delete global.window;
  }
});

test('voice: a hostile engine is a message, never a crash', () => {
  class Broken { start() { throw new Error('nope'); } }
  global.window = { webkitSpeechRecognition: Broken };
  try {
    const codes = [];
    assert.equal(V.listen({ onError: c => codes.push(c) }), null);
    assert.deepEqual(codes, ['start']);
    // and a constructor that throws is handled the same way
    global.window = { SpeechRecognition: function Bad() { throw new Error('denied'); } };
    codes.length = 0;
    assert.equal(V.listen({ onError: c => codes.push(c) }), null);
    assert.deepEqual(codes, ['init']);
  } finally {
    delete global.window;
  }
  // every error code gets a sentence a person can act on
  for (const code of ['not-allowed', 'no-speech', 'audio-capture', 'network', 'aborted', 'mystery']) {
    const text = V.explain(code);
    assert.ok(text.length > 25, code + ' is explained');
    assert.match(text, /[.!]$/, code + ' reads as a sentence');
  }
  assert.match(V.explain('not-allowed'), /Microphone access/, 'the permission refusal is named, not shrugged at');
});
