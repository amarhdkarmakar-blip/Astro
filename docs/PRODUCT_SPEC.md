# Satya · Product Specification

## Positioning
**"Astrology that keeps its receipts."** A trust-first Vedic astrology app that makes every claim auditable, every prediction checkable, and every price transparent.

## Non-negotiable product principles
1. **No meter.** No per-minute charges, no recharge wallet, no minimum balance, no "free first chat" tease.
2. **No fear, no remedies.** Never monetise anxiety through curses, doshas, gemstones or pujas.
3. **Determinism over persona.** The same birth data, ayanamsa, topic and date produce the same interpretation every time. An LLM may only narrate a rule engine's structured output — never invent chart facts.
4. **Show the working.** Every statement links to chart facts and a classical rule ID.
5. **Falsifiability.** Every reading produces timestamped claims with a date window, resolved by the user in a Prediction Ledger.
6. **On-device privacy.** Birth date/time/location and chat history are the most sensitive PII an app can hold. No account, no ads, no network calls, one-tap erase.

## Core loops
- **Utility loop:** birth profile → D1/D9 chart → Panchang/dasha → daily return without a purchase.
- **Evidence loop:** topic → rule-cited reading → "Verify determinism" → save claims to Ledger.
- **Accountability loop:** date window passes → user confirms/refutes → accuracy scorecard + rule-level track record.
- **Acquisition wedge:** paste any competitor's reading into Reading Audit → shareable transparency report.

## Architecture constraints
- Pure, side-effect-free calculation modules (`ephemeris.js`, `vedic.js`) so determinism is unit-testable.
- Android app bundles the exact web assets served in preview; GitHub Actions verifies tests before building the APK.
- No `INTERNET` permission in the Android manifest.

## Success metrics
- **North Star:** % of logged predictions resolved with a user-confirmed real-world outcome.
- **Trust:** reading-audit shares, refund rate (target: ~0 because there is no meter), D30 retention.
- **Quality:** rule-level accuracy distribution, determinism hash stability = 100%.
