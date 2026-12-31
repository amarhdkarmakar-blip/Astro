# Satya — Astrology that keeps its receipts

An open-source **Android app** that rebuilds the Vedic-astrology experience around *evidence, determinism, and accountability* instead of per-minute meters, wallets, fear-based remedies, and ads.

> **Try the live preview** in the browser (same code that ships inside the APK), or build the debug APK with `./android/gradlew assembleDebug`.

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
| Birth time | Exact time demanded | Explicit confidence levels + uncertainty notes |
| Trust | "Trust the guru" | **Reading Audit**: paste any other app's reading and see fear/upsell flags vs. your actual chart |
| Data | Account, cloud, ad data types | 100% on-device, exportable, one-tap erase, zero network calls |

---

## Design

A deliberate **temple-kundli aesthetic**, not a SaaS dashboard: maroon ground, gold-leaf hairlines, ivory parchment chart paper, Devanagari labels over English (कुंडली / Chart, प्रश्न / Ask, पंजी / Ledger, परीक्षा / Audit), house numbers in Devanagari, an eight-pointed yantra launcher icon, and das-rule "receipt paper" for ledger entries. Everything is CSS + inline SVG — no web fonts, no image assets, no network.

## Features

1. **Deterministic birth chart (D1)** — North Indian diamond and South Indian square views, tap any house to rotate it into Lagna, toggle degrees, full graha table with nakshatra, dignity, retrogrades, ayanamsa (Lahiri / KP / Raman / Sayan), and Whole Sign houses.
2. **Explainable Ask** — 5 life topics (Career, Marriage, Finance, Home, Mind & wellbeing); each reading is assembled from explicit computed rules with `BPHS-*` citations, an honest confidence cap (never "certain"), a checkable date window derived from Vimshottari dasha, and a **"Verify determinism"** button that re-runs the engine and compares output hashes.
3. **Prediction Ledger** — save claims, confirm or refute them when the window passes, see overall and per-topic accuracy, add notes, export/import JSON, or wipe everything.
4. **Reading Audit** — paste a reading from another app or astrologer; flags fear framing, remedy/spend pressure, unsupported certainty and vagueness, and cross-checks named planets against your real chart placements.
5. **Free Panchang & Dasha** — tithi, nakshatra, sunrise/sunset, Rahu Kaal, Vimshottari mahadasha/antardasha timeline — no paid muhurat unlock.
6. **Privacy-first** — no Android `INTERNET` permission at all; all data in `localStorage` on the device; JSON backup/export and one-tap erase.

---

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

---

## Architecture

```
www/                     # Single source of truth for the UI + engine (offline-capable PWA)
  index.html             # App shell (Devanagari + English labels)
  css/styles.css         # Temple-kundli design system (maroon / gold / parchment)
  js/vendor/astro-data.js# Generated VSOP87D + ELP-2000 + IAU nutation tables (630 KB)
  js/vendor/precise.js   # High-precision astronomy: series evaluation, ΔT, nutation,
                         # sidereal time, light-time, ELP Moon
  js/ephemeris.js        # Deterministic chart layer: ayanamsa, ascendant, D9,
                         # nakshatras, Vimshottari dasha, Panchang
  js/vedic.js            # 18 explicit, rule-cited interpretation rules +
                         # Reading Audit heuristics + determinism hash
  js/ledger.js           # Local-first prediction ledger & scorecard
  js/app.js              # UI controller (5 tabs, profile editor, native bridge)
android/                 # Native Android WebView host (Gradle project, Java 17)
  app/src/main/assets    # Bundled from www/ at build time — zero network needed
  app/src/main/java/.../MainActivity.java
.github/workflows/android.yml   # CI: runs tests, builds & uploads app-debug.apk
tests/engine.test.js     # engine tests: determinism, rules, ledger, panchang, validation
  tests/precision.test.js  # astronomy accuracy: Meeus examples + full VSOP87 comparison
  tests/ui.test.js         # UI tests: jsdom click-through of every tab and risky flow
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
| Lagna | Apparent sidereal time + true obliquity | sits on the eastern horizon (verified at 6 latitudes, incl. 78°N and 77°S) | `precision.test.js` |
| Pluto | Schlyter Keplerian (not in VSOP87) | ~0.1°, and not a Vedic graha | — |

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

- [ ] Swap the internal ephemeris for Swiss Ephemeris (JPL-validated) with a precision indicator
- [ ] Birth-time sensitivity engine: show which conclusions hold across ±15 min and different ayanamsas
- [ ] Fair, transparent monetisation (flat ₹99/month or ₹19/question, instant refunds) — deliberately not implemented in this open build
- [ ] Vernacular voice input/output and Prashna-first flow for unknown birth times
- [ ] CrisisDetection & safety guardrails for emotionally vulnerable users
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

Add `--topic marriage|finance|home|wellbeing`, `--ayanamsa KP|Raman|Sayan`, `--certainty "±15 min"`, or `--json` for machine-readable output. `--tz` is the UTC offset of the **birth place at birth time** (`+05:30` for India).
