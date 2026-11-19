import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
for (const issue of [
  {
    id: 'ECO-016',
    title: '批次個體的情緒缺少自發光，陰影中看不出變色',
    status: 'red',
    reproduce:
      'RustCrowdView 批次 body 材質只改 instanceColor，沒有逐個體情緒 emissive；在低照明下喜悅、憤怒、悲傷難以辨認。以真實瀏覽器低光影像檢查黃紅藍。',
    resolution: '',
    next: '補上尊重強度、隱形與生命狀態的逐個體情緒發光；驗證詳細及批次顯示和真實社交觸發。',
    tests: ['emotion-render', 'social', 'motion-view', 'browser'],
    files: ['rust-crowd-view.js', 'crowd-water.js', 'verify-rust-social.mjs'],
    locations: [{ file: 'rust-crowd-view.js', anchor: '.lerp(PALETTE[mood]' }],
  },
  {
    id: 'ECO-017',
    title: '社交集合、房間切換與快照追趕導致突進或瞬間直線位移',
    status: 'yellow',
    reproduce:
      '追蹤 seed72 1000隻 240秒的每個0.05秒步長；另測顯示快照延遲、排序變更與重啟，定位超速及跳位。',
    resolution: '',
    next: '限制真實每步位移，使用合法導航接近社交點；修正不合理床位拉升；畫面從上個已顯示位置平順追蹤，避免延遲快照跳位。',
    tests: ['continuity', 'presentation', 'motion', 'space', 'water', 'core', 'social', 'browser'],
    files: ['rust-ecology/src/lib.rs', 'wasm/ecology.wasm', 'rust-app.js'],
    locations: [
      { file: 'rust-ecology/src/lib.rs', anchor: 'c.p = c.p.lerp(target' },
      { file: 'rust-app.js', anchor: 'function interpolate(now)' },
    ],
  },
])
  if (!ledger.issues.some((i) => i.id === issue.id)) ledger.issues.push(issue);
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
