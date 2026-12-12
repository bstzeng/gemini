/**
 * 電子訊號傳送模擬器 — 核心資料、雙尺度時間軸與計算模型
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
    displayedMsOffset: 136, // 264.0 ms (wired) / 273.0 ms (wifi), completes cleanly before totalStreamMs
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
  // Simple illustrative BPE-like chunking for custom prompt text
  const tokens = [];
  let i = 0;
  let baseId = 12000;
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
 * 5大教學階段定義（用於區域放大視角與導覽）
 */
export const STAGES = [
  {
    id: 1,
    key: 'motherboard',
    shortTitle: '1. 家用電腦與主機板',
    title: '一、家用電腦與主機板（雙事件線與 DMA）',
    subtitle: '示例架構：x86 桌機主機板（CPU 直連 DDR5 與 PCIe；PCH 晶片組管理 USB）',
    viewBox: { x: 20, y: 30, w: 360, h: 460 },
    defaultLab: 'probe',
  },
  {
    id: 2,
    key: 'localnet',
    shortTitle: '2. 有線 / Wi-Fi 切換',
    title: '二、有線乙太網路與 Wi-Fi 自由切換',
    subtitle: '同一句 prompt 在主機板網路介面分叉，於家用整合基地台／路由器核心匯合',
    viewBox: { x: 320, y: 30, w: 370, h: 460 },
    defaultLab: 'probe',
  },
  {
    id: 3,
    key: 'wan',
    shortTitle: '3. 路由到資料中心',
    title: '三、家中路由器到資料中心（光纖到府 FTTH）',
    subtitle: '示範協定：HTTPS (HTTP/2 over TLS 1.3 over TCP/IPv4)｜連線已預先建立',
    viewBox: { x: 640, y: 30, w: 380, h: 460 },
    defaultLab: 'packet',
  },
  {
    id: 4,
    key: 'datacenter',
    shortTitle: '4. 資料中心多 GPU 推論',
    title: '四、資料中心、Prefill / Decode 與多 GPU 運算',
    subtitle: '分詞 → 平行 Prefill 建立 KV Cache → 逐字 Decode 並拆解單／雙 GPU 矩陣乘法',
    viewBox: { x: 960, y: 30, w: 410, h: 460 },
    defaultLab: 'gpu',
  },
  {
    id: 5,
    key: 'returnstream',
    shortTitle: '5. 第一段回覆抵達家中',
    title: '五、第一段回覆串流回傳與平行生成',
    subtitle: '資料中心持續產生後續 token 的同時，家中電腦已繪製出第一段回覆',
    viewBox: { x: 0, y: 0, w: 1400, h: 520 },
    defaultLab: 'split',
  },
];

/**
 * 依據連線模式（wired | wifi）動態生成完整的 16 步雙尺度事件時間軸
 * 每個步驟包含：
 * - playStart / playEnd: 教學播放秒數（總長 32 秒，方便閱讀與逐格操作）
 * - simStartMs / simEndMs: 示意真實耗時（毫秒 ms，明確標註為假設值）
 * - direction: 'request' (青色送出) | 'compute' (青/金資料中心運算) | 'response' (琥珀色回傳) | 'parallel' (雙向平行)
 * - fromLabel / toLabel: 起訖節點名稱（暫停也能看懂方向）
 * - activeNodes / activeEdges: 對應拓撲圖亮起的硬體節點與連線 ID
 * - medium: 訊號介質與轉換設備標示
 */
