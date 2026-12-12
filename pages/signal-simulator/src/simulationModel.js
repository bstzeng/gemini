/**
 * 3D 電子訊號傳送模擬器 — 18 步雙尺度軌道時間軸、微觀 CPU 與多 GPU 計算模型
 * 所有延遲與傳輸數值皆標註為教學示意假設值（Illustrative Assumptions）。
 */

export const DEFAULT_PROMPT = '天空為什麼是藍色的？';

export const RESPONSE_SEGMENTS = [
  {
    id: 'seg-1',
    tokens: ['瑞', '利', '散', '射'],
    text: '瑞利散射',
    chunkLabel: 'SSE Chunk #1（4 tokens → 1 區塊 → 1 TCP 封包）',
    packetMapping: '多對一：4 個短中文 token 合併為 1 個串流區塊，裝進 1 個加密封包送回',
    computedMsOffset: 0,     // 128.0 ms (wired)
    displayedMsOffset: 20.5, // 148.5 ms (wired) / 157.5 ms (wifi: +4.5ms)
  },
  {
    id: 'seg-2',
    tokens: ['（Rayleigh', ' scattering）', '讓', '短', '波', '長'],
    text: '（Rayleigh scattering）讓短波長',
    chunkLabel: 'SSE Chunk #2（6 tokens → 1 區塊 → 1 TCP 封包）',
    packetMapping: '多對一：中英文子詞 token 合併為 1 個串流區塊',
    computedMsOffset: 7,
    displayedMsOffset: 48,
  },
  {
    id: 'seg-3',
    tokens: ['的', '藍光', '在', '大氣', '中', '比', '紅光'],
    text: '的藍光在大氣中比紅光',
    chunkLabel: 'SSE Chunk #3（7 tokens → 1 區塊 → 1 TCP 封包）',
    packetMapping: '多對一：連續語意片段批次串流，減少網路標頭開銷',
    computedMsOffset: 13.5,
    displayedMsOffset: 78,
  },
  {
    id: 'seg-4',
    tokens: ['更容易', '向', '四面', '八方', '散射', '，'],
    text: '更容易向四面八方散射，',
    chunkLabel: 'SSE Chunk #4（6 tokens → 1 區塊 → 1 TCP 封包）',
    packetMapping: '平行管線：家中剛顯示第 1 段時，資料中心已算到第 4 段',
    computedMsOffset: 19.5,
    displayedMsOffset: 108,
  },
  {
    id: 'seg-5',
    tokens: ['因此', '晴朗', '白天', '抬頭', '看見', '的', '天空', '呈現', '藍色', '。'],
    text: '因此晴朗白天抬頭看見的天空呈現藍色。',
    chunkLabel: 'SSE Chunk #5（10 tokens → 1 長區塊 → 可切為 1–2 封包）',
    packetMapping: '一對多示意：若單一串流區塊超過 TCP MSS，會切分多個 IP 封包傳輸',
    computedMsOffset: 42,
    displayedMsOffset: 136,
  },
];

export function tokenizePromptIllustrative(promptText) {
  const clean = (promptText || DEFAULT_PROMPT).trim() || DEFAULT_PROMPT;
  if (clean === DEFAULT_PROMPT) {
    return [
      { id: 10428, text: '天空' },
      { id: 48291, text: '為什麼' },
      { id: 4921, text: '是' },
      { id: 33904, text: '藍色' },
      { id: 2113, text: '的' },
      { id: 1988, text: '？' },
    ];
  }
  const tokens = [];
  let i = 0;
  const baseId = 12000;
  while (i < clean.length) {
    const ch = clean[i];
    if (/[A-Za-z0-9]/.test(ch)) {
      let j = i;
      while (j < clean.length && /[A-Za-z0-9]/.test(clean[j])) j++;
      tokens.push({ id: baseId + tokens.length * 317, text: clean.slice(i, j) });
      i = j;
    } else if (/[\u4e00-\u9fff]/.test(ch)) {
      const step = i + 1 < clean.length && /[\u4e00-\u9fff]/.test(clean[i + 1]) ? 2 : 1;
      tokens.push({ id: baseId + tokens.length * 421, text: clean.slice(i, i + step) });
      i += step;
    } else {
      tokens.push({ id: 1900 + (ch.charCodeAt(0) % 900), text: ch });
      i += 1;
    }
  }
  return tokens.slice(0, 14);
}

/**
 * 3D 場景六大區域快速傳送視角（供「3D 上帝視角」與「區域快速導覽」切換）
 */
export const REALMS = [
  { id: 'overview', label: '3D 全景總覽', camPos: [76, 56, 86], target: [76, 2, 0] },
  { id: 'motherboard', label: '① 主機板與鍵盤', camPos: [15, 16, 25], target: [16, 1.5, 0] },
  { id: 'cpu', label: '② 微觀 CPU 內部', camPos: [22, 13.5, 13.5], target: [22, 7.2, 0] },
  { id: 'lan', label: '③ 有線 / Wi-Fi', camPos: [54, 18, 28], target: [54, 2, 0] },
  { id: 'fiber', label: '④ FTTH 光纖骨幹', camPos: [102, 20, 32], target: [102, 2, 0] },
  { id: 'gpu', label: '⑤ 資料中心雙 GPU', camPos: [152, 22, 32], target: [154, 3, 0] },
];

