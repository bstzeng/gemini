/**
 * 深色賽博硬體拓撲互動繪製引擎（HTML5 Canvas High-DPI）
 * 支援：全程總覽 / 局部放大平滑運鏡、拖曳平移與縮放、浮動小地圖、
 * 不同物理介質視覺表現（差動走線 / 雙絞線 / 無線電波前 / 光纖雷射）、
 * 暫停時依然清楚辨識的方向箭頭與脈衝，以及點擊元件開啟對應微實驗室。
 */

const WORLD_W = 1400;
const WORLD_H = 520;

const COLORS = {
  bg: '#060a12',
  zoneBg: 'rgba(13, 21, 35, 0.72)',
  zoneBorder: 'rgba(56, 189, 248, 0.16)',
  nodeFill: '#0e1726',
  nodeBorder: 'rgba(148, 163, 184, 0.34)',
  textMain: '#e2e8f0',
  textSub: '#94a3b8',
  cyan: '#22d3ee',
  cyanGlow: 'rgba(34, 211, 238, 0.45)',
  amber: '#f59e0b',
  amberGlow: 'rgba(245, 158, 11, 0.48)',
  emerald: '#34d399',
  emeraldGlow: 'rgba(52, 211, 153, 0.42)',
  traceIdle: 'rgba(100, 116, 139, 0.34)',
};

export const NODES = {
  // Zone 1: 家用電腦與主機板
  screen: { id: 'screen', x: 96, y: 92, w: 120, h: 52, title: '電腦螢幕', sub: '瀏覽器 / 顯示', zone: 1, lab: 'split' },
  keyboard: { id: 'keyboard', x: 96, y: 422, w: 118, h: 48, title: '實體鍵盤', sub: 'Enter 按鍵', zone: 1, lab: 'probe' },
  usb: { id: 'usb', x: 242, y: 422, w: 114, h: 48, title: 'USB 控制器', sub: 'PCH · xHCI', zone: 1, lab: 'probe' },
  cpu: { id: 'cpu', x: 110, y: 246, w: 112, h: 66, title: 'CPU', sub: 'x86 核心 / TLS', zone: 1, lab: 'probe' },
  ram: { id: 'ram', x: 256, y: 158, w: 112, h: 56, title: 'DDR5 RAM', sub: '主記憶體 / 緩衝', zone: 1, lab: 'probe' },
  eth_nic: { id: 'eth_nic', x: 268, y: 274, w: 112, h: 48, title: '乙太網卡 MAC', sub: 'PCIe · DMA', zone: 1, lab: 'probe' },
  wifi_nic: { id: 'wifi_nic', x: 268, y: 344, w: 112, h: 48, title: '無線網卡 WLAN', sub: 'PCIe · DMA', zone: 1, lab: 'probe' },

  // Zone 2: 有線與 Wi-Fi 介質轉換與家用整合路由器
  eth_phy: { id: 'eth_phy', x: 432, y: 156, w: 122, h: 54, title: 'PHY ＋ 變壓器', sub: 'PAM-5 隔離耦合', zone: 2, lab: 'probe' },
  rj45: { id: 'rj45', x: 544, y: 156, w: 72, h: 44, title: 'RJ45', sub: '雙絞線埠', zone: 2, lab: 'probe' },
  wifi_rf: { id: 'wifi_rf', x: 444, y: 376, w: 126, h: 54, title: 'RF 射頻 ＋ 天線', sub: '5 GHz OFDM', zone: 2, lab: 'probe' },
  home_ap: { id: 'home_ap', x: 642, y: 356, w: 108, h: 48, title: '基地台 (AP)', sub: '無線電波收發', zone: 2, lab: 'packet' },
  home_router: { id: 'home_router', x: 642, y: 214, w: 116, h: 66, title: '家用路由器', sub: '交換 / NAT / 查表', zone: 2, lab: 'packet' },

  // Zone 3: FTTH 光纖到府與 ISP 骨幹
  ont: { id: 'ont', x: 786, y: 214, w: 96, h: 58, title: '光纖終端 ONT', sub: '電 ⇄ 光轉換', zone: 3, lab: 'packet' },
  isp_access: { id: 'isp_access', x: 896, y: 214, w: 96, h: 58, title: '電信商接取', sub: 'OLT / BRAS', zone: 3, lab: 'packet' },
  isp_backbone: { id: 'isp_backbone', x: 966, y: 116, w: 108, h: 52, title: '去程骨幹路由', sub: 'BGP 核心光纖', zone: 3, lab: 'packet' },
  isp_return: { id: 'isp_return', x: 938, y: 392, w: 124, h: 52, title: '示例回程骨幹', sub: '註：實際可非對稱', zone: 3, lab: 'packet' },

  // Zone 4 & 5: 資料中心與多 GPU 推論集群
  dc_edge: { id: 'dc_edge', x: 1094, y: 186, w: 102, h: 54, title: '資料中心入口', sub: 'Edge / LB', zone: 4, lab: 'packet' },
  dc_nic: { id: 'dc_nic', x: 1094, y: 286, w: 102, h: 50, title: '100GbE 網卡', sub: '光轉電收包', zone: 4, lab: 'gpu' },
  dc_host: { id: 'dc_host', x: 1222, y: 122, w: 122, h: 56, title: 'API 端點 / RAM', sub: 'TLS 解密還原明文', zone: 4, lab: 'gpu' },
  tokenizer: { id: 'tokenizer', x: 1222, y: 212, w: 122, h: 48, title: '分詞器 Tokenizer', sub: 'BPE 文字→Token', zone: 4, lab: 'gpu' },
  gpu0: { id: 'gpu0', x: 1168, y: 374, w: 106, h: 64, title: 'GPU 0', sub: 'HBM + 部分和', zone: 4, lab: 'gpu' },
  gpu1: { id: 'gpu1', x: 1304, y: 374, w: 106, h: 64, title: 'GPU 1', sub: 'HBM + 部分和', zone: 4, lab: 'gpu' },
};

