# AFTERDARK

AFTERDARK is an Android-first, offline-first 2D top-down survival game. The current milestone is a browser-playable procedural world preview built as a modular web project.

## Run the web preview

Serve the repository through a local HTTP server or GitHub Pages, then open the site in a modern browser. ES modules and the service worker require an HTTP(S) origin; opening index.html directly as a file URL is not supported.

- Swipe or drag to explore the world.
- Pinch or use the +/- controls to zoom.
- Press the home control to return to Pinewood Camp.
- Press the seed control to generate another deterministic world.
- Press the fullscreen control to request fullscreen and landscape orientation where the browser supports those APIs.

## Mobile landscape and fullscreen

The web app is designed for landscape play. The PWA manifest requests orientation landscape and display fullscreen. In a supported Android browser, install AFTERDARK to launch it as an app-like fullscreen experience. In a normal browser tab, the fullscreen button requests fullscreen from a user gesture and then attempts to lock orientation to landscape.

Browser restrictions still apply: fullscreen and orientation locking cannot be forced silently on page load, and some browsers do not expose the required APIs. Rotate the device manually if orientation locking is unavailable.

## Project structure

- index.html — minimal document shell only.
- src/main.js — application bootstrap and UI wiring.
- src/world/WorldGenerator.js — seeded terrain, biome, chunk, water, vegetation, and POI generation.
- src/render/WorldRenderer.js — canvas rendering and external texture-atlas loading.
- src/input/CameraController.js — touch, pinch, drag, and wheel camera controls.
- src/ui/FullscreenController.js — fullscreen and landscape requests.
- styles/ — layout and interface styles.
- assets/textures/ — original 2048×2048 SVG texture atlas.
- data/ — reserved for external gameplay data such as items, enemies, and recipes.
- service-worker.js — app-shell caching for repeat/offline visits.

## World foundation

- 16×16 pixel base tiles and 64×64 tiles per chunk.
- Global integer tile coordinates, including negative coordinates.
- Deterministic generation from a world seed.
- Pinewood, Meadow, Wetland, and Highland biome families.
- Procedural lakes, streams and banks, moisture/elevation fields, biome-aware ground, vegetation, paths, ruins, shelters, caves, and caches.
- Stable object IDs derived from world seed, object type, and global tile position.
- Chunk generation is load-order independent; player-made world changes will be stored separately from generated data.

## Validation

Run npm run validate. GitHub Actions runs the same validation on pushes and pull requests to main.

## Scope note

This remains a world-generation preview, not the complete survival game. Player movement, collision, harvesting, crafting, NPCs, enemy AI, and persistent save slots are not implemented yet. The renderer currently uses original SVG ground textures plus original canvas-drawn props. Selected third-party PNG tilesets are not yet imported.
