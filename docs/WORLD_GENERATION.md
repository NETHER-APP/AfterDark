# AFTERDARK — World Generation v1

## World model

AFTERDARK uses a nearly limitless procedural world. New regions are generated as the player explores; the map is not a single hand-authored image. Generation is owned by the WorldGenerator module and is independent from rendering.

## Coordinate model

Use three coordinate levels:

1. Global tile coordinate (tileX, tileY): canonical address for every tile and world object.
2. Chunk coordinate (chunkX, chunkY): one chunk contains 64×64 tiles.
3. Local tile coordinate (localX, localY): position inside one chunk, always 0–63.

Conversion uses mathematical floor division so negative coordinates remain correct:

    chunkX = Math.floor(tileX / 64)
    localX = ((tileX % 64) + 64) % 64

The same rule applies to Y. Never use screen pixels as persistent world addresses.

## Determinism

Every generation decision is derived from the world seed, a stable integer coordinate, and a fixed salt for the feature being generated. Chunk output must be identical regardless of load order or the direction from which the player enters. Unseeded random values are forbidden during chunk generation.

## Environment simulation rules

Terrain is evaluated in global coordinates from layered seeded fields. The same coordinate always receives the same elevation, moisture, roughness, stream-bank, and terrain result for a given seed and generator version.

Biome ground rules:
- Pinewood remains predominantly grass with worn trails and dense conifers.
- Meadow uses more open grass, occasional dry sandy patches, and mixed broadleaf vegetation.
- Wetland favors damp ground, mud, ferns, willows, and occasional exposed stone.
- Highland favors rock, stony paths, sparse conifers, and dead trees.

Lakes and streams are evaluated before biome ground so water takes precedence. Waterway nodes are anchored to a shared global lattice; a segment therefore has the same endpoints when evaluated from either adjacent chunk. Banks form a sand transition. The starting clearing is a deliberate dry and walkable exception.

Vegetation checks the resolved ground before placement. Natural props are restricted to grass or mud, and local moisture changes their density. POI footprints are reserved in global coordinates before vegetation is generated, keeping their clearings stable across chunk boundaries.

## v1 world constants

| System | Rule |
|---|---|
| Tile size | 16×16 world pixels |
| Chunk size | 64×64 tiles |
| Biome region scale | 112 tiles |
| Lake placement grid | 128 tiles |
| POI placement grid | 128 tiles |
| Stream node spacing | 160 tiles |
| Environment fields | Seeded elevation, moisture, and roughness |
| Initial biome | Pinewood around global origin |
| Preview biomes | Pinewood, Meadow, Wetland, Highland |

The visual texture atlas is separate from these simulation constants. Increasing the art atlas to 2048×2048 does not change tile coordinates, chunk dimensions, collision dimensions, or biome logic.

## Object identity and overlap prevention

World object IDs are deterministic within a seed:

    <seed-hash>:<object-type>:<global-tile-x>:<global-tile-y>

Object positions are anchored to integer global tiles. Render positions may use pixels or fractional coordinates. POI footprints are reserved before natural props. The starting camp clearing is protected from tree generation.

Future collision and interaction systems must query the same global object index rather than inventing separate local coordinate systems.

## Streaming and persistence

Only nearby chunks should be resident in memory. Generated terrain can be reconstructed from the seed and generator version; player-made changes are stored separately.

The final game will persist world seed and generator version, changed or removed objects, placed buildings, harvested-resource state where needed, discovered POIs, and map reveal state. Browser saves will use IndexedDB; an Android wrapper may use SQLite later. Do not save every unmodified generated tile.

## Current web preview limits

The browser build currently provides deterministic world exploration, chunk caching, camera drag, pinch zoom, seed switching, textured ground, and fullscreen/landscape requests. It is still a world preview: there is no controllable character, collision, harvesting, world editing, crafting, NPC behavior, enemy AI, or save-slot system yet.

The stream network is a lightweight seeded environmental feature, not a full hydrology simulation. Before gameplay is added, continue validating chunk-edge continuity, negative-coordinate behavior, deterministic repeatability, biome/terrain compatibility, POI spacing, and mobile frame time.
