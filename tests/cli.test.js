/**
 * The command-line checker, end to end.
 *
 * docs/COMPARISON.md tells a sceptic to verify a reading themselves with
 * `node tools/kundli.js …`, and docs/samples/ now carries a shipped example.
 * Both claims rot silently unless something runs them, so this suite does:
 *
 *   - the same arguments produce byte-identical output (the whole pipeline,
 *     not just the engine), including the argument ledger and its hash,
 *   - the committed sample is exactly what the tool prints today, so a change
 *     to a rule cannot leave the documentation describing an older app,
 *   - and the ledger printed on the terminal includes the objections.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const ARGS = [
  'tools/kundli.js',
  '--date', '1996-05-14', '--time', '06:35',
  '--lat', '20.2961', '--lon', '85.8245', '--tz', '+05:30',
  '--place', 'Bhubaneswar', '--topic', 'marriage',
  '--certainty', '±1 hour', '--at', '2027-01-02'
];

const run = (args, env) => execFileSync(process.execPath, args, {
  cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, env || {})
});

test('cli: the checker is reproducible byte for byte, in any timezone', () => {
  const a = run(ARGS);
  const b = run(ARGS, { TZ: 'America/New_York' });
  assert.equal(a, b, 'a pinned instant gives the same printout everywhere');
  assert.match(a, /READINGS · every line cites a chart fact \+ rule ID/);
  assert.match(a, /determinism hash [0-9a-f]{8}/);
});

test('cli: the terminal ledger prints the case against the reading too', () => {
  const out = run(ARGS);
  assert.match(out, /THE WHOLE ARGUMENT/, 'the ledger is printed');
  assert.match(out, /\d+ for \([\d.]+\) · \d+ against \([\d.]+\)/, 'with both weights');
  assert.match(out, /strongest case against: BPHS-|no rule in the engine argues the other way/,
    'and names the objection, or says there is none');
  assert.match(out, /verdict printed: .+ · weighed ledger: /, 'the two verdicts are both printed');
  assert.match(out, /birth minute: /, 'the measured fragility line is printed');
  assert.match(out, /ledger hash [0-9a-f]{8}/);
});

test('docs: the committed sample is what the tool prints today', () => {
  const sample = fs.readFileSync(path.join(ROOT, 'docs/samples/argument-marriage.txt'), 'utf8');
  const fresh = run(ARGS);
  assert.equal(sample.trimEnd(), fresh.trimEnd(),
    'regenerate with: node tools/kundli.js ' + ARGS.slice(1).join(' '));
});
