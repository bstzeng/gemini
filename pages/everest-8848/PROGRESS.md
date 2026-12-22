# Project Everest 8848.86 — 開發進度紀錄 (`PROGRESS.md`)

> 專案整合於 `gemini.bstzeng.cc` (`bstzeng/gemini`) 靜態卡片入口，主頁路徑：`pages/everest-8848/`。

## 工程假設與架構決策
1. **靜態 GitHub Pages 零建置相容**：`gemini.bstzeng.cc` 直接從儲存庫根目錄以靜態檔案提供服務，且目前開發機無安裝 Node.js；因此 `pages/everest-8848/` 採用瀏覽器原生 ES Modules + Babylon.js CDN（雙備援）架構，零編譯即可直接於本機與 GitHub Pages 執行。
2. **示範地形與路線揭露（示意重建）**：因未綁定 Copernicus DEM GLO-30 / Sentinel-2 / 授權 GPX 外部金鑰與原始圖資，系統提供固定種子的 1:1 比例「示意重建（Demo Reconstruction）」路線與地形，並於主選單、地圖、HUD 與登頂證書明確標註，且保留相同 JSON/Pipeline 載入介面（`tools/geo/generate_demo_data.py`），可隨時替換為真實圖資。
3. **可選跨裝置同步 API**：主遊戲預設使用 IndexedDB 本機優先存檔，完整支援靜態執行；另於 `pages/everest-8848/api/` 與 `pages/everest-8848/deploy/` 提供 FastAPI + SQLite + Docker Compose 同步服務與容器部署設定。

## 里程碑進度

| 里程碑 | 狀態 | 實作摘要 | 測試證據 |
|---|---|---|---|
| **M1 全程可玩** | 已實作（待瀏覽器互動實測） | EBC (5,364 m) → 昆布冰瀑鋁梯/冰洞/垂直梯 → C1 → 西部冰斗 → C2 → 洛子冰壁 → C3 → 黃帶/日內瓦岩脊 → C4 → 陽台 → 南峰 → 雪簷 → 希拉蕊台階 → 8,848.86 m 峰頂；支援手動／半自動／全自動、1×–60× 倍速、三種視角、防墜復位、登頂三選項與反向徒步下山 | `tests/test_everest_core.py` 9/9 通過（連續弧長、60× 子步進掃描、單次營地切時、不重複登頂、ES/DOM 完整檢查） |
| **M2 地理校準** | 部分完成（示意重建） | Python 雙精度 WGS84↔AEQD 投影管線、150 km 喜馬拉雅群峰、遠景地球曲率 `d²/(2R)` 下修、固定種子 1:1 南坡路線與 manifest SHA-256 校驗；待接入真實 Copernicus DEM 30m / Sentinel-2 / 兩條授權 GPX | `test_wgs84_local_aeqd_roundtrip`, `test_earth_curvature_drop`, `test_manifest_checksums` 通過 |
| **M3 場景及旅程** | 已實作（待視覺截圖驗收） | 旺季大本營 220 帳篷＋祈福瑪尼堆＋直升機停機坪＋可參觀設施帳、昆布冰瀑冰塔/3D深裂縫/鋁梯/藍冰洞、C1–C4 個別場景、500 名邏輯 NPC 與 12 人商業隊、多高度穿雲層天氣、Web Audio 材質腳步聲與關鍵音樂、遠側無傷害雪崩、繁中簡報與 1953–2019 查證歷史卡 | 單元與靜態檢查通過；Chrome 自動化因未開啟遠端偵錯暫時受阻 |
| **M4 地圖與同步** | 已實作（API/跨裝置待容器實測） | 2D 等高線／3D 地形切換地圖、坡度熱圖、500 NPC 與足跡圖層、地標快跳、IndexedDB 多槽存檔＋匯出＋revision 衝突架構、1600×1100 同源 PNG 證書（含台灣旗幟選項）、斷段校核 3D 回放 | 靜態與單元測試通過 |
| **M5 效能及發行** | 部分完成 | WebGPU 優先＋WebGL 2 退回、浮動原點、有上限 LRU 地形瓦片快取（49 塊）、GPU ThinInstance 批次繪製、觸控搖桿＋安全區、Docker Compose 部署範本 | 待於實機桌機/手機瀏覽器量測 FPS、P95 與容器重啟還原 |

## 下一個可執行動作
1. 在 Chrome 開啟 `chrome://inspect/#remote-debugging`（或於本機執行 `python -m http.server 8765 --bind 127.0.0.1` 後開啟 `http://127.0.0.1:8765/`），執行即時 3D 瀏覽器實測與各區固定機位截圖。
2. 如需切換為真實地理圖資（M2 完整地理還原），將 Copernicus DEM GLO-30 GeoTIFF 與兩條以上授權 GPX 放入 `pages/everest-8848/data/raw/` 並擴充 `tools/geo/generate_demo_data.py`。
