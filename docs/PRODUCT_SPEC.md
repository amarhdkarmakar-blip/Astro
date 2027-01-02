# Satya · Product Specification

## Positioning
**"Astrology that keeps its receipts."** A trust-first Vedic astrology app that makes every claim auditable, every prediction checkable, and every price transparent.

## Non-negotiable product principles
1. **No meter.** No per-minute charges, no recharge wallet, no minimum balance, no "free first chat" tease.
2. **No fear, no remedies.** Never monetise anxiety through curses, doshas, gemstones or pujas.
3. **Determinism over persona.** The same birth data, ayanamsa, topic and date produce the same interpretation every time. An LLM may only narrate a rule engine's structured output — never invent chart facts.
4. **Show the working.** Every statement links to chart facts and a classical rule ID.
5. **Falsifiability without invented certainty.** Interpretive claims carry a classical window but are never presented as guaranteed events. Users can define a separate reading plan — one action, observable evidence and a review date — and record what actually happened. Personal plans never inflate astrology accuracy.
6. **On-device privacy.** Birth date/time/location and chat history are the most sensitive PII an app can hold. No account, no ads, no network calls, one-tap erase.

## Core loops
- **Utility loop:** birth profile → D1/D9 chart → Panchang/dasha → daily return without a purchase.
- **Daily loop:** measured briefing → optional private check-in → streak/history, with no account or purchase.
- **Evidence loop:** topic → rule-cited reading → "Verify determinism" → optionally define an observable reading plan → save claims and/or plan to Ledger.
- **Verification loop:** any dated astronomical claim (Satya's own or an outside almanac's) → Sky Witness re-solves it with an independent solver → print offset/separation + hash → resolve outcome in the ledger only by user decision.
- **Accountability loop:** date window passes → user confirms/refutes → accuracy scorecard with Wilson 95% intervals, shrunk estimates, evidence grades, confidence calibration and rule-level track record; personal reading plans remain separate from astrology accuracy.
- **Acquisition wedge:** paste any competitor's reading into Reading Audit → shareable transparency report.

## Architecture constraints
- Pure, side-effect-free calculation modules (`ephemeris.js`, `vedic.js`) so determinism is unit-testable.
- Android app bundles the exact web assets served in preview; GitHub Actions verifies tests before building the APK.
- No `INTERNET` permission in the Android manifest.

## Success metrics
- **North Star:** % of logged predictions resolved with a user-confirmed real-world outcome.
- **Trust:** reading-audit shares, refund rate (target: ~0 because there is no meter), D30 retention.
- **Quality:** rule-level accuracy distribution, determinism hash stability = 100%.

## Current surface (January 2027)

The principles above are unchanged; this is what actually ships against them.

