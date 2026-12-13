# AFTERDARK Web Runtime

## Runtime boundaries

The HTML document is a shell. It contains no application JavaScript or embedded stylesheet. The game runs through ES modules:

- World generation is isolated from rendering and input.
- Rendering consumes world chunks and loads textures from assets/textures/.
- Camera controls do not own world-generation rules.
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
2. The fullscreen button calls requestFullscreen() only after a direct user gesture.
3. Once fullscreen succeeds, the app attempts screen.orientation.lock("landscape").
4. A browser that rejects or does not implement the APIs shows a clear message; it must not be treated as a successful lock.
5. CSS uses dynamic viewport units and safe-area insets to keep the canvas and HUD inside the available display.
6. Portrait mode shows a rotate-device overlay rather than squeezing the game UI.

A normal website cannot guarantee silent forced fullscreen or automatic rotation on every browser. PWA installation and browser support determine the final behavior.

## Offline behavior

The service worker precaches the app shell and texture atlas. Later game saves will use IndexedDB for the browser build. A future Android wrapper may use SQLite without changing world-generation coordinates or object IDs.

## Performance notes

- Device pixel ratio is capped at 2 to limit canvas memory use.
- The canvas uses nearest-neighbor rendering for deliberate pixel edges.
- Generated world chunks are bounded to 180 cached chunks.
- Terrain is rasterized once per chunk into a reusable 1024×1024 surface; camera movement reuses those surfaces instead of recalculating every visible tile each frame.
- Rendered chunk surfaces use a separate 48-entry LRU cache, keeping GPU/CPU canvas memory bounded while allowing nearby terrain to stay warm.
- Low-end devices (four or fewer CPU threads, or reported memory at or below 4 GB) use a lower canvas pixel ratio to reduce fill rate and memory pressure; higher-end devices are capped at 1.5×.
- Texture atlas image data is loaded once, cropped into nine reusable panels, then used as CanvasPattern objects.
