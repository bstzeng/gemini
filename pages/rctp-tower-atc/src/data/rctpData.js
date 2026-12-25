/**
 * RCTP (Taoyuan International Airport) static layout, airlines, aircraft specs,
 * weather presets, and 6 themed stages.
 *
 * Coordinate convention (meters-like game units, centered near T1/T2 & New Tower):
 *   +X = Northeast (heading 050° runway direction)
 *   -X = Southwest (heading 230° runway direction)
 *   -Z = North (Runway 05L/23R & North Cargo Apron)
 *   +Z = South (Runway 05R/23L & South T1/T2 Apron)
 *   +Y = Altitude above airfield
 */

export const AIRPORT = {
  icao: 'RCTP',
  nameZh: '臺灣桃園國際機場',
  nameEn: 'Taiwan Taoyuan International Airport',
  towerPos: { x: 15, y: 58, z: 4 },
  runwayLength: 1680, // X from -840 to +840
  runwayWidth: 46,
  runways: {
    N: {
      id: 'N',
      z: -310,
      xMin: -840,
      xMax: 840,
      label05: '05L',
      label23: '23R',
      taxiInnerZ: -215,
      taxiOuterZ: -395
    },
    S: {
      id: 'S',
      z: 310,
      xMin: -840,
      xMax: 840,
      label05: '05R',
      label23: '23L',
      taxiInnerZ: 215,
      taxiOuterZ: 395
    }
  },
  // Gates: North (A/D) face north apron, South (B/C) face south apron, Cargo (G) sits north of 05L/23R
  gates: [
    // T1 North (A)
    { id: 'A1', terminal: 'T1', side: 'N', kind: 'PAX', x: -340, z: -102, pushZ: -158, heading: Math.PI / 2 },
    { id: 'A2', terminal: 'T1', side: 'N', kind: 'PAX', x: -240, z: -102, pushZ: -158, heading: Math.PI / 2 },
    { id: 'A3', terminal: 'T1', side: 'N', kind: 'PAX', x: -140, z: -102, pushZ: -158, heading: Math.PI / 2 },
    // T2 North (D)
    { id: 'D1', terminal: 'T2', side: 'N', kind: 'PAX', x: 140, z: -102, pushZ: -158, heading: Math.PI / 2 },
    { id: 'D2', terminal: 'T2', side: 'N', kind: 'PAX', x: 240, z: -102, pushZ: -158, heading: Math.PI / 2 },
    { id: 'D3', terminal: 'T2', side: 'N', kind: 'PAX', x: 340, z: -102, pushZ: -158, heading: Math.PI / 2 },
    // T1 South (B)
    { id: 'B1', terminal: 'T1', side: 'S', kind: 'PAX', x: -340, z: 102, pushZ: 158, heading: -Math.PI / 2 },
    { id: 'B2', terminal: 'T1', side: 'S', kind: 'PAX', x: -240, z: 102, pushZ: 158, heading: -Math.PI / 2 },
    { id: 'B3', terminal: 'T1', side: 'S', kind: 'PAX', x: -140, z: 102, pushZ: 158, heading: -Math.PI / 2 },
    // T2 South (C)
    { id: 'C1', terminal: 'T2', side: 'S', kind: 'PAX', x: 140, z: 102, pushZ: 158, heading: -Math.PI / 2 },
    { id: 'C2', terminal: 'T2', side: 'S', kind: 'PAX', x: 240, z: 102, pushZ: 158, heading: -Math.PI / 2 },
    { id: 'C3', terminal: 'T2', side: 'S', kind: 'PAX', x: 340, z: 102, pushZ: 158, heading: -Math.PI / 2 },
    // North Cargo Apron (north of Runway 05L/23R -> requires crossing N runway!)
    { id: 'G1', terminal: 'CARGO', side: 'CARGO', kind: 'CARGO', x: -260, z: -458, pushZ: -402, heading: -Math.PI / 2 },
    { id: 'G2', terminal: 'CARGO', side: 'CARGO', kind: 'CARGO', x: -100, z: -458, pushZ: -402, heading: -Math.PI / 2 },
    { id: 'G3', terminal: 'CARGO', side: 'CARGO', kind: 'CARGO', x: 100, z: -458, pushZ: -402, heading: -Math.PI / 2 },
    { id: 'G4', terminal: 'CARGO', side: 'CARGO', kind: 'CARGO', x: 260, z: -458, pushZ: -402, heading: -Math.PI / 2 }
  ],
  // Connector X coordinates between inner/outer taxiways and runways
  connectorsX: [-760, -440, 0, 440, 760],
  // Rapid exits (from runway toward inner taxiway)
  rapidExits: {
    dir05: [160, 440, 760],
    dir23: [-160, -440, -760]
  },
  // Cross-runway connector X coordinates on North Runway (for Cargo apron)
  cargoCrossX: [-440, 440],
  // Cross-field connector X between North apron and South apron (west & east ends around terminals)
  crossFieldX: { W: -510, E: 510 }
};

