/* Reminders: dated facts only — dasha boundaries, ledger windows, Rahu
 * Kaal today, exact contacts — with prefs, dedupe and notify-once ids. */
const test = require('node:test');
const assert = require('node:assert/strict');
const REM = require('../www/js/reminders.js');

const DAY = 86400000;
const NOW = Date.parse('2027-01-02T00:00:00Z');

function synthetic() {
  return {
    majors: [
      { lord: 'Venus', start: NOW - 365 * DAY, end: NOW + 30 * DAY, antardashas: [
        { lord: 'Saturn', start: NOW - 5 * DAY, end: NOW + 10 * DAY },
        { lord: 'Rahu', start: NOW + 10 * DAY, end: NOW + 400 * DAY }
      ] },
      { lord: 'Rahu', start: NOW + 30 * DAY, end: NOW + 365 * DAY, antardashas: [] },
      { lord: 'Jupiter', start: NOW + 400 * DAY, end: NOW + 800 * DAY, antardashas: [] }
    ],
    entries: [
      { id: 'due', status: 'pending', statement: 'A due claim', window: { start: '2026-01-01', end: '2026-12-01' } },
      { id: 'soon', status: 'pending', statement: 'Closing soon', window: { start: '2026-06-01', end: new Date(NOW + 3 * DAY).toISOString().slice(0, 10) } },
      { id: 'far', status: 'pending', statement: 'Far future', window: { start: '2026-06-01', end: new Date(NOW + 60 * DAY).toISOString().slice(0, 10) } },
      { id: 'done', status: 'confirmed', statement: 'Resolved', window: { start: '2026-01-01', end: '2026-06-01' } }
    ],
    contacts: [
      { graha: 'Saturn', pointLabel: 'Moon', aspectLabel: 'conjunct', at: NOW + 5 * DAY, activated: true },
      { graha: 'Saturn', pointLabel: 'Moon', aspectLabel: 'conjunct', at: NOW + 5 * DAY, activated: true },
      { graha: 'Mars', pointLabel: 'Sun', aspectLabel: 'square', at: NOW - DAY, activated: false }
    ],
    ingresses: [
      { graha: 'Jupiter', at: NOW + 20 * DAY, fromSignName: 'Aries', toSignName: 'Taurus', retrograde: false }
    ],
    rahu: { atMs: NOW + 9 * 3600000, endAtMs: NOW + 10 * 3600000, start: '09:00', end: '10:00', running: false }
  };
}

test('reminders: dasha boundaries inside the horizon, never past ones', () => {
  const r = REM.build(synthetic(), NOW, {});
  const dasha = r.items.filter(i => i.kind === 'dasha');
  assert.deepEqual(dasha.map(i => i.title).sort(), ['Rahu mahadasha begins', 'Venus–Rahu antardasha begins']);
  assert.ok(dasha.every(i => i.atMs > NOW));
  assert.ok(!r.items.some(i => i.title === 'Jupiter mahadasha begins'), 'the +400d mahadasha is beyond the 90-day default horizon');
});

test('reminders: ledger windows due and closing soon; far and resolved excluded', () => {
  const r = REM.build(synthetic(), NOW, {});
  const led = r.items.filter(i => i.kind === 'ledger');
  assert.equal(led.length, 2);
  const due = led.find(i => i.entryId === 'due');
  assert.ok(due.due && due.atMs <= NOW);
  assert.ok(r.due.some(i => i.id === due.id));
  assert.ok(led.some(i => i.entryId === 'soon' && !i.due));
});

test('reminders: Rahu Kaal today, and running-now when in force', () => {
  const today = REM.build(synthetic(), NOW, {}).items.find(i => i.kind === 'rahu');
  assert.equal(today.title, 'Rahu Kaal today');
  const running = Object.assign(synthetic(), { rahu: Object.assign({}, synthetic().rahu, { running: true }) });
  const now = REM.build(running, NOW, {}).items.find(i => i.kind === 'rahu');
  assert.equal(now.title, 'Rahu Kaal is running now');
  assert.ok(now.due);
  const none = REM.build(Object.assign(synthetic(), { rahu: null }), NOW, {});
  assert.ok(!none.items.some(i => i.kind === 'rahu'));
});

test('reminders: contacts dedupe, carry the activation reason, past excluded; ingresses listed', () => {
  const r = REM.build(synthetic(), NOW, {});
  const contacts = r.items.filter(i => i.title.startsWith('Saturn'));
  assert.equal(contacts.length, 1, 'identical contacts collapse to one item');
  assert.match(contacts[0].detail, /activated because/);
  assert.match(contacts[0].source, /Year Ahead/);
  assert.ok(r.items.some(i => i.title === 'Jupiter enters Taurus'));
  assert.ok(!r.items.some(i => i.title.startsWith('Mars')));
});

test('reminders: kind switches and horizon are honoured', () => {
  const noDasha = REM.build(synthetic(), NOW, { dasha: false });
  assert.ok(!noDasha.items.some(i => i.kind === 'dasha'));
  const tight = REM.build(synthetic(), NOW, { horizonDays: 15 });
  // antardasha (+10d) survives the 30-day antar rule; mahadasha (+30d) does not survive a 15-day horizon
  assert.ok(tight.items.some(i => i.title.includes('antardasha')));
  assert.ok(!tight.items.some(i => i.title === 'Rahu mahadasha begins'));
  const allOff = REM.build(synthetic(), NOW, { dasha: false, ledger: false, rahu: false, contacts: false });
  assert.equal(allOff.count, 0);
});

test('reminders: prefs normalise untrusted storage and backup data', () => {
  assert.equal(REM.normalisePrefs(null).horizonDays, 90);
  assert.equal(REM.normalisePrefs({ horizonDays: 99999 }).horizonDays, 365);
  assert.equal(REM.normalisePrefs({ horizonDays: 1 }).horizonDays, 7);
  assert.equal(REM.normalisePrefs({ horizonDays: 'soon' }).horizonDays, 90);
  assert.equal(REM.normalisePrefs({ dasha: 'yes' }).dasha, false, 'only literal true switches a kind on when present');
  assert.equal(REM.normalisePrefs({}).dasha, true, 'absent means the default: on');
  assert.deepEqual(REM.normalisePrefs({ notified: [1, 'x', null, 'y'] }).notified, ['x', 'y']);
  assert.equal(REM.normalisePrefs({ notified: Array(500).fill('a').map((_, i) => 'id' + i) }).notified.length, 200);
});

test('reminders: ids and hash are deterministic; notifications fire once per item', () => {
  const a = REM.build(synthetic(), NOW, {});
  const b = REM.build(synthetic(), NOW, {});
  assert.deepEqual(a.items.map(i => i.id), b.items.map(i => i.id));
  assert.equal(a.hash, b.hash);
  assert.ok(a.items.every(i => /^[0-9a-f]{8}$/.test(i.id)));

  assert.deepEqual(REM.notifiable(a, { notify: false }), [], 'notify off means silence');
  const first = REM.notifiable(a, { notify: true });
  assert.ok(first.length >= 1 && first.every(i => i.due || i.atMs <= NOW));
  const after = REM.recordNotified({ notify: true }, first);
  assert.deepEqual(REM.notifiable(a, after), [], 'recorded items never fire twice');
  assert.deepEqual(REM.recordNotified(after, first).notified, after.notified, 'recording twice changes nothing');
});
