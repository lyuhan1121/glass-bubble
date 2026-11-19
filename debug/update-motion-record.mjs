import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
const navigation = ledger.issues.find((i) => i.id === 'ECO-013');
navigation.title = '出口、牆邊與一樓休息路線造成璃泡獸停滯';
navigation.resolution =
  '出口先對準開口再上升，側向碰撞保留合法垂直移動；建築碰撞保留安全的單軸滑動；一樓室內路線不再誤判成水域穿越，休息到站防止慣性低於床位。固定 seed=72、1000 隻、240 模擬秒測試排除合法休息後連續 10 秒停滯。';
navigation.next = '以本次完整回歸結果判定；保留合法休息、地形與生態規則。';
navigation.status = 'yellow';
for (const f of ['rust-ecology/src/water.rs', 'verify-rust-water.mjs'])
  if (!navigation.files.includes(f)) navigation.files.push(f);
const animation = ledger.issues.find((i) => i.id === 'ECO-014');
animation.resolution =
  '批次身體、耳朵、翼膜與尾部加入 GPU 連續頂點變形及法線更新，翼膜在原輪廓內細分，尾部增加縱向段；動畫時間沿用模擬時間，因此暫停保持靜止。瀏覽器逐部位影像比較及 shader 編譯驗證。';
animation.next = '以完整回歸與瀏覽器部位動畫證據驗證。';
animation.status = 'yellow';
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
