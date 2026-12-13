import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];
if (scripts.length !== 1) {
  throw new Error('Expected exactly one self-contained world script in index.html.');
}

// Parse only; do not execute browser code in the validation runner.
new Function(scripts[0][1]);

const required = [
  'const TILE=16',
  'const CHUNK=64',
  'const REGION=112',
  'const LAKE_CELL=128',
  'function hash2(',
  'function floorDiv(',
  'function positiveMod(',
  'function regionFor(',
  'function getChunk(',
  'function reservedPoiArea(',
  'AFTERDARK-PINEWOOD-001'
];

for (const marker of required) {
  if (!html.includes(marker)) {
    throw new Error('World preview is missing required marker: ' + marker);
  }
}

for (const relativePath of ['README.md', 'docs/WORLD_GENERATION.md', 'assets/ASSET_SOURCES.md']) {
  if (!fs.existsSync(path.join(root, relativePath))) {
    throw new Error('Missing project document: ' + relativePath);
  }
}

console.log('AFTERDARK world preview validation passed.');
console.log('Validated: script syntax, tile/chunk constants, deterministic generation hooks, POI reservation, and asset/world documentation.');
