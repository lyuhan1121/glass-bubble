# Why
ECO-034：最新4秒錄影仍見生物抖動；先前FPS/位置探針沒有量角速度與來回轉向。
# What Changes
穩定ID的朝向狀態、有限角速度與加速度、阻尼抑制短時轉向反覆；保留原位置路徑與生態。
# Capabilities
- rotation: bounded visible orientation
# Impact
ActorPresentation、回歸與錄影檢查。非目標：不凍結生物、不刪除自然變形、不放寬碰撞與位移限制。
