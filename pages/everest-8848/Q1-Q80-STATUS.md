# Q1–Q80 需求實作與驗收對照表

> 狀態定義：**已通過（單元/靜態驗證）**｜**部分完成（功能已建置或採示意重建，待實機/外部圖資驗證）**｜**未測（受環境限制尚未實機執行）**。

| 題號 | 摘要 | 實作位置 | 測試證據 | 狀態 |
|---|---|---|---|---|
| Q1 | 休閒登山，標準示範 60–120 分鐘 | `tools/geo/generate_demo_data.py` (105.28 min @ 5×/1×) | `test_route_continuity_and_demo_schedule` | 已通過 |
| Q2 | 尼泊爾南坡經南坳、東南稜攻頂 | `data/built/demo-route.json` | `test_route_continuity_and_demo_schedule` | 已通過 |
| Q3 | 主線從大本營 EBC (5,364 m) 開始 | `src/game/player.js`, `data/built/demo-route.json` | `test_route_continuity_and_demo_schedule` | 已通過 |
| Q4 | 第一人稱／第三人稱／自由攝影機 | `src/game/player.js` (`setCameraMode`) | 靜態驗證；待瀏覽器實測 | 部分完成 |
| Q5 | 有嚮導帶領的商業登山客 | `src/game/npcManager.js` (`TEAM_ROSTER`) | 靜態驗證 | 部分完成 |
| Q6 | 真實高程、衛星與局部建模相疊 | `src/world/terrain.js`, `tools/geo/generate_demo_data.py` | 固定種子示意重建（缺真實 DEM/Sentinel-2） | 部分完成 |
| Q7 | 水平與垂直 1:1，自動行走與倍速 | `src/engine/math.js`, `src/game/player.js` | `test_route_continuity_and_demo_schedule` | 已通過 |
| Q8 | 路線配置固定繩、冰螺絲、鋁梯、路旗、帳篷 | `src/world/worldBuilder.js` | 靜態驗證 | 部分完成 |
| Q9 | 峰頂為中心半徑 150 km 喜馬拉雅山區 | `data/built/peaks.json`, `src/world/terrain.js` | `test_required_major_peaks_and_history_events` | 已通過 |
| Q10 | 登山與自由探索雙模式 | `src/game/player.js`, `src/main.js` | 靜態驗證 | 部分完成 |
| Q11 | 寫實比例、稜線、人物尺度與遠近層次 | `src/world/terrain.js`, `src/world/worldBuilder.js` | 待瀏覽器視覺截圖驗收 | 未測 |
| Q12 | 雪地基本白雪材質與陰影，免腳印形變 | `src/world/terrain.js` | 靜態驗證 | 部分完成 |
| Q13 | 基本日夜循環（日出/白天/黃昏/夜晚） | `src/world/worldBuilder.js` (`updateEnvironment`) | 靜態驗證 | 部分完成 |
| Q14 | 不同海拔同時不同天氣，可穿越雲層並俯瞰 | `src/world/worldBuilder.js` (6,560–6,900m 雲海) | 靜態驗證 | 部分完成 |
| Q15 | 第一人稱低頭見手套、雙腳、登山杖與自身陰影 | `src/game/player.js` (`_buildAvatarMesh`) | 靜態驗證 | 部分完成 |
| Q16 | 旺季大本營：數百帳篷、經幡、祈福、醫療、直升機 | `src/world/worldBuilder.js` (`_buildCamps`, `_buildEbcDetails`) | 靜態驗證 | 部分完成 |
| Q17 | 昆布冰瀑迷宮：冰塔、窄道、冰洞、冰橋、水平垂直梯 | `src/world/worldBuilder.js` (`_buildIcefallAndLadders`) | 靜態驗證 | 部分完成 |
| Q18 | 10–60 m 深立體冰裂縫、漸暗內壁與碰撞 | `src/world/terrain.js` (`sampleTerrain`) | 靜態驗證 | 部分完成 |
| Q19 | C1–C4 個別建模與 NPC 活動 | `src/world/worldBuilder.js`, `src/game/npcManager.js` | 靜態驗證 | 部分完成 |
| Q20 | 夜間頭燈隊伍、黎明群山、峰頂經幡、合照與紀念 | `src/game/npcManager.js`, `src/ui/certificate.js` | 靜態驗證 | 部分完成 |
| Q21 | 桌機鍵鼠、手機平板觸控與介面自適應 | `src/game/player.js`, `index.html`, `styles.css` | 待觸控實機測 | 部分完成 |
| Q22 | 一般 3D 移動（WASD、奔跑、跳躍） | `src/game/player.js` | 靜態驗證 | 部分完成 |
| Q23 | 手動／半自動／全自動隨時切換，介入交還控制 | `src/game/player.js` | 靜態驗證 | 部分完成 |
| Q24 | 失足墜落、繫繩攔住、回最近安全點不丟進度 | `src/game/player.js` (`_triggerFall`) | 靜態驗證 | 部分完成 |
| Q25 | 玩家自由切換 1/2/5/10/30/60 倍速 | `src/engine/math.js` (`TIME_SCALES`), `src/game/expeditionController.js` | `test_60x_substep_event_sweep_and_once_only_camp_skip` | 已通過 |
| Q26 | 水平鋁梯如橋面直接行走轉頭 | `src/world/terrain.js` (`sampleWalkableHeight`), `src/game/player.js` | 靜態驗證 | 部分完成 |
| Q27 | 垂直梯與冰壁前進即攀爬、支援反向下攀 | `src/game/player.js` (`onVerticalClimb`) | 靜態驗證 | 部分完成 |
| Q28 | 進出固定繩自動扣接解除與防墜 | `src/game/player.js` (`_applyRouteMetadata`) | 靜態驗證 | 部分完成 |
| Q29 | 冰斧、冰爪、登山杖僅外觀 | `src/game/player.js` | 靜態驗證 | 部分完成 |
| Q30 | 自動跨障、蹲身過冰洞、側身過窄道 | `src/game/player.js` (`crouching`, `squeezing`) | 靜態驗證 | 部分完成 |
| Q31–Q33 | 無限體力、無飢餓口渴、顯示氣溫無寒冷傷害 | `src/engine/math.js` (`estimateTemperatureC`), `src/main.js` | 靜態驗證 | 已通過 |
| Q34 | 依指定海拔曲線平滑調整移動速度 | `src/engine/math.js` (`speedFactorForElevation`) | `test_elevation_speed_curve` | 已通過 |
| Q35 | 死亡地帶歷史場景與可關閉非血腥紀念標記 | `src/world/worldBuilder.js`, `data/built/history.json` | `test_required_major_peaks_and_history_events` | 已通過 |
| Q36–Q38 | 無限氧氣外觀面罩、固定角色、依區自動換裝 | `src/game/player.js` (`_syncGearForZone`) | 靜態驗證 | 部分完成 |
| Q39 | 1953/1996/2014/2015/2019 查證歷史卡與現代地貌區分 | `data/built/history.json`, `index.html` | `test_required_major_peaks_and_history_events` | 已通過 |
| Q40 | 南坳廢棄氧氣瓶、清山隊員與環境教育 | `src/world/worldBuilder.js` (`_buildSouthColEnvProps`) | 靜態驗證 | 部分完成 |
| Q41–Q45 | 預編 4 種天氣、無傷害遠側雪崩（唯一災害）、無上帝模式 | `src/world/worldBuilder.js`, `src/game/expeditionController.js` | 靜態驗證 | 部分完成 |
| Q46–Q49 | 單趟直攻、營地自由參觀設施帳、首次抵營存檔＋可略過縮時 | `src/game/expeditionController.js`, `src/world/worldBuilder.js` | `test_60x_substep_event_sweep_and_once_only_camp_skip` | 已通過 |
| Q50 | 登頂後三選項：留下、快速回 EBC、親自下山 | `src/game/expeditionController.js`, `index.html` | 靜態驗證 | 部分完成 |
| Q51–Q55 | 全區 500 NPC（EBC 200 / 高山 150 / 途中 150）、12 人商業隊、狀態機、光龍不阻擋、無即時事故 | `src/game/npcManager.js` | 靜態驗證 | 部分完成 |
| Q56–Q60 | 繁中可跳過簡報、區域標題、8 類材質音效、關鍵時刻音樂、可重讀導覽 | `index.html`, `src/engine/audio.js`, `src/main.js` | `test_frontend_dom_ids_and_es_imports` | 部分完成 |
| Q61–Q65 | 動態 HUD、導航開關、2D/3D 地圖、常駐山峰標籤、多槽存檔＋PNG 證書＋台灣旗幟＋3D 回放 | `src/ui/*`, `src/game/saveManager.js`, `src/main.js` | `test_frontend_dom_ids_and_es_imports` | 部分完成 |
| Q66–Q70 | 純網頁、Python 地理管線、FastAPI 選配同步、WebGPU→WebGL2 退回、核心自架 | `src/engine/engine.js`, `api/main.py`, `tools/geo/` | 靜態驗證；待容器實測 | 部分完成 |
| Q71–Q75 | 30m DEM 介面、坡度/海拔過渡材質、GPX 介面、地球曲率下修、缺資料如實揭露 | `tools/geo/generate_demo_data.py`, `src/world/terrain.js` | `test_earth_curvature_drop`, `test_manifest_checksums` | 部分完成 |
| Q76–Q80 | Babylon.js 單一引擎、效能優先、免費程序資產清單、本機與 Docker 部署、里程碑遞進 | `src/engine/engine.js`, `data/built/licenses.json`, `deploy/docker-compose.yml` | 單元與靜態驗證；待實機壓測 | 部分完成 |
