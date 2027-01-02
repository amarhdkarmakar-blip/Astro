'use strict';
/**
 * UI checks for the sky dome (Sky Lab) and the question receipt (Ask).
 * Boots the real index.html in jsdom with the same script order as the app.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch { JSDOM = null; }

const ROOT = path.join(__dirname, '..', 'www');
const PROFILE = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, zoneId: 'Asia/Kolkata',
  ayanamsa: 'Lahiri', birthTimeCertainty: 'Exact'
};

function boot(tab) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const assets = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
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
  for (const f of assets) window.eval(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  const doc = window.document;
  const click = sel => {
    const el = typeof sel === 'string' ? doc.querySelector(sel) : sel;
    assert.ok(el, 'missing element: ' + sel);
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  click(`[data-tab="${tab}"]`);
  return { window, doc, click, errors, screen: () => doc.getElementById('screen').textContent, html: () => doc.getElementById('screen').innerHTML };
}

if (JSDOM) {
  test('ui: Sky Lab shows a computed sky dome with accessible labels and no NaN', () => {
    const { click, errors, screen, html } = boot('sky');
    assert.match(screen(), /Sky dome/);
    assert.match(html(), /<svg class="dome-svg"[^>]*role="img"/);
    assert.match(html(), /<title id="dome-[0-9a-f]+-t">/);
    assert.match(screen(), /North at top, East at left/);
    assert.doesNotMatch(screen(), /NaN|undefined|\[object Object\]/);
    assert.deepEqual(errors, []);
  });

  test('ui: Ask reads a question, shows its receipt, and follows the detected life area', () => {
    const { doc, click, errors, screen } = boot('ask');
    click('[data-tab="ask"]');
    doc.getElementById('questionInput').value = 'What about career growth in the next 3 months?';
    click('[data-action="generate"]');
    assert.match(screen(), /How your question was read/);
    assert.match(screen(), /career growth/);
    assert.match(screen(), /next 3 months/);
    assert.match(screen(), /फलादेश · Your evidence-backed reading/);
    assert.equal(doc.querySelector('.tab.active').dataset.tab, 'ask');
    assert.deepEqual(errors, []);
  });

  test('ui: an unanswerable question gets a refusal with an alternative and no reading', () => {
    const { doc, click, errors, screen } = boot('ask');
    click('[data-tab="ask"]');
    doc.getElementById('questionInput').value = 'what will my lottery numbers be';
    click('[data-action="generate"]');
    assert.match(screen(), /Not answered by the chart/);
    assert.match(screen(), /lottery/i);
    assert.doesNotMatch(screen(), /फलादेश · Your evidence-backed reading/);
    assert.deepEqual(errors, []);
  });
}
