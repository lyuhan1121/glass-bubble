import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
if (!ledger.issues.some((i) => i.id === 'ECO-019'))
  ledger.issues.push({
    id: 'ECO-019',
    title: '長直線、先垂直升高與水域中心節點造成軌道式移動',
    status: 'red',
    reproduce:
      '空曠區以5隻關閉社交追蹤20秒，計算持續轉向比例；寬水域跨兩個節點仍先沿L形中心線。建築避障固定先原地升高，長距離飛行目標很少改變。',
    resolution: '',
    next: '加入個別平順方向漂移與較短目標更新、優先安全側繞；水域合法直達時用斜向捷徑，轉角看前方；保留碰撞、入口、間距與速度上限。',
    tests: ['steering', 'continuity', 'motion', 'water', 'space', 'social', 'juveniles', 'browser'],
    files: ['rust-ecology/src/lib.rs', 'rust-ecology/src/water.rs', 'wasm/ecology.wasm'],
    locations: [
      { file: 'rust-ecology/src/lib.rs', anchor: 'fn flight_waypoint' },
      { file: 'rust-ecology/src/water.rs', anchor: 'pub fn waypoint' },
    ],
  });
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
