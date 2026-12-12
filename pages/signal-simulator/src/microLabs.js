import {
  MATRIX_EXAMPLE,
  RESPONSE_SEGMENTS,
  computeMatrixCell,
  getRouterHopSpecs,
  tokenizePromptIllustrative,
} from './simulationModel.js';

/**
 * 實驗室 1：主機板差動走線探點 A/B 波形比較器（奈秒尺度）
 * 假設 FR-4 走線電磁波傳播速度 v = 15 cm/ns，預設走線長 15 cm → 延遲 1.00 ns。
 */
export class ProbeLab {
  constructor(rootEl) {
    this.root = rootEl;
    this.traceLengthCm = 15; // 3..30 cm
    this.velocityCmPerNs = 15; // 假設 FR-4 基板傳播速率
    this.cursorNs = 1.6; // 共用時間軸游標 (0.0..3.6 ns)
    this.edgeStartNs = 0.6; // 訊號上升緣於 0.60 ns 抵達探點 A
    this._renderShell();
    this._drawScope();
  }

  _renderShell() {
    this.root.innerHTML = `
      <div class="lab-grid-two">
        <div class="lab-card">
          <div class="lab-card-head">
            <div>
              <h3>主機板差動走線探點 A / B（共用奈秒時間軸）</h3>
              <p class="lab-note">假設 FR-4 主機板電磁波傳播速度 <strong>15 cm/ns</strong>（約光速 50%）；主動畫暫停時仍可逐格量測延遲。</p>
            </div>
            <div class="probe-badge-group">
              <span class="badge-cyan">探點 A：0 cm</span>
              <span class="badge-amber" id="probeBLabel">探點 B：15 cm</span>
            </div>
          </div>

          <div class="probe-controls">
            <label class="ctrl-inline">
              <span>A → B 走線距離</span>
              <input id="probeLengthSlider" type="range" min="3" max="30" step="1.5" value="15" />
              <strong id="probeLengthVal" class="mono">15.0 cm</strong>
            </label>
            <label class="ctrl-inline">
              <span>逐格比較游標</span>
              <button id="probeStepBack" type="button" class="mini-btn">-0.1 ns</button>
              <input id="probeCursorSlider" type="range" min="0" max="3.6" step="0.1" value="1.6" />
              <button id="probeStepFwd" type="button" class="mini-btn">+0.1 ns</button>
              <strong id="probeCursorVal" class="mono">1.60 ns</strong>
            </label>
          </div>

          <div class="scope-wrap">
            <canvas id="probeScopeCanvas" height="210" aria-label="探點 A 與探點 B 差動電壓波形對照"></canvas>
          </div>

          <div class="probe-readouts">
            <div class="readout-box">
              <span>探點 A 上升緣抵達</span>
              <strong id="probeATime" class="mono cyan">0.60 ns</strong>
            </div>
            <div class="readout-box">
              <span>探點 B 上升緣抵達</span>
              <strong id="probeBTime" class="mono amber">1.60 ns</strong>
            </div>
            <div class="readout-box highlight">
              <span>量測傳播延遲 Δt = L ÷ v</span>
              <strong id="probeDeltaVal" class="mono">1.00 ns</strong>
            </div>
          </div>
        </div>

        <div class="lab-card physics-card">
          <h3>物理觀念：電子漂移 vs 電磁訊號傳播</h3>
          <div class="physics-compare">
            <div class="phys-item">
              <div class="phys-tag amber">局部電荷（自由電子）漂移</div>
              <div class="phys-speed mono">約 0.1 mm / 秒（極慢）</div>
              <p>銅走線中的自由電子就像擠滿走道的人群，受電場推動時只在原地附近極緩慢漂移與碰撞，不會瞬間從 CPU 衝到網卡。</p>
            </div>
            <div class="phys-item">
              <div class="phys-tag cyan">電磁場波前（訊號變化）傳播</div>
              <div class="phys-speed mono">約 15 cm / 奈秒（≈ 1.5 × 10⁸ m/s）</div>
              <p>真正承載 0 與 1 資訊的是電壓變化建立的<strong>電磁場波前</strong>，如同球場波浪舞或骨牌接力：前一處電壓一變，鄰近電場以近半光速向探點 B 推進。</p>
            </div>
          </div>
          <div class="phys-formula">
            <strong>為什麼用「差動走線（D+ / D-）」？</strong>
            <p>高速匯流排（USB、PCIe、乙太網路）會成對佈線並送出等幅反相的電壓（一條升、一條降），接收端只看兩線<strong>電壓差 (V+ − V−)</strong>，能大幅抵銷外界電磁雜訊。</p>
          </div>
        </div>
      </div>
    `;

    this.canvas = this.root.querySelector('#probeScopeCanvas');
    this.ctx = this.canvas.getContext('2d');

    const lenSlider = this.root.querySelector('#probeLengthSlider');
    const curSlider = this.root.querySelector('#probeCursorSlider');

    lenSlider.addEventListener('input', () => {
      this.traceLengthCm = parseFloat(lenSlider.value);
      this._updateReadouts();
      this._drawScope();
    });

    curSlider.addEventListener('input', () => {
      this.cursorNs = parseFloat(curSlider.value);
      this._updateReadouts();
      this._drawScope();
    });

    this.root.querySelector('#probeStepBack').addEventListener('click', () => {
      this.cursorNs = Math.max(0, +(this.cursorNs - 0.1).toFixed(2));
      curSlider.value = this.cursorNs;
      this._updateReadouts();
      this._drawScope();
    });

    this.root.querySelector('#probeStepFwd').addEventListener('click', () => {
      this.cursorNs = Math.min(3.6, +(this.cursorNs + 0.1).toFixed(2));
      curSlider.value = this.cursorNs;
      this._updateReadouts();
      this._drawScope();
    });

    this._updateReadouts();
  }