export function buildTimeline(mode = 'wired') {
  const isWifi = mode === 'wifi';
  const lanUpMs = isWifi ? 5.0 : 0.5;     // Wi-Fi 5GHz 排程+無線傳輸示意 5.0ms vs 有線 1000BASE-T 0.5ms
  const lanDownMs = isWifi ? 5.0 : 0.5;   // 回程同樣差異

  const t1 = 0.0;
  const t2 = 0.8;    // 鍵盤 USB -> CPU 中斷
  const t3 = 1.8;    // CPU 讀 RAM + UTF-8/HTTP2/TLS 加密
  const t4 = 2.5;    // NIC 透過 DMA 讀取密文封包
  const t5 = t4 + lanUpMs;       // 家用有線或 Wi-Fi 抵達整合路由器
  const t6 = t5 + 1.5;           // 家用路由 NAT + L2 改封裝 + ONT 電轉光
  const t7 = t6 + 5.5;           // 光纖經 ISP 接取 (OLT/BRAS)
  const t8 = t7 + 8.0;           // 電信商骨幹到資料中心邊界入口
  const t9 = t8 + 2.0;           // 資料中心網卡 -> 服務端點 TLS 解密 -> Host RAM
  const t10 = t9 + 10.0;         // 請求排隊 + 分詞器 (Tokenizer)
  const t11 = t10 + 78.0;        // GPU Prefill（輸入上下文平行運算 + 建立 KV Cache）
  const t12 = t11 + 20.0;        // GPU Decode 首段 Token 產生（「第一個 token 算出來」時刻！）
  const t13 = t12 + 4.0;         // 服務端 SSE 區塊編碼 + TLS 加密 + 網卡送出
  const t14 = t13 + 13.5;        // 回程骨幹(非對稱示例路線) + ONT 光轉電 + 家用路由
  const t15 = t14 + lanDownMs;   // 家用有線或 Wi-Fi 回傳至電腦網卡 DMA -> RAM
  const t16 = t15 + 2.5;         // 瀏覽器解析並渲染螢幕（「第一段文字顯示出來」時刻！）
  const t17 = t16 + 132.0;       // 後續 4 段回覆平行串流完畢

  const steps = [
    {
      index: 0,
      stage: 1,
      playStart: 0.0,
      playEnd: 2.0,
      simStartMs: t1,
      simEndMs: t2,
      direction: 'request',
      threadTag: '事件線 A：鍵盤硬體中斷',
      title: '按下 Enter：鍵盤經 USB 送出按鍵中斷',
      fromLabel: '實體鍵盤 (Enter)',
      toLabel: 'PCH USB 控制器 → CPU',
      medium: 'USB 差動電訊號（D+/D-）→ 主機板 DMI 匯流排',
      converter: 'USB 控制器 (xHCI) 轉為 PCIe/DMI 中斷封包',
      summary: '鍵盤矩陣偵測到 Enter 按下後，將掃描碼以差動電壓沿 USB 纜線傳給主機板 PCH 中的 USB 控制器，再發送中斷喚醒 CPU 通知瀏覽器「使用者按了 Enter」。',
      activeNodes: ['keyboard', 'usb', 'cpu'],
      activeEdges: ['kbd_usb', 'usb_cpu'],
      highlightTrace: 'usb_cpu',
      recommendedLab: 'probe',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 1,
      stage: 1,
      playStart: 2.0,
      playEnd: 4.2,
      simStartMs: t2,
      simEndMs: t3,
      direction: 'request',
      threadTag: '事件線 B：應用程式讀取與加密',
      title: '瀏覽器從記憶體讀出 prompt，編碼並完成 TLS 加密',
      fromLabel: 'DDR5 主記憶體 (RAM)',
      toLabel: 'CPU 運算與網路堆疊',
      medium: '主機板記憶體通道高頻差動走線（可點擊探點 A/B 量測 1 ns 延遲）',
      converter: 'CPU 軟體協定堆疊（UTF-8 → HTTP/2 → TLS 1.3 → TCP/IP）',
      summary: '瀏覽器收到 Enter 事件後，才從 DDR5 記憶體取用早已打好的「天空為什麼是藍色的？」，在 CPU 內轉為 UTF-8 位元組、套上 HTTP/2 訊框並以 TLS 1.3 加密成密文寫回 RAM 傳送緩衝區。',
      activeNodes: ['ram', 'cpu'],
      activeEdges: ['ram_cpu'],
      highlightTrace: 'ram_cpu',
      recommendedLab: 'probe',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 2,
      stage: 1,
      playStart: 4.2,
      playEnd: 6.2,
      simStartMs: t3,
      simEndMs: t4,
      direction: 'request',
      threadTag: '事件線 B：DMA 直接記憶體存取',
      title: '網卡透過 DMA 經 PCIe 直接自 RAM 讀取待傳封包',
      fromLabel: 'DDR5 主記憶體 (傳送緩衝區)',
      toLabel: isWifi ? '無線網路介面 (WLAN NIC)' : '乙太網路控制器 (Ethernet MAC)',
      medium: 'PCIe 差動串列走線（每 15 cm 傳播延遲約 1.0 ns）',
      converter: 'DMA 引擎（免經 CPU 逐字搬運，直接自 RAM 拉取資料）',
      summary: 'CPU 只需把緩衝區位址寫進網卡描述符（Doorbell），網卡內的 DMA 引擎就會沿著主機板 PCIe 差動走線直接從 RAM 搬走加密好的 IP 封包，大幅減輕 CPU 負擔。',
      activeNodes: ['ram', 'cpu', isWifi ? 'wifi_nic' : 'eth_nic'],
      activeEdges: [isWifi ? 'ram_wifi_dma' : 'ram_eth_dma'],
      highlightTrace: isWifi ? 'ram_wifi_dma' : 'ram_eth_dma',
      recommendedLab: 'probe',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 3,
      stage: 2,
      playStart: 6.2,
      playEnd: 8.6,
      simStartMs: t4,
      simEndMs: t5,
      direction: 'request',
      threadTag: isWifi ? 'Wi-Fi 路徑（無線鏈路分叉）' : '有線路徑（乙太網路分叉）',
      title: isWifi
        ? 'Wi-Fi 射頻調變與天線發射 5 GHz 電磁波至基地台'
        : 'PHY 編碼、隔離變壓器與 RJ45 雙絞線差動傳送',
      fromLabel: isWifi ? '無線網卡 → 射頻電路 → 天線' : '乙太網卡 → PHY → 隔離變壓器 → RJ45',
      toLabel: isWifi ? '家用整合設備（基地台 AP 端）' : '家用整合設備（交換埠 / 路由核心）',
      medium: isWifi ? '空間電磁波前（5 GHz OFDM 無線電波）' : 'Cat6 雙絞線差動電壓（1000BASE-T PAM-5）',
      converter: isWifi ? 'RF 射頻收發器 + 天線（數位訊號 ➔ 空間電磁波）' : 'PHY 晶片 + 隔離變壓器（板上數位 ➔ 雙絞線差動訊號）',
      summary: isWifi
        ? '選擇 Wi-Fi 時，封包轉向無線網卡，由射頻電路進行 OFDM 調變並經天線輻射出無線電波前，跨越空氣由家用整合設備的「基地台 (AP)」接收解調，再匯入同一顆路由器核心。'
        : '選擇有線時，乙太網路控制器將資料交給 PHY 晶片編碼為類比多階電位，通過隔離變壓器與 RJ45 接頭進入 Cat6 雙絞線，以抗干擾的差動電壓直達家用路由器交換埠。',
      activeNodes: isWifi
        ? ['wifi_nic', 'wifi_rf', 'home_ap', 'home_router']
        : ['eth_nic', 'eth_phy', 'rj45', 'home_router'],
      activeEdges: isWifi
        ? ['wifi_nic_rf', 'wifi_air_up', 'ap_to_router']
        : ['eth_nic_phy', 'eth_phy_rj45', 'cat6_up'],
      recommendedLab: 'probe',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 4,
      stage: 3,
      playStart: 8.6,
      playEnd: 11.2,
      simStartMs: t5,
      simEndMs: t6,
      direction: 'request',
      threadTag: '路由轉發與電轉光',
      title: '家用路由器查表換殼，再由 ONT 轉為光脈衝送入光纖',
      fromLabel: '家用整合路由器 (NAT / 路由核心)',
      toLabel: '光纖網路終端 (ONT / 光收發模組)',
      medium: '短距銅線 ➔ 單模光纖光脈衝（1310 nm 上行雷射）',
      converter: '光纖網路終端 ONT（電訊號 ➔ 光訊號）',
      summary: '兩條路徑在家用路由器匯合。路由器檢查目的 IP、執行 NAT 與 TTL-1、拆換外層 MAC 封裝（加密密文原封不動！），再交給光纖網路終端 ONT 的雷射二極體轉為光脈衝射入光纖。',
      activeNodes: ['home_router', 'ont'],
      activeEdges: ['router_ont'],
      highlightPacket: 'router_ont',
      recommendedLab: 'packet',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 5,
      stage: 3,
      playStart: 11.2,
      playEnd: 13.4,
      simStartMs: t6,
      simEndMs: t7,
      direction: 'request',
      threadTag: '電信商接取網路 (FTTH)',
      title: '光脈衝經光纖到府抵達電信商機房（OLT / 接取路由）',
      fromLabel: '光纖網路終端 (ONT)',
      toLabel: '電信商接取網路 (ISP Access)',
      medium: '單模光纖全反射光訊號（傳播速度約 20 cm/ns ≈ 0.67c）',
      converter: '機房光線路終端 OLT（光訊號分流與電光轉換）',
      summary: '承載加密 IP 封包的光脈衝沿著地底光纖高速奔馳，穿過分光器抵達電信商接取機房，再次驗證目的網段並換上骨幹鏈路封裝，全程不解密也不修改你的 prompt 密文。',
      activeNodes: ['ont', 'isp_access'],
      activeEdges: ['ont_isp'],
      highlightPacket: 'ont_isp',
      recommendedLab: 'packet',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 6,
      stage: 3,
      playStart: 13.4,
      playEnd: 15.6,
      simStartMs: t7,
      simEndMs: t8,
      direction: 'request',
      threadTag: '骨幹網路至資料中心入口',
      title: '沿電信商骨幹高速轉發，抵達資料中心邊界入口',
      fromLabel: '電信商接取 → 骨幹核心路由器',
      toLabel: '資料中心入口 (DC Edge / Load Balancer)',
      medium: '長途高容量骨幹光纖（DWDM 多波長光訊號）',
      converter: '骨幹路由器光收發模組 (QSFP-DD 光電轉換與 BGP 路由)',
      summary: '骨幹核心路由器依 BGP 路由表以最長前綴比對，在數毫秒內決定下一跳，將封包一路送進 AI 服務所屬的資料中心邊界負載平衡器。',
      activeNodes: ['isp_access', 'isp_backbone', 'dc_edge'],
      activeEdges: ['isp_to_backbone', 'backbone_to_dc'],
      highlightPacket: 'backbone_to_dc',
      recommendedLab: 'packet',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 7,
      stage: 4,
      playStart: 15.6,
      playEnd: 17.6,
      simStartMs: t8,
      simEndMs: t9,
      direction: 'request',
      threadTag: '資料中心接收與端點解密',
      title: '資料中心網卡收包，服務端點解除 TLS 加密還原 prompt',
      fromLabel: '資料中心 100GbE 網卡',
      toLabel: 'API 服務端點 → 主機記憶體 (Host RAM)',
      medium: '機房短距光纖 ➔ 伺服器 PCIe 匯流排電訊號',
      converter: '資料中心網卡（光轉電）＋ TLS 1.3 端點解密',
      summary: '封包進入推論伺服器的高速網卡後，終於抵達可信任的服務端點，在此解除 TLS 1.3 加密並還原出明文「天空為什麼是藍色的？」，寫入伺服器主機記憶體等待排程。',
      activeNodes: ['dc_edge', 'dc_nic', 'dc_host'],
      activeEdges: ['edge_to_nic', 'nic_to_host'],
      recommendedLab: 'gpu',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 8,
      stage: 4,
      playStart: 17.6,
      playEnd: 19.8,
      simStartMs: t9,
      simEndMs: t10,
      direction: 'compute',
      threadTag: '排隊與文字分詞 (Tokenization)',
      title: '分詞器將整句中文切分為 Token ID 序列並送入 GPU',
      fromLabel: '主機記憶體 → 分詞器 (Tokenizer)',
      toLabel: 'GPU 高頻寬記憶體 (HBM)',
      medium: 'PCIe Gen5 電訊號（主機記憶體 ➔ GPU HBM）',
      converter: 'BPE 示例分詞器（文字 ➔ 整數 Token ID 陣列）',
      summary: 'AI 模型不直接讀中文字，而是由分詞器把「天空為什麼是藍色的？」切分為 6 個子詞 Token（邊界依分詞器而異），查表轉為整數 ID 後經 PCIe 送進 GPU HBM。',
      activeNodes: ['dc_host', 'tokenizer', 'gpu0', 'gpu1'],
      activeEdges: ['host_to_tok', 'tok_to_gpu'],
      recommendedLab: 'gpu',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 9,
      stage: 4,
      playStart: 19.8,
      playEnd: 22.8,
      simStartMs: t10,
      simEndMs: t11,
      direction: 'compute',
      threadTag: 'GPU Prefill 階段（最耗時）',
      title: '多 GPU 平行 Prefill：一次消化整段輸入並建立 KV Cache',
      fromLabel: 'GPU HBM 權重與輸入矩陣',
      toLabel: 'GPU 0 + GPU 1 運算單元 & NVLink 互連',
      medium: 'HBM 矽中介層超寬匯流排 ＋ GPU 間 NVLink 高速互連',
      converter: '張量核心矩陣乘加 (MAC) ＋ 雙 GPU All-Reduce 加總',
      summary: '模型將 6 個輸入 token 一次平行送入多層 Transformer。每層都包含從 HBM 讀入權重、在 GPU 0 與 GPU 1 各自算部分和、經高速互連加總，並把計算好的注意力記憶存成 KV Cache。',
      activeNodes: ['gpu0', 'gpu1'],
      activeEdges: ['gpu_nvlink'],
      recommendedLab: 'gpu',
      displayTextCount: 0,
      dcGenCount: 0,
    },
    {
      index: 10,
      stage: 4,
      playStart: 22.8,
      playEnd: 25.0,
      simStartMs: t11,
      simEndMs: t12,
      direction: 'compute',
      threadTag: '時刻標記 ①：第一個 Token 算出來',
      title: 'Decode 首字產生：讀取 KV Cache 選出第一個回覆 Token！',
      fromLabel: 'GPU KV Cache + 輸出層 Logits',
      toLabel: '候選詞機率分佈 ➔ 選出「瑞利散射」開頭',
      medium: 'GPU 內部 HBM 讀寫與高速互連彙整',
      converter: '輸出層 Softmax 採樣（數值分數 ➔ 候選 Token ID）',
      summary: '經過所有神經網路層與輸出層計算後，模型選出最高機率的起始回覆 token（「瑞」…組成首段「瑞利散射」）。此時資料中心剛算出來，但你家螢幕上還沒有任何文字！',
      activeNodes: ['gpu0', 'gpu1', 'dc_host'],
      activeEdges: ['gpu_nvlink', 'gpu_to_host_resp'],
      bookmark: 'first_token',
      recommendedLab: 'split',
      displayTextCount: 0,
      dcGenCount: 1,
    },
    {
      index: 11,
      stage: 5,
      playStart: 25.0,
      playEnd: 26.8,
      simStartMs: t12,
      simEndMs: t13,
      direction: 'response',
      threadTag: '回覆封裝與平行繼續生成',
      title: '首段回覆編碼成串流區塊並加密送出，GPU 同步算下一段',
      fromLabel: 'API 服務端點（SSE 編碼 + TLS 加密）',
      toLabel: '資料中心網卡 → 邊界入口（回程出發）',
      medium: '伺服器電訊號 ➔ 骨幹光纖（琥珀色回程光脈衝）',
      converter: 'UTF-8 + SSE 串流區塊 ＋ TLS 1.3 加密 ＋ 網卡電轉光',
      summary: '伺服器立刻把首段回覆「瑞利散射」封裝為 SSE 串流區塊、重新以 TLS 加密交給網卡寄回；就在封包飛向你家的同一瞬間，GPU 已經利用 KV Cache 繼續算出第 2 段 token！',
      activeNodes: ['gpu0', 'gpu1', 'dc_host', 'dc_nic', 'dc_edge'],
      activeEdges: ['gpu_nvlink', 'resp_dc_out'],
      recommendedLab: 'split',
      displayTextCount: 0,
      dcGenCount: 2,
    },
    {
      index: 12,
      stage: 5,
      playStart: 26.8,
      playEnd: 28.4,
      simStartMs: t13,
      simEndMs: t14,
      direction: 'response',
      threadTag: '非對稱回程示範路線',
      title: '加密回覆經示例回程骨幹與光纖回到 ONT（光轉電）與家中路由',
      fromLabel: '資料中心入口 → 示例回程骨幹',
      toLabel: 'ONT (光轉電) → 家用整合路由器',
      medium: '骨幹與光纖到府（1490 nm 下行光脈衝）➔ 銅線電訊號',
      converter: 'ONT 光電二極體（光訊號 ➔ 電訊號）＋ 路由器 NAT 還原',
      summary: '回程採用示例骨幹路線（註：實際網際網路去程與回程路徑可不同）。光訊號抵達你家 ONT 轉回電訊號，家用路由器依 NAT 連線表查出這正是你電腦發出的請求。',
      activeNodes: ['gpu0', 'gpu1', 'dc_edge', 'isp_return', 'isp_access', 'ont', 'home_router'],
      activeEdges: ['gpu_nvlink', 'resp_backbone_return', 'resp_isp_ont', 'resp_ont_router'],
      recommendedLab: 'split',
      displayTextCount: 0,
      dcGenCount: 2,
    },
    {
      index: 13,
      stage: 5,
      playStart: 28.4,
      playEnd: 29.8,
      simStartMs: t14,
      simEndMs: t15,
      direction: 'response',
      threadTag: isWifi ? 'Wi-Fi 下行回傳' : '有線下行回傳',
      title: isWifi
        ? '家用基地台發射無線電波回傳電腦，網卡 DMA 寫入 RAM'
        : '家用路由器經雙絞線送回電腦網卡，DMA 直接寫入 RAM',
      fromLabel: isWifi ? '家用整合設備 (AP 基地台)' : '家用整合設備 (路由器交換埠)',
      toLabel: '家用電腦網卡 → DDR5 主記憶體 (RAM)',
      medium: isWifi ? '5 GHz 無線電波前 ➔ PCIe 差動電訊號' : 'Cat6 雙絞線差動電壓 ➔ PCIe 差動電訊號',
      converter: isWifi ? '天線 + RF 解調器 + WLAN DMA' : 'RJ45 + 隔離變壓器 + PHY + Ethernet DMA',
      summary: '路由器把第一段加密回覆經由你選定的區網介質送回電腦，網卡以 DMA 寫入主記憶體並發送中斷通知 CPU 接收。',
      activeNodes: isWifi
        ? ['gpu0', 'gpu1', 'home_router', 'home_ap', 'wifi_rf', 'wifi_nic', 'ram']
        : ['gpu0', 'gpu1', 'home_router', 'rj45', 'eth_phy', 'eth_nic', 'ram'],
      activeEdges: isWifi
        ? ['gpu_nvlink', 'wifi_air_down', 'wifi_dma_down']
        : ['gpu_nvlink', 'cat6_down', 'eth_dma_down'],
      recommendedLab: 'split',
      displayTextCount: 0,
      dcGenCount: 3,
    },
    {
      index: 14,
      stage: 5,
      playStart: 29.8,
      playEnd: 31.6,
      simStartMs: t15,
      simEndMs: t16,
      direction: 'parallel',
      threadTag: '時刻標記 ②：第一段文字顯示出來！',
      title: '家中螢幕畫出第一段回覆「瑞利散射」，資料中心仍持續生成中',
      fromLabel: 'DDR5 記憶體 → CPU/瀏覽器 TLS 解密',
      toLabel: '家中電腦螢幕（首段呈現）∥ 資料中心持續 Decode',
      medium: '主機板記憶體／顯示訊號 ∥ 同步串流光纖回程',
      converter: 'TLS 解密 ＋ 瀏覽器排版繪製（文字 ➔ 像素）',
      summary: '瀏覽器解除 TLS 加密、解析 SSE 區塊並將「瑞利散射」繪製到畫面上！對比「首字算出來」時刻，你正看到中間多出的編碼、加密、光纖回程與瀏覽器繪製耗時，且資料中心此刻仍在生成第 3–4 段。',
      activeNodes: ['cpu', 'ram', 'screen', 'gpu0', 'gpu1', 'dc_edge', 'isp_return'],
      activeEdges: ['ram_cpu', 'cpu_screen', 'gpu_nvlink', 'resp_backbone_return'],
      bookmark: 'first_display',
      recommendedLab: 'split',
      displayTextCount: 1,
      dcGenCount: 4,
    },
    {
      index: 15,
      stage: 5,
      playStart: 31.6,
      playEnd: 35.0,
      simStartMs: t16,
      simEndMs: t17,
      direction: 'parallel',
      threadTag: '平行串流完成',
      title: '後續串流區塊陸續抵達，完整解答逐段呈現在同一螢幕',
      fromLabel: '資料中心多 GPU 持續 Decode',
      toLabel: '家中電腦對話視窗（完整回覆完成）',
      medium: '端對端光纖＋區網全管線持續串流',
      converter: 'TCP/HTTP2 串流重組 ＋ 即時字元繪製',
      summary: '剩餘 4 個串流區塊以流水線方式源源不絕飛回你家，完整回答「天空為什麼是藍色的？」逐段浮現在原本的聊天框中，整趟橫跨奈秒與毫秒的電子與光子旅程圓滿結束！',
      activeNodes: ['screen', 'cpu', 'home_router', 'ont', 'isp_return', 'dc_edge', 'gpu0', 'gpu1'],
      activeEdges: ['gpu_nvlink', 'resp_backbone_return', 'resp_isp_ont', 'cpu_screen'],
      recommendedLab: 'split',
      displayTextCount: 5,
      dcGenCount: 5,
    },
  ];

  // Parallel Gantt bars for the bottom Latency Breakdown & Overlap Chart
  const parallelBars = [
    {
      id: 'bar_pc',
      label: '家用電腦（鍵盤中斷／加密／DMA）',
      startMs: t1,
      endMs: t4,
      color: 'cyan',
      assumption: 'USB 輪詢 + TLS 加密 + PCIe DMA（假設 2.5 ms）',
    },
    {
      id: 'bar_lan_up',
      label: isWifi ? '家用 Wi-Fi 6 上行傳輸' : '家用有線 1000BASE-T 上行',
      startMs: t4,
      endMs: t5,
      color: 'cyan',
      assumption: isWifi ? '5 GHz 競爭排程與空口傳輸（假設 5.0 ms）' : 'Cat6 雙絞線與交換器轉發（假設 0.5 ms）',
    },
    {
      id: 'bar_wan_up',
      label: 'FTTH 光纖 + ISP 骨幹上行',
      startMs: t5,
      endMs: t8,
      color: 'cyan',
      assumption: 'ONT 電轉光 + 台灣境內/鄰近機房單程光纖（假設 15.0 ms）',
    },
    {
      id: 'bar_dc_prefill',
      label: '資料中心排隊 + 分詞 + GPU Prefill',
      startMs: t8,
      endMs: t11,
      color: 'compute',
      assumption: 'TLS 終止 + 排隊分詞 12 ms + 平行 Prefill 78 ms（假設 90.0 ms）',
    },
    {
      id: 'bar_dc_decode_first',
      label: 'GPU Decode（第 1 段 Token）',
      startMs: t11,
      endMs: t12,
      color: 'compute',
      assumption: '讀取 KV Cache 產生首段可顯示字詞（假設 20.0 ms）',
    },
    {
      id: 'bar_dc_decode_rest',
      label: '∥ GPU 持續 Decode 後續 Token（平行）',
      startMs: t12,
      endMs: t12 + 138.0,
      color: 'compute-dim',
      assumption: '首段送出後不等待家中確認，立即連續生成後續 4 段（假設 138 ms）',
    },
    {
      id: 'bar_resp_first',
      label: '∥ 首段回覆加密回傳至家中顯示',
      startMs: t12,
      endMs: t16,
      color: 'amber',
      assumption: isWifi
        ? 'SSE 加密 4 ms + 骨幹 13.5 ms + Wi-Fi 下行 5.0 ms + 瀏覽器繪製 2.5 ms（假設 25.0 ms）'
        : 'SSE 加密 4 ms + 骨幹 13.5 ms + 有線下行 0.5 ms + 瀏覽器繪製 2.5 ms（假設 20.5 ms）',
    },
    {
      id: 'bar_resp_rest',
      label: '∥ 後續串流區塊陸續繪製完成',
      startMs: t16,
      endMs: t17,
      color: 'amber-dim',
      assumption: '與資料中心生成管線重疊，直到最後一段顯示於螢幕',
    },
  ];

  const firstTokenMs = t12;
  const firstDisplayMs = t16;
  const totalStreamMs = t17;
  const dcInferenceMs = t12 - t8; // 110.0 ms

  return {
    mode,
    totalPlaySec: 35.0,
    firstTokenMs,
    firstDisplayMs,
    totalStreamMs,
    betweenTokenAndScreenMs: +(firstDisplayMs - firstTokenMs).toFixed(1),
    longestPhase: {
      name: '資料中心推論（排隊＋分詞＋Prefill＋首段 Decode）',
      durationMs: +(dcInferenceMs).toFixed(1),
      ratioPct: +((dcInferenceMs / firstDisplayMs) * 100).toFixed(1),
    },
    steps,
    parallelBars,
  };
}

