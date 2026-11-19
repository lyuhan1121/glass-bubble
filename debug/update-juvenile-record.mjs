import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
const issue = ledger.issues.find((i) => i.id === 'ECO-015');
issue.resolution =
  '幼體使用每步凍結的水中鄰近快照做尺寸感知與預測避讓；食物目標分流，被占用時選擇個別隨機探索位置；出生方向、速度、轉向與探索間隔各自不同。詳細與批次模型以穩定 ID 的相位及速率驅動變形，不使用相鄰位置當動畫相位。保留實際攝食才成長、冬季減速、原水域範圍及暫停規則。';
issue.next =
  '用三組真實孵化與稀少食物情境、無食物成長限制、同位置動畫差異、模型切換與完整回歸驗證。';
issue.status = 'yellow';
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
