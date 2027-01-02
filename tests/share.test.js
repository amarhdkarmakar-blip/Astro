/**
 * Share tests. The receipt is a picture of exactly what the screen shows —
 * these tests pin the model behind the picture: the rows carry the computed
 * panchang, the reference box carries the determinism hash (Today) or the
 * ledger reference (a claim), and the plain-text rendering is the honest
 * fallback when no canvas or share sheet exists. The canvas drawing itself is
 * browser UI and stays out of node's tests.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/js/ephemeris.js');
const T = require('../www/js/today.js');
const SHARE = require('../www/js/share.js');

const profile = {
  name: 'Aarav', birthDateTime: '1996-05-14T06:35', place: 'Bhubaneswar',
  latitude: 20.2961, longitude: 85.8245, utcOffsetMinutes: 330, ayanamsa: 'Lahiri'
};
const chart = E.buildChart(profile);
const AT = Date.UTC(2027, 0, 1, 3, 0);   // 08:30 IST on 2027-01-01
const brief = T.brief(chart, AT);
const entry = {
  id: 'career-BPHS-10.7-0', topic: 'career',
  statement: 'The 10th lord Saturn sits in the 11th house, which classical texts read as a career shaped through specialised skill.',
  confidence: 'Moderate',
  evidence: [{ ruleId: 'BPHS-10.7', title: '10th lord', fact: 'Saturn in the 11th house (Pisces), lord of houses 9 and 10.' }],
  window: { start: '2026-12-31', end: '2028-03-01' },
  createdAt: '2026-12-31T04:00:00.000Z',
  status: 'confirmed', resolutionNote: 'Offer received in February.'
};

test('share: the Today receipt carries the computed panchang, not a paraphrase', () => {
  const model = SHARE.todayReceipt(brief, profile);
  const rows = Object.fromEntries(model.rows);
  assert.equal(rows['Tithi'], String(brief.panchang.tithi));
  assert.match(rows['Nakshatra'], new RegExp('^' + brief.panchang.nakshatra));
  assert.equal(rows['Moon in'], brief.moon.signName);
  assert.equal(rows['Your Moon sign'], brief.natal.moonSignName);
  assert.match(model.title, /Bhubaneswar/);
  assert.match(model.subtitle, /Lahiri/);
  assert.match(model.subtitle, /2027/);
  assert.equal(model.refLabel, 'Determinism hash');
  assert.equal(model.refValue, brief.determinismHash);
  assert.equal(model.seal, null, 'the daily card carries no verdict — it is not a claim');
  assert.match(model.foot, /Not a forecast/i);
});

test('share: a resolved claim is sealed, a pending one is not', () => {
  const sealed = SHARE.claimReceipt(entry);
  assert.equal(sealed.seal, 'Confirmed');
  assert.match(sealed.title, /happened/i);
  assert.equal(sealed.refLabel, 'Ledger reference');
  assert.equal(sealed.refValue, 'career-BPHS-10.7-0');
  assert.equal(sealed.block, entry.statement);
  const rows = Object.fromEntries(sealed.rows);
  assert.equal(rows['Classical rule'], 'BPHS-10.7');
  assert.equal(rows['Checkable window'], '2026-12-31 → 2028-03-01');
  assert.match(rows['What happened'], /February/);

  const pending = SHARE.claimReceipt(Object.assign({}, entry, { status: 'pending', resolutionNote: '' }));
  assert.equal(pending.seal, 'Pending');
  assert.doesNotMatch(pending.title, /Réfuted|happened/i);

  const refuted = SHARE.claimReceipt(Object.assign({}, entry, { status: 'not_happened' }));
  assert.equal(refuted.seal, 'Refuted');
});

test('share: the plain-text rendering is complete and checkable', () => {
  const text = SHARE.modelToText(SHARE.todayReceipt(brief, profile));
  assert.match(text, /SATYA/);
  assert.match(text, new RegExp(brief.panchang.tithi.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(text, new RegExp('Determinism hash: ' + brief.determinismHash));
  assert.ok(!/<|>/.test(text), 'plain text means plain text');

  const claimText = SHARE.modelToText(SHARE.claimReceipt(entry));
  assert.match(claimText, /Ledger reference: career-BPHS-10\.7-0/);
  assert.match(claimText, /Saturn sits in the 11th/);
});

test('share: text wrapping measures with the caller’s measurer', () => {
  // a measurer where every character is 10 units wide: 25 chars per 250 units
  const measure = s => s.length * 10;
  const lines = SHARE.wrapText('one two three four five six seven eight nine ten', 250, measure);
  assert.ok(lines.length > 1);
  for (const line of lines) {
    assert.ok(measure(line) <= 250, `line fits: "${line}"`);
  }
  assert.equal(lines.join(' '), 'one two three four five six seven eight nine ten', 'no words lost or reordered');
  // a single long word that exceeds the width is kept whole rather than cut
  const wide = SHARE.wrapText('supercalifragilisticexpialidocious', 100, measure);
  assert.deepEqual(wide, ['supercalifragilisticexpialidocious']);
  assert.deepEqual(SHARE.wrapText('', 250, measure), []);
});

test('share: the canvas is honestly absent in node, and the module says so', () => {
  assert.equal(SHARE.receiptCanvas(SHARE.todayReceipt(brief, profile)), null,
    'no document — no canvas, no fake output');
});

test('share: the spoken/printed date is one date, zero-padded input and all', () => {
  assert.equal(SHARE.spokenDate('2027-01-02'), '2nd January 2027');
  assert.equal(SHARE.spokenDate('2027-12-11'), '11th December 2027');
  assert.equal(SHARE.spokenDate('2027-02-23'), '23rd February 2027');
});