| Area | What exists |
|---|---|
| Muhurta | Marriage muhurta search: four cited day screens (nakshatra, tithi, vara, benefic-in-lagna) + Rahu Kaal exclusion, offering real clock windows in the next 3/6/12 months |
| Numerology | Janma/bhagya/name numbers with printed reductions, Pythagorean and Chaldean tables, soul urge & personality, and each number's graha placed in the natal chart |
| Calendar | Panchang month grid computed for the birth place: tithi at sunrise, nakshatra, festivals, month paging, day detail with Rahu Kaal |
| Rashifal | All twelve Moon signs from the classical gochar table (Phaladeepika 26), each graha's house and classification printed, Rahu/Ketu marked disputed, counts rather than predictions |
| Rashifal outlook | The next 30 days as a table, not prose: per-sign favourable count today, week average, 30-day average, range and best day (first day at the window maximum), Sade Sati phase now, and every Sun/Mercury/Venus/Mars/Jupiter/Saturn/node sign change in the window dated by daily sampling — each day's count recomputed from that day's positions with the same Phaladeepika 26 houses as the daily card. One tap copies the selected sign's rashifal as plain text for WhatsApp, carrying the daily card's determinism hash |
| Name syllable (janma-akshara) | The 108 nakshatra-pada name syllables as verified data: each row's sign derived from its longitude span and tested against the ephemeris at the pada midpoint. Chart shows the birth-Moon syllable (profile pill + card); a checker takes any name in Latin or Devanagari and lists every pada its first syllable allows — longest match wins, ties and regional aliases (Va/Ba, Ji for Shravana 1, Na for Uttara Bhadrapada 4) are labelled, the shared romanisation 'Dha' (Purva Ashadha 2/4) is listed for both padas, and names with no classical syllable are refused plainly. The same syllables ride in the Learn nakshatra entries and in search |
| Today | Landing screen: a **Right now** strip (day arc, hora, choghadiya, Rahu Kaal in force, Moon phase, Vimshottari elapsed bars, ledger claims whose windows have passed), panchang at the birth place (or at your current place, on one explicit tap — coordinates never leave the device), a drawn Moon phase from the elongation geometry, the live sky with houses from Moon and Lagna, real changes since your last visit, classical transit flags with their rules, and the next exact contacts — with an explicit "no daily prediction" statement |
| Big Three | Sun, Moon and Lagna printed in **both zodiacs** — sidereal (Vedic) degree beside tropical (western) degree from the same longitudes, element/modality/ruler, Moon nakshatra-pada, Lagna lord — with the ayanamsa gap between the zodiacs stated as a number; the Lagna tile is marked provisional when the birth time is not exact; one-tap copyable text carrying the determinism hash (`js/companion.js`) |
| Day plan | The local day sunrise→sunrise as one timeline: choghadiya slots (day + night) with the hora lord at each midpoint, Abhijit flagged, **Rahu Kaal overlap downgrading even an Amrit slot with the reason printed**, Begin/Routine/Routine-only verdicts, a NOW marker, the next favouring window with countdown, and the begin windows exportable as a hand-folded RFC 5545 `.ics` with hash-stable UIDs |
| Moon today | The Moon's path through this local day (sign/degree at both midnights, sweep, sign ingress to the minute) and its **exact contacts with the natal chart inside the day** — conjunctions to all nine grahas and the Lagna, major aspects to Sun/Moon/Lagna — bisected to the second from the same ephemeris, each at the exact natal degree; verified in tests by recomputing the Moon's longitude at the stated minute |
| Ask in your own words | Free-text question → deterministic topic routing (`askguide.js`, English/Hindi transliteration/Devanagari lexicon, hash-pinned, fixed tie-breaks): the UI states how it understood you (matched terms, timing/decision flags, alternatives), a manual topic tap overrides and is disclosed, and routing yields the identical reading as hand-picking the topic. Unclear questions route nowhere. Moment-questions with an unsettled birth time suggest Prashna |
| Today, in order + live sky pill | A sequenced checklist atop Today (check-in/streak, due claims → Ledger filter, next good choghadiya or Rahu Kaal running, next exact contact → Year ahead, running dasha) where every row jumps to its proving card; and a top-bar pill (Moon sign · tithi · Rahu Kaal now) refreshed from the same per-day cache on every render |
| Compatibility card | The computed Ashtakoota result as a 1080×1350 share picture (total, verdict, eight kootas, both Moons, Manglik labels verbatim incl. “undetermined”, match receipt hash) plus a copy-as-text receipt — previewed in-app, downloadable, never paywalled |
| Daily briefing | Tara Bala from the birth nakshatra, Moon phase/illumination and bisected next new/full moons, Choghadiya/Hora/Rahu Kaal at a glance, date numbers with printed working and chart cross-checks, shareable briefing and PNG chart card |
| Life timeline | Vimshottari mahadasha periods tiled through exactly 120 years, current period and progress highlighted, next change dated; no narrative forecast |
| Learn | Free searchable source-labelled hub for grahas, signs, houses, 27 nakshatras, panchang limbs, dashas, yogas/doshas and concepts, with multilingual labels and multi-word search |
| Check-ins | One optional mood/note per local day, consecutive-day streak, Ledger history, and `satya.journal.v1` included in backup, restore and erase-all |
| Chart | D1 in four regional layouts (North Indian houses-fixed with tap-to-rotate; South Indian signs-fixed, Pisces top-left; East Indian split-corner frame; sidereal wheel with aspect chords), all drawn from one tested geometry module, full Shodashavarga, D9, 4 ayanamsas, whole-sign houses, KP Placidus cusps, Jaimini karakas and birth-time rectification, and a tap-a-graha inspector (dispositor, ruled houses, whole-sign aspects, KP chain, Shadbala + Vimshopaka scores) |
| Strength | Shadbala in rupas vs the BPHS minimums with every sub-bala printed, Vimshopaka in all four Parashari schemes, Ashtakavarga (BAV + 337-bindu SAV) |
| Time | Vimshottari to five levels, Yogini, Ashtottari + Shodashottari with each eligibility test shown, transits + Sade Sati, Varshphal |
| Matching | Ashtakoota (36 gunas) with per-koota evidence and manglik, then a chart overlay drawn as a two-ring sidereal wheel (native grahas inside, partner's outside, tightest cross-aspects as orb-graded chords, orbs printed in the list): house overlays both ways, shared mahadasha clock, no invented score; plus composite and Davison relationship charts, each drawn as a full sidereal wheel |
| Divination | Prashna with a ±5-minute stability check, muhurta search over 45 days for ten occasions (marriage, house entry, business, travel, study, property, Namkaran, Annaprashan, Mundan, Upanayana), 30-festival calendar computed from tithi |
| Eclipses | Every solar and lunar eclipse for two years where you are (the 📍 current place set on Today, else the birth place): type (partial / annular / total / hybrid / penumbral), local sparsha–moksha contacts, share of the Sun covered, visibility against the real horizon, sutak as a cited ritual convention (only where visible, never for penumbral, no health claim), sidereal sign and nakshatra, and the house from Moon and Lagna. Measured against an independent library: the same 230 eclipses 2000–2050, greatest eclipse within 21 s |
| Reading | Rule-cited reading engine over 12 life areas with classical windows labelled interpretive; free-text questions in six languages are routed by a deterministic printed lexicon with the matched words shown (manual topic taps lock until the text changes; unmatched questions say so), separate user-owned reading plans (action + observable evidence + review date), Prediction Ledger with resolution, Reading Audit (0–100 manipulation score), birth-time sensitivity, and the Evidence Lab's intervals/grades/calibration on the ledger's scorecard. Reading plans have independent outcome notes and never affect astrology accuracy |
| Derived views | Natal, 9th harmonic (= navamsa, verified), draconic, secondary progressions including the ascendant, and true solar arc — each with its formula printed and its own hash |
| Time ahead | The next 12 months as dated receipts: Saturn/Jupiter/Mars/Rahu/Ketu contacts with Lagna, Moon and Sun (conjunct, opposite, square) plus slow-graha sign ingresses, each bisected to the second, printed with the natal degree touched and ℞ where measured, capped by a determinism hash, and exportable as a hand-written RFC 5545 calendar file with stable UIDs so re-exporting updates instead of duplicating. Each row also names the Vimshottari period running at that instant and is marked *activated* only with a printed reason |
| People & places | Family kundlis: a saved-chart collection (add / switch / copy / delete) behind the original active-profile mirror, migrated automatically from single-profile installs; claims tagged with their kundli; a searchable city atlas in the birth form; and an optional on-device "current place" that re-aims the Today panchang/sky/calendar without touching the birth profile |
| Find & listen | Ctrl+K / header search over every tool and chart, landing with focus on the section; on-device speech for readings and the daily brief, degrading to a plain "unsupported" message where a platform has no voice; platform share sheet for the chart receipt and PNG, copy/download as fallback |
| Sky explorer | Any moment measured against the natal chart: the transit sky then, tightest contacts under the wheel's own orbs, the Vimshottari period and age at that instant (none before birth, and it says so), that day's panchang at the birth place, Moon illumination — labelled a snapshot, never a forecast, hash-stamped like every other card |
| Sky dome | A horizon-accurate azimuthal-equidistant planetarium for any place and minute: the Sun's arc, the Moon with its measured phase, the naked-eye grahas, the ecliptic above and below the horizon, the daylight/civil-twilight/astro/night sky state, a scrubber through the night, and the natal house cusps mapped onto the current ecliptic (a fixed reference frame, not the birth horizon) — hash-stamped and offline |
| Evidence Lab | A credibility model for its own output: every accuracy figure carries a 95% Wilson interval, a Jeffreys-prior shrunk estimate and an evidence grade (No data → Well tested); confidence labels are calibrated against real resolved outcomes, and each cited classical rule keeps its own interval. No single-hit "accuracy rate" is ever printed as a settled verdict |
| Sky Witness | Independent verification of dated claims: paste a contact or ingress date — Satya's own or a third party's — and a second, independently written solver (6-hour scan, 250 ms bisection) re-derives the exact instant, the offset in days and the separation in degrees with its own hash; "cross-check all dates" re-audits every Year Ahead entry against the first solver. Interpretive claims are never auto-confirmed; outcomes stay a user decision |
| Interface | **Global search (⌕ / Ctrl+K)** landing on the exact card; six languages; paginated 14-page A4 report free with no paywall; keyboard/screen-reader support; offline cache with honest status |
| First impression | Native Android 12+ splash + in-app fade splash; full-screen first-run welcome (the three vows, two doors); Today hero with hour-aware greeting, long date and CSS diya; marigold burst on saved profile / confirmed outcome |
| Sharing | Receipt images (1080×1350, canvas-drawn on device): Today at a glance or a sealed ledger claim, carrying the determinism hash or ledger reference; share sheet → PNG download → clipboard text fallback |
| Trust | No `INTERNET` permission, zero network calls in the app core, determinism hashes on every computed card, JSON export and one-tap erase |

Not shipped, and deliberately so: a meter, a remedy shop, push notifications
that manufacture urgency, and any claim the engine cannot re-derive.
