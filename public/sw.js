const CACHE_VERSION = "5150-tracker-v1";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;

const APP_SHELL_URLS = [
  "/",
  "/calendar",
  "/endurance",
  "/wellness",
  "/zones",
  "/report",
  "/integrations",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/images/disciplines/swimming-pool.jpg",
  "/images/disciplines/cycling-road.jpg",
  "/images/disciplines/running-night.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.allSettled(
        APP_SHELL_URLS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: "reload" });
            if (response && response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Ignorar fallos individuales durante la precarga
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/icons/") ||
    pathname.startsWith("/images/") ||
    pathname === "/manifest.json" ||
    /\.(?:png|jpg|jpeg|webp|svg|ico|woff2?|css|js)$/.test(pathname)
  );
}

async function networkWithTimeout(request, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(request, { signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Navegación (páginas App Router): Network-First con timeout corto (3.5s) -> fallback caché
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        try {
          const networkResponse = await networkWithTimeout(request, 3500);
          if (networkResponse && networkResponse.ok) {
            cache.put(request, networkResponse.clone()).catch(() => {});
            return networkResponse;
          }
        } catch {
          // Mala señal o sin conexión: usar caché
        }

        const cachedExact = await cache.match(request);
        if (cachedExact) return cachedExact;

        const cachedPath = await cache.match(url.pathname);
        if (cachedPath) return cachedPath;

        const cachedRoot = await cache.match("/");
        if (cachedRoot) return cachedRoot;

        return new Response("Sin conexión y sin caché disponible.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      })()
    );
    return;
  }

  // Recursos estáticos, imágenes e íconos: Cache-First con actualización en segundo plano
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const cached = await cache.match(request);
        if (cached) {
          fetch(request)
            .then((fresh) => {
              if (fresh && fresh.ok) cache.put(request, fresh).catch(() => {});
            })
            .catch(() => {});
          return cached;
        }
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        } catch {
          const fallbackShell = await caches.match(request);
          if (fallbackShell) return fallbackShell;
          return new Response("", { status: 504 });
        }
      })()
    );
  }
});
