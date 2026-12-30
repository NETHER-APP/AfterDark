import { TILE_SIZE, CHUNK_SIZE, CHUNK_PIXELS } from "../world/WorldGenerator.js";

const ATLAS_FILE = "../../assets/textures/world-atlas.svg";
const MATERIAL_ATLASES = {
  normal: "../../assets/textures/world-normal.svg",
  roughness: "../../assets/textures/world-roughness.svg",
  ao: "../../assets/textures/world-ao.svg"
};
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
    this.materialMaps = new Map();
    this.assetsReady = false;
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
      this.loadMaterialAtlases();
    };
    image.onerror = () => console.warn("AFTERDARK texture atlas failed to load.");
    image.src = new URL(ATLAS_FILE, import.meta.url).href;
  }

  loadMaterialAtlases() {
    const entries = Object.entries(MATERIAL_ATLASES);
    Promise.all(entries.map(([kind, source]) => new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve([kind, image]);
      image.onerror = () => {
        console.warn("AFTERDARK " + kind + " material map failed to load.");
        resolve([kind, null]);
      };
      image.src = new URL(source, import.meta.url).href;
    }))).then((loaded) => {
      for (const [kind, image] of loaded) {
        if (!image) continue;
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
          const maps = this.materialMaps.get(key) || {};
          maps[kind] = this.ctx.createPattern(texture, "repeat");
          this.materialMaps.set(key, maps);
        }
      }
      this.chunkSurfaces.clear();
      if (!this.assetsReady) {
        this.assetsReady = true;
        this.onAssetsReady();
      }
    });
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

    // Material maps are blended once into the cached chunk surface.
    // This is a low-cost PBR-style approximation for the Canvas 2D renderer.
    const materialKey = this.textureKey(tileCode, biome);
    const maps = this.materialMaps.get(materialKey);
    if (maps) {
      ctx.save();
      if (maps.normal) {
        ctx.globalAlpha = 0.13;
        ctx.globalCompositeOperation = "soft-light";
        ctx.fillStyle = maps.normal;
        ctx.fillRect(wx, wy, TILE_SIZE, TILE_SIZE);
      }
      if (maps.roughness) {
        ctx.globalAlpha = tileCode === 5 ? 0.10 : 0.055;
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = maps.roughness;
        ctx.fillRect(wx, wy, TILE_SIZE, TILE_SIZE);
      }
      if (maps.ao) {
        ctx.globalAlpha = 0.12;
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = maps.ao;
        ctx.fillRect(wx, wy, TILE_SIZE, TILE_SIZE);
      }
      ctx.restore();
    }

    // Deterministic micro-details are painted into the cached chunk surface.
    // Global tile coordinates keep the pattern stable across chunk boundaries.
    const detail = this.generator.random(tileX, tileY, 911);
    const variant = this.generator.random(tileX, tileY, 912);
    const accent = this.generator.random(tileX, tileY, 913);
    const px = 1 + Math.floor(detail * 11);
    const py = 1 + Math.floor(variant * 11);

    if (tileCode === 0) {
      const palette = biome === "wetland"
        ? ["#52765a", "#78936a", "#385c4c"]
        : biome === "highland"
          ? ["#87906b", "#b0a47a", "#596b54"]
          : biome === "meadow"
            ? ["#729653", "#a1ad68", "#496b43"]
            : ["#557b4b", "#8da45c", "#34583d"];
      ctx.fillStyle = palette[0];
      ctx.fillRect(wx + px, wy + py, 2, 1);
      ctx.fillStyle = palette[1];
      ctx.fillRect(wx + ((px + 6) % 13), wy + ((py + 4) % 13), 1, 2);
      if (detail > 0.72) {
        ctx.fillStyle = palette[2];
        ctx.fillRect(wx + ((px + 3) % 14), wy + ((py + 7) % 14), 2, 1);
      }
      if (biome === "meadow" && accent > 0.91) {
        ctx.fillStyle = accent > 0.965 ? "#d6bd79" : "#c6a4a0";
        ctx.fillRect(wx + px, wy + py - 1, 1, 1);
        ctx.fillStyle = "#78965a";
        ctx.fillRect(wx + px, wy + py, 1, 2);
      }
      if (biome === "wetland" && accent > 0.84) {
        ctx.fillStyle = "rgba(34,61,49,.34)";
        ctx.fillRect(wx + ((px + 5) % 14), wy + ((py + 2) % 14), 2, 2);
      }
    } else if (tileCode === 1 || tileCode === 2 || tileCode === 3) {
      const base = tileCode === 1 ? "#a28b65" : tileCode === 2 ? "#d0bd8b" : "#71806a";
      const shade = tileCode === 1 ? "#514a3c" : tileCode === 2 ? "#a28f65" : "#3d594b";
      ctx.fillStyle = base;
      ctx.fillRect(wx + px, wy + py, 2, 1);
      ctx.fillRect(wx + ((px + 7) % 14), wy + ((py + 5) % 14), 1, 1);
      if (detail > 0.52) {
        ctx.fillStyle = shade;
        ctx.fillRect(wx + ((px + 3) % 14), wy + ((py + 8) % 14), 1, 2);
      }
      if (tileCode === 2 && accent > 0.78) {
        ctx.fillStyle = "#e4d4a4";
        ctx.fillRect(wx + ((px + 2) % 14), wy + ((py + 3) % 14), 2, 1);
      }
      if (tileCode === 3 && accent > 0.72) {
        ctx.fillStyle = "rgba(35,55,43,.35)";
        ctx.fillRect(wx + ((px + 4) % 13), wy + ((py + 6) % 13), 2, 2);
      }
    } else if (tileCode === 4) {
      ctx.fillStyle = "#aeb7a8";
      ctx.fillRect(wx + px, wy + py, 2, 1);
      ctx.fillStyle = "#4a554f";
      ctx.fillRect(wx + ((px + 5) % 13), wy + ((py + 6) % 13), 2, 1);
      if (detail > 0.45) {
        ctx.fillStyle = "#626d65";
        ctx.fillRect(wx + ((px + 2) % 13), wy + ((py + 3) % 13), 1, 3);
      }
      if (accent > 0.78) {
        ctx.fillStyle = "#c2c6b8";
        ctx.fillRect(wx + ((px + 8) % 13), wy + ((py + 1) % 13), 2, 1);
      }
    } else if (tileCode === 5 && detail > 0.38) {
      ctx.fillStyle = "rgba(151,190,174,.58)";
      ctx.fillRect(wx + px, wy + py, 3, 1);
      ctx.fillStyle = "rgba(27,66,67,.42)";
      ctx.fillRect(wx + ((px + 5) % 13), wy + ((py + 7) % 13), 2, 1);
    }

    // Pixel bevels create a restrained raised-surface cue under top-left light.
    const relief = this.generator.random(tileX, tileY, 914);
    if (tileCode !== 5) {
      ctx.fillStyle = "rgba(235,239,205," + (0.055 + relief * 0.045) + ")";
      ctx.fillRect(wx, wy, TILE_SIZE, 1);
      ctx.fillStyle = "rgba(9,17,13," + (0.09 + relief * 0.055) + ")";
      ctx.fillRect(wx, wy + TILE_SIZE - 1, TILE_SIZE, 1);
      if (tileCode === 4 && relief > 0.52) {
        ctx.fillStyle = "rgba(231,235,218,.12)";
        ctx.fillRect(wx + 1, wy + 1, TILE_SIZE - 2, 1);
      }
    } else {
      ctx.fillStyle = "rgba(179,218,210,.08)";
      ctx.fillRect(wx, wy, TILE_SIZE, 1);
    }
  }

  shadow(x, y, width = 24) {
    const c = this.ctx;
    c.fillStyle = "rgba(5,12,8,.20)";
    c.beginPath();
    c.ellipse(x + 3, y + 7, width * 0.52, 4.2, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(5,12,8,.18)";
    c.fillRect(x - width * 0.34 + 3, y + 5, width * 0.68, 3);
  }

  castTreeShadow(x, y, scale = 1) {
    const c = this.ctx;
    c.save();
    c.translate(Math.round(x + 10 * scale), Math.round(y + 8 * scale));
    c.rotate(0.16);
    const edge = c.createRadialGradient(0, 0, 2, 0, 0, 27 * scale);
    edge.addColorStop(0, "rgba(4,10,7,.28)");
    edge.addColorStop(0.58, "rgba(4,10,7,.17)");
    edge.addColorStop(1, "rgba(4,10,7,0)");
    c.fillStyle = edge;
    c.beginPath();
    c.ellipse(0, 0, 27 * scale, 8 * scale, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(4,10,7,.10)";
    c.fillRect(-15 * scale, -2 * scale, 28 * scale, 4 * scale);
    c.restore();
  }

  drawTree(o) {
    const c = this.ctx, x = o.x, y = o.y;
    const pine = o.type === "pine", willow = o.type === "willow", birch = o.type === "birch", apple = o.type === "appleTree";
    const dead = o.type === "deadTree", variant = this.generator.random(o.tx, o.ty, 411);
    this.castTreeShadow(x, y, dead ? 0.68 : 1);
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
      if (apple) {
        c.fillStyle = "#c65c43";
        c.fillRect(x - 8, y - 22, 3, 3); c.fillRect(x + 5, y - 17, 3, 3);
        c.fillRect(x - 1, y - 29, 3, 3);
        c.fillStyle = "#e3a45d"; c.fillRect(x - 7, y - 22, 1, 1);
      }
      if (willow) {
        c.fillStyle = "#476443";
        c.fillRect(x - 17, y - 7, 2, 12);
        c.fillRect(x + 14, y - 8, 2, 13);
      }
    }
  }

  drawWildlife(o) {
    const c = this.ctx;
    const state = o.wildlife || { heading: 0, speed: 0, mode: "graze", gait: this.frame * 0.12, animTime: this.frame * 0.04 };
    const x = o.x, y = o.y;
    const moving = state.speed > 5;
    const running = state.speed > 38;
    const gait = Math.sin(state.gait || 0);
    const counterGait = Math.sin((state.gait || 0) + Math.PI);
    const bob = moving ? Math.abs(Math.sin((state.gait || 0) * 2)) * (running ? 1.6 : 0.7) : Math.sin((state.animTime || 0) * 2.2) * 0.45;
    const headDip = state.mode === "graze" ? Math.sin((state.animTime || 0) * 2.7) * 1.5 : 0;
    this.shadow(x, y, o.type === "cow" ? 24 : 20);
    c.save();
    c.translate(Math.round(x), Math.round(y - bob));
    c.rotate(state.heading || 0);
    c.translate(0, running ? -1 : 0);

    const legColor = o.type === "cow" ? "#57483a" : o.type === "sheep" ? "#6b5548" : "#75483e";
    const legSwing = moving ? (running ? 3.5 : 2) : Math.sin((state.animTime || 0) * 1.5) * 0.35;
    c.fillStyle = legColor;
    c.fillRect(-7, 1 + legSwing * gait, 3, 6);
    c.fillRect(5, 1 + legSwing * counterGait, 3, 6);
    c.fillRect(-5, 1 - legSwing * counterGait, 3, 6);
    c.fillRect(7, 1 - legSwing * gait, 3, 6);

    if (o.type === "cow") {
      c.fillStyle = "#e8e0c9";
      c.fillRect(-10, -8, 19, 11);
      c.fillRect(-7, -10, 12, 3);
      c.fillStyle = "#4b4037";
      c.fillRect(-6, -8, 5, 5); c.fillRect(2, -3, 5, 4);
      c.fillStyle = "#d7c6a6";
      c.fillRect(6, -10 + headDip, 8, 8);
      c.fillRect(10, -7 + headDip, 5, 5);
      c.fillStyle = "#8c765e";
      c.fillRect(7, -13 + headDip, 2, 3); c.fillRect(12, -13 + headDip, 2, 3);
      c.fillStyle = "#302a26";
      c.fillRect(12, -7 + headDip, 1, 1);
      c.fillStyle = "#b98e75";
      c.fillRect(13, -4 + headDip, 3, 2);
      c.fillStyle = "#6b4938";
      c.fillRect(-12, -5, 3, 2);
      c.fillRect(-14, -3 + Math.round(Math.sin((state.animTime || 0) * 5) * 1), 2, 5);
    } else if (o.type === "sheep") {
      c.fillStyle = "#d8d0bd";
      c.fillRect(-10, -8, 18, 11);
      c.fillRect(-8, -11, 5, 5); c.fillRect(-2, -12, 6, 5);
      c.fillRect(4, -10, 5, 6); c.fillRect(-9, -3, 16, 4);
      c.fillStyle = "#6c5142";
      c.fillRect(6, -8 + headDip, 7, 8);
      c.fillRect(11, -6 + headDip, 4, 4);
      c.fillStyle = "#b58a76";
      c.fillRect(7, -11 + headDip, 3, 3);
      c.fillStyle = "#282522";
      c.fillRect(12, -7 + headDip, 1, 1);
      c.fillStyle = "#7b5c49";
      c.fillRect(8, -11, 2, 2);
    } else {
      c.fillStyle = "#a96452";
      c.fillRect(-10, -7, 19, 10);
      c.fillRect(-8, -9, 14, 3);
      c.fillStyle = "#c17a66";
      c.fillRect(6, -9 + headDip, 8, 7);
      c.fillRect(11, -6 + headDip, 5, 4);
      c.fillStyle = "#7c4d43";
      c.fillRect(7, -12 + headDip, 3, 4);
      c.fillRect(12, -12 + headDip, 3, 4);
      c.fillStyle = "#302522";
      c.fillRect(12, -7 + headDip, 1, 1);
      c.fillStyle = "#d18a78";
      c.fillRect(14, -4 + headDip, 3, 2);
      c.fillStyle = "#6c4339";
      c.fillRect(-12, -4, 3, 2);
      c.fillRect(-14, -3 + Math.round(Math.sin((state.animTime || 0) * 6) * 1), 2, 4);
    }

    if (state.mode === "alert" || state.mode === "defend" || state.mode === "charge") {
      c.fillStyle = "#e5c36e";
      c.fillRect(2, -15, 2, 2);
    }
    if (running) {
      c.fillStyle = "rgba(190,168,126,.65)";
      c.fillRect(-13, 7, 2, 2);
      c.fillRect(-17, 5, 2, 2);
    }
    c.restore();
  }

  drawShelter(o) {
    const c = this.ctx, x = Math.round(o.x), y = Math.round(o.y);
    const level = Math.max(0, this.shelterLevel || 0);
    const condition = Math.max(0, Math.min(100, this.shelterCondition ?? 100));
    const expansion = Math.max(0, Math.min(2, this.shelterExpansion || 0));
    const facilities = this.shelterFacilities || {};
    const abandoned = o.type === "abandonedCabin";
    const roofTone = abandoned ? "#343b34" : level >= 2 ? "#344d3d" : "#49392d";
    const wallTone = abandoned ? "#665b48" : "#9a7048";
    const wallLight = abandoned ? "#81735a" : "#c0925c";

    // Ground footprint, foundation stones and a readable front porch.
    c.fillStyle = "rgba(5,11,7,.28)";
    c.fillRect(x - 34 - expansion * 3, y + 12, 68 + expansion * 6, 8);
    c.fillStyle = "#4d5144";
    c.fillRect(x - 20, y + 7, 40, 6);
    c.fillStyle = "#777968";
    for (let i = 0; i < 5; i++) c.fillRect(x - 18 + i * 9, y + 8, 6, 3);

    // Main timber walls with individual logs and corner posts.
    c.fillStyle = "#302a23"; c.fillRect(x - 19, y - 13, 38, 27);
    c.fillStyle = wallTone; c.fillRect(x - 17, y - 12, 34, 24);
    c.fillStyle = wallLight;
    for (let row = 0; row < 6; row++) {
      const yy = y - 10 + row * 4;
      c.fillRect(x - 16, yy, 32, 1);
      c.fillStyle = row % 2 ? "#755438" : "#b18453";
      c.fillRect(x - 15 + (row % 2 ? 3 : 0), yy + 2, 24, 1);
      c.fillStyle = wallLight;
    }
    c.fillStyle = "#5c402e";
    c.fillRect(x - 19, y - 13, 4, 27); c.fillRect(x + 15, y - 13, 4, 27);
    c.fillStyle = "#c29a65";
    c.fillRect(x - 18, y - 12, 2, 23); c.fillRect(x + 16, y - 12, 2, 23);

    // Deep roof silhouette, layered shingle rows and highlighted eaves.
    c.fillStyle = "#252a24"; c.fillRect(x - 24, y - 23, 48, 13);
    c.fillStyle = roofTone; c.fillRect(x - 22, y - 25, 44, 12);
    c.fillStyle = level >= 2 ? "#54704e" : "#71513a";
    c.fillRect(x - 20, y - 24, 40, 3);
    c.fillStyle = level >= 2 ? "#789064" : "#9b7047";
    for (let row = 0; row < 3; row++) {
      c.fillRect(x - 19 + (row % 2) * 3, y - 20 + row * 3, 37 - (row % 2) * 3, 1);
    }
    c.fillStyle = "#c19a64"; c.fillRect(x - 24, y - 13, 48, 2);
    c.fillStyle = "#3b3027";
    c.fillRect(x - 3, y - 24, 6, 4);

    // Chimney and soft animated smoke.
    c.fillStyle = "#514b40"; c.fillRect(x + 11, y - 31, 7, 12);
    c.fillStyle = "#8b7860"; c.fillRect(x + 10, y - 32, 9, 3);
    const smoke = (this.frame || 0) * 0.035;
    c.fillStyle = "rgba(205,211,190,.28)";
    c.fillRect(x + 14 + Math.sin(smoke) * 2, y - 37 - (this.frame % 18) * .22, 3, 3);
    c.fillRect(x + 16 + Math.sin(smoke + 1) * 3, y - 42 - (this.frame % 24) * .18, 2, 2);

    // Warm window, wooden frame and a tiny interior glow.
    c.fillStyle = "#4b3528"; c.fillRect(x + 7, y - 8, 8, 9);
    c.fillStyle = "#e1b96e"; c.fillRect(x + 8, y - 7, 6, 7);
    c.fillStyle = "#f5d99a"; c.fillRect(x + 9, y - 6, 2, 3);
    c.fillStyle = "#65452e"; c.fillRect(x + 11, y - 7, 1, 7); c.fillRect(x + 8, y - 4, 6, 1);

    // Recessed door, handle, steps and small entrance canopy.
    c.fillStyle = "#332a22"; c.fillRect(x - 5, y - 2, 10, 15);
    c.fillStyle = "#65452f"; c.fillRect(x - 4, y - 1, 8, 13);
    c.fillStyle = "#987044"; c.fillRect(x - 3, y, 6, 11);
    c.fillStyle = "#e1c17b"; c.fillRect(x + 2, y + 5, 1, 2);
    c.fillStyle = "#4b392b"; c.fillRect(x - 7, y - 4, 14, 3);
    c.fillStyle = "#9d7549"; c.fillRect(x - 6, y - 5, 12, 1);
    c.fillStyle = "#68685a"; c.fillRect(x - 7, y + 13, 14, 3);

    // Small awning, support posts and condition wear.
    c.fillStyle = "#61452f"; c.fillRect(x - 22, y - 17, 44, 3);
    c.fillStyle = "#b18a55"; c.fillRect(x - 20, y - 18, 40, 2);
    c.fillStyle = "#634a32"; c.fillRect(x - 20, y - 16, 2, 18); c.fillRect(x + 18, y - 16, 2, 18);
    if (condition < 70) {
      c.fillStyle = "#3a3027"; c.fillRect(x - 14, y - 21, 5, 2); c.fillRect(x + 18, y - 12, 4, 2);
    }
    if (condition < 40) {
      c.fillStyle = "#4a3a2c"; c.fillRect(x - 17, y - 8, 4, 2); c.fillRect(x + 7, y + 9, 5, 2);
      c.fillStyle = "#8d7656"; c.fillRect(x - 23, y - 24, 5, 2);
    }

    // Expansion rooms attach to the same footprint instead of floating beside it.
    if (expansion > 0) {
      c.fillStyle = "#382d24"; c.fillRect(x + 17, y - 8, 21, 22);
      c.fillStyle = wallTone; c.fillRect(x + 19, y - 6, 17, 18);
      c.fillStyle = "#75543a"; c.fillRect(x + 17, y - 13, 22, 7);
      c.fillStyle = "#a47b4d"; c.fillRect(x + 19, y - 14, 18, 2);
      c.fillStyle = "#4b3528"; c.fillRect(x + 25, y + 1, 7, 10);
      if (expansion > 1) {
        c.fillStyle = "#382d24"; c.fillRect(x - 39, y - 6, 22, 20);
        c.fillStyle = wallTone; c.fillRect(x - 37, y - 4, 18, 16);
        c.fillStyle = "#75543a"; c.fillRect(x - 41, y - 12, 24, 7);
        c.fillStyle = "#a47b4d"; c.fillRect(x - 39, y - 13, 20, 2);
      }
    }

    // Player-built facilities are visibly attached to the shelter yard.
    if (facilities.storage) {
      c.fillStyle = "#493729"; c.fillRect(x - 31, y + 5, 10, 10);
      c.fillStyle = "#a77b49"; c.fillRect(x - 30, y + 4, 8, 3);
      c.fillStyle = "#d2ad74"; c.fillRect(x - 27, y + 8, 2, 6);
    }
    if (facilities.workbench) {
      c.fillStyle = "#624631"; c.fillRect(x + 22, y + 11, 13, 3);
      c.fillStyle = "#9b754a"; c.fillRect(x + 24, y + 14, 2, 5); c.fillRect(x + 32, y + 14, 2, 5);
      c.fillStyle = "#c4c5ad"; c.fillRect(x + 26, y + 8, 5, 3);
    }
    if (facilities.rainCollector) {
      c.fillStyle = "#465d57"; c.fillRect(x - 31, y - 20, 8, 12);
      c.fillStyle = "#9ab4a5"; c.fillRect(x - 32, y - 21, 10, 2);
      c.fillStyle = "#6da5a6"; c.fillRect(x - 29, y - 15, 4, 4);
    }
    if (level >= 3) {
      c.fillStyle = "#d2b779"; c.fillRect(x - 25, y - 27, 50, 2);
      c.fillStyle = "#718a58"; c.fillRect(x - 25, y + 16, 4, 5); c.fillRect(x + 21, y + 16, 4, 5);
      c.fillStyle = "#d8c18b"; c.fillRect(x - 2, y - 30, 4, 2);
    }
    if (abandoned) {
      c.fillStyle = "rgba(32,42,34,.42)";
      c.fillRect(x - 18, y - 22, 36, 5);
      c.fillStyle = "#6e765d"; c.fillRect(x - 22, y + 15, 3, 2); c.fillRect(x + 19, y - 18, 3, 2);
    }
  }

  drawObject(o) {
    const c = this.ctx, x = o.x, y = o.y;
    const v = this.generator.random(o.tx, o.ty, 402);
    if (["pine", "oak", "appleTree", "birch", "willow", "deadTree"].includes(o.type)) {
      this.drawTree(o);
    } else if (o.type === "trader") {
      this.shadow(x, y, 16);
      c.fillStyle = "#4a3428"; c.fillRect(x - 6, y - 2, 12, 11);
      c.fillStyle = "#3c6b61"; c.fillRect(x - 7, y - 13, 14, 13);
      c.fillStyle = "#d6a878"; c.fillRect(x - 5, y - 22, 10, 10);
      c.fillStyle = "#5a392b"; c.fillRect(x - 6, y - 24, 12, 5);
      c.fillStyle = "#2d2925"; c.fillRect(x - 3, y - 15, 2, 2); c.fillRect(x + 3, y - 15, 2, 2);
      c.fillStyle = "#e7cf9d"; c.fillRect(x - 3, y - 10, 6, 2);
      c.fillStyle = "#d7bd78"; c.fillRect(x + 8, y - 8, 3, 12);
    } else if (["pig", "cow", "sheep"].includes(o.type)) {
      this.drawWildlife(o);
    } else if (o.type === "bush" || o.type === "berryBush") {
      this.shadow(x, y, 21);
      c.fillStyle = "#263f2d"; c.fillRect(x - 9, y - 3, 18, 8);
      c.fillStyle = "#34583a"; c.fillRect(x - 6, y - 8, 12, 8);
      c.fillStyle = v > 0.5 ? "#426b43" : "#3c6340";
      c.fillRect(x - 2, y - 11, 8, 6);
      c.fillStyle = "#789557"; c.fillRect(x - 3, y - 7, 3, 2);
      if (v > 0.35 || o.type === "berryBush") { c.fillStyle = "#a64f42"; c.fillRect(x + 5, y - 2, 2, 2); c.fillRect(x - 5, y - 5, 2, 2); c.fillRect(x + 1, y - 8, 2, 2); }
    } else if (o.type === "fiberPlant") {
      c.fillStyle = "#45683c"; c.fillRect(x - 2, y - 1, 3, 8);
      c.fillStyle = "#82a65b";
      c.fillRect(x - 8, y - 8, 3, 9); c.fillRect(x - 5, y - 5, 3, 8);
      c.fillRect(x + 3, y - 9, 3, 10); c.fillRect(x + 6, y - 5, 3, 7);
      c.fillStyle = "#b5c47a"; c.fillRect(x - 1, y - 10, 2, 3);
    } else if (["rock", "ironVein", "coalDeposit", "goldVein"].includes(o.type)) {
      this.shadow(x, y, 20);
      c.fillStyle = o.type === "coalDeposit" ? "#303638" : "#515c56";
      c.fillRect(x - 8, y - 3, 16, 10);
      c.fillStyle = o.type === "coalDeposit" ? "#4a5355" : "#737c72";
      c.fillRect(x - 5, y - 8, 11, 7);
      c.fillStyle = o.type === "ironVein" ? "#c17c58" : o.type === "goldVein" ? "#e4bd58" : o.type === "coalDeposit" ? "#171d20" : "#aeb4a6";
      c.fillRect(x - 4, y - 5, 3, 3); c.fillRect(x + 2, y - 2, 3, 3);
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
      this.drawShelter(o);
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

  drawGroundInstance(instance, context) {
    const c = context;
    const x = Math.round(instance.x), y = Math.round(instance.y);
    const v = instance.variant || 0;
    const s = instance.scale || 1;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (instance.type === "grass") {
      c.fillStyle = v === 0 ? "#426c43" : v === 1 ? "#66894b" : "#8da15a";
      c.fillRect(-2, -1, 1, 4);
      c.fillRect(1, -2, 1, 5);
      c.fillRect(3, 0, 1, 3);
      c.fillStyle = "#b1bd72";
      c.fillRect(1, -2, 1, 1);
    } else if (instance.type === "flower") {
      c.fillStyle = "#547747";
      c.fillRect(0, 0, 1, 4);
      c.fillStyle = v === 0 ? "#d5b77a" : v === 1 ? "#c98e91" : "#e2d4ad";
      c.fillRect(-1, -2, 3, 2);
      c.fillStyle = "#f0dca0";
      c.fillRect(0, -2, 1, 1);
    } else if (instance.type === "moss") {
      c.fillStyle = "#58734d";
      c.fillRect(-2, 0, 3, 1);
      c.fillRect(0, -1, 3, 2);
      c.fillStyle = "#8b9b60";
      c.fillRect(-1, -1, 1, 1);
    } else if (instance.type === "reed") {
      c.fillStyle = "#637c4c";
      c.fillRect(-1, -3, 1, 5);
      c.fillRect(1, -4, 1, 6);
      c.fillStyle = "#a2a66a";
      c.fillRect(-1, -4, 1, 1);
      c.fillRect(1, -5, 1, 1);
    } else if (instance.type === "pebble") {
      c.fillStyle = v === 0 ? "#777e72" : v === 1 ? "#9b927b" : "#59645e";
      c.fillRect(-2, 0, 3, 2);
      c.fillStyle = "#c1bba2";
      c.fillRect(-1, 0, 1, 1);
    } else if (instance.type === "leaf") {
      c.fillStyle = v === 0 ? "#9a9b5c" : v === 1 ? "#b18a52" : "#71864c";
      c.fillRect(-2, 0, 3, 1);
      c.fillRect(0, -1, 2, 1);
      c.fillStyle = "rgba(35,54,36,.5)";
      c.fillRect(0, 1, 2, 1);
    } else if (instance.type === "twig") {
      c.fillStyle = "#70543a";
      c.fillRect(-2, 0, 5, 1);
      c.fillRect(1, -1, 1, 1);
      c.fillStyle = "#a07a50";
      c.fillRect(-1, 0, 2, 1);
    }
    c.restore();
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
    for (const instance of chunk.details || []) {
      this.drawGroundInstance(instance, context);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    this.chunkSurfaces.set(key, surface);
    while (this.chunkSurfaces.size > this.maxCachedSurfaces) {
      this.chunkSurfaces.delete(this.chunkSurfaces.keys().next().value);
    }
    return surface;
  }

  drawPlayer(player) {
    const c = this.ctx;
    const phase = player.animationTime;
    const speedRatio = Math.min(1, Math.hypot(player.vx || 0, player.vy || 0) / 88);
    const moving = speedRatio > 0.06;
    const walking = phase * (8.5 + speedRatio * 5.5);
    const stride = moving ? Math.sin(walking) * speedRatio : 0;
    const strideLift = moving ? Math.max(0, Math.cos(walking * 2)) * 1.65 * speedRatio : 0;
    const idleBreath = !moving && player.state !== "jump" ? Math.sin(phase * 2.15) * 0.72 : 0;
    const jumpProgress = player.jumpTime > 0 ? 1 - player.jumpTime / player.jumpDuration : 0;
    const jumpEase = jumpProgress < 0.5 ? 2 * jumpProgress * jumpProgress : 1 - Math.pow(-2 * jumpProgress + 2, 2) / 2;
    const jumpLift = player.jumpTime > 0 ? Math.sin(jumpEase * Math.PI) * 15 : 0;
    const idleSway = !moving && !player.action ? Math.sin(phase * 1.35) * 0.035 : 0;
    const bob = player.jumpTime > 0 ? -jumpLift * 0.06 : strideLift + idleBreath;
    const action = player.action;
    const actionProgress = action ? Math.min(1, action.time / action.duration) : 0;
    const smooth = (value) => value * value * (3 - 2 * value);
    const chop = action?.type === "chop";
    const windupEnd = chop ? 0.36 : 0.29;
    const strikeEnd = chop ? 0.57 : 0.55;
    const swingVariant = action?.swingSeed || 0.5;
    const anticipation = action ? 1 - smooth(Math.min(1, actionProgress / windupEnd)) : 0;
    const strikeSnap = action && actionProgress >= windupEnd && actionProgress < strikeEnd
      ? Math.sin(((actionProgress - windupEnd) / (strikeEnd - windupEnd)) * Math.PI) : 0;
    const actionStrike = Boolean(action && strikeSnap > 0.12);
    const recovery = action && actionProgress >= strikeEnd
      ? 1 - smooth((actionProgress - strikeEnd) / (1 - strikeEnd)) : 0;
    const actionRecoil = action ? Math.max(anticipation * 0.72, strikeSnap, recovery * 0.38) : 0;
    const bodyLean = (moving ? Math.min(0.07, speedRatio * 0.07) : 0) +
      (action ? (chop ? 0.17 : 0.12) * (anticipation - recovery * 0.32) : 0);
    const bodyDrop = action ? (chop ? 2.1 : 1.1) * anticipation - (chop ? 1.1 : 0.5) * strikeSnap : 0;
    const armDrive = action ? (chop ? 0.82 : 0.66) * anticipation - (chop ? 0.52 : 0.42) * strikeSnap : 0;
    const x = Math.round(player.x);
    const y = Math.round(player.y - jumpLift);
    const side = player.facing === "left" || player.facing === "right";
    const back = player.facing === "up";
    const mirror = player.facing === "left" ? -1 : 1;
    // Cancel the body mirror for the held tool so its blade/axe head stays correctly handed.
    const toolFacingRotation = player.facing === "up" ? Math.PI :
      player.facing === "left" ? -Math.PI / 2 :
      player.facing === "right" ? Math.PI / 2 : 0;
    const impactFlash = action && action.hit && actionProgress < 0.78;

    c.save();
    c.fillStyle = "rgba(5,12,8,.34)";
    c.beginPath();
    c.ellipse(x, player.y + 7, player.jumpTime > 0 ? 7 : 10, player.jumpTime > 0 ? 2.3 : 3.4, 0, 0, Math.PI * 2);
    c.fill();
    c.translate(x, y + bob + bodyDrop);
    c.rotate((bodyLean + idleSway) * (player.facing === "left" ? -1 : 1));
    c.scale(mirror, 1);

    // Small backpack silhouette and straps.
    c.fillStyle = "#604d38";
    c.fillRect(-8, -11, 4, 9);
    c.fillStyle = "#94714b";
    c.fillRect(-8, -10, 3, 6);
    c.fillStyle = "#d2ad74";
    c.fillRect(-7, -9, 1, 2);

    // Feet and boots use alternating step poses.
    const legA = moving ? Math.round(stride * 2.7) : 0;
    const legB = -legA;
    const footLiftA = moving ? Math.max(0, Math.cos(walking)) * 1.4 * speedRatio : 0;
    const footLiftB = moving ? Math.max(0, -Math.cos(walking)) * 1.4 * speedRatio : 0;
    c.fillStyle = "#26302c";
    c.fillRect(-5, -1 + legA - footLiftA, 4, 7);
    c.fillRect(1, -1 + legB - footLiftB, 4, 7);
    c.fillStyle = "#47392e";
    c.fillRect(-6, 4 + legA - footLiftA, 6, 3);
    c.fillRect(1, 4 + legB - footLiftB, 6, 3);
    c.fillStyle = "#a07b52";
    c.fillRect(-5, 4 + legA, 2, 1);
    c.fillRect(2, 4 + legB, 2, 1);

    // Teal jacket with collar, seams and a dark lower hem.
    c.fillStyle = "#123e3e";
    c.fillRect(-8, -14, 16, 14);
    c.fillStyle = "#1d625c";
    c.fillRect(-7, -13, 14, 11);
    c.fillStyle = "#2d8273";
    c.fillRect(-6, -12, 4, 7);
    c.fillStyle = "#174b49";
    c.fillRect(3, -12, 3, 8);
    c.fillStyle = "#b78f64";
    c.fillRect(-2, -14, 4, 3);
    c.fillStyle = "#c5b18a";
    c.fillRect(0, -11, 1, 7);
    c.fillStyle = "#0e302f";
    c.fillRect(-7, -2, 14, 2);

    // The off-hand counterbalances the action while the tool stays attached to the wrist.
    const armSwing = moving ? stride * 2.5 : 0;
    c.save();
    c.translate(-8, -11);
    c.rotate(action ? -0.34 - actionRecoil * 0.16 : moving ? -armSwing * 0.075 : 0);
    c.fillStyle = "#15504b"; c.fillRect(-1, 0, 4, 7);
    c.fillStyle = "#d7a77e"; c.fillRect(-1, 5, 4, 4);
    c.restore();

    c.save();
    c.translate(7, -11);
    if (action) {
      // Shoulder, forearm and hand move as one connected limb.
      c.rotate(armDrive + (strikeSnap * (chop ? -0.3 : -0.22)));
      c.fillStyle = "#123e3e"; c.fillRect(-1, 1, 5, 8);
      c.fillStyle = "#1d625c"; c.fillRect(0, 2, 3, 6);
      c.fillStyle = "#dfb38b"; c.fillRect(-1, 7, 5, 4);
      c.scale(mirror, 1);
      c.rotate(toolFacingRotation);
      const variation = (swingVariant - 0.5) * (chop ? 0.22 : 0.28);
      const recoilWobble = recovery > 0
        ? Math.sin(actionProgress * Math.PI * 2 + swingVariant * 5) * recovery * (chop ? 0.12 : 0.1)
        : 0;
      let toolAngle;
      if (actionProgress < windupEnd) {
        const t = smooth(actionProgress / windupEnd);
        toolAngle = (chop ? -2.72 : -2.8) + variation + (chop ? 0.48 : 0.62) * t;
      } else if (actionProgress < strikeEnd) {
        const t = (actionProgress - windupEnd) / (strikeEnd - windupEnd);
        const snap = 1 - Math.pow(1 - t, 3);
        toolAngle = (chop ? -2.24 : -2.18) + variation + (chop ? 3.55 : 3.3) * snap;
      } else {
        const t = (actionProgress - strikeEnd) / (1 - strikeEnd);
        const settle = Math.exp(-t * 4.2) * Math.sin(t * 9.5);
        toolAngle = (chop ? 1.12 : 1.05) + variation * 0.35 -
          (chop ? 2.0 : 1.55) * t + settle * (chop ? 0.34 : 0.28) + recoilWobble;
      }
      c.rotate(toolAngle);
      if (action.type === "chop") {
        c.fillStyle = "#60432e"; c.fillRect(0, 7, 3, 17);
        c.fillStyle = "#a77b4d"; c.fillRect(1, 10, 1, 11);
        c.fillStyle = "#66766e"; c.fillRect(-5, 5, 13, 5);
        c.fillStyle = "#c3cbc0"; c.fillRect(-5, 5, 11, 2);
        c.fillStyle = "#89968d"; c.fillRect(6, 6, 2, 4);
      } else {
        c.fillStyle = "#72563a"; c.fillRect(0, 7, 3, 9);
        c.fillStyle = "#aebbb4"; c.fillRect(-1, -9, 5, 18);
        c.fillStyle = "#e0e8df"; c.fillRect(0, -8, 2, 13);
        c.fillStyle = "#7d8d83"; c.fillRect(3, -6, 1, 12);
        c.fillStyle = "#9b754a"; c.fillRect(-2, 14, 7, 3);
      }
      c.restore();

      // Brief directional sweep, strongest only around the impact window.
      if (actionStrike) {
        const trailAlpha = action.type === "chop"
          ? 0.18 + strikeSnap * 0.42
          : 0.22 + strikeSnap * 0.48;
        c.save();
        c.scale(mirror, 1);
        c.rotate(toolFacingRotation);
        c.strokeStyle = action.type === "chop"
          ? "rgba(218,190,132," + trailAlpha + ")"
          : "rgba(207,231,218," + trailAlpha + ")";
        c.lineWidth = action.type === "chop" ? 2.2 : 1.8;
        c.beginPath();
        c.arc(3, -12, action.type === "chop" ? 22 : 20,
          action.type === "chop" ? -2.15 : -2.35,
          action.type === "chop" ? -0.2 : 0.55);
        c.stroke();
        c.restore();
      }
    } else {
      c.rotate(moving ? armSwing * 0.09 : 0);
      c.fillStyle = "#1a5c55"; c.fillRect(-1, 0, 4, 7);
      c.fillStyle = "#dfb38b"; c.fillRect(-1, 5, 4, 4);
      c.restore();
    }

    // Face orientation: rear view hides the eyes, side view shows one eye.
    c.fillStyle = "#b98261";
    c.fillRect(-6, -25, 2, 4);
    c.fillRect(4, -25, 2, 4);
    c.fillStyle = "#e5bd94";
    c.fillRect(-5, -27, 10, 13);
    c.fillStyle = "#d7a77f";
    c.fillRect(-5, -17, 10, 3);
    c.fillStyle = "#c18f6b";
    c.fillRect(4, -22, 1, 4);

    // Hair silhouette, crown, side locks and highlighted fringe.
    c.fillStyle = "#38281f";
    c.fillRect(-7, -29, 14, 6);
    c.fillRect(-7, -27, 3, 8);
    c.fillRect(4, -27, 3, 8);
    c.fillRect(-5, -31, 10, 3);
    c.fillStyle = "#60412d";
    c.fillRect(-4, -30, 7, 2);
    c.fillRect(-3, -26, 5, 2);
    c.fillStyle = "#805537";
    c.fillRect(-3, -29, 3, 1);
    if (!back) {
      c.fillStyle = "#2b211c";
      if (side) c.fillRect(2, -22, 2, 2);
      else {
        c.fillRect(-3, -22, 2, 2);
        c.fillRect(2, -22, 2, 2);
      }
      c.fillStyle = "#9c654e";
      if (!side) c.fillRect(-1, -17, 2, 1);
      c.fillStyle = "#f0d0a8";
      c.fillRect(-4, -24, 2, 1);
      if (!side) c.fillRect(2, -24, 2, 1);
    }

    // Small directional dust puffs on a walking cycle.
    if (moving && Math.sin(walking) > 0.93) {
      c.fillStyle = "rgba(204,215,184,.48)";
      c.fillRect(-10, 5, 2, 1);
      c.fillRect(8, 4, 2, 1);
    }

    // Impact accents: a compact spark and timber flecks, not a full-screen flash.
    if (impactFlash) {
      c.fillStyle = action.type === "chop" ? "rgba(226,190,126,.92)" : "rgba(225,239,220,.9)";
      c.fillRect(12, -18, 2, 2);
      c.fillRect(16, -12, 2, 2);
      c.fillRect(11, -6, 2, 2);
      if (action.type === "chop") {
        c.fillStyle = "rgba(177,129,75,.9)";
        c.fillRect(17, -20, 2, 2);
        c.fillRect(20, -9, 2, 2);
      }
    }

    if (player.jumpTime > 0) {
      c.fillStyle = "rgba(226,239,207,.68)";
      c.fillRect(-9, -33, 2, 2);
      c.fillRect(8, -30, 2, 2);
    }
    c.restore();
  }

  applySunlight(width, height) {
    const ctx = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.105;
    const sunlight = ctx.createLinearGradient(0, 0, w * 0.92, h * 0.78);
    sunlight.addColorStop(0, "rgba(255,226,164,.9)");
    sunlight.addColorStop(0.38, "rgba(224,211,153,.34)");
    sunlight.addColorStop(1, "rgba(122,157,151,.12)");
    ctx.fillStyle = sunlight;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.075;
    const ambient = ctx.createLinearGradient(0, 0, 0, h);
    ambient.addColorStop(0, "rgba(255,255,255,1)");
    ambient.addColorStop(0.72, "rgba(235,241,226,1)");
    ambient.addColorStop(1, "rgba(72,88,73,.72)");
    ctx.fillStyle = ambient;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  applyColorGrade(width, height) {
    const ctx = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Forest-film grade: restrained cool green shadows, warm sunlight,
    // and a subtle edge falloff. Kept as a single screen-space pass.
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.105;
    const shadowWash = ctx.createLinearGradient(0, 0, 0, h);
    shadowWash.addColorStop(0, "#8eaa83");
    shadowWash.addColorStop(0.55, "#78947b");
    shadowWash.addColorStop(1, "#536c68");
    ctx.fillStyle = shadowWash;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.075;
    const sunWash = ctx.createLinearGradient(0, 0, w * 0.82, h);
    sunWash.addColorStop(0, "#f2d39a");
    sunWash.addColorStop(0.48, "#c7c98d");
    sunWash.addColorStop(1, "#789d83");
    ctx.fillStyle = sunWash;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.12;
    const vignette = ctx.createRadialGradient(
      w * 0.5, h * 0.46, Math.min(w, h) * 0.22,
      w * 0.5, h * 0.5, Math.max(w, h) * 0.72
    );
    vignette.addColorStop(0, "rgba(255,255,255,0)");
    vignette.addColorStop(1, "rgba(31,48,37,0.72)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  render(camera, width, height, dpr = 1, player = null) {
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
          object.y > camera.y - halfH - 42 && object.y < camera.y + halfH + 42 &&
          !(this.removedObjects && this.removedObjects.has(object.id))) objects.push(object);
    }
    if (objects.length > 1) objects.sort((a, b) => a.y - b.y || a.x - b.x);
    if (player) {
      let playerDrawn = false;
      for (const object of objects) {
        if (!playerDrawn && object.y > player.y) {
          this.drawPlayer(player);
          playerDrawn = true;
        }
        this.drawObject(object);
      }
      if (!playerDrawn) this.drawPlayer(player);
    } else {
      for (const object of objects) this.drawObject(object);
    }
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
    if (!player) {
      ctx.fillStyle = "#d9e7bd";
      ctx.fillRect(-5, -5, 10, 1); ctx.fillRect(-5, 4, 10, 1);
      ctx.fillRect(-5, -4, 1, 8); ctx.fillRect(4, -4, 1, 8);
      ctx.fillStyle = "#f3df9c"; ctx.fillRect(-1, -1, 2, 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.applySunlight(width, height);
    this.applyColorGrade(width, height);
    this.onFrame(this.generator.getStatsAt(Math.floor(camera.x / TILE_SIZE), Math.floor(camera.y / TILE_SIZE)));
  }
}

export default WorldRenderer;