/**
 * 連線定義：明確區分介質類型（diff_pcb / twisted / wireless / fiber / nvlink）與方向
 */
export const EDGES = {
  // Stage 1: Motherboard
  kbd_usb: { from: 'keyboard', to: 'usb', kind: 'diff_pcb', dir: 'request', label: 'USB D+/D-' },
  usb_cpu: { from: 'usb', to: 'cpu', kind: 'diff_pcb', dir: 'request', label: 'DMI 中斷' },
  ram_cpu: { from: 'ram', to: 'cpu', kind: 'diff_pcb', dir: 'request', label: 'DDR5 差動' },
  cpu_screen: { from: 'cpu', to: 'screen', kind: 'diff_pcb', dir: 'response', label: '顯示繪製' },
  ram_eth_dma: { from: 'ram', to: 'eth_nic', kind: 'diff_pcb', dir: 'request', label: 'PCIe DMA' },
  ram_wifi_dma: { from: 'ram', to: 'wifi_nic', kind: 'diff_pcb', dir: 'request', label: 'PCIe DMA' },

  // Stage 2: Wired & Wi-Fi divergence -> Home Router convergence
  eth_nic_phy: { from: 'eth_nic', to: 'eth_phy', kind: 'diff_pcb', dir: 'request', label: 'MII/RGMII', modeOnly: 'wired' },
  eth_phy_rj45: { from: 'eth_phy', to: 'rj45', kind: 'diff_pcb', dir: 'request', label: '隔離變壓', modeOnly: 'wired' },
  cat6_up: { from: 'rj45', to: 'home_router', kind: 'twisted', dir: 'request', label: 'Cat6 雙絞線', modeOnly: 'wired' },
  cat6_down: { from: 'home_router', to: 'rj45', kind: 'twisted', dir: 'response', label: 'Cat6 回傳', modeOnly: 'wired' },
  eth_dma_down: { from: 'eth_nic', to: 'ram', kind: 'diff_pcb', dir: 'response', label: 'DMA 寫入 RAM', modeOnly: 'wired' },

  wifi_nic_rf: { from: 'wifi_nic', to: 'wifi_rf', kind: 'diff_pcb', dir: 'request', label: '基頻→RF', modeOnly: 'wifi' },
  wifi_air_up: { from: 'wifi_rf', to: 'home_ap', kind: 'wireless', dir: 'request', label: '5GHz 電磁波', modeOnly: 'wifi' },
  ap_to_router: { from: 'home_ap', to: 'home_router', kind: 'diff_pcb', dir: 'request', label: '內部匯合', modeOnly: 'wifi' },
  wifi_air_down: { from: 'home_ap', to: 'wifi_rf', kind: 'wireless', dir: 'response', label: '5GHz 回傳波', modeOnly: 'wifi' },
  wifi_dma_down: { from: 'wifi_nic', to: 'ram', kind: 'diff_pcb', dir: 'response', label: 'DMA 寫入 RAM', modeOnly: 'wifi' },

  // Stage 3: FTTH & WAN
  router_ont: { from: 'home_router', to: 'ont', kind: 'twisted', dir: 'request', label: 'WAN 銅線' },
  ont_isp: { from: 'ont', to: 'isp_access', kind: 'fiber', dir: 'request', label: '1310nm 光纖' },
  isp_to_backbone: { from: 'isp_access', to: 'isp_backbone', kind: 'fiber', dir: 'request', label: '上行骨幹' },
  backbone_to_dc: { from: 'isp_backbone', to: 'dc_edge', kind: 'fiber', dir: 'request', label: 'DWDM 光纖' },

  // Stage 4: Data Center & Dual GPU
  edge_to_nic: { from: 'dc_edge', to: 'dc_nic', kind: 'fiber', dir: 'request', label: '機房光纖' },
  nic_to_host: { from: 'dc_nic', to: 'dc_host', kind: 'diff_pcb', dir: 'request', label: 'PCIe 收包' },
  host_to_tok: { from: 'dc_host', to: 'tokenizer', kind: 'diff_pcb', dir: 'compute', label: '明文送分詞' },
  tok_to_gpu: { from: 'tokenizer', to: 'gpu0', kind: 'diff_pcb', dir: 'compute', label: 'Token IDs' },
  gpu_nvlink: { from: 'gpu0', to: 'gpu1', kind: 'nvlink', dir: 'compute', label: 'NVLink All-Reduce' },
  gpu_to_host_resp: { from: 'gpu1', to: 'dc_host', kind: 'diff_pcb', dir: 'response', label: '首字回傳' },

  // Stage 5: Asymmetric Return Stream
  resp_dc_out: { from: 'dc_host', to: 'dc_edge', kind: 'fiber', dir: 'response', label: 'SSE 加密送出' },
  resp_backbone_return: { from: 'dc_edge', to: 'isp_return', kind: 'fiber', dir: 'response', label: '示例回程骨幹' },
  resp_isp_ont: { from: 'isp_return', to: 'ont', kind: 'fiber', dir: 'response', label: '1490nm 下行光纖' },
  resp_ont_router: { from: 'ont', to: 'home_router', kind: 'twisted', dir: 'response', label: '光轉電→路由' },
};

