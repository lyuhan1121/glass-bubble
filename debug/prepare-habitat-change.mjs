import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
const changes = [
  {
    id: 'ECO-028',
    title: '飛行綁定食人花範圍且近危險時持續隱形',
    reproduce:
      '320隻城市雙種子各90秒，空中巡遊樣本全部在花區內；seed72有連續17秒隱形。FlightArea::from_flowers用花的位置作硬邊界；cloak依持續danger維持。',
    resolution:
      '改由棲地建築與水域決定巡遊範圍；避讓花口，水域井道保持正常固定路線；隱形僅為有限時長保護，安全後重新武裝。',
    tests: ['habitat-moods', 'routing', 'flight-safety', 'space', 'water', 'browser'],
    files: [
      'rust-ecology/src/lib.rs',
      'wasm/ecology.wasm',
      'debug/probe-habitat-moods.mjs',
      'verify-rust-space.mjs',
    ],
    locations: [
      { file: 'rust-ecology/src/lib.rs', anchor: 'fn from_flowers' },
      { file: 'rust-ecology/src/lib.rs', anchor: 'c.cloak +=' },
    ],
  },
  {
    id: 'ECO-029',
    title: '日常情緒不易看見，增加實際社交機會與持續時間',
    reproduce:
      '使用者報告300多隻仍未看見情緒。320成體90秒基線可見情緒占可見空中巡遊約29–30%，不代表實際年齡組成或所有視角；原邀玩8–20秒一次且僅3m，情緒4–8秒。',
    resolution:
      '縮短邀玩等待、擴大有視線的近距離互動、延長情緒；保留真實原因、族群門檻、生命週期、20%一般狀態及獨立展示隔離。',
    tests: ['habitat-moods', 'social', 'emotion-render', 'emotion-showcase', 'core', 'browser'],
    files: [
      'rust-ecology/src/lib.rs',
      'rust-app.js',
      'wasm/ecology.wasm',
      'debug/probe-habitat-moods.mjs',
    ],
    locations: [
      { file: 'rust-ecology/src/lib.rs', anchor: 'fn social(' },
      { file: 'rust-ecology/src/lib.rs', anchor: 'let duration = 4.' },
    ],
  },
];
const issues = JSON.parse(await readFile('debug/issues.json', 'utf8'));
await mkdir('debug/artifacts/habitat-before-source', { recursive: true });
for (const file of ['rust-ecology/src/lib.rs', 'verify-rust-space.mjs'])
  await copyFile(file, 'debug/artifacts/habitat-before-source/' + file.split('/').at(-1));
for (const change of changes)
  if (!issues.issues.some((x) => x.id === change.id))
    issues.issues.push({
      ...change,
      status: 'yellow',
      next: '實作並執行新增紅綠回歸與完整native GPU回歸。',
    });
await writeFile('debug/issues.json', JSON.stringify(issues, null, 2) + '\n');
const dir = 'openspec/changes/habitat-protection-emotions';
await mkdir(dir + '/specs/creature-behavior', { recursive: true });
await writeFile(
  dir + '/proposal.md',
  '# Why\nECO-028：花區成為硬邊界，危險接觸使隱形無期限。ECO-029：使用者要求增加自然情緒可見性。\n# What Changes\n以棲地決定探索範圍、避讓花口、限時保護、提高真實社交頻率。\n# Capabilities\n- creature-behavior: habitat movement, bounded protection and frequent social moods.\n# Impact\nRust核心、情緒說明及回歸。非目標：不更改建築、水域、成長、群組人數、正常狀態比例及展示隔離。\n',
);
await writeFile(
  dir + '/design.md',
  '# Design\n範圍由建築及水域與安全空域決定，不由危險花群限制。先避讓花口，誤入或出入水域只短暫保護；持續接觸不可無限延長。互動仍需同伴、視線、足夠體力與飽食。保留群組2–5隻與每季20%一般狀態。\n# Risks\n原space測試明確要求花區內飛行，這與新需求衝突；保留原始碼證據，替換這一條為安全棲地與花區外覆蓋，其他碰撞及分布限制保留。不同種子及自然幼體組成另量測，不以成體測試冒充全部情況。\n',
);
await writeFile(
  dir + '/specs/creature-behavior/spec.md',
  `## ADDED Requirements
### Requirement: Explore the safe habitat
The simulation SHALL allow free flight beyond predator-flower bounds while preserving solid collision constraints.
#### Scenario: Flowers occupy only part of the city
- **WHEN** 320 animals explore the configured habitat
- **THEN** multiple animals reach safe space outside the flower footprint
### Requirement: Bounded protective invisibility
The simulation SHALL avoid flower mouths and limit each protective cloak episode to a short interval without indefinite refresh during contact.
#### Scenario: Sustained contact
- **WHEN** a threat remains present
- **THEN** protection expires and cannot rearm until a safe interval
#### Scenario: Water passage
- **WHEN** an animal crosses a real water opening
- **THEN** short protection is available without changing its fixed diagonal passage
### Requirement: Observable social emotions
The simulation SHALL increase opportunities and visible duration for socially caused joy, anger and sadness while retaining the population threshold and normal-time floor.
#### Scenario: Healthy adult population
- **WHEN** a seeded 320-animal city simulation runs for 90 seconds
- **THEN** all three emotions occur and visible occupancy exceeds the recorded previous baseline
`,
);
await writeFile(
  dir + '/tasks.md',
  '## Implementation\n- [x] 1.1 Record baseline and conflict with old flower-bound assertion\n- [ ] 1.2 Implement habitat bounds, avoidance and bounded protection\n- [ ] 1.3 Increase real social opportunities and mood duration\n- [ ] 1.4 Run targeted and complete regression including native GPU\n- [ ] 1.5 Update authority records and reload preview\n',
);
