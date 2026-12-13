import WorldGenerator, { CHUNK_SIZE, TILE_SIZE } from "./world/WorldGenerator.js";
import WildlifeAI from "./world/WildlifeAI.js";
import WorldRenderer from "./render/WorldRenderer.js";
import Player from "./player/Player.js";
import Inventory, { ITEMS } from "./inventory/Inventory.js";
import SaveManager from "./save/SaveManager.js";
import InventoryUI from "./ui/InventoryUI.js";
import NPCDialog from "./ui/NPCDialog.js";
import CameraController from "./input/CameraController.js";
import TouchControls from "./input/TouchControls.js";
import FullscreenController from "./ui/FullscreenController.js";

const $ = (id) => document.getElementById(id);
const canvas = $("world");
const toast = $("toast");
const seedButton = $("seedButton");
const menuToggle = $("menuToggle");
const menuPanel = $("menuPanel");
const biomeLabel = $("biomeLabel");
const coordLabel = $("coordLabel");
const statusText = $("statusText");
const woodCount = $("woodCount");
const energyBar = $("energyBar");
const healthBar = $("healthBar");
const healthCount = $("healthCount");
const energyCount = $("energyCount");
const survivalPanel = $("survivalPanel");
const chopButton = $("chopButton");
const chopLabel = chopButton.querySelector("small");
const hudCoins = $("hudCoins");
const npcRoot = $("npcDialog");
const attackButton = $("attackButton");
const jumpButton = $("jumpButton");
const inventoryPanel = $("inventoryPanel");
const quickSlots = Array.from(document.querySelectorAll("[data-quick-slot]"));

const camera = { x: 0, y: 0, zoom: 1.45 };
let generator = new WorldGenerator();
const removedObjects = new Set();
const treeHits = new Map();
const treeTargets = new Map();
const gatheredObjects = new Set();
let shelterLevel = 0;
let shelterCondition = 72;
let shelterExpansion = 0;
let shelterFacilities = { storage: false, workbench: false, rainCollector: false };
const chopHold = { active: false, elapsed: 0, target: null };
const activityHold = { active: false, elapsed: 0, target: null, kind: null, duration: 0 };
const animalHealth = new Map();
const animalTargets = new Map();
const wildlifeAI = new WildlifeAI();
const inventory = Inventory.starter();
let player = new Player(generator);
player.inventory = inventory;
player.removedObjects = removedObjects;

const saveManager = new SaveManager();
let renderer;
let width = 0, height = 0, dpr = 1;
let raf = 0, lastFrame = 0, toastTimer = 0, saveTimer = 0;
let frameInterval = 1000 / 30;
let autosaveClock = 0;
let savePending = false;
let saveInProgress = false;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 1800);
}

function requestRender() {
  if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
}

function markDirty() {
  savePending = true;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveNow, 1100);
}

function saveSnapshot() {
  return {
    seed: generator.seed,
    player: {
      x: player.x, y: player.y, facing: player.facing,
      health: player.health, energy: player.energy
    },
    inventory: inventory.toJSON(),
    removedObjects: [...removedObjects],
    treeHits: [...treeHits.entries()],
    gatheredObjects: [...gatheredObjects],
    shelterLevel,
    shelterState: { level: shelterLevel, condition: shelterCondition, expansion: shelterExpansion, facilities: { ...shelterFacilities } }
  };
}

async function saveNow() {
  if (!savePending || saveInProgress) return;
  savePending = false;
  saveInProgress = true;
  const success = await saveManager.save(saveSnapshot());
  saveInProgress = false;
  if (!success) showToast("Save lokal gagal. Periksa ruang penyimpanan browser.");
  if (savePending) {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 400);
  }
}

