import assert from 'node:assert/strict';
import { ActorPresentation } from '../actor-presentation.js';
function snapshot(time, rows) {
  const actors = new Float32Array(rows.length * 32);
  for (let i = 0; i < rows.length; i++) {
    const [id, x, y, z] = rows[i];
    actors[i * 32] = id;
    actors.set([x, y, z], i * 32 + 1);
    actors[i * 32 + 14] = actors[i * 32 + 18] = 1;
  }
  const arrays = [actors];
  arrays[7] = Float32Array.of(time);
  return arrays;
}
const p = new ActorPresentation();
p.push(snapshot(0, [[1, 0, 0, 0]]));
p.sample(0);
p.push(snapshot(1, [[1, 1, 0, 0]]));
p.push(snapshot(2, [[1, 1, 0, 1]]));
let previous = [0, 0, 0],
  cornerSeen = false,
  maxStep = 0;
for (let frame = 1; frame <= 180; frame++) {
  const { actors } = p.sample((frame * 1000) / 60);
  const pos = Array.from(actors.slice(1, 4));
  const step = Math.hypot(...pos.map((x, k) => x - previous[k]));
  maxStep = Math.max(maxStep, step);
  assert.ok(step <= 0.1001, 'Displayed motion respects the speed budget');
  if (pos[2] > 1e-5) {
    assert.ok(
      Math.abs(pos[0] - 1) < 1e-5,
      'Queued path follows its corner instead of a diagonal shortcut',
    );
    cornerSeen = true;
  }
  previous = pos;
}
assert.ok(cornerSeen);
assert.ok(previous[2] > 0.99);
// A blocked tab must resume with bounded movement, not consume seconds in one frame.
p.push(snapshot(10, [[1, 20, 0, 1]]));
const before = previous;
const delayed = p.sample(30000).actors.slice(1, 4);
assert.ok(Math.hypot(...before.map((x, k) => x - delayed[k])) <= 0.301);
// Reordered IDs must never interpolate one animal from another animal's pose.
const q = new ActorPresentation();
q.push(
  snapshot(0, [
    [1, 0, 0, 0],
    [2, 20, 0, 0],
  ]),
);
q.sample(0);
q.push(
  snapshot(1, [
    [2, 20, 0, 0],
    [1, 0, 0, 0],
  ]),
);
const reordered = q.sample(16).actors;
assert.equal(reordered[0], 2);
assert.equal(reordered[1], 20);
assert.equal(reordered[33], 0);
const frozen = q.sample(100, true),
  again = q.sample(1000, true);
assert.deepEqual(Array.from(frozen.actors), Array.from(again.actors));
assert.equal(frozen.time, again.time);
q.push(snapshot(0, [[1, 5, 0, 0]]));
assert.equal(q.sample(1100).actors[1], 5, 'Explicit simulation reset clears old poses');
console.log(
  JSON.stringify({
    timestampedPath: true,
    noCornerShortcut: true,
    blockedTabBounded: true,
    stableIDs: true,
    pause: true,
    reset: true,
    maxStep,
  }),
);
