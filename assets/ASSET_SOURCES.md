# AFTERDARK — World Asset Register

This register tracks asset provenance and license checks. It separates approved upstream packs from the files actually included in the repository.

## Original textures currently included

The browser build uses an original, project-authored SVG atlas at assets/textures/world-atlas.svg. It measures 2048×2048 and contains nine 640×640 seamless panels in a 3×3 grid. Panels are placed at offsets 0, 704, and 1408 on each axis, leaving a 64-pixel gutter between cells.

The nine panels are pinewood grass, meadow grass, wetland grass, highland grass, dirt path, sand, mud, stone, and water. Their internal motif grid is 128 pixels, so each 640-pixel panel is an exact multiple of the motif grid and repeats without a seam. The artwork is original to this project and is not copied from a third-party pack.

The original canvas-drawn trees, rocks, cabins, campfire, ruins, cave, and small props remain separate renderer assets for now.

## Original PBR-style material maps

The terrain renderer now includes project-authored, aligned material atlases:
- `world-normal.svg` — stylized tangent-space normal data for surface variation.
- `world-roughness.svg` — per-material roughness values (water is smoother than soil and stone).
- `world-ao.svg` — low-contrast ambient-occlusion shading.

All three use the same 2048×2048 layout, 640×640 panels, and 704-pixel cell stride as the albedo atlas. The current Canvas 2D renderer blends these maps into cached chunk surfaces as a lightweight PBR-style approximation; they are not yet consumed by a full real-time shader.

## Selected external asset foundation — not yet imported

### Mini Meadow — myobln

- Source: https://myobln.itch.io/game-assets
- Format: 16×16 PNG tiles and composite sheets.
- Contents: 75 tiles; seamless grass, dirt, sand and stone; four water frames; autotile edges; ten small props; manifest and example map.
- License: CC0-1.0.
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
