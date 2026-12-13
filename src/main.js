import WorldGenerator, { CHUNK_SIZE, TILE_SIZE } from "./world/WorldGenerator.js";
import WorldRenderer from "./render/WorldRenderer.js";
import Player from "./player/Player.js";
import CameraController from "./input/CameraController.js";
import TouchControls from "./input/TouchControls.js";
import FullscreenController from "./ui/FullscreenController.js";

const canvas = document.getElementById("world");
const toast = document.getElementById("toast");
const seedButton = document.getElementById("seedButton");
const menuToggle = document.getElementById("menuToggle");
const menuPanel = document.getElementById("menuPanel");
const biomeLabel = document.getElementById("biomeLabel");
const coordLabel = document.getElementById("coordLabel");
const statusText = document.getElementById("statusText");
const woodCount = document.getElementById("woodCount");
const energyBar = document.getElementById("energyBar");
const healthBar = document.getElementById("healthBar");
const chopButton = document.getElementById("chopButton");
const attackButton = document.getElementById("attackButton");
const jumpButton = document.getElementById("jumpButton");

const camera = { x: 0, y: 0, zoom: 1.45 };
let generator = new WorldGenerator();
const removedObjects = new Set();
const treeHits = new Map();
const treeTargets = new Map();
let player = new Player(generator);
player.removedObjects = removedObjects;
let renderer;
let width = 0, height = 0, dpr = 1;
let raf = 0, lastFrame = 0, toastTimer = 0;
let frameInterval = 1000 / 30;
let renderRequested = true;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 1700);
}

function requestRender() {
  renderRequested = true;
  if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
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
  energyBar.style.width = player.energy.toFixed(0) + "%";
  woodCount.textContent = String(player.wood);
  chopButton.disabled = player.energy < 8;
  attackButton.disabled = player.energy < 8;
  jumpButton.disabled = player.energy < 5;
  if (player.state === "walk") statusText.textContent = "MENJELAJAH";
  else if (player.state === "chop") statusText.textContent = "MENEBANG";
  else if (player.state === "attack") statusText.textContent = "MENYERANG";
  else if (player.state === "jump") statusText.textContent = "MELOMPAT";
  else if (["MENJELAJAH", "MENEBANG", "MENYERANG"].includes(statusText.textContent)) statusText.textContent = "PINEWOOD CAMP";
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
    requestRender();
    return;
  }
  if (action === "chop") {
    const tree = findNearbyTree();
    if (!tree) {
      showToast("Dekati pohon untuk menebang.");
      return;
    }
    player.setFacing(tree.x - player.x, tree.y - player.y);
    treeTargets.set(tree.id, tree);
    if (!player.startAction("chop", tree.id)) showToast("Energi belum cukup.");
    else statusText.textContent = "MENEBANG";
    requestRender();
    return;
  }
  if (action === "attack") {
    if (!player.startAction("attack")) showToast("Energi belum cukup.");
    else statusText.textContent = "MENYERANG";
    requestRender();
  }
}

function processEvents(events) {
  for (const event of events) {
    if (event.type !== "chop" || !event.targetId) continue;
    const target = treeTargets.get(event.targetId);
    if (!target || removedObjects.has(target.id)) continue;
    const hits = (treeHits.get(target.id) || 0) + 1;
    if (hits >= 3) {
      removedObjects.add(target.id);
      treeHits.delete(target.id);
      treeTargets.delete(target.id);
      player.wood += 3;
      statusText.textContent = "KAYU +3";
      showToast("Pohon tumbang · +3 kayu");
    } else {
      treeHits.set(target.id, hits);
      statusText.textContent = "POHON " + hits + "/3";
    }
    requestRender();
  }
}

renderer = new WorldRenderer(canvas, generator, updateLocation, requestRender);
renderer.removedObjects = removedObjects;
const cameraControls = new CameraController(canvas, camera, requestRender, { allowPan: false });
const touchControls = new TouchControls({
  joystick: document.getElementById("joystick"),
  knob: document.getElementById("joystickKnob"),
  chopButton,
  attackButton,
  jumpButton
}, triggerAction);
new FullscreenController(document.getElementById("fullScreenButton"), showToast);

document.getElementById("homeButton").addEventListener("click", () => {
  camera.x = player.x;
  camera.y = player.y;
  camera.zoom = 1.45;
  menuPanel.hidden = true;
  showToast("Kamera kembali ke karakter.");
  requestRender();
});
document.getElementById("zoomIn").addEventListener("click", () => cameraControls.zoomBy(1.18));
document.getElementById("zoomOut").addEventListener("click", () => cameraControls.zoomBy(1 / 1.18));
menuToggle.addEventListener("click", () => { menuPanel.hidden = !menuPanel.hidden; });

seedButton.addEventListener("click", () => {
  const bytes = new Uint32Array(2);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(bytes);
  else { bytes[0] = Date.now(); bytes[1] = Math.floor(Math.random() * 0xffffffff); }
  const seed = "AD-" + bytes[0].toString(36).toUpperCase() + "-" + bytes[1].toString(36).toUpperCase();
  generator = new WorldGenerator(seed);
  player = new Player(generator);
  player.removedObjects = removedObjects;
  renderer.generator = generator;
  renderer.chunkSurfaces.clear();
  removedObjects.clear();
  treeHits.clear();
  treeTargets.clear();
  camera.x = 0; camera.y = 0; camera.zoom = 1.45;
  seedButton.textContent = seed;
  statusText.textContent = "PINEWOOD CAMP";
  menuPanel.hidden = true;
  showToast("World baru dibuat.");
  requestRender();
});

function frame(now) {
  raf = 0;
  if (document.hidden) return;
  if (lastFrame && now - lastFrame < frameInterval && !renderRequested) {
    raf = requestAnimationFrame(frame);
    return;
  }
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 1 / 30;
  lastFrame = now;
  renderRequested = false;

  const movement = touchControls.getMovement();
  const events = player.update(dt, movement.x, movement.y);
  processEvents(events);

  const follow = Math.min(1, dt * 8);
  camera.x += (player.x - camera.x) * follow;
  camera.y += (player.y - camera.y) * follow;
  renderer.render(camera, width, height, dpr, player);
  updateHud();
  raf = requestAnimationFrame(frame);
}

window.addEventListener("resize", resize, { passive: true });
window.visualViewport?.addEventListener("resize", resize, { passive: true });
window.addEventListener("orientationchange", () => window.setTimeout(resize, 180), { passive: true });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = 0;
  } else {
    requestRender();
  }
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Service worker gagal didaftarkan:", error);
    });
  }, { once: true });
}

resize();
requestRender();