export const AIRLINES = {
  CAL: {
    code: 'CAL',
    nameZh: '中華航空',
    nameEn: 'China Airlines',
    callsign: 'Dynasty',
    primary: '#f8fafc',
    belly: '#e2e8f0',
    tail: '#c026d3',
    accent: '#db2777',
    stripe: '#3b82f6',
    cargo: false,
    preferredSide: 'N'
  },
  EVA: {
    code: 'EVA',
    nameZh: '長榮航空',
    nameEn: 'EVA Air',
    callsign: 'Eva',
    primary: '#f8fafc',
    belly: '#047857',
    tail: '#059669',
    accent: '#f97316',
    stripe: '#10b981',
    cargo: false,
    preferredSide: 'S'
  },
  SJX: {
    code: 'SJX',
    nameZh: '星宇航空',
    nameEn: 'STARLUX',
    callsign: 'Starwalker',
    primary: '#faf7f2',
    belly: '#27272a',
    tail: '#18181b',
    accent: '#d4a373',
    stripe: '#b08968',
    cargo: false,
    preferredSide: 'N'
  },
  TTW: {
    code: 'TTW',
    nameZh: '台灣虎航',
    nameEn: 'Tigerair Taiwan',
    callsign: 'Smartcat',
    primary: '#fffbeb',
    belly: '#f59e0b',
    tail: '#f59e0b',
    accent: '#18181b',
    stripe: '#d97706',
    cargo: false,
    preferredSide: 'N'
  },
  ANA: {
    code: 'ANA',
    nameZh: '全日空',
    nameEn: 'ANA',
    callsign: 'All Nippon',
    primary: '#f8fafc',
    belly: '#cbd5e1',
    tail: '#1d4ed8',
    accent: '#38bdf8',
    stripe: '#2563eb',
    cargo: false,
    preferredSide: 'S'
  },
  JAL: {
    code: 'JAL',
    nameZh: '日本航空',
    nameEn: 'JAL',
    callsign: 'Japan Air',
    primary: '#ffffff',
    belly: '#e2e8f0',
    tail: '#ffffff',
    accent: '#dc2626',
    stripe: '#dc2626',
    cargo: false,
    preferredSide: 'S'
  },
  CPA: {
    code: 'CPA',
    nameZh: '國泰航空',
    nameEn: 'Cathay Pacific',
    callsign: 'Cathay',
    primary: '#f8fafc',
    belly: '#cbd5e1',
    tail: '#0f766e',
    accent: '#f8fafc',
    stripe: '#14b8a6',
    cargo: false,
    preferredSide: 'N'
  },
  CALF: {
    code: 'CAL',
    nameZh: '華航貨運',
    nameEn: 'Dynasty Cargo',
    callsign: 'Dynasty',
    primary: '#f1f5f9',
    belly: '#94a3b8',
    tail: '#c026d3',
    accent: '#ec4899',
    stripe: '#3b82f6',
    cargo: true,
    preferredSide: 'CARGO'
  },
  EVAF: {
    code: 'EVA',
    nameZh: '長榮貨運',
    nameEn: 'EVA Cargo',
    callsign: 'Eva',
    primary: '#f1f5f9',
    belly: '#047857',
    tail: '#047857',
    accent: '#fb923c',
    stripe: '#10b981',
    cargo: true,
    preferredSide: 'CARGO'
  },
  FDX: {
    code: 'FDX',
    nameZh: '聯邦快遞',
    nameEn: 'FedEx Cargo',
    callsign: 'FedEx',
    primary: '#f8fafc',
    belly: '#cbd5e1',
    tail: '#4c1d95',
    accent: '#f97316',
    stripe: '#6d28d9',
    cargo: true,
    preferredSide: 'CARGO'
  }
};

