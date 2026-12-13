# AFTERDARK

AFTERDARK is an Android-first, offline-first 2D top-down survival game. Development starts with the world foundation before player systems, NPCs, combat, or multiplayer.

## Current prototype

Open `index.html` in a modern browser to explore the procedural world preview.

- Drag / swipe to move the camera.
- Pinch or use the +/- buttons to zoom.
- Press the home button to return to Pinewood Camp.
- Press the seed button to generate another deterministic world.

The preview is self-contained and does not require a server or external CDN.

## World foundation

- 16×16 pixel tile grid.
- 64×64 tiles per chunk.
- Global integer tile coordinates, including negative coordinates.
- Deterministic generation from a world seed.
- Pinewood, Meadow, Wetland, and Highland biome families.
- Procedural lakes, stream banks, moisture/elevation fields, biome-aware ground, vegetation, paths, ruins, shelters, caves, and caches.
- Stable object IDs derived from the world seed, type, and global tile position.

See [World Generation](docs/WORLD_GENERATION.md) and [Asset Register](assets/ASSET_SOURCES.md).

## Important scope note

This is a world-generation preview, not yet the final Android game. Its environment art is currently drawn by a small original pixel-rendering layer so that the world engine can be tested before the selected third-party tilesets are imported. No third-party asset archive is currently committed to this repository.

The next world milestone is to import the approved tileset files, map their tile IDs into the renderer, and add the persistent world-delta layer backed by local SQLite.