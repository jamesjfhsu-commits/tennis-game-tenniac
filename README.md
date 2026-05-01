# 網球之王：大滿貫征途

2D 網球小遊戲。公開 GitHub Pages 版本不包含私人圖片與音樂素材，遊戲會自動使用 Canvas 繪製角色與簡單音效作為替代。

## 啟動方式

```powershell
node server.mjs
```

開啟：

```text
http://localhost:4173
```

## 操作

- 滑鼠移動：控制角色
- 滑鼠左鍵：普通揮拍，依球與角色位置判定正拍、反拍或截擊
- 技能按鈕：施放絕招
- 1：強力抽球
- 2：怒火發球
- 3：冷靜截擊
- 4：動態跳殺，需先蓄力
- 五球試打：連續 5 顆球練習滑鼠移動與擊球，依擊球品質計分
- 正式比賽：每關採一盤制，Love / 15 / 30 / 40 / Deuce / Advantage，6-6 進入搶七
- 失敗畫面：按 R 重新挑戰本關，按 M 回主畫面

## 素材說明

公開版不包含 `assets/` 資料夾，因此不會公開私人圖片或音樂素材。

本機完整版可以自行保留：

- `assets/images/stickers/`：角色狀態貼圖
- `assets/audio/bgm.wav`：背景音樂

## 工具

重新拆分 PDF 影像：

```powershell
node tools/extract-pdf-images.mjs
```
