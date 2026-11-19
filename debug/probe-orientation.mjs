import { readFile, writeFile } from 'node:fs/promises';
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
const config = rustConfiguration(ecology, city).configuration;
const bytes = await readFile('wasm/ecology.wasm');
const results = [];
const difference = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
for (const seed of [72, 193]) {
  const core = await RustCore.load(bytes);
  core.init(seed);
  for (const c of config) core.configure(c.kind, c.data, c.stride);
  core.ready();
  core.command(105, 300);
  let old = core.snapshot()[0],
    sharp = 0,
    reversed = 0,
    total = 0;
  const cases = [];
  const headings = new Map();
  for (let tick = 0; tick < 4800; tick++) {
    core.step(0.05);
    const a = core.snapshot()[0];
    for (let j = 0; j < Math.min(a.length, old.length); j += 32) {
      if (a[j] !== old[j] || a[j + 17] !== 0) continue;
      const delta = [1, 2, 3].map((k) => a[j + k] - old[j + k]),
        distance = Math.hypot(...delta);
      const yaw = difference(a[j + 4], old[j + 4]),
        pitch = a[j + 5] - old[j + 5];
      const previous = headings.get(a[j]);
      total++;
      if (Math.max(Math.abs(yaw), Math.abs(pitch)) > 1.2) {
        sharp++;
        if (cases.length < 30)
          cases.push({
            seed,
            tick,
            id: a[j],
            activity: a[j + 10],
            group: a[j + 22],
            slot: a[j + 27],
            distance,
            yaw,
            pitch,
            p: Array.from(a.slice(j + 1, j + 4)),
            oldYaw: old[j + 4],
            newYaw: a[j + 4],
          });
      }
      if (previous && yaw * previous.yaw < -0.5 && distance < 0.12) reversed++;
      headings.set(a[j], { yaw });
    }
    old = a;
  }
  results.push({ seed, total, sharp, reversed, cases });
}
console.log(JSON.stringify(results, null, 2));
await writeFile('debug/artifacts/orientation-before.json', JSON.stringify(results, null, 2));