  getDeltaNs() {
    return this.traceLengthCm / this.velocityCmPerNs;
  }

  _updateReadouts() {
    const dt = this.getDeltaNs();
    const tA = this.edgeStartNs;
    const tB = tA + dt;
    this.root.querySelector('#probeLengthVal').textContent = `${this.traceLengthCm.toFixed(1)} cm`;
    this.root.querySelector('#probeBLabel').textContent = `探點 B：${this.traceLengthCm.toFixed(1)} cm`;
    this.root.querySelector('#probeCursorVal').textContent = `${this.cursorNs.toFixed(2)} ns`;
    this.root.querySelector('#probeATime').textContent = `${tA.toFixed(2)} ns`;
    this.root.querySelector('#probeBTime').textContent = `${tB.toFixed(2)} ns`;
    this.root.querySelector('#probeDeltaVal').textContent = `${dt.toFixed(2)} ns`;
  }

  resize() {
    this._drawScope();
  }

  _waveAt(tNs, arrivalNs) {
    // Smooth rising pulse (0 -> 1 -> 0 -> 1) representing differential digital transition
    const u = tNs - arrivalNs;
    const step = (x, edge) => 1 / (1 + Math.exp(-(x - edge) * 28));
    return step(u, 0) - step(u, 0.75) + step(u, 1.35) - step(u, 2.05);
  }

  _drawScope() {
    const parentW = this.canvas.parentElement?.clientWidth || 520;
    const w = Math.max(280, parentW - 2);
    const h = 210;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#070d18';
    ctx.fillRect(0, 0, w, h);

    const padL = 56;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const maxNs = 3.6;
    const xOf = (ns) => padL + (ns / maxNs) * plotW;

    // Shared nanosecond grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#64748b';
    for (let ns = 0; ns <= maxNs + 0.01; ns += 0.4) {
      const x = xOf(ns);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, h - padB);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(`${ns.toFixed(1)}ns`, x, h - 8);
    }
    ctx.textAlign = 'left';

    const tA = this.edgeStartNs;
    const tB = tA + this.getDeltaNs();