export class TopologyRenderer {
  constructor(canvas, { onOpenLab, onSelectZone } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onOpenLab = onOpenLab || (() => {});
    this.onSelectZone = onSelectZone || (() => {});

    // Camera viewport in world space
    this.cam = { x: 0, y: 0, w: WORLD_W, h: WORLD_H };
    this.targetCam = { x: 0, y: 0, w: WORLD_W, h: WORLD_H };

    this.mode = 'wired';
    this.currentStep = null;
    this.stepLocalProgress = 0; // 0..1 within current step
    this.isPlaying = false;
    this.hoveredHit = null;
    this.clockSec = 0;

    // Interactive click targets updated every frame
    this.interactiveSpots = [
      { id: 'spot-probe', x: 306, y: 218, r: 22, label: '探點 A/B', lab: 'probe', color: COLORS.cyan },
      { id: 'spot-packet', x: 716, y: 158, r: 22, label: '檢視 IP 封包', lab: 'packet', color: COLORS.cyan },
      { id: 'spot-gpu', x: 1236, y: 448, r: 24, label: '拆解矩陣', lab: 'gpu', color: COLORS.emerald },
    ];

    this.dragging = false;
    this.dragStart = null;
    this.camAtDrag = null;
    this.minimapRect = null;

    this._bindInteractions();
    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, rect.width);
    this.viewH = Math.max(280, rect.height);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setMode(mode) {
    this.mode = mode;
  }

