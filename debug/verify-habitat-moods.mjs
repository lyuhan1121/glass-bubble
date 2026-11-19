import assert from 'node:assert/strict';
import { report } from './probe-habitat-moods.mjs';

for (const result of report.results) {
  assert.ok(result.outsideShare > 0.02, 'Exploration extends beyond predator-flower bounds');
  assert.ok(result.longestHidden <= 4, 'Threat contact cannot sustain indefinite invisibility');
  assert.ok(
    result.visibleShare > 0.35,
    'Real social moods are more observable than the 29–30% baseline',
  );
  for (const kind of [1, 2, 3])
    assert.ok(result.kinds[kind] > 0, 'Joy, anger and sadness remain reachable');
}
