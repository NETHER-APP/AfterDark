import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import WorldGenerator, { CHUNK_SIZE, TILE_SIZE, TILE_CODES } from "../src/world/WorldGenerator.js";
import Player from "../src/player/Player.js";
import WildlifeAI from "../src/world/WildlifeAI.js";
import Inventory, { ITEMS, RECIPES } from "../src/inventory/Inventory.js";

const root = process.cwd();
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");
const html = read("index.html");

assert.match(html, /<script\s+type="module"\s+src="\.\/src\/main\.js"><\/script>/,
  "index.html must load the modular entry point.");
assert.doesNotMatch(html, /<style[\s>]/i, "index.html must not contain embedded CSS.");
assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i,
  "index.html must not contain inline JavaScript.");
assert.doesNotMatch(html, /\sstyle\s*=/i, "index.html must not contain inline styles.");

const css = read("styles/main.css");
assert.match(css, /100dvh/, "Layout must use the dynamic viewport height.");
assert.match(css, /orientation:\s*portrait/, "Portrait orientation must show the rotate prompt.");
assert.match(css, /#rotateOverlay/, "Landscape guidance overlay is missing.");

const manifest = JSON.parse(read("manifest.webmanifest"));
assert.equal(manifest.orientation, "landscape", "PWA orientation must be landscape.");
assert.equal(manifest.display, "fullscreen", "PWA display mode must be fullscreen.");

const modules = [
  "src/main.js",
  "src/player/Player.js",
  "src/inventory/Inventory.js",
  "src/save/SaveManager.js",
  "src/ui/InventoryUI.js",
  "src/ui/NPCDialog.js",
  "src/world/WorldGenerator.js",
  "src/world/WildlifeAI.js",
  "src/render/WorldRenderer.js",
  "src/input/CameraController.js",
  "src/input/TouchControls.js",
  "src/ui/FullscreenController.js"
];
for (const modulePath of modules) {
  assert.ok(fs.existsSync(path.join(root, modulePath)), "Missing module: " + modulePath);
  const check = spawnSync(process.execPath, ["--check", modulePath], { encoding: "utf8" });
  assert.equal(check.status, 0, "JavaScript syntax failed in " + modulePath + ":\n" + check.stderr);
}

const atlas = read("assets/textures/world-atlas.svg");
assert.match(atlas, /width="2048" height="2048"/, "Texture atlas must use a 2048px grid.");
assert.match(atlas, /viewBox="0 0 2048 2048"/, "Texture atlas viewBox must match 2048px.");
assert.equal((atlas.match(/<rect x=/g) || []).length, 9, "Atlas must contain nine texture panels.");
assert.match(atlas, /width="640" height="640"/, "Each atlas panel must be 640px square.");
const rendererSource = read("src/render/WorldRenderer.js");
assert.ok(rendererSource.includes("world-atlas.svg"),
  "Renderer is not wired to the 2048 texture atlas.");
for (const map of ["world-normal.svg", "world-roughness.svg", "world-ao.svg"]) {
  assert.ok(fs.existsSync(path.join(root, "assets/textures", map)), "Missing PBR material map: " + map);
  assert.ok(rendererSource.includes(map), "Renderer is not wired to " + map);
  assert.ok(read("service-worker.js").includes(map), "Service worker must cache " + map);
}
assert.match(rendererSource, /globalCompositeOperation = "soft-light"/,
  "Normal-map lighting blend is missing.");
assert.match(rendererSource, /globalCompositeOperation = "multiply"/,
  "Roughness/AO material blending is missing.");
assert.match(rendererSource, /Pixel bevels create a restrained raised-surface cue/,
  "2.5D terrain relief pass is missing.");
assert.match(rendererSource, /applySunlight\\(width, height\\)/,
  "Directional sunlight pass is missing.");
assert.match(rendererSource, /castTreeShadow\\(x, y/,
  "Directional tree canopy shadows are missing.");
assert.match(rendererSource, /createRadialGradient\\(0, 0, 2, 0, 0, 27 \\* scale\\)/,
  "Soft tree-shadow falloff is missing.");
assert.ok(read("service-worker.js").includes("world-atlas.svg"),
  "Service worker must cache the atlas.");
assert.ok(rendererSource.includes("createChunkSurface(chunk)"),
  "Terrain must be rasterized into reusable chunk surfaces.");
assert.match(rendererSource, /maxCachedSurfaces/,
  "Chunk surface cache must have a memory bound.");
assert.ok(rendererSource.includes("ctx.drawImage(surface"),
  "Visible terrain chunks must be drawn from cached surfaces.");
assert.match(read("src/main.js"), /lowEndDevice/,
  "Canvas resolution must adapt to low-end devices.");
assert.match(read("service-worker.js"), /afterdark-web-v23/,
  "Service worker cache must be refreshed for the gameplay modules.");
assert.ok(read("service-worker.js").includes("TouchControls.js"),
  "Touch controls must be precached for offline play.");
for (const moduleName of ["Inventory.js", "SaveManager.js", "InventoryUI.js", "NPCDialog.js"]) {
  assert.ok(read("service-worker.js").includes(moduleName),
    "Offline cache is missing " + moduleName + ".");
}
assert.match(html, /id="inventoryPanel"/, "Inventory dialog is missing.");
assert.match(html, /character-portrait/, "HUD brand must show the player character portrait.");
assert.match(html, /id="npcDialog"/, "Trader dialogue panel is missing.");
assert.match(html, /id="hudCoins"/, "HUD coin counter is missing.");
assert.match(html, /data-npc-content/, "Trader interaction choices are missing.");
assert.match(html, /id="inventoryButton"/, "Inventory HUD control is missing.");
assert.match(read("src/main.js"), /addEventListener\("pointerdown"/, "Inventory must support direct touch activation.");
assert.match(html, /data-inventory-grid/, "Inventory grid is missing.");
assert.match(html, /data-upgrade-bag/, "Backpack expansion control is missing.");
assert.match(html, /data-recipe-list/, "Crafting recipe list is missing.");
assert.match(html, /data-quick-slot="4"/, "Five-slot quickbar is missing.");
assert.match(read("src/save/SaveManager.js"), /indexedDB\.open/,
  "Versioned local IndexedDB save is missing.");
assert.match(html, /id="joystick"/, "Virtual movement joystick is missing.");
assert.match(html, /id="chopButton"/, "Chop action button is missing.");
assert.match(html, /id="attackButton"/, "Attack action button is missing.");
assert.match(html, /id="jumpButton"/, "Jump action button is missing.");
assert.match(html, /class="location-icon"/, "HUD location icon is missing.");
assert.match(html, /class="meter-label"/, "HUD survival meters need semantic icons.");
assert.match(html, /id="energyCount"/, "Stamina value must be visible in the character HUD.");
assert.match(css, /health-critical/, "Low-health HUD state is missing.");
assert.match(read("src/player/Player.js"), /this.action.impactAt/, "Action animation timing must use player action timing.");
assert.match(html, /class="action-glyph"/, "Action buttons need function-specific SVG icons.");
assert.match(css, /\.action-button svg path[\s\S]*fill:\s*none;\s*stroke:\s*currentColor/,
  "Inline action SVGs must use visible stroked paths, not default black fills.");
assert.match(rendererSource, /c\.scale\(mirror, 1\);\s*c\.rotate\(toolFacingRotation\)/,
  "Held tool rendering must cancel the character mirror before directional rotation.");
assert.match(rendererSource, /strikeSnap > 0\.12/,
  "Swing trail must follow the actual strike phase.");
assert.match(rendererSource, /const strikeSnap[\s\S]*const actionStrike/,
  "Action strike state must be declared after strikeSnap to prevent runtime ReferenceError.");
assert.match(rendererSource, /drawWildlife\(o\)/, "Animals must use the dedicated animated sprite renderer.");
assert.match(rendererSource, /c\.rotate\(state\.heading \|\| 0\)/, "Animal sprites must face their movement direction.");
assert.match(rendererSource, /state\.gait/, "Animal legs must animate with movement speed.");
assert.match(read("src/world/WildlifeAI.js"), /chooseDirection\(/, "Wildlife must steer around blocked terrain.");
assert.match(read("src/world/WildlifeAI.js"), /state\.mode = "charge"/, "Defensive wildlife must have a charge response.");
assert.match(read("src/main.js"), /wildlifeAI\.update\([\s\S]*processEvents\(wildlifeEvents\)/, "Wildlife reactions must be processed by gameplay.");

assert.equal(TILE_SIZE, 16);
assert.equal(CHUNK_SIZE, 64);
assert.deepEqual(Object.keys(TILE_CODES), ["grass", "path", "sand", "mud", "stone", "water"]);

const seed = "AFTERDARK-VALIDATION-SEED";
const worldA = new WorldGenerator(seed);
const a00 = worldA.getChunk(0, 0);
assert.ok(worldA.getChunk(0, -1).objects.some((object) => object.type === "trader"), "Starting trader NPC must spawn near the shelter.");
const a10 = worldA.getChunk(1, 0);
const aNeg = worldA.getChunk(-1, -1);
const worldB = new WorldGenerator(seed);
const bNeg = worldB.getChunk(-1, -1);
const b10 = worldB.getChunk(1, 0);
const b00 = worldB.getChunk(0, 0);
const comparable = (chunk) => ({ tiles: Array.from(chunk.tiles), objects: chunk.objects, details: chunk.details });

assert.deepEqual(comparable(a00), comparable(b00), "Chunk (0,0) changed with load order.");
assert.deepEqual(comparable(a10), comparable(b10), "Chunk (1,0) changed with load order.");
assert.deepEqual(comparable(aNeg), comparable(bNeg), "Negative chunk changed with load order.");

for (const chunk of [a00, a10, aNeg]) {
  assert.equal(chunk.tiles.length, CHUNK_SIZE * CHUNK_SIZE);
  for (const tile of chunk.tiles) assert.ok(tile >= 0 && tile <= 5, "Unknown terrain tile code.");
  assert.ok(Array.isArray(chunk.details), "Chunk must expose procedural ground instances.");
  assert.ok(chunk.details.length > 0, "Chunk must contain deterministic ground detail instances.");
  for (const detail of chunk.details) {
    assert.ok(["grass", "flower", "moss", "reed", "pebble", "leaf", "twig"].includes(detail.type),
      "Unknown procedural ground instance: " + detail.type);
    assert.ok(detail.x >= chunk.cx * CHUNK_SIZE * TILE_SIZE &&
      detail.x < (chunk.cx + 1) * CHUNK_SIZE * TILE_SIZE,
      "Ground instance assigned outside chunk X.");
    assert.ok(detail.y >= chunk.cy * CHUNK_SIZE * TILE_SIZE &&
      detail.y < (chunk.cy + 1) * CHUNK_SIZE * TILE_SIZE,
      "Ground instance assigned outside chunk Y.");
  }
  for (const object of chunk.objects) {
    assert.equal(Math.floor(object.tx / CHUNK_SIZE), chunk.cx, "Object assigned to wrong chunk X.");
    assert.equal(Math.floor(object.ty / CHUNK_SIZE), chunk.cy, "Object assigned to wrong chunk Y.");
    if (["pine", "oak", "birch", "willow", "deadTree", "bush",
      "flower", "grassTuft", "fern", "stump", "mushroom", "fallenLog"].includes(object.type)) {
      const ground = worldA.terrainAt(object.tx, object.ty);
      assert.ok(ground === "grass" || ground === "mud",
        "Natural object placed on invalid ground: " + object.type + " / " + ground);
    }
    if (["rock", "ironVein", "coalDeposit", "goldVein"].includes(object.type)) {
      assert.equal(object.biome, "highland", "Rock and mineral deposits must stay in highland.");
      assert.equal(worldA.terrainAt(object.tx, object.ty), "stone",
        "Rock and mineral deposits must spawn on stone terrain.");
    }
    if (object.type === "cow") assert.equal(object.biome, "meadow", "Cows belong in meadows.");
    if (object.type === "sheep") assert.ok(["meadow", "highland"].includes(object.biome), "Sheep habitat is invalid.");
    if (object.type === "pig") assert.ok(["pine", "meadow"].includes(object.biome), "Pig habitat is invalid.");
  }
}

const negativeCases = [
  [-65, -2, 63], [-64, -1, 0], [-1, -1, 63],
  [0, 0, 0], [63, 0, 63], [64, 1, 0]
];
for (const [tile, expectedChunk, expectedLocal] of negativeCases) {
  assert.equal(Math.floor(tile / CHUNK_SIZE), expectedChunk);
  assert.equal(((tile % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE, expectedLocal);
}
assert.equal(worldA.getStatsAt(-1, -1).chunkX, -1);
assert.equal(worldA.getStatsAt(-1, -1).localX, 63);

const testPlayer = new Player(worldA);
const testInventory = Inventory.starter();
testPlayer.inventory = testInventory;
assert.equal(testInventory.equipment.tool, "axe");
assert.equal(testInventory.equipment.weapon, "sword");
assert.equal(testInventory.count("small_potion"), 2);
assert.equal(testInventory.add("wood", 5).added, 5);
assert.equal(testInventory.craft("torch").ok, true);
assert.equal(testInventory.count("torch"), 2);
assert.ok(ITEMS.wood && RECIPES.bandage && ITEMS.apple && ITEMS.berries && ITEMS.mushroom && ITEMS.raw_meat && ITEMS.wool && ITEMS.cooked_meat && RECIPES.grilled_meat, "Food, wildlife drops or crafting recipes are missing.");
assert.ok(fs.existsSync(path.join(root, "src/ui/NPCDialog.js")), "Interactive trader module is missing.");
const generatorSource = read("src/world/WorldGenerator.js");
assert.ok(["appleTree", "berryBush", "fiberPlant", "ironVein", "coalDeposit", "goldVein", "sheep", "cow", "pig", "trader"].every((type) => generatorSource.includes(type)),
  "Biome food plants, material deposits, trader and habitat-specific wildlife are missing.");
assert.match(read("src/main.js"), /findNearbyObject\(\["fiberPlant"\]/, "Fiber plants must be harvestable.");
assert.match(read("src/main.js"), /findNearbyObject\(\["rock", "ironVein", "coalDeposit", "goldVein"\]/, "Mineral nodes must be mineable.");
assert.match(read("src/main.js"), /activityHold\.elapsed \/ activityHold\.duration/, "Mining and gathering must use timed hold progress.");
assert.match(read("src/main.js"), /wildlifeAI\.update\(/, "Wildlife AI must update during gameplay.");
assert.match(read("src/world/WildlifeAI.js"), /mode = "flee"/, "Wildlife must flee when threatened.");
assert.match(read("src/main.js"), /animalHealth/, "Wildlife must have multi-hit durability.");
assert.match(read("src/main.js"), /inventory\.equipment\.tool !== "pickaxe"/, "Mining must require a pickaxe.");
assert.match(read("src/inventory/Inventory.js"), /inventory\.add\("pickaxe", 1\)/, "Starter inventory must include a pickaxe.");
assert.match(read("src/main.js"), /chopHold\.elapsed \/ 1\.5/, "Chopping must require a 1.5-second hold.");
assert.match(read("src/main.js"), /beginTimedActivity\(deposit, "mine"/, "Mining must require a timed hold.");
assert.match(read("src/main.js"), /beginTimedActivity\(plant, "fruit"/, "Picking must require a timed hold.");
assert.match(read("src/main.js"), /player\.startChopSwing\(\)/, "Axe swing animation must run during the hold.");
assert.match(read("src/player/Player.js"), /startChopSwing\(\)/, "Player must expose a repeatable chop swing.");
assert.match(read("src/ui/NPCDialog.js"), /Perbaiki shelter/, "Shelter repair action is missing.");
assert.match(read("src/ui/NPCDialog.js"), /Perluas ruangan/, "Shelter expansion action is missing.");
assert.match(read("src/ui/NPCDialog.js"), /rainCollector/, "Shelter facilities are missing.");
assert.match(read("src/render/WorldRenderer.js"), /this\.shelterExpansion/, "Shelter expansion must be visible in the world.");
assert.match(read("src/render/WorldRenderer.js"), /shelterFacilities/, "Shelter facilities must be visible in the world.");
assert.match(read("index.html"), /class="npc-bubble"/, "Mira dialogue must use an inline speech bubble.");
assert.doesNotMatch(read("index.html"), /<section id="npcDialog"[^>]*aria-modal="true"/, "Mira dialogue must not block the game as a modal.");
assert.match(read("src/main.js"), /classList\.add\("is-holding"\)/, "Chop button must visibly enter hold state.");
assert.match(read("src/main.js"), /Math\.round\(progress \* 100\)/, "Chop button must show live hold progress.");
assert.match(read("styles/main.css"), /conic-gradient\(from -90deg/, "Chop button must render a circular radial progress ring.");
assert.match(read("src/input/TouchControls.js"), /action === "chop" \? "chopStart" : action/,
  "Touch action button must invoke the contextual interaction handler.");
assert.match(read("src/input/TouchControls.js"), /pointerup/, "Chop button must end its hold interaction on release.");
assert.match(read("src/main.js"), /gatheredObjects\.add\(target\.id\)/,
  "Fruit and plant gathering must be a separate interaction.");
assert.match(read("src/main.js"), /npcDialog\.open\(\)/,
  "Trader interaction must open the dialogue bubble.");
assert.match(read("src/main.js"), /shelterCondition/, "Shelter condition must be persisted.");
assert.match(read("src/main.js"), /shelterExpansion/, "Shelter expansion must be persisted.");
assert.match(read("src/player/Player.js"), /Stamina is restored by eating/, "Stamina must be food-driven.");
const bagUpgrade = Inventory.starter();
bagUpgrade.currency = 100;
assert.equal(bagUpgrade.upgradeBag().ok, true);
assert.equal(bagUpgrade.capacity, 30);
const pickaxeIndex = bagUpgrade.items.findIndex((slot) => !slot);
bagUpgrade.items[pickaxeIndex] = { id: "pickaxe", qty: 1 };
assert.equal(bagUpgrade.equip(pickaxeIndex).ok, true);
assert.equal(bagUpgrade.equipment.tool, "pickaxe");
assert.ok(bagUpgrade.items.some((slot) => slot?.id === "axe"),
  "Equipped item swap must preserve the previous tool.");
testPlayer.health = 60;
assert.equal(testInventory.useItem("small_potion", testPlayer).ok, true);
assert.equal(testPlayer.health, 95);
assert.equal(testPlayer.state, "idle");
testPlayer.energy = 50;
testPlayer.update(0.1, 0, 0);
assert.equal(testPlayer.energy, 50, "Stamina must not passively regenerate.");
testPlayer.update(0.1, 1, 0);
assert.ok(testPlayer.x > 0, "Player movement did not update world position.");
assert.equal(testPlayer.startAction("chop", "validation-tree"), true);
assert.equal(testPlayer.action.duration, 0.72);
assert.equal(testPlayer.action.impactAt, 0.24);
const chopEvents = testPlayer.update(0.25, 0, 0);
assert.ok(chopEvents.some((event) => event.type === "chop"),
  "Chop action did not produce its animation hit event.");
testPlayer.update(0.5, 0, 0);
assert.equal(testPlayer.jump(), true);
testPlayer.update(0.06, 0, 0);
assert.equal(testPlayer.state, "jump");
const jumpStartX = testPlayer.x;
testPlayer.update(0.12, 1, 0);
assert.ok(testPlayer.x > jumpStartX, "Player must keep moving horizontally during a jump.");
assert.ok(testPlayer.vx > 0, "Jump movement must preserve horizontal velocity.");

const wildlife = new WildlifeAI();
const sheep = { id: "test-sheep", type: "sheep", biome: "meadow", tx: 2, ty: 0, x: 40, y: 0 };
const cow = { id: "test-cow", type: "cow", biome: "meadow", tx: 3, ty: 0, x: 48, y: 0 };
const testWildlifeGenerator = {
  getChunk(cx, cy) { return { objects: cx === 0 && cy === 0 ? [sheep, cow] : [] }; },
  terrainAt() { return "grass"; },
  biomeAt() { return "meadow"; }
};
const wildlifePlayer = { x: 0, y: 0, vx: 0, vy: 0 };
wildlife.provoke(sheep, wildlifePlayer);
const sheepStartX = sheep.x;
wildlife.provoke(cow, wildlifePlayer);
let chargeEvents = [];
for (let step = 0; step < 30; step++) {
  chargeEvents.push(...wildlife.update(testWildlifeGenerator, wildlifePlayer, 0.05, new Set()));
}
assert.ok(sheep.x > sheepStartX, "Sheep must flee away from a threat.");
assert.ok(["charge", "recover"].includes(cow.wildlife.mode), "A threatened cow must charge or recover after charging.");
assert.ok(chargeEvents.some((event) => event.type === "wildlifeCharge"), "Defensive charge must generate a gameplay reaction event.");

for (const required of [
  "README.md", "docs/WORLD_GENERATION.md", "docs/WEB_RUNTIME.md",
  "assets/ASSET_SOURCES.md", "manifest.webmanifest", "service-worker.js"
]) assert.ok(fs.existsSync(path.join(root, required)), "Missing project file: " + required);

console.log("AFTERDARK Web validation passed.");
console.log("Validated modular entry, procedural habitats, food and wildlife, hold-to-chop, player movement, trader barter, shelter upgrades, inventory, crafting, local save modules and offline cache.");
