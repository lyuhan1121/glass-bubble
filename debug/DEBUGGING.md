# 生態圈除錯工作方式

先看 [紅黃綠看板](http://127.0.0.1:4173/debug/index.html) 或 [問題清單](STATUS.md)。
原始記錄是 `debug/issues.json`，不是聊天記憶；每個問題保留 ECO 編號、重現方法、修改原因、檔案與可搜尋錨點、驗證證據、未完成事項。`debug/history.jsonl` 保存狀態變更，每次回歸的紀錄與 Trace 放在 `debug/runs/時間/`。

## 使用的開源工具

| 工具與 GitHub | 這個專案的用途 |
| --- | --- |
| [VS Code JavaScript Debugger](https://github.com/microsoft/vscode-js-debug)（MIT） | JavaScript、Node、瀏覽器與 Worker 的來源中斷點與逐行執行；VS Code 已內建。 |
| [WebAssembly DWARF Debugging](https://github.com/microsoft/vscode-dwarf-debugging-ext)／[解析後端](https://github.com/microsoft/vscode-dwarf-debugging)（MIT） | 將 WASM 位址對應回 Rust 原始碼行號，讓 Rust 中斷點和單步操作可用。擴充套件已安裝。 |
| [Playwright](https://github.com/microsoft/playwright)（Apache-2.0） | 真實瀏覽器重現、主控台／頁面錯誤、畫面與 Trace 回放；沿用專案已安裝版本。 |
| [Todo Tree](https://github.com/Gruntfuggly/todo-tree)（MIT） | VS Code 側欄集中列出 `BUG`／`REVIEW`／`FIXED`，分別顯示紅／黃／綠，點擊跳到清單行。Marketplace 下載失敗後，已從 Open VSX 安裝並校驗 SHA-256。 |
| [rustfmt](https://github.com/rust-lang/rustfmt)（MIT／Apache-2.0）、[Prettier](https://github.com/prettier/prettier)（MIT） | 把擠在同一行的 Rust／JavaScript 展開，讓斷點、差異與錯誤位置能精確到行。格式工具不會替代邏輯除錯。 |

沒有選 CodeLLDB 作為這次主工具：目前執行的是瀏覽器 WASM，選能直接讀取這份 WASM 的 JavaScript／DWARF 工具比較貼近實際執行環境。

## 紅、黃、綠如何決定

- 🔴 `BUG`：已確認但未修正，或指定的回歸測試失敗。
- 🟡 `REVIEW`：待處理、調查中、已改但未完整驗證，或相關來源檔已變動使先前綠色證據過期。
- 🟢 `FIXED`：已有修正內容，且該問題所指定的全部回歸測試通過，並記錄當時來源檔案 SHA-256。

`npm run debug:status` 會比較來源版本；變更過的綠色項目轉黃，必須重新驗證。來源的本地靜態 import 也會納入檢查，WASM／設定等動態資源需列在問題的 `files`。測試過程若又修改來源，該輪結果不能將項目標綠。新發現的問題要新增編號，不能刪除舊問題或舊測試。

看板每 10 秒讀取最新報告，但不會自行執行終端指令；開始及結束修改時都要跑 status。根目錄 `AGENTS.md` 已寫入同樣的工作規則，供後續工作接續。

## 逐行除錯

1. 用 VS Code 開啟 `wind-diver-simulation` 資料夾；如果 VS Code 原本已開著，重載視窗使新擴充套件啟用。
2. 選取執行與偵錯設定 **Ecology: Rust WASM source stepping (seed 72)**，按 F5。它會先建置獨立的 `wasm/ecology.debug.wasm`，保留 DWARF，關閉最佳化。
3. 在 `rust-ecology/src/lib.rs` 的 `move_animals`、`Mood::step` 或社交事件的實際敘述行設中斷點。`debug/STATUS.md` 每次產生時會重新查找來源行號。
4. F10 逐行執行；F11 進入函式；Shift+F11 離開。檢查目前生物位置、情緒條件、拒絕累積、遊戲組與季節預算。某些 Rust 複雜型別的呈現仍受除錯器支援限制。
5. 每次以固定種子與步長重現，記下問題編號再改。`debug/replay.mjs` 預設 seed=72、30 隻，每步 0.05 秒。可在 launch 設定修改 `ECOLOGY_SEED`、`ECOLOGY_POPULATION`。

`debug/verify-stepping.mjs` 是實際單步驗證：啟動獨立 Node/V8 Inspector，使用 Microsoft DWARF 後端找到 Rust 中斷點，命中後傳送 step-over，儲存三個不同來源行號的證據。這只證明單步流程可用，不表示整份程式每一行都已檢查。

## 瀏覽器與回放

先執行 `npm start`（本機服務已開著時不用再開），再選 VS Code **Ecology: browser + Worker source stepping**。網址使用 `wasmDebug=1&seed=72`，只有這個除錯網址會載入 debug WASM；一般預覽仍使用 release WASM。

Playwright Inspector：`npm run debug:browser`。它會開啟瀏覽器並暫停在 `page.pause()`；可逐步執行瀏覽器測試動作。這是操作步驟除錯，Rust 行級除錯仍使用上述 DWARF 中斷點。

檢視一輪記錄：`npm run debug:trace -- debug/runs/該輪時間/browser.trace.zip`。Trace 可回看動作、網路、主控台與畫面；它不是任意倒轉 Rust 記憶體的時間旅行除錯器。

## 每次修正後

```text
npm run debug:status
npm run debug:check
```

完整回歸依序建置 release／debug WASM，測試 Worker 失敗處理、生命週期、社交、空間、DWARF、實際逐行執行、瀏覽器、問題狀態規則。每項完成就寫檔；中途失敗會保留錯誤與待辦，且仍檢查後面的案例。中途停止的項目不會標綠。

如 PowerShell 阻擋 npm.ps1，可改用 `npm.cmd run debug:check` 等命令。格式化使用 `npm run debug:format`，之後需重跑驗證。不要用 debug WASM 的速度宣稱正式版效能；軟體繪圖測試也不能當作使用者電腦的 GPU FPS。

目前僅把已處理的問題及本次檢查範圍加入清單，未宣稱全專案已無 bug。正式首頁入口統一、1000 隻多代長時間實機效能仍保留為待辦。
