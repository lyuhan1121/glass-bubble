# 生態圈除錯清單

自動產生；原始紀錄為 issues.json。每次開始／結束修正執行 npm run debug:status。

🔴 BUG＝未修正或驗證失敗；🟡 REVIEW＝待處理或待驗證；🟢 FIXED＝目前檔案版本已驗證。

## FIXED: ECO-001 多人遊戲的吵架事件原本無法觸發

- 狀態：🟢 已修正且驗證通過
- 重現：族群超過 5 隻後觀察傳球遊戲；舊版只建立兩人組。
- 修正：建立 2～5 隻的真實邀玩群組，讓傳球不均事件可達。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:1736
- 驗證：2026-11-26T10:09:12.397Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-002 不同同伴的拒絕無法累積挫折

- 狀態：🟢 已修正且驗證通過
- 重現：35 秒內被兩位不同同伴拒絕，舊版總是重設次數。
- 修正：在 35 秒內累積遭拒次數，第二次真實拒絕引起爭執。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:1929
- 驗證：2026-11-26T10:09:12.445Z；2026-11-26T09-04-40-057Z

## BUG: ECO-003 飛行與遠處社交集中在中央窄走廊

- 狀態：🔴 未修正／驗證失敗
- 重現：在完整花海生成 1000 隻並模擬 80 秒，檢查兩側活動範圍。
- 修正：使用花海邊界配置探索目標，加入建築繞行與碰撞保護。
- 後續：驗證兩端可達、遠處能社交、水域偏好及避開塔樓。
- 位置：rust-ecology/src/lib.rs:236、rust-ecology/src/lib.rs:119
- 驗證：2026-11-26T08:21:36.624Z；2026-11-26T08-06-47-505Z

## FIXED: ECO-004 修正社交時必須保留情緒與生命週期限制

- 狀態：🟢 已修正且驗證通過
- 重現：測試 5 隻與 1000 隻，跨越手動季節及年度切換。
- 修正：每季每隻保留至少 20% 一般狀態；低於 6 隻不啟用社交情緒。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:566
- 驗證：2026-11-26T10:09:12.582Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-005 Worker 崩潰後等待中的指令可能永遠無法完成

- 狀態：🟢 已修正且驗證通過
- 重現：在初始化和指令尚未完成時觸發 Worker.onerror。
- 修正：同時拒絕所有等待中的 Promise，清理佇列，終止損壞 Worker，後續請求立即失敗。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-client.js:34
- 驗證：2026-11-26T10:09:12.609Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-006 壓縮在單行的程式與 release WASM 無法精確對照來源逐行除錯

- 狀態：🟢 已修正且驗證通過
- 重現：release WASM 已移除 DWARF，複雜函式擠在一行，來源中斷點難以定位。
- 修正：使用 rustfmt、Prettier 展開程式，另建保留 DWARF 的零最佳化 debug WASM，提供固定種子重現及 VS Code 設定。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:2018、debug/replay.mjs:27
- 驗證：2026-11-26T10:09:12.672Z；2026-11-26T09-04-40-057Z

## REVIEW: ECO-007 根網址仍指向舊 JavaScript 版，Rust 版使用專屬預覽網址

- 狀態：🟡 待處理／待驗證
- 重現：比較 index.html 與 rust-preview.html 的 script 入口。
- 修正：尚未完成
- 後續：待完整移植驗收後統一正式入口；本次保留既有生態頁面。
- 位置：index.html:12
- 驗證：尚無通過紀錄

## FIXED: ECO-009 除錯看板缺少頁籤圖示，瀏覽器出現 404

- 狀態：🟢 已修正且驗證通過
- 重現：開啟 debug/index.html；Playwright Trace 的主控台記錄顯示 /favicon.ico 回傳 404。
- 修正：為除錯看板指定內嵌 SVG 圖示，不再請求不存在的檔案。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：debug/index.html:8
- 驗證：2026-11-26T10:09:12.700Z；2026-11-26T09-04-40-057Z

## BUG: ECO-010 地下鐵道水域只有直線及單一出口，覓食與產卵過度集中

- 狀態：🔴 未修正／驗證失敗
- 重現：舊水域只有中央直線，所有成年生物經同一破口進出，食物與產卵位置未涵蓋花海兩側。
- 修正：建置九站相連的轉彎鐵道路網、18 個實際出口，共用可見幾何與 Rust 導航；食物依站平均，覓食依歷次使用分流、產卵按當季站區配額分配，並提供路網圖與車站視角。
- 後續：完成整輪瀏覽器與回歸驗證。
- 位置：water-network.js:47、rust-ecology/src/water.rs:326
- 驗證：2026-11-26T08:21:36.946Z；2026-11-26T08-06-47-505Z

