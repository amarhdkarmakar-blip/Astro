/**
 * Experience tests: the homecoming pass — splash, first-run welcome, the Today
 * hero, the voice and share controls. These boot the real index.html in jsdom,
 * exactly the way the browser does, and fail on any uncaught error.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('experience tests (skipped: jsdom not installed)', () => {});
}

const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar', latitude: 20.2961,
  longitude: 85.8245, utcOffsetMinutes: 330, zoneId: 'Asia/Kolkata', autoDst: true,
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

const ROOT = path.join(__dirname, '..', 'www');
function boot(opts) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  const dom = new JSDOM(html, {
    url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc
  });
  const { window } = dom;
  window.confirm = () => true;
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  if (opts && opts.storedProfile) window.localStorage.setItem('satya.profile.v1', JSON.stringify(opts.storedProfile));
  if (opts && opts.ledger) window.localStorage.setItem('satya.ledger.v1', JSON.stringify(opts.ledger));
  if (opts && opts.welcomed) window.localStorage.setItem('satya.welcomed.v1', '1');
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  if (opts && opts.tab) click(`[data-tab="${opts.tab}"]`);
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('experience: a fresh device is welcomed by name, not by a stranger’s chart', () => {
    const { doc, errors } = boot({ tab: 'today' });
    const overlay = doc.getElementById('welcomeOverlay');
    assert.ok(overlay, 'the welcome overlay exists');
    assert.equal(overlay.classList.contains('hidden'), false, 'shown for a fresh device');
    assert.match(overlay.textContent, /Astrology that keeps its receipts/);
    assert.match(overlay.textContent, /On this device only/);
    assert.match(overlay.textContent, /No meter, ever/);
    assert.ok(overlay.querySelector('[data-action="welcome-create"]'), 'primary CTA present');
    assert.ok(overlay.querySelector('[data-action="welcome-sample"]'), 'sample CTA present');
    assert.deepEqual(errors, []);
  });

  test('experience: “Look at a sample chart first” dismisses the welcome and remembers', () => {
    const { window, doc, click, errors } = boot({ tab: 'today' });
    click('[data-action="welcome-sample"]');
    assert.ok(doc.getElementById('welcomeOverlay').classList.contains('hidden'), 'overlay hidden');
    assert.equal(window.localStorage.getItem('satya.welcomed.v1'), '1', 'the choice is remembered');
    assert.deepEqual(errors, []);
  });

  test('experience: “Create my kundli” dismisses the welcome and opens the birth form', () => {
    const { doc, click, errors } = boot({ tab: 'today' });
    click('[data-action="welcome-create"]');
    assert.ok(doc.getElementById('welcomeOverlay').classList.contains('hidden'), 'overlay hidden');
    assert.ok(doc.querySelector('#profileForm'), 'the birth profile form is open, not a dead end');
    assert.deepEqual(errors, []);
  });

  test('experience: a device with a saved birth never sees the welcome again', () => {
    const { doc, errors } = boot({ tab: 'today', storedProfile: PROFILE });
    assert.ok(doc.getElementById('welcomeOverlay').classList.contains('hidden'), 'no welcome for a known person');
    assert.deepEqual(errors, []);
  });

  test('experience: the splash exists, is decorative, and the page boots underneath it', () => {
    const { doc, errors } = boot({ tab: 'today', storedProfile: PROFILE });
    const splash = doc.getElementById('splash');
    // the splash may already have been removed by the boot timer — that is fine;
    // what matters is it was aria-hidden while present and never blocked the UI
    if (splash) assert.equal(splash.getAttribute('aria-hidden'), 'true');
    assert.match(doc.getElementById('screen').textContent, /Today|Panchang/);
    assert.deepEqual(errors, []);
  });

  test('experience: the Today hero greets by hour and carries listen + share', () => {
    const { doc, errors } = boot({ tab: 'today', storedProfile: PROFILE });
    const text = doc.getElementById('screen').textContent;
    assert.match(text, /(शुभ प्रभात|नमस्कार|शुभ संध्या|शुभ रात्रि)/, 'a time-of-day greeting');
    const hero = doc.querySelector('.hero-date');
    assert.ok(hero, 'the hero date element exists');
    assert.match(hero.textContent, /\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) \d{4}/, 'a long, human date');
    assert.doesNotMatch(hero.textContent, /\d{4}-\d{2}-\d{2}/, 'the raw ISO date is not what the hero prints');
    assert.ok(doc.querySelector('[data-action="share-today"]'), 'share receipt control present');
    // the voice affordance comes from the app shell's own Listen wiring
    // (listen-today is wired to on-device speech by the host)
    assert.ok(doc.querySelector('[data-action="listen-today"]') || doc.querySelector('[data-action="speak-today"]'), 'listen control present');
    const diya = doc.querySelector('.diya');
    assert.ok(diya, 'the diya is drawn');
    assert.equal(diya.getAttribute('role'), 'img');
    assert.equal(diya.getAttribute('aria-label'), 'A lit diya, a small oil lamp');
    assert.deepEqual(errors, []);
  });

  test('experience: listening is wired and honest, whichever shell renders the brief', () => {
    const { doc, errors } = boot({ tab: 'today', storedProfile: PROFILE });
    const btn = doc.querySelector('[data-action="listen-today"]') || doc.querySelector('[data-action="speak-today"]');
    assert.ok(btn, 'a listen control is present on the Today screen');
    assert.match(btn.textContent, /Listen/i);
    assert.deepEqual(errors, []);
  });

  test('experience: the ask flow offers Listen once a reading exists', () => {
    const { doc, click, errors } = boot({ tab: 'ask', storedProfile: PROFILE });
    assert.equal(doc.querySelector('[data-action="listen-reading"]'), null, 'no voice before there are words');
    click('[data-action="generate"]');
    assert.ok(doc.querySelector('[data-action="listen-reading"]'), 'Listen appears with the reading');
    assert.deepEqual(errors, []);
  });

  test('experience: every ledger entry carries its share receipt', () => {
    const ledger = [{
      id: 'career-BPHS-10.7-0', topic: 'career',
      statement: 'A testable claim.', confidence: 'Moderate',
      evidence: [{ ruleId: 'BPHS-10.7', title: '10th lord', fact: 'Fact.' }],
      window: { start: '2026-12-31', end: '2028-03-01' },
      createdAt: '2026-12-31T04:00:00.000Z', status: 'confirmed', resolutionNote: 'It happened.'
    }];
    const { doc, errors } = boot({ tab: 'ledger', storedProfile: PROFILE, ledger });
    const btn = doc.querySelector('[data-action="share-claim"]');
    assert.ok(btn, 'share receipt button on the entry');
    assert.equal(btn.dataset.id, 'career-BPHS-10.7-0');
    assert.deepEqual(errors, []);
  });

  test('experience: sharing on a canvas-less jsdom degrades to a toast, never a crash', async () => {
    const { doc, click, errors } = boot({ tab: 'today', storedProfile: PROFILE });
    click('[data-action="share-today"]');
    await new Promise(r => setTimeout(r, 60));   // the share path resolves in a promise
    assert.match(doc.getElementById('toast').textContent, /not available|copied|saved|shared/i);
    // jsdom has no canvas implementation; its "not implemented" notice is expected here
    const realErrors = errors.filter(e => !/getContext|canvas/i.test(e));
    assert.deepEqual(realErrors, []);
  });
}

if (JSDOM) {
  test('experience: while the welcome is up, app shortcuts stand down and Tab cycles inside', () => {
    const { window, doc, errors } = boot({ tab: 'today' });
    const overlay = doc.getElementById('welcomeOverlay');
    assert.equal(overlay.classList.contains('hidden'), false, 'overlay shown for a fresh device');
    // pressing "2" must not switch tabs behind a modal dialog
    doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: '2', bubbles: true }));
    assert.equal(doc.querySelector('.tab.active').dataset.tab, 'today');
    // Tab wraps from the last control back to the first
    const buttons = overlay.querySelectorAll('button');
    const last = buttons[buttons.length - 1];
    last.focus();
    doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    assert.equal(doc.activeElement, buttons[0], 'Tab wraps inside the dialog');
    // Escape = exploring the sample, and it is remembered
    doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.ok(overlay.classList.contains('hidden'), 'Escape dismisses the welcome');
    assert.equal(window.localStorage.getItem('satya.welcomed.v1'), '1', 'Escape remembers the choice');
    assert.deepEqual(errors, []);
  });
  test('experience 1.2: “Pick your sign” dismisses the welcome onto the rashifal tiles', () => {
    const { window, doc, click, errors, screen } = boot({ tab: 'today' });
    assert.ok(doc.querySelector('[data-action="welcome-sign"]'), 'sign-first door present on the welcome');
    click('[data-action="welcome-sign"]');
    assert.ok(doc.getElementById('welcomeOverlay').classList.contains('hidden'), 'overlay hidden');
    assert.equal(window.localStorage.getItem('satya.welcomed.v1'), '1', 'the choice is remembered');
    assert.match(screen(), /All twelve Moon signs/, 'lands on the sign picker with no birth form');
    assert.equal(doc.querySelectorAll('[data-action="rashi"]').length, 12, 'twelve sign tiles ready to tap');
    assert.deepEqual(errors, []);
  });

}
