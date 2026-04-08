# 圖像處理工具 TracBas

TracBas v0.2 是一個以 Node.js 與 Fabric.js 建立的單頁式影像編輯工具，提供圖層堆疊、白底去背、文字與塗鴉、節慶模板、PNG 匯出，以及可收合的圖層清單。

## 功能

- 多圖層合成與堆疊排序
- 圖像旋轉、縮放、拖曳
- 白色背景自動去背
- 文字輸入與自由手繪
- 上傳自訂圖層
- 內建節慶模板
- 匯出編輯結果為 PNG
- 圖層清單收合切換

## 技術

- Node.js
- Express
- Fabric.js

## 啟動方式

```bash
npm install
npm start
```

啟動後開啟 `http://localhost:3000`。

## 專案結構

```text
.
├─ public/
│  ├─ assets/templates/
│  ├─ scripts/app.js
│  ├─ styles/app.css
│  └─ index.html
├─ intro.md
├─ package.json
└─ server.js
```

## v0.2 範圍

詳細需求與規格紀錄在 `intro.md`。