async function restoreSavedGame() {
  const saved = await saveManager.load();
  if (!saved || saved.version !== 1) return false;

  if (typeof saved.seed === "string" && saved.seed.length <= 120) {
    generator = new WorldGenerator(saved.seed);
    renderer.generator = generator;
    renderer.chunkSurfaces.clear();
    player.generator = generator;
  }
  if (saved.inventory) inventory.restore(saved.inventory);
  const savedShelter = saved.shelterState || {};
  shelterLevel = Math.max(0, Math.min(3, Number(savedShelter.level ?? saved.shelterLevel) || 0));
  shelterCondition = Math.max(0, Math.min(100, Number(savedShelter.condition ?? 72)));
  shelterExpansion = Math.max(0, Math.min(2, Number(savedShelter.expansion) || 0));
  shelterFacilities = {
    storage: Boolean(savedShelter.facilities?.storage),
    workbench: Boolean(savedShelter.facilities?.workbench),
    rainCollector: Boolean(savedShelter.facilities?.rainCollector)
  };
  renderer.shelterLevel = shelterLevel;
  renderer.shelterCondition = shelterCondition;
  renderer.shelterExpansion = shelterExpansion;
  renderer.shelterFacilities = { ...shelterFacilities };
  if (saved.player) {
    player.x = Number.isFinite(saved.player.x) ? saved.player.x : 0;
    player.y = Number.isFinite(saved.player.y) ? saved.player.y : 0;
    player.health = Math.max(0, Math.min(player.maxHealth, Number(saved.player.health) || 100));
    player.energy = Math.max(0, Math.min(player.maxEnergy, Number(saved.player.energy) || 100));
    player.facing = ["up","down","left","right"].includes(saved.player.facing) ? saved.player.facing : "down";
  }
  removedObjects.clear();
  for (const id of Array.isArray(saved.removedObjects) ? saved.removedObjects.slice(0, 5000) : []) {
    if (typeof id === "string") removedObjects.add(id);
  }
  gatheredObjects.clear();
  for (const id of Array.isArray(saved.gatheredObjects) ? saved.gatheredObjects.slice(0, 5000) : []) {
    if (typeof id === "string") gatheredObjects.add(id);
  }
  treeHits.clear();
  for (const entry of Array.isArray(saved.treeHits) ? saved.treeHits.slice(0, 1000) : []) {
    if (Array.isArray(entry) && typeof entry[0] === "string") treeHits.set(entry[0], Math.max(0, Math.min(2, Number(entry[1]) || 0)));
  }
  player.inventory = inventory;
  player.removedObjects = removedObjects;
  camera.x = player.x;
  camera.y = player.y;
  seedButton.textContent = generator.seed;
  return true;
}

function resize() {
  const reportedDpr = window.devicePixelRatio || 1;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 0;
  const lowEndDevice = cores <= 6 || (memory > 0 && memory <= 4);
  const safeDpr = lowEndDevice ? 1 : memory >= 6 && cores >= 8 ? 1.5 : 1.25;
  dpr = Math.min(reportedDpr, safeDpr);
  frameInterval = lowEndDevice ? 1000 / 24 : 1000 / 30;
  const viewport = window.visualViewport;
  width = Math.round(viewport?.width || document.documentElement.clientWidth || innerWidth);
  height = Math.round(viewport?.height || document.documentElement.clientHeight || innerHeight);
  canvas.width = Math.max(1, Math.floor(width * dpr));
  canvas.height = Math.max(1, Math.floor(height * dpr));
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  requestRender();
}

function updateLocation(stats) {
  const names = { pine: "PINEWOOD", meadow: "MEADOW", wetland: "WETLAND", highland: "HIGHLAND" };
  const biome = names[stats.biome] || String(stats.biome).toUpperCase();
  if (biomeLabel.textContent !== biome) biomeLabel.textContent = biome;
  const coords = Math.floor(player.x / TILE_SIZE) + " · " + Math.floor(player.y / TILE_SIZE);
  if (coordLabel.textContent !== coords) coordLabel.textContent = coords;
}

