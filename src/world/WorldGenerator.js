export const TILE_SIZE = 16;
export const CHUNK_SIZE = 64;
export const CHUNK_PIXELS = TILE_SIZE * CHUNK_SIZE;
export const BIOMES = ["pine", "meadow", "wetland", "highland"];
export const TILE_CODES = { grass: 0, path: 1, sand: 2, mud: 3, stone: 4, water: 5 };
const REGION_SIZE = 112;
const LAKE_CELL = 128;
const STREAM_CELL = 160;
const POI_CELL = 128;

export class WorldGenerator {
  constructor(seed = "AFTERDARK-PINEWOOD-001") {
    this.seed = String(seed);
    this.seedHash = this.hashString(this.seed);
    this.cache = new Map();
  }

  hashString(value) {
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) {
      h ^= value.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  hash2(x, y, salt = 0) {
    let h = this.seedHash ^ Math.imul(x | 0, 0x1f1f1f1f) ^
      Math.imul(y | 0, 0x5f356495) ^ salt;
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15;
    h = Math.imul(h, 0x846ca68b);
    h ^= h >>> 16;
    return h >>> 0;
  }

  random(x, y, salt = 0) {
    return this.hash2(x, y, salt) / 4294967296;
  }

  smooth(t) { return t * t * (3 - 2 * t); }
  lerp(a, b, t) { return a + (b - a) * t; }
  floorDiv(n, d) { return Math.floor(n / d); }
  positiveMod(n, d) { return ((n % d) + d) % d; }

  noise(x, y, salt) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = this.smooth(x - ix), fy = this.smooth(y - iy);
    const a = this.random(ix, iy, salt);
    const b = this.random(ix + 1, iy, salt);
    const c = this.random(ix, iy + 1, salt);
    const d = this.random(ix + 1, iy + 1, salt);
    return this.lerp(this.lerp(a, b, fx), this.lerp(c, d, fx), fy);
  }

