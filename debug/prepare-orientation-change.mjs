import { readFile, writeFile, mkdir } from 'node:fs/promises';
const ledger = JSON.parse(await readFile('debug/issues.json', 'utf8'));
if (!ledger.issues.some((i) => i.id === 'ECO-034'))
  ledger.issues.push({
    id: 'ECO-034',
    title: '身體朝向瞬間翻轉與反覆擺動，位移/FPS測試漏掉旋轉抖動',
    status: 'yellow',
    reproduce:
      '使用者最新Videos/螢幕錄製內容/螢幕錄製 2026-11-05 191633.mp4（4秒、1574x910）。原逐幀seek會取到過期影格，已改正常播放VideoFrameCallback並以RGB比對確認動作。300隻雙種子240秒raw各有數千次每50ms逾1.2rad轉向，包括出生方向初始化；舊測試只看位移，沒有限制顯示角速度/角加速度。',
    resolution:
      '顯示層以穩定ID保存朝向與角速度，限制角速度/角加速度、阻尼平滑短時交替轉向；位置/碰撞/生態仍讀原路徑。驗證初生、暫停、ID重排、重啟、詳細/批次模型一致，不把FPS提升冒充消除旋轉抖動。',
    next: '新增旋轉紅綠回歸與真實300隻多季播放檢查，完成全回歸。',
    tests: ['orientation', 'frame-pacing', 'presentation', 'motion-view', 'development', 'browser'],
    files: ['actor-presentation.js', 'rust-crowd-view.js', 'debug/probe-orientation.mjs'],
    locations: [{ file: 'actor-presentation.js', anchor: 'sample(now' }],
  });
await writeFile('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
const dir = 'openspec/changes/rotation-stability';
await mkdir(dir + '/specs/rotation', { recursive: true });
await writeFile(
  dir + '/proposal.md',
  '# Why\nECO-034：最新4秒錄影仍見生物抖動；先前FPS/位置探針沒有量角速度與來回轉向。\n# What Changes\n穩定ID的朝向狀態、有限角速度與加速度、阻尼抑制短時轉向反覆；保留原位置路徑與生態。\n# Capabilities\n- rotation: bounded visible orientation\n# Impact\nActorPresentation、回歸與錄影檢查。非目標：不凍結生物、不刪除自然變形、不放寬碰撞與位移限制。\n',
);
await writeFile(
  dir + '/design.md',
  '# Design\n在位置插值之後以每個ID的角狀態處理yaw/pitch，使用最短yaw差值、阻尼及有限角速度/角加速度。所有詳細與批次模型都使用同一份處理過的快照；不改Rust座標或任務。暫停/時鐘重啟/新ID重設角狀態，移除ID清理。測試要包含交替相反的輸入及真實多季300隻角軌跡。\n',
);
await writeFile(
  dir + '/specs/rotation/spec.md',
  '## ADDED Requirements\n### Requirement: Bounded visual rotation\nThe display SHALL bound yaw and pitch angular speed and acceleration independently of abrupt raw direction changes.\n#### Scenario: Alternating headings\n- **WHEN** raw headings alternate sharply while the creature moves continuously\n- **THEN** the visible body turns smoothly without instantaneous flips\n#### Scenario: Stable identity\n- **WHEN** snapshot IDs reorder or a model pool slot changes\n- **THEN** each creature retains its own filtered orientation\n#### Scenario: Pause and reset\n- **WHEN** the simulation pauses or resets\n- **THEN** rotation freezes or resets without residual angular velocity\n',
);
await writeFile(
  dir + '/tasks.md',
  '## Implementation\n- [x] 1.1 Inspect actual recordings with decoded RGB frames\n- [x] 1.2 Probe actual yaw/pitch, not only positions and FPS\n- [ ] 1.3 Add failing rotation stress regression\n- [ ] 1.4 Implement bounded per-ID facing\n- [ ] 1.5 Run actual multi-season cohort and complete regressions\n',
);
