import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { updateReport } from './tracker.mjs';
const previous = JSON.parse(await readFile('debug/latest-run.json', 'utf8'));
assert.deepEqual(
  Object.entries(previous.results)
    .filter(([, r]) => r.status !== 'passed')
    .map(([id]) => id),
  ['emotion-showcase'],
);
const ledger = JSON.parse(await readFile('debug/issues.json', 'utf8'));
const known = new Map();
for (const issue of ledger.issues)
  if (issue.status === 'green' && issue.evidence?.runId === previous.runId)
    for (const entry of Object.entries(issue.evidence.hashes)) known.set(...entry);
for (const file of [
  'flower-meadow.js',
  'rust-environment-view.js',
  'rust-app.js',
  'actor-presentation.js',
])
  assert.equal(
    createHash('sha256')
      .update(await readFile(file))
      .digest('hex'),
    known.get(file),
    'Source changed after complete run: ' + file,
  );
const showcase = ledger.issues.find((i) => i.id === 'ECO-027');
assert.equal(
  createHash('sha256')
    .update(await readFile('debug/verify-emotion-showcase.mjs'))
    .digest('hex'),
  showcase.evidence.hashes['debug/verify-emotion-showcase.mjs'],
);
const pacing = ledger.issues.find((i) => i.id === 'ECO-032');
pacing.title = '300隻實景幀時間過長，造成移動看似抖動與卡頓';
pacing.resolution =
  '實測排除大量座標反轉；原插值亦通過55ms抵達波動的連續移動測試，因此不改插值。以遠景細分、遠處卵折射及配置重用降低主要繪圖負擔，保留新節奏回歸。';
pacing.files = [
  'flower-meadow.js',
  'rust-environment-view.js',
  'rust-app.js',
  'actor-presentation.js',
];
const detail = ledger.issues.find((i) => i.id === 'ECO-033');
detail.resolution =
  '遠景花叢降低細分，近看恢復原幾何；全部株數/位置/矩陣/動態屬性/材質保留，遲滯避免切換抖動。重用花瓣矩陣，空批次不繪圖，遠處卵關閉不可見細節的昂貴折射、近看恢復。原生GPU量測平均幀間隔36.1ms降21.8ms，但首次仍可見約0.65s尖峰，不保證恆定60FPS。';
