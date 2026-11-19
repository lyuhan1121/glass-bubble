import { readFile, writeFile, mkdir } from 'node:fs/promises';
const ledger = JSON.parse(await readFile('debug/issues.json', 'utf8'));
for (const item of [
  {
    id: 'ECO-030',
    title: '巡遊目標高度偏低，缺少中高空活動',
    reproduce:
      'FlightArea::target探索型7–22m、中距5–16m、水域型3.5–8m；都市建築可達40多m，目標不足以形成高空巡遊。',
    resolution:
      '探索型配置穩定中高空偏好，中距型使用中空，水域型保留較低偏好；高度變化繼續使用原限坡/限速/避障。',
    tests: ['altitude-start', 'flight-safety', 'habitat-moods', 'space', 'motion', 'browser'],
    files: ['rust-ecology/src/lib.rs', 'wasm/ecology.wasm'],
    locations: [{ file: 'rust-ecology/src/lib.rs', anchor: 'let y = if c.kind == 0' }],
  },
  {
    id: 'ECO-031',
    title: '缺少一鍵從300隻生物開始模擬',
    reproduce:
      '產品只有從單隻重啟；現有benchmarkPopulation是開發工具且會暫停，沒有可直接使用的300隻開始按鈕。',
    resolution:
      '加入可見的從300隻開始模擬按鈕，清除舊群體與時鐘，建立300隻成體於無碰撞低中高空、立即持續模擬；重複按不累加，保留正常單隻重啟。',
    tests: ['altitude-start', 'browser', 'core'],
    files: ['rust-app.js', 'rust-ecology/src/lib.rs', 'wasm/ecology.wasm'],
    locations: [{ file: 'rust-app.js', anchor: 'startPopulation300' }],
  },
])
  if (!ledger.issues.some((x) => x.id === item.id))
    ledger.issues.push({
      ...item,
      status: 'yellow',
      next: '新增實際按鈕與飛行高度回歸，修正後完整驗證。',
    });
await writeFile('debug/issues.json', JSON.stringify(ledger, null, 2) + '\n');
const dir = 'openspec/changes/altitude-and-population-start';
await mkdir(dir + '/specs/flight-start', { recursive: true });
await writeFile(
  dir + '/proposal.md',
  '# Why\nECO-030/031：飛行目標高度不足、缺少從300隻開始的產品按鈕。\n# What Changes\n中高空巡遊偏好；300隻安全分層起始及直接運行。\n# Capabilities\n- flight-start: altitude distribution and population start\n# Impact\nRust核心與rust-app介面。非目標：不改建築、水道、幾何、幼體成長、情緒或既有單隻重啟。\n',
);
await writeFile(
  dir + '/design.md',
  '# Design\n保留三種探索偏好；探索型加入穩定高空偏好，避免每次重選目標又回到低處。300隻起始為新一輪模擬，配置成體在安全低中高空。獨立於測試用100命令與暫停benchmark。所有實際運動繼續走原限坡與掃掠碰撞。\n',
);
await writeFile(
  dir + '/specs/flight-start/spec.md',
  '## ADDED Requirements\n### Requirement: Vertical habitat coverage\nThe simulation SHALL include sustained middle and high altitude flight while preserving low water-oriented activity and collision safety.\n#### Scenario: Three hundred animals start\n- **WHEN** the population start button is activated\n- **THEN** animals occupy safe low, middle and high altitude locations\n### Requirement: Population start control\nThe interface SHALL provide a visible keyboard-accessible button to start a new running simulation with exactly 300 adult animals.\n#### Scenario: Starting while paused\n- **WHEN** the user activates the button from a paused old simulation\n- **THEN** the clock resets, the population is 300 and automatic simulation runs\n#### Scenario: Repeated start\n- **WHEN** the button is activated again\n- **THEN** the population resets to 300 rather than adding 300\n',
);
await writeFile(
  dir + '/tasks.md',
  '## Implementation\n- [x] 1.1 Inspect height limits and missing product control\n- [ ] 1.2 Implement altitude preferences and safe 300-animal start\n- [ ] 1.3 Real keyboard button and altitude regression\n- [ ] 1.4 Complete native GPU regression and reload preview\n',
);