function updateHud() {
  const health = Math.max(0, Math.min(100, player.health));
  const energy = Math.max(0, Math.min(100, player.energy));
  energyBar.style.width = energy.toFixed(1) + "%";
  healthBar.style.width = health.toFixed(1) + "%";
  healthCount.textContent = String(Math.round(health));
  energyCount.textContent = String(Math.round(energy));
  survivalPanel.classList.toggle("health-critical", health <= 25);
  survivalPanel.classList.toggle("energy-low", energy <= 20);
  woodCount.textContent = String(inventory.count("wood"));
  hudCoins.textContent = String(inventory.currency);
  chopButton.disabled = false;
  attackButton.disabled = player.energy < 8 || !inventory.equipment.weapon;
  jumpButton.disabled = player.energy < 5;
  if (player.state === "walk") statusText.textContent = "MENJELAJAH";
  else if (player.state === "chop") statusText.textContent = "MENEBANG";
  else if (player.state === "attack") statusText.textContent = "MENYERANG";
  else if (player.state === "jump") statusText.textContent = "MELOMPAT";
  else if (["MENJELAJAH", "MENEBANG", "MENYERANG", "MELOMPAT"].includes(statusText.textContent))
    statusText.textContent = "PINEWOOD CAMP";
}

function renderQuickbar() {
  quickSlots.forEach((button, index) => {
    const id = inventory.quickbar[index];
    const def = id ? ITEMS[id] : null;
    const key = document.createElement("kbd");
    key.textContent = String(index + 1);
    const icon = document.createElement("span");
    icon.textContent = def ? def.icon : "·";
    const count = document.createElement("small");
    count.textContent = def ? String(inventory.count(id)) : "";
    button.replaceChildren(key, icon, count);
    button.classList.toggle("active", index === 0);
    button.title = def ? def.name + " × " + inventory.count(id) : "Quick slot kosong";
  });
}

function useQuickbar(index) {
  const result = inventory.useQuickbar(index, player);
  showToast(result.message);
  if (result.ok) {
    renderQuickbar();
    updateHud();
    inventoryUI.render();
    markDirty();
  }
}

function refreshInventory() {
  renderQuickbar();
  updateHud();
  markDirty();
}

function findNearbyTree() {
  const chunkPixels = CHUNK_SIZE * TILE_SIZE;
  const chunkX = Math.floor(player.x / chunkPixels);
  const chunkY = Math.floor(player.y / chunkPixels);
  const localX = player.x - chunkX * chunkPixels;
  const localY = player.y - chunkY * chunkPixels;
  const xs = [chunkX], ys = [chunkY];
  if (localX < 72) xs.push(chunkX - 1);
  if (chunkPixels - localX < 72) xs.push(chunkX + 1);
  if (localY < 72) ys.push(chunkY - 1);
  if (chunkPixels - localY < 72) ys.push(chunkY + 1);
  let nearest = null;
  let nearestDistance = 62;
  for (const cy of ys) for (const cx of xs) {
    const chunk = generator.getChunk(cx, cy);
    for (const object of chunk.objects) {
      if (!["pine", "oak", "appleTree", "birch", "willow", "deadTree"].includes(object.type)) continue;
      if (removedObjects.has(object.id)) continue;
      const distance = Math.hypot(object.x - player.x, object.y - player.y);
      if (distance < nearestDistance) {
        nearest = object;
        nearestDistance = distance;
      }
    }
  }
  return nearest;
}

