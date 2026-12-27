/* حفظ جزء عمّ — service worker */
const V = "hifz-v15";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./quran.json",
  "./hadiths.json",
  "./adhkar.json",
  "./pages.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isAudio(url) {
  return /everyayah\.com$|islamic\.network$|\.mp3$/i.test(url.hostname + url.pathname);
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // audio: cache first, then network (and keep what we play, so the car drive works offline)
  if (isAudio(url)) {
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = await c.match(req, { ignoreVary: true, ignoreSearch: false });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone());
        return res;
      } catch (err) {
        return new Response("", { status: 504, statusText: "offline" });
      }
    })());
    return;
  }

  // pages: network first, fall back to cached shell
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const c = await caches.open(V);
        c.put("./index.html", res.clone());
        return res;
      } catch (err) {
        const c = await caches.open(V);
        return (await c.match("./index.html")) || (await c.match("./")) ||
          new Response("أوفلاين — افتح الصفحة مرة والنت شغال", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }

  // everything else: cache first, then network
  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = await c.match(req, { ignoreVary: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && url.origin === location.origin) c.put(req, res.clone());
      return res;
    } catch (err) {
      return new Response("", { status: 504 });
    }
  })());
});
