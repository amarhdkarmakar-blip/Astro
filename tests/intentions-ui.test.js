const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..', 'www');
const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330,
  zoneId: 'Asia/Kolkata', autoDst: true, ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

function boot(tab) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(match => match[1]);
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', error => errors.push(error.message));
  vc.on('error', (...args) => errors.push(args.join(' ')));
  const dom = new JSDOM(html, { url: 'http://localhost:8080/', runScripts: 'outside-only', virtualConsole: vc });
  const { window } = dom;
  window.confirm = () => true;
  if (!window.URL.createObjectURL) window.URL.createObjectURL = () => 'blob:test';
  if (!window.URL.revokeObjectURL) window.URL.revokeObjectURL = () => {};
  window.localStorage.setItem('satya.profile.v1', JSON.stringify(PROFILE));
  window.localStorage.setItem('satya.welcomed.v1', '1');
  for (const asset of assets) window.eval(fs.readFileSync(path.join(ROOT, asset), 'utf8'));
  const doc = window.document;
  const click = selector => {
    const element = typeof selector === 'string' ? doc.querySelector(selector) : selector;
    assert.ok(element, 'missing element: ' + selector);
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  if (tab) click(`.tab[data-tab="${tab}"]`);
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

test('reading plans: generate → define evidence → ledger → outcome → backup → erase', () => {
  const { window, doc, click, errors, screen } = boot('ask');
  click('[data-action="generate"]');
  assert.ok(doc.getElementById('intentionForm'), 'the reading offers an observable plan');
  assert.match(screen(), /A date window alone does not prove/);

  doc.getElementById('intentionAction').value = 'Apply for two roles that match my skills';
  doc.getElementById('intentionEvidence').value = 'I receive two interview invitations by the review date';
  doc.getElementById('intentionReviewDate').value = '2099-01-01';
  doc.getElementById('intentionForm').requestSubmit();
  assert.equal(window.SatyaLedger.getIntentions().length, 1);
  assert.match(screen(), /Your reading plan is saved/);
  assert.match(screen(), /tracked separately from claim accuracy/);

  click('[data-action="goto"][data-focus="ledger-plans"]');
  assert.equal(doc.getElementById('app').dataset.tab, 'ledger');
  assert.ok(doc.getElementById('ledger-plans'));
  assert.match(screen(), /Apply for two roles that match my skills/);
  assert.match(screen(), /separate from astrology claims/);

  click('[data-action="resolve-intention"]');
  const outcome = doc.getElementById('intentionOutcomeForm');
  assert.ok(outcome);
  outcome.querySelector('[name="status"]').value = 'completed';
  outcome.querySelector('[name="note"]').value = 'Both interview invitations arrived.';
  outcome.requestSubmit();
  assert.equal(window.SatyaLedger.getIntentions()[0].status, 'completed');
  assert.equal(window.SatyaLedger.scorecard().total, 0, 'a personal goal is not an astrology claim');
  assert.match(screen(), /Both interview invitations arrived/);

  const exported = JSON.parse(window.SatyaLedger.exportEntries());
  assert.equal(exported.intentions.length, 1);
  assert.equal(exported.entries.length, 0);

  click('[data-tab="more"]');
  click('[data-action="wipe-all"]');
  assert.equal(window.SatyaLedger.getIntentions().length, 0);
  assert.equal(window.localStorage.getItem(window.SatyaLedger.INTENTIONS_KEY), null);
  assert.deepEqual(errors, []);
});

test('reading plans: a due review date appears as a Today reminder and opens the Ledger', () => {
  const { window, doc, click, errors, screen } = boot('today');
  window.SatyaLedger.addIntention({
    topic: 'career', readingHash: '37ba8cc8', profileName: 'Aarav', profileKey: 'birth-profile-key',
    action: 'Apply for two roles that match my skills',
    evidence: 'I receive two interview invitations by the review date',
    reviewDate: '2000-01-01'
  }, { today: '2000-01-01' });
  click('.tab[data-tab="chart"]');
  click('.tab[data-tab="today"]');
  assert.match(screen(), /1 plan ready for review/);
  assert.match(screen(), /Review 1 reading plan/);
  click('[data-action="goto"][data-focus="ledger-plans"]');
  assert.equal(doc.getElementById('app').dataset.tab, 'ledger');
  assert.match(screen(), /Review due/);
  assert.deepEqual(errors, []);
});

test('reading plans: changing the active kundli retires readings from the previous person', () => {
  const { doc, click, errors, screen } = boot('ask');
  click('[data-action="generate"]');
  assert.match(screen(), /Your evidence-backed reading/);
  click('#profileChip');
  const form = doc.getElementById('profileForm');
  form.querySelector('[name="name"]').value = 'Aarav Updated';
  form.requestSubmit();
  click('[data-tab="ask"]');
  assert.doesNotMatch(screen(), /Your evidence-backed reading/, 'no stale reading is re-labelled for the new person');
  assert.match(screen(), /Choose a topic and generate a reading/);
  assert.deepEqual(errors, []);
});

test('navigation: tabs expose selected state and a labelled tab panel', () => {
  const { doc, click, errors } = boot('today');
  assert.equal(doc.querySelector('.tabbar').getAttribute('role'), 'tablist');
  assert.equal(doc.querySelector('.tab').getAttribute('role'), 'tab');
  assert.equal(doc.querySelector('.tab[data-tab="today"]').getAttribute('aria-selected'), 'true');
  assert.equal(doc.querySelector('.tab[data-tab="today"]').getAttribute('aria-current'), 'page');
  assert.equal(doc.getElementById('screen').getAttribute('role'), 'tabpanel');
  assert.equal(doc.getElementById('screen').getAttribute('aria-labelledby'), 'tab-today');
  assert.equal(doc.getElementById('main-content').tagName, 'MAIN');
  click('.tab[data-tab="chart"]');
  assert.equal(doc.querySelector('.tab[data-tab="today"]').getAttribute('aria-selected'), 'false');
  assert.equal(doc.querySelector('.tab[data-tab="today"]').hasAttribute('aria-current'), false);
  assert.equal(doc.querySelector('.tab[data-tab="chart"]').getAttribute('aria-selected'), 'true');
  assert.equal(doc.querySelector('.tab[data-tab="chart"]').getAttribute('aria-current'), 'page');
  assert.equal(doc.getElementById('screen').getAttribute('aria-labelledby'), 'tab-chart');
  assert.deepEqual(errors, []);
});

test('navigation: the visible More tab represents Ledger and Audit on the compact dock', () => {
  const { doc, window, click, errors } = boot('today');
  window.matchMedia = query => ({
    matches: query === '(max-width: 820px)',
    media: query,
    addEventListener() {},
    addListener() {}
  });
  click('.tab[data-tab="more"]');
  click('[data-action="navigate"][data-value="audit"]');
  assert.equal(doc.getElementById('screen').getAttribute('aria-labelledby'), 'tab-more');
  assert.equal(doc.querySelector('.tab[data-tab="more"]').getAttribute('aria-selected'), 'true');
  assert.equal(doc.querySelector('.tab[data-tab="more"]').getAttribute('aria-current'), 'page');
  assert.equal(doc.querySelector('.tab[data-tab="more"]').tabIndex, 0);
  assert.equal(doc.querySelector('.tab[data-tab="audit"]').getAttribute('aria-selected'), 'false');
  assert.equal(doc.querySelector('.tab[data-tab="audit"]').tabIndex, -1);
  assert.deepEqual(errors, []);
});
