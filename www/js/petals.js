/* Satya · petals — a burst of marigolds, on device (UMD)
 *
 * One moment earns it: the first time a profile is saved and the chart that has
 * been Aarav's stops being Aarav's — yours. No sounds, no coins, no streaks:
 * a brief scatter of marigold petals, the way a threshold looks in an Indian
 * home. Fully DOM + CSS, zero assets, and silent when the reader has asked the
 * system for reduced motion.
 */
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const api = factory();
  if (isNode) module.exports = api;
  else root.SatyaPetals = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PETAL_HUES = [28, 36, 44, 16, 52];   // marigold: saffron, gold, amber, orange-red
  const MAX_PETALS = 26;

  function prefersReducedMotion() {
    try {
      return typeof window !== 'undefined' && window.matchMedia
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (err) {
      return true;   // if we cannot tell, be still
    }
  }

  /* Deterministic-ish scatter from a seed so tests can assert structure:
     callers may pass a seed; otherwise Math.random(). */
  function scatter(count, rand) {
    const r = typeof rand === 'function' ? rand : Math.random;
    const petals = [];
    for (let i = 0; i < Math.min(count, MAX_PETALS); i += 1) {
      petals.push({
        x: Math.round(r() * 100),            // vw, horizontal origin
        drift: Math.round((r() - 0.5) * 220), // px, sideways travel
        delay: Math.round(r() * 450),         // ms
        duration: 1100 + Math.round(r() * 900),
        size: 7 + Math.round(r() * 9),
        hue: PETAL_HUES[Math.floor(r() * PETAL_HUES.length)],
        spin: Math.round((r() - 0.5) * 540),
        sway: Math.round((r() - 0.5) * 90)
      });
    }
    return petals;
  }

  /**
   * Scatter petals across the viewport. Returns the number of petals shown —
   * 0 when reduced motion is on or the DOM is unavailable.
   */
  function burst(count) {
    if (typeof document === 'undefined') return 0;
    if (prefersReducedMotion()) return 0;
    const petals = scatter(count || MAX_PETALS);
    const host = document.createElement('div');
    host.className = 'petal-burst';
    host.setAttribute('aria-hidden', 'true');
    host.innerHTML = petals.map(p =>
      `<span class="petal" style="--x:${p.x}vw;--drift:${p.drift}px;--delay:${p.delay}ms;` +
      `--dur:${p.duration}ms;--size:${p.size}px;--hue:${p.hue};--spin:${p.spin}deg;--sway:${p.sway}px"></span>`
    ).join('');
    document.body.appendChild(host);
    const lifespan = 450 + Math.max(...petals.map(p => p.delay + p.duration)) + 250;
    setTimeout(() => host.remove(), lifespan);
    return petals.length;
  }

  return { burst, scatter, prefersReducedMotion, MAX_PETALS, PETAL_HUES };
});
