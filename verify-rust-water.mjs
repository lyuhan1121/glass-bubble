import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import * as T from 'three';
import { RustCore } from './rust-engine.js';
import { createHabitat } from './habitat.js';
import { createEcology } from './ecology.js';
import { rustConfiguration } from './rust-configuration.js';
import { WATER_NETWORK, containsWater, isStationOpening } from './water-network.js';
const network = WATER_NETWORK,
  city = createHabitat(new T.Scene(), { railway: true }),
  ecology = createEcology(city.group, {
    buildingBounds: city.buildingBounds,
    waterNetwork: city.waterNetwork,
  });
const core = await RustCore.load(await readFile(new URL('./wasm/ecology.wasm', import.meta.url)));
core.init(72);
for (const c of rustConfiguration(ecology, city).configuration)
  core.configure(c.kind, c.data, c.stride);
core.ready();
core.command(2, 0);
assert.equal(network.stations.length, 9);
assert.equal(network.portals.length, 18);
for (const [start, end] of [
  [0, 1],
  [1, 2],
  [0, 3],
  [3, 6],
  [1, 4],
  [4, 7],
  [2, 5],
  [5, 8],
  [0, 8],
  [8, 0],
]) {
  core.command(103, end, start);
  const s = core.snapshot();
  assert.equal(s[7][19], 0, `Rust route reaches station ${start} -> ${end}`);
  const points = s[12];
  for (let i = 0; i < points.length; i += 3)
    assert.ok(
      containsWater(points[i], points[i + 2]),
      'Turn-by-turn route stays in actual tunnels',
    );
}
const reached = new Set([0]);
let changed = true;
while (changed) {
  changed = false;
  for (const e of network.edges) {
    if (reached.has(e.a) && !reached.has(e.b)) {
      reached.add(e.b);
      changed = true;
    }
    if (reached.has(e.b) && !reached.has(e.a)) {
      reached.add(e.a);
      changed = true;
    }
  }
}
assert.equal(reached.size, network.nodes.length, 'All bends and station nodes are connected');
assert.ok(
  new Set(
    network.edges.map((e) =>
      network.nodes[e.a].x === network.nodes[e.b].x ? 'vertical' : 'horizontal',
    ),
  ).size === 2,
);
const nearest = (x, z) =>
  network.stations.reduce(
    (best, s) =>
      Math.hypot(s.x - x, s.z - z) <
      Math.hypot(network.stations[best].x - x, network.stations[best].z - z)
        ? s.id
        : best,
    0,
  );
const foodCounts = Array(9).fill(0);
for (const f of ecology.foods) {
  foodCounts[nearest(f.origin.x, f.origin.z)]++;
  assert.ok(containsWater(f.origin.x, f.origin.z));
}
assert.ok(Math.max(...foodCounts) - Math.min(...foodCounts) <= 1);
assert.ok(
  ecology.flowers.every(
    (f) => !isStationOpening(f.plant.position.x, f.plant.position.z, network, 1.1),
  ),
  'Flowers leave station exits clear',
);
const roof = city.roof.children.find((o) => o.name === 'Railway-roof').geometry.attributes.position;
for (const p of network.portals) {
  for (let j = 0; j < roof.count; j += 3) {
    if (roof.getY(j) !== roof.getY(j + 1) || roof.getY(j) < 1) continue;
    const x0 = Math.min(roof.getX(j), roof.getX(j + 1), roof.getX(j + 2)),
      x1 = Math.max(roof.getX(j), roof.getX(j + 1), roof.getX(j + 2)),
      z0 = Math.min(roof.getZ(j), roof.getZ(j + 1), roof.getZ(j + 2)),
      z1 = Math.max(roof.getZ(j), roof.getZ(j + 1), roof.getZ(j + 2));
    assert.ok(
      !(p.x > x0 + 1e-4 && p.x < x1 - 1e-4 && p.z > z0 + 1e-4 && p.z < z1 - 1e-4),
      'Exit shafts are actual holes in the roof',
    );
  }
}
// Manual controls must use the same spatial allocation as natural reproduction.
for (let i = 0; i < 3; i++) core.command(7, 0);
const manualCounts = Array.from({ length: 9 }, (_, i) => core.snapshot()[11][i * 9 + 6]);
assert.ok(
  Math.min(...manualCounts) > 0 && Math.max(...manualCounts) - Math.min(...manualCounts) <= 1,
  'Repeated manual demonstrations distribute clutches across the network',
);
core.step(9);
const manualEggs = core.snapshot()[5],
  manualStations = new Set();
