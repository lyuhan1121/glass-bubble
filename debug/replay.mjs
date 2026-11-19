import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { RustCore } from '../rust-engine.js';
import { createHabitat } from '../habitat.js';
import { createEcology } from '../ecology.js';
import { rustConfiguration } from '../rust-configuration.js';

const seed = Number(process.env.ECOLOGY_SEED ?? 72) >>> 0;
const population = Math.max(1, Math.min(1000, Number(process.env.ECOLOGY_POPULATION ?? 30)));
const core = await RustCore.load(
  await readFile(new URL('../wasm/ecology.debug.wasm', import.meta.url)),
);
const city = createHabitat(new T.Scene(), { railway: true }),
  ecology = createEcology(city.group, {
    waterNetwork: city.waterNetwork,
    buildingBounds: city.buildingBounds,
  });
core.init(seed);
for (const item of rustConfiguration(ecology, city).configuration)
  core.configure(item.kind, item.data, item.stride);
core.ready();
core.command(2, 0);
core.command(100, population);
// Set a breakpoint here, F11 into core.step, then into the Rust ecology_step export.
if (process.env.ECOLOGY_BREAK === '1') debugger;
for (let frame = 0; frame < 400; frame++) {
  core.step(0.05);
  if (frame % 20 === 0) {
    const arrays = core.snapshot();
    console.log(
      JSON.stringify({
        frame,
        seed,
        time: arrays[7][0],
        population: arrays[0].length / 32,
        arguments: arrays[7][12],
      }),
    );
  }
}
