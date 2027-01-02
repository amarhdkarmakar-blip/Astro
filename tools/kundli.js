#!/usr/bin/env node
/**
 * Satya kundli checker — deterministic, rule-cited chart + reading from the command line.
 *
 *   node tools/kundli.js --date 1996-05-14 --time 06:35 --lat 20.2961 --lon 85.8245 --tz +05:30 --topic career
 *
 * Options: --date YYYY-MM-DD  --time HH:MM  --lat  --lon  --tz +05:30
 *          --ayanamsa Lahiri|Raman|KP|Sayan  --topic career|marriage|finance|home|wellbeing|education|children|travel|spirituality|legal|siblings|general
 *          --certainty "Exact"|"±15 min"|"Unknown"  --name  --json
 *          --when marriage|griha|business|travel|study|property|vehicle|job|medical|naming
 *          --when-days 180  --when-from YYYY-MM-DD  --when-ics out.ics
 *
 *          --at YYYY-MM-DD  pin the reference instant (a dated sample stays reproducible)
 *
 * The panchang block also prints the Durmuhurta, Bhadra, Varjyam and Amrit Kaal
 * windows for that date at that place, with the recension each was read from —
 * the receipts for the same windows the app shows.
 */
const fs = require('fs');
const E = require('../www/js/ephemeris.js');
const V = require('../www/js/vedic.js');
const Q = require('../www/js/question.js');
const WHEN = require('../www/js/when.js');
const P = require('../www/js/panchang-plus.js');

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) { out[key] = true; }
    else { out[key] = next; i++; }
  }
  return out;
}

function offsetMinutes(tz) {
  const m = /^([+-])(\d{1,2}):?(\d{2})?$/.exec(String(tz || '').trim());
  if (!m) return null;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3] || 0));
}

const pad = n => String(n).padStart(2, '0');
const fmtDate = ms => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

const args = parseArgs(process.argv);
if (args.help || !args.date || !args.time || args.lat === undefined || args.lon === undefined) {
  console.log(`Satya kundli checker

  node tools/kundli.js --date 1996-05-14 --time 06:35 \\
    --lat 20.2961 --lon 85.8245 --tz +05:30 [--ayanamsa Lahiri] \\
    [--topic career|marriage|finance|home|wellbeing|education|children|travel|spirituality|legal|siblings|general] \\
    [--question "career growth in August 2027"] [--certainty "Exact"] \\
    [--name "Your name"] [--json]

--tz is the UTC offset of the birth place at birth time, e.g. +05:30 for India.
--question is parsed on device like the Ask tab: topic, named house and the date
you meant are printed, then dated dasha and slow-graha evidence is computed for
that window. Questions a chart cannot answer are refused.
`);
  process.exit(args.help ? 0 : 1);
}

const tz = offsetMinutes(args.tz || '+05:30');
if (tz === null) { console.error('Invalid --tz, expected e.g. +05:30'); process.exit(1); }

const profile = {
  name: args.name || 'You',
  birthDateTime: `${args.date}T${args.time}`,
  place: args.place || '',
  latitude: Number(args.lat),
  longitude: Number(args.lon),
  utcOffsetMinutes: tz,
  ayanamsa: args.ayanamsa || 'Lahiri',
  birthTimeCertainty: args.certainty || 'Exact'
};

const chart = E.buildChart(profile);

if (args.json) {
  console.log(JSON.stringify({ profile, chart }, null, 2));
  process.exit(0);
}

const line = '─'.repeat(64);
console.log(`\n${line}\n  SATYA · KUNDLI CHECK — ${profile.name}\n  ${args.date} ${args.time} · ${profile.ayanamsa} ayanamsa · UTC${args.tz || '+05:30'}\n  ${Number(args.lat).toFixed(4)}, ${Number(args.lon).toFixed(4)}${profile.place ? ' · ' + profile.place : ''}\n${line}`);

console.log(`\nLAGNA      ${chart.ascendantSignName} ${chart.ascendantDegreeInSign.toFixed(2)}° (lord ${chart.lagnaLord})`);
console.log(`MOON       ${chart.byName.Moon.signName} ${chart.byName.Moon.formattedDegree} · ${chart.moonNakshatra.name} (${chart.moonNakshatra.lord}) · pada ${chart.moonNakshatra.pada}`);
console.log(`AYANAMSA   ${chart.ayanamsa.toFixed(3)}°`);