/**
 * 18 步完整 3D 軌道時間軸（總播放 40 秒）
 * trackSeg 對應 world3d.js 中的 3D 空間軌道段，讓「訊號化身」精準沿 3D 設備穿梭並變形！
 */
export function buildTimeline(mode = 'wired') {
  const isWifi = mode === 'wifi';
  const lanUpMs = isWifi ? 5.0 : 0.5;
  const lanDownMs = isWifi ? 5.0 : 0.5;

  const t0 = 0.0;
  const t1 = 0.7;   // 鍵盤 Enter -> USB -> PCH
  const t2 = 1.1;   // CPU IHS 開蓋 -> 進入 L1/L2 快取與控制單元
  const t3 = 1.5;   // 微觀 CMOS 電晶體閘極開合 (0 <-> 1) + 讀 RAM 加密
  const t4 = 2.0;   // 主機板 15cm 差動走線 (探點 A/B 1.00ns) + DMA 送網卡
  const t5 = t4 + 0.5; // 準備進入有線或 Wi-Fi
  const t6 = t5 + lanUpMs; // 穿越有線雙絞線或 Wi-Fi 電磁波前 -> 家用整合路由器
  const t7 = t6 + 1.5;     // 路由器查表換殼 + ONT 電轉光
  const t8 = t7 + 5.5;     // 光纖全反射隧道 -> 電信商接取 (OLT/BRAS)
  const t9 = t8 + 8.0;     // ISP 骨幹核心 -> 資料中心入口
  const t10 = t9 + 2.0;    // 資料中心 100GbE 網卡 -> API 端點 TLS 解密 -> Host RAM
  const t11 = t10 + 10.0;  // 排隊 + BPE 分詞器 -> 傳入 GPU HBM
  const t12 = t11 + 78.0;  // 雙 GPU Prefill（HBM 讀入 + NVLink All-Reduce 8+7=15 + KV Cache）
  const t13 = t12 + 20.0;  // Decode 首段 Token 產生（「第一個 Token 算出來」時刻！）
  const t14 = t13 + 4.0;   // SSE 編碼 + TLS 加密 -> 網卡變身琥珀回程光束
  const t15 = t14 + 13.5;  // 示例非對稱回程光纖 -> ONT 光轉電 -> 家用路由器
  const t16 = t15 + lanDownMs; // 家用有線或 Wi-Fi 回傳電腦網卡 DMA -> RAM
  const t17 = t16 + 2.5;   // 瀏覽器解密繪製 3D 螢幕首段文字（「第一段文字顯示出來」時刻！）
  const t18 = t17 + 132.0; // 後續 4 段平行串流完畢

  const steps = [
    {
      index: 0,
      stage: 1,
      realm: 'motherboard',
      playStart: 0.0,
      playEnd: 2.2,
      simStartMs: t0,
      simEndMs: t1,
      direction: 'request',
      avatarForm: 'diff_pulse',
      trackSeg: 'kbd_to_usb',
      threadTag: '事件線 A：鍵盤硬體中斷',
      title: '按下 Enter：化身 USB 差動脈衝衝入主機板 PCH',
      fromLabel: '實體鍵盤 (Enter 鍵帽)',
      toLabel: 'USB 差動線 → PCH USB 控制器',
      medium: 'USB 雙線差動電訊號（D+ / D- 反相電壓）',
      converter: '機械按鍵開關導通 ➔ USB 控制器 (xHCI) 產生中斷',
      summary: '你現在就是按鍵觸發的第一道青色差動電脈衝！沿著透明 USB 銅線衝進示例 x86 主機板的 PCH 晶片組，準備叫醒 CPU：「使用者按下 Enter 了！」',
      scaleMode: 'ms',
      recommendedLab: 'probe',
    },
    {
      index: 1,
      stage: 1,
      realm: 'cpu',
      playStart: 2.2,
      playEnd: 4.8,
      simStartMs: t1,
      simEndMs: t2,
      direction: 'request',
      avatarForm: 'cpu_logic',
      trackSeg: 'cpu_dive_cache',
      threadTag: '微觀深入 CPU ①：散熱蓋升起與快取管線',
      title: 'CPU 封裝開蓋！俯衝矽晶圓核心、L1/L2 快取與控制單元',
      fromLabel: '主機板 CPU 插槽 (IHS 剖開)',
      toLabel: 'CPU 核心 → L1/L2 快取 → 控制單元與 ALU',
      medium: '矽晶片多層金屬互連高速電脈衝（奈秒至皮秒級）',
      converter: 'CPU 中斷向量解碼 ➔ 喚醒瀏覽器執行緒讀取指令',
      summary: 'CPU 金屬散熱蓋在你眼前緩緩升起！你沿著矽晶圓核心穿梭於發光的 L1/L2 快取高塔與控制單元，觸發瀏覽器應用程式去讀取早已存在記憶體裡的 prompt。',
      scaleMode: 'ns',
      recommendedLab: 'probe',
    },
    {
      index: 2,
      stage: 1,
      realm: 'cpu',
      playStart: 4.8,
      playEnd: 7.6,
      simStartMs: t2,
      simEndMs: t3,
      direction: 'request',
      avatarForm: 'cmos_gate',
      trackSeg: 'cpu_cmos_alu',
      threadTag: '微觀深入 CPU ②：CMOS 電晶體閘極 0/1 翻轉',
      title: '深入奈米級 CMOS 電晶體：閘極高速開合執行 UTF-8 與 TLS 加密',
      fromLabel: 'ALU 算術邏輯管線',
      toLabel: 'MOSFET 源極 / 閘極 / 汲極開關陣列',
      medium: '奈米級 MOSFET 閘極電場導通（數十億電晶體每秒翻轉數十億次）',
      converter: 'CMOS 邏輯閘（AND/XOR）完成 AES-GCM TLS 1.3 加密',
      summary: '歡迎來到電腦的最微觀心臟！成排 MOSFET 電晶體閘極在你身旁瞬間通電開合（0 ↔ 1），將「天空為什麼是藍色的？」從記憶體讀出、轉為 UTF-8 並加密成密文封包。',
      scaleMode: 'ns',
      recommendedLab: 'probe',
    },
    {
      index: 3,
      stage: 1,
      realm: 'motherboard',
      playStart: 7.6,
      playEnd: 10.2,
      simStartMs: t3,
      simEndMs: t4,
      direction: 'request',
      avatarForm: 'diff_pulse',
      trackSeg: 'ram_probe_dma',
      threadTag: '事件線 B：差動走線探點 A/B 與 PCIe DMA',
      title: '掠過 15 cm 主機板差動走線（探點 A→B 相差 1 ns）經 DMA 進網卡',
      fromLabel: 'DDR5 記憶體傳送緩衝區（探點 A）',
      toLabel: isWifi ? '探點 B → 無線網卡 WLAN (DMA)' : '探點 B → 乙太網卡 MAC (DMA)',
      medium: 'PCIe 差動走線（波前 15 cm/ns 遠快於銅線自由電子 ~0.1 mm/s 緩慢漂移）',
      converter: '網卡 DMA 引擎直接從 DDR5 拉取密文封包（不需 CPU 逐字搬運）',
      summary: '你呼嘯掠過銅線裡幾乎原地蠕動的自由電子雲，以 15 cm/ns 穿過探點 A 與探點 B（延遲 1.00 ns，可暫停開左側示波器量測！），透過 DMA 直奔網卡。',
      scaleMode: 'ns',
      recommendedLab: 'probe',
    },
    {
      index: 4,
      stage: 2,
      realm: 'lan',
      playStart: 10.2,
      playEnd: 12.6,
      simStartMs: t4,
      simEndMs: t5,
      direction: 'request',
      avatarForm: isWifi ? 'wifi_wavefront' : 'twisted_helix',
      trackSeg: isWifi ? 'nic_to_wifi_ant' : 'nic_to_rj45',
      threadTag: isWifi ? 'Wi-Fi 分歧起點：RF 射頻調變與天線' : '有線分歧起點：PHY、隔離變壓器與 RJ45',
      title: isWifi
        ? '轉進 Wi-Fi 路徑：RF 射頻調變並爬上天線準備輻射電磁波'
        : '轉進有線路徑：穿越 PHY 晶片、隔離變壓器銅線圈與 RJ45 水晶頭',
      fromLabel: isWifi ? '無線網路介面 (WLAN MAC)' : '乙太網路控制器 (MAC)',
      toLabel: isWifi ? 'RF 射頻電路 → 發射天線' : 'PHY → 隔離變壓器 → RJ45 接頭',
      medium: isWifi ? '基頻數位訊號 ➔ 5 GHz OFDM 射頻載波' : '板上數位 ➔ PAM-5 多階差動電壓',
      converter: isWifi ? 'RF 射頻收發器 ＋ 天線' : '乙太網路 PHY 晶片 ＋ 隔離變壓器線圈',
      summary: isWifi
        ? '切換至 Wi-Fi 後，同一句 prompt 在此與有線分道揚鑣！射頻電路將加密封包調變成 5 GHz 高頻電波送上天線頂端。'
        : '在有線路徑中，你穿過 PHY 編碼晶片、感應耦合過隔離變壓器銅線圈，再從透明 RJ45 的 8 根金針腳衝出電腦機殼！',
      scaleMode: 'ms',
      recommendedLab: 'probe',
    },
    {
      index: 5,
      stage: 2,
      realm: 'lan',
      playStart: 12.6,
      playEnd: 15.2,
      simStartMs: t5,
      simEndMs: t6,
      direction: 'request',
      avatarForm: isWifi ? 'wifi_wavefront' : 'twisted_helix',
      trackSeg: isWifi ? 'wifi_air_up' : 'cat6_up',
      threadTag: isWifi ? 'Wi-Fi 空間波前飛行 → 基地台匯合' : 'Cat6 雙絞線螺旋隧道 → 路由器匯合',
      title: isWifi
        ? '變身展開的 5 GHz 電磁波前衝浪飛越空間，抵達基地台 (AP) 匯入路由'
        : '在 Cat6 雙絞線螺旋銅纜內高速穿梭，直抵家用整合路由器交換埠',
      fromLabel: isWifi ? '電腦 Wi-Fi 發射天線' : 'RJ45 接頭（Cat6 雙絞線）',
      toLabel: isWifi ? '家用整合設備：基地台 (AP) ➔ 路由器核心' : '家用整合設備：路由器交換埠',
      medium: isWifi ? '5 GHz 空間電磁波前（穿牆衰減與空口競爭排程）' : 'Cat6 雙絞線差動訊號（對絞結構抵銷外部干擾）',
      converter: isWifi ? '家用整合設備 AP 射頻解調 ➔ 匯入路由核心' : '路由器乙太網路 PHY 接收解碼',
      summary: isWifi
        ? '你的 3D 化身展開為層層同心電磁波環，跨越空氣衝進家用整合設備的「基地台 AP」天線，在此與有線路徑重新匯合進入同一顆路由器！'
        : '你化作螺旋纏繞的雙股差動脈衝在 Cat6 銅纜內飛馳，幾乎不受干擾地直達家用整合設備的路由器核心（兩條路徑在此匯合）。',
      scaleMode: 'ms',
      recommendedLab: 'packet',
    },
    {
      index: 6,
      stage: 3,
      realm: 'fiber',
      playStart: 15.2,
      playEnd: 17.8,
      simStartMs: t6,
      simEndMs: t7,
      direction: 'request',
      avatarForm: 'fiber_photon',
      trackSeg: 'router_to_ont',
      threadTag: '路由器換殼與 ONT 電轉光',
      title: '家用路由器查表 NAT 並更換 L2 封裝，進入 ONT 變身雷射光子！',
      fromLabel: '家用整合路由器（入口 ➔ 決策 ➔ 出口）',
      toLabel: '光纖網路終端 ONT（1310 nm 雷射）',
      medium: '電訊號 ➔ 單模光纖 1310 nm 紅外線雷射光脈衝',
      converter: '家用路由（NAT + 換 L2 外殼）＋ ONT 雷射二極體（電 ➔ 光）',
      summary: '路由器查表、改寫 NAT、TTL-1 並換上新的外層封裝（你的 TLS 加密密文一字不動，可開「路由器封包檢視」對照入口與出口！）。接著在 ONT 裡你徹底變身雷射光子！',
      scaleMode: 'ms',
      recommendedLab: 'packet',
    },
    {
      index: 7,
      stage: 3,
      realm: 'fiber',
      playStart: 17.8,
      playEnd: 20.2,
      simStartMs: t7,
      simEndMs: t8,
      direction: 'request',
      avatarForm: 'fiber_photon',
      trackSeg: 'ont_to_isp',
      threadTag: 'FTTH 單模光纖全反射隧道',
      title: '光纖全反射狂飆！以約 20 cm/ns 彈跳穿梭地底光纖抵電信機房',
      fromLabel: '光纖網路終端 (ONT)',
      toLabel: '電信商接取機房 (ISP OLT / BRAS)',
      medium: '玻璃纖芯全反射光脈衝（折射率 n ≈ 1.47，光速約 20 cm/ns）',
      converter: '電信機房 OLT 光接收器（分光與彙整用戶光訊號）',
      summary: '此刻你正飛在半透明玻璃光纖隧道內部，沿纖壁進行連續全反射之字形前進！數毫秒內便穿越街道地底管線抵達電信商接取機房。',
      scaleMode: 'ms',
      recommendedLab: 'packet',
    },
    {
      index: 8,
      stage: 3,
      realm: 'fiber',
      playStart: 20.2,
      playEnd: 22.4,
      simStartMs: t8,
      simEndMs: t9,
      direction: 'request',
      avatarForm: 'fiber_photon',
      trackSeg: 'isp_to_dc',
      threadTag: '電信商骨幹至資料中心邊界',
      title: '穿越 BGP 骨幹核心路由器，高速衝入 AI 資料中心入口',
      fromLabel: '電信商骨幹核心路由器 (BGP)',
      toLabel: '資料中心邊界入口 (DC Edge / LB)',
      medium: '長途 DWDM 多波長高速骨幹光纖',
      converter: '核心光收發模組 (QSFP-DD) ＋ 硬體線速查表轉發',
      summary: '骨幹核心路由器依 BGP 路由表為你指引下一跳，換上最後一段資料中心鏈路封裝，將密封的加密請求送達 AI 資料中心大門。',
      scaleMode: 'ms',
      recommendedLab: 'packet',
    },
    {
      index: 9,
      stage: 4,
      realm: 'gpu',
      playStart: 22.4,
      playEnd: 24.6,
      simStartMs: t9,
      simEndMs: t10,
      direction: 'request',
      avatarForm: 'cpu_logic',
      trackSeg: 'dc_edge_to_host',
      threadTag: '資料中心 100GbE 收包與 TLS 解密',
      title: '100GbE 網卡光轉電收包，API 服務端點解密還原 prompt 明文',
      fromLabel: '資料中心入口 → 100GbE 網卡',
      toLabel: 'API 服務端點（TLS 終止）→ 主機記憶體',
      medium: '機房光纖 ➔ 伺服器 PCIe Gen5 電訊號',
      converter: '100GbE 網卡（光轉電）＋ 服務端點 TLS 1.3 解密',
      summary: '穿過機櫃閃爍走廊進入推論伺服器！終於抵達合法終端點解除 TLS 加密，還原出「天空為什麼是藍色的？」存入主機記憶體。',
      scaleMode: 'ms',
      recommendedLab: 'gpu',
    },
    {
      index: 10,
      stage: 4,
      realm: 'gpu',
      playStart: 24.6,
      playEnd: 26.6,
      simStartMs: t10,
      simEndMs: t11,
      direction: 'compute',
      avatarForm: 'gpu_tensor',
      trackSeg: 'host_to_tokenizer_gpu',
      threadTag: 'BPE 示例分詞與載入 HBM',
      title: '穿越分詞器切出 6 個中文 Token 方塊，高速灌入 GPU 高頻寬記憶體 HBM',
      fromLabel: '主機記憶體 → BPE 分詞器 (Tokenizer)',
      toLabel: 'GPU 0 & GPU 1 高頻寬記憶體 (HBM3)',
      medium: 'PCIe Gen5 匯流排 ➔ HBM3 超寬記憶體通道',
      converter: 'BPE 示例分詞（文字 ➔ 6 個整數 Token ID，邊界依模型而異）',
      summary: '你的句子在 3D 分詞閘門被切為「天空｜為什麼｜是｜藍色｜的｜？」六塊發光數位方塊，透過高速匯流排注入雙 GPU 巨大的 HBM 記憶體塔。',
      scaleMode: 'ms',
      recommendedLab: 'gpu',
    },
    {
      index: 11,
      stage: 4,
      realm: 'gpu',
      playStart: 26.6,
      playEnd: 29.8,
      simStartMs: t11,
      simEndMs: t12,
      direction: 'compute',
      avatarForm: 'gpu_tensor',
      trackSeg: 'gpu_prefill_nvlink',
      threadTag: '多 GPU Prefill ＋ NVLink All-Reduce（最耗時）',
      title: '雙 GPU 平行 Prefill：分頭算出部分和 8 與 7，經 NVLink 碰撞加總得 15！',
      fromLabel: 'GPU 0 (部分和 8) ∥ GPU 1 (部分和 7)',
      toLabel: 'NVLink 高速互連加總 (= 15) → 建立 KV Cache',
      medium: 'HBM3 矽中介層讀取 ＋ NVLink 高速跨卡光電橋樑',
      converter: '張量核心矩陣乘加 (MAC) ＋ All-Reduce 跨卡同步',
      summary: '全流程最耗時的推論引擎！6 個 token 一次平行算完上下文並建立 KV Cache。點開右側「單／雙 GPU 矩陣實驗室」，即可在 3D 場景內同步看到 GPU 0 算出 8、GPU 1 算出 7 並於 NVLink 橋上匯流成 15！',
      scaleMode: 'ms',
      recommendedLab: 'gpu',
    },
    {
      index: 12,
      stage: 4,
      realm: 'gpu',
      playStart: 29.8,
      playEnd: 31.8,
      simStartMs: t12,
      simEndMs: t13,
      direction: 'compute',
      avatarForm: 'amber_stream',
      trackSeg: 'gpu_decode_first',
      threadTag: '時刻標記 ①：第一個 Token 算出來！',
      title: 'Decode 讀取 KV Cache 通過輸出層，選出首段回覆「瑞利散射」',
      fromLabel: 'GPU KV Cache → 輸出層 Logits / Softmax',
      toLabel: '選出最高機率候選 Token（「瑞」68%…）',
      medium: 'GPU 內部 HBM 記憶體頻寬主導的逐字 Decode',
      converter: '多層 Transformer 輸出機率分佈 ➔ 選出首段回覆文字',
      summary: '經過數十層運算與輸出層採樣，第一個回覆詞「瑞利散射」剛誕生！你的化身瞬間由青轉為熾熱琥珀金——但請注意，此刻你家螢幕上還是一個字都沒有！',
      bookmark: 'first_token',
      scaleMode: 'ms',
      recommendedLab: 'split',
    },
    {
      index: 13,
      stage: 5,
      realm: 'fiber',
      playStart: 31.8,
      playEnd: 33.4,
      simStartMs: t13,
      simEndMs: t14,
      direction: 'response',
      avatarForm: 'amber_stream',
      trackSeg: 'resp_dc_exit',
      threadTag: '首段回覆編碼加密出發 ∥ GPU 續算',
      title: '封裝成 SSE 區塊並重新 TLS 加密射出！身後雙 GPU 已開始算第 2 段',
      fromLabel: 'API 服務端點（SSE 區塊 + TLS 1.3）',
      toLabel: '資料中心入口（琥珀光脈衝回程出發）',
      medium: '伺服器電訊號 ➔ 1490 nm 下行琥珀色回程光脈衝',
      converter: 'UTF-8 + SSE 串流封裝 ＋ TLS 加密 ＋ 網卡電轉光',
      summary: '伺服器不等整篇文章寫完，立刻把前 4 個短 token 打包進 1 個 SSE 區塊並加密射向回程光纖；就在你飛離資料中心同時，雙 GPU 已經馬不停蹄算出第 2 段！',
      scaleMode: 'ms',
      recommendedLab: 'split',
    },
    {
      index: 14,
      stage: 5,
      realm: 'fiber',
      playStart: 33.4,
      playEnd: 35.4,
      simStartMs: t14,
      simEndMs: t15,
      direction: 'response',
      avatarForm: 'amber_stream',
      trackSeg: 'resp_return_fiber',
      threadTag: '非對稱示例回程光纖',
      title: '沿示例回程骨幹弧線全速飆回家中 ONT（光轉電）與路由器',
      fromLabel: '資料中心入口 → 示例回程骨幹弧線',
      toLabel: '家用 ONT（光轉電）→ 家用整合路由器',
      medium: '下行光纖 1490 nm 光訊號（註：實際去程與回程路線可不同）',
      converter: 'ONT 光電二極體（光 ➔ 電）＋ 家用路由器 NAT 還原',
      summary: '你沿著下方的琥珀色示例回程光纖一路飆回家！進入 ONT 從光子變回電訊號，家用路由器對照 NAT 記錄，馬上認出這封密文屬於你的電腦。',
      scaleMode: 'ms',
      recommendedLab: 'split',
    },
    {
      index: 15,
      stage: 5,
      realm: 'lan',
      playStart: 35.4,
      playEnd: 37.0,
      simStartMs: t15,
      simEndMs: t16,
      direction: 'response',
      avatarForm: isWifi ? 'wifi_wavefront' : 'twisted_helix',
      trackSeg: isWifi ? 'wifi_air_down' : 'cat6_down',
      threadTag: isWifi ? 'Wi-Fi 琥珀電波回傳' : 'Cat6 雙絞線琥珀回傳',
      title: isWifi
        ? '基地台發出琥珀色無線電波回傳電腦天線，DMA 寫入 DDR5 記憶體'
        : '路由器經 Cat6 雙絞線送回電腦網卡，DMA 直接寫入 DDR5 記憶體',
      fromLabel: isWifi ? '家用整合設備 (基地台 AP)' : '家用整合設備 (路由器交換埠)',
      toLabel: '家用電腦網卡 → DDR5 主記憶體 (DMA)',
      medium: isWifi ? '5 GHz 下行電磁波前 ➔ PCIe 差動電訊號' : 'Cat6 雙絞線回程差動電壓 ➔ PCIe 差動訊號',
      converter: isWifi ? '天線 + RF 解調 + WLAN DMA' : 'RJ45 + 隔離變壓器 + PHY + Ethernet DMA',
      summary: '最後一哩路衝刺！你穿越家中區網鑽回電腦機殼，透過網卡 DMA 寫進 DDR5 記憶體並通知 CPU 領取這段熱騰騰的回覆。',
      scaleMode: 'ms',
      recommendedLab: 'split',
    },
    {
      index: 16,
      stage: 5,
      realm: 'motherboard',
      playStart: 37.0,
      playEnd: 38.6,
      simStartMs: t16,
      simEndMs: t17,
      direction: 'parallel',
      avatarForm: 'amber_stream',
      trackSeg: 'ram_to_screen',
      threadTag: '時刻標記 ②：第一段文字顯示出來！',
      title: '衝進 3D 電腦螢幕點亮「瑞利散射」！遠方資料中心仍持續生成中',
      fromLabel: 'DDR5 記憶體 → CPU / 瀏覽器 TLS 解密',
      toLabel: '家中 3D 電腦螢幕（首段亮起）∥ 資料中心續算第 4 段',
      medium: '顯示訊號點亮像素 ∥ 遠端光纖持續串流後續區塊',
      converter: 'TLS 解密 ＋ SSE 解析 ＋ 瀏覽器排版渲染像素',
      summary: '抵達終點也是新起點！3D 螢幕亮起第一段回覆「瑞利散射」，對比「首字算出」時刻可清楚看見中間多出的 20–25 ms 回傳與繪製工作，而資料中心此刻已算到第 4 段！',
      bookmark: 'first_display',
      scaleMode: 'ms',
      recommendedLab: 'split',
    },
    {
      index: 17,
      stage: 5,
      realm: 'overview',
      playStart: 38.6,
      playEnd: 41.0,
      simStartMs: t17,
      simEndMs: t18,
      direction: 'parallel',
      avatarForm: 'amber_stream',
      trackSeg: 'stream_complete_orbit',
      threadTag: '全管線平行串流完成',
      title: '後續琥珀光流接連抵達，完整回答浮現在同一個螢幕！',
      fromLabel: '資料中心多 GPU 平行 Decode 完畢',
      toLabel: '家中 3D 螢幕（完整 5/5 段回答呈現）',
      medium: '端對端全管線平行串流（光纖＋區網＋主機板）',
      converter: '串流重組與即時字元渲染完成',
      summary: '後續 4 個串流區塊接力抵達，完整回答「天空為什麼是藍色的？」全數呈現！你剛親自化身電子、邏輯電場、電磁波與光子走完這趟橫跨奈秒到毫秒的奇幻旅程。',
      scaleMode: 'ms',
      recommendedLab: 'split',
    },
  ];

  const parallelBars = [
    {
      id: 'bar_pc',
      label: '家用電腦（鍵盤中斷／CPU 電晶體加密／DMA）',
      startMs: t0,
      endMs: t4,
      color: 'cyan',
      assumption: 'USB 輪詢 + CPU 內部 TLS 加密 + PCIe DMA（假設 2.0 ms；單段 15 cm 走線 1.0 ns）',
    },
    {
      id: 'bar_lan_up',
      label: isWifi ? '家用 Wi-Fi 6 上行（RF + 電磁波）' : '家用有線 1000BASE-T 上行',
      startMs: t4,
      endMs: t6,
      color: 'cyan',
      assumption: isWifi ? '射頻調變 + 5 GHz 空口傳輸（假設 5.5 ms）' : 'PHY/變壓器 + Cat6 雙絞線（假設 1.0 ms）',
    },
    {
      id: 'bar_wan_up',
      label: '家用路由 + FTTH 光纖 + ISP 骨幹上行',
      startMs: t6,
      endMs: t9,
      color: 'cyan',
      assumption: 'NAT 換殼 + ONT 電轉光 + 單程骨幹光纖（假設 15.0 ms）',
    },
    {
      id: 'bar_dc_prefill',
      label: '資料中心解密 + 分詞 + 雙 GPU Prefill',
      startMs: t9,
      endMs: t12,
      color: 'compute',
      assumption: 'TLS 終止 + 排隊分詞 12 ms + 雙 GPU Prefill 78 ms（假設 90.0 ms）',
    },
    {
      id: 'bar_dc_decode_first',
      label: 'GPU Decode（第 1 段 Token）',
      startMs: t12,
      endMs: t13,
      color: 'compute',
      assumption: '讀 KV Cache 選出首段「瑞利散射」（假設 20.0 ms）',
    },
    {
      id: 'bar_dc_decode_rest',
      label: '∥ GPU 持續 Decode 後續 Token（平行）',
      startMs: t13,
      endMs: t13 + 138.0,
      color: 'compute-dim',
      assumption: '首段送出後立即續算第 2–5 段，不等待家中確認',
    },
    {
      id: 'bar_resp_first',
      label: '∥ 首段回覆加密回傳至 3D 螢幕顯示',
      startMs: t13,
      endMs: t17,
      color: 'amber',
      assumption: isWifi
        ? 'SSE/TLS 4 ms + 骨幹 13.5 ms + Wi-Fi 下行 5.0 ms + 繪製 2.5 ms（假設 25.0 ms）'
        : 'SSE/TLS 4 ms + 骨幹 13.5 ms + 有線下行 0.5 ms + 繪製 2.5 ms（假設 20.5 ms）',
    },
    {
      id: 'bar_resp_rest',
      label: '∥ 後續串流區塊陸續繪製完成',
      startMs: t17,
      endMs: t18,
      color: 'amber-dim',
      assumption: '平行流水線持續送回家中螢幕直至第 5 段完成',
    },
  ];

  const firstTokenMs = t13;
  const firstDisplayMs = t17;
  const totalStreamMs = t18;
  const dcInferenceMs = t13 - t9;

  return {
    mode,
    totalPlaySec: 41.0,
    firstTokenMs,
    firstDisplayMs,
    totalStreamMs,
    betweenTokenAndScreenMs: +(firstDisplayMs - firstTokenMs).toFixed(1),
    longestPhase: {
      name: '資料中心推論（排隊＋分詞＋雙 GPU Prefill＋首段 Decode）',
      durationMs: +dcInferenceMs.toFixed(1),
      ratioPct: +((dcInferenceMs / firstDisplayMs) * 100).toFixed(1),
    },
    steps,
    parallelBars,
  };
}