## FIXED: ECO-011 自動覓食會在潛水恢復期內立即重啟，妨礙真正離開出口

- 狀態：🟢 已修正且驗證通過
- 重現：低飽足個體潛水滿 18 秒，切回上浮後，下一步又被飢餓條件切回潛水。
- 修正：自動覓食必須先完成上浮並尊重恢復時間；結束潛水後選鄰近站區出口。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:2105
- 驗證：2026-11-26T10:09:12.966Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-012 高空水域總覽被原本城市濃霧遮住，難以查看完整路網

- 狀態：🟢 已修正且驗證通過
- 重現：在軟體繪圖測試的 railway-network.png 中，遠處水道幾乎被城市霧效蓋住。
- 修正：提供依視窗比例取景的專用路網剖面鏡頭，降低該視角的霧密度；一般城市與車站視角沿用原設定。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-app.js:259
- 驗證：2026-11-26T10:09:13.107Z；2026-11-26T09-04-40-057Z

## REVIEW: ECO-008 1000 隻長時間的真實 GPU 流暢度尚未完整驗收

- 狀態：🟡 待處理／待驗證
- 重現：在使用者電腦持續模擬多代、不同鏡頭與顯示解析度，記錄幀時間與記憶體。
- 修正：尚未完成
- 後續：待實機長時間效能驗收。WASM 運算與軟體繪圖測試不能代表每台裝置的 FPS。
- 位置：rust-crowd-view.js:11
- 驗證：尚無通過紀錄

## BUG: ECO-013 出口、牆邊與一樓休息路線造成璃泡獸停滯

- 狀態：🔴 未修正／驗證失敗
- 重現：release WASM，railway=true，seed=72，1000 隻，關閉自動季節；id=481 在約第 15 秒位於 (1.849,2.116,0.830)，連續 10 秒不移動。probe-motion.mjs。
- 修正：出口先對準開口再上升，側向碰撞保留合法垂直移動；建築碰撞保留安全的單軸滑動；一樓室內路線不再誤判成水域穿越，休息到站防止慣性低於床位。固定 seed=72、1000 隻、240 模擬秒測試排除合法休息後連續 10 秒停滯。
- 後續：以本次完整回歸結果判定；保留合法休息、地形與生態規則。
- 位置：rust-ecology/src/lib.rs:2572
- 驗證：2026-11-26T08:52:08.050Z；2026-11-26T08-38-58-097Z

## FIXED: ECO-014 批次顯示的璃泡獸身體與尾部沒有柔軟變形

- 狀態：🟢 已修正且驗證通過
- 重現：RustCrowdView 的細節模型池外，body 與 tails 只有固定變換，翼膜僅整片旋轉；數量超過 6 隻或遠處個體移動時僵硬。
- 修正：批次身體、耳朵、翼膜與尾部加入 GPU 連續頂點變形及法線更新，翼膜在原輪廓內細分，尾部增加縱向段；動畫時間沿用模擬時間，因此暫停保持靜止。瀏覽器逐部位影像比較及 shader 編譯驗證。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-crowd-view.js:219
- 驗證：2026-11-26T10:09:13.294Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-015 幼體追逐相同食物而重疊，體態與游動節奏同步

- 狀態：🟢 已修正且驗證通過
- 重現：幼體群體孵化後在同一水域覓食；最近食物目標沒有負載分流與間距避讓；完整模型共用 time，批次模型以位置當相位，靠近或重疊時同步。
- 修正：幼體使用每步凍結的水中鄰近快照做尺寸感知與預測避讓；食物目標分流，被占用時選擇個別隨機探索位置；出生方向、速度、轉向與探索間隔各自不同。詳細與批次模型以穩定 ID 的相位及速率驅動變形，不使用相鄰位置當動畫相位。保留實際攝食才成長、冬季減速、原水域範圍及暫停規則。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:找不到錨點、rust-crowd-view.js:312
- 驗證：2026-11-26T10:09:13.382Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-016 批次個體的情緒缺少自發光，陰影中看不出變色

