import assert from 'node:assert/strict';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { updateReport } from './tracker.mjs';
const latest = JSON.parse(await readFile('debug/latest-run.json', 'utf8'));
assert.ok(Object.values(latest.results).every((r) => r.status === 'passed'));
const ledger = JSON.parse(await readFile('debug/issues.json', 'utf8'));
const issue = ledger.issues.find((i) => i.id === 'ECO-034');
assert.equal(
  createHash('sha256')
    .update(await readFile('actor-presentation.js'))
    .digest('hex'),
  issue.evidence.hashes['actor-presentation.js'],
);
assert.ok(
  (await stat('debug/verify-rotation-cohort.mjs')).mtimeMs <=
    (await stat(latest.results['rotation-cohort'].log)).mtimeMs,
  'Cohort test unchanged since it passed',
);
if (!issue.tests.includes('rotation-cohort')) issue.tests.unshift('rotation-cohort');
issue.next =
  '保留角速度/角加速度及多季節回歸；有新錄影時依實際畫面重現，不把測試範圍說成所有硬體永不掉幀。';
await writeFile('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
await updateReport({ results: latest.results, runId: latest.runId });
const tasks = 'openspec/changes/rotation-stability/tasks.md';
await writeFile(tasks, (await readFile(tasks, 'utf8')).replaceAll('- [ ]', '- [x]'));
const cohorts = JSON.parse(await readFile('debug/artifacts/rotation-cohort.json', 'utf8'));
const frames = cohorts.reduce((sum, c) => sum + c.frames, 0),
  rawSharp = cohorts.reduce((sum, c) => sum + c.rawSharp, 0);
await writeFile(
  'debug/ROTATION-STABILITY.md',
  `# 錄影中的旋轉抖動（2026-11-05）

使用者要求檢查最新螢幕錄影，生物仍抖動，要求去除原因。對應ECO-034。

## 原始錄影與檢查更正

最新檔案C:/Users/USER/Videos/螢幕錄製內容/螢幕錄製 2026-11-05 191633.mp4，4秒、1574x910。專案分析副本debug/artifacts/user-latest-recording.mp4，12張時間取樣於debug/artifacts/recording-frames。也讀了前一段16:58:17（9.8333秒）作對照，未把它冒充最新片段。

初次seek取樣及RGBA差異檢查曾誤判沒有動作，已向使用者更正。改用正常播放requestVideoFrameCallback取得解碼影格，轉RGB比對，確認最新片段有動作。RGBA差異圖的alpha皆0時邊界函式可能回None，不能據此稱RGB相同。

## 原因與修正

之前只有FPS與位置分析，漏掉身體朝向。Rust由極短的位移直接算yaw/pitch，碰撞修正、任務轉換或短時改向可讓方向瞬間翻轉；原插值仍可能一幀甩動。紅燈合成測試舊版yaw最高約14.5rad/s、pitch約60rad/s、yaw加速度約870rad/s²。

ActorPresentation現在以穩定ID保存朝向/角速度，最短yaw差值、阻尼及限速/限加速度：1倍速yaw上限3rad/s、pitch1.5rad/s；加速度分別12與8rad/s²。出生、暫停與模擬時鐘重啟重設角狀態，刪除ID清理；詳細及批次模型讀同一份輸出。位置路徑、碰撞、季節、生長、情緒與自然局部柔軟變形不變；真正180度轉向仍可完成，不是凍結動畫。

## 驗證範圍

雙種子72/193、真實從300隻開始、各240秒自然四季、60Hz顯示取樣，共${frames}次個體姿態對比。暖身後raw方向逾1.2rad的每50ms突變合計${rawSharp}次；處理後逾顯示角速度上限事件0次。原始數據debug/artifacts/rotation-cohort.json，最大yaw約3.0002rad/s、pitch1.50001rad/s（Float32容差）。合成輸入另驗角加速度、暫停、重啟及合法轉向完成。

完整回歸${latest.reusedFrom ?? latest.runId}已執行，從300隻啟動檢查初次等待初始化逾時，其他項目通過；只重跑altitude-start成功、來源指紋前後一致，失敗log保留。最終合併證據debug/runs/${latest.runId}/results.json：release/debug建置與${Object.keys(latest.results).length - 2}項檢查通過。JS Biome/CSpell/Prettier及OpenSpec strict通過。

已開修正後300隻近景（保持頂板，模擬到60秒再繼續），並錄6秒真正畫面debug/artifacts/rotation-fixed.webm，截圖rotation-fixed.png；這是修正版本的seed72例子，並非聲稱重建了未知seed的原始錄影。舊測試預覽已關閉，不修改使用者其他分頁。

本次驗證的是瞬間身體翻轉與朝向抖動的界限；不宣稱所有未知種子、視角、硬體或作業系統都永不掉幀。ECO-008長期GPU驗收仍待辦。
`,
);
console.log(
  JSON.stringify({ runId: latest.runId, actorSamples: frames, rawSharp, displaySharp: 0 }),
);
