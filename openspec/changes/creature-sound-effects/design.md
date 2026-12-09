## Context

Rust 快照提供進出水域與傳球計數。

## Goals / Non-Goals

加入可選的行為音效。環境音留待後續。

## Decisions

瀏覽器點擊後啟用 Web Audio。以計數差值觸發，依鏡頭距離衰減並限制播放頻率。首次快照、暫停與重設建立新計數基準。

## Risks / Trade-offs

傳球計數為全場累計，音源以鏡頭附近正在玩球的個體估計。
