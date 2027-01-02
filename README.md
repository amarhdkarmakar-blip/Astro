# Satya — Astrology that keeps its receipts

An open-source **Android app** that rebuilds the Vedic-astrology experience around *evidence, determinism, and accountability* instead of per-minute meters, wallets, fear-based remedies, and ads.

> **Try the live preview** in the browser (same code that ships inside the APK), or build the debug APK with `./android/gradlew assembleDebug`.

## New in 1.3.4 — the When desk: `when should *you* do it`, to the minute

Everything above this section is main's: the daily companion, the family tables, the life returns. This release adds the one thing every incumbent sells and none of them makes personal — **auspicious dates**. A panchang is a fact about a place and a day, which is why the same "shubh muhurat" list is sold unchanged to millions of people. Satya answers the harder question instead — when should *this* kundli act — and prints the screen that refused every day it did not offer:

| Incumbent strength | Satya answer |
|---|---|
| "Shubh muhurat" date lists identical for the whole country, often behind a paywall | **कब · The When desk** (new `js/when.js`): ten undertakings (marriage, house entry, a venture, travel, study/exam, land, a vehicle, an interview, treatment, naming), scanned day by day and then **minute by minute**. Six screens decide — the act's nakshatra list, its tithi classes, its weekdays, a preferred **rising sign holding a benefic at that minute** (computed for your latitude), clear of Rahu Kaal / Gulika / Yamaganda inside a favourable Choghadiya, and finally **the Moon's nakshatra at that minute counted from your own janma nakshatra** — Vipat, Pratyari and Vadha are refused, and a window is *cut* where the Moon changes nakshatra so one tara holds across its whole length |
| The same list for every customer | **It is personal, and that is measurable**: the janma tara comes from the active kundli's Moon and the ranking reads its running **mahadasha/antardasha** against the act's karakas, so two kundlis searching the same year share **zero** of their top eight windows (a test asserts exactly that) |
| Dates with no reasoning behind them | **The refusal log**: every day that was *not* offered comes back with the screen that refused it and the reason, and the count is printed beside the dates that were kept. Six screens *reject*; five factors *rank* (tara, dasha, Chandra Bala, hora/Abhijit, retrograde) — each printed with the points it awarded, and the score is the sum of those rows |
| "Why can't I do it at 4 pm?" | **Why not another minute?** — for any window, the same day is re-shown rising sign by rising sign with the benefic, the Choghadiya slot, the tara and the kaal window at that moment, and the exact reason each other interval failed. A printed muhurta table cannot answer this, because the answer changes every few minutes |
| The receipt you cannot take with you | **One-tap `.ics`**: a hand-written RFC 5545 calendar with the reasons in each event's description, a 30-minute reminder, stable UIDs (re-exporting never duplicates) and the desk's determinism hash inside the file. Plus **🔊 Listen** to hear the top three windows |

It also answers from the command line, with the refusals printed:

```bash
node tools/kundli.js --date 1990-08-17 --time 14:20 --lat 20.2961 --lon 85.8245 \
  --tz +05:30 --when marriage --when-days 180 --when-ics marriage-windows.ics
```

**Two bugs the new tests caught, worth naming** because they are the kind a "dates" feature ships with:

| Bug | Fix |
|---|---|
| `subtract()` read the panchang's kaal windows by truthiness, so it picked up the **clock string** (`start: "14:36"`) instead of `startMin`; `isFinite("14:36")` is false, the cut was skipped, and a window could be printed **inside Rahu Kaal** while a `rejects` list said otherwise | The numeric field is chosen **by type**, not by truthiness, and a test re-derives every returned window against that day's own kaal windows |
| Whole-minute printing rounded a window's end up, so a window could be shown ending **0.05 minutes inside** Rahu Kaal — a boundary no human would see and no receipt would explain | Starts are ceiled and ends floored, so the printed interval always lies strictly inside the computed one; the tara and dasha are then read at the printed minute |

The desk is covered by `tests/when.test.js` (the six screens, the refusal log, the two-person divergence, `.ics` validity) and `tests/when-ui.test.js` (a jsdom click-through: run it, open a window, read the refusal log, copy the calendar). It is reachable from **More → When desk**, the **More** shortcut card, and **⌕ Find anything** (`when`, `muhurat`, `tara bala`).

---

## New in 1.3.2 — Life returns: the milestone dates nobody else computes

Every astrology app has a Saturn-return page. Almost all of them print one date range for everyone born in a two-and-a-half-year window, then sell you the meaning. Satya 1.3.2 prints **your** dates instead — because a return is not a mood, it is a degree:

| Incumbent answer | Satya 1.3.2 answer |
|---|---|
| "Saturn return: ages 28–31" for a whole generation | **Every pass of Saturn, Jupiter and Rahu over your exact natal degree, bisected to the second** from the same VSOP87 ephemeris as your kundli (`js/returns.js`) — e.g. the sample chart's Saturn passes at 2026-03-23, then 2055-05-02 · 2055-10-17 ℞ · 2056-01-22, each with your age (`29y 312d`…) beside it |
| One range hides the retrograde loop | **A graha that stations over your degree crosses it three times, and you get three dates** — direct, retrograde ℞, direct — grouped into returns with the pass count printed |
| "Your Saturn return is coming" with no countdown you can check | Next return with **days to go, cycle progress bar, and last return** — measured from the passes themselves, stamped with a determinism hash |

Returns need only the graha's natal degree, so unlike Lagna-based techniques they **do not move with birth-time uncertainty** (an hour of error shifts natal Saturn by ~0.001°, moving a return by hours, not years) — the card says so and prints why. The birth-instant crossing (age zero) is never listed, and an infancy group — a graha still stationed near your natal degree in your first two years — is labelled `(infancy)` rather than silently dropped or dressed up as a milestone. No character reading, no remedies: a return date says a graha was at a degree, and that is where Satya stops.

Find it under **More → Life returns**, or type `saturn return` in Find anything (Ctrl+K). Covered by `tests/returns.test.js`, which re-derives every pass with independent one-day and seven-day scans of the ephemeris and checks the module's longitude at each returned instant against the natal degree.

---

## New in 1.3.1 — the questions families actually ask, answered as data

On top of main's 1.3.0 daily companion (and the 1.2.x work below it), 1.3.1 closes the next shelf of incumbent features — the ones Indian families search for by name — the Satya way: as computed tables with the working printed, never as paragraph horoscopes or name lists to buy:

| What families search for | Satya 1.3.1 answer |
|---|---|
| "Baby names by rashi", "my name in which nakshatra", a paid naming report | **नाम अक्षर · Your name syllable** (Chart, under Numerology): the birth profile itself now carries your **janma-akshara** — the first syllable of the pada your Moon was born in — and the card checks *any* name (Latin or Devanagari) against the full **108-pada table**, printing every pada the spelling could belong to. Longest syllable wins; ties are listed, not broken by fiat; Bengali/Tamil/Kerala spellings (Va/Ba, Ji for Shravana 1, Na for the last Uttara Bhadrapada pada) are labelled regional aliases; the two padas that share the roman spelling "Dha" are listed as both; a name with no classical syllable is refused in plain words. The same syllables now ride in the Learn hub's 27 nakshatra entries (new `js/namakshara.js`, tiling-tested against the ephemeris at every pada midpoint) |
| Weekly / monthly rashifal paragraphs, written in advance | **राशिफल · The next 30 days, as a table** (Today, under the daily rashifal): each of the twelve Moon signs gets its favourable-transit count **today, its week average, its 30-day average, its range and its best day**, its Sade Sati phase if one runs, and below the table the **dated sign changes** (Sun through Ketu, Moon excluded) that move those counts. Every day's count is recomputed from that day's sky with the same Phaladeepika 26 houses — the daily card, run forward and hash-stamped |
| Rashifal forwarded as a screenshot of someone else's paragraph | **Copy for WhatsApp** on the rashifal card: one tap copies the selected sign's table as plain text — nine graha rows, disputed nodes marked, tally, and the daily card's own determinism hash — ready to paste anywhere. No image, no prose added |
| Muhurta for six occasions only | **Ten occasions**: the finder now also covers **Namkaran** (naming), **Annaprashan** (first solid food), **Mundan** (first haircut) and **Upanayana** (thread ceremony), each with its printed nakshatra list, weekday exclusions and the same Rahu-Kaal-clear window rule. Two bugs found on the way: the muhurta lists spelled one nakshatra "Dhanishtha" against the ephemeris' "Dhanishta", so those days silently never matched (7 entries, now pinned by a test that spells every list against the ephemeris) |

---

## New in 1.3.0 — the daily companion: the three things people open every other app for, with receipts

1.2.1 drew what 1.2.0 computed; 1.3.0 closes the *every-morning* gap. The three screens every incumbent leads with — your Big Three, a lucky-time nudge, and "the Moon meets your chart today" — rebuilt as measurements (new `js/companion.js`), still with no prose fortune, no meter and no remedies:

| Incumbent screen | Satya 1.3.0 answer |
|---|---|
| Big Three (Sun/Moon/Rising signs) from a western app — or sidereal only from a Vedic one | **☉☽↑ · My Big Three** prints **both zodiacs side by side** for the Sun, the Moon and the Lagna — sidereal sign and degree, tropical sign and degree, element, modality, ruler, Moon's nakshatra-pada — with the gap between the two zodiacs stated as a number: it is exactly the chart's ayanamsa. "Why did my sign change?" stops being an argument and becomes subtraction. One tap copies a shareable text card carrying the determinism hash |
| "Lucky colour / lucky time" widget | **दिन योजना · Your day, planned**: the whole day drawn as one timeline from *your* sunrise to the next — every choghadiya slot coloured by its classical verdict (Begin / Routine / Routine only), the running hora lord printed on each slot, a white NOW line, and the next favouring window with a countdown. A slot overlapping **Rahu Kaal is downgraded even when its choghadiya is Amrit**, and the downgrade is printed with the reason. The day's begin windows export to an `.ics` calendar with stable UIDs |
| "Moon enters your sign today" push-style prose | **चंद्र आज · Moon today**: the Moon's actual path today (start sign/degree → end sign/degree, +13°), its sign ingress to the minute, and every **exact contact with your natal Sun, Moon, Lagna and grahas inside this local day** — conjunctions to all nine grahas plus the Lagna, major aspects to the personal three — each **bisected to the second** and stamped with the exact degree (the test re-derives the Moon's longitude at the stated minute from the ephemeris and finds it there). Sparse on purpose: about one exact contact a day |

The companion is covered by its own suite (`tests/companion.test.js`: both-zodiac arithmetic, day-plan tiling and the Rahu override, contact exactness against an independent longitude recomputation, ICS folding) plus a jsdom click-through of the three Today cards. The 1.2.x sections below remain the releases that closed the daily-use and self-verification gaps.

## Latest upgrade — from interpretation to an observable next step

Ask readings now distinguish a **classical window** from a guaranteed event. After any reading, you can define your own **reading plan**: one action, the evidence that would count as success, and a review date. Plans appear in Today’s review queue and in a separate Ledger section, support outcome notes, JSON backup/restore and complete erase — and are deliberately excluded from astrology accuracy. Changing birth details also retires readings and relationship results from the previous person instead of re-labelling them.

---

## New in 1.2.1 — synastry wheels

1.2.1 draws what 1.2.0 computed: the Match tab's overlay, composite and Davison charts are now real sidereal wheels (see the last row of the 1.2.0 table below), with cross-aspect chords graded by orb.

---

## New in 1.2.0 — better than every astrology app, on the things users actually do daily

The engine already out-computed the incumbents; 1.1.0 fixed the first sixty seconds. 1.2.0 attacks the three things people do every day — *open it, ask it something, share it* — without surrendering a single principle (no meter, no invented prose, no fear):

