import { readFile, writeFile, mkdir } from 'node:fs/promises';
import * as T from 'three';
import { RustCore } from '../rust-engine.js';
import { createHabitat } from '../habitat.js';
import { createEcology } from '../ecology.js';
import { rustConfiguration } from '../rust-configuration.js';

const city = createHabitat(new T.Scene(), { railway: true });
const ecology = createEcology(city.group, {
  buildingBounds: city.buildingBounds,
  waterNetwork: city.waterNetwork,
});
const configuration = rustConfiguration(ecology, city).configuration;
const bytes = await readFile(new URL('../wasm/ecology.wasm', import.meta.url));
const flowerBounds = [
  Math.min(...ecology.flowers.map((f) => f.plant.position.x)),
  Math.max(...ecology.flowers.map((f) => f.plant.position.x)),
  Math.min(...ecology.flowers.map((f) => f.plant.position.z)),
  Math.max(...ecology.flowers.map((f) => f.plant.position.z)),
];
const results = [];
for (const seed of [72, 193]) {
  const core = await RustCore.load(bytes);
  core.init(seed);
  for (const c of configuration) core.configure(c.kind, c.data, c.stride);
  core.ready();
  core.command(2, 0);
  core.command(100, 320);
  let air = 0,
    outside = 0,
    hidden = 0,
    visible = 0,
    eligible = 0;
  let longestHidden = 0;
  const kinds = [0, 0, 0, 0, 0, 0];
  const streaks = new Map();
  const seen = new Set();
  const range = [Infinity, -Infinity, Infinity, -Infinity];
  for (let tick = 0; tick < 1800; tick++) {
    core.step(0.05);
    if (tick % 10) continue;
    const a = core.snapshot()[0];
    for (let j = 0; j < a.length; j += 32) {
      if (a[j + 2] <= 3 || a[j + 10] !== 0 || a[j + 17] !== 0 || a[j + 13] <= 0.5) {
        streaks.set(a[j], 0);
      }
      if (a[j + 17] !== 0 || a[j + 18] < 0.5) continue;
      if (a[j + 2] > 3 && a[j + 10] === 0) {
        air++;
        const x = a[j + 1],
          z = a[j + 3];
        range[0] = Math.min(range[0], x);
        range[1] = Math.max(range[1], x);
        range[2] = Math.min(range[2], z);
        range[3] = Math.max(range[3], z);
        if (
          x < flowerBounds[0] ||
          x > flowerBounds[1] ||
          z < flowerBounds[2] ||
          z > flowerBounds[3]
        )
          outside++;
        if (a[j + 13] > 0.5) hidden++;
        const streak = a[j + 13] > 0.5 ? (streaks.get(a[j]) ?? 0) + 0.5 : 0;
        streaks.set(a[j], streak);
        longestHidden = Math.max(longestHidden, streak);
      }
      if (a[j + 2] > 3 && a[j + 10] === 0 && a[j + 13] < 0.05) {
        eligible++;
        if (a[j + 11] >= 1 && a[j + 11] <= 3 && a[j + 12] > 0.5) {
          visible++;
          kinds[a[j + 11]]++;
          seen.add(a[j]);
        }
      }
    }
  }
  results.push({
    seed,
    air,
    outside,
    outsideShare: outside / air,
    hiddenShare: hidden / air,
    longestHidden,
    visibleShare: visible / eligible,
    kinds,
    emotionalAnimals: seen.size,
    range,
  });
}
export const report = { flowerBounds, results };
console.log(JSON.stringify(report, null, 2));
if (process.argv[2]) {
  await mkdir(new URL('./artifacts/', import.meta.url), { recursive: true });
  await writeFile(
    new URL(`./artifacts/${process.argv[2]}.json`, import.meta.url),
    JSON.stringify(report, null, 2),
  );
}
