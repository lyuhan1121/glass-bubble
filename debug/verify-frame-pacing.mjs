import assert from 'node:assert/strict';
import { ActorPresentation } from '../actor-presentation.js';
const view = new ActorPresentation();
const deliveries = [];
let arrival = 0;
for (let k = 0; k < 270; k++) {
  const t = k / 30;
  arrival = Math.max(arrival + 0.0001, t + [0, 0.055, 0.008, 0.045, 0.012, 0.05][k % 6]);
  const actors = new Float32Array(32);
  actors[0] = 1;
  actors[1] = t * 2;
  actors[14] = actors[18] = 1;
  const arrays = [actors];
  arrays[7] = Float32Array.of(t);
  deliveries.push({ arrival, arrays });
}
let next = 0,
  last = null,
  zero = 0,
  count = 0;
const speeds = [];
for (let frame = 0; frame < 480; frame++) {
  const t = frame / 60;
  while (next < deliveries.length && deliveries[next].arrival <= t)
    view.push(deliveries[next++].arrays);
  const x = view.sample(t * 1000).actors[1];
  if (t > 0.7 && last !== null) {
    const speed = (x - last) * 60;
    speeds.push(speed);
    count++;
    if (speed < 0.2) zero++;
  }
  last = x;
}
const mean = speeds.reduce((s, x) => s + x, 0) / speeds.length;
const deviation = Math.sqrt(speeds.reduce((s, x) => s + (x - mean) ** 2, 0) / speeds.length);
console.log(JSON.stringify({ count, zero, zeroShare: zero / count, meanSpeed: mean, deviation }));
assert.ok(
  zero / count < 0.02,
  'Moving display must not repeatedly freeze between delayed snapshots',
);
assert.ok(deviation < 0.25, 'Displayed velocity should remain stable under delivery jitter');
