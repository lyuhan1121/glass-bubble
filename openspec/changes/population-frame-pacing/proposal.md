# Why
ECO-032/033：300隻實際模擬出現抖動與卡頓，須分開處理快照節奏與繪圖成本。
# What Changes
量測並保留已通過的原快照插值；遠景花叢細分、姿態矩陣重用、空批次隱藏及依距離使用卵折射。
# Capabilities
- presentation: smooth snapshot pacing and distant plant detail
# Impact
畫面端；非目標：不刪生物或花株、不改地形/碰撞/生態時速/情緒、不取消陰影或近看折射。
