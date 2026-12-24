// Offline support: the app works with no internet after the first open.
// Bump VERSION whenever the app files change so phones pick up the update.
const VERSION = "planner-v11";
const FONTS = "planner-fonts"; // kept across updates, so an update never loses the fonts offline
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-v3-192.png", "icon-v3-512.png", "icon-v3-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("planner-") && k !== VERSION && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;

  if (req.mode === "navigate") {
    // network first, so a new version shows up when online; cache when offline
    e.respondWith(
      fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put("index.html", copy)); } return r; })
        .catch(() => caches.match("index.html"))
    );
    return;
  }
  // everything else: cache first, then network (and remember it)
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(isFont ? FONTS : VERSION).then(c => c.put(req, copy)); }
      return r;
    }))
  );
});