function findNearbyObject(types, maxDistance = 58) {
  const chunkPixels = CHUNK_SIZE * TILE_SIZE;
  const cx = Math.floor(player.x / chunkPixels), cy = Math.floor(player.y / chunkPixels);
  const localX = player.x - cx * chunkPixels, localY = player.y - cy * chunkPixels;
  const xs = [cx], ys = [cy];
  if (localX < maxDistance) xs.push(cx - 1);
  if (chunkPixels - localX < maxDistance) xs.push(cx + 1);
  if (localY < maxDistance) ys.push(cy - 1);
  if (chunkPixels - localY < maxDistance) ys.push(cy + 1);
  let nearest = null, distanceBest = maxDistance;
  for (const chunkY of ys) for (const chunkX of xs) {
    const chunk = generator.getChunk(chunkX, chunkY);
    for (const object of chunk.objects) {
      if (!types.includes(object.type) || removedObjects.has(object.id)) continue;
      if (["appleTree", "berryBush", "mushroom"].includes(object.type) && gatheredObjects.has(object.id)) continue;
      const distance = Math.hypot(object.x - player.x, object.y - player.y);
      if (distance < distanceBest) { nearest = object; distanceBest = distance; }
    }
  }
  return nearest;
}

function stopTimedActivity() {
  activityHold.active = false;
  activityHold.elapsed = 0;
  activityHold.target = null;
  activityHold.kind = null;
  activityHold.duration = 0;
  chopButton.style.setProperty("--hold-progress", "0");
  chopButton.classList.remove("is-holding");
  if (chopLabel) chopLabel.textContent = "CHOP";
}

function beginTimedActivity(target, kind, duration) {
  if (!target || player.action || player.energy < 3) {
    showToast(player.energy < 3 ? "Stamina belum cukup." : "Tunggu aksi selesai dahulu.");
    return false;
  }
  player.setFacing(target.x - player.x, target.y - player.y);
  player.energy = Math.max(0, player.energy - 3);
  activityHold.active = true;
  activityHold.elapsed = 0;
  activityHold.target = target;
  activityHold.kind = kind;
  activityHold.duration = duration;
  chopButton.classList.add("is-holding");
  chopButton.style.setProperty("--hold-progress", "0");
  if (chopLabel) chopLabel.textContent = "HOLD 0%";
  updateHud();
  markDirty();
  showToast(kind === "mine" ? "Tahan untuk menambang…" : "Tahan untuk mengumpulkan…");
  return true;
}

function finishTimedActivity() {
  const { target, kind } = activityHold;
  stopTimedActivity();
  if (!target || removedObjects.has(target.id) ||
      Math.hypot(target.x - player.x, target.y - player.y) > 72) {
    showToast("Aksi dibatalkan: objek terlalu jauh.");
    return;
  }
  let drops = [];
  if (kind === "fiber") drops = [["fiber", 3]];
  else if (kind === "fruit") {
    const itemId = target.type === "appleTree" ? "apple" : target.type === "mushroom" ? "mushroom" : "berries";
    drops = [[itemId, target.type === "mushroom" ? 1 : 3]];
  } else if (kind === "mine") {
    drops = target.type === "ironVein" ? [["iron_ore", 2]] :
      target.type === "goldVein" ? [["gold_ore", 1]] :
      target.type === "coalDeposit" ? [["coal", 2]] : [["stone", 3]];
  }
  if (!drops.every(([id, qty]) => inventory.canAdd(id, qty))) {
    showToast("Tas penuh. Kosongkan inventory dahulu.");
    return;
  }
  for (const [id, qty] of drops) inventory.add(id, qty);
  if (kind === "fruit") gatheredObjects.add(target.id);
  else removedObjects.add(target.id);
  showToast((kind === "mine" ? "Material ditambang" : kind === "fiber" ? "Serat dikumpulkan" : "Hasil petikan") +
    " · " + drops.map(([id, qty]) => "+" + qty + " " + ITEMS[id].name).join(" · "));
  refreshInventory();
  markDirty();
}

function stopChopHold() {
  chopHold.active = false;
  chopHold.elapsed = 0;
  chopHold.target = null;
  chopButton.style.setProperty("--hold-progress", "0");
  chopButton.classList.remove("is-holding");
  if (chopLabel) chopLabel.textContent = "CHOP";
}

