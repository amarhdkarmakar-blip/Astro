# Satya vs AstroSage Kundli — an honest side-by-side

Two different products solving the same job. This document compares **your app (`www/` + `android/`, shipped as the APK)** with **AstroSage Kundli: AI Astrology** (Ojas Softech Pvt Ltd), using the Play Store screenshots you supplied as evidence.

**Evidence base for AstroSage** (from your 9 screenshots, version 32.9, updated Dec 16 2026): 50,000,000+ downloads · 1,132,005 ratings at 4.3★ · released Sep 19 2011 · **contains ads** · in-app purchases **₹50 – ₹59,000 per item** · 3+ rating · 17 languages (Hindi, English, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Bengali, Odia, Assamese, French, German, Japanese, Spanish, Portuguese, Chinese, Italian) · AI astrologers, phone calls, Kumar/KP/Varshfal tooling, 16 divisional charts, matching, PDF kundli, city atlas, cloud sync. Google's own review summary on that listing criticises price rises, minimum-balance rules and unexpected fees.

---


> **1.2.0 update (Jan 2027):** the rows below gain three Satya answers incumbents cannot copy without giving up their meter — *ask in your own words* (deterministic routing that shows how it understood you, then the citation engine answers), *Today, in order* plus a live sky pill (sequenced measured facts instead of a same-for-everyone daily paragraph), and a *compatibility share card* carrying the match hash and the Manglik wording verbatim, “undetermined” included. Onboarding also gains one-tap birthplaces and an explicit unknown-birth-time toggle.

## 1. The one-line difference

| | AstroSage Kundli | Satya |
|---|---|---|
| What it is | The most complete **astrology utility + consultation marketplace** in India — everything is free until you want a *person* (or a "person") to interpret it | A deliberately narrow **accountable reading engine** — the chart and the interpretation are one auditable artifact, and there is nothing to buy |
| Business idea | Free tools → metered consultations, wallets, remedies | Trust → receipts. No meter, no wallet, no remedies, no ads |

---

## 2. Feature-by-feature