- 狀態：🟢 已修正且驗證通過
- 重現：RustCrowdView 批次 body 材質只改 instanceColor，沒有逐個體情緒 emissive；在低照明下喜悅、憤怒、悲傷難以辨認。以真實瀏覽器低光影像檢查黃紅藍。
- 修正：批次個體新增獨立 RGB／強度頂點屬性，材質呈現情緒自發光，受隱形、分解及生命狀態限制。低光真實瀏覽器驗證喜悅黃光、憤怒紅光、悲傷藍光、正常／隱形／分解恢復；真實社交測試確認三種情緒強度可達。保留 6 隻門檻與每季一般狀態至少20%。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-crowd-view.js:212
- 驗證：2026-11-26T10:09:13.596Z；2026-11-26T09-04-40-057Z

## BUG: ECO-017 社交集合、房間切換與快照追趕導致突進或瞬間直線位移

- 狀態：🔴 未修正／驗證失敗
- 重現：追蹤 seed72 1000隻 240秒的每個0.05秒步長；另測顯示快照延遲、排序變更與重啟，定位超速及跳位。
- 修正：社交集合沿合法飛行 waypoint 並限制速度，排除正在進出房間的個體；房間所有路段插值加上尺寸年齡／情緒速度上限，床位保護僅阻止向下越過原有高度。顯示端保存具時間戳記的快照，依 ID 插值、保留轉角、延遲恢復限速，重啟清除舊姿態。seed72、1000隻、240秒每步位移從最高5.502公尺降為0.192公尺（0.05秒）；本次測試沒有超速跳變。
- 後續：完整回歸確認路徑／快照連續性且沒有重新卡住；保留頂板遮蓋與18個入口。
- 位置：rust-ecology/src/lib.rs:1781、rust-app.js:562、actor-presentation.js:18
- 驗證：2026-11-26T08:21:37.772Z；2026-11-26T08-06-47-505Z

## FIXED: ECO-018 瀏覽器回歸受軟體繪圖與自然季節時序影響

- 狀態：🟢 已修正且驗證通過
- 重現：debug/runs/2026-10-29T10-30-12-994Z/browser.trace.zip；1000隻及重設、模型操作通過後，waterNetworkView 等待可見穩定30秒逾時。Trace中面板open，沒有JS錯誤；尚未證實為產品邏輯故障。
- 修正：保留1000隻、重設與模型操作的原斷言，獨立載入城市頁驗證初始頂板關閉，再驗證繁衍與路網。Trace確認面板open且無JS錯誤；聚焦後按Enter可正常觸發視角及頂板，滑鼠自動化仍等待動畫幀穩定逾時，因此路網按鈕改用真實鍵盤操作，保留可見性與所有功能斷言。重驗時僅重用來源未變、檔案時間早於原測試的通過檢查，保存父回歸及重驗前後SHA256。 相機目標座標使用1e-6公尺容差，避免OrbitControls浮點尾差造成錯誤失敗；仍驗證指定車站的實際座標。 手動繁衍明確暫停並固定春季，避免圖形驗證跨季。新增--native-gpu參數使用本機Intel Arc D3D11實際點擊驗收，記錄renderer；不代表原SwiftShader逾時已消失，也不宣稱GPU FPS。 瀏覽器功能回歸將軟體繪圖畫布倍率限於0.35，保留全部場景幾何、1000隻、原功能斷言與總覽截圖；正常產品解析度不變。；2026-10-29 展示模式案例先切夏季，避免 reset 產生的春季待產任務在暫停且僅步進0.05秒時正確覆蓋手動模式；保留自然繁殖水域回歸與逾時狀態診斷。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：debug/verify-browser.mjs:135
- 驗證：2026-11-26T10:09:13.760Z；2026-11-26T09-04-40-057Z

## BUG: ECO-019 長直線、先垂直升高與水域中心節點造成軌道式移動

- 狀態：🔴 未修正／驗證失敗
- 重現：空曠區以5隻關閉社交追蹤20秒，計算持續轉向比例；寬水域跨兩個節點仍先沿L形中心線。建築避障固定先原地升高，長距離飛行目標很少改變。
- 修正：空中與水中加入基於個體ID的連續平順轉向，較短間隔更新探索目標；遊戲位置也各自漂移。建築避讓優先選安全側邊，保留屋頂備援與碰撞限制。水域用實際站區／通道矩形聯集驗證整段路徑，合法時斜向直達並看前方節點，不強迫先回中心點。保持入口、房門、個體間距、情緒和速度上限。空曠5隻20秒測試持續轉向約93%，原約34%；寬水域走斜線，L形乾地仍不可穿越。 安全側繞包含目標高度與下一可見轉角的實際距離；受阻時短暫保留所選繞角，目標改變、抵達轉角或已能直達就解除，避免相鄰建築間每幀反覆改選。1000隻240秒停滯重測為零。
- 後續：完整回歸驗證轉向、城市避障、九站進出、幼體間距、情緒、停滯與單步位移；一般預覽維持頂板遮蓋。
- 位置：rust-ecology/src/lib.rs:236、rust-ecology/src/water.rs:326
- 驗證：2026-11-26T08:52:08.436Z；2026-11-26T08-38-58-097Z

