import WorldGenerator from "./world/WorldGenerator.js";
import WorldRenderer from "./render/WorldRenderer.js";
import CameraController from "./input/CameraController.js";
import FullscreenController from "./ui/FullscreenController.js";

const canvas = document.getElementById("world");
const readout = document.getElementById("readout");
const toast = document.getElementById("toast");
const seedButton = document.getElementById("seedButton");
const camera = { x: 0, y: 0, zoom: 1.45 };
let generator = new WorldGenerator();
let renderer;
let width = 0, height = 0, dpr = 1;
let raf = 0, toastTimer = 0;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 1900);
}

function updateReadout(stats) {
  const names = { pine: "PINEWOOD", meadow: "MEADOW", wetland: "WETLAND", highland: "HIGHLAND" };
  readout.innerHTML =
    "WORLD <span>" + stats.tileX + ", " + stats.tileY + "</span><br>" +
    "CHUNK <span>" + stats.chunkX + ", " + stats.chunkY + "</span><br>" +
    "LOCAL <span>" + stats.localX + ", " + stats.localY + "</span> · " +
    "<span>" + (names[stats.biome] || stats.biome) + "</span>";
}

function requestRender() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    renderer?.render(camera, width, height, dpr);
  });
}

function resize() {
  const reportedDpr = window.devicePixelRatio || 1;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 0;
  const lowEndDevice = cores <= 6 || (memory > 0 && memory <= 4);
  const safeDpr = lowEndDevice ? 1 : memory >= 6 && cores >= 8 ? 1.5 : 1.25;
  dpr = Math.min(reportedDpr, safeDpr);
  const viewport = window.visualViewport;
  width = Math.round(viewport?.width || document.documentElement.clientWidth || innerWidth);
  height = Math.round(viewport?.height || document.documentElement.clientHeight || innerHeight);
  canvas.width = Math.max(1, Math.floor(width * dpr));
  canvas.height = Math.max(1, Math.floor(height * dpr));
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  requestRender();
}

renderer = new WorldRenderer(canvas, generator, updateReadout, requestRender);
const cameraControls = new CameraController(canvas, camera, requestRender);
new FullscreenController(document.getElementById("fullScreenButton"), showToast);

document.getElementById("homeButton").addEventListener("click", () => {
  cameraControls.goHome();
  showToast("Kembali ke Pinewood Camp.");
});
document.getElementById("zoomIn").addEventListener("click", () => cameraControls.zoomBy(1.18));
document.getElementById("zoomOut").addEventListener("click", () => cameraControls.zoomBy(1 / 1.18));
seedButton.addEventListener("click", () => {
  const bytes = new Uint32Array(2);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(bytes);
  else { bytes[0] = Date.now(); bytes[1] = Math.floor(Math.random() * 0xffffffff); }
  const seed = "AD-" + bytes[0].toString(36).toUpperCase() + "-" + bytes[1].toString(36).toUpperCase();
  generator = new WorldGenerator(seed);
  renderer.generator = generator;
  seedButton.textContent = seed;
  cameraControls.goHome();
  showToast("World seed diperbarui.");
});

window.addEventListener("resize", resize, { passive: true });
window.visualViewport?.addEventListener("resize", resize, { passive: true });
window.addEventListener("orientationchange", () => window.setTimeout(resize, 180), { passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) requestRender(); });

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Service worker gagal didaftarkan:", error);
    });
  }, { once: true });
}

resize();
requestRender();
