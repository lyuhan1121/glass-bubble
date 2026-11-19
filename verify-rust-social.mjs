import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { RustCore } from './rust-engine.js';

// Exercise the actual WASM social simulation without graphics or synthetic moods.
const core = await RustCore.load(await readFile(new URL('./wasm/ecology.wasm', import.meta.url)));
core.init(72);
core.ready();
core.command(2, 0);
core.command(100, 1000);
let largestGroup = 0,
  anger = false,
  refusalAnger = false,
  unfairGameAnger = false,
  differentPeerAnger = false;
const refusedBy = new Map();
const visibleMoods = new Set();
for (let step = 0; step < 1200; step++) {
  core.step(0.05);
  const [actors] = core.snapshot(),
    groups = new Map();
  for (let j = 0; j < actors.length; j += 32) {
    if (actors[j + 12] > 0.5) visibleMoods.add(actors[j + 11]);
    assert.ok(
      actors[j + 20] >= actors[j + 19] * 0.2 - 1e-4,
      'Every animal retains its seasonal normal-time floor',
    );
    if (actors[j + 22]) groups.set(actors[j + 22], (groups.get(actors[j + 22]) || 0) + 1);
    if (actors[j + 11] === 2) {
      anger = true;
      if (actors[j + 21] === 3) {
        refusalAnger = true;
        const previous = refusedBy.get(actors[j]);
        if (previous && previous !== actors[j + 28]) differentPeerAnger = true;
      }
      if (actors[j + 21] === 4) unfairGameAnger = true;
    }
    if (actors[j + 21] === 2) refusedBy.set(actors[j], actors[j + 28]);
  }
  for (const count of groups.values()) {
    assert.ok(count >= 2 && count <= 5);
    largestGroup = Math.max(largestGroup, count);
  }
}
assert.ok(largestGroup >= 3, 'Real invitations form multiplayer games');
assert.ok(anger && refusalAnger, 'Repeated refusals cause anger');
assert.ok(unfairGameAnger, 'Unequal real game turns can cause anger');
assert.ok(differentPeerAnger, 'Rejections from different partners accumulate frustration');
for (const mood of [1, 2, 3])
  assert.ok(
    visibleMoods.has(mood),
    'Real social interactions visibly activate joy, anger and sadness',
  );
const stats = core.snapshot()[7];
core.command(100, 5);
for (let i = 0; i < 200; i++) core.step(0.05);
const actors = core.snapshot()[0];
for (let j = 0; j < actors.length; j += 32) assert.equal(actors[j + 11], 0);
console.log(
  JSON.stringify({
    largestGroup,
    refusalAnger,
    unfairGameAnger,
    differentPeerAnger,
    arguments: stats[12],
    normalFloor20: true,
    underSixDisabled: true,
  }),
);
