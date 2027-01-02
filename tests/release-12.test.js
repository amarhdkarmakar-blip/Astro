/**
 * Release 1.2 UI tests: Janma-naam naming card, Reminders card + toggles,
 * voice input in Ask (fake recogniser, and absent-engine fallback), and
 * erase-all owning the reminders key. Boots the real index.html in jsdom.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('release-1.2 UI tests (skipped: jsdom not installed)', () => {});
}

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar', latitude: 20.2961,
  longitude: 85.8245, utcOffsetMinutes: 330, zoneId: 'Asia/Kolkata', autoDst: true,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

const ROOT = path.join(__dirname, '..', 'www');
function boot(opts) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script\s+src="([^\"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  window.localStorage.setItem('satya.profile.v1', JSON.stringify(PROFILE));
  window.localStorage.setItem('satya.welcomed.v1', '1');
  if (opts && opts.voice) {
    window.__recs = [];
    window.SpeechRecognition = class {
      constructor() { window.__recs.push(this); }
      start() {}
      stop() { this.stopped = true; }
      abort() {}
    };
  }
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('1.2 UI: Today carries the Reminders card and its toggles persist on-device', () => {
    const { window, doc, click, errors, screen } = boot({});
    click('[data-tab="today"]');
    assert.match(screen(), /Reminders/, 'reminders card on Today');
    assert.match(screen(), /Dated facts computed on this device/);
    const toggle = doc.querySelector('[data-action="reminder-toggle"][data-value="rahu"]');
    assert.ok(toggle, 'rahu kind toggle exists');
    click(toggle);
    const saved = JSON.parse(window.localStorage.getItem('satya.reminders.v1'));
    assert.equal(saved.rahu, false, 'toggle persisted');
    assert.equal(saved.dasha, true, 'other kinds untouched');
    assert.match(screen(), /Rahu Kaal today off|Rahu Kaal today<\/button>/, 'card re-rendered with the new state');
    assert.deepEqual(errors, []);
  });

  test('1.2 UI: Chart naming card prints the janma syllable and checks a name', () => {
    const { doc, click, errors, screen } = boot({});
    click('[data-tab="chart"]');
    assert.match(screen(), /Janma-naam/, 'naming card present');
    assert.match(screen(), /Revati pada \d/, 'janma nakshatra from the sample chart');
    assert.match(screen(), /full 108-syllable table/);
    const input = doc.getElementById('namingInput');
    assert.ok(input, 'name input exists');
    input.value = 'Devika';
    click('[data-action="naming-check"]');
    assert.match(screen(), /Krittika|janma-pada|same nakshatra|same Moon sign|different nakshatra/, 'a verdict line is printed for the checked name');
    input.value = 'Aarav';
    // re-query: render replaced the card DOM
    doc.getElementById('namingInput').value = 'Aarav';
    click('[data-action="naming-check"]');
    assert.match(screen(), /Krittika/, 'Aarav reads as Krittika pada 1, against the printed table');
    assert.deepEqual(errors, []);
  });

  test('1.2 UI: Ask by voice fills the question box from a final transcript', () => {
    const { window, doc, click, errors } = boot({ voice: true });
    click('[data-tab="ask"]');
    const btn = doc.querySelector('[data-action="voice-input"]');
    assert.ok(btn, 'voice button exists when a recogniser is present');
    click(btn);
    assert.equal(window.__recs.length, 1, 'a recogniser was created');
    window.__recs[0].onresult({ results: [{ isFinal: true, 0: { transcript: 'will my career grow' } }] });
    assert.equal(doc.getElementById('questionInput').value, 'will my career grow');
    assert.deepEqual(errors, []);
  });

  test('1.2 UI: without speech recognition Ask says so and typing still works', () => {
    const { doc, click, errors, screen } = boot({});
    click('[data-tab="ask"]');
    assert.equal(doc.querySelector('[data-action="voice-input"]'), null, 'no fake microphone button');
    assert.match(screen(), /Voice input needs a browser/);
    assert.ok(doc.getElementById('questionInput'), 'textarea still there');
    assert.deepEqual(errors, []);
  });

  test('1.2 UI: Erase everything owns the reminders key too', () => {
    const { window, click, errors } = boot({});
    window.localStorage.setItem('satya.reminders.v1', JSON.stringify({ notify: true }));
    click('[data-tab="more"]');
    click('[data-action="wipe-all"]');
    assert.equal(window.localStorage.getItem('satya.reminders.v1'), null, 'reminders erased with everything else');
    assert.deepEqual(errors, []);
  });
}