// The dasha and every dated window depend on the instant the tool is run, so
// --at pins it: a printed sample can then be re-derived byte for byte later.
const now = args.at ? Date.parse(String(args.at) + 'T12:00:00Z') : Date.now();
if (Number.isNaN(now)) { console.error('Invalid --at, expected YYYY-MM-DD'); process.exit(1); }
const d = E.dashaAt(chart.dasha, now);
console.log(`\nDASHA NOW  ${d.maha} / ${d.antara} · antardasha ends ${fmtDate(d.antaraEnd)} · mahadasha ends ${fmtDate(d.mahaEnd)}`);

console.log(`\nGRAHAS`);
console.log('  Graha     Sign          Deg       H    Nakshatra         Dignity     R');
for (const p of chart.planets) {
  console.log(
    `  ${p.name.padEnd(9)} ${p.signName.padEnd(13)} ${p.formattedDegree.padEnd(9)} ` +
    `${String(p.house).padEnd(4)} ${(p.nakshatra.name + ' p' + p.nakshatra.pada).padEnd(17)} ${p.dignity.padEnd(11)} ${p.retrograde ? 'R' : ' '}`
  );
}

console.log(`\nHOUSES (Whole Sign, from ${chart.ascendantSignName})`);
for (const h of chart.houses) {
  console.log(`  H${String(h.house).padEnd(2)} ${h.signName.padEnd(13)} lord ${h.lord.padEnd(8)} ${h.planets.join(', ') || '—'}`);
}

const pan = E.panchangForDate(args.date, profile.latitude, profile.longitude, tz, profile.ayanamsa);
console.log(`\nPANCHANG ON BIRTH DATE`);
console.log(`  ${pan.weekday} · tithi ${pan.tithi} · nakshatra ${pan.nakshatra} · sunrise ${pan.sunrise} · sunset ${pan.sunset} · Rahu Kaal ${pan.rahuKaal}`);

// The four windows a printed panchang carries and most apps do not compute:
// Durmuhurta, Bhadra (Vishti), Varjyam and Amrit Kaal — each from this place's
// own sunrise and the Moon's live position, each naming the recension it used.
try {
  const dw = P.dayWindows(args.date, profile.latitude, profile.longitude, tz, profile.ayanamsa, null);
  const wtext = w => {
    const t = w.fromPreviousDay
      ? 'until ' + w.end + ' (began ' + w.start + ' yesterday)'
      : w.start + '–' + w.end + (w.intoNextDay || w.crossesMidnight ? ' +1' : '');
    if (w.kind === 'durmuhurta') return t + ' · ' + (w.night ? 'night ' : '') + w.slot + '/15 ' + w.deity;
    if (w.kind === 'bhadra') return t + ' · Vishti karana';
    return t + ' · ' + w.nakshatra + ', ghatika ' + w.ghatika;
  };
  const line2 = (label, list) => console.log(`  ${label.padEnd(11)} ${list.length ? list.map(wtext).join('  ·  ') : 'none on this date'}`);
  console.log(`\nWINDOWS ON THAT DATE (sunrise ${pan.sunrise}, this place)`);
  line2('Durmuhurta', dw.durmuhurta);
  line2('Bhadra', dw.bhadra);
  line2('Varjyam', dw.varjyam);
  line2('Amrit Kaal', dw.amrit);
  console.log(`  source      ${dw.recension.durmuhurta}; ${dw.recension.varjyam}`);
} catch (err) {
  console.log(`\nWINDOWS ON THAT DATE  (not computable: ${err.message})`);
}

