import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { updateReport } from './tracker.mjs';
const latest = JSON.parse(await readFile('debug/latest-run.json', 'utf8'));
assert.ok(Object.values(latest.results).every((result) => result.status === 'passed'));
const ledger = JSON.parse(await readFile('debug/issues.json', 'utf8'));
for (const id of ['ECO-030', 'ECO-031'])
  assert.equal(ledger.issues.find((issue) => issue.id === id).evidence.runId, latest.runId);
const protection = ledger.issues.find((issue) => issue.id === 'ECO-028');
protection.resolution +=
  ' 高度擴大後另確認安全重置時間須從保護結束後才開始累積，避免連接兩段隱形；空中連續時間採樣離開空中情境時重設。';
await writeFile('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
await updateReport();
const tasks = 'openspec/changes/altitude-and-population-start/tasks.md';
await writeFile(tasks, (await readFile(tasks, 'utf8')).replaceAll('- [ ]', '- [x]'));
const probe = JSON.parse(await readFile('debug/artifacts/altitude-start.json', 'utf8'));
await writeFile(
  'debug/ALTITUDE-POPULATION-START.md',
  `# 中高空與300隻開始按鈕（2026-11-05）

ECO-030/031：使用者指出仍偏低空，要求可直接由300隻開始的按鈕。

## 行為

原探索型目標7–22m、中距型5–16m。現在約半數探索型偏好32–54m，其餘探索型12–30m、中距型14–34m，水域型保留3.5–8m。實際慣性與路線可稍微超出目標範圍；沒有瞬移升空，保留限速、斜坡、建築碰撞及水域井道。

rust-app.js 在視角按鈕上方加入「從 300 隻開始模擬」。從既有或暫停場景按下會重置時鐘、舊群體、活動模式及干擾，保留風速/倍速選擇，建立300隻20歲成體，安全分布於低中高空並直接自動運行。再次按下重啟而不累加；原單隻重新開始仍保留。新命令105獨立於暫停的既有命令100的族群壓測；第一季春季繁殖判定涵蓋全300隻，不只保留原單隻的判定。

## 實測

debug/verify-altitude-start.mjs 使用真實鍵盤Enter，先從暫停/模型模式啟動，再重複按鈕。兩次起始精確300隻、無建築實體內生成、正常自動運行，春季300筆判定。

${probe.samples.map((s, i) => `- 第${i + 1}次：低於15m / 15–30m / 30m以上 = ${s.bands.join(' / ')}隻；接著60秒真實模擬，高空樣本${(s.flight.highShare * 100).toFixed(1)}%，至少${s.flight.highAnimals}隻曾超過30m，最高${s.flight.maxHeight.toFixed(1)}m。`).join('\n')}

這是seed72的兩次重啟，不代表每個種子或每個個體都在高空。截圖/數據在debug/artifacts/altitude-start.json、population-start-preview.png/json；產品預覽以debug/open-population-start.mjs --show從真實按鈕啟動。

完整回歸${latest.runId}：release/debug建置及${Object.keys(latest.results).length - 2}項檢查全通過，包含雙種子500隻240秒防穿模/陡升降、情緒、幼體、進出水域與Intel Arc原生GPU瀏覽器。完整證據debug/runs/${latest.runId}/results.json。修改JS的Biome/CSpell/Prettier通過，lib.rs格式通過；整體Rust靜態檢查仍受既有water.rs格式與6項Clippy警告影響，未為本需求修改那些舊規則。

高度改動後發現保護重新武裝可在第一段尚未結束時累積安全時間，可能銜接第二段；現在安全1秒從保護結束後計算。修正採樣的連續隱形計數，不把離開空中情境的兩段觀察拼接，仍保留最長4秒的回歸上限。ECO-007正式入口及ECO-008長時間GPU效能仍待辦。
`,
);
console.log(
  JSON.stringify({
    runId: latest.runId,
    checks: Object.keys(latest.results).length,
    issues: ['ECO-030', 'ECO-031'],
  }),
);
