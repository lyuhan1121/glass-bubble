import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { RustCore } from '../rust-engine.js';
const bytes = await readFile(new URL('../wasm/ecology.wasm', import.meta.url));
const core = await RustCore.load(bytes);
core.init(72);
core.ready();
core.command(2, 0);
core.command(100, 5);
core.command(3, 1);
const paths = new Map();
for (let tick = 0; tick < 400; tick++) {
  core.step(0.05);
  if (tick % 10) continue;
  const a = core.snapshot()[0];
  for (let j = 0; j < a.length; j += 32) {
    if (a[j + 10] !== 0) continue;
    if (!paths.has(a[j])) paths.set(a[j], []);
    paths.get(a[j]).push(Array.from(a.slice(j + 1, j + 4)));
  }
}
let curved = 0,
  windows = 0,
  diagonal = 0,
  moving = 0;
for (const path of paths.values()) {
  const v = path.slice(1).map((p, i) => p.map((x, k) => x - path[i][k]));
  for (let i = 8; i < v.length - 2; i++) {
    const a = v[i],
      b = v[i + 2],
      la = Math.hypot(...a),
      lb = Math.hypot(...b);
    if (la < 0.1 || lb < 0.1) continue;
    moving++;
    if (a.filter((x) => Math.abs(x) > 0.15 * la).length >= 2) diagonal++;
    const angle = Math.acos(
      Math.max(-1, Math.min(1, a.reduce((sum, x, k) => sum + x * b[k], 0) / (la * lb))),
    );
    windows++;
    if (angle > 0.07) curved++;
  }
}
console.log(
  JSON.stringify({
    curved,
    windows,
    curvedShare: curved / windows,
    diagonalShare: diagonal / moving,
  }),
);
assert.ok(
  curved / windows > 0.9,
  'Most one-second free-flight windows keep changing course instead of long straight rails',
);
assert.ok(diagonal / moving > 0.85, 'Creatures use multiple movement axes together');
for (const broad of [true, false]) {
  const water = await RustCore.load(bytes);
  water.init(72);
  water.configure(7, [0, -1.5, 0, 10, -1.5, 0, 10, -1.5, 10], 3);
  water.configure(8, [0, 1, 1.5, 1, 2, 1.5], 3);
  const half = broad ? 12 : 2.5;
  water.configure(9, [0, 0, 0, 0, half, half, 10, 0, 10, 2, half, half], 6);
  water.ready();
  water.command(2, 0);
  water.command(103, 1, 0);
  const s = water.snapshot(),
    points = s[12];
  assert.equal(s[7][19], 0);
  let length = 0;
  for (let j = 3; j < points.length; j += 3)
    length += Math.hypot(points[j] - points[j - 3], points[j + 2] - points[j - 1]);
  if (broad) {
    assert.ok(points[3] > 0.01 && points[5] > 0.01, 'Open water starts diagonally');
    assert.ok(length < 15, 'Open water does not force the L-shaped graph path');
  } else {
    assert.ok(length > 17, 'An obstructed diagonal still respects the actual L-shaped corridor');
    for (let j = 0; j < points.length; j += 3) {
      const x = points[j],
        z = points[j + 2],
        w = 1.05 + 0.001,
        h = half - 0.45 + 0.001;
      assert.ok(
        (Math.abs(x) <= h && Math.abs(z) <= h) ||
          (Math.abs(x - 10) <= h && Math.abs(z - 10) <= h) ||
          (x >= -w && x <= 10 + w && Math.abs(z) <= w) ||
          (Math.abs(x - 10) <= w && z >= -w && z <= 10 + w),
        'No diagonal cuts through dry ground',
      );
    }
  }
  console.log(JSON.stringify({ broadWater: broad, pathLength: length }));
}
