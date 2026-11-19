import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
const color = ledger.issues.find((i) => i.id === 'ECO-016');
color.resolution =
  '批次個體新增獨立 RGB／強度頂點屬性，材質呈現情緒自發光，受隱形、分解及生命狀態限制。低光真實瀏覽器驗證喜悅黃光、憤怒紅光、悲傷藍光、正常／隱形／分解恢復；真實社交測試確認三種情緒強度可達。保留 6 隻門檻與每季一般狀態至少20%。';
color.status = 'yellow';
color.next = '完整回歸後以來源指紋與影像證據判定。';
const motion = ledger.issues.find((i) => i.id === 'ECO-017');
motion.resolution =
  '社交集合沿合法飛行 waypoint 並限制速度，排除正在進出房間的個體；房間所有路段插值加上尺寸年齡／情緒速度上限，床位保護僅阻止向下越過原有高度。顯示端保存具時間戳記的快照，依 ID 插值、保留轉角、延遲恢復限速，重啟清除舊姿態。seed72、1000隻、240秒每步位移從最高5.502公尺降為0.192公尺（0.05秒）；本次測試沒有超速跳變。';
motion.status = 'yellow';
motion.next = '完整回歸確認路徑／快照連續性且沒有重新卡住；保留頂板遮蓋與18個入口。';
motion.locations = [
  { file: 'rust-ecology/src/lib.rs', anchor: 'let waypoint = flight_waypoint(c.p, target' },
  { file: 'rust-app.js', anchor: 'function interpolate(now)' },
  { file: 'actor-presentation.js', anchor: 'export class ActorPresentation' },
];
if (!motion.files.includes('actor-presentation.js')) motion.files.push('actor-presentation.js');
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
