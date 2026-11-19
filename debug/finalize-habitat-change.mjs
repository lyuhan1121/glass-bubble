import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { fingerprint, updateReport } from './tracker.mjs';

const latest = JSON.parse(await readFile('debug/latest-run.json', 'utf8'));
assert.ok(Object.values(latest.results).every((result) => result.status === 'passed'));
const ledger = JSON.parse(await readFile('debug/issues.json', 'utf8'));
const verified = new Map();
for (const issue of ledger.issues) {
  if (issue.status === 'green' && issue.evidence?.runId === latest.runId) {
    for (const entry of Object.entries(issue.evidence.hashes)) verified.set(...entry);
  }
}
const emotion = ledger.issues.find((issue) => issue.id === 'ECO-029');
if (!emotion.tests.includes('juveniles')) emotion.tests.push('juveniles');
emotion.locations[1].anchor = 'let duration = 6.';
// Bind the already executed juvenile regression to this issue only after
// proving its source hashes match this successful complete run.
for (const [file, hash] of Object.entries(await fingerprint(emotion))) {
  assert.equal(verified.get(file), hash, `Unverified source: ${file}`);
}
await writeFile('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
await updateReport({ results: latest.results, runId: latest.runId });
const tasks = 'openspec/changes/habitat-protection-emotions/tasks.md';
await writeFile(tasks, (await readFile(tasks, 'utf8')).replaceAll('- [ ]', '- [x]'));
const before = JSON.parse(await readFile('debug/artifacts/habitat-before.json', 'utf8'));
const after = JSON.parse(await readFile(`debug/runs/${latest.runId}/habitat-moods.log`, 'utf8'));
await writeFile(
  'debug/HABITAT-PROTECTION-EMOTIONS.md',
  `# 棲地、限時隱形與情緒驗證（2026-11-05）

使用者要求：移動不應集中在食人花區；隱形僅供進出水域、誤靠危險時保護；提高300多隻情緒的可觀察機率。對應 ECO-028 / ECO-029。

來源：rust-ecology/src/lib.rs、rust-app.js。規格：openspec/changes/habitat-protection-emotions/。

## 確認原因與改動

原 FlightArea 使用花群邊界，verify-rust-space 也要求所有飛行留在花區。這條舊限制與本次需求衝突；原始來源保留於 debug/artifacts/habitat-before-source。現在依建築、水域與周邊空域取範圍，探索個體主動造訪花帶外；花口附近轉向避讓，保留原有建築及水域幾何。

原 cloak 只要 danger 持續就持續隱形。改為一回保護3秒，持續接觸不可刷新，離開危險至少1秒且上一回結束才能重新觸發。水域實際井道也能觸發，路線仍是固定斜線。視覺漸變造成 cloak > 0.5 的採樣時間可到3.5秒。

社交邀玩等待8–20秒改為2–5秒、初次1–3秒；搜尋半徑3m改4m，仍檢查視線、生命週期、體力/飽食與忙碌狀態；情緒4–8秒改6–10秒。幼體不加入成人遊戲，但真正吃到食物可喜悅（cause6）；保留不足6隻關閉、每季20%一般狀態、營養成長與展示隔離。UI顯示實際喜怒哀數量，啟用門檻改讀真正存活數而非含分解個體的總數。

第一次完整回歸在500隻長時間路徑抓到碰撞：房門外的起點位於膨脹包圍盒內，舊版 !contains(old) 略過整棟建築。現在從安全緩衝內只能向外或切向移動，另外檢查實體整段碰撞；未弱化穿牆/頂板斷言。失敗證據仍保留在 debug/runs/2026-11-05T07-58-21-545Z/flight-safety.log。

## 同條件前後量測

320成體，城市、固定春季、seed72/193各90秒，0.5秒採樣。可見情緒占「未隱形、存活、空中巡遊」樣本，不能當作全族群、自然幼體比例或每個視角保證。

| seed | 可見情緒改前→改後 | 花群邊界外樣本改前→改後 | 最長隱形採樣改前→改後 |
|---|---|---|---|
${after.results.map((result, index) => `| ${result.seed} | ${(before.results[index].visibleShare * 100).toFixed(1)}% → ${(result.visibleShare * 100).toFixed(1)}% | ${(before.results[index].outsideShare * 100).toFixed(1)}% → ${(result.outsideShare * 100).toFixed(1)}% | ${before.results[index].longestHidden}s → ${result.longestHidden}s |`).join('\n')}

原始資料：debug/artifacts/habitat-before.json；修正資料：debug/runs/${latest.runId}/habitat-moods.log。幼體真正進食喜悅由同次 juveniles.log 的三種種子驗證，保留未進食不成長斷言。

## 驗證與限制

${latest.runId}：release/debug建置及全部${Object.keys(latest.results).length - 2}項回歸通過，包含Intel Arc原生GPU瀏覽器。完整結果：debug/runs/${latest.runId}/results.json。

雙種子各500隻240秒的防垂直/陡升降/穿牆/穿頂板全部為0（flight-safety.log）；routing包含持續接觸30秒僅保護約3秒、離開後可重新保護與緩衝區不可轉入實牆的幾何案例。進出水域無繞圈、幼體分散與耳朵、三色情緒像素、展示不改生態皆保留。

實景另取320隻自然20秒快照，見 debug/artifacts/habitat-moods-preview.json 與兩張PNG；它是新建的檢查場景，不是使用者原有分頁的存檔恢復。原有分頁需重新載入才能讀到新Worker/WASM。

變更JS檔案的Biome、CSpell、Prettier通過；修改的lib.rs已用Rustfmt格式化。cargo fmt整體檢查仍因未修改的water.rs歷史格式差異未過，Clippy -D warnings仍有既有6項警告，見先前 debug/QUALITY-BASELINE.md；不宣稱全庫靜態檢查乾淨。ECO-007入口及ECO-008長時間GPU效能驗收仍待辦。
`,
);
console.log(
  JSON.stringify({
    runId: latest.runId,
    checks: Object.keys(latest.results).length,
    completed: ['ECO-028', 'ECO-029'],
  }),
);