export const AIRCRAFT_TYPES = {
  A321: {
    code: 'A321neo',
    category: 'MEDIUM',
    wakeClass: 'M',
    wakeRank: 1,
    wakeEmitSeconds: 0,
    scale: 1.0,
    engines: 2,
    isDoubleDeck: false,
    isCargo: false,
    approachSpeed: 76, // world units / s
    slowSpeed: 54,
    fastSpeed: 94,
    taxiSpeed: 28,
    takeoffAccel: 13.5,
    rotateSpeed: 72,
    landingDecel: 13.5,
    climbRate: 15
  },
  B738: {
    code: 'B737-800',
    category: 'MEDIUM',
    wakeClass: 'M',
    wakeRank: 1,
    wakeEmitSeconds: 0,
    scale: 0.94,
    engines: 2,
    isDoubleDeck: false,
    isCargo: false,
    approachSpeed: 74,
    slowSpeed: 53,
    fastSpeed: 92,
    taxiSpeed: 29,
    takeoffAccel: 14.0,
    rotateSpeed: 70,
    landingDecel: 14.0,
    climbRate: 15.5
  },
  A359: {
    code: 'A350-900',
    category: 'HEAVY',
    wakeClass: 'H',
    wakeRank: 2,
    wakeEmitSeconds: 22,
    scale: 1.32,
    engines: 2,
    isDoubleDeck: false,
    isCargo: false,
    approachSpeed: 82,
    slowSpeed: 60,
    fastSpeed: 100,
    taxiSpeed: 25,
    takeoffAccel: 11.4,
    rotateSpeed: 82,
    landingDecel: 11.2,
    climbRate: 13.5
  },
  B77W: {
    code: 'B777-300ER',
    category: 'HEAVY',
    wakeClass: 'H',
    wakeRank: 2,
    wakeEmitSeconds: 25,
    scale: 1.4,
    engines: 2,
    isDoubleDeck: false,
    isCargo: false,
    approachSpeed: 84,
    slowSpeed: 62,
    fastSpeed: 102,
    taxiSpeed: 24,
    takeoffAccel: 10.8,
    rotateSpeed: 85,
    landingDecel: 10.8,
    climbRate: 13.0
  },
  B789: {
    code: 'B787-9',
    category: 'HEAVY',
    wakeClass: 'H',
    wakeRank: 2,
    wakeEmitSeconds: 20,
    scale: 1.26,
    engines: 2,
    isDoubleDeck: false,
    isCargo: false,
    approachSpeed: 80,
    slowSpeed: 58,
    fastSpeed: 98,
    taxiSpeed: 25,
    takeoffAccel: 11.8,
    rotateSpeed: 80,
    landingDecel: 11.6,
    climbRate: 14.0
  },
  B748F: {
    code: 'B747-8F',
    category: 'SUPER_CARGO',
    wakeClass: 'H+',
    wakeRank: 3,
    wakeEmitSeconds: 30,
    scale: 1.54,
    engines: 4,
    isDoubleDeck: true,
    isCargo: true,
    approachSpeed: 88,
    slowSpeed: 66,
    fastSpeed: 104,
    taxiSpeed: 22,
    takeoffAccel: 9.8,
    rotateSpeed: 88,
    landingDecel: 10.0,
    climbRate: 11.5
  },
  B77F: {
    code: 'B777F',
    category: 'SUPER_CARGO',
    wakeClass: 'H+',
    wakeRank: 3,
    wakeEmitSeconds: 26,
    scale: 1.38,
    engines: 2,
    isDoubleDeck: false,
    isCargo: true,
    approachSpeed: 85,
    slowSpeed: 63,
    fastSpeed: 102,
    taxiSpeed: 23,
    takeoffAccel: 10.6,
    rotateSpeed: 85,
    landingDecel: 10.6,
    climbRate: 12.5
  }
};