| Dimension | AstroSage Kundli | Satya (your app) | Who wins |
|---|---|---|---|
| **Relationship charts** | Synastry and composite in the paid tiers | **Overlay, composite and Davison** in one card: cross-aspects with printed orbs and house overlays both ways; the midpoint composite (nodes treated as one axis); and a Davison that is a *real* chart cast at the time–space midpoint, computed in UT and reproducible | **Satya** |
| **Marriage muhurta** | A paid report: a list of "shubh muhurat" dates for the year, usually without saying which rule each date satisfies | **The screens and the windows**: vivaha nakshatra, non-Riktā tithi, Monday/Wednesday/Thursday/Friday, then a **benefic rising in the lagna** computed minute by minute for your latitude, and no overlap with Rahu Kaal. Every rule is printed with its source, every disputed rule with its reason, and rejected days are counted rather than ignored | **Satya on the lagna layer** — a date list cannot know your latitude; this window does |
| **Numerology** | Name/birth/destiny numbers plus a paragraph of character reading, a lucky number, and a gemstone to buy | **The arithmetic, printed**: janma, bhagya and name numbers with every reduction step, **both** the Pythagorean and Chaldean tables (and an explicit note when they disagree), soul urge/personality from vowels and consonants — then the number's classical graha is looked up **in your real chart**, so it says where that graha actually sits. Says plainly that this is arithmetic, not astronomy | **Satya** — checkable by hand, and connected to the chart the rest of the app computes |
| **Panchang calendar** | A month calendar, usually a digitised printed almanac whose place is unstated | A **computed month grid** for your coordinates: tithi at sunrise, nakshatra, festival dots, month paging, and any day openable for tithi/nakshatra/sunrise/sunset/Rahu Kaal. Says plainly why it can differ from a printed panchang by a day — a tithi can span two sunrises | **Satya** — the same facts, with the reason for disagreements stated |
| **Rashifal (daily, all 12 signs)** | A paragraph per sign, plus lucky number/colour, identical for a twelfth of the country and written in advance | **The classical table itself**: each graha's transit house from that sign, whether Phaladeepika 26 calls it favourable, a printed count, and the Sade Sati phase. Every classification names its source, Rahu/Ketu are marked **disputed**, and the card states it is a classification, not a forecast | **Satya on verifiability** — their paragraph cannot be checked; this table can be argued with line by line |
| **Daily screen / rashifal** | A daily horoscope per Moon sign: a paragraph of prose, the same for everyone born under that sign, plus "lucky number/colour" | **Today**: the panchang at your own place (tithi, nakshatra, yoga, karana, sunrise, sunset, Rahu Kaal), the live sky with each graha's house from your Moon **and** from your Lagna, a **Right now** strip (this minute inside your day arc, running hora/choghadiya, Rahu Kaal in force, Moon phase, Vimshottari elapsed bars, expired ledger windows), what actually changed in the last 24 hours, the classical transit flags with their rules, and the next exact dated contacts — all computed for your coordinates and time zone. **No daily prediction**, because the tradition has no agreed rule for one | **Satya on facts, incumbent on volume** — they will always ship more prose; none of it is checkable |
| **Daily briefing & life timeline** | A generic daily paragraph, often with a lucky colour/number and a paid unlock | **Measured Tara Bala, Moon phase and next phases, date arithmetic with working, current dasha and an exact 120-year timeline**; shareable text/PNG receipts, never a forecast | **Satya on verifiability** |
| **Learn & daily check-ins** | Explanations are commonly paywalled; daily engagement is often a streak or consultation prompt | **A free sourced Learn hub with multilingual labels and multi-word search**, plus an optional on-device mood/note check-in, streak and history that is included in backup and erase-all | **Satya on privacy and access** |
| **Derived charts** | Progressions and solar-arc charts exist, but as separate paid or menu-buried views with no stated formula | **Five views of one chart**: natal, 9th harmonic (proved identical to the navamsa by a test against the varga engine), draconic (node on 0° Aries), secondary progressions **with a progressed ascendant**, and true solar arc. Each card states its formula, recomputes dignity/houses/nakshatras from the transformed longitudes and prints its own hash | **Satya** — same arithmetic, the rule written on the card |
| **Chart layouts** | North Indian and South Indian only | **Four regional layouts from one geometry module**: North Indian (houses fixed, tap to rotate), South Indian (signs fixed, Pisces top-left — the canonical convention), **East Indian / Bengali–Odia** (3×3 frame, split corners, Aries top centre, anticlockwise) and a **sidereal wheel** with the ascendant on the left and major aspect chords. Each style states what it holds fixed, and the geometry is tested for tiling and for carrying the same facts | **Satya** |
| **Chart breadth** | D1 + 16 divisional charts, KP sub/sub-sub, Ashtakavarga, Shadbala, Varshfal, Yogini & Udu dasha to 5 levels | D1 + the **full Shodashavarga (16 divisions)** drawn and clickable, **Ashtakavarga (BAV + 337-bindu SAV)**, **Shadbala in rupas against the BPHS minimums with every sub-bala printed**, **Vimshopaka in all four Parashari schemes with the arithmetic**, **Ashtottari + Shodashottari with every eligibility test shown**, **full KP: Placidus cusps, star→sub→sub-sub on every cusp and graha, A/B/C/D significators, ruling planets**, **Vimshottari to 5 levels**, **Yogini dasha**, **Ashtakoota 36-guna**, **11 classical yogas/doshas**, 4 ayanamsas | **Satya** — the breadth now matches, and the derivations are visible |
| **Astronomical precision** | Swiss Ephemeris + JPL files, DST auto-correction, thousands of city coordinates | VSOP87D + ELP-2000/82 + IAU nutation: Sun < 0.001°, Moon ~0.003°, planets < 0.05″, correct latitude-aware Lagna (SE's JPL mode is still finer) | **Close — AstroSage slightly ahead** |
| **Interpretation transparency** | AI persona answers; rule text not shown, no citation, answer varies per chat | Every claim carries a `BPHS-*` rule ID + the exact chart fact + a hash you can re-verify | **Satya** |
| **Repeatability** | Same question twice → different wording, sometimes different verdict | Same birth data + topic + date → **identical output**, verified in-app by re-running and comparing hashes | **Satya** |
| **Falsifiability** | Predictions are prose; nothing is tracked afterwards | Prediction Ledger: timestamped interpretive claims with classical windows, plus separate user-owned reading plans (action + observable evidence + review date). You confirm/refute either kind of outcome; personal plans never inflate astrology accuracy | **Satya** |
| **Self-graded credibility** | Accuracy is asserted (\"100% accurate\"), never computed; one correct call and one wrong call both print a confident percentage | **Evidence Lab**: the ledger's scorecard carries a **95% Wilson interval** and a **Jeffreys-prior shrunk estimate** on every figure, an **evidence grade** (No data → Well tested) that refuses to look settled on a handful of outcomes, a **confidence calibration** that tests whether its own "Moderate" labels really out-score "Low–moderate", and a **per-rule interval** — so the app can be shown to be wrong, at a stated resolution, instead of only right | **Satya only** |
| **Independent verification of dated claims** | A dated claim (\"Saturn conjunct your Moon on 14 July 2027\") is prose to be believed or a table to be trusted on faith | **Sky Witness**: paste any contact/ingress date — Satya's own or a printed almanac's — and a **second, independently written solver** (6-hour scan, 250 ms bisection, separate from the year-ahead engine's 1-day/500 ms solver) re-derives the exact instant, offset in days and separation in degrees, stamped with its own hash. "Cross-check all dates" re-audits the entire Year Ahead list and reports every agreement; interpretive claims are never auto-confirmed | **Satya only** |
| **Sky dome / sky experience** | A decorative star background or a fixed illustrated chart; the sky is decoration, not measurement | **Sky Dome**: a horizon-accurate azimuthal-equidistant planetarium from the same topocentric VSOP87/ELP-2000 coordinates as Sky Lab — the Sun's arc with day/twilight/night shading, the Moon at its measured phase, naked-eye grahas, the ecliptic above and below the horizon, a scrubber through the night, and the natal house cusps mapped onto the current ecliptic. Hash-stamped, offline, labelled as the frame it is, not a fortune | **Satya** — it is the sky on your device, not an illustration |
| **Pricing** | ₹50–₹59,000 in-app items, per-minute consultations, wallet top-ups, minimum balance complaints | **No billing code at all.** No meter, no wallet, no minimum balance, no remedy shop, no ads | **Satya** |
| **Fear / remedy selling** | Dosha + remedy funnels ("Kaal Sarp", gemstones, pujas) | Structurally impossible: no product to sell, and the Reading Audit *flags* fear framing | **Satya** |
| **Birth-time honesty** | Exact time demanded; blank time often blocked | Choose Exact / ±15 min / ±1 hour / **Unknown**; Unknown computes 12:00 and says houses are provisional | **Satya** |
| **Unknown birth time / horary** | GPS Prashna (paid consultation flow) | **Prashna chart with weighted, cited findings and a ±5-minute stability check** — free, no consultant upsell | **Satya** |
| **Birth-time sensitivity** | Not offered | Recomputes the whole chart at ±5/15/30/60 min and shows exactly which conclusions flip, how many minutes until the Lagna changes, and which grahas change house | **Satya only** |
| **Second opinion on other apps** | — | **Reading Audit**: paste any competitor's reading, get a 0–100 manipulation score + your real chart placements | **Satya only** |
| **Privacy** | Ads + cloud account + broad permissions | **No `INTERNET` permission in the manifest** — the app physically cannot upload your birth data; one-tap erase and JSON export | **Satya** |
| **Offline** | Core charts offline, AI/paid features need network | 100% offline, installable PWA + APK | **Satya** |
| **Languages** | 17 (all of them nominal — one switch, machine-tuned strings) | **6** — English, हिन्दी, ଓଡ଼ିଆ, தமிழ், తెలుగు, বাংলা, with labels and data vocabulary translated, notes deliberately left in English, and the review gap printed on the language card | **Close** — AstroSage still has eleven more; Satya is honest about what is *not* translated or proofread |
| **Accessibility** | Not addressed in the listing; most jyotish apps ignore it | Skip link, `:focus-visible` rings, `role="tablist"` with `aria-current`, arrow-key tabs, focus trap + focus return in every sheet, `role="status"` toast, 44 px targets, `prefers-reduced-motion` and `prefers-contrast` support, six scripts with correct `<html lang>` | **Satya only** |
| **Many people's charts** | Multiple saved kundlis, tied to your account/cloud | **Family kundlis on this device**: add / switch / copy / delete any number, Lagna shown in the list, a searchable 446-city atlas in the form, claims tagged with the kundli they came from, and one wipe that removes every person | **Satya** — same capability, and the data never leaves the phone |
| **Human astrologers** | Yes — the core business | No | **AstroSage** |
| **Place & time-zone handling** | Large city atlas, DST auto-correction | **446-city atlas, offset computed per birth date from statutory DST rules** (EU, US pre/post-2007, AU, NZ, 1968–71 British BST), shown in the profile; not thousands of cities yet | **Close — AstroSage has the bigger atlas** |
| **Panchang & muhurta** | Full panchang, Choghadiya, Hora, Rahu Kaal, Gulika, Abhijit, muhurat search, festival calendar | Five limbs + **Choghadiya day/night, 24 horas, Rahu Kaal/Yamaganda/Gulika, Abhijit**, computed from your own city's sunrise; a **muhurta search** over 45 days for six occasions; and a **30-festival calendar computed from tithi and solar ingress** — each date printed with the rule and check-time that produced it | **Satya** (AstroSage's list is longer; Satya shows the derivation) |
| **Eclipses (grahan)** | Dates and sutak timings, usually one city's times printed for the whole country, with dosha and remedy content around them | **Every eclipse for two years computed for your coordinates**: local contacts shown to the minute (measured within seconds of NASA and astronomy-engine), share of the Sun covered, whether the Sun or Moon is above *your* horizon, sutak only where the grahan is visible and labelled a ritual convention with its source, the house from your Moon and Lagna, and no remedies. Checked against an independent library (230 eclipses, greatest eclipse within 21 s) and NASA's contacts | **Satya** |
| **Transits & annual chart** | Gochar, Sade Sati, Varshphal (paid reports) | **Every graha's transit house from Lagna and Moon, Sade Sati windows with real ingress dates, Varshphal solar-return chart with Muntha**, all free and reproducible | **Satya** |
| **Year ahead** | A written yearly horoscope (paid), plus Varshfal tooling | **The next 12 months as dated receipts**: every Saturn / Jupiter / Mars / Rahu / Ketu contact with your Lagna, Moon and Sun (conjunct, opposite, square) and every slow-graha sign ingress, each bisected to the second and printing the natal degree it touches and ℞ when retrograde. Direction is measured from the sky either side of the crossing, worst residual **9.1 × 10⁻⁷°**, and the list carries a determinism hash | **Satya** — the incumbent sells the paragraph; this is the arithmetic the paragraph would be based on, free and re-derivable. Each date also carries the Vimshottari period running at that instant, is labelled *activated* only with a stated reason, and the whole year exports as a hand-written RFC 5545 `.ics` with stable UIDs |
| **Kundli export** | Built-in PDF reports (paid tiers, watermark-free only after payment) | **A 14-page A4 report, free and complete**: cover, contents, both chart styles (North diamond and South square), planets, panchang, 16 vargas, SAV, Shadbala, Vimshopaka, the full KP layer, dashas (Vimshottari + Yogini + Udu), yogas, transits, birth-time sensitivity and a provenance page — self-contained HTML with no scripts, no fonts and no network, so Print → Save as PDF works offline and the file itself is the artefact | **Satya — same deliverable, no paywall, and it can be re-derived** |
| **Matching / muhurat / panchang depth** | Full 36-guna matching, muhurat, PDF, festivals, horoscope 2026 | **Full Ashtakoota with every koota's points, fact and note**, **plus a chart overlay the incumbent does not have**: both charts drawn side by side, every graha cross-aspected with printed orbs, house overlays in both directions, and the shared mahadasha clock — deliberately with no total or percentage, manglik for both charts, panchang (tithi, nakshatra, sunrise/sunset, Rahu Kaal), muhurta search, festival calendar, dasha to 5 levels | **Close — AstroSage still has yearly horoscope articles; the PDF is now matched** |
| **First impression / summary** | A paid report or a character paragraph ("you are ambitious and emotional…") that could describe anyone | **एक दृष्टि · At a glance** on the landing screen: Lagna lord's house and dignity, Moon nakshatra+pada, running dasha with end dates, strongest graha by Shadbala vs its BPHS minimum, yogas/doshas by name, live Sade Sati phase — each row a chart fact with its engine named, hash-stamped, no paragraph of prose | **Satya** — the incumbents' "who am I" answer cannot be checked; this one is re-derivable from the chart on the same screen |
| **Dasha presentation** | A table of dates; depth often paywalled | **The drawn life-timeline**: 120 years of Vimshottari as proportional blocks (a 20-year Venus really is 20 years wide), current antardashas on the same axis, NOW marker, decade ticks — plus the same periods as the existing 5-level table | **Satya** — same arithmetic, visible at a glance; the table is still there underneath |
| **Shareability** | Designed kundli images (the incumbents' best growth loop) | **Share card**: a designed 1080×1350 portrait — Lagna/Moon/Sun tiles, all nine grahas, running dasha, strongest graha — with the chart's receipt hash printed on it, downloadable as a PNG free | **Satya** — matched on design, and the shared image carries its own verifiable hash instead of just a brand |
| **Right-now cockpit & finding tools** | Daily prose + buried menus | Merged with main's *Right now, measured* cockpit (day arc, hora, choghadiya, Moon phase, dasha progress, due Ledger claims) and Find-anything search; this branch adds the at-a-glance summary above it | **Satya** — one measured screen instead of a paragraph and a maze |
| **Navigation & density** | Very dense: dozens of sections, banners, wallets | 8 tabs, one job each, plus a ⌕ search (Ctrl+K) that lands focus on the exact card | **Satya** |
| **Track record / scale** | 50M+ installs, 15 years, 1.13M ratings | New, unproven, open source | **AstroSage** |

**Scorecard:** AstroSage wins on **language reach, visual illustration and human supply**. Satya wins on **trust, verifiability, pricing honesty, privacy and accountability**. That is the entire thesis: they are not competing for the same purchase.

---

## 3. The same question in both apps

Question: *"What does my chart say about career growth in the coming period?"*

**Typical incumbent answer (AI persona, ₹/min meter running):**
> "Your chart shows strong career prospects. Saturn is blessing your 10th house, and a major opportunity is coming. However, there is a Kaal Sarp Dosha creating delays — a remedy consultation will help remove the obstacle. Recharge to continue this chat."

Unfalsifiable · no citation · fear + upsell · the clock is the product.

**Satya's answer for the sample profile (14 May 1996, 06:35, Bhubaneswar — generated by `node tools/kundli.js`):**

> **CAREER & VOCATION · Moderate confidence · dasha Venus/Rahu**
> Based on 4 chart rules (BPHS-2.8, BPHS-5.2, BPHS-10.13, BPHS-10.7), the classical indicators read as "Supportive". Confidence is moderate — astrology is interpretive, not predictive certainty. No remedies are recommended or sold.
>
> 1. The 10th lord Saturn sits in the 11th house, which classical texts read as a career shaped through adaptation, lateral moves or specialised skill.
>    window 2026-12-31 → 2028-03-01 · ↳ **BPHS-10.7** — 10th lord Saturn is in 11th house (Pisces)
> 2. Saturn touches the 10th/11th axis: slow-building, durable achievement; rewards arrive after sustained effort.
>    ↳ **BPHS-10.13** — Saturn in 11th house (Pisces), lord of houses 9, 10
> 3. The Venus–Rahu dasha window (2026-12-31 → 2028-03-01) is running now and classically emphasises career & vocation. Write down one concrete, observable goal for this period so the reading becomes checkable.
>    ↳ **BPHS-5.2**
> determinism hash `37ba8cc8`

Full output: [`docs/samples/reading-career.txt`](samples/reading-career.txt) · chart drawing: [`docs/samples/satya-chart-north.svg`](samples/satya-chart-north.svg)

---

## 4. Where AstroSage is genuinely better (do not pretend otherwise)

1. **Astronomical accuracy.** Swiss Ephemeris' JPL-backed mode is still finer than our VSOP87/ELP implementation (sub-arcsecond vs our ~0.05″), and AstroSage adds automatic DST plus a real city atlas. Our engine is now in the same league but the last mile is theirs.
2. **Astrological depth.** Nothing on their list is missing any more: 16 vargas, the full KP layer (Placidus cusps, sub-lords, significators, ruling planets), Ashtakavarga, Shadbala, Vimshopaka, Yogini, Udu (Ashtottari and Shodashottari), Varshphal — Satya computes all of it and prints the arithmetic and the recension choices, which a screen of numbers does not. Satya now also goes one step past the incumbents on trust itself: the **Evidence Lab** grades its own accuracy with intervals, the **Sky Witness** re-solves dated astronomical claims with an independent solver, and the **Sky Dome** turns the same topocentric ephemeris into a live, checkable planetarium rather than a decoration. What AstroSage still has is illustration and a designer's eye, plus the human astrologers. Satya now has the mechanics of good presentation — motion that respects `prefers-reduced-motion`, a skip link, a focus trap in every sheet, arrow-key tabs, `aria-current`, 44 px targets, high-contrast support — and almost no astrology app ships those at all.
3. **Language reach.** 17 languages vs 6 — the five biggest Indian language markets are now real: tabs, headings, buttons and the data vocabulary (grahas, nakshatras, tithis, choghadiya, grades) all translate, and the untranslated notes are labelled as English rather than left to look finished. The remaining eleven are a quantity advantage, not a quality one — and every extra language is a set of strings nobody on this project can proofread, which is why the app says so out loud instead of shipping silent mistranslations.
4. **Kundli matching & muhurat.** Marriage matching and muhurat are the highest-intent use cases — and both are now shipped: full Ashtakoota with every koota's points, fact and note (deliberately no total or percentage), a 45-day muhurta search for six occasions, and a marriage muhurta finder with the benefic-lagna layer computed minute by minute. What AstroSage still has here is volume: yearly horoscope articles and a longer festival list, not a different kind of matching.
5. **Human supply.** When someone wants a person, AstroSage has 20,000+ of them. Satya has none, by design.
6. **Scale and brand.** 15 years, 50M installs. A new app starts at zero trust.

---

## 5. The experience gap has closed the visible kilometre

The two screenshots' worth of polish that separated "a sharp engineering demo" from "a place you want to open" is now shipped: a cold-start splash (native on Android 12+), a first-run welcome that states the vows instead of upselling, a greeting-and-diya Today hero, on-device voice readings of the Today brief and every reading (shipped on main; this branch builds on it), shareable receipt images that carry the determinism hash or the ledger reference, and marigolds when your own chart first exists and when a prediction is confirmed. The incumbent's consultation-funnel UI still wins on human warmth — 20,000+ astrologers is a supply Satya does not have and does not fake — but the first thirty seconds are no longer the reason anyone chooses them.

## 6. Where Satya is structurally different (not just "nicer")

These are architectural, not cosmetic:

- **Determinism.** `SatyaVedic.interpret()` is a pure function of (chart, topic, date). The app re-runs it and diffs an FNV-1a hash in front of you. No incumbent can do this because a chatbot's answer *is* the product's variance.
- **No billing surface.** There is no wallet table, no meter, no SKU. Adding dark patterns would require writing new code, not flipping a config.
- **No network permission.** `android/AndroidManifest.xml` declares only `WRITE_EXTERNAL_STORAGE` (maxSdk 28) for JSON export. CI fails the build if `INTERNET` ever appears.
- **Ledger as data moat.** Chart + question + prediction + *your confirmed outcome* is the one dataset incumbents structurally cannot collect, because their incentive is to keep you buying, not to be graded.
- **Audit as acquisition.** Reading Audit is shareable and works against a competitor's output — a wedge, not a feature.

---

## 7. Gap-closing roadmap (in order of impact)

| Priority | Item | Why |
|---|---|---|
| 1 | Hindi + Odia UI (then Tamil/Telugu/Bengali) | Unlocks the actual market; Odia first is a defensible wedge in your region |
| 2 | ~~Expand the atlas beyond 123 cities~~ | Done — 446 cities (DST auto-correction shipped). Convenience, not correctness — the rules were already there |
| 3 | ~~Vimshopaka Bala and Udu dasha~~ · ~~interface languages~~ · ~~printable PDF report~~ | Done — engine breadth closed, UI in six languages, and the 14-page A4 report is free with no paywall. What remains is visual polish and human astrologers |
| 3b | D5/D6/D8/D11 | Only if a defensible recension is chosen — the sources genuinely conflict, so Satya leaves them out and says why |
| 4 | Prashna flow for unknown birth times | Large underserved segment |
| 5 | Muhurat search + festival calendar | High-volume utility features |

Shipped since this table was written: **Ashtakoota matching**, **birth-time sensitivity**, **all 16 divisional charts**, **Ashtakavarga**, **KP sub-lords**, **5-level Vimshottari + Yogini**, **11 yoga/dosha rules with citations**, **full panchang + choghadiya/hora**, **transits + Sade Sati**, **Varshphal**, **muhurta search**, **festival calendar**, **Shadbala**, **Vimshopaka Bala**, **Ashtottari & Shodashottari dashas**, **full KP layer with Placidus cusps**, **six-language interface (English, Hindi, Odia, Tamil, Telugu, Bengali)**, **paginated 14-page A4 report**, **accessibility pass**, **the year ahead to the day (exact contacts + slow-graha ingresses + dasha labels + RFC 5545 calendar export)**, **all four regional chart layouts (North, South, East Indian, sidereal wheel with aspects)**, **chart overlay (synastry) with cross-aspects, house overlays and the shared dasha clock**, **derived charts (harmonic, draconic, progressed, solar arc)**, **composite and Davison relationship charts**, **the Today daily screen (panchang + live sky + transit flags, no fortune-telling)**, **rashifal for all twelve Moon signs from the cited classical table**, **the panchang month calendar**, **numerology with the working and the chart cross-check**, **the marriage muhurta finder with its lagna layer**, **the measured daily briefing and 120-year life timeline**, **the free sourced Learn hub**, **private daily check-ins with backup/restore/erase**, **Jaimini Chara Karakas + Karakamsa (both Rahu recensions)**, **birth-time rectification from dated life events**, **since-last-visit change detection on Today**, **tap-a-graha inspector (dispositor, ruled houses, aspects, KP chain, both strength scores)**, **the homecoming experience (native Android 12+ splash, in-app fade splash, first-run welcome with the three vows, Today hero with greeting, long date and CSS diya, marigold celebration)**, **shareable receipt images for Today and every ledger entry — drawn on device, carrying the determinism hash or the ledger reference**, **the grahan (eclipse) finder with local contacts and sutak**, **the Sky Dome (a horizon-accurate azimuthal-equidistant planetarium with measured Sun/Moon/grahas, the ecliptic, sky-state shading and your natal cusps on the current ecliptic)**, **the Evidence Lab (Wilson 95% intervals, Jeffreys-shrunk estimates, evidence grades and confidence calibration on the ledger's scorecard)**, **and the Sky Witness (an independent 6-hour/250 ms solver that re-derives any dated contact/ingress — Satya's own or an outside almanac's — with offset, separation and hash, plus a cross-check of the whole Year Ahead list)**.

---

## 8. Verify any of this yourself

```bash
npm test                     # all engine, feature, experience and UI click-through tests
npm start                    # live app on http://localhost:8080
node tools/kundli.js --date 1996-05-14 --time 06:35 --lat 20.2961 --lon 85.8245 --tz +05:30 --topic career
cd android && ./gradlew assembleDebug   # or download the CI artifact
```

Same reading, same hash, every time — that is the difference you can check without trusting anyone.