function triggerAction(action) {
  if (action === "chopEnd") { stopChopHold(); stopTimedActivity(); return; }
  if (action === "chopStart") {
    const trader = findNearbyObject(["trader"], 54);
    if (trader) { npcDialog.open(); stopChopHold(); return; }
    const fiberPatch = findNearbyObject(["fiberPlant"], 58);
    if (fiberPatch) { beginTimedActivity(fiberPatch, "fiber", 2.8); return; }
    const deposit = findNearbyObject(["rock", "ironVein", "coalDeposit", "goldVein"], 58);
    if (deposit) {
      if (inventory.equipment.tool !== "pickaxe") {
        showToast("Pasang Stone Pickaxe untuk menambang material.");
        return;
      }
      const duration = deposit.type === "goldVein" ? 7 : deposit.type === "ironVein" ? 5.5 :
        deposit.type === "coalDeposit" ? 4.2 : 3.2;
      beginTimedActivity(deposit, "mine", duration);
      return;
    }
    const plant = findNearbyObject(["appleTree", "berryBush", "mushroom"], 58);
    if (plant) {
      if (gatheredObjects.has(plant.id)) { showToast("Tanaman ini belum berbuah lagi."); return; }
      beginTimedActivity(plant, "fruit", plant.type === "appleTree" ? 3.2 : plant.type === "berryBush" ? 2.5 : 2);
      return;
    }
    const tree = findNearbyTree();
    if (!tree) { showToast("Dekati pohon, tanaman, atau Mira untuk berinteraksi."); return; }
    if (inventory.equipment.tool !== "axe") { showToast("Pasang Woodcutter Axe untuk menebang."); return; }
    if (!inventory.canAdd("wood", 3) || (tree.type === "appleTree" && !inventory.canAdd("apple", 2))) {
      showToast("Tas penuh. Kosongkan inventory dahulu.");
      return;
    }
    if (player.action) return;
    if (player.energy < 8) { showToast("Stamina belum cukup."); return; }
    player.setFacing(tree.x - player.x, tree.y - player.y);
    player.energy = Math.max(0, player.energy - 8);
    if (!player.startChopSwing()) { showToast("Aksi menebang belum siap."); return; }
    chopHold.active = true;
    chopHold.elapsed = 0;
    chopHold.target = tree;
    chopButton.classList.add("is-holding");
    chopButton.style.setProperty("--hold-progress", "0");
    chopLabel.textContent = "HOLD 0%";
    updateHud();
    markDirty();
    showToast("Ayunkan kapak terus dengan menahan tombol.");
    return;
  }
  if (action === "jump") {
    if (!player.jump()) showToast("Stamina belum cukup.");
    markDirty();
    return;
  }
  if (action === "attack") {
    if (!inventory.equipment.weapon) { showToast("Pasang perlengkapan pertahanan di inventory."); return; }
    const animal = findNearbyObject(["pig", "cow", "sheep"], 62);
    if (animal) {
      player.setFacing(animal.x - player.x, animal.y - player.y);
      animalTargets.set(animal.id, animal);
      if (!animalHealth.has(animal.id)) animalHealth.set(animal.id, animal.type === "cow" ? 4 : 3);
      wildlifeAI.provoke(animal, player);
    }
    if (!player.startAction("attack", animal?.id || null)) showToast("Stamina belum cukup.");
    else if (animal) showToast("Hewan waspada dan mencoba kabur. Kejar dengan hati-hati.");
    markDirty();
  }
}

