# Gemini Hub (`bstzeng/gemini`)

以模組化卡片方式設計的個人專案入口首頁，方便未來持續新增工具、筆記與子頁面。

## 檔案結構

- `index.html`：首頁主架構
- `styles.css`：版面樣式（支援深色 / 淺色主題與 RWD 響應式設計）
- `cards.js`：卡片資料設定檔（未來擴充卡片與設定內頁連結都在這裡）
- `app.js`：卡片渲染、即時搜尋、分類篩選與互動邏輯

## 如何新增卡片或接上內頁

開啟 `cards.js`，在 `window.HUB_CARDS` 陣列中新增或修改項目即可：

```js
{
  id: "my-new-module",
  title: "新功能名稱",
  description: "簡短說明這個模組的用途。",
  category: "工具",
  icon: "sparkles", // sparkles | rocket | book | workflow | flask | bookmark | code
  accent: "blue",   // blue | violet | emerald | cyan | amber | rose
  status: "active", // active | wip | planned
  href: "./pages/my-new-module/",
  tags: ["標籤一", "標籤二"]
}
```

## 部署到 GitHub Pages

1. 前往 GitHub 專案頁面的 **Settings → Pages**。
2. **Source** 選擇 **Deploy from a branch**，分支選 `main`、資料夾選 `/ (root)` 後儲存。
3. 稍候約 1 分鐘，即可透過 `https://bstzeng.github.io/gemini/` 瀏覽首頁。
