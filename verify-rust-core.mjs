import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import * as T from 'three';
import { RustCore } from './rust-engine.js';
import { createHabitat } from './habitat.js';
import { createEcology } from './ecology.js';
import { rustConfiguration } from './rust-configuration.js';
async function verifyVisitorCohort(bytes) {
  const core = await RustCore.load(bytes);
  const counts = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    core.init(seed);
    core.command(100, 100);
    const actors = core.snapshot()[0];
    const center = { x: actors[1], y: actors[2] + 1, z: actors[3] };
    core.setVisitor(center, 2.8);
    core.step(0.04);
    const inspection = core.snapshot()[13];
    const count = inspection.length / 3;
    assert.ok(count >= 1 && count <= 5);
    counts.add(count);
    if (seed !== 2) continue;

    const ranks = Array.from({ length: actors.length / 32 }, (_, i) => {
      const [id, x, y, z] = actors.subarray(i * 32, i * 32 + 4);
      return { id, distance: Math.hypot(x - center.x, y - center.y, z - center.z) };
    }).sort((a, b) => a.distance - b.distance);
    assert.equal(count, 5);
    assert.deepEqual(
      [...inspection.filter((_, i) => i % 3 === 1)],
      ranks.slice(0, 5).map(({ id }) => id),
    );
    assert.deepEqual([...inspection.filter((_, i) => i % 3 === 0)], [2, 1, 1, 1, 1]);
    const starts = new Map();
    let final = inspection;
    let previousActors = core.snapshot()[0];
    let bypassCount = 0;
    for (let step = 0; step < 500; step++) {
      core.step(0.04);
      const snapshot = core.snapshot();
      final = snapshot[13];
      for (let row = 0; row < snapshot[0].length; row += 32) {
        const next = snapshot[0].subarray(row, row + 32);
        const old = previousActors.subarray(row, row + 32);
        assert.equal(next[0], old[0]);
        const radius = 2.8 - 1.3 + 0.68 * next[14];
        const relative = [old[1] - center.x, old[2] - center.y, old[3] - center.z];
        const movement = [next[1] - old[1], next[2] - old[2], next[3] - old[3]];
        const oldDistance = Math.hypot(...relative);
        const closestTime = Math.max(
          0,
          Math.min(
            1,
            -relative.reduce((dot, axis, i) => dot + axis * movement[i], 0) /
              Math.max(
                0.000001,
                movement.reduce((sum, axis) => sum + axis ** 2, 0),
              ),
          ),
        );
        const nearest = Math.hypot(...relative.map((axis, i) => axis + closestTime * movement[i]));
        assert.ok(
          nearest >= Math.min(radius, oldDistance) - 0.001,
          'Flight cannot cut through a visitor',
        );
        if (nearest < radius + 0.25 && Math.hypot(...movement) > 0.02) bypassCount++;
      }
      previousActors = snapshot[0];
      for (let row = 0; row < final.length; row += 3)
        if (final[row] === 3 && !starts.has(final[row + 1])) starts.set(final[row + 1], step);
      if (final.every((phase, i) => i % 3 !== 0 || phase === 4)) break;
    }
    assert.ok(bypassCount > 5, 'The fixture exercises travel near the solid visitor');
    assert.equal(starts.size, 5);
    assert.equal(new Set(starts.values()).size, 5);
    assert.ok(final.every((progress, i) => i % 3 !== 2 || progress >= 6.28));
  }
  assert.deepEqual([...counts].sort(), [1, 2, 3, 4, 5]);
}

const bytes = await readFile(new URL('./wasm/ecology.wasm', import.meta.url));
await verifyVisitorCohort(bytes);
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
const inspectionCenter = { x: 3, y: 7.2, z: -2.5 };
core.setVisitor(inspectionCenter, 2.8);
let travel = 0;
let previousAngle;
let previous;
for (let i = 0; i < 340; i++) {
  core.step(0.04);
  s = core.snapshot();
  const [phase, id] = s[13];
  const actor = s[0];
  const pose = [actor[1], actor[2], actor[3]];
  if (previous) assert.ok(Math.hypot(...pose.map((value, j) => value - previous[j])) < 0.14);
  previous = pose;
  if (phase >= 3) {
    assert.equal(id, 1);
    const x = actor[1] - inspectionCenter.x;
    const z = actor[3] - inspectionCenter.z;
    const angle = Math.atan2(z, x);
    if (previousAngle !== undefined)
      travel += Math.atan2(Math.sin(angle - previousAngle), Math.cos(angle - previousAngle));
    previousAngle = angle;
    assert.ok((Math.sin(actor[4]) * x + Math.cos(actor[4]) * z) / Math.hypot(x, z) > 0.98);
  }
  if (phase === 4) break;
}
assert.equal(s[13][0], 4, 'The Rust creature completes its inspection');
assert.ok(travel >= 6.1, 'The actual actor travels a full circuit');
core.command(0);
assert.equal(core.snapshot()[13].length, 0);
const building = city.buildingBounds[0];
core.setVisitor(
  { x: (building.minX + building.maxX) / 2, y: 7.2, z: (building.minZ + building.maxZ) / 2 },
  2.8,
);
core.step(1);
assert.deepEqual(
  [...core.snapshot()[13]],
  [1, 0, 0],
  'A blocked circuit does not recruit a creature',
);
core.command(0);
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
