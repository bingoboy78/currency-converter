// Offline support: the app itself is cached; flag images are cached as they are first shown.
const APP = 'cc-app-v3';
const FLAGS = 'cc-flags-v1';
const FLAG_CODES = ["il","ae","sa","qa","kw","bh","om","jo","eg","lb","us","ca","mx","br","ar","cl","co","pe","au","nz","za","ma","tn","eu","gb","ch","pl","cz","hu","ro","bg","se","no","dk","is","rs","al","mk","ba","md","ua","by","ru","tr","ge","am","az","jp","cn","hk","mo","tw","kr","sg","th","vn","my","id","ph","in","pk","bd","lk","np","mv","kh","la","mm","mn","kz","uz","kg","tj"];
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
  // best effort: store all flags so they show offline too
  caches.open(FLAGS).then(c => Promise.all(FLAG_CODES.map(cc => {
    const u = `https://flagcdn.com/w80/${cc}.png`;
    return c.match(u).then(hit => hit || fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {}));
  })));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== APP && k !== FLAGS).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.hostname === 'flagcdn.com') {
    e.respondWith(caches.open(FLAGS).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin === location.origin) {
    // network first (to get updates), cache as fallback when offline
    e.respondWith(fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(APP).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
  }
  // exchange-rate requests go straight to the network; the app keeps the last rates itself
});