function processEvents(events) {
  for (const event of events) {
    if (event.type === "wildlifeCharge") {
      const damage = event.animal === "cow" ? 9 : 6;
      const dx = player.x - (event.x ?? player.x - 1);
      const dy = player.y - (event.y ?? player.y);
      const length = Math.hypot(dx, dy) || 1;
      player.vx += (dx / length) * 92;
      player.vy += (dy / length) * 92;
      player.health = Math.max(0, player.health - damage);
      player.action = null;
      showToast(event.animal === "cow"
        ? "Sapi menyeruduk! Jaga jarak dan hindari jalurnya."
        : "Babi menerjang! Mundur dan beri ruang.");
      updateHud();
      markDirty();
    } else if (event.type === "chop" && event.targetId) {
      const target = treeTargets.get(event.targetId);
      if (!target || removedObjects.has(target.id)) continue;
      const wood = inventory.add("wood", 3).added;
      const fruit = target.type === "appleTree" ? inventory.add("apple", 2).added : 0;
      removedObjects.add(target.id);
      treeHits.delete(target.id);
      treeTargets.delete(target.id);
      statusText.textContent = "POHON TUMBANG";
      showToast("Pohon tumbang · +" + wood + " kayu" + (fruit ? " · +" + fruit + " apel" : ""));
      refreshInventory();
      markDirty();
    } else if (event.type === "attack" && event.targetId) {
      const target = animalTargets.get(event.targetId);
      if (!target || removedObjects.has(target.id)) continue;
      const hitDistance = Math.hypot(target.x - player.x, target.y - player.y);
      if (hitDistance > 46) {
        showToast("Hewan berhasil menghindar dari seranganmu.");
        continue;
      }
      const remaining = Math.max(0, (animalHealth.get(target.id) ?? (target.type === "cow" ? 4 : 3)) - 1);
      animalHealth.set(target.id, remaining);
      wildlifeAI.provoke(target, player);
      if (remaining > 0) {
        showToast(target.type + " berhasil menghindar · ketahanan tersisa " + remaining);
        continue;
      }
      const drops = target.type === "cow" ? [["raw_meat", 2], ["milk", 1]] :
        target.type === "sheep" ? [["raw_meat", 1], ["wool", 2]] :
        [["raw_meat", 2], ["hide", 1]];
      if (!drops.every(([id, qty]) => inventory.canAdd(id, qty))) {
        animalHealth.set(target.id, 1);
        showToast("Tas penuh. Hewan lolos; kosongkan inventory dahulu.");
        continue;
      }
      removedObjects.add(target.id);
      animalTargets.delete(target.id);
      animalHealth.delete(target.id);
      const gained = [];
      for (const [id, qty] of drops) {
        const amount = inventory.add(id, qty).added;
        if (amount) gained.push("+" + amount + " " + ITEMS[id].name);
      }
      showToast("Hasil buruan: " + gained.join(" · "));
      refreshInventory();
      markDirty();
    }
  }
}

const inventoryUI = new InventoryUI(inventoryPanel, inventory, player, refreshInventory, showToast);
const npcDialog = new NPCDialog(npcRoot, inventory, refreshInventory, showToast,
  () => ({
    level: shelterLevel, condition: shelterCondition, expansion: shelterExpansion,
    facilities: { ...shelterFacilities }
  }),
  (next) => {
    shelterLevel = next.level;
    shelterCondition = next.condition;
    shelterExpansion = next.expansion;
    shelterFacilities = { ...next.facilities };
    renderer.shelterLevel = shelterLevel;
    renderer.shelterCondition = shelterCondition;
    renderer.shelterExpansion = shelterExpansion;
    renderer.shelterFacilities = { ...shelterFacilities };
    markDirty();
  });
renderer = new WorldRenderer(canvas, generator, updateLocation, requestRender);
renderer.removedObjects = removedObjects;
renderer.shelterLevel = shelterLevel;
renderer.shelterCondition = shelterCondition;
renderer.shelterExpansion = shelterExpansion;
renderer.shelterFacilities = { ...shelterFacilities };
const cameraControls = new CameraController(canvas, camera, requestRender, { allowPan: false });
const touchControls = new TouchControls({
  joystick: $("joystick"),
  knob: $("joystickKnob"),
  chopButton, attackButton, jumpButton
}, triggerAction);
const fullscreen = new FullscreenController($("fullScreenButton"), showToast);

