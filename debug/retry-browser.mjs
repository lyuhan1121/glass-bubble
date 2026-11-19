// Retest the sole failed check without discarding or rerunning unchanged passes.
// Reject reuse if any input of a previous passing check changed after its run began.
import assert from 'node:assert/strict';
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { root, loadIssues, fingerprint, updateReport, atomic } from './tracker.mjs';
const parent = JSON.parse(await readFile(path.join(root, 'debug/latest-run.json'), 'utf8'));
assert.equal(parent.results.browser.status, 'failed', 'Only retry a failed browser check');
for (const [id, result] of Object.entries(parent.results))
  if (id !== 'browser') assert.equal(result.status, 'passed', `${id} must already have passed`);
const started = Date.parse(
  parent.runId.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d\d\d)Z/, 'T$1:$2:$3.$4Z'),
);
assert.ok(Number.isFinite(started));
const baseline = {};
for (const issue of (await loadIssues()).issues) {
  const hashes = await fingerprint(issue);
  baseline[issue.id] = hashes;
  for (const file of Object.keys(hashes)) {
    if (file === 'debug/verify-browser.mjs') continue; // The sole failed test is being corrected and rerun.
    assert.ok(
      (await stat(path.join(root, file))).mtimeMs <= started,
      `${file} changed after parent run; run full regression instead`,
    );
  }
}
const runId = new Date().toISOString().replace(/[:.]/g, '-'),
  directory = `debug/runs/${runId}`;
await mkdir(path.join(root, directory), { recursive: true });
const results = Object.fromEntries(
  Object.entries(parent.results)
    .filter(([id]) => id !== 'browser')
    .map(([id, value]) => [id, { ...value, reusedFrom: parent.runId }]),
);
console.log(`Reusing ${Object.keys(results).length} unchanged passing checks from ${parent.runId}`);
let output = '';
const begin = Date.now();
const exit = await new Promise((resolve, reject) => {
  const child = spawn(
    process.execPath,
    [
      'debug/verify-browser.mjs',
      ...(process.argv.includes('--native-gpu') ? ['--native-gpu'] : []),
    ],
    {
      cwd: root,
      env: { ...process.env, ECOLOGY_DEBUG_RUN: directory },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  const timer = setTimeout(() => child.kill(), 300000);
  child.stdout.on('data', (b) => {
    output += b;
    process.stdout.write(b);
  });
  child.stderr.on('data', (b) => {
    output += b;
    process.stderr.write(b);
  });
  child.on('error', reject);
  child.on('close', (code, signal) => {
    clearTimeout(timer);
    resolve({ code, signal });
  });
});
await writeFile(path.join(root, directory, 'browser.log'), output);
results.browser = {
  status: exit.code === 0 ? 'passed' : 'failed',
  ...exit,
  ms: Date.now() - begin,
  log: `${directory}/browser.log`,
};
const record = {
  runId,
  reusedFrom: parent.runId,
  reuseGuard:
    'All non-browser tracked files predate the parent run; SHA256 verified before and after browser retry',
  results,
};
await atomic(`${directory}/results.json`, JSON.stringify(record, null, 2));
await atomic('debug/latest-run.json', JSON.stringify(record, null, 2));
const report = await updateReport({ results, runId, baseline });
console.log(`Saved ${directory}/results.json`);
if (exit.code !== 0 || report.issues.some((i) => i.tests.length && i.status !== 'green'))
  process.exitCode = 1;