export const WEATHER_PRESETS = {
  DAY: {
    id: 'DAY',
    nameZh: '晴朗白晝',
    icon: '☀️',
    visibilityText: '10+ KM',
    skyTop: '#2b7de9',
    skyHorizon: '#b9e2ff',
    fogColor: '#cde8ff',
    fogDensity: 0.00018,
    sunColor: '#fff8e7',
    sunIntensity: 1.45,
    ambientColor: '#a8d5ff',
    ambientIntensity: 0.78,
    sunPos: [600, 920, -420],
    lightsOn: false,
    rain: false,
    lightning: false,
    fogHeavy: false,
    wetBrakeFactor: 1.0
  },
  DUSK: {
    id: 'DUSK',
    nameZh: '黃金黃昏',
    icon: '🌇',
    visibilityText: '9 KM',
    skyTop: '#28366c',
    skyHorizon: '#f9955b',
    fogColor: '#e28f68',
    fogDensity: 0.00028,
    sunColor: '#ffad5c',
    sunIntensity: 1.25,
    ambientColor: '#f6a87b',
    ambientIntensity: 0.62,
    sunPos: [-980, 210, 380],
    lightsOn: true,
    rain: false,
    lightning: false,
    fogHeavy: false,
    wetBrakeFactor: 1.0
  },
  NIGHT: {
    id: 'NIGHT',
    nameZh: '璀璨夜間',
    icon: '🌙',
    visibilityText: '10 KM',
    skyTop: '#060c1f',
    skyHorizon: '#142446',
    fogColor: '#0e1a33',
    fogDensity: 0.00026,
    sunColor: '#8ab4ff',
    sunIntensity: 0.42,
    ambientColor: '#3b578a',
    ambientIntensity: 0.46,
    sunPos: [300, 620, -450],
    lightsOn: true,
    rain: false,
    lightning: false,
    fogHeavy: false,
    wetBrakeFactor: 1.0
  },
  FOG: {
    id: 'FOG',
    nameZh: '清晨濃霧',
    icon: '🌫️',
    visibilityText: '0.35 KM (CAT-III)',
    skyTop: '#9db1c4',
    skyHorizon: '#d6e1ea',
    fogColor: '#cedbe5',
    fogDensity: 0.0031,
    sunColor: '#eef5fb',
    sunIntensity: 0.65,
    ambientColor: '#c6d6e2',
    ambientIntensity: 0.92,
    sunPos: [450, 500, -320],
    lightsOn: true,
    rain: false,
    lightning: false,
    fogHeavy: true,
    wetBrakeFactor: 0.94
  },
  STORM: {
    id: 'STORM',
    nameZh: '颱風暴雨',
    icon: '⛈️',
    visibilityText: '2.2 KM',
    skyTop: '#0f172a',
    skyHorizon: '#334155',
    fogColor: '#253247',
    fogDensity: 0.00072,
    sunColor: '#94a3b8',
    sunIntensity: 0.55,
    ambientColor: '#526582',
    ambientIntensity: 0.55,
    sunPos: [-320, 480, 260],
    lightsOn: true,
    rain: true,
    lightning: true,
    fogHeavy: false,
    wetBrakeFactor: 0.78
  }
};

export const DIFFICULTY_PRESETS = {
  CASUAL: {
    id: 'CASUAL',
    nameZh: '休閒執勤',
    desc: '無耐性壓力條、寬鬆評分，輕鬆體驗桃園塔台日常',
    patienceEnabled: false,
    patienceRate: 0,
    penaltyMult: 0.65,
    wakeGrace: 4
  },
  STANDARD: {
    id: 'STANDARD',
    nameZh: '標準執勤',
    desc: '開啟班機等待延誤計量與油量壓力，推薦標準體驗',
    patienceEnabled: true,
    patienceRate: 1.0,
    penaltyMult: 1.0,
    wakeGrace: 0
  },
  ADVANCED: {
    id: 'ADVANCED',
    nameZh: '資深教官',
    desc: '更高準點要求與嚴格安全扣分，考驗精準穿插調度',
    patienceEnabled: true,
    patienceRate: 1.38,
    penaltyMult: 1.35,
    wakeGrace: -2
  }
};

