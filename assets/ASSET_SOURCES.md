# AFTERDARK — World Asset Register

This register tracks asset provenance and license checks. It deliberately separates assets that are approved for use from files actually vendored into the repository.

## Selected foundation

### Mini Meadow — myobln

- Source: https://myobln.itch.io/game-assets
- Format: 16×16 PNG tiles and composite sheets
- Contents: 75 tiles; seamless grass, dirt, sand and stone; four water frames; autotile edges; ten small props; manifest and example map.
- License: CC0-1.0 (public-domain dedication; commercial use and modification permitted; attribution not required).
- Creator's disclosure: no generative AI was used.
- Intended role: primary ground, shoreline, path, water, and small environmental-detail set.
- Download: `mini_meadow_upload_bundle.zip` (64 kB).

The free download was confirmed through the browser download flow on 13 December 2026. The browser session saved the ZIP in its own download area, but the binary is **not yet present in this Git repository**. Do not claim the PNG files are integrated until the archive is imported and its contents are checked.

## Secondary candidate

### Classic RPG Tileset — Jestan

- Source: https://jestan.itch.io/classic-rpg
- Format: 16×16 pixel-art tileset.
- Contents: classic forest, woods, and mountain theme.
- License: CC0-1.0.
- Creator's disclosure: no generative AI was used.
- Intended role: evaluate as a small supplemental forest/mountain source after checking its palette and tile layout against Mini Meadow.
- Download listed by creator: `ClassicRPGTileset.zip` (8 kB).

This is a candidate, not yet imported. Do not mix it into the active renderer until the palette, perspective, transparency, and tile boundaries have been checked.

## Not selected for the first import

### Free Pixel Art Nature Tileset — ArslanEren-Dev

- Source: https://arslaneren-dev.itch.io/free-pixel-art-nature-tileset-16x16
- License: CC0.
- Contents: 16×16 ground, animated trees, water, bushes, rocks, flowers, mushrooms, stumps, and logs.
- Creator's disclosure: AI-assisted graphics.
- Status: optional alternative only; not part of the initial non-AI asset selection.

### Top-Down Temperate Forest Open World 2D Mega Pack — nacl1234

- Source: https://nacl1234.itch.io/top-down-temperate-forest-open-world-2d-mega-pack
- Contents: seasonal trees, terrain autotiles, cliffs, fences, cabins, camps, bridges, ruins, and resource-state props.
- License summary on the page permits use in personal and commercial games and modification, but prohibits resale or redistribution of the asset files themselves.
- Creator's disclosure: AI-assisted graphics.
- Status: not selected for the first import. The larger pack is not required for the current prototype; do not purchase or bundle it without a separate decision.

## Import rules

1. Keep the original archive and its license/readme together during review.
2. Record the exact source URL, creator, license, archive filename, and import date.
3. Preserve attribution where required by the actual license file, even when a store summary says it is optional.
4. Do not publish raw third-party asset archives as a standalone download.
5. Keep source tilesheets unchanged; perform slicing, atlas mapping, and runtime palette variants in the project.
6. Standardize to top-down orthogonal perspective, nearest-neighbour sampling, and 16×16 base terrain unless a later pack is intentionally isolated.
7. Check every pack's palette and outlines before combining it with another pack.

## Planned asset groups

- Terrain: grass, forest floor, dirt, sand, stone, mud, shallow water, deep water, shoreline, cliff edges.
- Nature: pine and broadleaf trees, bushes, stumps, fallen logs, grass tufts, flowers, mushrooms, rocks.
- World structures: cabins, camps, fences, bridges, ruins, caves, abandoned storage.
- Region variations: seasonal foliage, wetland plants, highland rock, later biome-specific palettes.

The procedural renderer currently uses original placeholder pixel shapes. These are temporary and will be replaced by atlas-mapped source sprites after the chosen archives are imported and reviewed.