  setState({ step, stepProgress, isPlaying }) {
    this.currentStep = step;
    this.stepLocalProgress = stepProgress;
    this.isPlaying = isPlaying;
  }

  focusOverview() {
    this.targetCam = { x: 0, y: 0, w: WORLD_W, h: WORLD_H };
  }

  focusBox(box) {
    this.targetCam = { x: box.x, y: box.y, w: box.w, h: box.h };
  }

  zoomBy(factor, anchorScreenX = this.viewW / 2, anchorScreenY = this.viewH / 2) {
    const worldPt = this.screenToWorld(anchorScreenX, anchorScreenY);
    const nextW = Math.max(300, Math.min(WORLD_W, this.targetCam.w * factor));
    const nextH = nextW * (WORLD_H / WORLD_W);
    const rx = (worldPt.x - this.targetCam.x) / this.targetCam.w;
    const ry = (worldPt.y - this.targetCam.y) / this.targetCam.h;
    this.targetCam = this._clampCam({
      x: worldPt.x - rx * nextW,
      y: worldPt.y - ry * nextH,
      w: nextW,
      h: nextH,
    });
  }

  _clampCam(c) {
    const w = Math.max(280, Math.min(WORLD_W, c.w));
    const h = Math.max(200, Math.min(WORLD_H, c.h));
    const x = Math.max(-40, Math.min(WORLD_W - w + 40, c.x));
    const y = Math.max(-30, Math.min(WORLD_H - h + 30, c.y));
    return { x, y, w, h };
  }

  _getTransform() {
    const scaleX = this.viewW / this.cam.w;
    const scaleY = this.viewH / this.cam.h;
    const scale = Math.min(scaleX, scaleY);
    const drawW = this.cam.w * scale;
    const drawH = this.cam.h * scale;
    const offsetX = (this.viewW - drawW) / 2 - this.cam.x * scale;
    const offsetY = (this.viewH - drawH) / 2 - this.cam.y * scale;
    return { scale, offsetX, offsetY };
  }

  worldToScreen(wx, wy) {
    const { scale, offsetX, offsetY } = this._getTransform();
    return { x: wx * scale + offsetX, y: wy * scale + offsetY };
  }

  screenToWorld(sx, sy) {
    const { scale, offsetX, offsetY } = this._getTransform();
    return { x: (sx - offsetX) / scale, y: (sy - offsetY) / scale };
  }

