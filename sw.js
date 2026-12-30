// Junkie Monkey service worker: lets the home-screen app open offline without ever holding back a new version.
// - The app page itself (index.html) is fetched from the network first, so every deploy shows up on the next launch.
//   The cached copy is only used when the network fails or is very slow (offline, poor signal).
// - Same-origin data files (showtimes, prices) work the same way: fresh when online, last copy when offline.
// - Icons, splash screens and Google Fonts are served from cache and refreshed in the background.
// - Poster and cover images are kept in a capped cache so saved lists still look right offline.
// - Every API call (TMDB, Supabase, Wikidata, ...) goes straight to the network, untouched.
const V = 'jm-v7';
const SHELL = 'jm-shell-' + V, ASSETS = 'jm-assets-' + V, IMGS = 'jm-img-' + V;
// PDF and photo readers for the Rules tab. Their folders carry a version number, so a stored copy never goes stale.
const LIBS = 'jm-lib-1';
const SHELL_FILES = ['./', 'manifest.json', 'icon.png', 'icon-192.png', 'apple-touch-icon.png'];
const IMG_HOSTS = ['image.tmdb.org', 'covers.openlibrary.org', 'coverartarchive.org', 'upload.wikimedia.org', 'static.tvmaze.com', 'media.rawg.io', 'images.igdb.com', 'i.discogs.com', 'i.ytimg.com', 'cf.geekdo-images.com', 'cards.scryfall.io', 'assets.tcgdex.net', 'cards.lorcast.io'];
const IMG_MAX = 400;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('jm-') && ![SHELL, ASSETS, IMGS, LIBS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Network first; falls back to cache when offline or after `wait` ms. A late network answer still refreshes the cache.
function networkFirst(req, cacheName, key, wait) {
  return caches.open(cacheName).then(cache => new Promise(resolve => {
    let done = false;
    const fromCache = () => cache.match(key, {ignoreSearch: true}).then(r => r || (cacheName === SHELL ? cache.match('./') : undefined));
    // no-cache: always ask the server. GitHub Pages lets the browser reuse a page for 10 minutes, which hid new versions.
    const net = fetch(req.url, {cache: 'no-cache', credentials: 'same-origin'}).then(res => {
      if (res.ok) cache.put(key, res.clone());
      if (!done) { done = true; resolve(res); }
    }).catch(() => fromCache().then(r => { if (!done) { done = true; resolve(r || Response.error()); } }));
    if (wait) setTimeout(() => fromCache().then(r => { if (r && !done) { done = true; resolve(r); } }), wait);
  }));
}

function staleWhileRevalidate(e, cacheName) {
  return caches.open(cacheName).then(cache => cache.match(e.request).then(hit => {
    const net = fetch(e.request).then(res => { if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
}

async function trimImages() {
  const c = await caches.open(IMGS), ks = await c.keys();
  for (let i = 0; i < ks.length - IMG_MAX; i++) await c.delete(ks[i]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);

  if (url.origin === scope.origin && url.pathname.startsWith(scope.pathname)) {
    const path = url.pathname.slice(scope.pathname.length);
    if (path.startsWith('xmas')) return; // the fridge leaderboard is its own page: never store it as the app
    if (req.mode === 'navigate' || path === '' || path === 'index.html') {
      // 4s grace before falling back to the saved copy on a weak connection.
      e.respondWith(networkFirst(req, SHELL, './', 4000));
    } else if (path.startsWith('lib/')) {
      e.respondWith(caches.open(LIBS).then(c => c.match(req.url).then(hit => hit || fetch(req).then(res => { if (res.status === 200) c.put(req.url, res.clone()); return res; }))));
    } else if (path.endsWith('.json')) {
      e.respondWith(networkFirst(req, SHELL, url.origin + url.pathname, 0));
    } else if (/\.(png|svg|ico|webp|jpg)$/.test(path)) {
      e.respondWith(staleWhileRevalidate(e, ASSETS));
    }
    return; // anything else same-origin (sw.js, .mjs) goes to the network as normal
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(e, ASSETS));
    return;
  }
  if (req.destination === 'image' && IMG_HOSTS.some(h => url.hostname === h || url.hostname.endsWith('.' + h))) {
    e.respondWith(caches.open(IMGS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); e.waitUntil(trimImages()); }
      return res;
    }))));
  }
  // Everything else (APIs, YouTube, Supabase) is left alone.
});