let inventoryPointerAt = 0;
const inventoryButton = $("inventoryButton");
const toggleInventory = (event) => {
  event?.preventDefault();
  event?.stopPropagation();
  inventoryUI.toggle();
  menuPanel.hidden = true;
};
inventoryButton.addEventListener("pointerdown", (event) => {
  if (event.button !== undefined && event.button !== 0) return;
  inventoryPointerAt = performance.now();
  toggleInventory(event);
}, { passive: false });
inventoryButton.addEventListener("click", (event) => {
  if (performance.now() - inventoryPointerAt < 650) {
    event.preventDefault();
    return;
  }
  toggleInventory(event);
});
$("menuToggle").addEventListener("click", () => {
  menuPanel.hidden = !menuPanel.hidden;
  if (!menuPanel.hidden) inventoryUI.close();
});
$("homeButton").addEventListener("click", () => {
  camera.x = player.x; camera.y = player.y; camera.zoom = 1.45;
  menuPanel.hidden = true;
  showToast("Kamera mengikuti karakter.");
});
$("zoomIn").addEventListener("click", () => cameraControls.zoomBy(1.18));
$("zoomOut").addEventListener("click", () => cameraControls.zoomBy(1 / 1.18));

seedButton.addEventListener("click", () => {
  const bytes = new Uint32Array(2);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(bytes);
  else { bytes[0] = Date.now(); bytes[1] = Math.floor(Math.random() * 0xffffffff); }
  const seed = "AD-" + bytes[0].toString(36).toUpperCase() + "-" + bytes[1].toString(36).toUpperCase();
  generator = new WorldGenerator(seed);
  player = new Player(generator);
  player.inventory = inventory;
  player.removedObjects = removedObjects;
  inventory.restore(Inventory.starter().toJSON());
  shelterLevel = 0; shelterCondition = 72; shelterExpansion = 0;
  shelterFacilities = { storage: false, workbench: false, rainCollector: false };
  renderer.shelterLevel = 0; renderer.shelterCondition = 72; renderer.shelterExpansion = 0; renderer.shelterFacilities = { ...shelterFacilities };
  stopChopHold();
  renderer.generator = generator;
  renderer.chunkSurfaces.clear();
  removedObjects.clear(); gatheredObjects.clear(); treeHits.clear(); treeTargets.clear();
  camera.x = 0; camera.y = 0; camera.zoom = 1.45;
  seedButton.textContent = seed;
  statusText.textContent = "PINEWOOD CAMP";
  menuPanel.hidden = true;
  inventoryUI.player = player;
  inventoryUI.selectedIndex = 0;
  inventoryUI.close();
  refreshInventory();
  showToast("World baru dibuat.");
});

quickSlots.forEach((button, index) => button.addEventListener("click", () => useQuickbar(index)));
window.addEventListener("keydown", (event) => {
  if (event.key === "i" || event.key === "I") {
    if (inventoryPanel.hidden) inventoryUI.open();
    else inventoryUI.close();
  }
  if (/^[1-5]$/.test(event.key) && inventoryPanel.hidden) useQuickbar(Number(event.key) - 1);
});