export const MATRIX_EXAMPLE = {
  X: [
    [2, 3, 1, 4],
    [1, 2, 2, 1],
  ],
  rowLabels: ['列 0（天空）', '列 1（為什麼）'],
  W: [
    [1, 2],
    [2, 1],
    [3, 0],
    [1, 2],
  ],
  colLabels: ['欄 0（特徵 A）', '欄 1（特徵 B）'],
};

export function computeMatrixCell(row, col) {
  const xRow = MATRIX_EXAMPLE.X[row];
  const wCol = MATRIX_EXAMPLE.W.map((r) => r[col]);
  const products = xRow.map((x, k) => ({
    k,
    x,
    w: wCol[k],
    prod: x * wCol[k],
    gpu: k < 2 ? 0 : 1,
  }));
  const gpu0Partial = products[0].prod + products[1].prod;
  const gpu1Partial = products[2].prod + products[3].prod;
  const total = gpu0Partial + gpu1Partial;
  return { row, col, xRow, wCol, products, gpu0Partial, gpu1Partial, total };
}

export function getRouterHopSpecs(mode = 'wired') {
  const isWifi = mode === 'wifi';
  return [
    {
      id: 'home-router',
      name: '節點 A：家中整合路由器（區網 ➔ 光纖外網）',
      ingress: {
        medium: isWifi ? 'Wi-Fi 6 (802.11ax) 5 GHz 無線電波' : '1000BASE-T Cat6 雙絞線差動訊號',
        l2Header: isWifi
          ? '802.11 MAC：Src = 家用電腦 WLAN (A4:83:E7:11:22:33) → Dst = 家用基地台 AP (C8:3A:35:00:01:01)'
          : 'Ethernet II：Src = 家用電腦 NIC (A4:83:E7:11:22:33) → Dst = 家用路由器 LAN (C8:3A:35:00:01:01)',
        ipHeader: 'IPv4：Src = 192.168.1.42:54312 → Dst = 203.0.113.88:443｜TTL = 64',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（128 bytes，路由器無法解密）',
        plaintextNote: '🔒 路由器看不到 prompt 明文；明文只存在於家用瀏覽器與資料中心 TLS 終止端點。',
      },
      decision: [
        '1. 拆除外層區網 L2 訊框，檢查目的 IP 203.0.113.88 不在家庭區網內。',
        '2. 查詢路由表預設閘道（0.0.0.0/0）→ 決定下一跳從 WAN 介面送往光纖終端 ONT。',
        '3. 執行 NAT：將私網來源 192.168.1.42:54312 轉為公網 198.51.100.7:41908 並紀錄對照表。',
        '4. IP TTL 由 64 減為 63，重算標頭校驗和；加密荷載完全不動。',
      ],
      egress: {
        medium: '光纖終端 ONT（電訊號 ➔ 1310 nm 單模光纖雷射脈衝）',
        l2Header: 'WAN / PPPoE + GPON GEM：Src = 家用路由 WAN MAC → Dst = 電信商 OLT / BRAS',
        ipHeader: 'IPv4：Src = 198.51.100.7:41908 → Dst = 203.0.113.88:443｜TTL = 63',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（與入口完全相同！）',
      },
    },
    {
      id: 'isp-backbone',
      name: '節點 B：電信商骨幹核心路由器（ISP ➔ 資料中心入口）',
      ingress: {
        medium: '電信商機房接取光纖（100GBASE-LR4 光訊號）',
        l2Header: '骨幹乙太／MPLS 封裝：Src = ISP 接取路由 → Dst = ISP 骨幹核心',
        ipHeader: 'IPv4：Src = 198.51.100.7:41908 → Dst = 203.0.113.88:443｜TTL = 61',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（端對端加密保護）',
        plaintextNote: '🔒 骨幹路由器只看目的 IP 網段與埠號 443，全程無法窺探 prompt 明文。',
      },
      decision: [
        '1. 高速光收發模組光轉電，線速 ASIC 解析 IPv4 目的位址。',
        '2. TCAM 最長前綴比對（LPM）命中 203.0.113.0/24 → 下一跳為 AI 資料中心邊界入口。',
        '3. TTL 由 61 減為 60，丟棄舊骨幹 L2/MPLS 封裝。',
        '4. 註：實際網際網路採非對稱路由，回程可經不同骨幹節點（3D 場景下方琥珀光纖弧線示意）。',
      ],
      egress: {
        medium: '資料中心互連長距光纖（DWDM 多波長通道）',
        l2Header: '新鏈路封裝：Src = ISP 骨幹出口 MAC → Dst = 資料中心入口 (DC Edge) MAC',
        ipHeader: 'IPv4：Src = 198.51.100.7:41908 → Dst = 203.0.113.88:443｜TTL = 60',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（原封不動進資料中心）',
      },
    },
  ];
}

