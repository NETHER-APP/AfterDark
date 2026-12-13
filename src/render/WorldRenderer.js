import { TILE_SIZE, CHUNK_SIZE, CHUNK_PIXELS } from "../world/WorldGenerator.js";

const ATLAS_FILE = "../../assets/textures/world-atlas.svg";
const CELL_SIZE = 640;
const CELL_STRIDE = 704;
const ATLAS_CELLS = {
  "grass-pine": [0, 0],
  "grass-meadow": [1, 0],
  "grass-wetland": [2, 0],
  "grass-highland": [0, 1],
  path: [1, 1],
  sand: [2, 1],
  mud: [0, 2],
  stone: [1, 2],
  water: [2, 2]
};

export class WorldRenderer {
  constructor(canvas, generator, onFrame = () => {}, onAssetsReady = () => {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.generator = generator;
    this.onFrame = onFrame;
    this.onAssetsReady = onAssetsReady;
    this.textures = new Map();
    this.chunkSurfaces = new Map();
    this.maxCachedSurfaces = 48;
    this.frame = 0;
    this.loadTextureAtlas();
  }

  loadTextureAtlas() {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      for (const [key, [column, row]] of Object.entries(ATLAS_CELLS)) {
        const texture = document.createElement("canvas");
        texture.width = CELL_SIZE;
        texture.height = CELL_SIZE;
        const textureContext = texture.getContext("2d");
        textureContext.imageSmoothingEnabled = false;
        textureContext.drawImage(
          image,
          column * CELL_STRIDE, row * CELL_STRIDE, CELL_SIZE, CELL_SIZE,
          0, 0, CELL_SIZE, CELL_SIZE
        );
        this.textures.set(key, this.ctx.createPattern(texture, "repeat"));
      }
      this.chunkSurfaces.clear();
      this.onAssetsReady();
    };
    image.onerror = () => console.warn("AFTERDARK texture atlas failed to load.");
    image.src = new URL(ATLAS_FILE, import.meta.url).href;
  }

  textureKey(tileType, biome) {
    if (tileType === 0) return "grass-" + (biome || "pine");
    return ["grass-pine", "path", "sand", "mud", "stone", "water"][tileType] || "grass-pine";
  }

