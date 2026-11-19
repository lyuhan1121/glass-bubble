import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
const issue = ledger.issues.find((i) => i.id === 'ECO-018');
issue.resolution =
  '保留1000隻、重設與模型操作的原斷言，獨立載入城市頁驗證初始頂板關閉，再驗證繁衍與路網。Trace確認面板open且無JS錯誤；聚焦後按Enter可正常觸發視角及頂板，滑鼠自動化仍等待動畫幀穩定逾時，因此路網按鈕改用真實鍵盤操作，保留可見性與所有功能斷言。重驗時僅重用來源未變、檔案時間早於原測試的通過檢查，保存父回歸及重驗前後SHA256。';
issue.next = '重驗瀏覽器路網鍵盤操作，保留原失敗Trace；不宣稱軟體繪圖代表實機GPU效能。';
issue.status = 'yellow';
issue.resolution +=
  ' 相機目標座標使用1e-6公尺容差，避免OrbitControls浮點尾差造成錯誤失敗；仍驗證指定車站的實際座標。';
issue.title = '瀏覽器回歸受軟體繪圖與自然季節時序影響';
issue.resolution +=
  ' 手動繁衍明確暫停並固定春季，避免圖形驗證跨季。新增--native-gpu參數使用本機Intel Arc D3D11實際點擊驗收，記錄renderer；不代表原SwiftShader逾時已消失，也不宣稱GPU FPS。';
issue.resolution +=
  ' 瀏覽器功能回歸將軟體繪圖畫布倍率限於0.35，保留全部場景幾何、1000隻、原功能斷言與總覽截圖；正常產品解析度不變。';
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
