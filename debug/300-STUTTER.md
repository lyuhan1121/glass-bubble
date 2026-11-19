# 300隻抖動與卡頓（2026-11-05）

ECO-032/033。原生Intel Arc、1200x900、實際300隻按鈕、seed72、各15秒。Rust步進約3–4ms，raw座標僅少量反向；沒有證據把主要卡頓歸咎於大量座標跳動。受控30Hz快照+60Hz顯示、55ms傳遞波動，原插值已通過，因此沒有修改ActorPresentation。

主要負擔：遠景仍畫所有近景花叢細分，卵的折射使整個場景多畫一次；每株花瓣姿態反覆配置矩陣。現在保留每株數量、位置、動態instance屬性與材質，只降低遠景細分，近看恢復且有距離遲滯；重用scratch矩陣；空批次visible=false；遠處卵transmission=0、近看恢復0.35。沒有刪生物/花株、沒有關閉陰影、沒有改模擬時速或生態幾何。

## 實際前後

- 平均幀間隔：36.1ms → 21.8ms（由實際幀數與間隔換算約27.7 → 45.9 FPS）。
- 幀間隔p95：62.8ms → 33.0ms。
- 末段單幀提交三角形：13583528 → 3273302；draw calls：719 → 366。
- 原始資料：debug/artifacts/300-stutter-before.json、300-stutter-after.json（僅花叢階段）、300-stutter-final.json。隔離陰影/折射只用於診斷，正式版保留陰影與近看折射。

不是穩定60FPS保證；首次繪圖/編譯等尖峰仍觀察到約0.66秒，最長單幀沒有改善。這是單機短時全景比較，未量所有視角或1000隻長期GPU表現，ECO-008仍待辦。

## 驗證

verify-render-detail驗證2785株不變，花叢三角形5157820→1364650，矩陣/材質/動態屬性不變、近看恢復、遠近卵折射切換、空批次隱藏。修改JS的Biome/CSpell/Prettier通過。

完整建置及25項功能檢查已執行，原完整回歸2026-11-05T09-43-48-686Z中的展示視窗測試逾時，原失敗log仍保留；其他項目通過。單獨重跑node debug/verify-emotion-showcase.mjs已成功（exit0），來源檔及runtime hashes確認未變，合併證據debug/runs/2026-11-05T11-14-16-564Z-showcase-retry/results.json。

已開啟更新版300隻預覽，debug/artifacts/stutter-fixed-live.log：由真正產品按鈕啟動。舊分頁必須重新載入才讀到新畫面程式。沒有把功能測試通過當成效能測量；上述FPS來自獨立實時探針。