## FIXED: ECO-020 幼體只是縮小成年模型，缺少球體與器官生長順序

- 狀態：🟢 已修正且驗證通過
- 重現：RustCrowdView 在nutrition=0仍繪製眼睛、耳朵、尾部與完整雙鰭，身體仍是成年橢球；遠近模型都缺少階段。
- 修正：以實際攝食營養控制球體→眼睛與耳朵→尾巴→雙鰭；器官平順長出，雙鰭與身體同步漸大。遠近模型共用生長曲線，插值包含營養，模型池恢復原始縮放，成年形態維持一致。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-crowd-view.js:219、rust-crowd-view.js:293
- 驗證：2026-11-26T10:09:14.076Z；2026-11-26T09-04-40-057Z

## BUG: ECO-021 飛行仍有垂直避障與碰撞後單軸滑動，缺少持續隨機彎飛

- 狀態：🔴 未修正／驗證失敗
- 重現：flight_waypoint的屋頂備援使用相同x/z垂直升高；碰撞回退只選單軸，入口偏移被歸零，仍形成電梯與軌道。
- 修正：移除原地升高備援；使用可見的斜向繞行點、個別連續彎飛、入口向心弧線、場邊反向與掃掠檢查的斜向碰撞回退。建築安全邊界加大，保護展開的雙鰭。以雙種子1000隻合計80秒逐步驗證非垂直與建築安全，並提高既有曲線飛行比例門檻。
- 後續：改為安全斜向繞行、持續個體轉向與入口弧線；驗證逐步掃掠不穿模及非垂直位移。
- 位置：rust-ecology/src/lib.rs:236、rust-ecology/src/lib.rs:474
- 驗證：2026-11-26T08:52:08.584Z；2026-11-26T08-38-58-097Z

## BUG: ECO-022 多棟建築阻擋時未搜尋連續側繞通路

- 狀態：🔴 未修正／驗證失敗
- 重現：flight_waypoint 只檢查最近建築兩個角點，失敗直接斜升越頂；建築間可通行的連續側繞被忽略。
- 修正：側繞檢查全部四個角點；失敗時搜尋等高度可見角點路網，找連續建築間通路後才考慮斜升。
- 後續：執行完整回歸。
- 位置：rust-ecology/src/lib.rs:236
- 驗證：2026-11-26T08:52:08.650Z；2026-11-26T08-38-58-097Z

## FIXED: ECO-023 情緒觀察未明示目前族群不足六隻

- 狀態：🟢 已修正且驗證通過
- 重現：一般啟動只有一隻，Mood::step 在族群不足六隻時關閉情緒；說明文字未直接反映當前啟用狀態。城市1000隻、seed72、60秒基準 visibleShare=0.4138917。
- 修正：情緒說明依實際存活族群顯示已啟用或不足六隻，解釋社交條件與4–8秒持續時間，保留既有生態規則。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-app.js:71
- 驗證：2026-11-26T10:09:14.464Z；2026-11-26T09-04-40-057Z

## BUG: ECO-024 近乎垂直的陡升降與外側房間電梯路線仍存在

- 狀態：🔴 未修正／驗證失敗
- 重現：seed72城市1000隻60秒，175923個移動步的水平位移小於垂直位移0.8倍；舊安全測試只檢查0.05倍且略過休息。city-rooms.js外側房間approach與屋頂點同x/z。
- 修正：自由飛行與休息接近階段水平速度至少為升降速度2倍；邊界反射與碰撞回退約束實際位移。移除房間外側強制越頂及室內原地升降點，抵達時立即更新下一段目標。安全回歸延長到雙種子各240秒並涵蓋休息、出房及真實房間牆面。
- 後續：完成完整回歸並重開城市頁。
- 位置：rust-ecology/src/lib.rs:489、city-rooms.js:16
- 驗證：2026-11-26T08:52:08.815Z；2026-11-26T08-38-58-097Z

## FIXED: ECO-025 精細模型重用後成年璃泡獸的耳朵縮為零

