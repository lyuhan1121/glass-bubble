import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { loadIssues, fingerprint, testFiles, updateReport } from './tracker.mjs';
const id = process.argv[2],
  file = testFiles[id];
assert.ok(file, 'Known check ID required');
const previous = JSON.parse(await readFile('debug/latest-run.json', 'utf8'));
const baseline = {};
for (const issue of (await loadIssues()).issues) baseline[issue.id] = await fingerprint(issue);
const runId = new Date().toISOString().replace(/[:.]/g, '-') + '-retry-' + id,
  directory = 'debug/runs/' + runId;
await mkdir(directory, { recursive: true });
let output = '';
const started = Date.now();
const code = await new Promise((resolve) => {
  const child = spawn(process.execPath, [file], {
    cwd: process.cwd(),
    windowsHide: true,
    env: { ...process.env, ECOLOGY_DEBUG_RUN: directory },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const timer = setTimeout(() => child.kill(), 180000);
  child.stdout.on('data', (b) => (output += b));
  child.stderr.on('data', (b) => (output += b));
  child.on('error', (e) => (output += e.stack));
  child.on('close', (code) => {
    clearTimeout(timer);
    resolve(code);
  });
});
const log = directory + '/' + id + '.log';
await writeFile(log, output);
const results = {
  ...previous.results,
  [id]: { status: code === 0 ? 'passed' : 'failed', code, ms: Date.now() - started, log },
};
const report = {
  runId,
  results,
  reusedFrom: previous.runId,
  note: 'Only the named check was rerun; original logs retained. Source hashes checked before and after retry.',
};
await writeFile(directory + '/results.json', JSON.stringify(report, null, 2));
await writeFile('debug/latest-run.json', JSON.stringify(report, null, 2));
await updateReport({ results, runId, baseline });
console.log(output);
console.log(JSON.stringify({ id, code, runId }));
if (code !== 0) process.exit(1);
