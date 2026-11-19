import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { root, atomic, testFiles, updateReport, loadIssues, fingerprint } from './tracker.mjs';
let baseline;
const runId = new Date().toISOString().replace(/[:.]/g, '-'),
  directory = `debug/runs/${runId}`,
  results = {};
await mkdir(path.join(root, directory), { recursive: true });
async function run(id, args, timeout = 180000) {
  console.log(`START ${id}`);
  const started = Date.now();
  let output = '';
  const result = await new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      env: { ...process.env, ECOLOGY_DEBUG_RUN: directory },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => {
      output += `\nTIMEOUT ${id}: exceeded ${timeout} ms; see the last recorded browser stage.\n`;
      child.kill();
    }, timeout);
    child.stdout.on('data', (b) => {
      output += b;
    });
    child.stderr.on('data', (b) => {
      output += b;
    });
    child.on('error', (error) => {
      output += error.stack;
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
  });
  const log = `${directory}/${id}.log`;
  await writeFile(path.join(root, log), output);
  results[id] = {
    status: result.code === 0 ? 'passed' : 'failed',
    code: result.code,
    signal: result.signal,
    ms: Date.now() - started,
    log,
  };
  console.log(`${results[id].status.toUpperCase()} ${id} (${results[id].ms} ms)`);
  if (result.code !== 0) console.log(output.slice(-2400));
  await atomic(`${directory}/results.json`, JSON.stringify({ runId, results }, null, 2));
  await atomic('debug/latest-run.json', JSON.stringify({ runId, results }, null, 2));
  await updateReport({ results, runId, baseline });
  return result.code === 0;
}
// Sequential, complete regression: later fixes must not silently drop earlier cases.
const release = await run('build-release', ['build-rust.mjs']);
const debug = await run('build-debug', ['build-rust.mjs', '--debug']);
if (release && debug) {
  baseline = {};
  for (const issue of (await loadIssues()).issues) baseline[issue.id] = await fingerprint(issue);
  for (const [id, file] of Object.entries(testFiles))
    await run(
      id,
      [
        file,
        ...(id === 'browser' && process.argv.includes('--native-gpu') ? ['--native-gpu'] : []),
      ],
      id === 'browser' ? 300000 : 180000,
    );
}
const report = await updateReport({ results, runId, baseline });
console.log(`Saved ${directory}/results.json and debug/STATUS.md`);
if (
  !release ||
  !debug ||
  Object.values(results).some((r) => r.status === 'failed') ||
  report.issues.some((i) => i.tests.length && i.status !== 'green')
)
  process.exitCode = 1;