| Incumbent habit | Satya 1.2.0 answer |
|---|---|
| Chat personas bill by the minute and answer differently every time | **Ask in your own words** (`js/askguide.js`): type “Should I change jobs this year?”, “Kab milega paisa?”, “मुझे नौकरी कब मिलेगी?” and Satya routes it to the right houses with a deterministic, hash-pinned classifier — then *shows its working* (“Read as Career — you said “change jobs”; this is a timing question”) before the same rule engine as tapping the topic by hand answers. Unclear questions route nowhere instead of guessing; a manual topic tap always overrides, and says so. Same words → same reading, every time |
| A daily paragraph, identical for a twelfth of the country | **आज का क्रम · Today, in order**: one measured checklist at the top of Today — check-in/streak, due ledger claims, the next good choghadiya window (or Rahu Kaal actually running), the next exact dated contact, the running dasha — each row opening the card that proves it. Plus a **live sky pill in the top bar** (☾ Moon sign · tithi · Rahu-Kaal-now) refreshed on every render from the same cache as Today |
| Compatibility locked behind a paywall screenshot | **Compatibility share card** (`matchCardSvg` in `js/sharecard.js`): the exact Match result — total/36, verdict, all eight kootas with points, both Moons, both Manglik labels *verbatim* (including “undetermined”) — as a 1080×1350 picture carrying the match receipt hash, with a copy-as-text receipt beside it. No unlock step |
| Two mini-charts side by side, contacts as text | **Synastry wheels** (`synastryWheel` in `js/charts.js`): the overlay is now one sidereal wheel — native grahas on the inner ring, partner's outside, both counted from the native lagna on the left — with the tightest cross-aspects drawn as chords whose strength encodes the orb (every orb still printed in the list below). Composite and Davison draw as full sidereal wheels too, aspects computed from their own longitudes. Still no invented score |
| A long birth form, and “unknown time” buried in help text | **One-tap birthplaces** (Cuttack, Bhubaneswar, Kolkata, …) fill place, coordinates and time zone in the profile sheet, and an explicit **“I don't know my birth time”** toggle disables the time field and sets certainty to Unknown — the uncertainty stays visible everywhere, as always |

All of it is covered by new suites in `tests/leapfrog.test.js` (routing determinism, boundary matching, router ≡ hand-picked topic, card escaping, and jsdom click-throughs of Today-in-order, the ask flow with override, popular-place chips and the match share sheet). The full suite is green (`npm test`), and `tests/sky.test.js` now skips its one independent-library check cleanly on a bare clone instead of failing the suite.

---

## New in 1.2.0 — a self-verifying engine and a real sky dome

The two things no astrology app does: **grade its own accuracy honestly**, and **independently check dated astronomical claims**. Both ship offline, on device, with no meter, no account and no network.

| What other apps do | Satya 1.2.0 |
|---|---|
| "100% accurate" from one lucky prediction | **प्रमाण · Evidence Lab**: every accuracy figure now carries a **95% Wilson interval**, a **Jeffreys-prior Bayesian shrunk estimate** and an **evidence grade** (No data → Well tested). One confirmation reads 75% shrunk with a 20.7–100% interval — never a settled verdict. Confidence labels are checked against real outcomes (are "Moderate" claims actually more often right than "Low–moderate"?), and every cited rule gets its own interval (new `js/evidence.js`) |
| Dated claims ("Saturn conjunct your Moon on 14 July 2027") are prose to be believed | **आकाश साक्षी · Sky Witness**: paste any dated contact or ingress — from Satya or a printed almanac — and a **second, independently written solver** (6-hour scan, 250 ms bisection) re-derives the exact instant, the offset in days and the separation in degrees, stamped with its own hash. "Audit all 12 months" cross-checks every Year Ahead date against the first solver (1-day scan, 500 ms bisection); all agree within 82 ms. Interpretive claims are **never** auto-confirmed — outcomes remain a human decision in the ledger |
| Decorative star backgrounds | **खगोल गुम्बद · Sky Dome**: a horizon-accurate azimuthal-equidistant planetarium drawn from the same topocentric VSOP87/ELP-2000 coordinates as Sky Lab — Sun, Moon with its measured phase, naked-eye planets, the ecliptic above and below the horizon, daylight/twilight/night sky, 3-hour scrub, and **your natal house cusps plotted on tonight's ecliptic** (new `js/skydome.js`) |

Checked by its own arithmetic, projection, astronomy-agreement and jsdom click-through suites, all green under `npm test` alongside the rest of the app.

### Also in 1.2.0 — the two screens everyone opens at 9 a.m., answered with dates

Incumbents win two moments: the visitor with **no birth details handy**, and the daily **"when is the good time / what does this month hold?"** check. 1.2.0 takes both as well — still with no ads, no meter, no account and no invented prose:

| Incumbent strength | Satya 1.2.0 answer |
|---|---|
| A sign horoscope behind a birth form (or a paragraph written for a twelfth of the country) | **Sign-first rashifal**: a third door on the welcome screen — *No birth details handy? Pick your sign* ☾ — lands on twelve tiles (English + Devanagari, the settled favourable count as a bar, a Sade Sati badge where one runs). Tap your Moon sign, or your **Sun sign** from your birthday; the basis is labelled wherever it prints and the pick is pinned on-device only (wiped by Erase everything). The headline count excludes Rahu/Ketu, which the texts dispute — they are counted separately, never folded in. One tap shares the sign's full receipt as text (`js/rashifal.js`: `overview`, `shareText`) |
| "Shubh time today" from a generic table for another city | **दिन योजना · Day planner** (new `js/dayplanner.js`): today laid out hour by hour *at your place* — all 16 sunrise-anchored choghadiya segments (8 day + 8 night) with their classical quality, each flagged where Rahu Kaal, Yamaganda, Gulika or Abhijit overlaps it, marked NOW, with the running hora and the next good window. Three lenses — All day / **Good to begin** (best/good choghadiya with no Rahu/Yamaganda overlap, the same exclusion the muhurta finder applies) / Avoid windows — and a shareable planner receipt |
| A "monthly horoscope" page of prose | **अगले 30 दिन · Next 30 days, dated**: the coming month as checkable facts from engines already in the app — exact slow-graha contacts and ingresses bisected to the second, every Moon sign ingress, retrograde/direct **stations** ("Mercury turns retrograde ℞ — stationary at Gemini 12.13°"), Vimshottari change dates off the chart's own tiling, computed festivals, and grahan with visibility at your place. Sorted, deduplicated, hash-stamped — and **Add to my calendar (.ics)** exports them to the reader's own calendar with stable UIDs, because Satya sends no reminders and holds no calendar of yours |