/**
 * 階段四微實驗室：可心算小矩陣 Y = X · W
 * X: 2x4 輸入特徵矩陣（2 個 token × 4 維）
 * W: 4x2 權重矩陣（4 維 × 2 輸出特徵）
 * Y[0][0] 正好對應題目範例：[2, 3, 1, 4] · [1, 2, 3, 1] = 8 (GPU0) + 7 (GPU1) = 15
 */
export const MATRIX_EXAMPLE = {
  X: [
    [2, 3, 1, 4], // Row 0 (Token: 天空)
    [1, 2, 2, 1], // Row 1 (Token: 為什麼)
  ],
  rowLabels: ['列 0（天空）', '列 1（為什麼）'],
  W: [
    [1, 2], // K=0
    [2, 1], // K=1
    [3, 0], // K=2
    [1, 2], // K=3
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

/**
 * 階段三微實驗室：路由器入口／決策／出口 IP 封包資料
 */
export function getRouterHopSpecs(mode = 'wired') {
  const isWifi = mode === 'wifi';
  return [
    {
      id: 'home-router',
      name: '節點 A：家中整合路由器（區網 ➔ 光纖外網）',
      ingress: {
        medium: isWifi ? 'Wi-Fi 6 (802.11ax) 5 GHz 無線訊框' : '1000BASE-T Cat6 乙太網路訊框',
        l2Header: isWifi
          ? '802.11 MAC：Src = 家用電腦 WLAN (A4:83:E7:11:22:33) → Dst = 家用基地台 AP (C8:3A:35:00:01:01)'
          : 'Ethernet II：Src = 家用電腦 NIC (A4:83:E7:11:22:33) → Dst = 家用路由器 LAN (C8:3A:35:00:01:01)',
        ipHeader: 'IPv4：Src = 192.168.1.42:54312 → Dst = 203.0.113.88:443｜TTL = 64',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（共 128 bytes，路由器無法讀出明文）',
        plaintextNote: '🔒 路由器端點看不到 prompt 明文；明文僅存在於家用瀏覽器與資料中心 TLS 終止端點。',
      },
      decision: [
        '1. 剝除區網外層 L2 訊框標頭，檢查目的 IP 203.0.113.88 不屬於 192.168.1.0/24 區網。',
        '2. 查詢路由表預設閘道（0.0.0.0/0）→ 決定下一跳為 WAN 介面（接往光纖終端 ONT）。',
        '3. 執行 NAT：將私網來源 192.168.1.42:54312 改寫為公網 IP 198.51.100.7:41908 並記下對照表供回程使用。',
        '4. IP 封包 TTL 由 64 減為 63，重新計算 IPv4 標頭校驗和；TLS 加密荷載一字不改。',
      ],
      egress: {
        medium: '光纖終端 ONT（電訊號 ➔ 1310 nm 單模光纖光脈衝）',
        l2Header: 'WAN / PPPoE + GPON GEM 訊框：Src = 家用路由 WAN MAC → Dst = 電信商 OLT / BRAS',
        ipHeader: 'IPv4：Src = 198.51.100.7:41908 → Dst = 203.0.113.88:443｜TTL = 63',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（與入口完全相同！）',
      },
    },
    {
      id: 'isp-backbone',
      name: '節點 B：電信商骨幹核心路由器（ISP ➔ 資料中心入口）',
      ingress: {
        medium: '電信商機房接取光纖（100GBASE-LR4 光訊號）',
        l2Header: '骨幹乙太／MPLS 標籤封裝：Src = ISP 接取路由 → Dst = ISP 骨幹核心',
        ipHeader: 'IPv4：Src = 198.51.100.7:41908 → Dst = 203.0.113.88:443｜TTL = 61',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（全程端對端加密保護）',
        plaintextNote: '🔒 電信商與骨幹路由器僅能看到目的 IP 與埠號 (443)，完全無法讀取 prompt 內容。',
      },
      decision: [
        '1. 高速光收發模組將光脈衝轉回電訊號，線速交換晶片（ASIC）解析 IPv4 目的位址。',
        '2. 以硬體 TCAM 執行最長前綴比對（LPM）：命中 203.0.113.0/24 → 下一跳為 AI 資料中心邊界介面。',
        '3. 將 TTL 由 61 減為 60，丟棄舊的骨幹 L2 封裝與 MPLS 標籤。',
        '4. 註：回程時 BGP 政策可能挑選另一條骨幹出口，因此網際網路去程與回程路徑常不對稱。',
      ],
      egress: {
        medium: '資料中心互連長距光纖（DWDM 光波長通道）',
        l2Header: '新鏈路封裝：Src = ISP 骨幹出口 MAC → Dst = 資料中心邊界入口 (DC Edge) MAC',
        ipHeader: 'IPv4：Src = 198.51.100.7:41908 → Dst = 203.0.113.88:443｜TTL = 60',
        payload: 'TLS 1.3 AEAD 加密密文：9f 4a 8c 11 e7 02 b5 d4 ...（原封不動送進資料中心）',
      },
    },
  ];
}

/**
 * 可查閱的技術資料來源清單
 */
export const TECH_REFERENCES = [
  {
    category: '主機板匯流排、訊號完整性與 DMA',
    items: [
      { title: 'USB-IF USB 2.0 / xHCI Host Controller Specification', note: '差動訊號 (D+/D-) 與主機輪詢／中斷事件機制' },
      { title: 'PCI-SIG PCI Express Base Specification', note: '高速差動串列通道與網卡 DMA 直接記憶體存取原理' },
      { title: 'FR-4 PCB Signal Propagation Velocity（Eric Bogatin, Signal and Power Integrity）', note: 'FR-4 介電常數 ε_eff ≈ 4 時，電磁波前傳播速度約 v = c / √4 ≈ 15 cm/ns，與銅線內自由電子毫米級漂移速度截然不同' },
    ],
  },
  {
    category: '有線乙太網路與 Wi-Fi 無線通訊',
    items: [
      { title: 'IEEE 802.3ab (1000BASE-T Gigabit Ethernet)', note: '乙太網路 MAC、PHY（PAM-5 編碼）、隔離變壓器與四對雙絞線差動傳輸' },
      { title: 'IEEE 802.11ax (Wi-Fi 6)', note: 'OFDM/OFDMA 射頻調變、基地台 (AP) 與家用整合路由器分工' },
    ],
  },
  {
    category: '光纖到府、路由轉發與端對端加密協定',
    items: [
      { title: 'ITU-T G.984 (GPON) 光纖到府接取架構', note: '家用 ONT 電光轉換（上行 1310 nm / 下行 1490 nm）與電信商 OLT 分光架構' },
      { title: 'IETF RFC 791 (IPv4)、RFC 8446 (TLS 1.3)、RFC 9113 (HTTP/2)', note: '逐跳更換 L2 封裝、TTL 遞減、非對稱路由與端對端 AEAD 密文保護' },
      { title: 'WHATWG HTML Living Standard — Server-Sent Events (SSE)', note: '生成式 AI 逐段串流回傳 token 與資料區塊（Chunk）之傳輸格式' },
    ],
  },
  {
    category: '大型語言模型推論與多 GPU 張量平行',
    items: [
      { title: 'Attention Is All You Need (Vaswani et al., 2017) & Transformer KV Cache', note: '輸入上下文一次平行處理（Prefill）與快取鍵值向量逐字生成（Decode）' },
      { title: 'Megatron-LM: Training Multi-Billion Parameter Language Models Using Model Parallelism', note: '沿矩陣內積維度切分權重至多張 GPU 計算部分和，再以高速互連（NVLink）執行 All-Reduce 加總' },
    ],
  },
];
