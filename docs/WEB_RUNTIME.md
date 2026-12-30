# AFTERDARK Web Runtime

## Runtime boundaries

The HTML document is a shell. It contains no application JavaScript or embedded stylesheet. The game runs through ES modules:

- World generation is isolated from rendering and input.
- Rendering consumes world chunks and loads textures from assets/textures/.
- Player movement and touch controls are separate modules; the camera follows the player and reserves one-finger touch for the joystick while retaining pinch zoom.
- Fullscreen behavior is isolated from the renderer and camera.
- UI markup stays in index.html, while visual rules stay in styles/main.css.

Do not move game systems, image data, sprite sheets, or audio data back into index.html.

## World texture atlas

The first browser texture atlas is an original, project-authored SVG atlas in assets/textures/world-atlas.svg. It measures 2048×2048 and contains nine separate 640×640 seamless panels on a 3×3 grid. Each panel is separated by a 64-pixel gutter. The panel positions are 0, 704, and 1408 on each axis.

| Atlas cell | Texture |
|---|---|
| 1,1 | Pinewood grass |
| 2,1 | Meadow grass |
| 3,1 | Wetland grass |
| 1,2 | Highland grass |
| 2,2 | Dirt path |
| 3,2 | Sand |
| 1,3 | Mud |
| 2,3 | Stone |
| 3,3 | Water |

Each panel is 640×640, a multiple of the internal 128-pixel motif grid. This allows the texture to repeat without an obvious seam at each panel boundary. The larger panels reduce the small repeating-stamp effect. Surface variation remains low contrast and pixel-edged rather than applying blur.

The world simulation grid stays at 16×16 pixels per tile and 64×64 tiles per chunk. The texture atlas does not change world coordinates, collision dimensions, or biome calculations.

The renderer crops the atlas into reusable canvas patterns once at load time. If the atlas has not loaded yet, palette-based fallback colors keep the world visible. Each visible chunk is rasterized to a reusable surface on first view, with a bounded LRU cache; the underlying world tile size and deterministic generation remain unchanged.

## Fullscreen and landscape rules

1. manifest.webmanifest requests orientation landscape and display fullscreen for installed PWA launches.
2. In a normal browser tab, the runtime attempts requestFullscreen() on the first direct user gesture while the device is landscape; it then attempts screen.orientation.lock("landscape").
3. The menu retains a manual fullscreen toggle as a fallback.
4. The app cannot force browser fullscreen on page load without user activation; browsers intentionally restrict this. Installing the PWA is the route to launch directly in its declared fullscreen display mode.
4. A browser that rejects or does not implement the APIs shows a clear message; it must not be treated as a successful lock.
5. CSS uses dynamic viewport units and safe-area insets to keep the canvas and HUD inside the available display.
6. Portrait mode shows a rotate-device overlay rather than squeezing the game UI.

A normal website cannot guarantee silent forced fullscreen or automatic rotation on every browser. PWA installation and browser support determine the final behavior.

## Player and touch controls

The current preview includes a locally drawn pixel-art survivor with idle breathing, directional walking, footstep bob, jump arc, chopping wind-up/impact/recovery, and sword swing states. The joystick controls movement; action buttons trigger jump, chopping, and a non-graphic attack animation. Keyboard movement uses WASD or arrow keys, with Space to jump, E to chop, and F to attack. Chopping a nearby tree takes three hits and awards three wood when the backpack has room.

The HUD keeps health, stamina, biome, tile coordinates, and wood visible, with a five-slot quickbar and compact action controls. The inventory starts with 24 slots (expandable up to 48), stack limits, item weights, a 60 kg carry limit, tool/weapon/head equipment, consumables, item drop, sorting, quickbar assignment, and a small recipe list for torches, bandages, arrows and a camp kit. The local save uses a versioned IndexedDB database and stores seed, player position, health/stamina, inventory/equipment, partially harvested trees, and removed trees; localStorage is a fallback when IndexedDB is unavailable. World seed, camera recenter, zoom, and fullscreen controls are grouped in the menu.

## Offline behavior

The service worker precaches the app shell, gameplay modules, and texture atlas. The browser build persists the current player and inventory profile in IndexedDB. A future Android wrapper may use SQLite without changing world-generation coordinates or object IDs.

## Performance notes

- Device pixel ratio is capped at 2 to limit canvas memory use.
- The canvas uses nearest-neighbor rendering for deliberate pixel edges.
- Generated world chunks are bounded to 180 cached chunks.
- Terrain is rasterized once per chunk into a reusable 1024×1024 surface; camera movement reuses those surfaces instead of recalculating every visible tile each frame.
- Rendered chunk surfaces use a separate 48-entry LRU cache, keeping GPU/CPU canvas memory bounded while allowing nearby terrain to stay warm.
- Devices reporting six or fewer CPU threads, or memory at or below 4 GB, use a lower canvas pixel ratio and a 24 FPS render cadence; other devices are capped at 1.5× and 30 FPS.
- Player collision checks read cached chunk tile arrays and inspect only chunks near the player, avoiding repeated biome/noise sampling across a large neighborhood.
- Texture atlas image data is loaded once, cropped into nine reusable panels, then used as CanvasPattern objects.


## 2.5D terrain materials

The world remains top-down, but the renderer adds a restrained 2.5D surface treatment: pixel bevels under a consistent upper-left light direction, layered object shadows, and the existing Y-sorted object/player pass for foreground occlusion.

Terrain materials are project-authored and use four aligned atlases:
- Albedo: `world-atlas.svg`
- Tangent-space normal data: `world-normal.svg`
- Roughness: `world-roughness.svg`
- Ambient occlusion: `world-ao.svg`

The current Canvas 2D renderer blends these maps into the cached chunk surfaces. This is a lightweight PBR-style/baked-light approximation, not a full per-pixel real-time PBR shader. Maps are loaded once, chunk surfaces are invalidated after loading, and the existing 48-surface LRU limit remains in place. The world grid, collision, procedural placement, and gameplay coordinates are unchanged.
