import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { RustCore } from './rust-engine.js';
import { createHabitat } from './habitat.js';
import { createEcology } from './ecology.js';
import { rustConfiguration } from './rust-configuration.js';
const city = createHabitat(new T.Scene()),
  ecology = createEcology(city.group, {
    waterNetwork: city.waterNetwork,
    buildingBounds: city.buildingBounds,
  });
const configuration = rustConfiguration(ecology, city),
  core = await RustCore.load(await readFile(new URL('./wasm/ecology.wasm', import.meta.url)));
core.init(72);
for (const c of configuration.configuration) core.configure(c.kind, c.data, c.stride);
core.ready();
core.command(2, 0);
core.command(100, 1000);
const xs = ecology.flowers.map((f) => f.plant.position.x),
  zs = ecology.flowers.map((f) => f.plant.position.z);
const minX = Math.min(...xs),
  maxX = Math.max(...xs),
  minZ = Math.min(...zs),
  maxZ = Math.max(...zs);
let left = Infinity,
  right = -Infinity,
  farGames = 0,
  waterNear = 0,
  waterTotal = 0,
  outsideFlowers = 0;
const reached = new Set();
for (let step = 0; step < 1600; step++) {
  core.step(0.05);
  if (step % 10) continue;
  const a = core.snapshot()[0];
  for (let j = 0; j < a.length; j += 32) {
    const x = a[j + 1],
      y = a[j + 2],
      z = a[j + 3];
    assert.ok(Number.isFinite(x + y + z));
    if (a[j + 10] !== 0) continue;
    // ECO-028 supersedes the old flower-footprint restriction. Preserve a
    // finite habitat bound and all collision/trait assertions below.
    assert.ok(Math.abs(x) < 250 && Math.abs(z) < 150, 'Flight stays in the bounded habitat');
    if (x < minX || x > maxX || z < minZ || z > maxZ) outsideFlowers++;
    assert.ok(a[j + 20] >= a[j + 19] * 0.2 - 1e-4);
    if (a[j + 15] === 0) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      if (x < -40 || x > 45) reached.add(a[j]);
    }
    if (a[j + 15] === 1) {
      waterTotal++;
      if (x >= -1 && x <= 10) waterNear++;
    }
    if (a[j + 22] && (x < -20 || x > 25)) farGames++;
    for (const b of city.buildingBounds)
      assert.ok(
        !(x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && y < b.top && y > 1.65),
        JSON.stringify({ step, id: a[j], x, y, z, group: a[j + 22], b }),
      );
  }
}
assert.ok(left < minX + 12 && right > maxX - 12, 'Explorers reach both outer meadow edges');
assert.ok(reached.size > 80, 'Many explorers use the expanded space');
assert.ok(waterNear / waterTotal > 0.9, 'Waterside animals keep their preference');
assert.ok(farGames > 0, 'Social games also occur away from the central corridor');
assert.ok(outsideFlowers > 100, 'Animals explore safe air beyond predator-flower belts');
console.log(
  JSON.stringify({
    flowerBounds: [minX, maxX, minZ, maxZ],
    explorerRange: [left, right],
    farExplorers: reached.size,
    farGameSamples: farGames,
    watersideNearRatio: waterNear / waterTotal,
    outsideFlowerSamples: outsideFlowers,
  }),
);
