// Tiene una copia dei file per aprire l'app subito e anche senza connessione. Se c'è una versione nuova la usa alla prossima apertura.
const N = 'mercati-5aa50f7f75e6', F = ['./', 'app.js', 'parse.js', 'risk.js', 'sper.js', 'dati.bin', 'libs/ponte.js', 'libs/ponte.css', 'libs/xlsx.js', 'manifest.webmanifest', 'icone/icona-180.png'];
addEventListener('install', e => e.waitUntil(caches.open(N).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mercati-') && x !== N).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(N).then(async c => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('./')) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
});
