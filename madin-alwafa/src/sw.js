/* Pekerja layanan Madin Al Wafa’: membuat aplikasi bisa dipasang di ponsel dan terbuka cepat walau sinyal lemah.
   Data madrasah (/api) TIDAK pernah disimpan di sini; selalu diambil langsung dari server. */
const VERSI = '__VERSI__';
const INTI = ['__INTI__'];
const CACHE = `madin-${VERSI}`;
const PUBLIK = /^\/(favicon|ikon-\d+|ikon-maskable-512|apple-touch-icon)\.png$/;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(INTI.map((u) => new Request(u, { cache: u === '/' ? 'reload' : 'default' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((n) => n.startsWith('madin-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/unduh/')) return;

  // Halaman: selalu minta versi terbaru; kerangka tersimpan hanya dipakai bila server tidak terjangkau.
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(async () => (await caches.match('/')) ?? Response.error()));
    return;
  }
  // Aset bernama unik per versi: aman dipakai dari simpanan.
  if (url.pathname.startsWith('/assets/') || PUBLIK.test(url.pathname)) {
    e.respondWith(
      caches.match(request).then(
        (ada) =>
          ada ??
          fetch(request).then((r) => {
            if (r.ok) {
              const salinan = r.clone();
              e.waitUntil(caches.open(CACHE).then((c) => c.put(request, salinan)));
            }
            return r;
          }),
      ),
    );
  }
});
