import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('./issues.json', import.meta.url),
  ledger = JSON.parse(await readFile(file, 'utf8'));
if (!ledger.issues.some((i) => i.id === 'ECO-018'))
  ledger.issues.push({
    id: 'ECO-018',
    title: '1000隻軟體繪圖壓力測試後路網按鈕等待穩定逾時',
    status: 'yellow',
    reproduce:
      'debug/runs/2026-10-29T10-30-12-994Z/browser.trace.zip；1000隻及重設、模型操作通過後，waterNetworkView 等待可見穩定30秒逾時。Trace中面板open，沒有JS錯誤；尚未證實為產品邏輯故障。',
    resolution:
      '壓力、重設與模型測試完成後重新載入同一城市頁，再用實際暫停按鈕測試繁衍及路網；隔離不同情境的頁面狀態和渲染資源，保留原本斷言與真實點擊。',
    next: '重新跑完整回歸，確認軟體繪圖下各獨立情境能完成；不宣稱實機GPU效能。',
    tests: ['browser'],
    files: ['debug/verify-browser.mjs'],
    locations: [
      { file: 'debug/verify-browser.mjs', anchor: "mark('reset and model control verified')" },
    ],
  });
await writeFile(file, JSON.stringify(ledger, null, 2) + '\n');