All of it is covered by new suites (`tests/dayplanner.test.js`, rashifal 1.2 cases, and jsdom click-throughs for the sign tiles, planner lenses, calendar export, Ctrl+K landings and the welcome's third door) on top of the 1.1.0 coverage.

## New in 1.2.0 — say it in your own words, find your town, make it testable

Three upgrades that push Satya further ahead on the things that actually matter: **input reach**, **place accuracy**, and **falsifiability** — with no meter, no AI persona and no network permission.

| What every other app does | Satya 1.2.0 |
|---|---|
| Free-text question → opaque chatbot whose answer changes each time | **Deterministic question router** (`js/question.js`): type in English, हिन्दी, ଓଡ଼ିଆ, தமிழ், తెలుగు or বাংলা and Satya prints the exact words it matched, the topic it routed to, ambiguous overlaps it saw, the timeframe and focus, and a parse hash — then runs the same rule engine. Manual topic buttons always win; nothing in your question changes a rule or the reading's determinism hash. Saved ledger claims carry the question and its parse receipt. |
| 446 hand-picked cities, so most Indian towns are "Custom location" with coordinates typed by hand | **4,334 offline places** (446 curated + 3,888 GeoNames-derived Indian towns and world cities), every one on an IANA zone that `places.js` computes with statutory DST, curated coordinates taking precedence on collisions, a fast searchable picker that pulls matches from the whole gazetteer, and GeoNames attribution in the profile sheet. |
| "Expect a shift in your career" — a sentence nobody can check afterwards | **Define the test** on every pending ledger claim: write one concrete, observable outcome and a check date *before* the window closes. The criterion travels with the claim, its due status, the accuracy scorecard and the shared receipt image. Self-reported and labelled as such — Satya cannot verify your life, but hindsight can no longer rewrite the claim. |

Also fixes the Bengali `आकाश` → `আকাশ` tab label. Covered by 598 tests (`npm test`), including `tests/question.test.js`, `tests/criterion.test.js` and expanded `tests/places.test.js`.

---

## New in 1.3.3 — reminders and voice (merged on top of 1.3.2)

Main landed its own janma-akshara naming table (`js/namakshara.js`) while this work was in review, so this release keeps that as the canonical naming feature and adds the two remaining pieces:

| Incumbent product | Satya answer |
|---|---|
| Push notifications that manufacture dread on a timer | **सूचना · Reminders** (Today): dated, sourced, computed on-device — the next Vimshottari antardasha (60 days) and mahadasha (your horizon) boundaries, ledger windows closing or due, Rahu Kaal at your place today, and the next exact transit contacts and slow-graha ingresses. Optional browser notifications fire once per item, ever, each carrying its rule; there is no push service to buy (new `js/reminders.js`) |
| Voice chat with a persona, metered by the minute | **Ask by voice**: speak the question into the same box you type in, listen back free. Where the browser has no speech recognition the button simply says so; where it does, the disclosure that the browser's speech service may process the audio is printed next to the button — Satya itself stores and sends nothing (new `js/voice.js`) |

Plus one repair the philosophy required: `tests/sky.test.js` crashed a bare clone (`Cannot find module 'astronomia'`) instead of skipping like every other dependency-guarded suite — fixed, so `npm test` is green with no install at all. New suites cover reminder horizons/dedupe/notify-once ids and voice transcript rules, with jsdom click-throughs of the toggles, the microphone (fake recogniser) and erase-all owning the new key.

---

## New in 1.1.0 — closing the last gaps the incumbents actually win on

The engine already out-computed the big apps; what they still won on was the **first sixty seconds** and **shareability**. 1.1.0 closes those — merging the parallel family-kundlis / Find-anything work that landed on `main` (PR #13) with the glance, windows, timeline and share-card work from this branch — still with no ads, no meter and no invented predictions:

| Incumbent strength | Satya 1.1.0 answer |
|---|---|
| A paid "detailed report" or a prose paragraph tells you who you are | **एक दृष्टि · Your chart at a glance** opens the app: Lagna and its lord's exact placement, Moon sign/nakshatra/pada, Sun, the running Mahadasha/Antardasha with end dates, your strongest graha by Shadbala against its BPHS minimum, detected yogas/doshas by name, and the live Sade Sati phase — every row a measurement of the already-computed chart, stamped with its engine and a determinism hash (new `js/glance.js`) |
| Daily horoscope prose, same for everyone under a sign | **अभी · Right now**: the drawn Moon tonight (phase, illumination %, Moon age from the Sun–Moon elongation), the hora running this minute and when it ends, the current choghadiya with its classical quality, whether Rahu Kaal/Yamaganda/Gulika/Abhijit is running *now*, and the next Shubh/Amrit window today — read off the same sunrise-anchored panchang windows, at your place |
| Dasha printed as a paywalled table | **जीवन रेखा · the drawn dasha timeline**: the full 120-year Vimshottari as a chart whose block widths are the periods' real lengths, the current mahadasha split into antardashas on the same axis, a dashed NOW marker, and decade ticks from birth (new `js/dasha-timeline.js`) |
| Pretty kundli screenshots that spread the app | **Share card**: one designed 1080×1350 portrait (Lagna/Moon/Sun tiles, all nine grahas, running dasha, strongest graha) carrying its own receipt hash, previewed in-app and downloadable as a PNG — the same chart facts, ready to send anywhere (new `js/sharecard.js`) |
| Dozens of menu items, buried tools | **⌕ Find anything** (top bar, `/` or Ctrl+K): one indexed box over every tool, chart style and report — type `dasha`, `sade sati`, `muhurat` and land on the real, focused section. This release adds the glance, right-now windows, dasha timeline and share card to that index. The profile sheet's city atlas (4,334 places after the 1.2.0 expansion) is likewise filterable by typing |
| Reading a report on a bus | **🔊 Listen**: the Today brief and Ask readings can be spoken aloud by the device (in the UI language's voice) |

All of it is covered by 637 tests (`npm test`), including new suites for the glance/moon/windows arithmetic, the timeline tiling and share-card escaping, a jsdom click-through of search → timeline, share-card preview, city filtering and Listen, deterministic Ask-anything routing from free text to a rule-cited reading, and the Sky Dome / Evidence Lab / Sky Witness suites.

---

## New on this branch — the question is the query

The Ask tab used to treat the free-text box as a *label*: the five topic chips chose the reading, so “What does my 7th house say?” produced a career reading and the words you typed changed nothing. That is the one place an incumbent’s AI astrologer still feels alive, so it is the one place this branch attacks — with a deterministic parser instead of a persona.

| Incumbent answer | Satya’s answer |
|---|---|
| An AI chat that interprets your question, differently every time, while a meter runs | **The words pick the reading.** `js/qa.js` reads the question — area, named houses, named grahas, time horizon — in English, हिन्दी, ଓଡ଼ିଆ, தமிழ், తెలుగు and বাংলা, then re-picks the dasha window over the *focus* houses and prints the exact placements it used. Same question + chart → same hash, every run |
| “I cannot answer that”, or a paid escalation | **A visible read, with its confidence.** The card says *“we read your question as: marriage & partnerships · 7th house · next year”* before the reading, so a wrong parse is something you can see and correct by adding a house number or a graha name — never a silent misread |
| Prose that could describe anyone | **House and graha findings as facts.** “What does Saturn in my 10th house mean?” prints Saturn’s sign, degree, house, dignity, nakshatra and the houses it rules, and the 10th house’s lord and occupants — the evidence, not a paragraph |
| A topic label on a ledger row | **The question travels with the claim.** Every saved ledger entry records what you actually asked, so the accountability loop closes on the question, not on a topic bucket |
| A screenshot of prose | **The answer as a receipt.** ↗ Share this answer draws the question, the parse, the running dasha, the checkable window, every cited claim and the determinism hash on a 1080×1350 card — evidence that travels, not a paragraph |

The parser is honest about its limits: a question with no recognisable area says so (“no specific area detected — answering for career & vocation”), house phrases are stripped before area words are scored (so “7th house” is a bhava, not the home topic), and the non-Hindi keyword vocabulary is labelled as unreviewed in the module’s own header — the same rule the interface translation follows. Nothing is invented, no wording varies, and the reading is still built from the same `BPHS-*` rule engine as every other screen. 16 new tests cover the parser, the focus windows, the ledger shape, the shareable answer receipt and a jsdom click-through of live preview → reading → determinism → ledger.

---

## Why this exists

A teardown of the dominant Indian astrology app (AstroSage Kundli: AI Astrology — 50M+ downloads, 4.3★ / 1.13M reviews) shows a powerful free chart tool used as a funnel into metered consultations. Google's own AI review summary on its Play listing flags *"unexpected price increases"* and *"minimum balance rules and unexpected fees"*. Reviews describe advertised ₹1/min rates jumping to ₹15–₹16/min, minimum wallet balances that trap unused money, AI that asks extra questions to extend billable time, contradictory answers from different personas, and AI/human guru listings that are not clearly distinguished.

**Satya inverts every one of those incentives.**

| | Typical incumbent | Satya |
|---|---|---|
| Answers | LLM persona, varies across chats | Deterministic rule engine; same input → same output (hash verified in-app) |
| Evidence | Hidden | Every claim cites a chart fact + classical rule ID (BPHS) |
| Pricing | Per-minute meter, wallet, minimum balance | No meter, no wallet, no lock-in, no remedy shop, no ads |
| Prediction quality | Unfalsifiable | Timestamped **Prediction Ledger** with user-confirmed outcomes and accuracy score |
| Birth time | Exact time demanded | Explicit confidence levels, and the uncertainty **propagates**: an unsettled time cannot print a settled Lagna claim (Manglik, yogas, houses) |
| Trust | "Trust the guru" | **Reading Audit**: paste any other app's reading and see fear/upsell flags vs. your actual chart |
| Data | Account, cloud, ad data types | 100% on-device, exportable, one-tap erase, zero network calls |

---

## Design

A quiet **observatory aesthetic**: deep ink surfaces, brass accents and ivory parchment chart paper, with Devanagari labels over English (कुंडली / Chart, प्रश्न / Ask, पंजी / Ledger, परीक्षा / Audit), house numbers in Devanagari and an eight-pointed yantra launcher icon. The interface is responsive: a navigation rail on larger screens and a five-destination dock on phones, with Ledger and Audit kept one tap away in More. A personalised Today briefing, quick actions and inline SVG icons make the advanced engine easier to reach without turning it into a generic SaaS dashboard. Everything is CSS + inline SVG — no web fonts, no remote images, no network.

A deliberate **temple-kundli aesthetic**, not a SaaS dashboard — and since the homecoming pass, the first three seconds match the next thirty: a splash that fades to the shell, a welcome that states the vows instead of upselling, a diya flickering beside the date, marigolds when the sky first becomes *yours*. The aesthetic itself: maroon ground, gold-leaf hairlines, ivory parchment chart paper, Devanagari labels over English (कुंडली / Chart, प्रश्न / Ask, पंजी / Ledger, परीक्षा / Audit), house numbers in Devanagari, an eight-pointed yantra launcher icon, and das-rule "receipt paper" for ledger entries. Everything is CSS + inline SVG — no web fonts, no image assets, no network.

### The 1.1 upgrade: a cockpit, not a catalogue

The engine was never the bottleneck — finding and reading its output was. Four additions close that gap without touching the no-meter, no-fear rules:

- **Right now, measured (Today, at the top)** — where this exact minute sits inside *your* day arc (sunrise→sunset, then sunset→next sunrise), the running **hora** and **choghadiya**, whether **Rahu Kaal is actually in force**, the Moon's phase geometry (name, % lit, elongation, days to the next exact phase), and **elapsed-time bars for the running Vimshottari maha/antar** with their end dates. Facts and clocks only; the card says it is not a prediction.
- **Find anything (⌕ button, or Ctrl/⌘+K)** — one search box over every tool and section in the app (Shadbala, KP, marriage muhurta, due claims, …). Picking a result switches tab *and* lands focus on the exact card, instead of scrolling a shelf.
- **Planet inspector** — tap any graha in the positions table (or in the selected house) for its full receipt: dispositor and its placement, ruled houses, nakshatra, D9/vargottama, KP chain, Sun separation, conjunctions, whole-sign aspects thrown and received, and both strength scores (Shadbala rupas vs minimum, Vimshopaka /20). No other free app prints a graha's paperwork like this.
- **Due claims queue** — ledger claims whose checkable window has passed now surface on Today ("N claims ready to resolve") and isolate under a **Due to resolve** filter in the Ledger, so the accountability loop actually closes.

## Features

1. **Today — the daily screen, with no fortune-telling in it** — the app now opens on the question people actually open an astrology app for, and answers only the parts that have answers: the **panchang at your own place** (tithi, nakshatra, yoga, karana, sunrise, sunset, Rahu Kaal, all computed from the sky), **where every graha is right now** with its whole-sign house from your natal Moon *and* from your Lagna, a live **Right now** strip (day arc, hora, choghadiya, Rahu Kaal in force or not, Moon phase, dasha elapsed bars, expired ledger windows), **what actually changed since your last visit (since yesterday on a first visit)** (a sign change or a retrograde flip — and nothing when nothing did, which is most days), the **classical transit flags** named with their rules (Sade Sati is Saturn in the 12th/1st/2nd from the Moon, not a mood), and the **next exact dated contacts**. What it will not do is tell you the day will be good: that needs a rule the tradition does not agree on, so the screen says so in as many words. The same screen carries the **राशिफल for all twelve Moon signs** — not a paragraph per sign, but the classical table itself: which graha transits which house from that sign, whether Phaladeepika 26 calls that house favourable, a count, and the Sade Sati phase if one applies. Rahu and Ketu are marked **disputed** rather than folded into the count, because the classical texts genuinely disagree about them. Below it sits the **panchang calendar**: a real month grid, computed for your coordinates rather than copied from an almanac — the tithi at sunrise (S/K plus the number within the fortnight), the nakshatra, a dot on every festival day, ‹ › to page months, and any day openable for its full panchang, sunrise and Rahu Kaal. The card says why it can differ from a printed panchang by a day (a tithi can span two sunrises) instead of pretending that cannot happen. The Chart tab carries **numerology** the same way: the janma, bhagya and name numbers with every reduction printed, both the Pythagorean and the Chaldean spellings (they disagree — that is normal, so both are kept), and then the part no numerology app does: the number's classical graha is looked up **in your actual chart**, so "5 → Mercury" is followed by where Mercury really sits. The card says out loud that this is arithmetic, not astronomy. The Match tab adds the **marriage muhurta**: it searches the next three, six or twelve months for days that pass the four classical screens (vivaha nakshatra, non-Riktā tithi, Monday/Wednesday/Thursday/Friday, and — the one no calendar app does — a **benefic actually rising in the lagna**, computed minute by minute for your latitude), never inside Rahu Kaal, and then prints the rule list with its sources. Disputed rules (Mula, Magha, Purnima, Saturday) are carried with the reason and only demote a day, never silently delete it.
2. **Deterministic birth chart (D1) in four regional layouts** — **North Indian** (houses fixed, house 1 top centre, tap any house to rotate it into Lagna), **South Indian** (signs fixed, Pisces top-left, the order running clockwise — the convention, not an approximation of it), **East Indian** (the Bengali and Odia frame: a 3&times;3 grid whose four corner cells split diagonally, Aries at the top centre, anticlockwise) and a **sidereal wheel** with the ascendant on the left and the major aspects drawn as chords inside it. All four carry the same twelve houses, the same nine grahas and the same degrees, because they are drawn from one geometry module — the tests check that the cells tile the page without overlap and that every graha lands in the cell of its own sign in every sign-fixed style. Toggle degrees, full graha table with nakshatra, dignity, retrogrades, ayanamsa (Lahiri / KP / Raman / Sayan), and Whole Sign houses.
3. **Derived charts — one sky, five ways of looking at it** — the birth chart plus the four classical derivations, each shown as a formula on the card rather than a mood: **the 9th harmonic** (every longitude × 9 — which *is* the navamsa, and the test proves it against the varga engine, two different roads to the same sign), **draconic** (measured from the true node, so Rahu sits exactly on 0° Aries and every separation is preserved), **secondary progressions** (a day for a year — the chart cast for birth + one day per year lived, ascendant included instead of frozen) and **solar arc** (the progressed Sun's actual advance applied to every graha, not a flat 1°/year guess). Each view recomputes dignity, houses, nakshatras and retrogrades from the transformed longitudes and prints its own hash, so a derived chart can never quietly pretend to be the natal one.

4. **Explainable Ask** — type a real question ("Will I get a visa this year?", "When will I have a baby?", "Should I fight the court case?") in English, Hindi, Odia, Tamil, Telugu or Bengali and a deterministic, printed lexicon routes it to one of **12 life areas** (the original five — Career, Marriage, Finance, Home, Mind & wellbeing — plus Education, Children, Travel, Purpose, Legal, Siblings and Life direction), showing the matched words instead of hiding the guess; tapping a topic locks that choice until the text changes, and an unmatched question says so. Each reading is assembled from explicit computed rules with `BPHS-*` citations, an honest confidence cap (never "certain"), a classical date window explicitly labelled interpretive, and a **"Verify determinism"** button that re-runs the engine and compares output hashes. Every reading can also produce a user-owned **reading plan** with one action, observable success criteria and a review date.
5. **Prediction Ledger + Evidence Lab + reading plans** — save claims, confirm or refute them when the window passes, see overall, per-topic **and per-rule** accuracy with Wilson 95% intervals, shrunk estimates, evidence grades and confidence calibration, independently measure dated astronomical claims in the **Sky Witness**, add notes, export/import JSON, or wipe everything. Personal reading plans have their own outcome notes and review queue and never affect astrology accuracy.
6. **Reading Audit** — paste a reading from another app or astrologer; flags fear framing, remedy/spend pressure, urgency pressure, karmic blame, unsupported certainty and vagueness, and cross-checks named planets — in **any of the six interface languages** — against your real chart placements, with its own determinism hash.
7. **Full panchang & muhurta** — the five limbs (tithi with %, vara, nakshatra + pada, nitya yoga, karana) at local sunrise, then the day's usable timing: **Choghadiya day and night** with the current slot highlighted, **planetary Hora** (24), **Rahu Kaal / Gulika / Yamaganda** and **Abhijit** — all derived from *this place's* sunrise and sunset, all free.
8. **Transits, Sade Sati and the annual chart** — every graha's transit house from your Lagna and from your Moon, Saturn/Jupiter special phases, **Sade Sati windows with the actual ingress dates** (computed, bisected to the day), and **Varshphal**: the solar return chart with Muntha and year lord, reproducible to under an arcsecond.
9. **Dasha depth** — Vimshottari to **five levels** (maha › antar › pratyantar › sookshma › prana), **Yogini dasha**, and **KP star → sub → sub-sub → sub-sub-sub** lords — no paid "advanced report" unlock.
10. **Divisional charts — the full Shodashavarga** — D1, D2, D3, D4, D7, D9, D10, D12, D16, D20, D24, D27, D30, D40, D45, D60, each drawn with the same North/South renderer, plus every varga's Lagna in one table. Parashari start rules (kendra step, movable/fixed/dual, odd/even, element, the five unequal Trimsamsa bands) are encoded once in `js/vargas.js`, and the engine's own D9 delegates to them. D5/D6/D8/D11 are deliberately omitted — BPHS has no rule for them and published schemes disagree, so Satya says so instead of printing a confident wrong chart.
11. **Ashtakavarga** — Bhinnashtakavarga for the seven grahas and the 337-bindu Sarvashtakavarga, house by house with classical strong/average/weak bands. Tables are asserted against their classical totals at load, so a typo breaks the build instead of a reading.
12. **Ashtakoota matching (36 gunas)** — Varna, Vashya, Tara, Yoni, Graha Maitri, Gana, Bhakoot, Nadi, each with its points, the fact that produced them and a note; manglik for both charts; classical exceptions are named but **not** silently applied.
13. **Chart overlay — the two whole charts, read against each other, plus the two relationship charts** — Ashtakoota only ever looks at the two Moons, so matching ends with it in most apps. Satya draws **both charts side by side** and then reads them against each other: **every graha of one against every graha of the other** with the same settled orbs the wheel uses (and the tightest 14 printed with their exact separation, so an argument can start from the number), **house overlays** in both directions — where your grahas land in their houses and theirs in yours, counted from each person's own ascendant — and **the shared clock**: the mahadasha years both charts run at once, which is the only Vimshottari level two people can be said to share. There is deliberately **no total, no percentage and no verdict**: classical synastry has no agreed scoring rule, so a number there would be invention rather than calculation. The card ends by saying exactly that, and carries a hash. It also offers the two classical relationship charts: the **composite** (the midpoint of every pair of grahas, taken the short way round, with the nodes averaged once because Rahu and Ketu are a single axis — a picture of the relationship rather than of either person) and the **Davison** (a *real* chart cast for the midpoint in time and place between the two births, computed in UT so no local-time convention is invented). The composite is arithmetic on two charts; the Davison is an actual sky, and the card says which is which.
14. **Yogas & doshas** — Gaja Kesari, Budha-Aditya (with combustion check), Chandra-Mangala, Dharma-Karmadhipati Raja, Dhana, Vipreet Raja, Kemadruma, Sakata, Kuja dosha, vargottama; Kaal Sarp is included but explicitly labelled non-classical. Every line cites BPHS / Phaladeepika / Saravali.
15. **Birth-time sensitivity — and it propagates** — recomputes the entire chart at ±5/15/30/60 minutes and tells you which conclusions survive, how many minutes until the Lagna changes sign, and which grahas change house. No other astrology app does this. Crucially the answer is not left on that one card: the declared confidence drives the whole app. A `lagnaWindow` (cheap — a graha's **sign** never moves when its birth time is corrected, only its house does, so this is horizon arithmetic, not 12 chart builds) is fed to every Lagna-dependent claim. **Manglik becomes "undetermined"** with the house list and the reason instead of a red dosha pill; **each yoga/dosha is re-tested under every admitted Lagna and printed with a count**, including ones the drawn chart misses; **Today marks its from-Lagna numbers with a `?`** while stating that the signs, degrees and Moon-based houses stand regardless. An unknown time can no longer be made to say anything an exact time would be refused. And when the time itself is in doubt, **rectification** tests it: enter dated life events (a marriage, a child, a move, a career break) and Satya rebuilds the chart across every minute the declared doubt allows, runs the Vimshottari period that held on each event’s date, and ranks the Lagna windows whose antara lord is the event’s significator. The evidence is printed per event, weak and tied verdicts are labelled as such, and the recorded time is never overwritten without your pressing the button.
16. **Kundli export** — one click writes a self-contained HTML kundli (inline SVG chart, planet table, vargas, Ashtakavarga, yogas, dasha, sensitivity note) to `Downloads/Satya/`; open it anywhere and Print → Save as PDF. No PDF library, no server, no watermark.
17. **City atlas with real DST** — 4,334 places (446 curated, Odisha towns first, plus 3,888 GeoNames-derived), each with its IANA zone; the offset is computed *for the birth date* using the statutory rules, including the 1968–71 British permanent summer time and the 2007 change to the US rule. The profile screen shows the zone and whether daylight saving was applied, so a birth time entered abroad can't silently shift every graha.
18. **Prashna (horary) for unknown birth times** — cast the chart of the moment you ask, at your place: Lagna lord, Moon's phase and house, the significator of the matter, benefics/malefics on the Lagna, combustion and retrogression, each with a Prashna Marga / Shatpanchashika citation and a weight. A **stability check** re-casts at ±1 and ±5 minutes and says whether the answer is a snapshot or holds.
19. **Muhurta search** — pick an occasion (marriage, house entry, business, travel, study, property, and the baby ceremonies — naming, first food, first haircut, thread ceremony), and Satya scans the next 45 days for days that satisfy the classical nakshatra list, a non-Rikta tithi and an allowed weekday, then hands you a Choghadiya window that does **not** overlap Rahu Kaal, Gulika or Yamaganda. If nothing qualifies it says so.
20. **Festival calendar — computed, not copied** — 30 festivals for any year, from any city: Makar Sankranti, Vasant Panchami, Maha Shivratri, Holi, Gudi Padwa, Pana Sankranti, Ram Navami, Akshaya Tritiya, Raja Parba, Guru Purnima, Nag Panchami, Raksha Bandhan, Janmashtami, Hartalika Teej, Ganesh Chaturthi, Anant Chaturdashi, Kanya Sankranti, Durga Ashtami, Vijayadashami, Kumar Purnima, Karva Chauth, Dhanteras, Narak Chaturdashi, Diwali, Govardhan, Bhai Dooj, Chhath, Dev Uthani Ekadashi, Kartik Purnima, Prathamashtami — each with its Devanagari and Odia name, the **tithi and month rule that produced the date**, and the time of day the tradition actually checks it (sunrise, madhyahna, pradosh, nishita). The Odia festivals (Raja, Kumar Purnima, Prathamashtami) are in because this app is built in Odisha. Published calendars disagree with each other by a day; Satya shows its work instead of picking a table.
21. **Shadbala — the six-fold strength, with the arithmetic showing** — every graha's Sthana (uchcha, dignity across seven vargas, odd/even, kendra, drekkana), Dig (direction), Kala (day/night, paksha, tribhaga, the year/month/weekday/hora lords, ayana and declination), Cheshta (motion), Naisargika and Drik (aspects) in virupas, totalled into rupas and measured against **the minimum BPHS itself sets** for that graha — Sun 6.5, Moon 6, Mars 5, Mercury 7, Jupiter 6.5, Venus 5.5, Saturn 5. The ratio, not the raw total, is what ranks a chart, so a small-minimum graha can beat a big one. Everything is computed from your own sunrise, planetary hour and solar month. Where the printed recensions genuinely disagree — the drik double-count of Mercury and Jupiter in 27.19, the winner of a graha yuddha, Sun-and-Moon cheshta already living inside Kala Bala — Satya names the choice instead of silently picking one.
22. **Vimshopaka Bala — does the dignity survive the vargas?** — the twenty-point measure across **all four Parashari schemes**: Shadvarga (6 charts), Saptavarga (7), Dashavarga (10) and Shodashavarga (16). Each chart is weighted (D1 6 · D9 5 · D60 5 in Dashavarga and 4 in Shodashavarga …), scored by the graha's five-fold friendship with the sign's lord (own 20, great friend 18, friend 15, neutral 10, enemy 7, great enemy 5), multiplied and divided by 20 — and every one of those multiplications is printed, so a score of 16.30 is arithmetic you can check rather than a number from a menu. Shadbala and Vimshopaka disagree on purpose: one measures the rasi chart, the other asks whether the dignity holds when the zodiac is divided.
23. **Udu dasha — the conditional nakshatra dashas** — Vimshottari is the udu dasha every chart gets; this adds the two the texts pair with it: **Ashtottari** (108 years, eight grahas, no Ketu) and **Shodashottari** (116 years, counted from Pushya). Both cast in full — balance at birth from the unexpired part of the Moon's nakshatra, the whole mahadasha sequence, and the running mahadasha › antardasha. Eligibility is *disputed* in the tradition, so Satya tests it item by item and prints a ✓ or ✗ against each: Rahu in a kendra or trikona from the lagna lord, day birth in Krishna paksha, the lagna in the Moon's or Sun's hora. Where other software silently picks one reading, this shows you the reading.
24. **Six interface languages — English, हिन्दी, ଓଡ଼ିଆ, தமிழ், తెలుగు, বাংলা** — the language card in **More** switches every label the app owns: tab names, section titles, card headings, buttons, and the data vocabulary itself (grahas, signs, nakshatras, tithis, weekdays, choghadiya slots, karana and nitya-yoga names, strength grades). The choice is remembered on the device and `<html lang>` follows it, so a screen reader pronounces what it reads. A test drives all eight tabs in every language and asserts that **not one Devanagari character survives** in a non-Devanagari interface — the sweep pass drops a term it cannot translate rather than leaving the reader with two scripts in one sentence. Two rules keep it honest: **technical terms are translated, not transliterated** (षड्बल · ଷଡବଳ, विंशोपक बल · ବିଂଶୋପକ ବଳ) and **the explanatory notes stay in English on purpose** — a machine-translated explanation of *why* Ashtottari applies would be worse than no translation, and the card says so instead of pretending the app is fully localised. Odia conversion runs longest-token-first, so गुरुवार becomes ଗୁରୁବାର and never ଗୁରୁ+ବାର.
25. **KP in full — Placidus cusps, sub-lords, significators, ruling planets** — Krishnamurti Paddhati reads a house from its **cusp**, not from a whole sign, so this card computes Placidus cusps from first principles: the 11th and 12th are the ecliptic degrees that have completed one and two thirds of their *own* diurnal semi-arc from the meridian, the 2nd and 3rd the same fractions of their nocturnal semi-arc past the ascendant. Each cusp is a fixed point (the semi-arc depends on the declination of the degree being solved) iterated to 1e-9°, and the 1st cusp reproduces the engine's ascendant to the arcsecond — the test asserts exactly that. Every cusp and every graha then carries its **star → sub → sub-sub** chain, computed as the Vimshottari 120-year proportion applied inside the nakshatra and again inside the sub, so 800′ of Ashwini splits into 46′40″ Ketu, 133′20″ Venus, 40′ Sun and so on. The four classical significator groups (A planets in the occupants' stars, B occupants, C planets in the owners' stars, D owners) are printed for all twelve houses, and the **ruling planets** for the current moment — day lord, Moon's sign and star lords, lagna's sign and star lords — are read from the live sky rather than the natal chart. Two honesty points, printed on the card: above the polar circles a degree can stay above the horizon all day, so Placidus has no answer and the app falls back to whole-sign cusps and says so; and where practitioners split over Rahu/Ketu owning Aquarius and Scorpio, Satya uses the seven classical lords and names the choice.
26. **The report is the artefact — 14 pages, A4, free** — one click exports a self-contained HTML document: a cover, a contents page, **both chart styles** (North Indian diamond and South Indian square, drawn from the same numbers so they cannot disagree), the planet table, the panchang at birth, the 16 vargas, SAV, Shadbala, Vimshopaka, the **full KP layer**, dashas (Vimshottari to five levels, Yogini, and the conditional Udu dashas with every eligibility test), the yogas, today's transits, the birth-time sensitivity verdict, and a provenance page that says in plain words what the document is *not*. Each page is a real A4 page with a running head and a page number, so `Print → Save as PDF` needs no PDF library, no server and no network — the file has no scripts, no fonts and no external links. No watermark, no unlock step, no "premium report": the paid PDF is the incumbent's flagship product and here it is the free one.
27. **Finish: motion, focus and contrast — and it can be used with a keyboard** — a small motion system (each view rises 6 px once, the sheet slides, the kundli draws itself, the tab bar grows an underline) that only runs inside `prefers-reduced-motion: no-preference` and collapses to nothing when the system asks for less. A real focus discipline: a **skip link** as the first stop, a gold `:focus-visible` ring instead of the browser default, `role="tablist"`/`role="tab"` with `aria-selected`, `aria-current` and a labelled tab panel, **arrow keys, Home and End walk the visible tab bar**, `aria-pressed` on every segmented control, a **focus trap in the profile sheet** that returns you to the chip you opened it from, and a `role="status"` toast a screen reader actually announces. Touch targets are a minimum 44 px, muted text was lightened past 4.5:1, and `prefers-contrast: more` thickens borders for readers who ask for it. The More tab also states its own warranty in one line — whether the offline cache is ready, installing, or unusable in this WebView — instead of silently claiming to work offline.
28. **Jaimini — the other classical school** — Chara Karakas ranked by degrees travelled inside the sign (Atmakaraka down to Darakaraka), with the Karakamsa read from the D9 Lagna. Whether Rahu is admitted — and counted backwards — is the one genuine recension dispute, so both schemes are computed and the choice is a toggle, never a hidden default. It disagrees with the Parashari reading by design, and is printed as a second opinion, not a replacement.
29. **The year ahead, to the day — exact transit dates, not a written paragraph** — the incumbent sells a yearly horoscope; this is the receipt-first counterpart. For the next twelve months the app samples the real sky every day and **bisects every graha→natal-degree crossing to the second**: Saturn, Jupiter, Mars, Rahu and Ketu touching your **Lagna, Moon, Sun** by conjunction, opposition or either square, plus the **sign ingresses** of the slow grahas (Mars is left out on purpose — six sign changes a year is noise, not news). Nothing is read from an almanac table: the module reuses the same VSOP87 positions as the rest of the engine, and the test measures the residual by substituting the solved instant back into the longitude function — the worst error across a full year is **9.1 × 10⁻⁷°**, about 0.003 arcseconds. Each row prints its date, graha, aspect, the natal degree it contacts, and ℞ when the graha is retrograde at that instant (direction is read from the sky either side of the crossing, not assumed). Each row also prints the **Vimshottari period running at that instant** (mahadasha › antardasha) and is marked *activated* only when that period names the transiting graha or owns the sign being contacted — the technique is disputed, so it is labelled with its reason rather than scored. And because a date you cannot put in a calendar is a date you will forget, the card exports the whole year as an **.ics file**: RFC 5545 built by hand, CRLF line endings, 75-octet folding that never splits a character, escaped text, one timed event per date with its derivation in the description, and UIDs derived from the result hash so re-exporting *updates* the events instead of duplicating them. No library, no server, no network. The whole list is memoised per profile and today, carries a **determinism hash**, and the card says in one line what it is: arithmetic, not prediction.
30. **The birth-time registry — which screens survive an unknown hour** — one question every astrology app avoids: *if my birth time is wrong, what have I actually been reading?* `js/certainty.js` answers it by **measurement, not a dependency table**: it re-runs each technique from every Lagna the profile's stated confidence admits to and reports how many agree. The distinction is worth more than a disclaimer, because it cuts both ways. **Vimshottari dasha, Yogini, Vimshopaka Bala, graha signs and the panchang contain no ascendant arithmetic at all** — verified identical across all twelve candidate Lagnas — so an unknown birth hour costs a user none of them, and saying only "houses are provisional" would undersell what is still readable. What *does* move is flagged with its count; what is too costly to re-run twelve times on a phone (Shadbala, KP) is labelled structural instead of showing a measured number it never measured. And **KP is withheld outright** — its 1st cusp is the ascendant, so twelve open Lagnas means twelve different sub-lord sets, not one answer with error bars. The live-sky half that needs no birth time (day lord, the Moon's sign and star lords) stays on screen, marked. Ashtakavarga got the most interesting result: the **337 total is invariant under every Lagna** — because the Lagna contributes a fixed count of houses — while the distribution across signs moves, which is precisely the kind of nuance a generic "results may vary" warning would destroy.
31. **A jump index on the reference shelf** — the More tab holds twenty-one tools; a chip row at the top scrolls and moves keyboard focus straight to any of them (Language, Learn, Life timeline, Panchang, Muhurat, Festivals, Eclipses, Transits, Year ahead, Birth time, Rectify time, Varshphal, Shadbala, Vimshopaka, Jaimini, Udu dasha, KP, Dasha, Sky Lab, Our promise, Your data) instead of a long blind scroll. Each section is a focusable landmark, so a screen reader lands on the heading it asked for.
32. **Privacy-first** — no Android `INTERNET` permission at all; all data in `localStorage` on the device; JSON backup/export (profile, partner, claims, reading plans and check-ins) and one-tap erase.
33. **Daily briefing, lunar phases and a real life timeline** — Today adds a measured greeting, an SVG Moon phase with illumination and the next new/full moons, Tara Bala counted from the birth nakshatra, Choghadiya/Hora/Rahu Kaal at a glance, and date arithmetic with its working and chart cross-checks. The Chart and More tabs tile the Vimshottari mahadasha sequence through exactly 120 years, highlight the current period and print the next change. A shareable text briefing and a PNG chart card keep the receipts with the chart; none of it is a forecast.
34. **Free Learn hub and daily check-ins** — More contains a searchable, source-labelled shelf of grahas, signs, houses, all 27 nakshatras, panchang limbs, dashas, yogas/doshas and concepts, with multilingual labels and no paywall. Today also has a private one-word-a-day check-in (mood plus optional note), a real consecutive-day streak, history in Ledger, and backup/restore/erase support for `satya.journal.v1`. Moods are descriptions, not diagnoses.
35. **Sky Lab — the actual sky, separated from interpretation** — a new offline astronomy screen with a drawn Moon phase and illuminated fraction, topocentric altitude/azimuth for the Sun, Moon and five bright planets, the next moonrise/moonset crossings, and the next eight exact new/quarter/full/quarter instants. It uses the same VSOP87/ELP-2000 core as the kundli, evaluates the location's DST at each event, and exports a stable-UID RFC 5545 calendar. Sign names are explicitly tropical; altitude is geometric, and the card says that “above the horizon” is not a visibility or fortune prediction. `tests/sky.test.js` checks the phase solutions against Meeus chapter 49 and rise/set/illumination against independent SunCalc reference values.
36. **Family kundlis — many people, one device** — every incumbent lets you save more than one chart; Satya used to keep exactly one, so checking a partner's or child's kundli meant overwriting your own. Now there is a collection (`js/profiles.js`): add, switch, copy and delete kundlis from the header's 👥 sheet, with each one's Lagna shown before you switch. The active kundli is still mirrored to the original `satya.profile.v1` key, so reports, exports and pre-upgrade backups keep working untouched — and an install from before this feature migrates its saved chart into the collection on first launch. Ledger claims saved from a reading now record which kundli they came from, backups carry the whole collection (invalid entries are rejected on import, never loaded), and "Erase everything" removes every saved person's birth details plus the current-place coordinates — the wipe is owned by one function in `ledger.js` so a new kind of stored data cannot hide behind a second path. The profile form also grows a **search box over the 4,334-place atlas**: type "cutt" or "lon" and the dropdown narrows, with the selection never left pointing at a hidden city.
37. **Find anything (`Ctrl+K`)** — fifty destinations under a tab bar is a filing cabinet, not an interface. A search sheet (header button or Ctrl/⌘+K, from anywhere, even mid-typing) indexes every tool, chart style, varga and report by name and synonym — "sade sati", "d9", "muhurat", "export" — and lands you on the section with keyboard focus moved onto it, the way the jump index does for the More tab. Every hit is a screen the app already computes; there is nothing to unlock.
38. **Today, where you actually are — current place + a drawn Moon** — a panchang is a fact about a place, and the birth place stops being that place when you travel. One tap on **📍 Use my current place for Today** asks the browser for coordinates (only then, only on tap), stores them on-device beside everything else, and re-aims the Today panchang, sky and calendar at where today is being lived — while the natal houses stay birth facts and the card says so. "Back to birth place" undoes it; erase removes the coordinates too. The Today header also gains the brief incumbents fake with prose: a **drawn Moon** (the terminator is an ellipse of width r·|cos elongation|, so crescents, quarters and gibbous phases are geometry, not clip-art), illumination % from the same elongation identity the sky explorer uses, the Moon's sign and nakshatra-pada, the running dasha, and the next exact dated contact — facts only, still no forecast.
39. **Listen & share, on-device** — **🔊 Listen** reads a generated reading (or today's brief) aloud with the platform's built-in speech synthesis, in the current interface language, with zero audio leaving the device — the text-to-speech answer to a per-minute "talk to an astrologer" call, reading the same deterministic words already on screen. Where a browser has no voice, the button says so in plain words instead of dying silently. Sharing likewise uses the platform sheet when it exists: the chart receipt copies as before when there is no share target, and **Download chart image** now shares the PNG file itself where `canShare` allows it, falling back to the download. A cancelled share sheet is treated as a cancellation, never as an error with a toast scolding you for it.
40. **The homecoming — a first-run experience that respects the first minute** — a cold-start splash (an in-app ॐ fade on every platform, plus a native Android 12+ splash screen with the yantra on maroon), then a full-screen welcome that states the three vows in plain words — receipts, not remedies, on this device only, no meter ever — with two doors: **Create my kundli** (opens the birth form) or **Look at a sample chart first** (dismisses, remembers, and the Today screen keeps the inline invitation until a profile exists). Every animation is inside `prefers-reduced-motion: no-preference`, the dialog is focus-managed and Escape-safe, and a fresh install never silently shows a stranger's chart without saying so.
41. **The Today hero — an oil lamp, not a funnel** — the landing screen now greets by the local hour (शुभ प्रभात / Good morning …), prints the date long (**2 January 2027 · Saturday**), draws a flickering CSS diya (silent under reduced motion), keeps the tithi/nakshatra pills, and carries the control the screen exists for: **↗ Share this receipt** (listening to the brief is already wired on-device by the shell's own Listen).
42. **The receipt, with its hash on it** — every claim Satya makes can leave the device as *evidence*, not as a screenshot of prose: **↗ Share this receipt** on Today and on every ledger entry draws a 1080×1350 temple-styled card on a canvas, on device — the mandala, the double temple rule, the eight-pointed **yantra brand mark drawn as vectors** (never a font glyph, so it cannot render as tofu on a share target), the panchang rows or the sealed claim, and the one thing no screenshot has: the **determinism hash** (Today) or the **ledger reference** (a claim), so anyone holding the image can recompute and check it. Sharing goes through the system share sheet with the PNG attached, falling back to a PNG download, then to the plain-text rendering — never a hard failure. And one human moment for the two events that earn it: a brief scatter of **marigold petals** when birth details are saved (the sample chart stops being Aarav's) and when a prediction is confirmed — silent under reduced motion, always.
43. **Grahan: every eclipse for two years, computed for your own coordinates** — a printed panchang gives one city's eclipse timings for the whole country, but a solar eclipse's contacts shift by minutes from town to town, and whether a lunar eclipse can be seen at all depends on your own horizon. `js/grahan.js` computes both from the same VSOP87 Sun and ELP-2000 Moon as the rest of the app. Lunar eclipses come from the Moon's distance to the Earth's shadow, enlarged for the atmosphere by Danjon's rule (the convention of NASA's Five Millennium Canon). Solar eclipses come from the shadow axis: γ and the Besselian cone radii decide **partial / annular / total / hybrid**, including the non-central cases. Your **local contacts** (sparsha, greatest, moksha, and totality or the ring of fire) come from the Moon's position as seen from your latitude and longitude, with the share of the Sun covered, the Sun's altitude, and whether it rises or sets already eclipsed. **Sutak** is printed as what it is, a ritual convention (Dharmasindhu / Nirnayasindhu: 12 h before a solar, 9 h before a lunar grahan), kept only where the grahan is visible and never for a penumbral one. It comes with **no health claim and nothing to buy**. Each eclipse also shows its sidereal sign and nakshatra and the house it falls in from your Moon and your Lagna, with a **?** when the birth time is not settled. The rashi-wise "grahan phal" tables are left out because publishers disagree, and the card says so. The accuracy is measured, not asserted. Against the independent astronomy-engine library the module finds **the same 230 eclipses from 2000 to 2050**, with greatest eclipse within **21 s**. Local solar contacts at 20 cities agree within **5 s** typically, and "visible here?" gets the same answer in all 540 city–eclipse pairs checked. The 7 September 2025 total lunar eclipse lands within **16 s** of NASA's published contacts. Today shows the next eclipse and the next one *visible from where you are* (the 📍 current place when you have set one, otherwise the birth place); More lists every eclipse for two years in that place's clock time, with daylight saving applied on each eclipse date when the zone is known.
44. **The daily companion — Big Three, a planned day, and the Moon meeting your chart** — three Today cards from one new pure module (`js/companion.js`). **☉☽↑ · My Big Three** prints the Sun, Moon and Lagna in *both* zodiacs — sidereal degree and tropical degree, element, modality, sign ruler, the Moon's nakshatra-pada and the Lagna lord — with the ayanamsa that separates the zodiacs printed as a number, since the tropical longitude is the sidereal longitude plus exactly that; a birth time that is not Exact marks the Lagna tile **provisional** while the Sun and Moon signs stand. Western apps never show the sidereal sign and Vedic apps never show the tropical one; Satya shows both and the subtraction. **दिन योजना · Your day, planned** merges the day's choghadiya slots (day and night), the hora lord at each slot's midpoint, Rahu Kaal and Abhijit into one timeline bar with a NOW marker and per-slot verdicts — *Begin* for Shubh/Labh/Amrit, *Routine* for Char, *Routine only* for Udveg/Kaal/Rog — where **any Rahu Kaal overlap downgrades the slot even if its choghadiya is Amrit**, with the reason printed; it headlines the next favouring window with a countdown and exports the day's begin windows as a hand-folded RFC 5545 `.ics` with hash-stable UIDs. **चंद्र आज · Moon today** prints the Moon's path for this local day (sign and degree at both midnights, total sweep), any sign ingress to the minute, and every exact contact inside the day — conjunctions with all nine natal grahas and the Lagna, sextile/square/trine/opposition to the Sun, Moon and Lagna — each bisected to the second from the same ELP ephemeris, at the exact natal degree, hash-stamped. The tests recompute the Moon's longitude at each stated contact minute independently and find it within 0.02° of the printed degree. None of the three cards predicts how the day will go; the companion orders the day and dates the geometry, which is the honest version of what the incumbents' widgets gesture at.
45. **The question is the query** — the Ask box is no longer a label. A deterministic parser (`js/qa.js`) reads the sentence you type — the area, any house numbers (English and Indic digits and ordinals: `7th`, `7वां`, `৭ম`, `10వ`), any graha named in any of the six scripts, and the time horizon (`this year`, `next year`, `next 6 months`, `when`, `कब`) — and the reading is rebuilt around it: the dasha window is re-picked over the named houses, a **How we read your question** card prints the parse and its confidence, and a **What we looked at** card prints the exact placements (the house’s lord and occupants; the graha’s sign, degree, house, dignity, nakshatra and ruled houses). A question with no recognisable area says so and falls back to the selected topic; “house” and “घর” are read as a bhava when they follow a number, so “my 7th house” never becomes the home topic. Every saved claim carries the question with it into the Ledger, and **↗ Share this answer** draws the whole thing — question, parse, dasha, window, cited claims and hash — as a receipt PNG.

46. **Ask in your own words — and see the parsing** — `js/question.js` is a six-script keyword router, not a chatbot. Type *"When is my next career shift?"*, *"क्या मुझे इस साल नौकरी मिलेगी?"*, *"ଏହି ବର୍ଷ ମୋର ଚାକିରି ହେବ କି?"* or *"இந்த ஆண்டு திருமணம் எப்போது?"* and the Ask screen prints a **How Satya read your question** receipt: the matched words, the topic routed to, any overlapping topics it deliberately did *not* use, the timeframe and focus noticed, and a parse hash. It then runs the unchanged deterministic engine on that topic; a "when" question puts the dated dasha-window claim first without changing a single rule or the reading hash. Unrecognised text falls back to the selected topic and says so, and the topic buttons override keywords when you say so explicitly. Saved claims keep the question and its parse hash.
47. **4,334 offline places, with real time-zone rules** — the 446 hand-curated presets are now joined by 3,888 GeoNames-derived Indian towns (population 10,000+) and major world cities (`js/vendor/city-atlas.js`, generated by `tools/build-city-atlas.js`). Every imported place is admitted only if its IANA zone is one `places.js` already computes with statutory daylight saving; curated coordinates always win on a name collision, and no duplicate names can reach the picker. The birth form loads only the curated and largest towns up front and searches the entire gazetteer as you type, so thousands of places cost almost nothing on a phone. Place names and coordinates are derived from GeoNames data (CC BY 4.0) via MIT-licensed `all-the-cities` and `city-timezones`, attributed in the profile sheet.
48. **Falsifiable claim contracts** — a time window is not yet a test. Before a claim's window closes, **Define the test** lets you write one concrete, observable outcome and a check date (`criterion`, `checkDate` in `js/ledger.js`). The criterion appears on the claim, governs the **Due to resolve** queue (whichever of the check date or classical window ends first), counts in the **Make each claim testable** scorecard, survives JSON backup/restore and one-tap erase, and is printed on the shared claim receipt. It is explicitly self-reported: the point is to stop hindsight from rewriting a vague sentence, not to pretend the app can verify your life.

49. **The precision receipt — accuracy measured on your device, not asserted in a footer** — every astrology app says "high precision"; Satya prints the difference. `js/precision.js` recomputes the same seven grahas and the ascendant with a second, independent implementation of VSOP87 / ELP-2000 ([`astronomy-engine`](https://github.com/cosinekitty/astronomy) 2.1.19, MIT, vendored at `js/vendor/astronomy-engine.js`), and More → Precision shows every graha's longitude in both engines and the delta in **arcseconds**, with the worst delta, mean delta, grade and a FNV-1a receipt hash. The comparison is like-for-like (ecliptic and equinox of date with nutation; the Sun includes annual aberration on both sides, the Moon and five planets are compared without observer aberration on either side); the ascendant delta is explicitly described as a check that sidereal time and obliquity agree, not two different theories; and an ayanamsa is named as a model choice and reported separately rather than smuggled into the error. The per-graha measured delta also appears in the **planet inspector** on the Chart tab, right under Position, so it travels with the number it qualifies. If the independent engine is missing, the card says the measurement is unavailable and prints no flattering zero. Across six charts spanning 1900–2024 the worst graha delta is **10.5″** (~0.003°), with the Sun under **1″** and the tropical ascendant agreeing to under **0.01″**. All of it is offline: no network call, and the vendored bundle is precached by `sw.js` and bundled into the APK alongside the rest of `www/`. `tests/precision-receipt.test.js` bounds the deltas, pins the hash behaviour and boots the shipped `index.html` to verify the card, the inspector row and the global-search entry.
50. **कब · The When desk — electional timing that is actually yours** — pick one of ten undertakings (marriage, house entry, a venture, travel, study or an exam, land, a vehicle, an interview, treatment, naming) and a horizon of 3, 6 or 12 months, and Satya scans it day by day and then minute by minute. Six **screens** decide and can each refuse a day by name: the act's classical nakshatra list, its tithi classes (Rikta never), its permitted weekdays, a preferred **rising sign holding a benefic at that minute** — computed for your latitude, which is what no printed table can do — a window clear of **Rahu Kaal, Gulika and Yamaganda** inside a favourable **Choghadiya**, and the Moon's nakshatra **at that minute** counted from **your janma nakshatra** (Vipat, Pratyari and Vadha are refused, and the window is cut where the Moon changes nakshatra so one tara holds throughout). Five **factors** then rank what survived — tara, your running **mahadasha/antardasha** against the act's karakas, Chandra Bala, hora/Abhijit, retrograde Mercury or Venus — and every point is printed beside its reason, so the score is visibly the sum of its rows. Because the tara and the dasha come from the active kundli, two people searching the same year get different lists (a test asserts zero overlap in their top eight) — the one thing an almanac cannot do. Each result carries **why not another minute?**, a sheet that walks the same day rising sign by rising sign with the benefic, the Choghadiya slot, the tara and the kaal window at that moment, and the reason every other interval failed; the **refusal log** prints the days that were *not* offered with the screen that refused them; and the top windows export as an RFC 5545 `.ics` with the reasons inside each event and a 30-minute reminder. `npm test` re-checks every returned window against that day's own ascendant, benefics, kaal windows and Moon, and asserts that accepted + refused equals the days scanned.

---

51. **Life returns — the exact-degree milestones every incumbent approximates** — a new pure module (`js/returns.js`, in **More → Life returns** and findable by typing `saturn return` in Find anything) lists every pass of Saturn, Jupiter and Rahu over your exact natal sidereal degree across a 100-year horizon: a coarse 30/60-day scan flags intervals near the target degree, a five-day rescan bisects each crossing to the second, passes are grouped into returns (retrograde triples kept as three dated passes, ℞ the middle one), and each group carries your age at it (`29y 312d`), its pass count, and an `(infancy)` label when a graha was still stationed near your natal degree in your first two years. The card shows the next return with days-to-go and a cycle-progress bar measured from the passes themselves, the last return, and a determinism hash. A return needs only the graha's natal degree, so it is unaffected by birth-time uncertainty — the card prints that arithmetic instead of asking you to trust it. The search was verified against independent one-day and seven-day gold scans over a full century (`tests/returns.test.js`): identical pass lists. No character reading is attached to any date, and there is nothing to buy.

## Bug-hunt log (full app audit)

Every item below was found by driving the real UI in a headless DOM, then fixed and locked with a regression test.

| Area | Bug | Fix |
|---|---|---|
| Panchang | Tithi was clamped at 14, so *every* waning date read "Krishna Amavasya" | 30-tithi numbering with correct paksha; verified against the real new/full moons of Jan 2026 |
| Panchang | Above the polar circle the math produced "sunrise -1:59", "sunset 23:59" | `sunTimes` now reports polar day/night; the UI says "Sun does not set" and Rahu Kaal "Not applicable" |
| Panchang | "Today" used the *birth-place* timezone | Uses the device's calendar date |
| Chart | Lagna showed total longitude (e.g. "Taurus 42.3°") | New `ascendantDegreeInSign` field; always 0–30° |
| Chart | Houses with 4+ grahas were truncated mid-word ("Ju Ve Sa Me…") | Shows three + a `+N` badge |
| Chart | Impossible birth data (lat 999, bad offset) silently produced a wrong chart | `buildChart` validates and throws; UI shows the reason |
| Profile | Name with `&` rendered as `&amp;` in the header chip | Raw text via `textContent` |
| Profile | Custom birthplaces silently became "Bhubaneswar" | Preset + free-text place name |
| Profile | Empty birth time saved an invalid date string | Falls back to 12:00 and marks certainty **Unknown** with an explicit caveat |
| Readings | Grammar: "1 chart rules", "in 1th house" | Pluralisation + real ordinal helper |
| Readings | Every claim window was multi-year or wrong (a 2013 window for a 2026 reading) | Windows anchor to the running antardasha/mahadasha, capped at 3 years so they can actually be checked |
| Ledger | "Save claims" claimed to save duplicates | Reports new vs already-logged claims |
| Service worker | Cache-first served stale JS after an update | Network-first with cache fallback, cache bumped to `v2` |
| Android | `file://` origin is unreliable for `localStorage` (the Ledger) on newer WebViews | Served through `WebViewAssetLoader` on `https://appassets.androidplatform.net` — the supported origin |
| Android | Back button quit the app while a sheet was open | Back closes the sheet first |
| Android | No launcher icon below API 26 | Generated mdpi→xxxhdpi PNGs (`npm run icons`) |
| Tests | Zero UI coverage | 11 UI tests in jsdom + APK verification in CI |
| Match | **Change your own birth data and the Match tab kept certifying the old couple** — the score, the Manglik pills and the line *"same inputs always give 22/36"* all survived replacing the profile wholesale, because submit-time results were plain state while every memoised module keyed itself correctly | One `invalidateChartDerived()` call clears the four unkeyed results (match, muhurat, prashna, reading); a re-profile now asks to be re-run instead of showing a receipt for a person who no longer exists |
| Privacy | **"Erase everything" left the partner behind.** `wipe-all` deleted the profile and ledger but never touched `satya.partner.v1` — a third party's name, exact birth time and coordinates to 4 decimals, which *also* wasn't in the backup, so it was simultaneously invisible and permanent | `Ledger.eraseAll()` owns every key that stores a fact about a person; the export carries the partner too, and import now restores profile + partner, validated by the same `buildChart` gate the profile form uses |
| Daily | The next-phase search could skip a full/new moon that was less than a degree ahead and jump a whole lunation; the timeline also ran past the advertised 120 years | Use a strictly increasing unwrapped target and clip the displayed cycle at birth + 120 years; regression tests cover imminent phases, gaps and the exact endpoint |
| Privacy | The new daily check-in was not yet in “Export all data” or the import flow | Include `satya.journal.v1` in backup/restore and erase-all, validate imported calendar dates, and test a full round-trip |
| KP | **Three full cards of cusps, sub-lords and significators were printed from an ascendant the profile said it did not know.** KP reads every house from its cusp and the 1st cusp *is* the ascendant, so an unknown hour makes the layer meaningless, not merely fuzzy | Withheld outright — the only technique the app refuses rather than hedges — while the ruling planets that need no birth time (day lord, Moon's sign and star lords) stay on screen and the two natal Lagna lords are marked unavailable |
| More | "This device only (localStorage)" was the whole privacy disclosure — an assertion with no itemisation, in an app whose premise is that claims cite their evidence | The data card lists the personal and display keys and what each holds, including the stored partner and check-ins |
| Match | An unknown birth time still printed a confident "Manglik (Mars in 12)" — the single most monetised fear-claim in this market, derived entirely from the Lagna the profile had just declared it did not know | Manglik is now scored across every Lagna the stated confidence allows and prints **"Manglik undetermined"** with the house list and the reason; a provisional dosha loses its red pill and gets the neutral one |
| Chart | Yoga/dosha card asserted house-based conclusions the birth time could not support | `detectWithWindow` re-runs every rule under each admitted Lagna and prints a **count** (`1/2 Lagnas`) per finding; findings the shown chart *misses* but another Lagna forms are surfaced too — doubt hides conclusions as often as it invents them |
| Today | The landing screen showed `from Lagna` house numbers with the same confidence as sign/degree facts, which the birth time cannot touch | Lagna-derived numbers carry a `?` and the card names the provisional half from the trustworthy half |
| Report | Printed yoga page asserted what the app now knows is unsettled | Each hedged finding carries its count and the page states what was re-tested |
| Tests | `npm test` failed (not skipped) on a machine without dev dependencies — two UI tests sat outside the jsdom guard | Both take an explicit `{ skip: 'jsdom not installed' }`, so a bare clone is green instead of red |
| Packaging | `index.html` never loaded four engine modules (`rashifal`, `calendar`, `numerology`, `vivaha`), so the rashifal, panchang calendar, numerology and marriage-muhurta cards silently vanished in the browser and APK — while the test suite passed, because it evaluated a hardcoded script list instead of the shipped page | Script tags added; UI tests now boot from `index.html`'s own `<script src>` list; new `tests/packaging.test.js` asserts every `www/js` module is loaded exactly once, precached by the service worker, and rendered; CI verifies every script the shell loads is bundled in the APK |
| Profile | A saved birth profile that failed to build silently showed the sample chart ("Aarav, Bhubaneswar") as if it were the user's own | A banner on every screen says "This is not your chart", links to the birth form, and keeps the saved profile so it can be corrected |
| Performance | Marriage-muhurta 12-month scan took ~1.3 s: 67% of it recomputed all nine grahas to read three benefics | Computes just Jupiter, Venus and Mercury; output byte-identical (determinism hash unchanged), 12-month scan now ~0.6 s |
| App | Card loaders swallowed errors and returned nothing, so a failed computation looked like a missing feature | A card that cannot be computed now says "not computed" and prints the reason, rather than disappearing or showing a guessed value |
| App | "Today" cache keys used the UTC date, so near midnight the daily cards could show yesterday's sky | Cache keys use the local civil date at the profile's own offset |
| Astronomy | Sidereal time evaluated the Earth's rotation in TT instead of UT, so the clock ran ΔT fast (≈ 56 s in 1987, ≈ 75 s in 2025) and every Lagna sat about 0.25° late. The horizon test could not see it, because it checked `gast()` against itself | `gast()` now takes UT for the rotation term and TT only for nutation; locked by Meeus examples 12.a/12.b to the millisecond and by an independent ascendant within 0.002°. Found while checking eclipse contacts, which were off by exactly ΔT |
| Tests | Two accessibility tests sat outside the `if (JSDOM)` guard and crashed with `VirtualConsole is not a constructor` instead of skipping when jsdom was absent | Guard moved to the end of the file; the suite now skips cleanly without jsdom |

---

## Architecture

```
www/                     # Single source of truth for the UI + engine (offline-capable PWA)
  index.html             # App shell (Devanagari + English labels)
  css/styles.css         # Temple-kundli design system (maroon / gold / parchment)
  js/vendor/astro-data.js# Generated VSOP87D + ELP-2000 + IAU nutation tables (630 KB)
  js/vendor/precise.js   # High-precision astronomy: series evaluation, ΔT, nutation,
                         # sidereal time, light-time, ELP Moon
  js/vendor/astronomy-engine.js # Vendored MIT astronomy-engine 2.1.19 (independent cross-check)
  js/vendor/ATTRIBUTION.md      # Published theory and third-party licences
  js/ephemeris.js        # Deterministic chart layer: ayanamsa, ascendant, D9,
                         # nakshatras, Vimshottari dasha, Panchang
  js/precision.js        # Measured cross-check: per-graha arcsecond deltas + receipt hash
  js/vargas.js           # Divisional charts D1/D2/D3/D7/D9/D10/D12 (Parashari rules)
  js/bala.js             # Ashtakavarga: BAV tables + 337-bindu Sarvashtakavarga
  js/shadbala.js         # Six-fold strength: sthana/dig/kala/cheshta/naisargika/drik
  js/vimshopaka.js       # Twenty-point varga strength: 4 Parashari schemes
  js/udu.js              # Conditional nakshatra dashas: Ashtottari, Shodashottari
  js/kp.js               # KP: Placidus cusps, sub-lords, significators, ruling planets
  js/yearahead.js        # Exact transit contacts + sign ingresses for the next 12 months
  js/charts.js           # Four regional chart layouts + wheel geometry + aspects
  js/charttypes.js       # Derived charts: harmonic, draconic, progressed, solar arc
  js/i18n-data.js        # தமிழ் / తెలుగు / বাংলা dictionary (one row, five scripts)
  js/i18n.js             # language engine: DOM walk, tokens, long-press safe substitution
  js/dasha.js            # 5-level Vimshottari, Yogini dasha, KP sub-lord chain
  js/match.js            # Ashtakoota (36 gunas) + manglik, with per-koota evidence
  js/synastry.js         # Overlay, composite and Davison: cross-aspects, house overlays, shared clock
  js/today.js            # Today: panchang, live sky, what changed, transit flags
  js/timetravel.js       # Sky at any moment: transit sky vs natal chart, contacts, dasha then
  js/share.js            # Receipt models + canvas-drawn share cards (vector yantra, hash on card)
  js/petals.js           # Marigold burst on profile save / confirmed outcome (reduced-motion safe)
  js/rashifal.js         # The twelve Moon signs: classical gochar table, cited per graha
  js/calendar.js         # Panchang month grid: tithi + nakshatra at sunrise, festivals, day detail
  js/numerology.js       # Janma/bhagya/name numbers, both letter tables, chart cross-check
  js/daily.js            # Tara Bala, Moon phases, date numbers, 120-year life timeline
  js/learn.js            # Free sourced Learn hub + deterministic multi-word search
  js/vivaha.js           # Marriage muhurta: four day screens + a computed benefic-in-lagna window
  js/when.js             # The When desk: ten undertakings, six screens, minute windows,
                         # a refusal log per day, personal tara/dasha ranking, .ics export
  js/voice.js            # Voice input via the browser's own engine, with its disclosure
  js/yogas.js            # 11 classical yoga/dosha rules, each with a citation
  js/sensitivity.js      # Birth-time sensitivity: what flips at ±1 hour, + the Lagna window
  js/certainty.js        # Registry of which techniques need a birth time, measured not asserted
  js/sky.js              # Sky Lab: Moon phases, topocentric horizon, rise/set and .ics export
  js/places.js           # 4,334-place atlas with statutory DST rules per zone
  js/prashna.js          # Horary chart: weighted, cited findings + stability check
  js/muhurat.js          # Muhurta search over panchang rules, with usable windows
  js/panchang-plus.js    # Full panchang, choghadiya, hora, Gulika/Yamaganda/Abhijit
  js/festival.js         # 30-festival calendar computed from tithi + solar ingress
  js/grahan.js           # Eclipses: type, local contacts, visibility, sutak, natal houses
  js/gochar.js           # Transits, Sade Sati windows, Varshphal (solar return)
  js/report.js           # Self-contained printable kundli document
  js/glance.js           # 30-second summary + Moon phase + right-now hora/choghadiya/kaal windows
  js/dayplanner.js     # 1.2 day planner (16-segment day arc + lenses) + next-30-days outlook + .ics
  js/evidence.js       # calibrated accuracy (Wilson intervals, shrunk estimates) + Sky Witness
  js/skydome.js        # horizon-accurate sky dome projection (azimuthal-equidistant)
  js/dasha-timeline.js   # drawn 120-year Vimshottari life-timeline (SVG)
  js/sharecard.js        # designed 1080x1350 kundli + compatibility share cards (SVG -> PNG)
  js/askguide.js         # ask in your own words: guide router — timing/decision flags + explanation (pure)
  js/vedic.js            # 24 explicit, rule-cited interpretation rules +
                         # Reading Audit heuristics + determinism hash
  js/ask.js              # Deterministic question understanding: free text -> topic, with the match printed
  js/ledger.js           # Local-first prediction ledger & scorecard
  js/profiles.js         # Family kundlis: the saved-chart collection behind the active-profile mirror
  js/app.js              # UI controller (8 tabs, profile editor, native bridge)
android/                 # Native Android WebView host (Gradle project, Java 17)
  app/src/main/assets    # Bundled from www/ at build time — zero network needed
  app/src/main/java/.../MainActivity.java
.github/workflows/android.yml   # CI: runs tests, builds & uploads app-debug.apk
tests/engine.test.js     # engine tests: determinism, rules, ledger, panchang, validation
  tests/features.test.js   # vargas, ashtakavarga, matching, yogas, dasha depth, KP, sensitivity
  tests/panchang.test.js   # panchang limbs, weekday tables, choghadiya, hora, transits, varshphal
  tests/places.test.js     # city atlas + daylight-saving rules (incl. 1968–71 British BST)
  tests/prashna.test.js    # horary: rule weights, determinism, stability, capped wording
  tests/ask.test.js        # Ask-anything routing: deterministic multilingual lexicon, fallbacks, wired topics
  tests/muhurat.test.js    # every result satisfies the printed rules and avoids the kaals
  tests/precision.test.js  # astronomy accuracy: Meeus examples + full VSOP87 comparison
  tests/precision-receipt.test.js # on-device two-engine delta receipt, bounds, hash, UI wiring
  tests/yearahead.test.js  # contact exactness, retrograde direction, ingress boundaries, determinism
  tests/charts.test.js     # chart-style geometry: tiling, anchors, aspects, same facts in every style
  tests/charttypes.test.js # harmonic/draconic/progression/solar-arc formulas, incl. H9 = D9
  tests/certainty.test.js  # which techniques survive an unknown birth time, measured both ways
  tests/sky.test.js        # Sky Lab: Meeus/SunCalc references, horizon crossings, DST, RFC 5545
  tests/synastry.test.js   # cross-aspect orbs, house overlays, dasha tiling, no-score honesty
  tests/today.test.js      # panchang limbs, live sky, real changes only, no predictions
  tests/rashifal.test.js   # the favourable-house table, house arithmetic, Sade Sati as a house
  tests/calendar.test.js   # month arithmetic, grid columns, tithi progression, festival placement
  tests/numerology.test.js # both letter tables, reduction with masters, hand-worked totals, chart cross-check
  tests/daily.test.js      # Tara Bala, lunar phase boundaries, next phases, 120-year timeline
  tests/learn.test.js      # Learn coverage, sources, multilingual labels and deterministic search
  tests/journal.test.js    # check-in validation, streaks, backup import and erase
  tests/vivaha.test.js     # rule tables, day screens, lagna runs, every window re-checked against the sky
  tests/grahan.test.js     # eclipses vs NASA and astronomy-engine: 230 eclipses, local contacts, sutak
  tests/ui.test.js         # UI tests: jsdom click-through of every tab and risky flow
  tests/profiles.test.js   # family-kundli collection: migration, mirror agreement, copy/delete, wipe
  tests/family.test.js     # UI: add/switch/delete kundlis, Ctrl+K find, current-place Today, listen
  tests/experience.test.js # the homecoming pass: splash, first-run welcome, hero, focus trap, share receipt
  tests/share.test.js      # receipt canvas: layout, hash/ledger ref, share-sheet fallback chain
  tools/build-ephemeris-data.js  # regenerates the coefficient tables (npm run data)
  tools/make-icons.py      # regenerates launcher PNGs (npm run icons)
```

The Android app bundles `www/` as APK assets via `sourceSets.main.assets.srcDirs = ['../../www']`, so the exact same files are testable in a browser and shippable offline in the APK. JSON export uses a small `@JavascriptInterface` bridge that writes to `Downloads/Satya/`.

### Astronomical precision — measured, not claimed

| Body | Theory used | Measured error | Test |
|---|---|---|---|
| Sun | VSOP87D Earth series + aberration + nutation | **< 0.001°** (Meeus 25.b: < 0.00003°) | `precision.test.js` |
| Moon | ELP-2000/82, full 60-term tables (Meeus ch. 47) | **~0.003°** (matches Meeus 47.a to 0.0008°) | `precision.test.js` |
| Mercury–Neptune | VSOP87D truncated, light-time iterated | **< 0.05″** vs the full series, 1800–2100 | `precision.test.js` |
| Nutation | IAU 1980, 63 terms | **< 0.01″** (Meeus 22.a exactly) | `precision.test.js` |
| Ayanamsa | Lahiri (Chitrapaksha) precession model | 23.8532° at J2000, 50.3″/yr | `precision.test.js` |
| Sidereal time | Meeus 12.4 on UT + equation of the equinoxes | **< 0.002 s** (Meeus 12.a and 12.b) | `precision.test.js` |
| Lagna | Apparent sidereal time + true obliquity | sits on the eastern horizon (verified at 6 latitudes, incl. 78°N and 77°S); **< 0.002°** from an independent implementation | `precision.test.js` |
| Eclipses | Shadow geometry from the Sun and Moon above, NASA constants | greatest eclipse **≤ 21 s** (230 eclipses, 2000–2050); local contacts **~5 s** median | `grahan.test.js` |
| Pluto | Schlyter Keplerian (not in VSOP87) | ~0.1°, and not a Vedic graha | — |

On top of those theory anchors, the app ships **its own independent cross-check**: `js/precision.js` recomputes every Vedic graha with the vendored `astronomy-engine` (MIT) and prints the measured difference in arcseconds on the Precision card and in each graha's inspector. Across six charts from 1900–2024 the worst delta is **10.5″** (0.0029°); the Sun stays under **1″** and the tropical ascendant under **0.01″**. That number is recomputed for *your* birth chart, on your device, with a receipt hash — not a table copied from a readme.

This is the same underlying theory Swiss Ephemeris uses (VSOP87 + ELP-2000), implemented from the published series rather than linking the AGPL Swiss Ephemeris library — so the app stays Apache-2.0 and needs **no ephemeris data files**. Swiss Ephemeris' own JPL-backed mode is still more accurate (< 0.001″); for Jyotisha interpretation that difference is ~1000× below the smallest orb anyone uses, but it is not zero. `tools/build-ephemeris-data.js` regenerates the coefficient tables and re-verifies the truncation error before writing them.

Astrology is interpretive, not science; the app deliberately caps confidence and gives no medical, legal or financial advice.

---

## Build the Android APK

**Requirements:** JDK 17+, Android SDK platform 35 (Android Studio makes this easy).

```bash
cd android
./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Install on a device:
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Or open the `android/` folder in Android Studio and press **Run**. GitHub Actions builds the APK automatically on every push, verifies that the web assets are bundled and that the manifest declares **no `INTERNET` permission**, then publishes it as the `satya-android-debug` artifact.

**Run locally in the browser / as a PWA:**
```bash
npm start          # serves www/ on http://localhost:8080
npm test           # node --test tests/*.test.js
```

---

## Roadmap

- [x] Precision upgrade: VSOP87D + ELP-2000/82 + IAU nutation with a measured-error table
- [x] Birth-time sensitivity engine: which conclusions hold across ±1 hour
- [x] Divisional charts, Ashtakoota matching, Ashtakavarga, yogas/doshas, 5-level dasha, Yogini, KP sub-lords
- [x] Chart overlay (synastry): cross-aspects with printed orbs, house overlays both ways, and the shared mahadasha clock — with no invented score
- [x] Composite and Davison relationship charts: midpoints the short way round, and a real chart cast at the time–space midpoint
- [x] Derived charts: 9th harmonic (verified against the varga engine), draconic, secondary progressions with a progressed ascendant, and true solar arc
- [x] Today: the daily screen — panchang at your place, the live sky with both house readings, what really changed since your last visit, classical transit flags, next exact dates
- [x] Daily briefing: Tara Bala, Moon phase and next phases, checkable date numbers, a 120-year dasha timeline, shareable briefing/chart cards, and a private daily check-in journal
- [x] Free sourced Learn hub with multilingual labels and multi-word search, plus check-in backup/restore and complete erase
- [x] Rashifal for all twelve Moon signs, from the cited classical gochar table rather than a paragraph per sign
- [x] Panchang calendar: a computed month grid (tithi at sunrise, nakshatra, festivals) with day detail and month paging
- [x] Numerology with the working shown, both letter tables, and each number's graha checked against the real chart
- [x] Marriage muhurta: four cited day screens plus a minute-accurate benefic-in-lagna window, clear of Rahu Kaal
- [x] Sky at any moment: pick any date and measure that sky against the natal chart — transit positions and houses, tightest contacts under the wheel's own orbs, the dasha and age at that instant, and that day's panchang, all hash-stamped and labelled a snapshot, never a forecast
- [x] All 16 divisional charts (D5/D6/D8/D11 left out on purpose — the sources conflict), Shadbala, Varshphal
- [x] Kundli print page, 4,334-place offline atlas with DST auto-correction, muhurat search, festival calendar, Prashna for unknown birth times
- [x] The 14-page A4 report: paginated, both chart styles, every module, a provenance page, no paywall
- [x] Vimshopaka Bala (four Parashari schemes) and the conditional Udu dashas (Ashtottari, Shodashottari) — the breadth gap against the incumbent is closed
- [x] Full KP layer: Placidus cusps from first principles, sub-lord chains on every cusp and graha, the four significator groups, ruling planets
- [x] English, हिन्दी and ଓଡ଼ିଆ interface — labels and data vocabulary translated, notes deliberately left in English
- [x] Six languages: English, Hindi, Odia, Tamil, Telugu, Bengali — with the review gap stated openly
- [x] Observable reading plans: user-defined action, success evidence and review date, tracked separately from astrology accuracy and included in backup/erase
- [x] Finish pass: motion with reduced-motion respect, keyboard and screen-reader support, contrast modes, 44 px targets
- [x] Reminders: dated, sourced, on-device — dasha boundaries, closing/due ledger windows, Rahu Kaal today, exact contacts and ingresses, with once-per-item optional notifications and no push service
- [x] The year ahead: every Saturn/Jupiter/Mars/Rahu/Ketu contact to your Lagna, Moon and Sun bisected to the second, plus sign ingresses — the free, re-derivable counterpart to a paid yearly horoscope
- [x] Year-ahead calendar export: a hand-written RFC 5545 .ics with stable UIDs, so the dates land in the phone's calendar and stay there across re-exports
- [x] All the regional chart layouts — North, South, East Indian (Bengali/Odia) and a sidereal wheel with aspect chords — from one geometry module, with the fixed/moving convention stated on each
- [x] Sky Lab: exact Moon phases, topocentric horizon readouts, moonrise/moonset and stable calendar export — factual astronomy, explicitly separate from astrology
- [ ] The other eleven languages AstroSage ships (Marathi, Gujarati, Kannada, Malayalam, Assamese, …)
- [x] The When desk: personal, minute-accurate electional windows for ten undertakings, with the refusal log, the dasha/tara ranking and a calendar export
- [x] Illustration where it carries information: the drawn Moon tonight, the dasha life-timeline and the designed share card (pure SVG from the computed chart — no stock art)
- [ ] Fair, transparent monetisation (flat ₹99/month or ₹19/question, instant refunds) — deliberately not implemented in this open build
- [x] Read readings aloud on-device (system speech in the UI language), and ask by voice where the browser offers recognition — with the off-device disclosure printed by the button
- [x] The homecoming experience — native Android 12+ splash, in-app fade splash, first-run welcome with the three vows, Today hero (greeting, long date, CSS diya), shareable receipt images carrying the determinism hash / ledger reference, marigold celebration
- [x] Deterministic question router in six scripts with printed parse receipts, an expanded 4,334-place offline gazetteer, and explicit testable criteria on ledger claims
- [ ] Shared, consent-based accuracy benchmark across expert astrologers

## License

Apache-2.0 (inherited from this repository). See `LICENSE`.

---

## Check a kundli from the command line

No app needed — the same engine that powers the APK runs in Node:

```bash
node tools/kundli.js --name "You" --date 1990-08-17 --time 14:20 \
  --lat 20.2961 --lon 85.8245 --tz +05:30 --topic career
```

Add `--topic marriage|finance|home|wellbeing|education|children|travel|spirituality|legal|siblings|general`, `--ayanamsa KP|Raman|Sayan`, `--certainty "±15 min"`, or `--json` for machine-readable output. `--tz` is the UTC offset of the **birth place at birth time** (`+05:30` for India).

Ask it *when*, too — the same When desk the app uses, with the days it refused:

```bash
node tools/kundli.js --date 1990-08-17 --time 14:20 --lat 20.2961 --lon 85.8245 \
  --tz +05:30 --when marriage --when-days 180 --when-ics marriage-windows.ics
```

It prints the ranked windows (each with its rising sign, benefic, Choghadiya slot, tara, dasha and the points its factors earned), the count of days refused by each screen with a sample of the reasons, and a determinism hash — then writes a real RFC 5545 calendar with a 30-minute reminder per window. `--when` accepts `marriage`, `griha`, `business`, `travel`, `study`, `property`, `vehicle`, `job`, `medical` or `naming`. `--tz` is the UTC offset of the **birth place at birth time** (`+05:30` for India).
