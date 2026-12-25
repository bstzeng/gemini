/**
 * 首頁卡片設定檔（未來擴充只需要在這裡新增或修改卡片）
 *
 * 欄位說明：
 * - id: 唯一識別碼
 * - title: 卡片標題
 * - description: 卡片簡短說明
 * - category: 分類名稱（上方篩選標籤會自動產生）
 * - icon: 圖示名稱（radio | lock | rocket | cpu | waveform | music | phone | gamepad | terminal | compass | dial | sparkles | book | workflow | flask | bookmark | code）
 * - accent: 卡片強調色（blue | violet | emerald | cyan | amber | rose）
 * - status: 狀態（"active" 已啟用 | "wip" 開發中 | "planned" 預留擴充）
 * - href: 內頁連結（例如 "./pages/enigma-m3/"；尚未建立內頁可保留 ""）
 * - tags: 關鍵字標籤（選填）
 */
window.HUB_CARDS = [
  {
    id: "rctp-tower-atc",
    title: "桃園塔台 3D：我是航管員｜RCTP Tower ATC",
    description: "日系清爽 3D 桃園國際機場（RCTP）塔台空管模擬！支援手機平板觸控與雙畫面（3D 塔台＋進離場雷達／ASDE-X 地面圖），指揮中華、長榮、星宇、虎航、ANA、JAL、國泰與全貨機，挑戰六大班表、濃霧盲操、颱風 Mayday 與 AI 副手。",
    category: "經典遊戲",
    icon: "tower",
    accent: "cyan",
    status: "active",
    href: "./pages/rctp-tower-atc/",
    tags: ["3D", "桃園機場", "航管員", "空管塔台"]
  },
  {
    id: "everest-8848",
    title: "聖母峰：世界之巔｜Project Everest 8848.86",
    description: "Babylon.js 1:1 比例 3D 聖母峰南坡遠征！從大本營穿過昆布冰瀑鋁梯、西部冰斗、洛子冰壁、南坳至 8,848.86 m 峰頂，支援手動／半自動／全自動、500 名 NPC、2D/3D 地圖與登頂證書。",
    category: "經典遊戲",
    icon: "mountain",
    accent: "cyan",
    status: "active",
    href: "./pages/everest-8848/",
    tags: ["3D", "Babylon.js", "聖母峰", "1:1地形"]
  },
  {
    id: "signal-simulator",
    title: "電子訊號傳送模擬器 3D",
    description: "3D 第一人稱化身電子、電磁波與雷射光子！按下 Enter 衝入主機板、開蓋微觀深入 CPU 快取與 CMOS 電晶體、穿越有線雙絞線或 Wi-Fi、光纖全反射隧道與雙 GPU NVLink 推論，再化作琥珀光流飆回家中螢幕。",
    category: "密碼通訊",
    icon: "waveform",
    accent: "cyan",
    status: "active",
    href: "./pages/signal-simulator/",
    tags: ["3D", "微觀CPU", "有線/Wi-Fi", "光纖與雙GPU"]
  },
  {
    id: "mother-bird",
    title: "鳥媽媽模擬器 3D：羽翼與小巢",
    description: "吉卜力清新自然 3D 生態育兒遊戲！自選綠繡眼、家燕或台灣藍鵲，築巢、孵蛋、開啟鳥眼四色 UV 視覺捕蟲並陪伴三隻雛鳥離巢首飛。",
    category: "經典遊戲",
    icon: "feather",
    accent: "emerald",
    status: "active",
    href: "./pages/mother-bird/",
    tags: ["3D", "吉卜力風", "鳥眼視覺", "育兒"]
  },
  {
    id: "snitch-escape",
    title: "金探子大逃亡 3D：別抓我！",
    description: "暗黑雷雨夜 3D 魁地奇反套路模擬器！扮演精緻雕紋金探子在暴雨閃電與火炬看台間拖曳金光尾跡，貼臉嘲諷搜捕手並騙他們空中互撞。",
    category: "經典遊戲",
    icon: "sparkles",
    accent: "amber",
    status: "active",
    href: "./pages/snitch-escape/",
    tags: ["3D", "魁地奇", "雷雨夜", "金探子"]
  },
  {
    id: "morse-trainer",
    title: "莫爾斯電碼訓練卡 Pro",
    description: "擬真黑金 PCB 摩爾斯電碼練習器，支援即時 CW 蜂鳴聲、圓形短音與矩形長音 LED 路徑發光、錄音回放與文字發報。",
    category: "密碼通訊",
    icon: "radio",
    accent: "amber",
    status: "active",
    href: "./pages/morse-trainer/",
    tags: ["CW", "LED", "PCB", "音效"]
  },
  {
    id: "enigma-m3",
    title: "恩尼格瑪密碼機 M3",
    description: "還原二戰三轉子與插線板加密機，配備復古鎢絲燈板、齒輪喀噠聲、即時路徑圖解教學與密電破譯關卡。",
    category: "密碼通訊",
    icon: "lock",
    accent: "amber",
    status: "active",
    href: "./pages/enigma-m3/",
    tags: ["Enigma", "轉子", "插線板", "解密"]
  },
  {
    id: "apollo-dsky",
    title: "阿波羅登月電腦 DSKY",
    description: "1969 年登月艙電腦操作面板，綠光七段顯示器、VERB/NOUN 指令教學、1202 警報模擬與登月檢查清單任務。",
    category: "太空電腦",
    icon: "rocket",
    accent: "emerald",
    status: "active",
    href: "./pages/apollo-dsky/",
    tags: ["Apollo", "AGC", "DSKY", "太空"]
  },
  {
    id: "altair-8800",
    title: "Altair 8800 撥動開關電腦",
    description: "1975 年微型電腦始祖前面板，整排紅光 LED 與金屬撥動開關，手把手學會二進位輸入、加法程式與跑馬燈。",
    category: "太空電腦",
    icon: "cpu",
    accent: "rose",
    status: "active",
    href: "./pages/altair-8800/",
    tags: ["8-bit", "二進位", "LED", "復古電腦"]
  },
  {
    id: "shortwave-crt",
    title: "短波無線電與 CRT 示波器",
    description: "螢光綠 CRT 波形螢幕搭配實體調頻旋鈕與雜訊合成音效，搜尋神秘數字電台並解讀隱藏波形密碼。",
    category: "密碼通訊",
    icon: "waveform",
    accent: "emerald",
    status: "active",
    href: "./pages/shortwave-crt/",
    tags: ["CRT", "示波器", "短波", "數字電台"]
  },
  {
    id: "pcb-drum-808",
    title: "黑金 PCB 步進鼓機 808",
    description: "黑金電路板風格 16 步進電子鼓機，內建 Web Audio 808 合成鼓聲、經典節奏型教學與即時發光掃描編曲。",
    category: "聲光音樂",
    icon: "music",
    accent: "amber",
    status: "active",
    href: "./pages/pcb-drum-808/",
    tags: ["TR-808", "節奏機", "PCB", "編曲"]
  },
  {
    id: "rotary-switchboard",
    title: "轉盤電話與人工總機交換台",
    description: "可拖曳回彈的脈衝撥號轉盤與雙音多頻原理教學，附限時「人工接線生」插拔跳線挑戰小遊戲。",
    category: "密碼通訊",
    icon: "phone",
    accent: "cyan",
    status: "active",
    href: "./pages/rotary-switchboard/",
    tags: ["轉盤電話", "DTMF", "交換機", "接線生"]
  },
  {
    id: "simon-pcb",
    title: "Simon Says 聲光記憶 PCB",
    description: "黑金 PCB 復刻 1978 經典四色發光聲光記憶機，支援無盡模式、倒序挑戰與音階加速記憶考驗。",
    category: "經典遊戲",
    icon: "gamepad",
    accent: "violet",
    status: "active",
    href: "./pages/simon-pcb/",
    tags: ["Simon", "記憶遊戲", "LED", "音階"]
  },
  {
    id: "teletype-tape",
    title: "穿孔紙帶電傳打字機",
    description: "體驗金屬字槌聲與行末回車鈴，將文字打成 5 孔／8 孔穿孔紙帶，再餵入光學掃描讀卡機還原解碼。",
    category: "太空電腦",
    icon: "terminal",
    accent: "amber",
    status: "active",
    href: "./pages/teletype-tape/",
    tags: ["紙帶", "Teletype", "ASCII", "打字機"]
  },
  {
    id: "nautical-sextant",
    title: "航海六分儀與天文定位儀",
    description: "黃銅六分儀微調視角對齊太陽與海平面，學習不用 GPS 計算經緯度，挑戰大航海尋島定位任務。",
    category: "機械導航",
    icon: "compass",
    accent: "blue",
    status: "active",
    href: "./pages/nautical-sextant/",
    tags: ["六分儀", "天文導航", "經緯度", "航海"]
  },
  {
    id: "curta-e6b",
    title: "Curta 手搖計算機與 E6B 飛行尺",
    description: "一頁收錄兩大精密機械神器：轉動手搖柄用齒輪算乘除法，並旋轉航空圓盤計算尺解開航速與油量考題。",
    category: "機械導航",
    icon: "dial",
    accent: "violet",
    status: "active",
    href: "./pages/curta-e6b/",
    tags: ["Curta", "E6B", "機械計算", "航空"]
  },
  {
    id: "notes",
    title: "知識與筆記",
    description: "預留擴充：記錄開發心得、技術文件、學習整理與常用指令速查表。",
    category: "預留擴充",
    icon: "book",
    accent: "emerald",
    status: "planned",
    href: "",
    tags: ["文件", "知識庫"]
  },
  {
    id: "lab",
    title: "實驗室",
    description: "預留擴充：測試新點子、介面原型（Prototype）與各種實驗性互動工具。",
    category: "預留擴充",
    icon: "flask",
    accent: "cyan",
    status: "planned",
    href: "",
    tags: ["Prototype", "測試"]
  }
];
