# 錄影中的旋轉抖動（2026-11-05）

使用者要求檢查最新螢幕錄影，生物仍抖動，要求去除原因。對應ECO-034。

## 原始錄影與檢查更正

最新檔案C:/Users/USER/Videos/螢幕錄製內容/螢幕錄製 2026-11-05 191633.mp4，4秒、1574x910。專案分析副本debug/artifacts/user-latest-recording.mp4，12張時間取樣於debug/artifacts/recording-frames。也讀了前一段16:58:17（9.8333秒）作對照，未把它冒充最新片段。

初次seek取樣及RGBA差異檢查曾誤判沒有動作，已向使用者更正。改用正常播放requestVideoFrameCallback取得解碼影格，轉RGB比對，確認最新片段有動作。RGBA差異圖的alpha皆0時getbbox可能回None，不能據此稱RGB相同。

## 原因與修正

之前只有FPS與位置分析，漏掉身體朝向。Rust由極短的位移直接算yaw/pitch，碰撞修正、任務轉換或短時改向可讓方向瞬間翻轉；原插值仍可能一幀甩動。紅燈合成測試舊版yaw最高約14.5rad/s、pitch約60rad/s、yaw加速度約870rad/s²。

ActorPresentation現在以穩定ID保存朝向/角速度，最短yaw差值、阻尼及限速/限加速度：1倍速yaw上限3rad/s、pitch1.5rad/s；加速度分別12與8rad/s²。出生、暫停與模擬時鐘重啟重設角狀態，刪除ID清理；詳細及批次模型讀同一份輸出。位置路徑、碰撞、季節、生長、情緒與自然局部柔軟變形不變；真正180度轉向仍可完成，不是凍結動畫。

## 驗證範圍

雙種子72/193、真實從300隻開始、各240秒自然四季、60Hz顯示取樣，共11343567次個體姿態對比。暖身後raw方向逾1.2rad的每50ms突變合計8252次；處理後逾顯示角速度上限事件0次。原始數據debug/artifacts/rotation-cohort.json，最大yaw約3.0002rad/s、pitch1.50001rad/s（Float32容差）。合成輸入另驗角加速度、暫停、重啟及合法轉向完成。

完整回歸2026-11-05T11-47-45-627Z已執行，從300隻啟動檢查初次等待初始化逾時，其他項目通過；只重跑altitude-start成功、來源指紋前後一致，失敗log保留。最終合併證據debug/runs/2026-11-05T11-57-04-596Z-retry-altitude-start/results.json：release/debug建置與27項檢查通過。JS Biome/CSpell/Prettier及OpenSpec strict通過。

已開修正後300隻近景（保持頂板，模擬到60秒再繼續），並錄6秒真正畫面debug/artifacts/rotation-fixed.webm，截圖rotation-fixed.png；這是修正版本的seed72例子，並非聲稱重建了未知seed的原始錄影。舊測試預覽已關閉，不修改使用者其他分頁。

本次驗證的是瞬間身體翻轉與朝向抖動的界限；不宣稱所有未知種子、視角、硬體或作業系統都永不掉幀。ECO-008長期GPU驗收仍待辦。
