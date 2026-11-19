import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import * as T from 'three';
import { RustCore } from '../rust-engine.js';
import { ActorPresentation } from '../actor-presentation.js';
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
  const view = new ActorPresentation();
  view.push(core.snapshot());
  view.sample(0);
  let rawSharp = 0,
    displaySharp = 0,
    frames = 0,
    maxYawRate = 0,
    maxPitchRate = 0;
  let oldRaw = core.snapshot()[0];
  const prior = new Map();
  for (let tick = 0; tick < 4800; tick++) {
    core.step(0.05);
    const arrays = core.snapshot(),
      a = arrays[0];
    view.push(arrays);
    if (tick > 20)
      for (let j = 0; j < Math.min(a.length, oldRaw.length); j += 32)
        if (
          a[j] === oldRaw[j] &&
          a[j + 17] === 0 &&
          Math.max(
            Math.abs(difference(a[j + 4], oldRaw[j + 4])),
            Math.abs(a[j + 5] - oldRaw[j + 5]),
          ) > 1.2
        )
          rawSharp++;
    oldRaw = a;
    for (let frame = 0; frame < 3; frame++) {
      const now = (tick + 1) * 0.05 + frame / 60;
      const displayed = view.sample(now * 1000).actors;
      for (let j = 0; j < displayed.length; j += 32) {
        const id = displayed[j],
          last = prior.get(id);
        if (last && tick > 20) {
          const dt = now - last.time;
          const yaw = Math.abs(difference(displayed[j + 4], last.yaw)) / dt,
            pitch = Math.abs(displayed[j + 5] - last.pitch) / dt;
          maxYawRate = Math.max(maxYawRate, yaw);
          maxPitchRate = Math.max(maxPitchRate, pitch);
          frames++;
          if (yaw > 3.02 || pitch > 1.52) displaySharp++;
        }
        prior.set(id, { time: now, yaw: displayed[j + 4], pitch: displayed[j + 5] });
      }
    }
  }
  results.push({ seed, frames, rawSharp, displaySharp, maxYawRate, maxPitchRate });
  assert.equal(
    displaySharp,
    0,
    'No abrupt visible orientation among the actual multi-season cohort',
  );
}
await mkdir('debug/artifacts', { recursive: true });
await writeFile('debug/artifacts/rotation-cohort.json', JSON.stringify(results, null, 2));
console.log(JSON.stringify(results));