- 狀態：🟢 已修正且驗證通過
- 重現：詳細模型的Feeler父群組有重設縮放，WaterEar子網格沒有；develop每幀乘上幼體head倍率後，模型池回到第一隻成體仍保留零或縮小耳朵。
- 修正：每幀恢復WaterEar子網格與Feeler父群組的原始縮放，再套用當幀生長倍率。新增幼體連續120幀不累積縮小、幼體ID77切回成體ID1恢復雙耳實際尺寸的瀏覽器回歸。修正前已重現測試失敗。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-crowd-view.js:108
- 驗證：2026-11-26T10:09:14.700Z；2026-11-26T09-04-40-057Z

## BUG: ECO-026 水域入口被強制套用繞圈螺旋

- 狀態：🔴 未修正／驗證失敗
- 重現：water.rs passage_velocity 以t*2.1的sin/cos移動入口目標，出入時必然繞圈；自由飛行最低水平速度限制會再次放大入口側向動作。
- 修正：移除時間驅動入口螺旋；開始通過時保存固定對側安全落點，沿同一斜線進出，入口不套用空中隨機側移與最低水平速度注入。保留真實開口、頂板與限速。新增真實561次入水近直線軌跡回歸及雙向入口幾何測試；狹窄井道用直接斜線檢查，空中保留陡升降限制。
- 後續：完整回歸後重開城市頁。
- 位置：rust-ecology/src/water.rs:441
- 驗證：2026-11-26T08:52:08.926Z；2026-11-26T08-38-58-097Z

## FIXED: ECO-027 新增喜怒哀獨立展示按鈕

- 狀態：🟢 已修正且驗證通過
- 重現：使用者要求單獨設立喜怒哀的按鈕展示，目前只能等待自然社交情緒。
- 修正：情緒觀察區新增喜、怒、哀三顆獨立按鈕，開啟可旋轉縮放的模型展示視窗；沿用RustCrowdView實際喜悅黃光、憤怒紅光與膨脹、悲傷藍光與半速動作。視窗內可切換，按關閉或Esc返回；不修改真實生態快照。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-app.js:15
- 驗證：2026-11-26T10:09:14.981Z；2026-11-26T09-04-40-057Z

## BUG: ECO-028 飛行綁定食人花範圍且近危險時持續隱形

- 狀態：🔴 未修正／驗證失敗
- 重現：320隻城市雙種子各90秒，空中巡遊樣本全部在花區內；seed72有連續17秒隱形。FlightArea::from_flowers用花的位置作硬邊界；cloak依持續danger維持。
- 修正：改由棲地建築與水域決定巡遊範圍，探索個體主動前往花帶外空域；避讓花口，水域井道保持固定路線；保護3秒且安全1秒後才能重新觸發。完整回歸發現建築碰撞略過已在緩衝區的起點，導致出門後可轉入實體牆，補上朝外或切向離開的限制及整段實體交叉檢查。 高度擴大後另確認安全重置時間須從保護結束後才開始累積，避免連接兩段隱形；空中連續時間採樣離開空中情境時重設。
- 後續：實作並執行新增紅綠回歸與完整native GPU回歸。
- 位置：rust-ecology/src/lib.rs:92、rust-ecology/src/lib.rs:2748
- 驗證：2026-11-26T08:52:09.083Z；2026-11-26T08-38-58-097Z

## FIXED: ECO-029 日常情緒不易看見，增加實際社交機會與持續時間

- 狀態：🟢 已修正且驗證通過
- 重現：使用者報告300多隻仍未看見情緒。320成體90秒基線可見情緒占可見空中巡遊約29–30%，不代表實際年齡組成或所有視角；原邀玩8–20秒一次且僅3m，情緒4–8秒。
- 修正：縮短邀玩等待、擴大有視線的近距離互動、延長情緒；幼體仍不參加成年社交，但成功吃到食物會喜悅。保留真實原因、族群門檻、生命週期、20%一般狀態及獨立展示隔離。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:1671、rust-ecology/src/lib.rs:647
- 驗證：2026-11-26T10:09:15.293Z；2026-11-26T09-04-40-057Z

## BUG: ECO-030 巡遊目標高度偏低，缺少中高空活動

