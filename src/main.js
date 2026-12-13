import WorldGenerator, { CHUNK_SIZE, TILE_SIZE } from "./world/WorldGenerator.js";
import WorldRenderer from "./render/WorldRenderer.js";
import Player from "./player/Player.js";
import Inventory, { ITEMS } from "./inventory/Inventory.js";
import SaveManager from "./save/SaveManager.js";
import InventoryUI from "./ui/InventoryUI.js";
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
const attackButton = $("attackButton");
const jumpButton = $("jumpButton");
const inventoryPanel = $("inventoryPanel");
const quickSlots = Array.from(document.querySelectorAll("[data-quick-slot]"));

const camera = { x: 0, y: 0, zoom: 1.45 };
let generator = new WorldGenerator();
const removedObjects = new Set();
const treeHits = new Map();
const treeTargets = new Map();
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
    treeHits: [...treeHits.entries()]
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
  chopButton.disabled = player.energy < 8 || inventory.equipment.tool !== "axe";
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
      if (!["pine", "oak", "birch", "willow", "deadTree"].includes(object.type)) continue;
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

function triggerAction(action) {
  if (action === "jump") {
    if (!player.jump()) showToast("Energi belum cukup.");
    markDirty();
    return;
  }
  if (action === "chop") {
    if (inventory.equipment.tool !== "axe") {
      showToast("Pasang Woodcutter Axe di inventory.");
      return;
    }
    const tree = findNearbyTree();
    if (!tree) {
      showToast("Dekati pohon untuk menebang.");
      return;
    }
    player.setFacing(tree.x - player.x, tree.y - player.y);
    treeTargets.set(tree.id, tree);
    if (!player.startAction("chop", tree.id)) showToast("Energi belum cukup.");
    else statusText.textContent = "MENEBANG";
    markDirty();
    return;
  }
  if (action === "attack") {
    if (!inventory.equipment.weapon) {
      showToast("Pasang senjata di inventory.");
      return;
    }
    if (!player.startAction("attack")) showToast("Energi belum cukup.");
    else statusText.textContent = "MENYERANG";
    markDirty();
  }
}

function processEvents(events) {
  for (const event of events) {
    if (event.type !== "chop" || !event.targetId) continue;
    const target = treeTargets.get(event.targetId);
    if (!target || removedObjects.has(target.id)) continue;
    const hits = (treeHits.get(target.id) || 0) + 1;
    if (hits >= 3) {
      if (!inventory.canAdd("wood", 3)) {
        treeHits.set(target.id, 2);
        showToast("Tas penuh. Kosongkan inventory dahulu.");
        continue;
      }
      inventory.add("wood", 3);
      removedObjects.add(target.id);
      treeHits.delete(target.id);
      treeTargets.delete(target.id);
      statusText.textContent = "KAYU +3";
      showToast("Pohon tumbang · +3 wood");
      refreshInventory();
    } else {
      treeHits.set(target.id, hits);
      statusText.textContent = "POHON " + hits + "/3";
      markDirty();
    }
  }
}

const inventoryUI = new InventoryUI(inventoryPanel, inventory, player, refreshInventory, showToast);
renderer = new WorldRenderer(canvas, generator, updateLocation, requestRender);
renderer.removedObjects = removedObjects;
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
  renderer.generator = generator;
  renderer.chunkSurfaces.clear();
  removedObjects.clear(); treeHits.clear(); treeTargets.clear();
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
  const movement = inventoryPanel.hidden ? touchControls.getMovement() : { x: 0, y: 0 };
  const events = player.update(dt, movement.x, movement.y);
  processEvents(events);

  const follow = Math.min(1, dt * 8);
  camera.x += (player.x - camera.x) * follow;
  camera.y += (player.y - camera.y) * follow;
  renderer.render(camera, width, height, dpr, player);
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
    navigator.serviceWorker.register("./service-worker.js?v=11", {
      updateViaCache: "none"
    }).then((registration) => registration.update()).catch((error) => {
      console.warn("Service worker gagal diperbarui:", error);
    });
  }, { once: true });
}

async function startGame() {
  resize();
  const restored = await restoreSavedGame();
  inventoryUI.render();
  renderQuickbar();
  if (restored) showToast("Progress lokal berhasil dipulihkan.");
  else markDirty();
  requestRender();
}

startGame();