let autosaveDistanceX = 0, autosaveDistanceY = 0;
function frame(now) {
  raf = 0;
  if (document.hidden) return;
  if (lastFrame && now - lastFrame < frameInterval) {
    raf = requestAnimationFrame(frame);
    return;
  }
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 30;
  lastFrame = now;
  if (activityHold.active) {
    activityHold.elapsed += dt;
    const progress = Math.min(1, activityHold.elapsed / activityHold.duration);
    if (!player.action) player.startChopSwing();
    chopButton.style.setProperty("--hold-progress", String(progress));
    if (chopLabel) chopLabel.textContent = "HOLD " + Math.round(progress * 100) + "%";
    if (!activityHold.target || removedObjects.has(activityHold.target.id)) stopTimedActivity();
    else if (activityHold.elapsed >= activityHold.duration) finishTimedActivity();
  }
  if (chopHold.active) {
    chopHold.elapsed += dt;
    const progress = Math.min(1, chopHold.elapsed / 1.5);
    if (!player.action) player.startChopSwing();
    chopButton.style.setProperty("--hold-progress", String(progress));
    if (chopLabel) chopLabel.textContent = "HOLD " + Math.round(progress * 100) + "%";
    if (Math.hypot(chopHold.target.x - player.x, chopHold.target.y - player.y) > 72) {
      stopChopHold();
      showToast("Terlalu jauh dari pohon.");
    } else if (chopHold.elapsed >= 1.5) {
      const target = chopHold.target;
      stopChopHold();
      if (!target || removedObjects.has(target.id) ||
          Math.hypot(target.x - player.x, target.y - player.y) > 72) {
        showToast("Pohon tidak lagi terjangkau.");
      } else {
        treeTargets.set(target.id, target);
        processEvents([{ type: "chop", targetId: target.id }]);
      }
    }
  }
  const movement = inventoryPanel.hidden && npcRoot.hidden && !chopHold.active && !activityHold.active
    ? touchControls.getMovement() : { x: 0, y: 0 };
  const events = player.update(dt, movement.x, movement.y);
  processEvents(events);
  const wildlifeEvents = wildlifeAI.update(generator, player, dt, removedObjects);
  processEvents(wildlifeEvents);

  const follow = Math.min(1, dt * 8);
  camera.x += (player.x - camera.x) * follow;
  camera.y += (player.y - camera.y) * follow;
  renderer.render(camera, width, height, dpr, player);
  const nearbyTrader = findNearbyObject(["trader"], 54);
  const nearbyPlant = findNearbyObject(["appleTree", "berryBush", "mushroom", "fiberPlant"], 58);
  const nearbyDeposit = findNearbyObject(["rock", "ironVein", "coalDeposit", "goldVein"], 58);
  const nearbyTree = findNearbyTree();
  if (!chopHold.active && !activityHold.active && chopLabel) chopLabel.textContent =
    nearbyTrader ? "TALK" : nearbyDeposit ? "MINE" : nearbyPlant ? "GATHER" : nearbyTree ? "HOLD" : "CHOP";
  updateHud();

  autosaveClock += dt;
  if (autosaveClock >= 8 || Math.hypot(player.x - autosaveDistanceX, player.y - autosaveDistanceY) > 48) {
    autosaveClock = 0;
    autosaveDistanceX = player.x; autosaveDistanceY = player.y;
    markDirty();
  }
  raf = requestAnimationFrame(frame);
}

window.addEventListener("resize", resize, { passive: true });
window.visualViewport?.addEventListener("resize", resize, { passive: true });
window.addEventListener("orientationchange", () => window.setTimeout(resize, 180), { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; lastFrame = 0;
    markDirty();
    saveNow();
  } else requestRender();
});
window.addEventListener("pagehide", () => { markDirty(); saveNow(); });

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js?v=20", {
      updateViaCache: "none"
    }).then((registration) => registration.update()).catch((error) => {
      console.warn("Service worker gagal diperbarui:", error);
    });
  }, { once: true });
}

async function startGame() {
  resize();
  const restored = await restoreSavedGame();
  // Migrate older saves that were created before the starter pickaxe was added.
  if (inventory.equipment.tool !== "pickaxe" && inventory.count("pickaxe") < 1) {
    inventory.add("pickaxe", 1);
    markDirty();
    showToast("Stone Pickaxe ditambahkan ke inventory kamu.");
  }
  inventoryUI.render();
  renderQuickbar();
  if (restored) showToast("Progress lokal berhasil dipulihkan.");
  else markDirty();
  requestRender();
}

startGame();
