/**
 * Family kundlis + Find anything + Today current-place/listen, driven
 * through the real index.html in jsdom (same boot contract as ui.test.js:
 * the script list comes from the shipped page, never a hand-copied one).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch {
  test('family UI tests (skipped: jsdom not installed)', () => {});
}

const ROOT = path.join(__dirname, '..', 'www');
const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, zoneId: 'Asia/Kolkata',
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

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
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    return el;
  };
  const startTab = (opts && opts.tab) || 'chart';
  if (startTab !== 'today') click(`[data-tab="${startTab}"]`);
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent };
}

if (JSDOM) {
  test('family: a second kundli can be added, shown, and switched back from', () => {
    const b = boot({ storedProfile: PROFILE });
    b.click('[data-action="manage-profiles"]');
    assert.match(b.doc.getElementById('sheet').textContent, /Your kundlis/);
    assert.match(b.doc.getElementById('sheet').textContent, /Aarav/);
    assert.equal(b.window.SatyaProfiles.list().length, 1, 'the saved profile migrated into the collection');

    b.click('[data-action="new-profile"]');
    const form = b.doc.getElementById('profileForm');
    assert.ok(form, 'new-kundli form opens from the manager');
    assert.match(b.doc.getElementById('sheet').textContent, /New kundli/);
    form.querySelector('[name="name"]').value = 'Priya';
    form.querySelector('[name="date"]').value = '1998-01-02';
    form.querySelector('[name="time"]').value = '03:04';
    form.querySelector('[name="placeName"]').value = 'Cuttack, Odisha';
    form.querySelector('[name="latitude"]').value = '20.4625';
    form.querySelector('[name="longitude"]').value = '85.8830';
    form.querySelector('[name="utcOffsetMinutes"]').value = '330';
    form.requestSubmit();

    assert.equal(b.window.SatyaProfiles.list().length, 2);
    assert.equal(b.window.SatyaLedger.getProfile().name, 'Priya', 'the new kundli became the active mirror');
    assert.match(b.doc.getElementById('profileChip').textContent, /Priya/);

    b.click('[data-action="manage-profiles"]');
    const sw = b.doc.querySelector('[data-action="switch-profile"]');
    assert.ok(sw, 'the inactive kundli offers Switch');
    sw.dispatchEvent(new b.window.MouseEvent('click', { bubbles: true }));
    assert.match(b.doc.getElementById('profileChip').textContent, /Aarav/);
    assert.equal(b.window.SatyaLedger.getProfile().name, 'Aarav');
    assert.deepEqual(b.errors, []);
  });

  test('family: copy and delete work; the last kundli cannot be deleted', () => {
    const b = boot({ storedProfile: PROFILE });
    b.click('[data-action="manage-profiles"]');
    b.click('[data-action="duplicate-profile"]');
    assert.equal(b.window.SatyaProfiles.list().length, 2);
    assert.match(b.doc.getElementById('sheet').textContent, /\(copy\)/);
    // delete the copy (non-active): confirm() is stubbed true in boot
    const delBtns = [...b.doc.querySelectorAll('[data-action="delete-profile"]')];
    assert.equal(delBtns.length, 2);
    const copyRow = delBtns.find(x => x.closest('.profile-row').textContent.includes('(copy)'));
    copyRow.dispatchEvent(new b.window.MouseEvent('click', { bubbles: true }));
    assert.equal(b.window.SatyaProfiles.list().length, 1);
    assert.match(b.doc.getElementById('profileChip').textContent, /Aarav/, 'active chart untouched by deleting the copy');
    const lastDelete = b.doc.querySelector('[data-action="delete-profile"]');
    assert.ok(lastDelete.disabled, 'with one kundli left, Delete is disabled — edit, don’t destroy');
    assert.deepEqual(b.errors, []);
  });

  test('search: Ctrl+K opens Find anything; a hit lands on its section with focus', () => {
    const b = boot({ storedProfile: PROFILE });
    b.doc.dispatchEvent(new b.window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
    const input = b.doc.getElementById('searchInput');
    assert.ok(input, 'Ctrl+K opened the search sheet');
    input.value = 'sade sati';
    input.dispatchEvent(new b.window.Event('input', { bubbles: true }));
    const hit = b.doc.querySelector('[data-action="goto"][data-target="more-gochar"]');
    assert.ok(hit, 'search finds the Sade Sati section');
    hit.dispatchEvent(new b.window.MouseEvent('click', { bubbles: true }));
    assert.equal(b.doc.querySelector('.tab[data-tab="more"]').getAttribute('aria-current'), 'page');
    assert.equal(b.doc.activeElement.id, 'more-gochar', 'focus lands on the section, not the top of a 15-section page');
    // a query with no matches says so instead of showing stale results
    b.click('[data-action="open-search"]');
    const again = b.doc.getElementById('searchInput');
    again.value = 'zzzzqq';
    again.dispatchEvent(new b.window.Event('input', { bubbles: true }));
    assert.match(b.doc.getElementById('searchResults').textContent, /Nothing matches/);
    assert.deepEqual(b.errors, []);
  });

  test('today: Moon dial, brief facts, current-place and listen controls are present and honest', () => {
    const b = boot({ tab: 'today', storedProfile: PROFILE });
    const svg = b.doc.querySelector('.moon-svg');
    assert.ok(svg, 'a drawn Moon phase is on the Today screen');
    assert.match(svg.getAttribute('aria-label'), /illuminated/);
    assert.match(b.screen(), /\d+(\.\d+)?% lit/, 'illumination printed as a fact');
    assert.match(b.screen(), /Moon today/);
    assert.ok(b.doc.querySelector('[data-action="today-place-current"]'), 'current-place affordance present');
    assert.ok(b.doc.querySelector('[data-action="listen-today"]'), 'listen affordance present');

    // jsdom has no geolocation and no speech synthesis: both must degrade
    // to a plain-language toast, never a throw or a silent dead button.
    assert.equal(b.window.navigator.geolocation, undefined, 'precondition: no geolocation in jsdom');
    b.click('[data-action="today-place-current"]');
    assert.match(b.doc.getElementById('toast').textContent, /Geolocation is not available/);
    b.click('[data-action="listen-today"]');
    assert.match(b.doc.getElementById('toast').textContent, /No on-device voice/);
    assert.deepEqual(b.errors, []);
  });

  test('today: with a stored current place, Today offers the way back to the birth place', () => {
    const b = boot({ tab: 'today', storedProfile: PROFILE });
    b.window.localStorage.setItem('satya.todayPlace.v1', JSON.stringify({
      label: 'Current place (19.08, 72.88)', latitude: 19.076, longitude: 72.8777, utcOffsetMinutes: 330
    }));
    // reboot the controller against the seeded storage, like a relaunch
    b.window.eval(fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8'));
    b.click('[data-tab="today"]');
    assert.ok(b.doc.querySelector('[data-action="today-place-birth"]'));
    assert.match(b.screen(), /Current place \(19\.08, 72\.88\)/);
    b.click('[data-action="today-place-birth"]');
    assert.equal(b.window.localStorage.getItem('satya.todayPlace.v1'), null);
    assert.ok(b.doc.querySelector('[data-action="today-place-current"]'));
    assert.deepEqual(b.errors, []);
  });

  test('profile: the city search filter narrows the dropdown without breaking selection', () => {
    const b = boot({ storedProfile: PROFILE });
    b.click('[data-action="edit-profile"]');
    const filter = b.doc.getElementById('placeFilter');
    assert.ok(filter, 'search-the-atlas input exists above the dropdown');
    filter.value = 'lon';
    filter.dispatchEvent(new b.window.Event('input', { bubbles: true }));
    const opts = [...b.doc.getElementById('placeSelect').options];
    const london = opts.find(o => o.value === 'London');
    const paris = opts.find(o => o.value === 'Paris');
    assert.equal(london.hidden, false, 'London survives the “lon” filter');
    assert.equal(paris.hidden, true, 'Paris is filtered out');
    const selected = opts.find(o => o.value === b.doc.getElementById('placeSelect').value);
    assert.equal(selected.hidden, false, 'the selection is never a hidden option');
    assert.deepEqual(b.errors, []);
  });

  test('profile: a generated atlas place stays selected while the picker is searched', () => {
    const ziro = Object.assign({}, PROFILE, {
      place: 'Ziro', latitude: 27.595, longitude: 93.8385,
      utcOffsetMinutes: 330, zoneId: 'Asia/Kolkata'
    });
    const b = boot({ storedProfile: ziro });
    b.click('[data-action="edit-profile"]');
    const select = b.doc.getElementById('placeSelect');
    const filter = b.doc.getElementById('placeFilter');
    assert.equal(select.value, 'Ziro', 'an on-demand gazetteer row is present in the initial picker');
    filter.value = 'zir';
    filter.dispatchEvent(new b.window.Event('input', { bubbles: true }));
    assert.equal(select.value, 'Ziro', 'searching does not discard the selected generated place');
    assert.ok([...select.options].some(o => o.value === 'Ziro' && !o.hidden));
    filter.value = '';
    filter.dispatchEvent(new b.window.Event('input', { bubbles: true }));
    assert.equal(select.value, 'Ziro', 'clearing the search restores the same place');
    assert.deepEqual(b.errors, []);
  });

  test('ask: Listen reads the generated reading’s facts; saved claims record their kundli', () => {
    const b = boot({ tab: 'ask', storedProfile: PROFILE });
    b.click('[data-action="generate"]');
    assert.ok(b.doc.querySelector('[data-action="listen-reading"]'), 'Listen button sits with the reading');
    b.click('[data-action="listen-reading"]');
    assert.match(b.doc.getElementById('toast').textContent, /No on-device voice/);
    b.click('[data-action="save-claims"]');
    const entries = b.window.SatyaLedger.getEntries();
    assert.ok(entries.length >= 2);
    assert.ok(entries.every(e => e.profileName === 'Aarav'), 'every saved claim says which kundli it came from');
    assert.match(b.screen(), /Kundli: Aarav/);
    assert.deepEqual(b.errors, []);
  });

  test('erase: “Erase everything” removes every kundli and the current place, not just the active profile', () => {
    const b = boot({ storedProfile: PROFILE });
    b.window.SatyaProfiles.add(Object.assign({}, PROFILE, { name: 'Priya' }));
    b.window.localStorage.setItem('satya.todayPlace.v1', JSON.stringify({ label: 'X', latitude: 1, longitude: 2, utcOffsetMinutes: 0 }));
    assert.equal(b.window.SatyaProfiles.list().length, 2);
    b.click('[data-tab="more"]');
    b.click('[data-action="wipe-all"]');
    assert.equal(b.window.localStorage.getItem('satya.profiles.v1'), null);
    assert.equal(b.window.localStorage.getItem('satya.activeProfileId.v1'), null);
    assert.equal(b.window.localStorage.getItem('satya.todayPlace.v1'), null);
    assert.equal(b.window.localStorage.getItem('satya.profile.v1'), null);
    assert.deepEqual(b.errors, []);
  });

  test('family: editing the active kundli via the chip updates it in place — never duplicates', () => {
    const b = boot({ storedProfile: PROFILE });
    // boot must have reconciled the collection with the mirror already
    assert.equal(b.window.SatyaProfiles.list().length, 1);
    b.click('#profileChip');
    const form = b.doc.getElementById('profileForm');
    assert.ok(form);
    assert.equal(form.querySelector('[name="profileId"]').value, b.window.SatyaProfiles.activeId(),
      'the form carries the active entry id, so submit updates instead of adding');
    form.querySelector('[name="name"]').value = 'Aarav Kumar';
    form.requestSubmit();
    assert.equal(b.window.SatyaProfiles.list().length, 1, 'still one kundli — edited, not duplicated');
    assert.equal(b.window.SatyaProfiles.active().name, 'Aarav Kumar');
    assert.equal(b.window.SatyaLedger.getProfile().name, 'Aarav Kumar');
    assert.deepEqual(b.errors, []);
  });
}
