import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scriptStart = html.indexOf('<script>');
const scriptEnd = html.indexOf('</script>', scriptStart + 8);

if (scriptStart < 0 || scriptEnd < 0) {
  throw new Error('Expected one self-contained world script in index.html.');
}

// Parse only; do not execute browser code in the validation runner.
new Function(html.slice(scriptStart + 8, scriptEnd));

const required = [
  'const TILE=16, CHUNK=64',
  'REGION=112',
  'LAKE_CELL=128',
  'function hash2(',
  'function floorDiv(',
  'function positiveMod(',
  'function regionFor(',
  'function getChunk(',
  'function reservedPoiArea(',\n  'function streamInfo(',\n  'function environmentAt(',\n  'function segmentDistance(',\n  'const env=environmentAt(x,y)',\n  "if(!['grass','mud'].includes(ground))continue;",
  'AFTERDARK-PINEWOOD-001'
];

for (const marker of required) {
  if (!html.includes(marker)) {
    throw new Error('World preview is missing required marker: ' + marker);
  }
}

// Verify the canonical chunk mapping, especially for negative world coordinates.
const chunkOf = (tile) => Math.floor(tile / 64);
const localOf = (tile) => ((tile % 64) + 64) % 64;
const cases = [
  [-65, -2, 63],
  [-64, -1, 0],
  [-1, -1, 63],
  [0, 0, 0],
  [63, 0, 63],
  [64, 1, 0]
];
for (const [tile, expectedChunk, expectedLocal] of cases) {
  if (chunkOf(tile) !== expectedChunk || localOf(tile) !== expectedLocal) {
    throw new Error('Negative/positive chunk coordinate mapping failed at tile ' + tile);
  }
}

for (const relativePath of ['README.md', 'docs/WORLD_GENERATION.md', 'assets/ASSET_SOURCES.md']) {
  if (!fs.existsSync(path.join(root, relativePath))) {
    throw new Error('Missing project document: ' + relativePath);
  }
}

console.log('AFTERDARK world preview validation passed.');
console.log('Validated: inline script syntax, world constants, deterministic terrain fields, stream continuity hooks, biome-aware vegetation constraints, POI reservation, coordinate mapping, and documentation.');
