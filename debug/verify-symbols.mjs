import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url),
  file = new URL('../wasm/ecology.debug.wasm', import.meta.url);
const bytes = await readFile(file),
  module = await WebAssembly.compile(bytes);
for (const section of ['.debug_info', '.debug_line', '.debug_abbrev'])
  assert.ok(WebAssembly.Module.customSections(module, section).length, `Missing ${section}`);
const release = await WebAssembly.compile(
  await readFile(new URL('../wasm/ecology.wasm', import.meta.url)),
);
assert.equal(
  WebAssembly.Module.customSections(release, '.debug_info').length,
  0,
  'Release remains optimized without debug symbols',
);
const extensions = path.join(process.env.USERPROFILE || process.env.HOME, '.vscode', 'extensions');
const directory = (await readdir(extensions))
  .filter((n) => n.startsWith('ms-vscode.wasm-dwarf-debugging-'))
  .sort()
  .at(-1);
assert.ok(directory, 'Install the recommended ms-vscode.wasm-dwarf-debugging extension first');
const { spawn } = require(path.join(extensions, directory, 'dwarf-debugging', 'index.js'));
const worker = spawn({});
try {
  await worker.rpc.sendMessage('hello', [], false);
  const sourceFiles = await worker.rpc.sendMessage('addRawModule', 'ecology-debug', file.href, {
    url: file.href,
    code: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  });
  const source = sourceFiles.find((s) =>
    s.replaceAll('\\', '/').includes('/rust-ecology/src/lib.rs'),
  );
  assert.ok(
    source,
    `Rust source missing: ${sourceFiles.filter((s) => s.endsWith('lib.rs')).slice(0, 4)}`,
  );
  const lines = await worker.rpc.sendMessage('getMappedLines', 'ecology-debug', source);
  assert.ok(lines.length > 100, 'The DWARF decoder resolves individual Rust source lines');
  const text = await readFile(new URL('../rust-ecology/src/lib.rs', import.meta.url), 'utf8');
  const bodyLine = text.split(/\r?\n/).findIndex((l) => l.includes('let d = dt as f32;'));
  const raw = await worker.rpc.sendMessage('sourceLocationToRawLocation', {
    rawModuleId: 'ecology-debug',
    sourceFileURL: source,
    lineNumber: bodyLine,
    columnNumber: -1,
  });
  assert.ok(raw.length, 'A movement source breakpoint maps to real WASM offsets');
  const mapped = await worker.rpc.sendMessage('rawLocationToSourceLocation', {
    rawModuleId: 'ecology-debug',
    codeOffset: raw[0].startOffset,
    inlineFrameIndex: 0,
  });
  assert.ok(
    mapped.some((l) => l.sourceFileURL === source && l.lineNumber === bodyLine),
    'WASM offset maps back to the expected source line',
  );
  console.log(
    JSON.stringify({
      debugBytes: bytes.length,
      mappedRustLines: lines.length,
      breakpointLine: bodyLine + 1,
      source,
      sourceRoundTrip: true,
    }),
  );
} finally {
  await worker.dispose();
}
