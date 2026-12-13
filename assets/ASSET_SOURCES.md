# AFTERDARK — World Asset Register

This register tracks asset provenance and license checks. It deliberately separates approved upstream packs from files actually included in the repository.

## Original textures currently included

The first browser texture layer uses an original, project-authored SVG atlas stored at assets/textures/world-atlas.svg. The atlas measures 2048×2048 and contains nine separate 680×680 seamless panels for pinewood grass, meadow grass, wetland grass, highland grass, dirt path, sand, mud, stone, and water. The atlas is generated for this project and is not copied from a third-party pack.

The original canvas-drawn trees, rocks, cabins, campfire, ruins, cave and small props remain in the renderer for now.

## Selected external asset foundation — not yet imported

### Mini Meadow — myobln

- Source: https://myobln.itch.io/game-assets
- Format: 16×16 PNG tiles and composite sheets
- Contents: 75 tiles; seamless grass, dirt, sand and stone; four water frames; autotile edges; ten small props; manifest and example map.
- License: CC0-1.0 (public-domain dedication; commercial use and modification permitted; attribution not required).
- Creator's disclosure: no generative AI was used.
- Download: mini_meadow_upload_bundle.zip (64 kB).

The download was confirmed through the browser download flow on 13 December 2026. The binary is not yet committed to this repository. Do not claim its PNG files are integrated until the archive is imported and its contents are checked.

## Secondary candidate

### Classic RPG Tileset — Jestan

- Source: https://jestan.itch.io/classic-rpg
- Format: 16×16 pixel-art tileset.
- License: CC0-1.0.
- Creator's disclosure: no generative AI was used.
- Status: candidate only; check palette, transparency, and tile boundaries before integration.

## Import rules

1. Keep source archive and its license/readme together during review.
2. Record exact source URL, creator, license, archive filename, and import date.
3. Preserve attribution where required by the actual license file.
4. Do not publish raw third-party asset archives as standalone downloads.
5. Keep upstream tilesheets unchanged; perform slicing, atlas mapping, and runtime palette variants in the renderer.
6. Standardize on top-down orthogonal perspective, nearest-neighbour sampling, and 16×16 base terrain unless a pack is intentionally isolated.
7. Check every pack's palette, outlines, and tile boundaries before mixing it with another pack.
