# Gemini Hub (`bstzeng/gemini`)

以模組化卡片方式設計的經典儀器與復古互動工具收藏首頁，每張卡片皆為獨立靜態網頁，無須後端即可執行。

## 已收錄互動模組（16 款）

| 模組 | 路徑 | 特色 |
|---|---|---|
| 桃園塔台 3D：我是航管員｜RCTP Tower ATC | `pages/rctp-tower-atc/` | Three.js 日系清爽 3D 桃園雙跑道空管：3D 塔台＋2D 雷達／ASDE-X、中華/長榮/星宇/虎航/ANA/JAL/國泰、尾流/FOD/Mayday、雙語語音與手機平板觸控 |
| 聖母峰：世界之巔｜Project Everest 8848.86 | `pages/everest-8848/` | Babylon.js 1:1 聖母峰南坡 3D 遠征：昆布冰瀑鋁梯、C1–C4、500 名 NPC、2D/3D 地圖與 PNG 登頂證書 |
| 電子訊號傳送模擬器 3D | `pages/signal-simulator/` | 3D 第一人稱化身電子、電磁波與雷射光子穿梭主機板、CPU 電晶體、光纖與雙 GPU |
| 鳥媽媽模擬器 3D：羽翼與小巢 | `pages/mother-bird/` | 吉卜力 3D 生態育兒：綠繡眼/家燕/台灣藍鵲、鳥眼四色 UV 視覺、築巢孵蛋與首飛 |
| 金探子大逃亡 3D：別抓我！ | `pages/snitch-escape/` | 3D 魁地奇反套路模擬器：扮演金探子戲耍搜捕手、引誘互撞、穿環與炫光閃盲 |
| 莫爾斯電碼訓練卡 Pro | `pages/morse-trainer/` | 黑金 PCB、26 字母 LED 樹、CW 音效、錄音回放、文字發報 |
| 恩尼格瑪密碼機 M3 | `pages/enigma-m3/` | 3 轉子雙步進、插線板、鎢絲燈板、路徑圖解與破譯挑戰 |
| 阿波羅登月電腦 DSKY | `pages/apollo-dsky/` | 綠光七段顯示器、VERB/NOUN 指令、1202 警報與登月任務 |
| Altair 8800 撥動開關電腦 | `pages/altair-8800/` | 紅光 LED 陣列、金屬撥動開關、二進位程式執行與教學 |
| 短波無線電與 CRT 示波器 | `pages/shortwave-crt/` | 綠光 CRT 波形、白噪音調頻旋鈕、搜尋隱藏數字電台 |
| 黑金 PCB 步進鼓機 808 | `pages/pcb-drum-808/` | 16 步進發光按鈕、Web Audio 808 合成鼓聲與節奏教學 |
| 轉盤電話與人工總機交換台 | `pages/rotary-switchboard/` | 拖曳回彈脈衝轉盤、DTMF 對比教學與限時接線生遊戲 |
| Simon Says 聲光記憶 PCB | `pages/simon-pcb/` | 黑金 PCB 四色發光鍵、無盡／倒序／極速記憶挑戰 |
| 穿孔紙帶電傳打字機 | `pages/teletype-tape/` | 字槌聲＋回車鈴、5/8 孔打洞紙帶與光學掃描解碼 |
| 航海六分儀與天文定位儀 | `pages/nautical-sextant/` | 黃銅六分儀微調、海平面對齊望遠鏡與尋島經緯度挑戰 |
| Curta 手搖計算機與 E6B 飛行尺 | `pages/curta-e6b/` | Curta 機械手搖齒輪計算機＋E6B 航空圓盤計算尺 |

## 如何新增卡片

編輯 `cards.js`，在 `window.HUB_CARDS` 陣列中新增一個物件並設定 `href` 即可。

## 部署到 GitHub Pages

1. 前往 GitHub 專案頁面的 **Settings → Pages**。
2. **Source** 選擇 **Deploy from a branch**，分支選 `main`、資料夾選 `/ (root)` 後儲存。
3. 稍候約 1 分鐘，即可透過 `https://bstzeng.github.io/gemini/` 瀏覽首頁與所有互動模組。
