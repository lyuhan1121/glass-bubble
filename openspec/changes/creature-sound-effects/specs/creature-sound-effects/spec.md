## ADDED Requirements

### Requirement: 行為音效

城市預覽 SHALL 提供預設關閉的音效以及音量調整。

#### Scenario: 玩家開啟音效

- **WHEN** 玩家開啟音效且附近發生入水、出水或泡泡傳球
- **THEN** 播放對應的短音效並依距離衰減

#### Scenario: 停用與重新建立基準

- **WHEN** 音效停用、模擬暫停或快照計數歸零
- **THEN** 不補播先前的行為音效

#### Scenario: Water ears swing near the camera

- **WHEN** behavior audio is enabled and a visible creature with developed ears reaches the middle of an ear swing near the camera
- **THEN** the app plays a soft jelly sound that fades with camera distance

#### Scenario: A creature swims below the surface

- **WHEN** behavior audio is enabled and a nearby creature swims below the surface
- **THEN** the app plays rounded bubble notes with quiet gaps between them
