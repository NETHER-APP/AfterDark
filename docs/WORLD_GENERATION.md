# AFTERDARK — World Generation v1

## Decision

The world model is **nearly limitless procedural generation**. The world is generated as the player explores; it is not a single hand-authored map.

## Coordinate model

Use three coordinate levels:

1. **Global tile coordinate** `(tileX, tileY)`: the canonical address for every tile and world object.
2. **Chunk coordinate** `(chunkX, chunkY)`: one chunk contains 64×64 tiles.
3. **Local tile coordinate** `(localX, localY)`: position inside one chunk, always 0–63.

Conversion must use mathematical floor division, not truncation, so negative coordinates remain correct:

```js
chunkX = Math.floor(tileX / 64);
localX = ((tileX % 64) + 64) % 64;
```

The same rule applies to Y. Never use screen pixels as persistent world addresses.

## Determinism

Every generation decision is derived from:

- the world seed;
- a stable integer coordinate;
- a fixed salt for the feature being generated.

A chunk must produce the same terrain and initial objects regardless of load order or the direction from which the player enters it. Do not use unseeded random values during chunk generation.

## Environment simulation rules\n\nTerrain is evaluated in global coordinates from layered, seeded fields. The same coordinate always receives the same elevation, moisture, roughness, stream-bank, and terrain result for a given seed and generator version. Biomes constrain which terrain types may appear: wetlands favor damp ground and occasional exposed stone; highlands favor rock and stony paths; meadows can form dry sandy patches; pinewood remains predominantly grass and worn trails. Terrain is not selected from unrelated per-tile random rolls.\n\nSmall waterways are derived from shared lattice nodes. Their segment endpoints are calculated from the same node coordinates on every side of a chunk boundary, preventing a stream from shifting when a neighboring chunk loads first. Lakes and streams take priority over biome ground, while their banks use a sand transition. The spawn clearing is a deliberate exception and remains dry and walkable.\n\nVegetation placement now checks the resulting ground class before choosing an object. Large props are not placed on water, sand, exposed highland rock, or paths; density is modulated by local moisture and reduced on muddy ground. Wetland details favor ferns. POI reservation is evaluated in global coordinates before natural props, so the same reserved footprint applies in every chunk.\n\n## v1 generation rules

| System | Rule |
|---|---|
| Tile size | 16×16 px |
| Chunk size | 64×64 tiles |
| Biome region scale | 112 tiles |
| Lake placement grid | 128 tiles |
| POI placement grid | 128 tiles |\n| Stream node spacing | 160 tiles |\n| Environment fields | Layered seeded elevation, moisture, and roughness |
| Initial biome | Pinewood around global origin |
| Biomes in preview | Pinewood, Meadow, Wetland, Highland |

Biome regions use deterministic nearest-centre selection. Terrain variation uses coordinate-based value noise. Lake, POI, and vegetation placement is evaluated in global coordinates, so chunk borders do not reset or create seams.

## Object identity and overlap prevention

World object IDs are deterministic and globally unique within a seed:

`<seed-hash>:<object-type>:<global-tile-x>:<global-tile-y>`

Object positions are anchored to integer global tiles; render positions may use pixel or fractional coordinates. POI footprints are reserved before vegetation placement. The starting camp clearing is protected from tree generation.

Future collision and interaction systems must query the same global object index rather than inventing separate local coordinates.

## Streaming and persistence

Only nearby chunks should be resident in memory. Generated terrain can be reconstructed from the seed and generator version; player-made changes must be stored separately.

The final game will use local SQLite for:
- world seed and generator version;
- changed or removed world objects;
- placed buildings and structures;
- harvested resource state where it must persist;
- discovered POIs and map reveal state.

Chunk generation and SQLite writes must not be conflated. Do not save every unmodified generated tile.

## Current preview limitations

The current `index.html` is a visual world-generation prototype:
- camera drag, pinch zoom, and seed switching are implemented;
- the map is generated deterministically;
- chunks are cached in memory;
- there is no controllable player, collision, harvesting, world editing, SQLite bridge, or Android wrapper yet;
- the renderer currently draws original placeholder pixel shapes instead of the selected licensed PNG sheets.

Before adding gameplay, verify chunk-edge continuity for terrain, streams, and object placement; negative-coordinate behavior; deterministic repeatability; biome/terrain compatibility; POI spacing; and mobile frame time. The current stream model is a lightweight procedural preview, not a hydrology or elevation simulation.