const CACHE_NAME = 'hisaabee-v1';
const ASSETS = [
    './',
    './index.html',
    './landing.html',
    './css/main.css',
    './css/theme.css',
    './css/utils.css',
    './js/app.js',
    'https://unpkg.com/@phosphor-icons/web'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('fetch', (e) => {
    e.respondWith(
        caches.match(e.request).then((response) => response || fetch(e.request))
    );
});