export const TECH_REFERENCES = [
  {
    category: 'CPU 微架構、CMOS 電晶體與主機板訊號完整性',
    items: [
      { title: 'Hennessy & Patterson — Computer Architecture: A Quantitative Approach', note: 'CPU 指令管線（Fetch/Decode/Execute）、L1/L2/L3 SRAM 快取階層與控制單元／ALU 協同運作' },
      { title: 'CMOS MOSFET Switching & Metal Interconnect Layers', note: '閘極電場控制源極與汲極溝道導通（0/1 邏輯翻轉），為加密運算與指令執行的物理基礎' },
      { title: 'USB-IF USB 2.0 / xHCI、PCI-SIG PCIe / DMA 與 FR-4 傳播延遲（Bogatin）', note: 'FR-4 走線波前傳播約 15 cm/ns（15 cm ≈ 1.00 ns），遠快於自由電子 ~0.1 mm/s 緩慢漂移' },
    ],
  },
  {
    category: '有線乙太網路、Wi-Fi 6 與 FTTH 光纖路由',
    items: [
      { title: 'IEEE 802.3ab (1000BASE-T) & IEEE 802.11ax (Wi-Fi 6)', note: 'PHY/隔離變壓器/RJ45 雙絞線差動訊號 vs 射頻 OFDM 調變與天線電磁波前' },
      { title: 'ITU-T G.984 (GPON FTTH)、IETF RFC 791 (IPv4) / RFC 8446 (TLS 1.3) / RFC 9113 (HTTP/2)', note: '光纖全反射（約 20 cm/ns）、逐跳更換 L2 外殼、非對稱路由與端對端密文保護' },
    ],
  },
  {
    category: '大模型推論（Prefill / Decode / KV Cache）與多 GPU 張量平行',
    items: [
      { title: 'Transformer KV Cache & Megatron-LM Tensor Parallelism', note: 'Prefill 一次平行算完上下文建立 KV Cache，Decode 逐字生成；雙 GPU 切分內積算部分和並經 NVLink All-Reduce 加總' },
      { title: 'WHATWG Server-Sent Events (SSE)', note: 'Token、串流資料區塊（Chunk）與網路封包間的多對一／一對多串流傳輸關係' },
    ],
  },
];
