import assert from 'node:assert/strict';
import { spawn as spawnProcess } from 'node:child_process';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { root } from './tracker.mjs';

// Real Inspector pauses and step-over commands, decoded by Microsoft's DWARF backend.
const require = createRequire(import.meta.url),
  extensions = path.join(process.env.USERPROFILE || process.env.HOME, '.vscode/extensions');
const directory = (await readdir(extensions))
  .filter((n) => n.startsWith('ms-vscode.wasm-dwarf-debugging-'))
  .sort()
  .at(-1);
const { spawn } = require(path.join(extensions, directory, 'dwarf-debugging/index.js'));
const decoder = spawn({}),
  wasm = new URL('../wasm/ecology.debug.wasm', import.meta.url),
  bytes = await readFile(wasm);
let child, socket;
const records = [];
try {
  await decoder.rpc.sendMessage('hello', [], false);
  const sources = await decoder.rpc.sendMessage('addRawModule', 'step-core', wasm.href, {
    url: wasm.href,
    code: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  });
  const source = sources.find((s) => s.replaceAll('\\', '/').includes('/rust-ecology/src/lib.rs'));
  const code = (
    await readFile(new URL('../rust-ecology/src/lib.rs', import.meta.url), 'utf8')
  ).split(/\r?\n/);
  const line = code.findIndex((l) => l.includes('let d = dt as f32;'));
  const locations = await decoder.rpc.sendMessage('sourceLocationToRawLocation', {
    rawModuleId: 'step-core',
    sourceFileURL: source,
    lineNumber: line,
    columnNumber: -1,
  });
  child = spawnProcess(process.execPath, ['--inspect-brk=127.0.0.1:0', 'debug/replay.mjs'], {
    cwd: root,
    env: { ...process.env, ECOLOGY_BREAK: '1', ECOLOGY_SEED: '72', ECOLOGY_POPULATION: '30' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const address = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => reject(Error('Inspector startup timeout')), 15000);
    child.stderr.on('data', (b) => {
      stderr += b;
      const m = stderr.match(/ws:\/\/127\.0\.0\.1:\d+\/[^\s]+/);
      if (m) {
        clearTimeout(timer);
        resolve(m[0]);
      }
    });
    child.once('error', reject);
  });
  socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let serial = 0;
  const requests = new Map(),
    pauses = [],
    waiters = [],
    wasmScripts = [];
  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.id) {
      const pending = requests.get(data.id);
      if (pending) {
        clearTimeout(pending.timer);
        requests.delete(data.id);
        data.error
          ? pending.reject(Error(JSON.stringify(data.error)))
          : pending.resolve(data.result);
      }
    } else if (data.method === 'Debugger.paused') {
      const waiter = waiters.shift();
      if (waiter) waiter(data.params);
      else pauses.push(data.params);
    } else if (
      data.method === 'Debugger.scriptParsed' &&
      data.params.scriptLanguage === 'WebAssembly'
    )
      wasmScripts.push(data.params);
  });
  function send(method, params = {}) {
    const id = ++serial;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Inspector request timeout: ' + method)), 15000);
      requests.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  function pause() {
    if (pauses.length) return Promise.resolve(pauses.shift());
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('No debugger pause')), 20000);
      waiters.push((data) => {
        clearTimeout(timer);
        resolve(data);
      });
    });
  }
  await send('Debugger.enable');
  await send('Runtime.runIfWaitingForDebugger');
  await pause();
  await send('Debugger.resume');
  await pause(); // ECOLOGY_BREAK after the real WASM is loaded.
  assert.ok(wasmScripts.length);
  const script = wasmScripts.at(-1),
    offset = script.codeOffset || 0;
  const breakpoint = await send('Debugger.setBreakpoint', {
    location: {
      scriptId: script.scriptId,
      lineNumber: 0,
      columnNumber: locations[0].startOffset + offset,
    },
  });
  await send('Debugger.resume');
  let stopped = await pause();
  assert.ok(
    stopped.hitBreakpoints.includes(breakpoint.breakpointId),
    'The real Rust movement breakpoint was hit',
  );
  await send('Debugger.removeBreakpoint', { breakpointId: breakpoint.breakpointId });
  for (let i = 0; i < 100; i++) {
    const frame = stopped.callFrames[0];
    if (frame.location.scriptId !== script.scriptId) break;
    const mapped = await decoder.rpc.sendMessage('rawLocationToSourceLocation', {
      rawModuleId: 'step-core',
      codeOffset: frame.location.columnNumber - offset,
      inlineFrameIndex: 0,
    });
    const rust = mapped.find((l) => l.sourceFileURL === source);
    if (rust && records.at(-1)?.line !== rust.lineNumber + 1)
      records.push({
        line: rust.lineNumber + 1,
        function: frame.functionName,
        code: code[rust.lineNumber]?.trim(),
        wasmOffset: frame.location.columnNumber,
      });
    if (records.length >= 3) break;
    await send('Debugger.stepOver');
    stopped = await pause();
  }
  assert.ok(records.length >= 3, 'Step-over reaches at least three distinct Rust source lines');
  const output = path.join(root, process.env.ECOLOGY_DEBUG_RUN || 'debug/artifacts');
  await mkdir(output, { recursive: true });
  await writeFile(
    path.join(output, 'rust-stepping.json'),
    JSON.stringify({ seed: 72, source, records }, null, 2),
  );
  console.log(
    JSON.stringify({
      inspector: 'Node/V8',
      decoder: 'microsoft/vscode-dwarf-debugging',
      seed: 72,
      steppedRustLines: records.map((r) => r.line),
      breakpointHit: true,
    }),
  );
} finally {
  socket?.close();
  child?.kill();
  await decoder.dispose();
}