export const STAGES = [
  {
    id: 'stage-1',
    index: 1,
    title: '實習早班教學',
    subtitle: '互動引導完成第一次落地與起飛',
    stars: 1,
    dir: '05',
    wind: { dirDeg: 50, speedKt: 8, label: '050° / 8 kt（東北微風）' },
    weather: 'DAY',
    tutorial: true,
    estMinutes: '3 分鐘',
    description: '跟著螢幕高亮提示，依序完成進場落地、交接地面滑行，以及離場後推、滑行起飛！',
    events: [],
    flights: [
      { delay: 2, kind: 'ARR', airline: 'CAL', num: '101', type: 'A321', runway: 'N', gate: 'A2', origin: 'NRT 東京成田' },
      { delay: 14, kind: 'DEP', airline: 'EVA', num: '192', type: 'A321', runway: 'S', gate: 'B2', dest: 'HND 東京羽田' },
      { delay: 46, kind: 'ARR', airline: 'SJX', num: '800', type: 'A321', runway: 'S', gate: 'C1', origin: 'KIX 大阪關西' },
      { delay: 62, kind: 'DEP', airline: 'TTW', num: '202', type: 'A321', runway: 'N', gate: 'D1', dest: 'FUK 福岡' }
    ]
  },
  {
    id: 'stage-2',
    index: 2,
    title: '晴空雙跑道',
    subtitle: '雙跑道起降交錯＋穿越跑道調度',
    stars: 2,
    dir: '05',
    wind: { dirDeg: 45, speedKt: 11, label: '045° / 11 kt（東北風）' },
    weather: 'DAY',
    tutorial: false,
    estMinutes: '3.5 分鐘',
    description: '桃園晴朗白晝的標準雙跑道作業！留意北側貨運坪滑出穿越 05L 的時機，別讓進場客機重飛。',
    events: [],
    flights: [
      { delay: 2, kind: 'ARR', airline: 'EVA', num: '131', type: 'B789', runway: 'S', gate: 'C2', origin: 'KIX 大阪' },
      { delay: 6, kind: 'DEP', airline: 'CAL', num: '008', type: 'A359', runway: 'N', gate: 'A1', dest: 'LAX 洛杉磯' },
      { delay: 16, kind: 'DEP', airline: 'CALF', num: '5116', type: 'B748F', runway: 'N', gate: 'G2', dest: 'ANC 安克拉治' },
      { delay: 28, kind: 'ARR', airline: 'ANA', num: '823', type: 'B789', runway: 'N', gate: 'D2', origin: 'NRT 成田' },
      { delay: 42, kind: 'DEP', airline: 'SJX', num: '002', type: 'A359', runway: 'S', gate: 'B3', dest: 'SFO 舊金山' },
      { delay: 56, kind: 'ARR', airline: 'CPA', num: '494', type: 'A321', runway: 'N', gate: 'A3', origin: 'HKG 香港' },
      { delay: 74, kind: 'ARR', airline: 'TTW', num: '231', type: 'A321', runway: 'S', gate: 'B1', origin: 'OKA 沖繩' }
    ]
  },
  {
    id: 'stage-3',
    index: 3,
    title: '黃金夕陽西南風',
    subtitle: '23L/23R 反向運轉＋重型廣體尾流考驗',
    stars: 3,
    dir: '23',
    wind: { dirDeg: 235, speedKt: 14, label: '235° / 14 kt（西南風）' },
    weather: 'DUSK',
    tutorial: false,
    estMinutes: '4 分鐘',
    description: '夕陽西斜改採 23L/23R 跑道！多架 A350、B777 重型客機連續起降，務必看準尾流倒數再放行窄體機。',
    events: [],
    flights: [
      { delay: 2, kind: 'DEP', airline: 'EVA', num: '032', type: 'B77W', runway: 'S', gate: 'C1', dest: 'JFK 紐約' },
      { delay: 6, kind: 'ARR', airline: 'CAL', num: '074', type: 'A359', runway: 'N', gate: 'D1', origin: 'AMS 阿姆斯特丹' },
      { delay: 14, kind: 'DEP', airline: 'JAL', num: '802', type: 'B738', runway: 'S', gate: 'C3', dest: 'NRT 東京' },
      { delay: 24, kind: 'ARR', airline: 'SJX', num: '001', type: 'A359', runway: 'N', gate: 'A2', origin: 'LAX 洛杉磯' },
      { delay: 36, kind: 'DEP', airline: 'TTW', num: '210', type: 'A321', runway: 'N', gate: 'A1', dest: 'KIX 大阪' },
      { delay: 48, kind: 'ARR', airline: 'ANA', num: '853', type: 'B789', runway: 'S', gate: 'B2', origin: 'HND 羽田' },
      { delay: 62, kind: 'DEP', airline: 'CPA', num: '467', type: 'A359', runway: 'N', gate: 'D3', dest: 'HKG 香港' },
      { delay: 78, kind: 'ARR', airline: 'EVA', num: '216', type: 'B77W', runway: 'S', gate: 'C2', origin: 'SIN 新加坡' }
    ]
  },
  {
    id: 'stage-4',
    index: 4,
    title: '深夜貨機尖峰',
    subtitle: '璀璨燈海＋B747F 貨機穿越＋低油量插隊',
    stars: 4,
    dir: '05',
    wind: { dirDeg: 55, speedKt: 12, label: '055° / 12 kt（東北夜風）' },
    weather: 'NIGHT',
    tutorial: false,
    estMinutes: '4 分鐘',
    description: '深夜桃園化身亞太貨運樞紐！多架 B747-8F 與 B777F 需穿越 05L 進出北側貨運坪，還有一架低油量班機要求優先落地。',
    events: [],
    flights: [
      { delay: 2, kind: 'DEP', airline: 'CALF', num: '5240', type: 'B748F', runway: 'N', gate: 'G1', dest: 'ORD 芝加哥' },
      { delay: 6, kind: 'ARR', airline: 'EVAF', num: '618', type: 'B77F', runway: 'N', gate: 'G3', origin: 'ANC 安克拉治' },
      { delay: 18, kind: 'DEP', airline: 'FDX', num: '5190', type: 'B77F', runway: 'S', gate: 'G2', dest: 'MEM 曼菲斯' },
      { delay: 26, kind: 'ARR', airline: 'EVA', num: '025', type: 'B77W', runway: 'S', gate: 'C1', origin: 'SEA 西雅圖' },
      { delay: 38, kind: 'ARR', airline: 'CAL', num: '005', type: 'A359', runway: 'S', gate: 'D2', origin: 'LAX 洛杉磯', emergency: 'LOW_FUEL', fuelSec: 115 },
      { delay: 50, kind: 'DEP', airline: 'SJX', num: '006', type: 'A359', runway: 'S', gate: 'B1', dest: 'LAX 洛杉磯' },
      { delay: 64, kind: 'ARR', airline: 'CALF', num: '5115', type: 'B748F', runway: 'N', gate: 'G4', origin: 'LUX 盧森堡' },
      { delay: 78, kind: 'DEP', airline: 'JAL', num: '809', type: 'B738', runway: 'N', gate: 'A3', dest: 'NRT 成田' }
    ]
  },
  {
    id: 'stage-5',
    index: 5,
    title: '清晨濃霧盲操',
    subtitle: '能見度 350m，全靠 2D 雷達與 ASDE-X',
    stars: 4,
    dir: '05',
    wind: { dirDeg: 40, speedKt: 5, label: '040° / 5 kt（靜風濃霧）' },
    weather: 'FOG',
    tutorial: false,
    estMinutes: '4 分鐘',
    description: '桃園清晨輻射濃霧籠罩！窗外幾乎一片白茫茫，請緊盯下方進離場雷達與 ASDE-X 地面雷達，精準掌控每一架飛機。',
    events: [],
    flights: [
      { delay: 2, kind: 'ARR', airline: 'CAL', num: '151', type: 'A321', runway: 'N', gate: 'A1', origin: 'NGO 名古屋' },
      { delay: 6, kind: 'DEP', airline: 'EVA', num: '198', type: 'B789', runway: 'S', gate: 'C2', dest: 'NRT 成田' },
      { delay: 16, kind: 'ARR', airline: 'SJX', num: '820', type: 'A321', runway: 'N', gate: 'D1', origin: 'KIX 大阪' },
      { delay: 26, kind: 'DEP', airline: 'CALF', num: '5122', type: 'B748F', runway: 'N', gate: 'G1', dest: 'SFO 舊金山' },
      { delay: 38, kind: 'ARR', airline: 'CPA', num: '472', type: 'A359', runway: 'S', gate: 'B2', origin: 'HKG 香港' },
      { delay: 50, kind: 'DEP', airline: 'TTW', num: '234', type: 'A321', runway: 'N', gate: 'A3', dest: 'CTS 札幌' },
      { delay: 64, kind: 'ARR', airline: 'ANA', num: '851', type: 'B789', runway: 'S', gate: 'C3', origin: 'HND 羽田' },
      { delay: 78, kind: 'ARR', airline: 'JAL', num: '805', type: 'B738', runway: 'N', gate: 'D3', origin: 'NRT 成田' }
    ]
  },
  {
    id: 'stage-6',
    index: 6,
    title: '颱風夜大考驗',
    subtitle: '暴雨閃電＋Mayday 緊急落地＋FOD 單跑道暫閉',
    stars: 5,
    dir: '23',
    wind: { dirDeg: 225, speedKt: 26, label: '225° / 26 kt G35（強側陣風）' },
    weather: 'STORM',
    tutorial: false,
    estMinutes: '4.5 分鐘',
    description: '颱風外圍環流強襲！濕滑跑道拉長煞車距離，執勤中將爆發鳥擊 FOD 封閉 23R 跑道 65 秒，緊接著還有客機宣告 Mayday 緊急進場！',
    events: [
      { time: 30, type: 'RUNWAY_FOD', runway: 'N', duration: 65 }
    ],
    flights: [
      { delay: 2, kind: 'ARR', airline: 'EVA', num: '011', type: 'B77W', runway: 'S', gate: 'C1', origin: 'LAX 洛杉磯' },
      { delay: 6, kind: 'DEP', airline: 'CAL', num: '061', type: 'A359', runway: 'N', gate: 'D2', dest: 'FRA 法蘭克福' },
      { delay: 16, kind: 'ARR', airline: 'TTW', num: '207', type: 'A321', runway: 'N', gate: 'A2', origin: 'NRT 成田' },
      { delay: 28, kind: 'DEP', airline: 'SJX', num: '830', type: 'A321', runway: 'S', gate: 'B1', dest: 'KIX 大阪' },
      { delay: 42, kind: 'ARR', airline: 'CAL', num: '109', type: 'A359', runway: 'S', gate: 'D1', origin: 'NRT 成田', emergency: 'MAYDAY' },
      { delay: 54, kind: 'DEP', airline: 'FDX', num: '5192', type: 'B77F', runway: 'S', gate: 'G3', dest: 'ICN 仁川' },
      { delay: 68, kind: 'ARR', airline: 'CPA', num: '408', type: 'A359', runway: 'S', gate: 'B3', origin: 'HKG 香港' },
      { delay: 82, kind: 'ARR', airline: 'ANA', num: '825', type: 'B789', runway: 'N', gate: 'C2', origin: 'NRT 成田', emergency: 'LOW_FUEL', fuelSec: 120 },
      { delay: 96, kind: 'DEP', airline: 'EVA', num: '196', type: 'B789', runway: 'N', gate: 'C3', dest: 'NRT 成田' }
    ]
  }
];

