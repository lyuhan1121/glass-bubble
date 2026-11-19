import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
for (const issue of [
  {
    id: 'ECO-013',
    title: '水域出口側向慣性使個體卡在道路高度',
    status: 'red',
    reproduce:
      'release WASM，railway=true，seed=72，1000 隻，關閉自動季節；id=481 在約第 15 秒位於 (1.849,2.116,0.830)，連續 10 秒不移動。probe-motion.mjs。',
    resolution: '',
    next: '修正通過出口時的側向慣性碰撞；保持出入口與道路邊界，重跑完整回歸。',
    tests: ['motion', 'water', 'space', 'core', 'browser'],
    files: ['rust-ecology/src/lib.rs', 'wasm/ecology.wasm', 'debug/probe-motion.mjs'],
    locations: [{ file: 'rust-ecology/src/lib.rs', anchor: '!self.water.through_opening(c.p)' }],
  },
  {
    id: 'ECO-014',
    title: '批次顯示的璃泡獸身體與尾部沒有柔軟變形',
    status: 'red',
    reproduce:
      'RustCrowdView 的細節模型池外，body 與 tails 只有固定變換，翼膜僅整片旋轉；數量超過 6 隻或遠處個體移動時僵硬。',
    resolution: '',
    next: '加入批次 GPU 連續變形、保持原本模型輪廓與生命規則，驗證 shader 編譯、時間變化及暫停。',
    tests: ['motion-view', 'browser'],
    files: ['rust-crowd-view.js'],
    locations: [{ file: 'rust-crowd-view.js', anchor: 'this.part(this.body' }],
  },
])
  if (!ledger.issues.some((i) => i.id === issue.id)) ledger.issues.push(issue);
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