- 狀態：🔴 未修正／驗證失敗
- 重現：FlightArea::target探索型7–22m、中距5–16m、水域型3.5–8m；都市建築可達40多m，目標不足以形成高空巡遊。
- 修正：探索型配置穩定中高空偏好，中距型使用中空，水域型保留較低偏好；高度變化繼續使用原限坡/限速/避障。
- 後續：新增實際按鈕與飛行高度回歸，修正後完整驗證。
- 位置：rust-ecology/src/lib.rs:138
- 驗證：2026-11-26T08:52:09.256Z；2026-11-26T08-38-58-097Z

## FIXED: ECO-031 缺少一鍵從300隻生物開始模擬

- 狀態：🟢 已修正且驗證通過
- 重現：產品只有從單隻重啟；現有benchmarkPopulation是開發工具且會暫停，沒有可直接使用的300隻開始按鈕。
- 修正：加入可見的從300隻開始模擬按鈕，清除舊群體與時鐘，建立300隻成體於無碰撞低中高空、立即持續模擬；重複按不累加，保留正常單隻重啟。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-app.js:61
- 驗證：2026-11-26T10:09:15.537Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-032 300隻實景幀時間過長，造成移動看似抖動與卡頓

- 狀態：🟢 已修正且驗證通過
- 重現：使用者報告瘋狂抖動/極度卡頓。native GPU 300隻15秒：畫面平均36ms、p95約63ms、最長526ms；Rust步進平均4ms，raw反向8/67846，未見大量座標翻轉。原插值直接追最新快照，延遲波動會吃光歷史。
- 修正：實測排除大量座標反轉；原插值亦通過55ms抵達波動的連續移動測試，因此不改插值。以遠景細分、遠處卵折射及配置重用降低主要繪圖負擔，保留新節奏回歸。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：actor-presentation.js:43
- 驗證：2026-11-26T10:09:15.680Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-033 都市全景仍繪製數百萬近看花叢細節造成繪圖負擔

- 狀態：🟢 已修正且驗證通過
- 重現：原300隻全景13.58M triangles /719 calls；唯讀隔離陰影/折射約7.03M /365 calls。場景盤點：花瓣2.73M、花葉1.11M，另樹葉1.10M，遠景仍使用完整幾何。
- 修正：遠景花叢降低細分，近看恢復原幾何；全部株數/位置/矩陣/動態屬性/材質保留，遲滯避免切換抖動。重用花瓣矩陣，空批次不繪圖，遠處卵關閉不可見細節的昂貴折射、近看恢復。原生GPU量測平均幀間隔36.1ms降21.8ms，但首次仍可見約0.65s尖峰，不保證恆定60FPS。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：flower-meadow.js:89
- 驗證：2026-11-26T10:09:15.816Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-034 身體朝向瞬間翻轉與反覆擺動，位移/FPS測試漏掉旋轉抖動

- 狀態：🟢 已修正且驗證通過
- 重現：使用者最新Videos/螢幕錄製內容/螢幕錄製 2026-11-05 191633.mp4（4秒、1574x910）。原逐幀seek會取到過期影格，已改正常播放VideoFrameCallback並以RGB比對確認動作。300隻雙種子240秒raw各有數千次每50ms逾1.2rad轉向，包括出生方向初始化；舊測試只看位移，沒有限制顯示角速度/角加速度。
- 修正：顯示層以穩定ID保存朝向與角速度，限制角速度/角加速度、阻尼平滑短時交替轉向；位置/碰撞/生態仍讀原路徑。驗證初生、暫停、ID重排、重啟、詳細/批次模型一致，不把FPS提升冒充消除旋轉抖動。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：actor-presentation.js:43
- 驗證：2026-11-26T10:09:15.929Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-035 獨立相遇島與六種候選生物互動展示

- 狀態：🟢 已修正且驗證通過
- 重現：使用者要求另建環境展示可互動及防禦的其他生物
- 修正：新增獨立相遇島、六種模型、四種指令及物種回應；原型不修改真實生態
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：encounter.js:找不到錨點
- 驗證：2026-11-26T10:09:15.977Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-036 首次相遇繞行一圈並吐霧探測物種大小

- 狀態：🟢 已修正且驗證通過
- 重現：選擇相遇島訪客，現有璃泡獸只停在中央，沒有環繞探測或尺寸感知
- 修正：選擇物種後安全接近並完成一次360度環繞，朝模型吐霧；由多方向幾何命中點估計寬高深，支援暫停、取消與重新探測
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：encounter.js:217、encounter-scan.js:4
- 驗證：2026-11-26T10:09:16.053Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-037 異種性格、自動邀玩與攻擊當下隱形