export function getRunwayLabel(rwyId, dir) {
  const rwy = AIRPORT.runways[rwyId];
  if (!rwy) return '05L';
  return dir === '05' ? rwy.label05 : rwy.label23;
}

export function getRunwayDirectionSign(dir) {
  // '05' moves from -X toward +X (+1); '23' moves from +X toward -X (-1)
  return dir === '05' ? 1 : -1;
}

export function getRunwayHeading(dir) {
  // World heading in radians: 0 = +X, PI = -X
  return dir === '05' ? 0 : Math.PI;
}

/**
 * Generates flights dynamically for Sandbox mode.
 */
export function buildSandboxConfig(opts = {}) {
  const dir = opts.dir === '23' ? '23' : '05';
  const weather = WEATHER_PRESETS[opts.weather] ? opts.weather : 'DAY';
  const density = opts.density || 'MEDIUM'; // LOW | MEDIUM | HIGH
  const emergencies = opts.emergencies !== false;

  const count = density === 'LOW' ? 6 : density === 'HIGH' ? 10 : 8;
  const interval = density === 'LOW' ? 18 : density === 'HIGH' ? 10 : 13;

  const paxAirlines = ['CAL', 'EVA', 'SJX', 'TTW', 'ANA', 'JAL', 'CPA'];
  const cargoAirlines = ['CALF', 'EVAF', 'FDX'];
  const paxTypes = ['A321', 'B738', 'A359', 'B77W', 'B789'];
  const cargoTypes = ['B748F', 'B77F'];
  const cities = ['NRT 成田', 'HND 羽田', 'KIX 大阪', 'HKG 香港', 'SIN 新加坡', 'LAX 洛杉磯', 'SFO 舊金山', 'ICN 仁川', 'BKK 曼谷'];

  const usedGates = new Set();
  const flights = [];
  let t = 2;

  for (let i = 0; i < count; i++) {
    const kind = i % 2 === 0 ? 'ARR' : 'DEP';
    const isCargo = i === 2 || i === 6;
    const airlineKey = isCargo
      ? cargoAirlines[i % cargoAirlines.length]
      : paxAirlines[(i * 3 + Math.floor(Math.random() * 2)) % paxAirlines.length];
    const airline = AIRLINES[airlineKey];
    const type = isCargo
      ? cargoTypes[i % cargoTypes.length]
      : paxTypes[(i * 2 + Math.floor(Math.random() * 2)) % paxTypes.length];

    const candidateGates = AIRPORT.gates.filter(
      (g) => (isCargo ? g.kind === 'CARGO' : g.kind === 'PAX') && !usedGates.has(g.id)
    );
    const chosenGate =
      candidateGates.find((g) => g.side === airline.preferredSide) ||
      candidateGates[0] ||
      AIRPORT.gates[i % AIRPORT.gates.length];
    usedGates.add(chosenGate.id);

    const runway = isCargo ? 'N' : chosenGate.side === 'S' ? 'S' : 'N';
    const num = String(100 + Math.floor(Math.random() * 880));
    const city = cities[i % cities.length];

    const f = {
      delay: t,
      kind,
      airline: airlineKey,
      num,
      type,
      runway,
      gate: chosenGate.id,
      origin: kind === 'ARR' ? city : undefined,
      dest: kind === 'DEP' ? city : undefined
    };

    if (emergencies && kind === 'ARR' && i === 4) {
      f.emergency = 'MAYDAY';
    } else if (emergencies && kind === 'ARR' && i === 6) {
      f.emergency = 'LOW_FUEL';
      f.fuelSec = 115;
    }

    flights.push(f);
    t += interval;
  }

  const events = emergencies ? [{ time: 34, type: 'RUNWAY_FOD', runway: 'N', duration: 60 }] : [];

  return {
    id: 'sandbox',
    index: 0,
    title: '自由沙盒執勤',
    subtitle: `${dir === '05' ? '05L/05R' : '23L/23R'} · ${WEATHER_PRESETS[weather].nameZh}`,
    stars: density === 'HIGH' ? 5 : density === 'LOW' ? 2 : 3,
    dir,
    wind:
      dir === '05'
        ? { dirDeg: 50, speedKt: weather === 'STORM' ? 24 : 10, label: weather === 'STORM' ? '050° / 24 kt' : '050° / 10 kt' }
        : { dirDeg: 230, speedKt: weather === 'STORM' ? 24 : 12, label: weather === 'STORM' ? '230° / 24 kt' : '230° / 12 kt' },
    weather,
    tutorial: false,
    estMinutes: '3–5 分鐘',
    description: '自訂天氣、跑道方向與流量密度，自由操練桃園塔台一條龍空管！',
    events,
    flights
  };
}
