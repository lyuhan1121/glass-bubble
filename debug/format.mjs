import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { root, updateReport } from './tracker.mjs';
const prettier = spawnSync(
  process.execPath,
  [
    'node_modules/prettier/bin/prettier.cjs',
    '--write',
    'rust-*.js',
    'build-rust.mjs',
    'verify-rust-*.mjs',
    'debug/*.mjs',
    'debug/dashboard.js',
    '.vscode/*.json',
  ],
  { cwd: root, stdio: 'inherit' },
);
const rustfmt = path.join(
  process.env.USERPROFILE || process.env.HOME,
  '.cargo/bin',
  process.platform === 'win32' ? 'rustfmt.exe' : 'rustfmt',
);
const rust = spawnSync(rustfmt, ['--edition', '2021', 'rust-ecology/src/lib.rs'], {
  cwd: root,
  stdio: 'inherit',
});
await updateReport();
if (prettier.status !== 0 || rust.status !== 0) process.exitCode = 1;
