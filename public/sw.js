// Zoho CRM AI Agent — Service Worker
// Cache strategy:
//   /_next/static/*  → cache-first (files are content-hashed, safe to cache forever)
//   /api/*           → network-only (never cache AI/SSE responses)
//   navigate         → network-first, fallback to /offline.html
//   everything else  → network-first, fallback to cached copy

const CACHE_VERSION = "v1";
const SHELL_CACHE = `zoho-agent-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `zoho-agent-static-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";

// Pre-cache the offline fallback page on install
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll([OFFLINE_URL, "/icon-192.png", "/icon-512.png"]),
      )
      .then(() => self.skipWaiting()),
  );
});

// Remove stale caches on activate
self.addEventListener("activate", (event) => {
  const keepCaches = new Set([SHELL_CACHE, STATIC_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !keepCaches.has(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignore cross-origin requests (Google Fonts, CDN, etc.)
  if (url.origin !== self.location.origin) return;

  // Never cache API or SSE streaming routes
  if (url.pathname.startsWith("/api/")) return;

  // ── Next.js static chunks ────────────────────────────────────────────────
  // Content-hashed → safe to cache indefinitely
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(request).then(
          (cached) =>
            cached ||
            fetch(request).then((response) => {
              if (response.ok) cache.put(request, response.clone());
              return response;
            }),
        ),
      ),
    );
    return;
  }

  // ── Navigation requests ──────────────────────────────────────────────────
  // Network-first; serve offline page if no connection
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches
          .match(OFFLINE_URL)
          .then((cached) => cached || new Response("Offline", { status: 503 })),
      ),
    );
    return;
  }

  // ── Everything else ──────────────────────────────────────────────────────
  // Network-first, fall back to cache
  event.respondWith(fetch(request).catch(() => caches.match(request)));
});

// Push notification handler (optional — only fires if subscribed)
self.addEventListener("push", (event) => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title || "Zoho Agent", {
      body: data.body,
      icon: data.icon || "/icon-192.png",
      badge: "/icon-192.png",
      vibrate: [100, 50, 100],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow("/"));
});
