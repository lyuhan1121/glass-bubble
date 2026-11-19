import assert from 'node:assert/strict';
import { ActorPresentation } from '../actor-presentation.js';
const difference = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function snapshot(t, yaw, pitch = 0) {
  const a = new Float32Array(32);
  a[0] = 1;
  a[1] = t;
  a[4] = yaw;
  a[5] = pitch;
  a[14] = a[18] = 1;
  const arrays = [a];
  arrays[7] = Float32Array.of(t);
  return arrays;
}
const view = new ActorPresentation();
let old = null,
  oldRate = 0,
  oldPitchRate = 0,
  maxYawRate = 0,
  maxPitchRate = 0,
  maxYawAcceleration = 0,
  maxPitchAcceleration = 0;
for (let frame = 0; frame < 600; frame++) {
  const t = frame / 60;
  if (frame % 2 === 0)
    view.push(snapshot(t, Math.floor(t * 10) % 2 ? 2.9 : -2.9, Math.floor(t * 7) % 2 ? 1 : -1));
  const a = view.sample(t * 1000).actors;
  if (old) {
    const rate = difference(a[4], old[4]) * 60,
      pitchRate = (a[5] - old[5]) * 60;
    maxYawRate = Math.max(maxYawRate, Math.abs(rate));
    maxPitchRate = Math.max(maxPitchRate, Math.abs(pitchRate));
    if (frame > 3) {
      maxYawAcceleration = Math.max(maxYawAcceleration, Math.abs(rate - oldRate) * 60);
      maxPitchAcceleration = Math.max(
        maxPitchAcceleration,
        Math.abs(pitchRate - oldPitchRate) * 60,
      );
    }
    oldRate = rate;
    oldPitchRate = pitchRate;
  }
  old = a.slice();
}
console.log(JSON.stringify({ maxYawRate, maxPitchRate, maxYawAcceleration }));
assert.ok(maxYawRate <= 3.01, 'Body yaw must not instantly flip');
assert.ok(maxPitchRate <= 1.51, 'Body pitch must not snap up and down');
assert.ok(maxYawAcceleration <= 12.1, 'Body angular acceleration remains bounded');
assert.ok(maxPitchAcceleration <= 8.1, 'Pitch angular acceleration remains bounded');
const frozen = view.sample(11000, true).actors.slice();
assert.deepEqual(view.sample(12000, true).actors, frozen);
view.push(snapshot(0, 0.4, 0.1));
assert.ok(
  Math.abs(view.sample(13000).actors[4] - 0.4) < 1e-5,
  'Reset does not inherit angular momentum',
);
const turning = new ActorPresentation();
turning.push(snapshot(0, 0));
turning.sample(0);
for (let frame = 1; frame <= 240; frame++) {
  const t = frame / 60;
  turning.push(snapshot(t, Math.PI - 0.01));
  turning.sample(t * 1000);
}
assert.ok(
  Math.abs(difference(turning.actors[4], Math.PI - 0.01)) < 0.01,
  'A legitimate turn still completes; smoothing is not freezing',
);
