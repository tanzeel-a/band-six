/* Makes the site work without a connection. tools/build.mjs fills in the next two lines.
   During development this file is not used. */
const VERSION = 'dev';
const FILES = [];

const CACHE = 'band-six-' + VERSION, EXTRA = 'band-six-extra';
/* Files from elsewhere that never change under the same address: fonts and the Firebase library. */
const OUTSIDE = ['https://fonts.googleapis.com/', 'https://fonts.gstatic.com/', 'https://www.gstatic.com/firebasejs/'];
const outside = url => OUTSIDE.some(x => url.startsWith(x));

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(FILES.map(async f => {
    /* An address with ?v= always has the same content, so a copy from the last version saves a download. */
    const fixed = f.includes('?v='), old = fixed && await caches.match(f);
    const r = old || await fetch(f, {cache: fixed ? 'default' : 'no-cache'});
    if (!r.ok) throw new Error(r.status + ' ' + f);
    await c.put(f, r);
  }));
})()));

/* A new version waits until the visitor presses "Reload", so a running test is never interrupted. */
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('band-six-') && k !== CACHE && k !== EXTRA) await caches.delete(k);
  await self.clients.claim();
})()));

async function keep(request) {
  const c = await caches.open(EXTRA), hit = await c.match(request, {ignoreVary: true}); if (hit) return hit;
  const r = await fetch(request); if (r.ok) await c.put(request, r.clone());
  return r;
}
self.addEventListener('message', e => {
  if (e.data === 'activate') self.skipWaiting();
  /* The page lists the fonts it loaded before this worker was running, so the first visit is enough. */
  else if (e.data && Array.isArray(e.data.keep)) e.waitUntil(Promise.all(e.data.keep.filter(outside).map(u => keep(new Request(u, {mode: 'cors', credentials: 'omit'})).catch(() => {}))));
});

self.addEventListener('fetch', e => {
  const q = e.request, home = self.registration.scope, u = q.url.split(/[?#]/)[0];
  if (q.method !== 'GET') return;
  if (q.mode === 'navigate') { if (u === home || u === home + 'index.html') e.respondWith(caches.open(CACHE).then(c => c.match('./')).then(r => r || fetch(q))); }
  else if (q.url.startsWith(home)) e.respondWith(caches.open(CACHE).then(c => c.match(q)).then(r => r || fetch(q)));
  else if (outside(q.url)) e.respondWith(keep(q));
});
