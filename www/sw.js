/* Satya service worker — network-first so updates land, cache as offline fallback. */
const CACHE = 'satya-v58';
const ASSETS = [
  './', './index.html', './css/styles.css', './js/vendor/astro-data.js', './js/vendor/precise.js', './js/vendor/astronomy-engine.js',
  './js/vendor/city-atlas.js', './js/vargas.js', './js/ephemeris.js', './js/precision.js', './js/jaimini.js', './js/chara-dasha.js',
  './js/sudarshana.js', './js/match.js', './js/yogas.js', './js/sensitivity.js', './js/dasha.js', './js/rectify.js',
  './js/bala.js', './js/report.js', './js/places.js', './js/prashna.js', './js/muhurat.js', './js/festival.js',
  './js/grahan.js', './js/panchang-plus.js', './js/gochar.js', './js/question-receipt.js', './js/question.js', './js/shadbala.js',
  './js/vimshopaka.js', './js/udu.js', './js/kp.js', './js/yearahead.js', './js/returns.js', './js/charts.js',
  './js/charttypes.js', './js/synastry.js', './js/today.js', './js/timetravel.js', './js/rashifal.js', './js/calendar.js',
  './js/numerology.js', './js/vivaha.js', './js/namakshara.js', './js/share.js', './js/petals.js', './js/vedic.js',
  './js/ask.js', './js/qa.js', './js/glance.js', './js/dasha-timeline.js', './js/sharecard.js', './js/askguide.js',
  './js/i18n-data.js', './js/i18n.js', './js/ledger.js', './js/profiles.js', './js/certainty.js', './js/daily.js',
  './js/when.js', './js/companion.js', './js/learn.js', './js/sky.js', './js/dome.js', './js/intent.js', './js/vendor/bright-stars.js', './js/skymap.js',
  './js/calibration.js', './js/dayplanner.js', './js/skydome.js', './js/evidence.js', './js/reminders.js', './js/voice.js',
  './js/upagrahas.js', './js/speciallagna.js', './js/app.js', './icon.svg', './icon-180.png', './icon-192.png',
  './icon-512.png', './manifest.webmanifest'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
  );
});
