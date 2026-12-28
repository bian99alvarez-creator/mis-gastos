const V = 'gastos-2';   // subir el número en cada publicación
const ARCH = ['./', 'index.html', 'app.js', 'datos.js', 'guardado.js', 'nube.js', 'config.js', 'firebase.js', 'xlsx.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'figtree.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(ARCH.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('gastos-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))) });
