import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
if (!ledger.issues.some((i) => i.id === 'ECO-015'))
  ledger.issues.push({
    id: 'ECO-015',
    title: '幼體追逐相同食物而重疊，體態與游動節奏同步',
    status: 'red',
    reproduce:
      '幼體群體孵化後在同一水域覓食；最近食物目標沒有負載分流與間距避讓；完整模型共用 time，批次模型以位置當相位，靠近或重疊時同步。',
    resolution: '',
    next: '加入凍結位置的空間鄰近避讓、食物分流、個別探索與速度節奏；動畫以穩定個體 ID 設定相位及速率，驗證暫停、詳細／批次切換與成長。',
    tests: ['juveniles', 'motion-view', 'core', 'water', 'motion', 'browser'],
    files: ['rust-ecology/src/lib.rs', 'wasm/ecology.wasm', 'rust-crowd-view.js', 'crowd-water.js'],
    locations: [
      { file: 'rust-ecology/src/lib.rs', anchor: 'if !c.grown() {' },
      { file: 'rust-crowd-view.js', anchor: 'animateBubble(m,' },
    ],
  });
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
