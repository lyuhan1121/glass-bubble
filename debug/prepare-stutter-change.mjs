import { readFile, writeFile, mkdir } from 'node:fs/promises';
const ledger = JSON.parse(await readFile('debug/issues.json', 'utf8'));
for (const item of [
  {
    id: 'ECO-032',
    title: '300隻啟動後畫面節奏不穩，快照缺少穩定緩衝',
    reproduce:
      '使用者報告瘋狂抖動/極度卡頓。native GPU 300隻15秒：畫面平均36ms、p95約63ms、最長526ms；Rust步進平均4ms，raw反向8/67846，未見大量座標翻轉。原插值直接追最新快照，延遲波動會吃光歷史。',
    resolution:
      '以短快照緩衝穩定呈現時鐘，重啟明確清除舊ID姿態；保留路徑轉角、限速、暫停與真實座標。',
    tests: ['frame-pacing', 'presentation', 'continuity', 'altitude-start', 'browser'],
    files: ['actor-presentation.js', 'rust-app.js'],
    locations: [{ file: 'actor-presentation.js', anchor: 'sample(now' }],
  },
  {
    id: 'ECO-033',
    title: '都市全景仍繪製數百萬近看花叢細節造成繪圖負擔',
    reproduce:
      '原300隻全景13.58M triangles /719 calls；唯讀隔離陰影/折射約7.03M /365 calls。場景盤點：花瓣2.73M、花葉1.11M，另樹葉1.10M，遠景仍使用完整幾何。',
    resolution:
      '僅在遠景使用花叢較低細分，保留每株位置/數量/動態屬性/材質與近看完整細節；重用花瓣姿態矩陣降低每快照配置。實測修正後原生GPU幀時間，不以單次功能通過當流暢。',
    tests: ['frame-pacing', 'motion-view', 'emotion-render', 'browser'],
    files: ['flower-meadow.js', 'rust-app.js'],
    locations: [{ file: 'flower-meadow.js', anchor: 'function batch' }],
  },
])
  if (!ledger.issues.some((x) => x.id === item.id))
    ledger.issues.push({
      ...item,
      status: 'yellow',
      next: '先紅燈快照節奏測試，再實作、量測與完整回歸。',
    });
await writeFile('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
const dir = 'openspec/changes/population-frame-pacing';
await mkdir(dir + '/specs/presentation', { recursive: true });
await writeFile(
  dir + '/proposal.md',
  '# Why\nECO-032/033：300隻實際模擬出現抖動與卡頓，須分開處理快照節奏與繪圖成本。\n# What Changes\n穩定快照緩衝、重啟清姿態、遠景花叢細分及姿態矩陣重用。\n# Capabilities\n- presentation: smooth snapshot pacing and distant plant detail\n# Impact\n畫面端；非目標：不刪生物或花株、不改地形/碰撞/生態時速/情緒、不取消陰影或近看折射。\n',
);
await writeFile(
  dir + '/design.md',
  '# Design\n保留時間戳路徑，使用約120ms快照緩衝抵抗30Hz抵達波動；重啟清歷史與速度限制。遠景低細分與近景原幾何共用全部instance屬性及矩陣，使用距離遲滯避免來回切換，材質和株數不變。花瓣變換重用scratch矩陣，避免逐株逐瓣配置。\n',
);
await writeFile(
  dir + '/specs/presentation/spec.md',
  '## ADDED Requirements\n### Requirement: Stable snapshot playback\nThe display SHALL present constant-velocity motion smoothly despite bounded snapshot delivery jitter, preserving corners and speed limits.\n#### Scenario: Delayed 30Hz snapshots\n- **WHEN** delivery delay varies by up to 55ms and display runs at 60Hz\n- **THEN** settled movement remains continuous with fewer than 2 percent frozen moving frames\n### Requirement: Distant flower rendering\nThe renderer SHALL reduce distant plant detail while preserving every plant and its biological transform and restore full geometry nearby.\n#### Scenario: City overview and close view\n- **WHEN** camera distance changes across the detail thresholds\n- **THEN** instance counts and dynamic attributes stay identical while geometry detail changes with hysteresis\n',
);
await writeFile(
  dir + '/tasks.md',
  '## Implementation\n- [x] 1.1 Measure native GPU frames, simulation cost and raw/display motion\n- [ ] 1.2 Add pacing reproduction and reset invariants\n- [ ] 1.3 Implement bounded buffer and distant plant detail\n- [ ] 1.4 Repeat same 300-animal live measurement\n- [ ] 1.5 Complete regressions and reload preview\n',
);