if (args.when) {
  const purpose = String(args.when);
  if (!WHEN.PURPOSES[purpose]) {
    console.error(`Unknown --when "${purpose}". Choose one of: ${WHEN.PURPOSE_KEYS.join(', ')}`);
    process.exit(1);
  }
  const days = Math.max(1, Math.min(366, Number(args['when-days'] || 180)));
  const from = String(args['when-from'] || new Date(now + tz * 60000).toISOString().slice(0, 10));
  const res = WHEN.find({
    purpose, from, days, latitude: profile.latitude, longitude: profile.longitude,
    utcOffsetMinutes: tz, ayanamsa: profile.ayanamsa, chart, nowMs: now, limit: 6
  });
  const spec = res.purposeSpec;
  console.log(`\n${line}\n  WHEN DESK · ${res.purposeLabel} · ${res.from} → ${res.to}\n${line}`);
  console.log(`  Personal to this kundli: janma nakshatra ${res.janmaNakshatra}, Moon in ${res.janmaSign}.`);
  console.log(`  Screens: nakshatra [${spec.nakshatras.length}], tithi [${spec.tithiClasses.join('/')}], vara [${spec.weekdays.join(', ')}],`);
  console.log('           lagna holding a benefic, kaal, and the tara counted at that minute.');
  console.log(`  ${res.accepted} of ${res.scanned} days passed the day screens; ${res.rejectedTotal} refusals logged.`);
  if (res.windows.length) {
    console.log('\n  Ranked windows (score = sum of the factors printed below)');
    for (const w of res.windows) {
      console.log(`\n  ${w.date} ${String(w.weekday).slice(0, 3)} ${w.from}–${w.to} (${w.minutes} min) · score ${w.score} ${w.quality && w.quality.label ? w.quality.label : ''}`);
      console.log(`    ${w.lagnaSign} rising with ${(w.benefics || []).join(', ')} · ${w.choghadiya.name} ${w.choghadiya.quality} · ${w.nakshatra} · ${w.tithi}`);
      console.log(`    tara ${w.tara.name} (${w.tara.count}) from janma ${res.janmaNakshatra} · dasha ${w.dasha ? w.dasha.maha + '/' + w.dasha.antar : '—'} · Moon in house ${w.moonHouse}`);
      const plus = w.factors.filter(f => f.points > 0).map(f => `+${f.points} ${f.label}`).join(' · ');
      const minus = w.factors.filter(f => f.points < 0).map(f => `${f.points} ${f.label}`).join(' · ');
      if (plus || minus) console.log(`    factors: ${[plus, minus].filter(Boolean).join(' · ')}`);
    }
    if (args['when-ics']) {
      const file = String(args['when-ics']);
      fs.writeFileSync(file, WHEN.toICS(res, { name: profile.name }), 'utf8');
      console.log(`\n  Calendar written to ${file} (${res.windows.length} events)`);
    }
  } else {
    console.log('  No window in this range passes every screen for this kundli.');
    console.log('  Widening the range is the honest answer; lowering a screen is not.');
  }
  if (res.rejectedByScreen.length) {
    console.log('\n  Refused, by screen: ' + res.rejectedByScreen.map(r => `${r.name} ${r.count}`).join(' · '));
    for (const r of res.rejectedSamples.slice(0, 5)) console.log(`    ${r.date} — ${r.reason}`);
  }
  console.log(`\n  Electional timing, not a prediction. Hash ${res.determinismHash}.`);
}

const topics = args.topic ? [args.topic] : Object.keys(V.TOPICS);
console.log(`\n${line}\n  READINGS · every line cites a chart fact + rule ID\n${line}`);

function printReading(r) {
  if (r.questionPlan) {
    const p = r.questionPlan;
    console.log(`\nQUESTION  "${p.raw}"`);
    console.log(`  parsed as: ${r.topicLabel}${p.window ? ` · window ${p.window.label} (${p.window.start} → ${p.window.end})` : ' · no date, engine-chosen window'}`);
    for (const c of p.caveats) console.log(`  note: ${c}`);
  }
  console.log(`\n${r.topicLabel.toUpperCase()} · ${r.confidence} confidence · dasha ${r.dasha.maha}/${r.dasha.antara}`);
  console.log(`  ${r.summary}`);
  r.claims.forEach((c, i) => {
    console.log(`\n  ${i + 1}. ${c.statement}`);
    console.log(`     window ${c.window.start} → ${c.window.end} · confidence ${c.confidence}`);
    for (const ev of c.evidence) console.log(`     ↳ ${ev.ruleId} ${ev.title} — ${ev.fact}`);
  });
  console.log(`  determinism hash ${r.determinismHash}`);
}

if (args.question) {
  const plan = Q.parse(String(args.question), { nowMs: now, utcOffsetMinutes: tz, defaultTopic: args.topic || 'career' });
  if (plan.refusal) {
    console.log(`\nREFUSED · ${plan.refusal.headline}`);
    console.log(`  ${plan.refusal.reason}`);
    console.log(`  ${plan.refusal.suggestion}`);
  } else if (plan.invalidDate) {
    console.log(`\nNOT A REAL DATE · “${plan.invalidDate}” — no window was cast.`);
    console.log(`  ${plan.caveats.join(' ')}`);
  } else {
    printReading(V.interpret(chart, plan.topic, String(args.question), now,
      { questionPlan: plan, datedEvidence: Q.datedEvidence(chart, plan) }));
  }
} else {
  for (const topic of topics) {
    if (!V.TOPICS[topic]) { console.error(`Unknown topic "${topic}"`); process.exit(1); }
    printReading(V.interpret(chart, topic, '', now));
  }
}

console.log(`\n${line}`);
console.log('  Precision: VSOP87D planets + ELP-2000/82 Moon + IAU nutation (apparent');
console.log('  positions better than 0.003°), Lahiri ayanamsa, Whole Sign houses.');
console.log('  Astrology is interpretive, not science. No medical, legal or financial advice.');
console.log(`${line}\n`);
