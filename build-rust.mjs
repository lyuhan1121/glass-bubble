import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const home = process.env.USERPROFILE || process.env.HOME || '';
const bundled = path.join(
  home,
  '.cargo',
  'bin',
  process.platform === 'win32' ? 'cargo.exe' : 'cargo',
);
const cargo = existsSync(bundled) ? bundled : 'cargo';
const debug = process.argv.includes('--debug'),
  profile = debug ? 'debug' : 'release';
const args = [
  'build',
  '--manifest-path',
  'rust-ecology/Cargo.toml',
  '--target',
  'wasm32-unknown-unknown',
  '--offline',
];
if (!debug) args.push('--release');
const result = spawnSync(cargo, args, { cwd: root, stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status || 1);
mkdirSync(path.join(root, 'wasm'), { recursive: true });
const output = debug ? 'ecology.debug.wasm' : 'ecology.wasm';
copyFileSync(
  path.join(
    root,
    'rust-ecology',
    'target',
    'wasm32-unknown-unknown',
    profile,
    'glass_bubble_ecology.wasm',
  ),
  path.join(root, 'wasm', output),
);
console.log(`Built wasm/${output}${debug ? ' (unoptimized, DWARF source/line information)' : ''}.`);