- 狀態：🟢 已修正且驗證通過
- 重現：相遇島目前只有手動預設回應，探測後不會自動邀玩，遭攻擊也沒有立即隱形
- 修正：六種性格控制邀玩接受/婉拒與等待；探測後和平自動邀玩，攻擊當下中止探測/遊戲並隱形撤離，至少3秒且安全距離4.5公尺後現身；支援意圖覆寫、暫停與重設
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：encounter.js:171、encounter-behavior.js:57
- 驗證：2026-11-26T10:09:16.115Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-038 自然攻擊物種不明顯：補主動獵手與可見突進

- 狀態：🟢 已修正且驗證通過
- 重現：自然獵手必須等完整探測後才攻擊，原前撲只是目標25%插值且0.6秒撤回，缺少明顯攻擊動作；使用者觀察不到攻擊物種
- 修正：新增赤棘螳自然1.8秒、暮影獵手3秒主動攻擊；可見蓄勢/突進/落空搜尋，固定最後可見位置，不追蹤隱形者；明確觀察按鈕與直達入口
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：encounter.js:171、encounter-behavior.js:97
- 驗證：2026-11-26T10:09:16.195Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-039 避攻隱形改為肉眼可見的快速漸隱

- 狀態：🟢 已修正且驗證通過
- 重現：先前攻擊事件直接將cloak設1並隱藏root/batch，使璃泡獸一瞬間消失，使用者要求快速但明顯漸隱
- 修正：攻擊時立刻開始0.65秒smoothstep漸隱並撤離；全身材質含眼睛核心同步淡出、不縮小，完成才hidden，保持同一精細模型避免撤離中LOD切換；完全隱形3秒且距離4.5公尺後現身
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：encounter.js:115、encounter-behavior.js:1
- 驗證：2026-11-26T10:09:16.261Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-040 璃泡獸行為音效

- 狀態：🟢 已修正且驗證通過
- 重現：在城市預覽開啟音效，觀察入水、出水與泡泡傳球。
- 修正：依水站及傳球事件計數增量播放 Web Audio 短音效，依距離衰減。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-sound.js:123、rust-app.js:44
- 驗證：2026-11-26T10:09:16.365Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-041 城市外來種來訪、探測噴霧與游動音效

- 狀態：🟢 已修正且驗證通過
- 重現：開啟城市及行為音效，觀察定期訪客、接近時的噴霧，並切到發光水域觀察游動。
- 修正：定期抽取訪客外形、比例與情緒，靠近可見璃泡獸時噴霧。尾巴竹擊和水滴聲對應活動。
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：city-visitors.js:32、creature-sound.js:204
- 驗證：2026-11-26T10:09:16.492Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-042 Mist visibility in city overview and flowing movement sound

- 狀態：🟢 已修正且驗證通過
- 重現：Open the default city view with sound enabled and wait for a visitor.
- 修正：Increase mist visibility and sound range; provide notice and a close replay. Replace tonal drips with a sustained filtered-noise stream.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-app.js:112、creature-sound.js:50
- 驗證：2026-11-26T10:09:16.593Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-043 Individual movement rhythms and swimming simmer

- 狀態：🟢 已修正且驗證通過
- 重現：Observe multiple nearby creatures moving together, including underwater swimmers.
- 修正：Mix stable per-creature flow and tail beats. Swim motion triggers a quiet simmer with a bounded voice count.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-motion-audio.js:11、creature-sound.js:212
- 驗證：2026-11-26T10:09:16.700Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-044 Angry body inflation sound

- 狀態：🟢 已修正且驗證通過
- 重現：Enable behavior audio and open the anger showcase, or observe a creature becoming visibly angry.
- 修正：Trigger once when the rendered anger strength first crosses the inflation threshold; share synthesis with the showcase.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-motion-audio.js:37、emotion-showcase.js:89
- 驗證：2026-11-26T10:09:17.782Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-045 City creatures visibly inspect unfamiliar visitors

- 狀態：🟢 已修正且驗證通過
- 重現：Observe a city visitor after it approaches; formerly the creature emitted mist on its normal flight path without turning or circling.
- 修正：A free-flying creature turns toward the visitor, approaches and completes one measured circuit with mist; the ecology validates approach and circuit clearance.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/visitor.rs:5、city-visitors.js:216
- 驗證：2026-11-26T10:09:17.946Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-046 City visitor mist sound is too quiet