    // Draw delay span band between tA and tB
    const xA = xOf(tA);
    const xB = xOf(tB);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.11)';
    ctx.fillRect(xA, padT, Math.max(1, xB - xA), h - padT - padB);

    // Double arrow annotation for Δt
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(xA, padT + 8);
    ctx.lineTo(xB, padT + 8);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 10.5px "JetBrains Mono", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Δt = ${this.getDeltaNs().toFixed(2)} ns`, (xA + xB) / 2, padT + 4);
    ctx.textAlign = 'left';

    const drawChannel = (label, baseY, arrivalNs, posColor, negColor) => {
      ctx.fillStyle = posColor;
      ctx.font = '600 11px "Noto Sans TC", monospace';
      ctx.fillText(label, 8, baseY + 4);

      // D- inverted companion trace (dashed)
      ctx.strokeStyle = negColor;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let px = 0; px <= plotW; px += 2) {
        const ns = (px / plotW) * maxNs;
        const val = this._waveAt(ns, arrivalNs);
        const y = baseY - (0.5 - val) * 34;
        if (px === 0) ctx.moveTo(padL + px, y);
        else ctx.lineTo(padL + px, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // D+ primary trace
      ctx.strokeStyle = posColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let px = 0; px <= plotW; px += 2) {
        const ns = (px / plotW) * maxNs;
        const val = this._waveAt(ns, arrivalNs);
        const y = baseY - (val - 0.5) * 34;
        if (px === 0) ctx.moveTo(padL + px, y);
        else ctx.lineTo(padL + px, y);
      }
      ctx.stroke();
    };

    drawChannel('探點 A', 68, tA, '#22d3ee', 'rgba(34, 211, 238, 0.42)');
    drawChannel('探點 B', 142, tB, '#f59e0b', 'rgba(245, 158, 11, 0.42)');

    // Interactive shared time cursor line
    const cx = xOf(this.cursorNs);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, h - padB);
    ctx.stroke();

    // Highlight dots at cursor
    const vA = this._waveAt(this.cursorNs, tA);
    const vB = this._waveAt(this.cursorNs, tB);
    [[68 - (vA - 0.5) * 34, '#22d3ee'], [142 - (vB - 0.5) * 34, '#f59e0b']].forEach(([y, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

/**
 * 實驗室 2：路由器入口 / 決策 / 出口 IP 封包逐跳檢視器
 */
export class PacketLab {
  constructor(rootEl) {
    this.root = rootEl;
    this.mode = 'wired';
    this.hopIndex = 0;
    this.focusStage = 'both'; // 'ingress' | 'decision' | 'egress' | 'both'
    this.promptText = '天空為什麼是藍色的？';
    this._render();
  }

  setContext({ mode, promptText }) {
    if (mode) this.mode = mode;
    if (promptText) this.promptText = promptText;
    this._render();
  }

  _render() {
    const hops = getRouterHopSpecs(this.mode);
    const hop = hops[this.hopIndex] || hops[0];

    this.root.innerHTML = `
      <div class="lab-card">
        <div class="lab-card-head">
          <div>
            <h3>加密 IP 封包逐跳剖析：入口訊號 ➔ 路由查表 ➔ 出口新封裝</h3>
            <p class="lab-note">觀察「逐跳更換的鏈路層 L2 封裝」與「全程不變的 TLS 1.3 加密資料」之差別。</p>
          </div>
          <div class="seg-group">
            ${hops.map((h, i) => `
              <button type="button" class="mini-seg ${i === this.hopIndex ? 'active' : ''}" data-hop-idx="${i}">
                ${i === 0 ? '家中整合路由器' : '電信商骨幹路由器'}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="packet-stop-bar">
          <span>檢視停駐點：</span>
          <button type="button" class="mini-btn ${this.focusStage === 'ingress' ? 'active' : ''}" data-pstage="ingress">① 停在路由器入口</button>
          <button type="button" class="mini-btn ${this.focusStage === 'decision' ? 'active' : ''}" data-pstage="decision">② 路由決策查表</button>
          <button type="button" class="mini-btn ${this.focusStage === 'egress' ? 'active' : ''}" data-pstage="egress">③ 停在路由器出口</button>
          <button type="button" class="mini-btn ${this.focusStage === 'both' ? 'active' : ''}" data-pstage="both">並排總覽全部</button>
        </div>

        <div class="packet-columns">
          <div class="packet-col ${this.focusStage === 'ingress' || this.focusStage === 'both' ? 'emphasized' : 'muted'}">
            <div class="pcol-title cyan">① 入口收到的訊號（Ingress）</div>
            <div class="pfield"><span class="pf-tag">物理介質</span><div>${hop.ingress.medium}</div></div>
            <div class="pfield l2-box"><span class="pf-tag">L2 鏈路層封裝（本跳專用）</span><div class="mono">${hop.ingress.l2Header}</div></div>
            <div class="pfield ip-box"><span class="pf-tag">L3 IPv4 標頭</span><div class="mono">${hop.ingress.ipHeader}</div></div>
            <div class="pfield cipher-box"><span class="pf-tag">L4–L7 加密資料（TLS 1.3）</span><div class="mono">${hop.ingress.payload}</div></div>
          </div>

          <div class="packet-col ${this.focusStage === 'decision' || this.focusStage === 'both' ? 'emphasized' : 'muted'}">
            <div class="pcol-title">② 路由器根據什麼決定下一跳？</div>
            <ul class="decision-list">
              ${hop.decision.map((d) => `<li>${d}</li>`).join('')}
            </ul>
            <div class="endpoint-box">
              <strong>明文權限邊界說明</strong>
              <p>${hop.ingress.plaintextNote}</p>
              <p class="endpoint-compare">
                <span>家中瀏覽器（加密前）：<code>${this.promptText}</code></span><br/>
                <span>資料中心端點（解密後）：<code>${this.promptText}</code></span>
              </p>
            </div>
          </div>

          <div class="packet-col ${this.focusStage === 'egress' || this.focusStage === 'both' ? 'emphasized' : 'muted'}">
            <div class="pcol-title amber">③ 出口重新送出的訊號（Egress）</div>
            <div class="pfield"><span class="pf-tag">轉換後物理介質</span><div>${hop.egress.medium}</div></div>
            <div class="pfield l2-box changed"><span class="pf-tag">L2 鏈路層封裝（已更換新外殼！）</span><div class="mono">${hop.egress.l2Header}</div></div>
            <div class="pfield ip-box"><span class="pf-tag">L3 IPv4 標頭（TTL 減 1）</span><div class="mono">${hop.egress.ipHeader}</div></div>
            <div class="pfield cipher-box"><span class="pf-tag">TLS 1.3 加密資料（完全未變）</span><div class="mono">${hop.egress.payload}</div></div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelectorAll('[data-hop-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.hopIndex = parseInt(btn.dataset.hopIdx, 10);
        this._render();
      });
    });
    this.root.querySelectorAll('[data-pstage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.focusStage = btn.dataset.pstage;
        this._render();
      });
    });
  }
}

/**
 * 實驗室 3：資料中心分詞、Prefill / Decode 與單／雙 GPU 可心算小矩陣實驗室
 */
export class GpuMatrixLab {
  constructor(rootEl, { onModeChange } = {}) {
    this.root = rootEl;
    this.onModeChange = onModeChange || (() => {});
    this.promptText = '天空為什麼是藍色的？';
    this.gpuMode = 'dual'; // default dual so 3D NVLink 8+7=15 is immediately vivid, toggleable to single
    this.selectedRow = 0;
    this.selectedCol = 0;
    this.animStage = 3; // 0=HBM讀取, 1=MAC運算, 2=互連等待交換, 3=寫出結果
    this.animTimer = null;
    this._render();
  }

  setPrompt(promptText) {
    this.promptText = promptText;
    this._render();
  }

  _playMatrixAnim() {
    if (this.animTimer) clearInterval(this.animTimer);
    this.animStage = 0;
    this._render();
    this.animTimer = setInterval(() => {
      this.animStage += 1;
      if (this.animStage > 3) {
        clearInterval(this.animTimer);
        this.animTimer = null;
        return;
      }
      this._render();
    }, 850);
  }

  _render() {
    const tokens = tokenizePromptIllustrative(this.promptText);
    const calc = computeMatrixCell(this.selectedRow, this.selectedCol);
    const isDual = this.gpuMode === 'dual';

    const phaseBadges = isDual
      ? [
          { idx: 0, label: '① HBM 分批讀取', cls: 'cyan' },
          { idx: 1, label: '② GPU 0 / GPU 1 平行算部分和', cls: 'emerald' },
          { idx: 2, label: '③ 等待 / NVLink 交換加總', cls: 'amber' },
          { idx: 3, label: '④ 寫回最終輸出格', cls: 'ivory' },
        ]
      : [
          { idx: 0, label: '① HBM 讀入列與欄', cls: 'cyan' },
          { idx: 1, label: '② 單 GPU 逐項相乘累加 (MAC)', cls: 'emerald' },
          { idx: 2, label: '③ 無須跨卡等待', cls: 'muted' },
          { idx: 3, label: '④ 寫回最終輸出格', cls: 'ivory' },
        ];

    this.root.innerHTML = `
      <div class="lab-card">
        <div class="lab-card-head">
          <div>
            <h3>資料中心推論：分詞、Prefill / Decode 與單／雙 GPU 矩陣乘加</h3>
            <p class="lab-note">示例採用子詞 BPE 分詞（中文 token 邊界隨模型不同而異）。點選下方輸出矩陣任意一格，切換單／雙 GPU 親自驗算！</p>
          </div>
          <div class="seg-group">
            <button id="gpuModeSingle" type="button" class="mini-seg ${!isDual ? 'active' : ''}">單 GPU 運算</button>
            <button id="gpuModeDual" type="button" class="mini-seg ${isDual ? 'active' : ''}">雙 GPU 平行切分</button>
            <button id="gpuReplayBtn" type="button" class="mini-btn">▶ 重播算格過程</button>
          </div>
        </div>

        <div class="tok-prefill-strip">
          <div class="tok-box">
            <span class="pf-tag">BPE 示例分詞（共 ${tokens.length} tokens）</span>
            <div class="tok-chips">
              ${tokens.map((t) => `<span class="tok-chip">${t.text}<em>#${t.id}</em></span>`).join('')}
            </div>
          </div>
          <div class="prefill-decode-box">
            <span class="pf-tag">兩階段推論分工</span>
            <div class="pd-row">
              <span class="pd-pill cyan">Prefill：${tokens.length} 個輸入 token 一次平行算完並寫入 KV Cache</span>
              <span class="pd-pill amber">Decode：讀取 KV Cache 逐字接龍產出「瑞」「利」「散」「射」...</span>
            </div>
          </div>
        </div>

        <div class="gpu-micro-timeline">
          ${phaseBadges.map((b) => `
            <div class="gm-step ${b.cls} ${this.animStage === b.idx ? 'current' : this.animStage > b.idx ? 'done' : ''}" data-gm-step="${b.idx}">
              ${b.label}
            </div>
          `).join('')}
        </div>

        <div class="matrix-stage">
          <!-- Input Matrix X (2x4) -->
          <div class="mat-block">
            <div class="mat-title">輸入矩陣 X（2×4，從 HBM 讀入）</div>
            <div class="mat-grid cols-4">
              ${MATRIX_EXAMPLE.X.map((row, rIdx) =>
                row.map((val, kIdx) => {
                  const sel = rIdx === this.selectedRow;
                  const gpuCls = isDual && sel ? (kIdx < 2 ? 'gpu0-hi' : 'gpu1-hi') : sel ? 'sel-row' : '';
                  return `<div class="mat-cell ${gpuCls}">${val}</div>`;
                }).join('')
              ).join('')}
            </div>
            <div class="mat-caption">${MATRIX_EXAMPLE.rowLabels[this.selectedRow]}：<code>[${calc.xRow.join(', ')}]</code></div>
          </div>

          <div class="mat-op">×</div>

          <!-- Weight Matrix W (4x2) -->
          <div class="mat-block">
            <div class="mat-title">權重矩陣 W（4×2，從 HBM 讀入）</div>
            <div class="mat-grid cols-2">
              ${MATRIX_EXAMPLE.W.map((row, kIdx) =>
                row.map((val, cIdx) => {
                  const sel = cIdx === this.selectedCol;
                  const gpuCls = isDual && sel ? (kIdx < 2 ? 'gpu0-hi' : 'gpu1-hi') : sel ? 'sel-col' : '';
                  return `<div class="mat-cell ${gpuCls}">${val}</div>`;
                }).join('')
              ).join('')}
            </div>
            <div class="mat-caption">${MATRIX_EXAMPLE.colLabels[this.selectedCol]}：<code>[${calc.wCol.join(', ')}]ᵀ</code></div>
          </div>

          <div class="mat-op">=</div>

          <!-- Output Matrix Y (2x2) Clickable -->
          <div class="mat-block">
            <div class="mat-title">輸出矩陣 Y（點選任一格驗算）</div>
            <div class="mat-grid cols-2">
              ${[0, 1].map((r) =>
                [0, 1].map((c) => {
                  const v = computeMatrixCell(r, c).total;
                  const active = r === this.selectedRow && c === this.selectedCol;
                  return `<button type="button" class="mat-cell mat-out-btn ${active ? 'active' : ''}" data-out-r="${r}" data-out-c="${c}">
                    <small>Y[${r},${c}]</small>
                    <strong>${active && this.animStage < 3 ? '?' : v}</strong>
                  </button>`;
                }).join('')
              ).join('')}
            </div>
            <div class="mat-caption">已選 <code>Y[${this.selectedRow}, ${this.selectedCol}]</code> ＝ <strong class="emerald">${calc.total}</strong></div>
          </div>
        </div>

        <div class="gpu-calc-detail">
          ${!isDual ? `
            <div class="calc-lane single">
              <div class="lane-head">單 GPU 張量核心計算 Y[${calc.row}, ${calc.col}]</div>
              <div class="lane-eq mono">
                ${calc.products.map((p) => `(${p.x}×${p.w})`).join(' + ')}
                = ${calc.products.map((p) => p.prod).join(' + ')}
                = <strong class="emerald">${calc.total}</strong>
              </div>
              <div class="lane-bar">
                <span class="seg-load" style="width:28%">HBM 讀入</span>
                <span class="seg-comp" style="width:58%">單卡 MAC 乘加（4 次乘加）</span>
                <span class="seg-wb" style="width:14%">寫回 ${calc.total}</span>
              </div>
            </div>
          ` : `
            <div class="dual-lanes">
              <div class="calc-lane gpu0">
                <div class="lane-head">GPU 0（前半維度 k = 0, 1）</div>
                <div class="lane-eq mono">
                  [${calc.xRow[0]}, ${calc.xRow[1]}] · [${calc.wCol[0]}, ${calc.wCol[1]}]
                  = ${calc.products[0].prod} + ${calc.products[1].prod}
                  = <strong class="cyan">部分和 ${calc.gpu0Partial}</strong>
                </div>
                <div class="lane-bar">
                  <span class="seg-load" style="width:24%">HBM 讀前半</span>
                  <span class="seg-comp" style="width:32%">算部分和 ${calc.gpu0Partial}</span>
                  <span class="seg-comm" style="width:28%">NVLink 交換 +${calc.gpu1Partial}</span>
                  <span class="seg-wb" style="width:16%">得 ${calc.total}</span>
                </div>
              </div>
              <div class="calc-lane gpu1">
                <div class="lane-head">GPU 1（後半維度 k = 2, 3）</div>
                <div class="lane-eq mono">
                  [${calc.xRow[2]}, ${calc.xRow[3]}] · [${calc.wCol[2]}, ${calc.wCol[3]}]
                  = ${calc.products[2].prod} + ${calc.products[3].prod}
                  = <strong class="amber">部分和 ${calc.gpu1Partial}</strong>
                </div>
                <div class="lane-bar">
                  <span class="seg-load" style="width:24%">HBM 讀後半</span>
                  <span class="seg-comp" style="width:32%">算部分和 ${calc.gpu1Partial}</span>
                  <span class="seg-comm" style="width:28%">NVLink 交換 +${calc.gpu0Partial}</span>
                  <span class="seg-wb" style="width:16%">得 ${calc.total}</span>
                </div>
              </div>
            </div>
            <div class="allreduce-summary mono">
              高速互連 All-Reduce：GPU 0 部分和 <strong>${calc.gpu0Partial}</strong> + GPU 1 部分和 <strong>${calc.gpu1Partial}</strong> = <strong class="emerald">${calc.total}</strong>（與單 GPU 結果完全一致！）
            </div>
          `}
        </div>

        <div class="full-model-strip">
          <strong>拉回完整大模型：</strong>
          剛才算完的矩陣乘法只是單一層 Transformer 的其中一步；實際上訊號需連續通過數十層（注意力層＋前饋層）與最終輸出層（Logits &amp; Softmax），才得到每個候選中文 token 的機率分數：
          <span class="logit-pill top">「瑞」68%</span>
          <span class="logit-pill">「因」19%</span>
          <span class="logit-pill">「太」8%</span>
          <span class="logit-pill">「當」5%</span>
        </div>
      </div>
    `;

    this.root.querySelector('#gpuModeSingle').addEventListener('click', () => {
      this.gpuMode = 'single';
      this.animStage = 3;
      this.onModeChange('single');
      this._render();
    });
    this.root.querySelector('#gpuModeDual').addEventListener('click', () => {
      this.gpuMode = 'dual';
      this.animStage = 3;
      this.onModeChange('dual');
      this._render();
    });
    this.root.querySelector('#gpuReplayBtn').addEventListener('click', () => this._playMatrixAnim());

    this.root.querySelectorAll('[data-out-r]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedRow = parseInt(btn.dataset.outR, 10);
        this.selectedCol = parseInt(btn.dataset.outC, 10);
        this._playMatrixAnim();
      });
    });

    this.root.querySelectorAll('[data-gm-step]').forEach((el) => {
      el.addEventListener('click', () => {
        if (this.animTimer) clearInterval(this.animTimer);
        this.animStage = parseInt(el.dataset.gmStep, 10);
        this._render();
      });
    });
  }
}

/**
 * 實驗室 4：分割畫面平行串流（資料中心持續生成 ∥ 家中螢幕已顯示首段文字）
 * ＋ Token / 串流區塊 / 網路封包 一對多與多對一關係圖解
 */
export class SplitStreamLab {
  constructor(rootEl, { onJumpBookmark } = {}) {
    this.root = rootEl;
    this.onJumpBookmark = onJumpBookmark || (() => {});
    this.promptText = '天空為什麼是藍色的？';
    this.timeline = null;
    this.currentStep = null;
    this.currentSimMs = 0;
  }

  update({ timeline, step, simMs, promptText }) {
    this.timeline = timeline;
    this.currentStep = step;
    this.currentSimMs = simMs;
    if (promptText) this.promptText = promptText;
    this._render();
  }

  _render() {
    if (!this.timeline) return;
    const tl = this.timeline;
    const simMs = this.currentSimMs;
    const extraLan = tl.mode === 'wifi' ? 4.5 : 0;

    // Determine how many segments DC has generated vs Home Screen has displayed at current simMs
    let dcCount = 0;
    let homeCount = 0;
    RESPONSE_SEGMENTS.forEach((seg) => {
      const genAt = tl.firstTokenMs + seg.computedMsOffset;
      const dispAt = tl.firstTokenMs + seg.displayedMsOffset + extraLan;
      if (simMs >= genAt - 0.1) dcCount += 1;
      if (simMs >= dispAt - 0.1) homeCount += 1;
    });

    const activeSeg = RESPONSE_SEGMENTS[Math.max(0, Math.min(RESPONSE_SEGMENTS.length - 1, dcCount - 1))];
    const gapMs = tl.betweenTokenAndScreenMs;

    this.root.innerHTML = `
      <div class="lab-card">
        <div class="lab-card-head">
          <div>
            <h3>分割畫面串流對照：資料中心持續生成 ∥ 家中螢幕逐段顯示</h3>
            <p class="lab-note">使用右側兩個精準停駐按鈕，直接對比「首字剛算出來」與「首段文字顯示在家中螢幕」之間還做了哪些工作。</p>
          </div>
          <div class="seg-group">
            <button id="btnStopFirstToken" type="button" class="mini-btn cyan-outline">
              ① 停在：第一個 Token 算出來 (${tl.firstTokenMs.toFixed(1)} ms)
            </button>
            <button id="btnStopFirstDisplay" type="button" class="mini-btn amber-outline">
              ② 停在：第一段文字顯示出來 (${tl.firstDisplayMs.toFixed(1)} ms)
            </button>
          </div>
        </div>

        <div class="split-grid">
          <div class="split-pane dc-pane">
            <div class="split-head">
              <span class="dot emerald"></span>
              <strong>左側：資料中心 GPU（Decode 生成進度）</strong>
              <span class="mono">${dcCount} / ${RESPONSE_SEGMENTS.length} 段已算出</span>
            </div>
            <div class="split-tokens">
              ${dcCount === 0
                ? '<div class="split-wait">尚未完成 Prefill 或尚未進入 Decode 階段...</div>'
                : RESPONSE_SEGMENTS.slice(0, dcCount).map((s, idx) => `
                  <div class="dc-seg-row ${idx === dcCount - 1 ? 'fresh' : ''}">
                    <span class="mono">段 #${idx + 1}</span>
                    <div class="tok-chips">
                      ${s.tokens.map((t) => `<span class="tok-chip amber-chip">${t}</span>`).join('')}
                    </div>
                  </div>
                `).join('')}
            </div>
            <div class="split-status">
              ${dcCount > homeCount
                ? `⚡ 平行運作中：資料中心已超前算出第 ${dcCount} 段，同時第 ${Math.max(1, homeCount + 1)} 段正在光纖回程！`
                : dcCount === RESPONSE_SEGMENTS.length
                  ? '✅ 所有回覆 Token 生成完畢。'
                  : '等待請求抵達 GPU 執行 Prefill 與 Decode。'}
            </div>
          </div>

          <div class="split-pane home-pane">
            <div class="split-head">
              <span class="dot amber"></span>
              <strong>右側：家中電腦螢幕（瀏覽器顯示進度）</strong>
              <span class="mono">${homeCount} / ${RESPONSE_SEGMENTS.length} 段已繪製</span>
            </div>
            <div class="mini-chat-mirror">
              <div class="mchat-user"><span>你</span>${this.promptText}</div>
              <div class="mchat-ai">
                <span>AI</span>
                <p>${homeCount === 0
                  ? '<em class="waiting-cursor">等待首段加密回覆抵達並解密繪製...</em>'
                  : RESPONSE_SEGMENTS.slice(0, homeCount).map((s) => s.text).join('') + (homeCount < RESPONSE_SEGMENTS.length ? '<span class="stream-cursor">▍</span>' : '')
                }</p>
              </div>
            </div>
            <div class="split-status">
              兩個時刻相差 <strong class="amber mono">${gapMs.toFixed(1)} ms</strong>（${tl.mode === 'wifi' ? 'Wi-Fi' : '有線'}）：
              包含 SSE 區塊編碼 → TLS 加密 → 骨幹光纖回程 → ONT 光轉電 → 家用路由與區網 → 瀏覽器解密與螢幕繪製。
            </div>
          </div>
        </div>

        <div class="mapping-strip">
          <div class="map-title">Token ↔ 串流區塊 (SSE Chunk) ↔ 網路封包 (TCP/IP) 的一對多／多對一關係</div>
          <div class="map-flow">
            <div class="map-box">
              <small>模型輸出</small>
              <strong>${activeSeg.tokens.length} 個 Tokens</strong>
              <span>${activeSeg.tokens.slice(0, 4).join(' · ')}${activeSeg.tokens.length > 4 ? '…' : ''}</span>
            </div>
            <span class="map-arrow">➔</span>
            <div class="map-box">
              <small>HTTP/2 SSE 串流層</small>
              <strong>${activeSeg.chunkLabel}</strong>
              <span>data: {"delta":"${activeSeg.text.slice(0, 8)}…"}</span>
            </div>
            <span class="map-arrow">➔</span>
            <div class="map-box">
              <small>傳輸層與網路層</small>
              <strong>TCP / IP 加密封包</strong>
              <span>${activeSeg.packetMapping}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btnStopFirstToken').addEventListener('click', () => this.onJumpBookmark('first_token'));
    this.root.querySelector('#btnStopFirstDisplay').addEventListener('click', () => this.onJumpBookmark('first_display'));
  }
}
