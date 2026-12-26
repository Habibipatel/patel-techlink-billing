/* Patel Techlink Integrators — Offline PWA Service Worker */
const CACHE_NAME = 'pt-billing-v3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './assets/logo-mark.png',
  './assets/logo-full.png',
  './js/icons.js',
  './js/utils.js',
  './js/charts.js',
  './js/seed.js',
  './js/store.js',
  './js/qrcode.js',
  './js/barcode.js',
  './js/gst.js',
  './js/ui.js',
  './js/print.js',
  './js/pages/dashboard.js',
  './js/pages/items.js',
  './js/pages/sales.js',
  './js/pages/purchases.js',
  './js/pages/phase1.js',
  './js/pages/phase2.js',
  './js/pages/phase3.js',
  './js/pages/phase4.js',
  './js/pages/banking.js',
  './js/pages/gst.js',
  './js/pages/reports.js',
  './js/pages/settings.js',
  './js/auth-otp.js',
  './js/app.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) return; // Never cache live API/sync calls
  if (url.origin !== self.location.origin) return;

  // Network-first with cache fallback so updates arrive promptly when online and still work offline
  event.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) {
        const clone = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
      }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
  );
});
