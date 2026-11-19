import assert from 'node:assert/strict';
import { statusFor, loadIssues, testFiles, fingerprint } from './tracker.mjs';
const issue = {
  status: 'green',
  tests: ['core', 'social'],
  resolution: 'fixed',
  evidence: { hashes: { source: 'old' } },
};
assert.equal(
  statusFor(
    issue,
    { source: 'new' },
    { core: { status: 'passed' }, social: { status: 'passed' } },
    { source: 'old' },
  ),
  'yellow',
  'Editing source during a run invalidates its results',
);
assert.equal(statusFor(issue, { source: 'new' }), 'yellow');
assert.equal(statusFor(issue, { source: 'old' }), 'green');
assert.equal(
  statusFor(issue, {}, { core: { status: 'passed' }, social: { status: 'failed' } }),
  'red',
);
assert.equal(statusFor(issue, {}, { core: { status: 'passed' } }), 'yellow');
assert.equal(
  statusFor(issue, {}, { core: { status: 'passed' }, social: { status: 'passed' } }),
  'green',
);
assert.equal(
  statusFor(
    { ...issue, resolution: '' },
    {},
    { core: { status: 'passed' }, social: { status: 'passed' } },
  ),
  'yellow',
);
const { issues } = await loadIssues(),
  ids = new Set();
for (const item of issues) {
  assert.ok(!ids.has(item.id));
  ids.add(item.id);
  assert.ok(['red', 'yellow', 'green'].includes(item.status));
  for (const id of item.tests) assert.ok(testFiles[id]);
  await fingerprint(item);
}
console.log(
  'PASS: changed source invalidates green, failing tests mark red, incomplete verification stays yellow, no duplicate issue IDs.',
);
