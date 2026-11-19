import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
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
const config = rustConfiguration(ecology, city).configuration;
for (const c of config) core.configure(c.kind, c.data, c.stride);
const slots = config.find((c) => c.kind === 5).data;
core.ready();
core.command(2, 0);
core.command(100, 1000);
const prior = new Map(),
  stuck = new Map();
for (let second = 0; second < 240; second++) {
  for (let i = 0; i < 20; i++) core.step(0.05);
  const a = core.snapshot()[0];
  for (let j = 0; j < a.length; j += 32) {
    const id = a[j],
      p = Array.from(a.slice(j + 1, j + 4)),
      old = prior.get(id);
    const slot = a[j + 27],
      atRest =
        a[j + 10] === 2 &&
        slot >= 0 &&
        Math.hypot(...p.map((v, k) => v - slots[slot * 56 + k])) < 0.18;
    const eligible = a[j + 17] === 0 && a[j + 10] !== 3 && !atRest && a[j + 22] === 0;
    const still = eligible && old && Math.hypot(...p.map((v, k) => v - old.p[k])) < 0.015;
    const n = still ? old.n + 1 : 0;
    prior.set(id, { p, n });
    if (n >= 10 && !stuck.has(id)) {
      core.command(104, id);
      stuck.set(id, {
        second,
        id,
        p,
        n,
        row: Array.from(a.slice(j, j + 32)),
        motion: Array.from(core.snapshot()[12]),
      });
    }
  }
}
console.log(
  JSON.stringify({ count: stuck.size, samples: [...stuck.values()].slice(0, 12) }, null, 2),
);
assert.equal(stuck.size, 0, 'No living, non-perched creature remains stuck for 10 seconds');
