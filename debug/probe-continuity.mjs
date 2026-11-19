import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
const core = await RustCore.load(await readFile(new URL('../wasm/ecology.wasm', import.meta.url)));
core.init(72);
for (const c of rustConfiguration(ecology, city).configuration)
  core.configure(c.kind, c.data, c.stride);
core.ready();
core.command(2, 0);
core.command(100, 1000);
let previous = core.snapshot()[0],
  maxStep = 0,
  violations = 0;
const samples = [];
for (let step = 0; step < 4800; step++) {
  core.step(0.05);
  const a = core.snapshot()[0];
  for (let j = 0; j < a.length && j < previous.length; j += 32) {
    if (a[j] !== previous[j] || a[j + 17] === 2) continue;
    const distance = Math.hypot(
      a[j + 1] - previous[j + 1],
      a[j + 2] - previous[j + 2],
      a[j + 3] - previous[j + 3],
    );
    maxStep = Math.max(maxStep, distance);
    if (distance > 0.301) {
      violations++;
      if (samples.length < 8) {
        core.command(104, a[j]);
        samples.push({
          second: step * 0.05,
          id: a[j],
          distance,
          from: Array.from(previous.slice(j + 1, j + 4)),
          to: Array.from(a.slice(j + 1, j + 4)),
          activity: a[j + 10],
          group: a[j + 22],
          motion: Array.from(core.snapshot()[12]),
        });
      }
    }
  }
  previous = a;
}
console.log(JSON.stringify({ maxStep, violations, samples }, null, 2));
assert.equal(violations, 0, 'No unrequested movement faster than 6m/s or position jumps');