for (let i = 0; i < manualEggs.length; i += 7)
  manualStations.add(nearest(manualEggs[i], manualEggs[i + 2]));
assert.equal(manualStations.size, 9, 'Manual eggs actually appear throughout the network');
core.command(100, 180);
core.command(102);
const usedPortals = new Set(),
  feeding = Array(9).fill(0),
  last = new Map();
const slotRooms = city.roosts.flatMap((room) => room.slots.map(() => room));
let steps = 0;
const started = performance.now();
for (let i = 0; i < 2400; i++) {
  core.step(0.05);
  steps++;
  if (i % 10) continue;
  const a = core.snapshot()[0];
  for (let j = 0; j < a.length; j += 32) {
    const x = a[j + 1],
      y = a[j + 2],
      z = a[j + 3],
      id = a[j];
    assert.ok(Number.isFinite(x + y + z));
    if (y < 0.2)
      assert.ok(containsWater(x, z, network), 'Swimmers remain inside the real tunnel footprint');
    if (y > 0.35 && y < 2.35)
      assert.ok(
        isStationOpening(x, z, network) ||
          (a[j + 27] >= 0 && slotRooms[a[j + 27]]?.bounds.containsPoint(new T.Vector3(x, y, z))),
        `Creatures pass through openings or their assigned ground-floor room, not solid ground: ${JSON.stringify({ id, x, y, z, slot: a[j + 27], room: slotRooms[a[j + 27]]?.bounds, activity: a[j + 10] })}`,
      );
    const previous = last.get(id);
    if (y < -0.35 && previous?.y >= -0.35) usedPortals.add(a[j + 31]);
    if (previous && a[j + 23] > previous.feeds) feeding[a[j + 30]] += a[j + 23] - previous.feeds;
    last.set(id, { y, feeds: a[j + 23] });
  }
}
const foraging = core.snapshot()[11],
  entries = Array.from({ length: 9 }, (_, i) => foraging[i * 9 + 7]);
const foragingMs = (performance.now() - started) / steps;
assert.ok(
  entries.every((n) => n > 0),
  `Every station is actually used: ${entries}`,
);
const exits = Array.from({ length: 9 }, (_, i) => foraging[i * 9 + 8]);
assert.ok(
  exits.every((n) => n > 0),
  `Recovery leads to real exits at every station: ${exits}`,
);
assert.ok(usedPortals.size === 18, `Both exits at each station are used: ${[...usedPortals]}`);
assert.ok(
  feeding.every((n) => n > 0),
  `Real feeding occurs at every station: ${feeding}`,
);
core.command(0);
core.command(100, 180);
core.command(1, 3);
core.command(101, 59.98);
core.command(2, 1);
core.step(0.05);
core.command(2, 0);
const breeding = core.snapshot()[11],
  broods = Array.from({ length: 9 }, (_, i) => breeding[i * 9 + 6]);
assert.ok(Math.min(...broods) > 0);
assert.ok(
  Math.max(...broods) - Math.min(...broods) <= 1,
  `Balanced actual brood destinations: ${broods}`,
);
for (let i = 0; i < 2400; i++) core.step(0.05);
let s = core.snapshot();
const eggs = new Set();
for (let i = 0; i < s[5].length; i += 7) {
  assert.ok(containsWater(s[5][i], s[5][i + 2]));
  eggs.add(nearest(s[5][i], s[5][i + 2]));
}
assert.equal(eggs.size, 9, 'Actual eggs/fusions form in all nine station areas');
core.command(1, 1);
core.step(8);
s = core.snapshot();
const hatchStations = new Set();
for (let j = 0; j < s[0].length; j += 32)
  if (s[0][j + 24] > 0) hatchStations.add(nearest(s[0][j + 1], s[0][j + 3]));
assert.equal(hatchStations.size, 9, 'Summer offspring hatch across all stations');
console.log(
  JSON.stringify({
    stations: 9,
    portals: 18,
    connectedNodes: reached.size,
    foodCounts,
    entries,
    exits,
    usedPortals: usedPortals.size,
    feeding,
    broods,
    hatchStations: hatchStations.size,
    meanForagingStepMs: +foragingMs.toFixed(3),
  }),
);
