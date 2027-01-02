/* Voice input: transcript extraction, engine detection, controller lifecycle. */
const test = require('node:test');
const assert = require('node:assert/strict');
const VOICE = require('../www/js/voice.js');

test('voice: only final results land in the transcript', () => {
  const ev = { results: [
    { isFinal: false, 0: { transcript: 'will my care' } },
    { isFinal: true, 0: { transcript: 'will my career grow?' } }
  ] };
  assert.equal(VOICE.transcriptFromEvent(ev), 'will my career grow?');
  const two = { results: [
    { isFinal: true, 0: { transcript: 'first part' } },
    { isFinal: true, 0: { transcript: 'second part' } }
  ] };
  assert.equal(VOICE.transcriptFromEvent(two), 'first part second part');
});

test('voice: an engine with no isFinal flags still yields its last result', () => {
  const ev = { results: [{ 0: { transcript: 'hello' } }] };
  assert.equal(VOICE.transcriptFromEvent(ev), 'hello');
  assert.equal(VOICE.transcriptFromEvent({ results: [] }), '');
  assert.equal(VOICE.transcriptFromEvent(null), '');
  assert.equal(VOICE.transcriptFromEvent({}), '');
});

test('voice: support detection covers standard and webkit constructors, nothing else', () => {
  class Fake {}
  assert.equal(VOICE.supported({ SpeechRecognition: Fake }), true);
  assert.equal(VOICE.supported({ webkitSpeechRecognition: Fake }), true);
  assert.equal(VOICE.supported({}), false);
  assert.equal(VOICE.supported(null), false);
  assert.equal(VOICE.supported({ SpeechRecognition: 'nope' }), false);
});

test('voice: language tags follow the UI language, English is the fallback', () => {
  assert.equal(VOICE.langFor('hi'), 'hi-IN');
  assert.equal(VOICE.langFor('od'), 'or-IN');
  assert.equal(VOICE.langFor('ta'), 'ta-IN');
  assert.equal(VOICE.langFor('xx'), 'en-IN');
  assert.equal(VOICE.langFor(undefined), 'en-IN');
});

test('voice: controller drives a recogniser and routes final text, errors and end', () => {
  const instances = [];
  class FakeRec {
    constructor() { instances.push(this); this.stopped = false; }
    start() { this.started = true; }
    stop() { this.stopped = true; }
    abort() {}
  }
  const finals = [], errors = [];
  let ended = 0;
  const win = { SpeechRecognition: FakeRec };
  const ctrl = VOICE.createController(win, {
    lang: 'hi-IN',
    onFinal: t => finals.push(t),
    onError: e => errors.push(e),
    onEnd: () => { ended++; }
  });
  assert.equal(ctrl.active(), false);
  assert.equal(ctrl.start(), true);
  assert.equal(ctrl.active(), true);
  const rec = instances[0];
  assert.equal(rec.lang, 'hi-IN');
  assert.equal(rec.interimResults, false);
  assert.equal(rec.maxAlternatives, 1);

  rec.onresult({ results: [{ isFinal: false, 0: { transcript: 'part' } }] });
  assert.deepEqual(finals, [], 'interim guesses never reach the question box');
  rec.onresult({ results: [{ isFinal: true, 0: { transcript: 'नमस्ते दुनिया' } }] });
  assert.deepEqual(finals, ['नमस्ते दुनिया']);

  rec.onerror({ error: 'not-allowed' });
  assert.deepEqual(errors, ['not-allowed']);
  assert.equal(ctrl.active(), false);
  rec.onend();
  assert.equal(ended, 1);

  ctrl.start();
  ctrl.stop();
  assert.equal(instances[1].stopped, true);
});

test('voice: no engine means start() declines instead of throwing', () => {
  const ctrl = VOICE.createController({}, { onError: () => assert.fail('should not error') });
  assert.equal(ctrl.start(), false);
  assert.equal(ctrl.active(), false);
  ctrl.stop(); // must not throw with no recogniser
});
