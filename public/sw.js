// VibeMarket service worker: caches ONLY public static assets + offline page.
// Never caches API responses, account, order or any private data.
const CACHE = "vibemarket-static-v3";
const STATIC = ["/offline", "/icon-192.png", "/icon-512.png", "/apple-icon.png", "/manifest.webmanifest"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(STATIC)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api/")) return; // network only, never cached
  if (url.pathname.startsWith("/_next/static/") || STATIC.includes(url.pathname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
    })));
    return;
  }
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline")));
  }
});

/* ---------- Web Push ---------- */
self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = {}; }
  const title = data.title || "VibeMarket";
  const options = {
    body: data.body || "You have a new update on VibeMarket.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: data.tag || "vibemarket",
    renotify: true,
    data: { url: data.url || "/notifications" },
  };
  e.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "/notifications";
  e.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      const url = new URL(client.url);
      if (url.origin === self.location.origin && "focus" in client) {
        if ("navigate" in client) { try { await client.navigate(target); } catch { /* keep focus */ } }
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});

// Browser rotated/expired the subscription: resubscribe with the same key
// and re-register with the server (session cookie rides along).
self.addEventListener("pushsubscriptionchange", (e) => {
  e.waitUntil((async () => {
    try {
      const key = e.oldSubscription && e.oldSubscription.options
        ? e.oldSubscription.options.applicationServerKey : null;
      const sub = e.newSubscription || await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        ...(key ? { applicationServerKey: key } : {}),
      });
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subscription: sub.toJSON(), userAgent: navigator.userAgent }),
        });
      }
    } catch { /* user can re-enable from profile settings */ }
  })());
});
