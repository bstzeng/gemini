import {
  DEFAULT_PROMPT,
  RESPONSE_SEGMENTS,
  STAGES,
  TECH_REFERENCES,
  buildTimeline,
} from './simulationModel.js';
import { TopologyRenderer } from './topologyRenderer.js';
import {
  GpuMatrixLab,
  PacketLab,
  ProbeLab,
  SplitStreamLab,
} from './microLabs.js';

class SignalSimulatorApp {
  constructor() {
    this.mode = 'wired'; // 預設先播放有線路徑
    this.promptText = DEFAULT_PROMPT;
    this.timeline = buildTimeline(this.mode);

    this.playTime = 0; // 教學播放秒數 (0..35s)
    this.isPlaying = false;
    this.hasStarted = false;
    this.activeView = 'overview';
    this.activeLab = 'probe';
    this.lastStepIndex = -1;

    this._cacheDom();
    this._initRenderer();
    this._initLabs();
    this._renderReferences();
    this._bindEvents();

    this._syncAllUI(true);
    this._startLoop();
  }

  _cacheDom() {
    this.promptForm = document.getElementById('promptForm');
    this.promptInput = document.getElementById('promptInput');
    this.chatLog = document.getElementById('chatLog');

    this.modeWiredBtn = document.getElementById('modeWiredBtn');
    this.modeWifiBtn = document.getElementById('modeWifiBtn');

    this.playTimeReadout = document.getElementById('playTimeReadout');
    this.simTimeReadout = document.getElementById('simTimeReadout');
    this.simScaleNote = document.getElementById('simScaleNote');

    this.directionBanner = document.getElementById('directionBanner');
    this.dirBadge = document.getElementById('dirBadge');
    this.dirFrom = document.getElementById('dirFrom');
    this.dirTo = document.getElementById('dirTo');

    this.playPauseBtn = document.getElementById('playPauseBtn');
    this.stepPrevBtn = document.getElementById('stepPrevBtn');
    this.stepNextBtn = document.getElementById('stepNextBtn');
    this.replayBtn = document.getElementById('replayBtn');
    this.scrubber = document.getElementById('timelineScrubber');
    this.autoFollowCheck = document.getElementById('autoFollowCheck');

    this.stepIndexBadge = document.getElementById('stepIndexBadge');
    this.stepThreadTag = document.getElementById('stepThreadTag');
    this.stepTitle = document.getElementById('stepTitle');
    this.stepSummary = document.getElementById('stepSummary');
    this.stepMedium = document.getElementById('stepMedium');
    this.stepConverter = document.getElementById('stepConverter');

    this.ganttChart = document.getElementById('ganttChart');
    this.ganttModeBadge = document.getElementById('ganttModeBadge');
    this.summaryGrid = document.getElementById('summaryGrid');
    this.compareOtherModeBtn = document.getElementById('compareOtherModeBtn');

    this.refsModal = document.getElementById('refsModal');
    this.refsBody = document.getElementById('refsBody');
  }

  _initRenderer() {
    const canvas = document.getElementById('topologyCanvas');
    this.renderer = new TopologyRenderer(canvas, {
      onOpenLab: (labKey) => {
        this.switchLab(labKey);
        document.querySelector('.labs-section')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      },
    });
  }

  _initLabs() {
    this.probeLab = new ProbeLab(document.getElementById('labPaneProbe'));
    this.packetLab = new PacketLab(document.getElementById('labPanePacket'));
    this.gpuLab = new GpuMatrixLab(document.getElementById('labPaneGpu'));
    this.splitLab = new SplitStreamLab(document.getElementById('labPaneSplit'), {
      onJumpBookmark: (bm) => this.jumpToBookmark(bm),
    });
  }

  _renderReferences() {
    this.refsBody.innerHTML = TECH_REFERENCES.map((g) => `
      <div class="ref-group">
        <h4>${g.category}</h4>
        <ul>
          ${g.items.map((it) => `<li><strong>${it.title}</strong><span>${it.note}</span></li>`).join('')}
        </ul>
      </div>
    `).join('');
  }

