import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { RustCore } from '../rust-engine.js';
import { createHabitat } from '../habitat.js';
import { createEcology } from '../ecology.js';
import { rustConfiguration } from '../rust-configuration.js';
import { WATER_NETWORK, containsWater } from '../water-network.js';
const city = createHabitat(new T.Scene(), { railway: true });
const ecology = createEcology(city.group, {
  buildingBounds: city.buildingBounds,
  waterNetwork: city.waterNetwork,
});
const config = rustConfiguration(ecology, city).configuration;
const bytes = await readFile(new URL('../wasm/ecology.wasm', import.meta.url));
const results = [];
for (const seed of [72, 915, 405]) {
  const core = await RustCore.load(bytes);
  core.init(seed);
  for (const c of config)
    core.configure(
      c.kind,
      c.kind === 3 ? WATER_NETWORK.stations.flatMap((s) => [s.x, -1.8, s.z, 3]) : c.data,
      c.stride,
    );
  core.ready();
  core.command(2, 0);
  for (let i = 0; i < 18; i++) core.command(7, 3);
  for (let i = 0; i < 8; i++) core.step(5);
  core.command(1, 1);
  core.step(5);
  let pairs = 0,
    overlaps = 0,
    close = 0,
    synchronous = 0,
    feeds = 0,
    feedingJoy = 0,
    minRatio = Infinity;
  const prior = new Map();
  let juveniles = 0;
  for (let second = 0; second < 65; second++) {
    core.step(1);
    const a = core.snapshot()[0],
      children = [];
    for (let j = 0; j < a.length; j += 32) {
      if (a[j + 25] >= 36) continue;
      const p = Array.from(a.slice(j + 1, j + 4)),
        old = prior.get(a[j]);
      assert.ok(p.every(Number.isFinite));
      assert.ok(containsWater(p[0], p[2]));
      assert.ok(p[1] >= -3.551 && p[1] <= -0.399, 'Juveniles stay underwater');
      children.push({
        id: a[j],
        p,
        size: a[j + 14],
        v: old ? p.map((x, k) => x - old[k]) : [0, 0, 0],
      });
      prior.set(a[j], p);
      feeds += second === 64 ? a[j + 23] : 0;
      if (a[j + 11] === 1 && a[j + 21] === 6 && a[j + 12] > 0.5) {
        assert.ok(a[j + 23] > 0, 'Juvenile joy follows actual feeding');
        feedingJoy++;
      }
    }
    juveniles = children.length;
    if (second < 15) continue;
    for (let i = 0; i < children.length; i++)
      for (let k = i + 1; k < children.length; k++) {
        const x = children[i],
          y = children[k],
          distance = Math.hypot(...x.p.map((v, j) => v - y.p[j]));
        if (distance > 1.5) continue;
        pairs++;
        const ratio = distance / (0.38 * (x.size + y.size));
        minRatio = Math.min(minRatio, ratio);
        if (ratio < 1.05) overlaps++;
        const speedX = Math.hypot(...x.v),
          speedY = Math.hypot(...y.v);
        if (speedX > 0.03 && speedY > 0.03 && distance < 1) {
          close++;
          if (x.v.reduce((sum, v, j) => sum + v * y.v[j], 0) / (speedX * speedY) > 0.995)
            synchronous++;
        }
      }
  }
  const result = {
    seed,
    juveniles,
    pairs,
    overlaps,
    overlapRate: overlaps / Math.max(1, pairs),
    close,
    synchronous,
    synchronousRate: synchronous / Math.max(1, close),
    minRatio,
    feeds,
    feedingJoy,
  };
  results.push(result);
  console.log(JSON.stringify(result));
  assert.ok(juveniles >= 50, 'Real multi-brood hatching creates a cohort');
  assert.ok(pairs > 100, 'Spacing is checked on genuinely nearby juveniles');
  assert.ok(result.overlapRate < 0.01, 'Juveniles avoid persistent body overlap');
  assert.ok(result.synchronousRate < 0.25, 'Nearby juveniles do not move in lockstep');
  assert.ok(feeds > 0, 'Spacing still allows actual feeding and nutrition growth');
  assert.ok(feedingJoy > 0, 'Successful juvenile feeding can visibly cause joy');
}
// Exploring independently must not turn time alone into nutrition or adulthood.
const unfed = await RustCore.load(bytes);
unfed.init(72);
for (const c of config) if (c.kind !== 3) unfed.configure(c.kind, c.data, c.stride);
unfed.ready();
unfed.command(2, 0);
unfed.command(7, 3);
for (let i = 0; i < 8; i++) unfed.step(5);
unfed.command(1, 1);
unfed.step(5);
const initial = unfed.snapshot()[0],
  births = new Map();
for (let j = 0; j < initial.length; j += 32)
  if (initial[j + 25] < 36) births.set(initial[j], Array.from(initial.slice(j + 1, j + 4)));
for (let i = 0; i < 12; i++) unfed.step(5);
let explorers = 0;
const final = unfed.snapshot()[0];
for (let j = 0; j < final.length; j += 32)
  if (births.has(final[j])) {
    assert.equal(final[j + 25], 0, 'No growth without actual feeding');
    assert.equal(final[j + 23], 0);
    const birth = births.get(final[j]);
    if (Math.hypot(...birth.map((p, k) => p - final[j + 1 + k])) > 0.5) explorers++;
  }
assert.ok(explorers >= 3, 'Unfed juveniles choose independent exploration targets');
console.log(JSON.stringify({ unfedExplorers: explorers, feedingRequiredForGrowth: true }));