- 狀態：🟢 已修正且驗證通過
- 重現：Enable behavior audio in the default city overview and listen for the mist when a creature inspects a visitor.
- 修正：Raise the spray envelope and minimum in-range gain, with a quicker attack and a longer sustained hiss.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-sound.js:62
- 驗證：2026-11-26T10:09:17.973Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-047 Nearby creatures stagger their visitor mist inspection

- 狀態：🟢 已修正且驗證通過
- 重現：Watch a city visitor with several eligible creatures nearby and listen to the spray.
- 修正：Recruit a random cohort of one to five nearest eligible creatures. Stagger approach and mist starts, and shape a longer, softer spray sound.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/visitor.rs:5、city-visitors.js:183、creature-sound.js:62
- 驗證：2026-11-26T10:09:18.046Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-048 Jelly ear swings and slow underwater bubbles

- 狀態：🟢 已修正且驗證通過
- 重現：Enable behavior audio, move the camera close to a creature with ears, and follow a swimmer below the surface.
- 修正：Cue gentle jelly sounds at the ear swing crossing and use separated rounded bubble notes below water.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-motion-audio.js:64、creature-sound.js:16
- 驗證：2026-11-26T10:09:18.104Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-049 City visitors block flight and nearby inspectors start mist reliably

- 狀態：🟢 已修正且驗證通過
- 重現：Observe city visitors with a crowd. Flight can cross the model and a recruited creature can leave without spraying.
- 修正：Use a model-sized solid exclusion volume with swept checks on flight, keep approach routes outside it and start mist as soon as the inspector faces the visitor within range.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/visitor.rs:46、city-visitors.js:258
- 驗證：2026-11-26T10:09:18.166Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-050 Jelly ear sounds are hard to hear at viewing distance

- 狀態：🟢 已修正且驗證通過
- 重現：Enable behavior audio and watch a mature creature several scene units away.
- 修正：Increase jelly voice level and use a longer, gentler distance falloff.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-motion-audio.js:6、creature-sound.js:61
- 驗證：2026-11-26T10:09:18.182Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-051 Submerged glowing cores produce a soft evaporation sound

- 狀態：🟢 已修正且驗證通過
- 重現：Enable behavior audio, follow a creature into the water, and listen while its core glows.
- 修正：Cue nearby submerged cores independently of swimming speed using short evaporation sizzles.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-motion-audio.js:38、creature-sound.js:52
- 驗證：2026-11-26T10:09:18.204Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-052 Social bubble replies and underwater core warm-up

- 狀態：🟢 已修正且驗證通過
- 重現：Listen near a passing game then follow a creature across the water surface.
- 修正：Shape a call and delayed reply for a pass; layer a rising core tone and evaporation on submersion.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-sound.js:33、creature-motion-audio.js:58
- 驗證：2026-11-26T10:09:18.215Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-053 Social replies and core warm-up need distinct sound signatures

- 狀態：🟢 已修正且驗證通過
- 重現：Compare the recent pass and submersion effects against the ordinary bubble and evaporation sounds.
- 修正：Use a double call and held reply for passes, and a long harmonic sweep before the evaporation tails.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-sound.js:33、creature-sound.js:53
- 驗證：2026-11-26T10:09:18.230Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-054 Gentler call timing with distinct emotional pacing

- 狀態：🟢 已修正且驗證通過
- 重現：Listen to the active creature moods during city passing games and hear the warm-up when entering water.
- 修正：Stretch calls and pauses by mood, prevent phrase overlap, and slow the core resonance onset.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-sound.js:找不到錨點
- 驗證：2026-11-26T10:09:18.246Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-055 Social calls use emotion-specific pitch and level

- 狀態：🟢 已修正且驗證通過
- 重現：Compare nearby passing calls during neutral, joyful, angry and sad moods.
- 修正：Apply a distinct pitch ratio and relative decibel level to each mood while retaining its pace.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：creature-sound.js:7
- 驗證：2026-11-26T10:09:18.261Z；2026-11-26T09-04-40-057Z

## FIXED: ECO-056 Passing games collapse after the 300-adult city start

- 狀態：🟢 已修正且驗證通過
- 重現：Use command 105 with 300 adults and the configured city. Seed 72 records 486 passes in seconds 60?90 and zero in 150?180.
- 修正：Choose reachable and available peers before evaluating willingness, and stagger initial reserves so the population does not need rest and food all at once.
- 後續：保留回歸測試；相關程式變動後重新驗證。
- 位置：rust-ecology/src/lib.rs:825、rust-ecology/src/lib.rs:1421
- 驗證：2026-11-26T10:09:18.299Z；2026-11-26T09-04-40-057Z