  drawTile(tileX, tileY, tileCode, target = this.ctx) {
    const ctx = target;
    const biome = this.generator.biomeAt(tileX, tileY);
    const wx = tileX * TILE_SIZE, wy = tileY * TILE_SIZE;
    const pattern = this.textures.get(this.textureKey(tileCode, biome));
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(wx, wy, TILE_SIZE, TILE_SIZE);
    } else {
      ctx.fillStyle = tileCode === 5 ? "#294f53" : tileCode === 4 ? "#707b70" :
        tileCode === 3 ? "#46594d" : tileCode === 2 ? "#9b8a60" :
        tileCode === 1 ? "#71624a" : "#385840";
      ctx.fillRect(wx, wy, TILE_SIZE, TILE_SIZE);
    }
    const r = this.generator.random(tileX, tileY, 911);
    if (tileCode === 5 && r > 0.77 && (this.frame % 90) < 45) {
      ctx.fillStyle = "rgba(138,178,160,.55)";
      ctx.fillRect(wx + 3 + Math.floor(r * 7), wy + 4 + Math.floor(r * 5), 3, 1);
    }
  }

  shadow(x, y, width = 24) {
    this.ctx.fillStyle = "rgba(8,15,11,.34)";
    this.ctx.fillRect(x - width / 2, y + 4, width, 5);
  }

  drawTree(o) {
    const c = this.ctx, x = o.x, y = o.y;
    const pine = o.type === "pine", willow = o.type === "willow", birch = o.type === "birch";
    const dead = o.type === "deadTree", variant = this.generator.random(o.tx, o.ty, 411);
    this.shadow(x, y, 27);
    c.fillStyle = birch ? "#b7ad8c" : "#624631";
    c.fillRect(x - 3, y - 5, 7, 16);
    c.fillStyle = birch ? "#d2c6a0" : "#8c6844";
    c.fillRect(x - 1, y - 2, 3, 12);
    if (dead) {
      c.fillStyle = "#514638";
      c.fillRect(x - 2, y - 24, 4, 22);
      c.fillRect(x - 10, y - 19, 10, 3);
      c.fillRect(x - 10, y - 25, 3, 8);
      c.fillRect(x + 1, y - 15, 10, 3);
      c.fillRect(x + 8, y - 22, 3, 9);
      return;
    }
    if (pine) {
      c.fillStyle = variant < 0.5 ? "#203b2b" : "#263f2d";
      c.fillRect(x - 11, y - 15, 22, 8);
      c.fillStyle = variant < 0.5 ? "#2e5034" : "#345638";
      c.fillRect(x - 9, y - 22, 18, 9);
      c.fillStyle = "#3b613c";
      c.fillRect(x - 7, y - 29, 14, 9);
      c.fillStyle = "#4a7044";
      c.fillRect(x - 4, y - 35, 8, 8);
      c.fillStyle = "#73935a";
      c.fillRect(x - 5, y - 31, 3, 2);
    } else {
      const dark = willow ? "#294833" : birch ? "#4b7044" : "#315239";
      const light = willow ? "#456a45" : birch ? "#73904f" : variant < 0.5 ? "#456b43" : "#527749";
      c.fillStyle = dark;
      c.fillRect(x - 11, y - 19, 22, 13);
      c.fillRect(x - 16, y - 14, 13, 11);
      c.fillRect(x + 3, y - 15, 13, 12);
      c.fillStyle = light;
      c.fillRect(x - 12, y - 25, 24, 12);
      c.fillRect(x - 7, y - 30, 16, 9);
      c.fillStyle = "#8ca35b";
      c.fillRect(x - 8, y - 26, 5, 3);
      c.fillRect(x + 2, y - 30, 5, 3);
      if (willow) {
        c.fillStyle = "#476443";
        c.fillRect(x - 17, y - 7, 2, 12);
        c.fillRect(x + 14, y - 8, 2, 13);
      }
    }
  }

  drawObject(o) {
    const c = this.ctx, x = o.x, y = o.y;
    const v = this.generator.random(o.tx, o.ty, 402);
    if (["pine", "oak", "birch", "willow", "deadTree"].includes(o.type)) {
      this.drawTree(o);
    } else if (o.type === "bush") {
      this.shadow(x, y, 21);
      c.fillStyle = "#263f2d"; c.fillRect(x - 9, y - 3, 18, 8);
      c.fillStyle = "#34583a"; c.fillRect(x - 6, y - 8, 12, 8);
      c.fillStyle = v > 0.5 ? "#426b43" : "#3c6340";
      c.fillRect(x - 2, y - 11, 8, 6);
      c.fillStyle = "#789557"; c.fillRect(x - 3, y - 7, 3, 2);
      if (v > 0.35) { c.fillStyle = "#a64f42"; c.fillRect(x + 5, y - 2, 2, 2); }
    } else if (o.type === "rock") {
      this.shadow(x, y, 20);
      c.fillStyle = "#515c56"; c.fillRect(x - 8, y - 3, 16, 10);
      c.fillStyle = "#737c72"; c.fillRect(x - 5, y - 8, 11, 7);
      c.fillStyle = "#aeb4a6"; c.fillRect(x - 4, y - 5, 3, 2);
      c.fillStyle = "#414b46"; c.fillRect(x + 2, y + 1, 6, 3);
    } else if (o.type === "flower" || o.type === "grassTuft" || o.type === "fern") {
      c.fillStyle = "#78975a";
      c.fillRect(x - 4, y, 2, 4); c.fillRect(x - 1, y - 3, 2, 7); c.fillRect(x + 3, y - 1, 2, 5);
      if (o.type === "flower") { c.fillStyle = "#e0b76c"; c.fillRect(x - 2, y - 3, 4, 3); }
      if (o.type === "fern") { c.fillRect(x - 6, y - 3, 3, 2); c.fillRect(x + 4, y - 4, 3, 2); }
    } else if (o.type === "stump") {
      this.shadow(x, y, 16);
      c.fillStyle = "#654a35"; c.fillRect(x - 7, y - 2, 14, 7);
      c.fillStyle = "#a07a4c"; c.fillRect(x - 5, y - 6, 10, 5);
      c.fillStyle = "#c19a61"; c.fillRect(x - 2, y - 4, 4, 2);
    } else if (o.type === "mushroom") {
      c.fillStyle = "#d0bd98"; c.fillRect(x - 1, y - 1, 2, 5);
      c.fillStyle = "#a84f43"; c.fillRect(x - 4, y - 4, 8, 3);
      c.fillStyle = "#d18b65"; c.fillRect(x - 2, y - 5, 3, 2);
    } else if (o.type === "fallenLog") {
      this.shadow(x, y, 17);
      c.fillStyle = "#654a35"; c.fillRect(x - 8, y - 2, 16, 6);
      c.fillStyle = "#916a43"; c.fillRect(x - 6, y - 4, 12, 3);
      c.fillStyle = "#c19a61"; c.fillRect(x - 8, y - 1, 3, 4); c.fillRect(x + 5, y - 1, 3, 4);
    } else if (o.type === "cabin" || o.type === "abandonedCabin") {
      this.shadow(x, y, 42);
      c.fillStyle = "#49372d"; c.fillRect(x - 17, y - 10, 34, 23);
      c.fillStyle = "#302a28"; c.fillRect(x - 20, y - 17, 40, 13);
      c.fillStyle = "#654638"; c.fillRect(x - 12, y - 26, 24, 8);
      c.fillStyle = "#96744c"; c.fillRect(x - 14, y - 8, 28, 18);
      c.fillStyle = "#725337";
      for (let row = 0; row < 4; row++) c.fillRect(x - 13, y - 3 + row * 3, 26, 1);
      c.fillStyle = "#3c2d26"; c.fillRect(x - 4, y - 1, 8, 12);
      c.fillStyle = "#78928a"; c.fillRect(x + 7, y - 3, 5, 5);
    } else if (o.type === "campfire") {
      this.shadow(x, y, 21);
      c.fillStyle = "#6f5239"; c.fillRect(x - 7, y - 2, 14, 4);
      c.fillStyle = "#e7a34d"; c.fillRect(x - 2, y - 8, 4, 6);
      c.fillStyle = "#f4cf78"; c.fillRect(x - 1, y - 11, 2, 5);
    } else if (o.type === "ruins") {
      this.shadow(x, y, 41);
      c.fillStyle = "#555f58"; c.fillRect(x - 18, y - 12, 8, 22);
      c.fillStyle = "#858b7e"; c.fillRect(x - 20, y - 16, 12, 5);
      c.fillStyle = "#626b60"; c.fillRect(x + 10, y - 8, 8, 18);
      c.fillStyle = "#8e9385"; c.fillRect(x + 8, y - 12, 12, 5);
      c.fillStyle = "#737b6c"; c.fillRect(x - 10, y + 1, 20, 7);
    } else if (o.type === "supplyCache") {
      this.shadow(x, y, 19);
      c.fillStyle = "#55402d"; c.fillRect(x - 7, y - 4, 14, 9);
      c.fillStyle = "#9a7245"; c.fillRect(x - 6, y - 6, 12, 4);
      c.fillStyle = "#d1ac64"; c.fillRect(x - 2, y - 5, 4, 7);
    } else if (o.type === "cave") {
      this.shadow(x, y, 30);
      c.fillStyle = "#666d65"; c.fillRect(x - 14, y - 8, 28, 14);
      c.fillStyle = "#262b2a"; c.fillRect(x - 10, y - 5, 20, 12);
      c.fillStyle = "#111717"; c.fillRect(x - 7, y - 2, 14, 8);
    }
  }

  createChunkSurface(chunk) {
    const key = chunk.cx + "," + chunk.cy;
    const cached = this.chunkSurfaces.get(key);
    if (cached) {
      this.chunkSurfaces.delete(key);
      this.chunkSurfaces.set(key, cached);
      return cached;
    }

    const surface = typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(CHUNK_PIXELS, CHUNK_PIXELS)
      : document.createElement("canvas");
    surface.width = CHUNK_PIXELS;
    surface.height = CHUNK_PIXELS;
    const context = surface.getContext("2d", { alpha: false });
    context.imageSmoothingEnabled = false;
    const originX = chunk.cx * CHUNK_PIXELS;
    const originY = chunk.cy * CHUNK_PIXELS;
    context.setTransform(1, 0, 0, 1, -originX, -originY);
    for (let y = 0; y < CHUNK_SIZE; y++) {
      const worldY = chunk.cy * CHUNK_SIZE + y;
      const row = y * CHUNK_SIZE;
      for (let x = 0; x < CHUNK_SIZE; x++) {
        const worldX = chunk.cx * CHUNK_SIZE + x;
        this.drawTile(worldX, worldY, chunk.tiles[row + x], context);
      }
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    this.chunkSurfaces.set(key, surface);
    while (this.chunkSurfaces.size > this.maxCachedSurfaces) {
      this.chunkSurfaces.delete(this.chunkSurfaces.keys().next().value);
    }
    return surface;
  }

  render(camera, width, height, dpr = 1) {
    const ctx = this.ctx;
    if (!width || !height) return;
    this.frame++;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#17241b";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr * camera.zoom, 0, 0, dpr * camera.zoom,
      dpr * (width / 2 - camera.x * camera.zoom),
      dpr * (height / 2 - camera.y * camera.zoom));

    const halfW = width / (2 * camera.zoom), halfH = height / (2 * camera.zoom);
    const minTX = Math.floor((camera.x - halfW) / TILE_SIZE) - 2;
    const maxTX = Math.ceil((camera.x + halfW) / TILE_SIZE) + 2;
    const minTY = Math.floor((camera.y - halfH) / TILE_SIZE) - 2;
    const maxTY = Math.ceil((camera.y + halfH) / TILE_SIZE) + 2;
    const minCX = Math.floor(minTX / CHUNK_SIZE), maxCX = Math.floor(maxTX / CHUNK_SIZE);
    const minCY = Math.floor(minTY / CHUNK_SIZE), maxCY = Math.floor(maxTY / CHUNK_SIZE);
    const visible = [];
    for (let cy = minCY; cy <= maxCY; cy++) {
      for (let cx = minCX; cx <= maxCX; cx++) {
        const chunk = this.generator.getChunk(cx, cy);
        visible.push(chunk);
        const surface = this.createChunkSurface(chunk);
        ctx.drawImage(surface, cx * CHUNK_PIXELS, cy * CHUNK_PIXELS);
      }
    }

    const objects = [];
    for (const chunk of visible) for (const object of chunk.objects) {
      if (object.x > camera.x - halfW - 42 && object.x < camera.x + halfW + 42 &&
          object.y > camera.y - halfH - 42 && object.y < camera.y + halfH + 42) objects.push(object);
    }
    if (objects.length > 1) objects.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const object of objects) this.drawObject(object);
    ctx.textAlign = "center";
    ctx.font = "6px ui-monospace,monospace";
    for (const object of objects) {
      if (!object.extra || !object.extra.name) continue;
      const label = object.extra.name.toUpperCase();
      const labelWidth = ctx.measureText(label).width + 8;
      ctx.fillStyle = "rgba(13,22,16,.88)";
      ctx.fillRect(object.x - labelWidth / 2, object.y + 13, labelWidth, 10);
      ctx.fillStyle = "#dce8d2";
      ctx.fillText(label, object.x, object.y + 20);
    }
    ctx.fillStyle = "#d9e7bd";
    ctx.fillRect(-5, -5, 10, 1); ctx.fillRect(-5, 4, 10, 1);
    ctx.fillRect(-5, -4, 1, 8); ctx.fillRect(4, -4, 1, 8);
    ctx.fillStyle = "#f3df9c"; ctx.fillRect(-1, -1, 2, 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.onFrame(this.generator.getStatsAt(Math.floor(camera.x / TILE_SIZE), Math.floor(camera.y / TILE_SIZE)));
  }
}

export default WorldRenderer;
