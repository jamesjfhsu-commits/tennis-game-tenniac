# GitHub Pages 部署指南

這個遊戲可以透過 GitHub Pages 部署為靜態網站。以下說明兩種常見方式，並說明如何讓網頁版與本機版本保持一致。

## 一、GitHub Pages 從 repository 根目錄部署

推薦方式：將 GitHub Pages 的來源設為 `main`（或你使用的分支）/ 根目錄。

1. 進入 GitHub repository 的 `Settings`。
2. 在 `Pages` 區段選擇 `Branch: main`，`Folder: / (root)`。
3. 確認 `index.html`、`style.css`、`src/game.js` 等文件位於 repository 根目錄。
4. 如果要與本機版本完全一致，請同時部署 `assets/` 內容。
   - `assets/images/stickers/*.png`
   - `assets/audio/bgm.wav`

## 二、GitHub Pages 從 `docs/` 資料夾部署

如果你希望 GitHub Pages 來源為 `docs/`，則需要把靜態網站內容放到 `docs/`：

1. 進入 GitHub repository 的 `Settings`。
2. 在 `Pages` 區段選擇 `Branch: main`，`Folder: /docs`。
3. 將以下內容複製到 `docs/`：
   - `index.html`
   - `style.css`
   - `src/game.js`
   - 需要的 `assets/` 檔案（如果要完全相同）
4. 若使用 `docs/` 部署，請確保檔案路徑仍為相對路徑，保持 `assets/audio/bgm.wav`、`assets/images/stickers/*.png` 可存取。

## 三、保持本機與網頁版一致的要點

- GitHub Pages 仍是靜態站，無法執行 `server.mjs`。`server.mjs` 只用於本機開發。
- `src/game.js` 目前已實作：
  - 如果 `assets/` 不存在，網頁版會自動使用 Canvas 繪圖與 Web Audio 合成音效。
  - 遊戲規則、操作、關卡和得分邏輯仍與本機版本一致。
- 若要 100% 相同，請部署完整 `assets/`。

## 四、部署檢查清單

- [ ] `index.html` 與 `src/game.js` 已上傳到 Pages 來源位置。
- [ ] `style.css` 已上傳。
- [ ] `assets/` 內容可用（如需要完整貼圖與背景音樂）。
- [ ] GitHub Pages 設定為正確分支與資料夾。
- [ ] 打開 GitHub Pages 網址後，瀏覽器 Console 沒有 404 或資源載入錯誤。
- [ ] 操作、按鈕、技能與比賽規則正常執行。

## 五、私有素材處理建議

如果 `assets/` 為私人素材，不想公開：

- 可在 private branch 或 private repository 上發布完整版本。
- 公開版本則保留 `assets/` 排除設定，並讓網頁版使用內建 fallback 表現。
- README 與 `docs/資料夾結構.md` 已說明這種差異。