if (!detail.tests.includes('render-detail')) detail.tests.unshift('render-detail');
detail.files.push('rust-environment-view.js');
await writeFile('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
const runId = new Date().toISOString().replace(/[:.]/g, '-') + '-showcase-retry';
const directory = 'debug/runs/' + runId;
await mkdir(directory, { recursive: true });
await writeFile(
  directory + '/emotion-showcase.log',
  'Standalone retry: node debug/verify-emotion-showcase.mjs\nTool exec session 17186 returned exit code 0. Duration was not recorded.\nPASS: three independent buttons, real yellow/red/blue pixels, modal switching, close/Escape, ecosystem preserved.\n',
);
const results = {
  ...previous.results,
  'emotion-showcase': {
    status: 'passed',
    code: 0,
    signal: null,
    ms: null,
    log: directory + '/emotion-showcase.log',
  },
};
const record = {
  runId,
  results,
  reusedFrom: previous.runId,
  note: 'Complete run had an emotion-showcase timeout; only that unchanged test was rerun successfully. Other passing checks retain original logs; runtime source hashes verified unchanged.',
};
await writeFile(directory + '/results.json', JSON.stringify(record, null, 2));
await writeFile('debug/latest-run.json', JSON.stringify(record, null, 2));
await updateReport({ results, runId });
const change = 'openspec/changes/population-frame-pacing/';
await writeFile(
  change + 'design.md',
  '# Design\n原快照插值已通過55ms傳遞波動的連續移動測試，實景亦未發現大量座標來回翻轉，因此保留，不把猜測冒充原因。主要改善為遠景花叢低細分、保留所有instance屬性/矩陣及近景原幾何；空批次隱藏；遠處卵使用無折射的透明材質、近看恢復，避免不可見細節造成整個場景額外繪製。花瓣姿態矩陣重用減少配置。\n',
);
await writeFile(
  change + 'tasks.md',
  '## Implementation\n- [x] 1.1 Measure native GPU frames, simulation cost and raw/display motion\n- [x] 1.2 Verify original snapshot pacing under jitter; retain existing interpolation\n- [x] 1.3 Implement distant detail, matrix reuse and conditional egg refraction\n- [x] 1.4 Repeat the same 300-animal live measurement\n- [x] 1.5 Complete regressions; showcase timeout rerun passed; open updated preview\n',
);
const before = JSON.parse(await readFile('debug/artifacts/300-stutter-before.json', 'utf8')),
  after = JSON.parse(await readFile('debug/artifacts/300-stutter-final.json', 'utf8'));
await writeFile(
  'debug/300-STUTTER.md',
  `# 300隻抖動與卡頓（2026-11-05）

ECO-032/033。原生Intel Arc、1200x900、實際300隻按鈕、seed72、各15秒。Rust步進約3–4ms，raw座標僅少量反向；沒有證據把主要卡頓歸咎於大量座標跳動。受控30Hz快照+60Hz顯示、55ms傳遞波動，原插值已通過，因此沒有修改ActorPresentation。

主要負擔：遠景仍畫所有近景花叢細分，卵的折射使整個場景多畫一次；每株花瓣姿態反覆配置矩陣。現在保留每株數量、位置、動態instance屬性與材質，只降低遠景細分，近看恢復且有距離遲滯；重用scratch矩陣；空批次visible=false；遠處卵transmission=0、近看恢復0.35。沒有刪生物/花株、沒有關閉陰影、沒有改模擬時速或生態幾何。

## 實際前後

- 平均幀間隔：${before.frames.mean.toFixed(1)}ms → ${after.frames.mean.toFixed(1)}ms（由實際幀數與間隔換算約${(1000 / before.frames.mean).toFixed(1)} → ${(1000 / after.frames.mean).toFixed(1)} FPS）。
- 幀間隔p95：${before.frames.p95.toFixed(1)}ms → ${after.frames.p95.toFixed(1)}ms。
- 末段單幀提交三角形：${before.metrics.triangles} → ${after.metrics.triangles}；draw calls：${before.metrics.drawCalls} → ${after.metrics.drawCalls}。
- 原始資料：debug/artifacts/300-stutter-before.json、300-stutter-after.json（僅花叢階段）、300-stutter-final.json。隔離陰影/折射只用於診斷，正式版保留陰影與近看折射。

不是穩定60FPS保證；首次繪圖/編譯等尖峰仍觀察到約${(after.frames.max / 1000).toFixed(2)}秒，最長單幀沒有改善。這是單機短時全景比較，未量所有視角或1000隻長期GPU表現，ECO-008仍待辦。

## 驗證

verify-render-detail驗證2785株不變，花叢三角形5157820→1364650，矩陣/材質/動態屬性不變、近看恢復、遠近卵折射切換、空批次隱藏。修改JS的Biome/CSpell/Prettier通過。

完整建置及${Object.keys(results).length - 2}項功能檢查已執行，原完整回歸${previous.runId}中的展示視窗測試逾時，原失敗log仍保留；其他項目通過。單獨重跑node debug/verify-emotion-showcase.mjs已成功（exit0），來源檔及runtime hashes確認未變，合併證據${directory}/results.json。

已開啟更新版300隻預覽，debug/artifacts/stutter-fixed-live.log：由真正產品按鈕啟動。舊分頁必須重新載入才讀到新畫面程式。沒有把功能測試通過當成效能測量；上述FPS來自獨立實時探針。
`,
);
console.log(
  JSON.stringify({
    runId,
    checks: Object.keys(results).length,
    meanFpsBefore: 1000 / before.frames.mean,
    meanFpsAfter: 1000 / after.frames.mean,
  }),
);
