# ECO-035 相遇島

2026-11-13：使用者要求另建環境、展示可能互動的其他生物。獨立入口 encounter.html；不修改原城市、Rust 規則或 WASM。這是候選物種與回應的可操作原型，不宣稱真實生態 AI。

實作前驗收：六種明顯不同的模型與性格；同場總覽與單獨選擇；沿用璃泡獸模型；四個互動指令具有依物種而異的回應；重設／暫停可用；窄畫面可操作；瀏覽器無錯誤。來源 encounter.html、encounter.js。下一步：實作並驗證，再讓使用者挑選物種與規則。

已完成：獨立入口、六種模型、四種指令、依物種改變的目標距離與文字反應、護盾、果實、縮殼、相遇紀錄、暫停與重設。回應屬預設分支，不包含持久信任、真正傷害、食物交換或群體決策。重新整理會重設原型。

驗證：debug/verify-encounter.mjs 通過六種選擇、24 種回應、暫停時阻擋互動、重設清紀錄、總覽、390px 無水平溢出與無瀏覽器錯誤。已檢視 debug/artifacts/encounter-overview.png、encounter-mobile.png；護盾另有 encounter-defense.png。初次手機測試在 ResizeObserver 完成前斷言，失敗保留於本次對話；加入等待 canvas 尺寸後通過，未移除版面斷言。

encounter.js、debug/verify-encounter.mjs、debug/tracker.mjs 的 Biome/CSpell/Prettier 全過；OpenSpec encounter-island 嚴格驗證通過。release/debug 建置與全部 28 項功能回歸均通過（含原生 GPU 城市瀏覽器），runner 退出碼 0；證據位於 debug/runs/2026-11-13T09-09-40-543Z/results.json。ECO-007 與 ECO-008 仍待辦，不宣稱長期 GPU 效能已驗收。已在瀏覽器開啟 http://127.0.0.1:4173/encounter.html 。下一步由使用者選擇候選物種與要正式實作的互動規則。
