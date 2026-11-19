import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
const issue = ledger.issues.find((i) => i.id === 'ECO-019');
issue.resolution =
  '空中與水中加入基於個體ID的連續平順轉向，較短間隔更新探索目標；遊戲位置也各自漂移。建築避讓優先選安全側邊，保留屋頂備援與碰撞限制。水域用實際站區／通道矩形聯集驗證整段路徑，合法時斜向直達並看前方節點，不強迫先回中心點。保持入口、房門、個體間距、情緒和速度上限。空曠5隻20秒測試持續轉向約93%，原約34%；寬水域走斜線，L形乾地仍不可穿越。';
issue.status = 'yellow';
issue.resolution +=
  ' 安全側繞包含目標高度與下一可見轉角的實際距離；受阻時短暫保留所選繞角，目標改變、抵達轉角或已能直達就解除，避免相鄰建築間每幀反覆改選。1000隻240秒停滯重測為零。';
issue.next =
  '完整回歸驗證轉向、城市避障、九站進出、幼體間距、情緒、停滯與單步位移；一般預覽維持頂板遮蓋。';
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
