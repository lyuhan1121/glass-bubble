import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import * as T from 'three';
import { RustCore } from './rust-engine.js';
import { createHabitat } from './habitat.js';
import { createEcology } from './ecology.js';
import { rustConfiguration } from './rust-configuration.js';
const bytes = await readFile(new URL('./wasm/ecology.wasm', import.meta.url));
const core = await RustCore.load(bytes);
core.init(72);
const city = createHabitat(new T.Scene(), { railway: true }),
  ecology = createEcology(city.group, {
    waterNetwork: city.waterNetwork,
    buildingBounds: city.buildingBounds,
  }),
  configuration = rustConfiguration(ecology, city);
for (const item of configuration.configuration) core.configure(item.kind, item.data, item.stride);
core.ready();
let s = core.snapshot();
assert.equal(s[0].length, 32);
assert.equal(s[1].length / 8, ecology.flowers.length);
assert.equal(s[2].length / 5, 144);
assert.equal(s[3].length / 5, 100);
for (let i = 0; i < 200; i++) core.step(0.05);
s = core.snapshot();
assert.equal(s[0][11], 0);
assert.equal(s[0][19], s[0][20]);
core.command(100, 1000);
const started = performance.now();
for (let i = 0; i < 200; i++) core.step(0.05);
const physicsMs = (performance.now() - started) / 200;
s = core.snapshot();
assert.equal(s[0].length / 32, 1000);
const kinds = [0, 0, 0];
for (let j = 0; j < s[0].length; j += 32) {
  const c = s[0];
  assert.ok(Array.from(c.subarray(j, j + 32)).every(Number.isFinite));
  assert.ok(c[j + 13] >= 0 && c[j + 13] <= 1.00001);
  assert.ok(c[j + 20] >= c[j + 19] * 0.2 - 1e-4);
  kinds[c[j + 15]]++;
}
assert.deepEqual(kinds, [400, 400, 200]);
core.command(1, 3);
s = core.snapshot();
for (let j = 0; j < s[0].length; j += 32) {
  assert.equal(s[0][j + 19], 0);
  assert.equal(s[0][j + 20], 0);
  assert.equal(s[0][j + 11], 0);
}
core.command(101, 59.98);
core.step(0.05);
s = core.snapshot();
assert.equal(s[7][1], 2);
assert.equal(s[7][2], 0);
for (let j = 0; j < s[0].length; j += 32) assert.ok(s[0][j + 19] < 0.1);
core.command(5, 1);
core.step(3);
s = core.snapshot();
assert.ok(s[0][13] >= 0 && s[0][13] <= 1.00001);
core.command(0);
core.command(2, 0);
core.command(7, 1);
for (let i = 0; i < 8; i++) core.step(5);
s = core.snapshot();
assert.ok(s[5].length > 0);
assert.equal(s[0].length / 32, 1);
core.command(1, 1);
core.step(5);
s = core.snapshot();
assert.ok(s[0].length / 32 >= 2);
const child = Array.from({ length: s[0].length / 32 }, (_, i) =>
  s[0].subarray(i * 32, i * 32 + 32),
).find((c) => c[24] > 0);
assert.ok(child);
assert.ok(child[14] >= 0.219999 && child[14] <= 1);
const naturalIds = Array.from({ length: s[0].length / 32 }, (_, i) =>
  s[0].subarray(i * 32, i * 32 + 32),
)
  .filter((c) => !c[26])
  .map((c) => c[0]);
core.command(8);
s = core.snapshot();
assert.deepEqual(
  Array.from({ length: s[0].length / 32 }, (_, i) => s[0][i * 32]),
  naturalIds,
);
console.log(
  JSON.stringify({
    backend: 'rust-wasm',
    wasmBytes: bytes.byteLength,
    population: 1000,
    flowers: ecology.flowers.length,
    meanSimulationStepMs: +physicsMs.toFixed(3),
    activityDistribution: kinds,
    seasonFloor20: true,
    seasonReset: true,
    automaticYear: true,
    breeding: true,
    summerHatching: true,
    clearDemo: true,
  }),
);
