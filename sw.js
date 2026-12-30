// TITAN 301 — offline shell. The precache list is generated at build time (tools/build-public.mjs) from the
// assets the app pages really load, so it cannot drift from the HTML.
const CACHE_NAME = 'titan-os-v301-v13-20261109-r1';
const ASSETS_TO_CACHE = [/* PRECACHE */];
// E4.1 (D1-08): the content digest of every precached file, written at build time. A new generation copies from the previous one
// every file whose digest did not change and downloads only the others (before: the whole shell, about 2 MB, at each release).
const ASSET_HASHES = {/* HASHES */};
const MANIFEST_URL = new URL('/__titan-precache.json', self.location.href).href;

async function previousGeneration() {
  const names = (await caches.keys()).filter((name) => name.startsWith('titan-os-') && name !== CACHE_NAME);
  for (const name of names.reverse()) {
    const cache = await caches.open(name);
    const manifest = await cache.match(MANIFEST_URL);
    if (manifest) { try { return { cache, hashes: await manifest.json() }; } catch { /* unreadable: download everything */ } }
  }
  return null;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const previous = await previousGeneration().catch(() => null);
      const results = await Promise.allSettled(
        ASSETS_TO_CACHE.map(async (asset) => {
          const url = new URL(asset, self.location.href).href;
          if (previous && ASSET_HASHES[asset] && previous.hashes[asset] === ASSET_HASHES[asset]) {
            const kept = await previous.cache.match(url);
            if (kept) return cache.put(url, kept);
          }
          return cache.add(new Request(url, { cache: 'reload', priority: 'low' })); // F28: after what the open page asks for
        })
      );
      await cache.put(MANIFEST_URL, new Response(JSON.stringify(ASSET_HASHES), { headers: { 'content-type': 'application/json' } }));
      const failures = results.filter((result) => result.status === 'rejected').length;
      if (failures > 0) { const pages=await self.clients.matchAll();pages.forEach(page=>page.postMessage({type:'OFFLINE_CACHE_PARTIAL',failures})); }
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
  event.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames.map((cache) => cache.startsWith('titan-os-') && cache !== CACHE_NAME ? caches.delete(cache) : null)
    ))
  );
});

// R9: a watch file shared with the installed site (manifest.json, share_target). The request stops here: the file is never sent. It waits in
// the browser like a file chosen on another page (js/app/nouvelle-seance.js reads the same place, once, within five minutes).
const SHARE_PATH = '/partage';
function keepShared(file) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('titan_import_v1', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('fichier');
    opening.onerror = opening.onblocked = () => reject(opening.error || new Error('base'));
    opening.onsuccess = () => {
      const base = opening.result, write = base.transaction('fichier', 'readwrite');
      write.objectStore('fichier').put({ partage: true, a: Date.now(), nom: file.name, f: file }, 1);
      write.oncomplete = () => { base.close(); resolve(); };
      write.onerror = write.onabort = () => { base.close(); reject(write.error || new Error('base')); };
    };
  });
}
async function receiveShared(request) {
  try {
    const file = (await request.formData()).get('fichier');
    if (file && typeof file !== 'string') await keepShared(file);
  } catch { /* no room, or nothing readable: the page asks for the file again */ }
  return Response.redirect(new URL('/training?mode=import', self.location.href).href, 303);
}

self.addEventListener('fetch', (event) => {
  if (['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname) && !new URL(self.location.href).searchParams.has('dev')) return;
  if (event.request.method === 'POST' && new URL(event.request.url).pathname === SHARE_PATH && event.request.url.startsWith(self.location.origin)) {
    event.respondWith(receiveShared(event.request));
    return;
  }
  // Le jeu du village (sept mégaoctets pour un village neuf, seize en tout) : le programme et ses données doivent être de la même version, donc toujours demandés au serveur.
  if (/^\/(?:\.netlify\/functions|village)\//.test(new URL(event.request.url).pathname) || event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  const request = event.request;
  const acceptsHtml = request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
  const legacyArtwork = request.destination === 'image'
    && /\/image\/(?:avatar|boss|mob)\/[^/?#]+\.(?:png|jpe?g)(?:[?#]|$)/i.test(request.url);

  if (legacyArtwork) {
    event.respondWith((async () => {
      const modernUrl = new URL(request.url);
      modernUrl.pathname = modernUrl.pathname.replace(/\.(?:png|jpe?g)$/i, '.webp');
      const modernRequest = new Request(modernUrl.toString(), request);
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request) || await cache.match(modernRequest);
      try {
        const original = await fetch(request);
        if (original.ok) {
          await cache.put(request, original.clone());
          return original;
        }
        const modern = await fetch(modernRequest);
        if (modern.ok) {
          await Promise.all([
            cache.put(request, modern.clone()),
            cache.put(modernRequest, modern.clone()),
          ]);
          return modern;
        }
        return cached || modern;
      } catch {
        return cached || caches.match('./image/logo-192.png');
      }
    })());
    return;
  }

  if (acceptsHtml) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
          }
          return response;
        })
        .catch(async () => { const cached=await caches.match(request);if(cached)return cached;const url=new URL(request.url);const normalized=url.pathname.replace(/\.html$/,'');const route=await caches.match(normalized);return route || await caches.match('./network-error.html') || await caches.match('./404.html'); })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
      .then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') return response;
        const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
        return response;
      })
        .catch(() => cached);
      return cached || network;
    })
  );
});