  _bindEvents() {
    // Enter key / Submit prompt launches simulation from start
    this.promptForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.launchFromPrompt();
    });

    // Wired / Wi-Fi toggle (preserves same prompt & current timeline position!)
    [this.modeWiredBtn, this.modeWifiBtn].forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === this.mode) return;
        this.setMode(nextMode);
      });
    });

    // Overview & Local Zoom buttons
    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setView(btn.dataset.view);
      });
    });

    document.getElementById('zoomInBtn').addEventListener('click', () => this.renderer.zoomBy(0.75));
    document.getElementById('zoomOutBtn').addEventListener('click', () => this.renderer.zoomBy(1.33));

    // Transport Controls
    this.playPauseBtn.addEventListener('click', () => {
      if (!this.hasStarted) {
        this.launchFromPrompt();
        return;
      }
      if (this.playTime >= this.timeline.totalPlaySec - 0.05) {
        this.playTime = 0;
      }
      this.isPlaying = !this.isPlaying;
      this._updatePlayButton();
    });

    this.stepPrevBtn.addEventListener('click', () => this.stepBy(-1));
    this.stepNextBtn.addEventListener('click', () => this.stepBy(1));
    this.replayBtn.addEventListener('click', () => this.launchFromPrompt());

    this.scrubber.addEventListener('input', (e) => {
      this.hasStarted = true;
      this.isPlaying = false;
      this.playTime = parseFloat(e.target.value);
      this._updatePlayButton();
      this._syncAllUI(true);
    });

    document.getElementById('markFirstToken').addEventListener('click', () => this.jumpToBookmark('first_token'));
    document.getElementById('markFirstDisplay').addEventListener('click', () => this.jumpToBookmark('first_display'));

    // Lab Tabs
    document.querySelectorAll('.lab-tab').forEach((tab) => {
      tab.addEventListener('click', () => this.switchLab(tab.dataset.lab));
    });

    // Compare Other Mode CTA in summary
    this.compareOtherModeBtn.addEventListener('click', () => {
      const other = this.mode === 'wired' ? 'wifi' : 'wired';
      this.setMode(other);
      this.launchFromPrompt();
    });

    // References Modal
    document.getElementById('openRefsBtn').addEventListener('click', () => this.refsModal.classList.remove('hidden'));
    document.getElementById('closeRefsBtn').addEventListener('click', () => this.refsModal.classList.add('hidden'));
    this.refsModal.addEventListener('click', (e) => {
      if (e.target === this.refsModal) this.refsModal.classList.add('hidden');
    });

    // Keyboard shortcuts (Space, Left/Right arrows, R, Escape)
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.playPauseBtn.click();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.stepBy(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.stepBy(-1);
      } else if (e.key === 'r' || e.key === 'R') {
        this.launchFromPrompt();
      } else if (e.key === 'Escape') {
        this.refsModal.classList.add('hidden');
      }
    });

    window.addEventListener('resize', () => {
      this.renderer.resize();
      this.probeLab.resize();
    });
  }

  launchFromPrompt() {
    const text = this.promptInput.value.trim() || DEFAULT_PROMPT;
    this.promptText = text;
    this.promptInput.value = text;
    this.hasStarted = true;
    this.playTime = 0;
    this.isPlaying = true;
    this.packetLab.setContext({ mode: this.mode, promptText: text });
    this.gpuLab.setPrompt(text);
    this._updatePlayButton();
    this._syncAllUI(true);
  }

  setMode(nextMode) {
    this.mode = nextMode;
    this.timeline = buildTimeline(nextMode);
    this.renderer.setMode(nextMode);
    this.modeWiredBtn.classList.toggle('active', nextMode === 'wired');
    this.modeWifiBtn.classList.toggle('active', nextMode === 'wifi');
    this.packetLab.setContext({ mode: nextMode, promptText: this.promptText });
    this._syncAllUI(true);
  }

  setView(viewKey) {
    this.activeView = viewKey;
    document.querySelectorAll('.view-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === viewKey);
    });
    if (viewKey === 'overview' || viewKey === 'stage-5') {
      this.renderer.focusOverview();
      this.simScaleNote.textContent = '全程毫秒尺度（ms）｜點擊主機板走線可切至奈秒示波器';
    } else {
      const stageId = parseInt(viewKey.replace('stage-', ''), 10);
      const st = STAGES.find((s) => s.id === stageId);
      if (st) {
        this.renderer.focusBox(st.viewBox);
        this.simScaleNote.textContent = stageId === 1
          ? '局部放大主機板：單段 15 cm 差動走線延遲約 1.00 ns'
          : `局部放大：${st.shortTitle}（右下角小地圖標示目前位置）`;
      }
    }
  }

  switchLab(labKey) {
    this.activeLab = labKey;
    document.querySelectorAll('.lab-tab').forEach((t) => {
      const act = t.dataset.lab === labKey;
      t.classList.toggle('active', act);
      t.setAttribute('aria-selected', String(act));
    });
    const map = {
      probe: 'labPaneProbe',
      packet: 'labPanePacket',
      gpu: 'labPaneGpu',
      split: 'labPaneSplit',
    };
    Object.entries(map).forEach(([k, id]) => {
      document.getElementById(id).classList.toggle('active', k === labKey);
    });
    if (labKey === 'probe') {
      requestAnimationFrame(() => this.probeLab.resize());
    }
  }

  stepBy(delta) {
    this.hasStarted = true;
    this.isPlaying = false;
    this._updatePlayButton();
    const { step } = this._getCurrentStepInfo();
    const targetIdx = Math.max(0, Math.min(this.timeline.steps.length - 1, step.index + delta));
    const target = this.timeline.steps[targetIdx];
    this.playTime = target.playStart + 0.15;
    this._syncAllUI(true);
  }

  jumpToBookmark(bookmarkKey) {
    const target = this.timeline.steps.find((s) => s.bookmark === bookmarkKey);
    if (!target) return;
    this.hasStarted = true;
    this.isPlaying = false;
    // Land cleanly right at the milestone completion timestamp so simMs === firstTokenMs / firstDisplayMs
    this.playTime = target.playEnd;
    this._updatePlayButton();
    this.switchLab('split');
    this._syncAllUI(true);
  }

  _updatePlayButton() {
    this.playPauseBtn.textContent = this.isPlaying ? '❚❚ 暫停' : '▶ 播放';
  }

  _getCurrentStepInfo() {
    const steps = this.timeline.steps;
    let step = steps[steps.length - 1];
    for (let i = 0; i < steps.length; i++) {
      if (this.playTime <= steps[i].playEnd || i === steps.length - 1) {
        step = steps[i];
        break;
      }
    }
    const span = Math.max(0.01, step.playEnd - step.playStart);
    const stepProgress = Math.max(0, Math.min(1, (this.playTime - step.playStart) / span));
    const simMs = step.simStartMs + (step.simEndMs - step.simStartMs) * stepProgress;
    return { step, stepProgress, simMs };
  }

  _syncAllUI(forceText = false) {
    const { step, stepProgress, simMs } = this._getCurrentStepInfo();

    // Update Canvas state
    this.renderer.setState({
      step: this.hasStarted ? step : null,
      stepProgress,
      isPlaying: this.isPlaying,
    });

    // Dual-scale time readouts
    const fmtSec = (s) => {
      const m = Math.floor(s / 60);
      const sec = (s % 60).toFixed(1).padStart(4, '0');
      return `${String(m).padStart(2, '0')}:${sec}`;
    };
    this.playTimeReadout.textContent = `${fmtSec(this.playTime)} / ${fmtSec(this.timeline.totalPlaySec)}`;
    this.simTimeReadout.textContent = this.hasStarted ? `${simMs.toFixed(1)} ms` : '0.0 ms';
    this.scrubber.value = this.playTime.toFixed(2);

    // Direction Banner (stays informative even when paused)
    const dirLabelMap = {
      request: '青色 · 送出 Prompt',
      compute: '翠綠 · 資料中心推論',
      response: '琥珀 · 回傳 AI 回答',
      parallel: '平行 · 螢幕顯示 ∥ GPU 續算',
    };
    this.directionBanner.className = `direction-banner ${step.direction}`;
    this.dirBadge.textContent = this.hasStarted ? dirLabelMap[step.direction] : '待命 · 請按 Enter 開始';
    this.dirFrom.textContent = step.fromLabel;
    this.dirTo.textContent = step.toLabel;

    // Narrative bar updates on step change
    if (forceText || step.index !== this.lastStepIndex) {
      this.lastStepIndex = step.index;
      this.stepIndexBadge.textContent = `步驟 ${step.index + 1} / ${this.timeline.steps.length}`;
      this.stepThreadTag.textContent = step.threadTag;
      this.stepTitle.textContent = step.title;
      this.stepSummary.textContent = step.summary;
      this.stepMedium.textContent = step.medium;
      this.stepConverter.textContent = step.converter;

      if (this.autoFollowCheck.checked && this.hasStarted) {
        this.setView(`stage-${step.stage}`);
      }
    }

    // Update Home PC Chat Terminal with streamed segments!
    this._renderHomeChat(simMs);

    // Update Split-Screen Streaming Lab & Parallel Gantt + Summary
    this.splitLab.update({
      timeline: this.timeline,
      step,
      simMs: this.hasStarted ? simMs : 0,
      promptText: this.promptText,
    });
    this._renderGanttAndSummary(this.hasStarted ? simMs : 0);
  }

  _renderHomeChat(simMs) {
    if (!this.hasStarted) {
      this.chatLog.innerHTML = `
        <div class="chat-hint">
          下方輸入框已打好預設提問「<strong>${this.promptText}</strong>」。請按下鍵盤 <strong>Enter</strong> 鍵，或點擊送出鈕啟動全流程追蹤。
        </div>
      `;
      return;
    }

    const extraLan = this.timeline.mode === 'wifi' ? 4.5 : 0;
    const shown = RESPONSE_SEGMENTS.filter(
      (s) => simMs >= this.timeline.firstTokenMs + s.displayedMsOffset + extraLan - 0.1
    );
    const aiText = shown.map((s) => s.text).join('');
    const finished = shown.length === RESPONSE_SEGMENTS.length;

    this.chatLog.innerHTML = `
      <div class="chat-msg user">
        <span class="who">你</span>
        <p>${this.promptText}</p>
      </div>
      <div class="chat-msg ai">
        <span class="who">AI</span>
        <p>${shown.length === 0
          ? '<span style="color:#94a3b8">訊號正在主機板 / 網路 / 資料中心傳輸與推論中...</span>'
          : `${aiText}${finished ? '' : '<span class="stream-cursor">▍</span>'}`
        }</p>
      </div>
    `;
  }

  _renderGanttAndSummary(simMs) {
    const tl = this.timeline;
    const maxMs = tl.totalStreamMs;
    const playheadPct = Math.max(0, Math.min(100, (simMs / maxMs) * 100));

    this.ganttModeBadge.textContent = tl.mode === 'wifi'
      ? '目前模式：Wi-Fi 6 (5 GHz)'
      : '目前模式：有線 1000BASE-T';

    this.ganttChart.innerHTML = tl.parallelBars.map((bar) => {
      const leftPct = (bar.startMs / maxMs) * 100;
      const widthPct = Math.max(1.2, ((bar.endMs - bar.startMs) / maxMs) * 100);
      const dur = (bar.endMs - bar.startMs).toFixed(1);
      return `
        <div class="gantt-row" title="${bar.assumption}">
          <span class="gantt-label">${bar.label}</span>
          <div class="gantt-track">
            <div class="gantt-fill ${bar.color}" style="left:${leftPct.toFixed(2)}%;width:${widthPct.toFixed(2)}%"></div>
            <div class="gantt-playhead" style="left:${playheadPct.toFixed(2)}%"></div>
          </div>
          <span class="gantt-dur">${dur} ms</span>
        </div>
      `;
    }).join('');

    this.compareOtherModeBtn.textContent = tl.mode === 'wired'
      ? '切換為 Wi-Fi 再跑一次比較 ➔'
      : '切換為有線再跑一次比較 ➔';

    this.summaryGrid.innerHTML = `
      <div class="sum-item featured">
        <span>按下 Enter ➔ 螢幕出現第一段文字（TTFT 示意總耗時）</span>
        <strong class="mono amber">${tl.firstDisplayMs.toFixed(1)} ms</strong>
        <p>目前路徑：<strong>${tl.mode === 'wifi' ? 'Wi-Fi 6 無線' : '有線 1000BASE-T'}</strong>（假設 TCP + TLS 1.3 連線已建立；有線比 Wi-Fi 雙向合計快約 9.0 ms）。</p>
      </div>
      <div class="sum-item">
        <span>本次耗時最長的階段</span>
        <strong class="mono emerald">${tl.longestPhase.durationMs.toFixed(1)} ms（佔 ${tl.longestPhase.ratioPct}%）</strong>
        <p>${tl.longestPhase.name}：即使光纖與主機板以奈秒～毫秒狂奔，大模型 Prefill 與首段 Decode 仍是最大瓶頸。</p>
      </div>
      <div class="sum-item">
        <span>「首字算出」vs「首段顯示」中間落差</span>
        <strong class="mono cyan">+${tl.betweenTokenAndScreenMs.toFixed(1)} ms</strong>
        <p>第 1 個 token 在 ${tl.firstTokenMs.toFixed(1)} ms 算完，但還需經過 SSE 區塊封裝、TLS 加密、光纖回程、家用路由與瀏覽器繪製，才在 ${tl.firstDisplayMs.toFixed(1)} ms 亮上你的螢幕。</p>
      </div>
    `;
  }

  _startLoop() {
    let lastTs = performance.now();
    const tick = (now) => {
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (this.isPlaying) {
        this.playTime += dt;
        if (this.playTime >= this.timeline.totalPlaySec) {
          this.playTime = this.timeline.totalPlaySec;
          this.isPlaying = false;
          this._updatePlayButton();
        }
        this._syncAllUI(false);
      }

      this.renderer.render(dt);
    };
    requestAnimationFrame(tick);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__signalSim = new SignalSimulatorApp();
});