  _bindInteractions() {
    const el = this.canvas;
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = e.deltaY > 0 ? 1.15 : 0.87;
      this.zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
    }, { passive: false });

    el.addEventListener('pointerdown', (e) => {
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Minimap click jumps viewport immediately
      if (this.minimapRect && this._inRect(sx, sy, this.minimapRect)) {
        const mr = this.minimapRect;
        const wx = ((sx - mr.x) / mr.w) * WORLD_W;
        const wy = ((sy - mr.y) / mr.h) * WORLD_H;
        this.targetCam = this._clampCam({
          x: wx - this.targetCam.w / 2,
          y: wy - this.targetCam.h / 2,
          w: this.targetCam.w,
          h: this.targetCam.h,
        });
        return;
      }

      this.dragging = true;
      this.dragMoved = false;
      this.dragStart = { x: sx, y: sy };
      this.camAtDrag = { ...this.targetCam };
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (this.dragging && this.dragStart) {
        const dx = sx - this.dragStart.x;
        const dy = sy - this.dragStart.y;
        if (Math.hypot(dx, dy) > 5) this.dragMoved = true;
        const { scale } = this._getTransform();
        this.targetCam = this._clampCam({
          ...this.camAtDrag,
          x: this.camAtDrag.x - dx / scale,
          y: this.camAtDrag.y - dy / scale,
        });
        return;
      }

      const wpt = this.screenToWorld(sx, sy);
      const hit = this._hitTest(wpt.x, wpt.y);
      this.hoveredHit = hit;
      el.style.cursor = hit ? 'pointer' : (this.cam.w < WORLD_W - 20 ? 'grab' : 'default');
    });

    el.addEventListener('pointerup', (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.dragMoved) return;

      const rect = el.getBoundingClientRect();
      const wpt = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const hit = this._hitTest(wpt.x, wpt.y);
      if (hit && hit.lab) {
        this.onOpenLab(hit.lab, hit.id);
      }
    });
  }

  _inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  _hitTest(wx, wy) {
    for (const sp of this.interactiveSpots) {
      if (Math.hypot(wx - sp.x, wy - sp.y) <= sp.r + 14) {
        return sp;
      }
    }
    for (const node of Object.values(NODES)) {
      if (
        wx >= node.x - node.w / 2 &&
        wx <= node.x + node.w / 2 &&
        wy >= node.y - node.h / 2 &&
        wy <= node.y + node.h / 2
      ) {
        return node;
      }
    }
    return null;
  }

  render(dt) {
    this.clockSec += dt;

    // Smooth camera easing
    const k = Math.min(1, dt * 8.5);
    this.cam.x += (this.targetCam.x - this.cam.x) * k;
    this.cam.y += (this.targetCam.y - this.cam.y) * k;
    this.cam.w += (this.targetCam.w - this.cam.w) * k;
    this.cam.h += (this.targetCam.h - this.cam.h) * k;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const { scale, offsetX, offsetY } = this._getTransform();
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    this._drawZones(ctx);
    this._drawEdges(ctx);
    this._drawNodes(ctx);
    this._drawInteractiveBadges(ctx);
    ctx.restore();

    // Draw Minimap when zoomed in (local magnification mode)
    const isZoomed = this.cam.w < WORLD_W * 0.88;
    if (isZoomed) {
      this._drawMinimap(ctx);
    } else {
      this.minimapRect = null;
    }
  }

  _drawZones(ctx) {
    const zones = [
      { x: 24, y: 24, w: 344, h: 468, title: '① 家用電腦與主機板', sub: '示例：x86 桌機（CPU直連RAM/PCIe・PCH管USB）', accent: '#22d3ee' },
      { x: 382, y: 24, w: 340, h: 468, title: '② 有線 / Wi-Fi 自由切換與匯合', sub: '上路：1000BASE-T 雙絞線｜下路：Wi-Fi 6 無線電波', accent: '#38bdf8' },
      { x: 736, y: 24, w: 292, h: 468, title: '③ 家用路由 ➔ FTTH 光纖 ➔ ISP', sub: 'HTTPS (HTTP/2 + TLS 1.3 已連線)', accent: '#60a5fa' },
      { x: 1042, y: 24, w: 334, h: 468, title: '④ 資料中心與多 GPU 推論集群', sub: 'Prefill (KV Cache) → Decode → 串流回傳', accent: '#34d399' },
    ];

    zones.forEach((z) => {
      ctx.fillStyle = COLORS.zoneBg;
      this._roundRect(ctx, z.x, z.y, z.w, z.h, 12);
      ctx.fill();

      ctx.strokeStyle = COLORS.zoneBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Subtle PCB corner pads inside Zone 1
      if (z.x < 100) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
        [[z.x + 12, z.y + 12], [z.x + z.w - 12, z.y + 12], [z.x + 12, z.y + z.h - 12], [z.x + z.w - 12, z.y + z.h - 12]].forEach(([px, py]) => {
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.fillStyle = z.accent;
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText(z.title, z.x + 14, z.y + 22);

      ctx.fillStyle = COLORS.textSub;
      ctx.font = '10.5px "Noto Sans TC", monospace';
      ctx.fillText(z.sub, z.x + 14, z.y + 39);
    });

    // Home Integrated AP + Router Enclosure Box (clearly shows both functions inside one home device!)
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.3;
    ctx.fillStyle = 'rgba(14, 30, 50, 0.45)';
    this._roundRect(ctx, 578, 168, 132, 224, 10);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('家用整合設備', 644, 184);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9.5px "Noto Sans TC", sans-serif';
    ctx.fillText('（基地台＋路由器合一）', 644, 386);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  _drawEdges(ctx) {
    const activeEdges = new Set(this.currentStep?.activeEdges || []);

    Object.entries(EDGES).forEach(([id, edge]) => {
      const a = NODES[edge.from];
      const b = NODES[edge.to];
      if (!a || !b) return;

      const isActive = activeEdges.has(id);
      const isDimmedByMode = edge.modeOnly && edge.modeOnly !== this.mode;
      const strokeColor = edge.dir === 'response'
        ? COLORS.amber
        : edge.dir === 'compute'
          ? COLORS.emerald
          : COLORS.cyan;

      const pts = this._computeEdgePoints(id, a, b);

      ctx.save();
      ctx.globalAlpha = isDimmedByMode ? 0.16 : isActive ? 1.0 : 0.45;

      // Render medium-specific trace geometry
      if (edge.kind === 'diff_pcb') {
        this._drawDifferentialTrace(ctx, pts, isActive ? strokeColor : COLORS.traceIdle, isActive);
      } else if (edge.kind === 'twisted') {
        this._drawTwistedPair(ctx, pts, isActive ? strokeColor : COLORS.traceIdle, isActive);
      } else if (edge.kind === 'wireless') {
        this._drawWirelessWave(ctx, pts, isActive ? strokeColor : COLORS.traceIdle, isActive);
      } else if (edge.kind === 'fiber') {
        this._drawFiberBeam(ctx, pts, isActive ? strokeColor : COLORS.traceIdle, isActive, edge.dir === 'response');
      } else if (edge.kind === 'nvlink') {
        this._drawNvlinkBus(ctx, pts, isActive ? strokeColor : COLORS.traceIdle, isActive);
      }

      // Always draw static directional chevron in middle so direction is crystal clear even when paused!
      const mid = this._samplePath(pts, 0.5);
      this._drawArrowHead(ctx, mid.x, mid.y, mid.angle, isActive ? strokeColor : '#64748b', isActive ? 7.5 : 5.5);

      // Edge label (keep clean and readable)
      if (!isDimmedByMode && (isActive || this.cam.w < 750 || ['cat6_up', 'wifi_air_up', 'ont_isp', 'resp_backbone_return', 'gpu_nvlink'].includes(id))) {
        ctx.fillStyle = isActive ? '#f8fafc' : '#94a3b8';
        ctx.font = `${isActive ? '600 ' : ''}10px "Noto Sans TC", monospace`;
        ctx.textAlign = 'center';
        const ly = id === 'gpu_nvlink' ? mid.y - 42 : mid.y - 10;
        ctx.fillText(edge.label, mid.x, ly);
        ctx.textAlign = 'left';
      }

      // Moving / Frozen Directional Signal Pulse when Active!
      if (isActive && !isDimmedByMode) {
        const pulseCount = edge.kind === 'nvlink' ? 2 : 2;
        for (let i = 0; i < pulseCount; i++) {
          const rawT = (this.stepLocalProgress * 1.35 + i * 0.5) % 1;
          const t = edge.kind === 'nvlink' && i === 1 ? 1 - rawT : rawT;
          const pt = this._samplePath(pts, t);
          const ang = edge.kind === 'nvlink' && i === 1 ? pt.angle + Math.PI : pt.angle;

          // Comet halo
          const grad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 14);
          grad.addColorStop(0, strokeColor);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2);
          ctx.fill();

          // Crisp white-core directional pulse head (remains unmistakably directional even when paused!)
          this._drawArrowHead(ctx, pt.x, pt.y, ang, '#ffffff', 6.5);
        }
      }

      ctx.restore();
    });
  }

  _computeEdgePoints(id, a, b) {
    // Custom clean routed curves for specific return or cross-zone links to prevent overlap
    if (id === 'resp_backbone_return') {
      return [{ x: a.x - 10, y: a.y + 24 }, { x: 1030, y: 345 }, { x: b.x + 20, y: b.y }];
    }
    if (id === 'resp_isp_ont') {
      return [{ x: a.x - 40, y: a.y }, { x: 830, y: 372 }, { x: b.x, y: b.y + 26 }];
    }
    if (id === 'cat6_down') {
      return [{ x: a.x - 42, y: a.y + 10 }, { x: 590, y: 205 }, { x: b.x + 28, y: b.y + 12 }];
    }
    if (id === 'wifi_air_down') {
      return [{ x: a.x - 42, y: a.y + 16 }, { x: 545, y: 416 }, { x: b.x + 48, y: b.y + 14 }];
    }
    if (id === 'gpu_to_host_resp') {
      return [{ x: a.x + 12, y: a.y - 30 }, { x: 1344, y: 240 }, { x: b.x + 46, y: b.y + 14 }];
    }
    if (id === 'resp_dc_out') {
      return [{ x: a.x - 56, y: a.y + 14 }, { x: 1142, y: 122 }, { x: b.x + 14, y: b.y - 24 }];
    }
    return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  }

  _samplePath(pts, t) {
    if (pts.length === 2) {
      const x = pts[0].x + (pts[1].x - pts[0].x) * t;
      const y = pts[0].y + (pts[1].y - pts[0].y) * t;
      const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      return { x, y, angle };
    }
    // Quadratic Bezier for 3 points
    const [p0, p1, p2] = pts;
    const u = 1 - t;
    const x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x;
    const y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
    const dx = 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const dy = 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    return { x, y, angle: Math.atan2(dy, dx) };
  }

  _strokePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) ctx.lineTo(pts[1].x, pts[1].y);
    else ctx.quadraticCurveTo(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
    ctx.stroke();
  }

  _drawDifferentialTrace(ctx, pts, color, active) {
    // Draw paired parallel PCB differential lines (D+ / D-)
    const p0 = pts[0];
    const pLast = pts[pts.length - 1];
    const ang = Math.atan2(pLast.y - p0.y, pLast.x - p0.x);
    const nx = -Math.sin(ang) * 2.2;
    const ny = Math.cos(ang) * 2.2;

    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 2.1 : 1.3;
    if (active) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
    }
    [-1, 1].forEach((s) => {
      const shifted = pts.map((p) => ({ x: p.x + nx * s, y: p.y + ny * s }));
      this._strokePath(ctx, shifted);
    });
    ctx.shadowBlur = 0;
  }

  _drawTwistedPair(ctx, pts, color, active) {
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 2.4 : 1.5;
    if (active) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
    }
    const steps = 28;
    [-1, 1].forEach((phase) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = this._samplePath(pts, t);
        const amp = Math.sin(t * Math.PI * 6) * 4.2 * phase;
        const px = pt.x - Math.sin(pt.angle) * amp;
        const py = pt.y + Math.cos(pt.angle) * amp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
  }

  _drawWirelessWave(ctx, pts, color, active) {
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 2.0 : 1.2;
    ctx.setLineDash([4, 4]);
    this._strokePath(ctx, pts);
    ctx.setLineDash([]);

    // Concentric electromagnetic wavefront arcs along wireless path
    const waveCount = 4;
    for (let i = 0; i < waveCount; i++) {
      const t = active ? ((this.stepLocalProgress * 1.2 + i / waveCount) % 1) : (0.2 + i * 0.2);
      const pt = this._samplePath(pts, t);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 10 + i * 2.5, pt.angle - 0.72, pt.angle + 0.72);
      ctx.stroke();
    }
  }

  _drawFiberBeam(ctx, pts, color, active, isDashedReturn) {
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 3.4 : 1.8;
    if (isDashedReturn) ctx.setLineDash([8, 5]);
    if (active) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
    }
    this._strokePath(ctx, pts);
    ctx.setLineDash([]);
    if (active) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.shadowBlur = 0;
      this._strokePath(ctx, pts);
    }
    ctx.shadowBlur = 0;
  }

  _drawNvlinkBus(ctx, pts, color, active) {
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 3.5 : 2.0;
    if (active) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
    }
    [-4, 0, 4].forEach((dy) => {
      const shifted = pts.map((p) => ({ x: p.x, y: p.y + dy }));
      this._strokePath(ctx, shifted);
    });
    ctx.shadowBlur = 0;
  }

  _drawArrowHead(ctx, x, y, angle, color, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.75, -size * 0.65);
    ctx.lineTo(-size * 0.35, 0);
    ctx.lineTo(-size * 0.75, size * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawNodes(ctx) {
    const activeNodes = new Set(this.currentStep?.activeNodes || []);
    const dir = this.currentStep?.direction || 'request';

    Object.values(NODES).forEach((n) => {
      const isActive = activeNodes.has(n.id);
      const isHovered = this.hoveredHit?.id === n.id;

      // Dim inactive LAN branch slightly for clarity
      const isWiredOnly = ['eth_phy', 'rj45'].includes(n.id);
      const isWifiOnly = ['wifi_rf', 'home_ap'].includes(n.id);
      const dimmed = (isWiredOnly && this.mode !== 'wired') || (isWifiOnly && this.mode !== 'wifi');

      const accent = dir === 'response' || (dir === 'parallel' && n.zone <= 2)
        ? COLORS.amber
        : dir === 'compute' || n.id.startsWith('gpu')
          ? COLORS.emerald
          : COLORS.cyan;

      ctx.save();
      ctx.globalAlpha = dimmed ? 0.28 : 1;

      const x = n.x - n.w / 2;
      const y = n.y - n.h / 2;

      if (isActive) {
        ctx.shadowColor = accent;
        ctx.shadowBlur = 16;
      }

      ctx.fillStyle = isActive ? '#122238' : COLORS.nodeFill;
      this._roundRect(ctx, x, y, n.w, n.h, 8);
      ctx.fill();

      ctx.strokeStyle = isActive ? accent : isHovered ? '#e2e8f0' : COLORS.nodeBorder;
      ctx.lineWidth = isActive ? 2.1 : 1.1;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Top status LED dot
      ctx.fillStyle = isActive ? accent : 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.arc(x + 10, y + 11, 3, 0, Math.PI * 2);
      ctx.fill();

      // Node labels
      ctx.fillStyle = isActive ? '#ffffff' : COLORS.textMain;
      ctx.font = '600 11.5px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(n.title, n.x + 2, n.y - 2);

      ctx.fillStyle = isActive ? accent : COLORS.textSub;
      ctx.font = '9.5px "JetBrains Mono", "Noto Sans TC", sans-serif';
      ctx.fillText(n.sub, n.x, n.y + 14);
      ctx.textAlign = 'left';

      ctx.restore();
    });
  }

  _drawInteractiveBadges(ctx) {
    const pulse = 0.5 + 0.5 * Math.sin(this.clockSec * 3.8);
    this.interactiveSpots.forEach((sp) => {
      const hovered = this.hoveredHit?.id === sp.id;
      ctx.save();

      ctx.strokeStyle = sp.color;
      ctx.lineWidth = hovered ? 2.2 : 1.4;
      ctx.globalAlpha = 0.35 + pulse * 0.45;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 13 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.96;
      ctx.fillStyle = '#091322';
      this._roundRect(ctx, sp.x - 42, sp.y - 11, 84, 22, 11);
      ctx.fill();
      ctx.strokeStyle = hovered ? '#ffffff' : sp.color;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = hovered ? '#ffffff' : sp.color;
      ctx.font = '600 10px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🔍 ${sp.label}`, sp.x, sp.y + 3.5);
      ctx.textAlign = 'left';

      ctx.restore();
    });
  }

  _drawMinimap(ctx) {
    const mw = Math.min(220, this.viewW * 0.28);
    const mh = mw * (WORLD_H / WORLD_W);
    const mx = this.viewW - mw - 14;
    const my = this.viewH - mh - 14;
    this.minimapRect = { x: mx, y: my, w: mw, h: mh };

    ctx.save();
    ctx.fillStyle = 'rgba(6, 11, 20, 0.92)';
    this._roundRect(ctx, mx - 6, my - 20, mw + 12, mh + 26, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 9.5px "Noto Sans TC", monospace';
    ctx.fillText('小地圖 · 點擊跳轉視角', mx, my - 6);

    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    // Mini nodes
    const activeNodes = new Set(this.currentStep?.activeNodes || []);
    Object.values(NODES).forEach((n) => {
      ctx.fillStyle = activeNodes.has(n.id)
        ? (this.currentStep?.direction === 'response' ? COLORS.amber : COLORS.cyan)
        : 'rgba(148, 163, 184, 0.38)';
      ctx.fillRect(mx + (n.x - n.w / 2) * sx, my + (n.y - n.h / 2) * sy, Math.max(4, n.w * sx), Math.max(3, n.h * sy));
    });

    // Current viewport highlight box
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
    const vx = mx + Math.max(0, this.cam.x) * sx;
    const vy = my + Math.max(0, this.cam.y) * sy;
    const vw = Math.min(mw, this.cam.w * sx);
    const vh = Math.min(mh, this.cam.h * sy);
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeRect(vx, vy, vw, vh);

    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
