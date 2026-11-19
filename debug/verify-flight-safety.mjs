import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { RustCore } from '../rust-engine.js';
import { createHabitat } from '../habitat.js';
import { createEcology } from '../ecology.js';
import { rustConfiguration } from '../rust-configuration.js';
import { isStationOpening } from '../water-network.js';
const city = createHabitat(new T.Scene(), { railway: true });
const ecology = createEcology(city.group, {
  buildingBounds: city.buildingBounds,
  waterNetwork: city.waterNetwork,
});
// Check every room, including outer facades, instead of only free-flight actors.
for (const room of city.roosts)
  for (const route of [room.restRoute, room.exitRoute])
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1],
        b = route[i];
      assert.ok(
        Math.abs(b.y - a.y) < 0.2 || Math.hypot(b.x - a.x, b.z - a.z) > 0.2,
        'Room routes contain no vertical elevator segments',
      );
    }
const bytes = await readFile(new URL('../wasm/ecology.wasm', import.meta.url));
const slotData = rustConfiguration(ecology, city).configuration.find((c) => c.kind === 5).data;
function hits(a, b, box) {
  let lo = 0,
    hi = 1;
  for (const [k, min, max] of [
    [0, box.minX, box.maxX],
    [1, box.minY ?? 1.65, box.top],
    [2, box.minZ, box.maxZ],
  ]) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) {
      if (a[k] <= min || a[k] >= max) return false;
    } else {
      const x = (min - a[k]) / d,
        y = (max - a[k]) / d;
      lo = Math.max(lo, Math.min(x, y));
      hi = Math.min(hi, Math.max(x, y));
      if (lo >= hi) return false;
    }
  }
  return true;
}
const wallBoxes = [];
city.group.traverse((mesh) => {
  if (!['RoomWallsAndHoleFrames', 'FloorSlabs'].includes(mesh.name)) return;
  for (let i = 0; i < mesh.count; i++) {
    const matrix = new T.Matrix4();
    mesh.getMatrixAt(i, matrix);
    matrix.premultiply(mesh.matrixWorld);
    const box = new T.Box3(
      new T.Vector3(-0.5, -0.5, -0.5),
      new T.Vector3(0.5, 0.5, 0.5),
    ).applyMatrix4(matrix);
    wallBoxes.push({
      minX: box.min.x,
      maxX: box.max.x,
      minZ: box.min.z,
      maxZ: box.max.z,
      minY: box.min.y,
      top: box.max.y,
    });
  }
});
const roomWalls = new Map(
  city.roosts.map((room) => [
    room,
    wallBoxes.filter(
      (b) =>
        b.minX < room.bounds?.max.x + 2 &&
        b.maxX > room.bounds?.min.x - 2 &&
        b.minZ < room.bounds?.max.z + 1 &&
        b.maxZ > room.bounds?.min.z - 1 &&
        b.minY < room.bounds?.max.y + 0.2 &&
        b.top > room.bounds?.min.y - 0.2,
    ),
  ]),
);
let vertical = 0,
  steep = 0,
  crossings = 0,
  moving = 0,
  slabCrossings = 0;
const examples = [],
  collisionExamples = [];
for (const seed of [72, 193]) {
  const core = await RustCore.load(bytes);
  core.init(seed);
  for (const c of rustConfiguration(ecology, city).configuration)
    core.configure(c.kind, c.data, c.stride);
  core.ready();
  core.command(2, 0);
  core.command(100, 500);
  let old = core.snapshot()[0];
  for (let tick = 0; tick < 4800; tick++) {
    core.step(0.05);
    const a = core.snapshot()[0];
    for (let j = 0; j < Math.min(a.length, old.length); j += 32) {
      if (a[j] !== old[j] || a[j + 17] !== 0 || a[j + 10] > 2) continue;
      const p = Array.from(old.slice(j + 1, j + 4)),
        q = Array.from(a.slice(j + 1, j + 4));
      const dx = q[0] - p[0],
        dy = q[1] - p[1],
        dz = q[2] - p[2];
      if (Math.hypot(dx, dy, dz) > 0.003) {
        moving++;
        if (Math.abs(dy) > 0.003 && Math.hypot(dx, dz) < Math.abs(dy) * 0.05) {
          vertical++;
          if (examples.length < 5)
            examples.push({ seed, tick, id: a[j], activity: a[j + 10], group: a[j + 22], p, q });
        }
      }
      // A fixed diagonal through the narrow shaft has its own no-spin path test.
      // Preserve the shallow-climb rule throughout open-air flight.
      const inShaft =
        p[1] > -0.65 && p[1] < 2.6 && isStationOpening(p[0], p[2], city.waterNetwork, -0.4);
      if (
        !inShaft &&
        a[j + 10] <= 1 &&
        a[j + 27] < 0 &&
        Math.abs(dy) > 0.003 &&
        Math.hypot(dx, dz) < Math.abs(dy) * 0.8
      )
        steep++;
      const room = a[j + 27] >= 0 ? city.roosts[slotData[a[j + 27] * 56 + 6]] : null;
      // A habitable tower's bounding box includes its open rooms and doorways.
      // Keep checking every other tower; the assigned room uses its real wall meshes.
      for (const [index, b] of city.buildingBounds.entries())
        if (index !== room?.building - 1 && hits(p, q, b)) {
          crossings++;
          if (collisionExamples.length < 8)
            collisionExamples.push({
              seed,
              tick,
              id: a[j],
              activity: a[j + 10],
              group: a[j + 22],
              slot: a[j + 27],
              p,
              q,
              building: index,
            });
          break;
        }
      if (!room && hits(p, q, { minX: -9.4, maxX: -5, minZ: -1.8, maxZ: 1.8, top: 22.65 }))
        crossings++;
      if (room)
        for (const b of roomWalls.get(room))
          if (hits(p, q, b)) {
            crossings++;
            if (collisionExamples.length < 8)
              collisionExamples.push({
                seed,
                tick,
                id: a[j],
                activity: a[j + 10],
                group: a[j + 22],
                slot: a[j + 27],
                p,
                q,
                wall: b,
              });
            break;
          }
      if (a[j + 27] < 0)
        for (const u of [0.25, 0.5, 0.75, 1]) {
          const r = p.map((x, k) => x + (q[k] - x) * u);
          if (r[1] > 0.35 && r[1] < 2.35 && !isStationOpening(r[0], r[2], city.waterNetwork)) {
            slabCrossings++;
            break;
          }
        }
    }
    old = a;
  }
}
console.log(
  JSON.stringify({
    moving,
    vertical,
    steep,
    crossings,
    slabCrossings,
    examples,
    collisionExamples,
  }),
);
assert.equal(slabCrossings, 0, 'Passages go through actual openings, never the covering slab');
assert.equal(crossings, 0, 'Swept movement never crosses actual building solids');
assert.equal(vertical, 0, 'Flying and diving never use a vertical elevator, including entrances');
assert.equal(steep, 0, 'Free flight never climbs nearly upright, including after edge reflection');
