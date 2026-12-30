const CACHE_NAME = "afterdark-web-v21";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles/main.css",
  "./src/main.js",
  "./src/player/Player.js",
  "./src/inventory/Inventory.js",
  "./src/save/SaveManager.js",
  "./src/world/WorldGenerator.js",
  "./src/world/WildlifeAI.js",
  "./src/render/WorldRenderer.js",
  "./src/input/CameraController.js",
  "./src/input/TouchControls.js",
  "./src/ui/FullscreenController.js",
  "./src/ui/InventoryUI.js",
  "./src/ui/NPCDialog.js",
  "./assets/textures/world-atlas.svg",
  "./assets/textures/world-normal.svg",
  "./assets/textures/world-roughness.svg",
  "./assets/textures/world-ao.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith("afterdark-web-") && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  const alwaysFresh = request.mode === "navigate" ||
    ["document", "script", "style"].includes(request.destination) ||
    /\.(?:html|css|js|mjs|webmanifest)$/i.test(url.pathname);

  if (alwaysFresh) {
    event.respondWith((async () => {
      try {
        const freshRequest = new Request(request, { cache: "no-store" });
        const response = await fetch(freshRequest);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