  regionFor(x, y) {
    const cx = this.floorDiv(x, REGION_SIZE);
    const cy = this.floorDiv(y, REGION_SIZE);
    let best = null, bestDistance = Infinity;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const gx = cx + ox, gy = cy + oy;
        const jx = (this.random(gx, gy, 11) - 0.5) * REGION_SIZE * 0.34;
        const jy = (this.random(gx, gy, 12) - 0.5) * REGION_SIZE * 0.34;
        const px = gx === 0 && gy === 0 ? 0 : gx * REGION_SIZE + REGION_SIZE * 0.5 + jx;
        const py = gx === 0 && gy === 0 ? 0 : gy * REGION_SIZE + REGION_SIZE * 0.5 + jy;
        const dx = x - px, dy = y - py, distance = dx * dx + dy * dy;
        if (distance < bestDistance) {
          bestDistance = distance;
          let biome = "pine";
          if (gx !== 0 || gy !== 0) {
            const r = this.random(gx, gy, 19);
            biome = r < 0.42 ? "pine" : r < 0.68 ? "meadow" : r < 0.86 ? "wetland" : "highland";
          }
          best = { biome, cx: gx, cy: gy };
        }
      }
    }
    return best;
  }

  biomeAt(x, y) { return this.regionFor(x, y).biome; }
  startClear(x, y) { return Math.hypot(x, y) < 14; }

  lakeInfo(x, y) {
    const cx = this.floorDiv(x, LAKE_CELL), cy = this.floorDiv(y, LAKE_CELL);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = cx + ox, gy = cy + oy;
      if (this.random(gx, gy, 71) > 0.20) continue;
      const lx = gx * LAKE_CELL + LAKE_CELL * 0.5 + (this.random(gx, gy, 72) - 0.5) * 50;
      const ly = gy * LAKE_CELL + LAKE_CELL * 0.5 + (this.random(gx, gy, 73) - 0.5) * 50;
      const rx = 9 + this.random(gx, gy, 74) * 9;
      const ry = 7 + this.random(gx, gy, 75) * 8;
      const rotation = (this.random(gx, gy, 76) - 0.5) * 0.8;
      const dx = x - lx, dy = y - ly, c = Math.cos(rotation), s = Math.sin(rotation);
      const u = (dx * c - dy * s) / rx, v = (dx * s + dy * c) / ry;
      const edge = Math.sqrt(u * u + v * v);
      if (edge < 1.05) return edge < 0.88 ? "water" : "sand";
    }
    return null;
  }

  segmentDistance(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  streamInfo(x, y) {
    const cx = this.floorDiv(x, STREAM_CELL), cy = this.floorDiv(y, STREAM_CELL);
    let bank = false, water = false;
    const node = (gx, gy) => ({
      x: gx * STREAM_CELL + STREAM_CELL / 2 + (this.random(gx, gy, 611) - 0.5) * 34,
      y: gy * STREAM_CELL + STREAM_CELL / 2 + (this.random(gx, gy, 612) - 0.5) * 34
    });
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = cx + ox, gy = cy + oy, a = node(gx, gy);
      const edges = [
        { enabled: this.random(gx, gy, 613) < 0.24, b: node(gx + 1, gy) },
        { enabled: this.random(gx, gy, 614) < 0.20, b: node(gx, gy + 1) }
      ];
      for (const edge of edges) {
        if (!edge.enabled) continue;
        const distance = this.segmentDistance(x, y, a.x, a.y, edge.b.x, edge.b.y);
        if (distance < 1.35) water = true;
        else if (distance < 3.7) bank = true;
      }
    }
    return water ? "water" : bank ? "sand" : null;
  }

  environmentAt(x, y) {
    const elevation = this.noise(x * 0.009, y * 0.009, 41) * 0.62 +
      this.noise(x * 0.027, y * 0.027, 42) * 0.28 +
      this.noise(x * 0.071, y * 0.071, 43) * 0.10;
    const moisture = this.noise(x * 0.014 + 37, y * 0.014 - 19, 44) * 0.65 +
      this.noise(x * 0.043, y * 0.043, 45) * 0.35;
    const roughness = this.noise(x * 0.038, y * 0.038, 46);
    return { elevation, moisture, roughness };
  }

  terrainAt(x, y) {
    if (this.startClear(x, y)) return "grass";
    const lake = this.lakeInfo(x, y);
    if (lake) return lake;
    const stream = this.streamInfo(x, y);
    if (stream) return stream;
    const biome = this.biomeAt(x, y), env = this.environmentAt(x, y);
    if (biome === "wetland") {
      if (env.moisture > 0.49 || env.elevation < 0.34) return "mud";
      if (env.roughness > 0.77 && env.moisture < 0.30) return "stone";
      return "grass";
    }
    if (biome === "highland") {
      if (env.elevation > 0.48 || env.roughness > 0.57) return "stone";
      if (env.elevation > 0.40) return "path";
      return "grass";
    }
    if (biome === "meadow" && env.moisture < 0.22 && env.elevation > 0.58) return "sand";
    if (Math.abs(y - (8 + Math.sin(x * 0.035) * 3)) < 1.15 && Math.abs(x) < 95) return "path";
    const trail = this.noise(x * 0.012, y * 0.012, 47);
    const detail = this.noise(x * 0.045, y * 0.045, 48);
    return trail > 0.79 && detail > 0.60 ? "path" : "grass";
  }

  reservedPoiArea(x, y) {
    if (this.startClear(x, y)) return true;
    const cx = this.floorDiv(x, POI_CELL), cy = this.floorDiv(y, POI_CELL);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = cx + ox, gy = cy + oy;
      if (this.random(gx, gy, 301) > 0.28) continue;
      const px = gx * POI_CELL + POI_CELL / 2 + (this.random(gx, gy, 302) - 0.5) * 38;
      const py = gy * POI_CELL + POI_CELL / 2 + (this.random(gx, gy, 303) - 0.5) * 38;
      if (Math.hypot(x - px, y - py) < 18) return true;
    }
    return false;
  }

  makeObject(x, y, biome, type, extra = {}) {
    return {
      id: this.seedHash.toString(16) + ":" + type + ":" + x + ":" + y,
      tx: x, ty: y, x: x * TILE_SIZE + TILE_SIZE / 2,
      y: y * TILE_SIZE + TILE_SIZE / 2, biome, type, extra
    };
  }

  placePoi(gx, gy) {
    let x = gx * POI_CELL + POI_CELL / 2 + (this.random(gx, gy, 302) - 0.5) * 38;
    let y = gy * POI_CELL + POI_CELL / 2 + (this.random(gx, gy, 303) - 0.5) * 38;
    const offsets = [[0,0],[6,0],[-6,0],[0,6],[0,-6],[9,5],[-9,5],[5,-9],[-5,-9]];
    for (const offset of offsets) {
      const tx = Math.floor(x + offset[0]), ty = Math.floor(y + offset[1]);
      const ground = this.terrainAt(tx, ty);
      if (ground !== "water" && ground !== "sand" && ground !== "stone") {
        x = tx; y = ty; break;
      }
    }
    const kind = this.random(gx, gy, 304);
    const type = kind < 0.36 ? "ruins" : kind < 0.62 ? "abandonedCabin" : kind < 0.82 ? "supplyCache" : "cave";
    const name = type === "ruins" ? "Overgrown Ruins" :
      type === "cave" ? "Cave Entrance" :
      type === "supplyCache" ? "Abandoned Cache" : "Abandoned Cabin";
    return this.makeObject(x, y, this.biomeAt(x, y), type, { name });
  }

  getChunk(cx, cy) {
    const key = cx + "," + cy;
    if (this.cache.has(key)) return this.cache.get(key);
    const tiles = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const objects = [];
    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = cx * CHUNK_SIZE + lx, y = cy * CHUNK_SIZE + ly;
        tiles[ly * CHUNK_SIZE + lx] = TILE_CODES[this.terrainAt(x, y)] ?? 0;
      }
    }

    // Lightweight decorative instances are separate from gameplay objects.
    // Their global-tile hashes make placement stable across reloads and chunk edges.
    const details = [];
    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const tx = cx * CHUNK_SIZE + lx, ty = cy * CHUNK_SIZE + ly;
        const tile = tiles[ly * CHUNK_SIZE + lx];
        const biome = this.biomeAt(tx, ty);
        const roll = this.random(tx, ty, 1201);
        const variant = this.random(tx, ty, 1202);
        const offsetX = 2 + this.random(tx, ty, 1203) * 12;
        const offsetY = 2 + this.random(tx, ty, 1204) * 12;
        let chance = tile === TILE_CODES.grass ? 0.17 :
          tile === TILE_CODES.mud ? 0.19 :
          tile === TILE_CODES.sand ? 0.075 :
          tile === TILE_CODES.stone ? 0.10 : 0;
        if (biome === "wetland" && tile === TILE_CODES.grass) chance += 0.035;
        if (roll >= chance) continue;
        let type;
        if (tile === TILE_CODES.water) continue;
        if (tile === TILE_CODES.grass) {
          type = biome === "wetland"
            ? (variant < 0.48 ? "reed" : variant < 0.76 ? "moss" : "leaf")
            : biome === "meadow"
              ? (variant < 0.42 ? "grass" : variant < 0.78 ? "flower" : "leaf")
              : (variant < 0.48 ? "grass" : variant < 0.72 ? "moss" : "twig");
        } else if (tile === TILE_CODES.mud) {
          type = variant < 0.58 ? "moss" : "reed";
        } else if (tile === TILE_CODES.sand) {
          type = "pebble";
        } else {
          type = variant < 0.7 ? "pebble" : "moss";
        }
        details.push({
          type,
          x: tx * TILE_SIZE + offsetX,
          y: ty * TILE_SIZE + offsetY,
          variant: Math.floor(this.random(tx, ty, 1205) * 3),
          scale: 0.75 + this.random(tx, ty, 1206) * 0.5
        });
      }
    }

    const minGX = this.floorDiv(cx * CHUNK_SIZE - 8, 4);
    const maxGX = this.floorDiv((cx + 1) * CHUNK_SIZE + 8, 4);
    const minGY = this.floorDiv(cy * CHUNK_SIZE - 8, 4);
    const maxGY = this.floorDiv((cy + 1) * CHUNK_SIZE + 8, 4);
    for (let gy = minGY; gy <= maxGY; gy++) for (let gx = minGX; gx <= maxGX; gx++) {
      const x = gx * 4 + 2, y = gy * 4 + 2;
      if (this.floorDiv(x, CHUNK_SIZE) !== cx || this.floorDiv(y, CHUNK_SIZE) !== cy) continue;
      if (this.reservedPoiArea(x, y)) continue;
      const biome = this.biomeAt(x, y), ground = this.terrainAt(x, y);
      const rockyHighland = biome === "highland" && ground === "stone";
      if (ground !== "grass" && ground !== "mud" && !rockyHighland) continue;
      const env = this.environmentAt(x, y);
      const densityBase = rockyHighland ? 0.24 : biome === "pine" ? 0.27 : biome === "wetland" ? 0.17 : biome === "highland" ? 0.10 : 0.11;
      const density = densityBase * (0.72 + env.moisture * 0.55) * (ground === "mud" ? 0.72 : 1);
      const roll = this.random(gx, gy, 201);
      if (roll < density) {
        const kind = this.random(gx, gy, 202);
        let type;
        if (rockyHighland) type = kind < 0.34 ? "ironVein" : kind < 0.46 ? "coalDeposit" : kind < 0.51 ? "goldVein" : "rock";
        else if (biome === "highland") type = kind < 0.42 ? "pine" : kind < 0.72 ? "sheep" : "deadTree";
        else if (biome === "wetland") type = kind < 0.22 ? "fiberPlant" : kind < 0.42 ? "berryBush" : kind < 0.56 ? "bush" : kind < 0.70 ? "stump" : kind < 0.86 ? "willow" : "deadTree";
        else if (biome === "meadow") type = kind < 0.18 ? "fiberPlant" : kind < 0.38 ? "appleTree" : kind < 0.50 ? "oak" : kind < 0.60 ? "birch" : kind < 0.70 ? "cow" : kind < 0.79 ? "sheep" : kind < 0.87 ? "pig" : "bush";
        else type = kind < 0.16 ? "fiberPlant" : kind < 0.36 ? "pine" : kind < 0.53 ? "oak" : kind < 0.65 ? "berryBush" : kind < 0.73 ? "pig" : kind < 0.90 ? "bush" : "deadTree";
        objects.push(this.makeObject(x, y, biome, type));
      } else if (!rockyHighland && roll < density + 0.075) {
        const detail = this.random(gx, gy, 203);
        const type = ground === "mud" && detail < 0.38 ? "fern" :
          detail < 0.24 ? "flower" : detail < 0.48 ? "grassTuft" :
          detail < 0.67 ? "mushroom" : detail < 0.83 ? "fallenLog" : "fern";
        objects.push(this.makeObject(x, y, biome, type));
      }
    }

    const fixed = [
      { x: -7, y: -7, type: "cabin", name: "Pinewood Shelter" },
      { x: 2, y: -2, type: "trader", name: "Mira · Penjelajah" },
      { x: 7, y: 6, type: "campfire", name: "Starting Camp" }
    ];
    for (const poi of fixed) {
      if (this.floorDiv(poi.x, CHUNK_SIZE) === cx && this.floorDiv(poi.y, CHUNK_SIZE) === cy) {
        objects.push(this.makeObject(poi.x, poi.y, "pine", poi.type, { name: poi.name }));
      }
    }

    const pMinX = this.floorDiv(cx * CHUNK_SIZE, POI_CELL) - 1;
    const pMaxX = this.floorDiv((cx + 1) * CHUNK_SIZE, POI_CELL) + 1;
    const pMinY = this.floorDiv(cy * CHUNK_SIZE, POI_CELL) - 1;
    const pMaxY = this.floorDiv((cy + 1) * CHUNK_SIZE, POI_CELL) + 1;
    for (let gy = pMinY; gy <= pMaxY; gy++) for (let gx = pMinX; gx <= pMaxX; gx++) {
      if (this.random(gx, gy, 301) > 0.28) continue;
      const poi = this.placePoi(gx, gy);
      if (this.floorDiv(poi.tx, CHUNK_SIZE) === cx && this.floorDiv(poi.ty, CHUNK_SIZE) === cy) objects.push(poi);
    }

    objects.sort((a, b) => a.y - b.y || a.x - b.x);
    const chunk = { cx, cy, tiles, objects, details };
    this.cache.set(key, chunk);
    if (this.cache.size > 180) this.cache.delete(this.cache.keys().next().value);
    return chunk;
  }

  getStatsAt(tileX, tileY) {
    return {
      tileX, tileY,
      chunkX: this.floorDiv(tileX, CHUNK_SIZE),
      chunkY: this.floorDiv(tileY, CHUNK_SIZE),
      localX: this.positiveMod(tileX, CHUNK_SIZE),
      localY: this.positiveMod(tileY, CHUNK_SIZE),
      biome: this.biomeAt(tileX, tileY)
    };
  }

  clearCache() { this.cache.clear(); }
}

export default WorldGenerator;
