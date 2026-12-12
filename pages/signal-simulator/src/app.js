import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DEFAULT_PROMPT,
  REALMS,
  RESPONSE_SEGMENTS,
  TECH_REFERENCES,
  buildTimeline,
} from './simulationModel.js';
import { buildSignalWorld } from './world3d.js';
import { SignalAvatar, WorldMinimap } from './signalAvatar.js';
import {
  GpuMatrixLab,
  PacketLab,
  ProbeLab,
  SplitStreamLab,
} from './microLabs.js';

const FORM_LABELS = {
  diff_pulse: '差動雙脈衝 (D+/D-)',
  cpu_logic: 'CPU 高速邏輯光流',
  cmos_gate: 'CMOS 電晶體 0/1 脈衝',
  twisted_helix: '雙絞線螺旋差動脈衝',
  wifi_wavefront: '5GHz 電磁波前環',
  fiber_photon: '光纖全反射雷射光子',
  gpu_tensor: 'GPU 張量運算方塊',
  amber_stream: '琥珀色串流回程光束',
};

class SignalSimulator3DApp {
  constructor() {
    this.mode = 'wired';
    this.cameraMode = 'ride'; // 'ride' (第一人稱扮演訊號雲霄飛車) | 'overview' (3D 上帝視角自由環視)
    this.promptText = DEFAULT_PROMPT;
    this.timeline = buildTimeline(this.mode);

    this.playTime = 0;
    this.isPlaying = false;
    this.hasStarted = false;
    this.lastStepIndex = -1;
    this.drawerOpen = false;
    this.activeLab = 'probe';

    // Free-look yaw/pitch offsets while in Ride mode (mouse drag / touch swipe)
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.isLooking = false;
    this.lookStart = null;
    this.pointerMoved = false;

    this._cacheDom();
    this._initThree();
    this._initLabs();
    this._renderReferences();
    this._bindEvents();

    this._syncAllUI(true);
    this._startLoop();
  }

  _cacheDom() {
    this.stageEl = document.getElementById('stage3d');
    this.startOverlay = document.getElementById('startOverlay');
    this.startPromptForm = document.getElementById('startPromptForm');
    this.promptInput = document.getElementById('promptInput');
    this.miniChatCard = document.getElementById('miniChatCard');
    this.chatLog = document.getElementById('chatLog');

    this.modeWiredBtn = document.getElementById('modeWiredBtn');
    this.modeWifiBtn = document.getElementById('modeWifiBtn');
    this.camRideBtn = document.getElementById('camRideBtn');
    this.camOverviewBtn = document.getElementById('camOverviewBtn');

    this.labDrawer = document.getElementById('labDrawer');
    this.toggleDrawerBtn = document.getElementById('toggleDrawerBtn');
    this.minimapBox = document.getElementById('minimapBox');
    this.avatarFormBadge = document.getElementById('avatarFormBadge');

    this.directionBanner = document.getElementById('directionBanner');
    this.dirBadge = document.getElementById('dirBadge');
    this.dirFrom = document.getElementById('dirFrom');
    this.dirTo = document.getElementById('dirTo');

    this.playTimeReadout = document.getElementById('playTimeReadout');
    this.simTimeReadout = document.getElementById('simTimeReadout');
    this.simScaleLabel = document.getElementById('simScaleLabel');

    this.stepIndexBadge = document.getElementById('stepIndexBadge');
    this.stepTitle = document.getElementById('stepTitle');
    this.stepSummary = document.getElementById('stepSummary');

    this.playPauseBtn = document.getElementById('playPauseBtn');
    this.scrubber = document.getElementById('timelineScrubber');

    this.ganttChart = document.getElementById('ganttChart');
    this.ganttModeBadge = document.getElementById('ganttModeBadge');
    this.summaryGrid = document.getElementById('summaryGrid');
    this.compareOtherModeBtn = document.getElementById('compareOtherModeBtn');

    this.refsModal = document.getElementById('refsModal');
    this.refsBody = document.getElementById('refsBody');
  }

  _initThree() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070e);
    this.scene.fog = new THREE.FogExp2(0x04070e, 0.0055);

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 450);
    // Start looking directly at the 3D Home PC Monitor & glowing Enter keycap!
    this.camera.position.set(5.5, 5.2, 11.2);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.stageEl.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    // Cyber studio lighting
    this.scene.add(new THREE.HemisphereLight(0x94c5ff, 0x09101d, 0.7));
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.5);
    keyLight.position.set(45, 70, 50);
    this.scene.add(keyLight);

    const warmRim = new THREE.DirectionalLight(0xfde68a, 0.75);
    warmRim.position.set(140, 35, -45);
    this.scene.add(warmRim);

    // OrbitControls (used in 3D Overview / Realm Inspection mode)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.target.set(-3.0, 2.8, 1.5);
    this.controls.enabled = false; // Ride mode handles free-look drag smoothly

    this.world3d = buildSignalWorld(this.scene);
    this.avatar = new SignalAvatar(this.scene);
    this.minimap = new WorldMinimap(document.getElementById('minimapCanvas'), {
      onClickX: (worldX) => {
        this.setCameraMode('overview');
        this._flyOverviewTo([worldX, 20, 32], [worldX, 2, 0]);
      },
    });

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.overviewFlight = null;
    this.clock = new THREE.Clock();
    this.elapsedSec = 0;

    // Smooth ride camera state
    this.smoothCamPos = this.camera.position.clone();
    this.smoothLookAt = new THREE.Vector3(-3.0, 2.8, 1.5);
  }

  _initLabs() {
    this.probeLab = new ProbeLab(document.getElementById('labPaneProbe'));
    this.packetLab = new PacketLab(document.getElementById('labPanePacket'));
    this.gpuLab = new GpuMatrixLab(document.getElementById('labPaneGpu'), {
      onModeChange: (gpuMode) => {
        this.world3d.setDualGpuVisual(gpuMode === 'dual');
      },
    });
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
    // Launch simulation from Enter key / Start overlay!
    this.startPromptForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.launchFromPrompt();
    });

    document.getElementById('reopenPromptBtn').addEventListener('click', () => {
      this.isPlaying = false;
      this._updatePlayButton();
      this.startOverlay.classList.remove('hidden');
      this.promptInput.focus();
    });

    // Wired / Wi-Fi mode switcher
    [this.modeWiredBtn, this.modeWifiBtn].forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.mode === this.mode) return;
        this.setMode(btn.dataset.mode);
      });
    });

    // Camera mode switcher (First-person Signal Ride vs 3D God-View Overview)
    this.camRideBtn.addEventListener('click', () => this.setCameraMode('ride'));
    this.camOverviewBtn.addEventListener('click', () => {
      this.setCameraMode('overview');
      const ov = REALMS[0];
      this._flyOverviewTo(ov.camPos, ov.target);
    });

    // 6-Realm quick teleport buttons
    document.querySelectorAll('.realm-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const realm = REALMS.find((r) => r.id === btn.dataset.realm);
        if (!realm) return;
        this.setCameraMode('overview');
        this._flyOverviewTo(realm.camPos, realm.target);
        document.querySelectorAll('.realm-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // Collapsible Interactive Lab Drawer
    this.toggleDrawerBtn.addEventListener('click', () => this.setDrawerOpen(!this.drawerOpen));
    document.getElementById('closeDrawerBtn').addEventListener('click', () => this.setDrawerOpen(false));
    document.getElementById('openRecLabBtn').addEventListener('click', () => {
      const { step } = this._getCurrentStepInfo();
      this.openLab(step.recommendedLab || 'probe');
    });

    document.querySelectorAll('.dtab').forEach((tab) => {
      tab.addEventListener('click', () => this.switchLab(tab.dataset.lab));
    });

    // Playback Transport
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

    document.getElementById('stepPrevBtn').addEventListener('click', () => this.stepBy(-1));
    document.getElementById('stepNextBtn').addEventListener('click', () => this.stepBy(1));
    document.getElementById('replayBtn').addEventListener('click', () => this.launchFromPrompt());

    this.scrubber.addEventListener('input', (e) => {
      this.hasStarted = true;
      this.startOverlay.classList.add('hidden');
      this.miniChatCard.classList.remove('hidden');
      this.isPlaying = false;
      this.playTime = parseFloat(e.target.value);
      this._updatePlayButton();
      this._syncAllUI(true);
    });

    // Quick Timeline Bookmarks (CPU Micro-Dive, First Token, First Display)
    document.getElementById('markCpu').addEventListener('click', () => {
      this.hasStarted = true;
      this.startOverlay.classList.add('hidden');
      this.miniChatCard.classList.remove('hidden');
      this.isPlaying = false;
      this.playTime = 5.4; // Right inside CMOS Transistor Gate step!
      this.lookYaw = 0;
      this.lookPitch = 0;
      this._updatePlayButton();
      this._syncAllUI(true);
    });
    document.getElementById('markFirstToken').addEventListener('click', () => this.jumpToBookmark('first_token'));
    document.getElementById('markFirstDisplay').addEventListener('click', () => this.jumpToBookmark('first_display'));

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

    // 3D Stage Pointer Events (Free look in Ride mode + Click 3D Hardware to open corresponding Lab!)
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.pointerMoved = false;
      if (this.cameraMode === 'ride') {
        this.isLooking = true;
        this.lookStart = { x: e.clientX, y: e.clientY, yaw: this.lookYaw, pitch: this.lookPitch };
      } else {
        this.overviewFlight = null;
      }
    });

    dom.addEventListener('pointermove', (e) => {
      if (this.isLooking && this.lookStart) {
        const dx = e.clientX - this.lookStart.x;
        const dy = e.clientY - this.lookStart.y;
        if (Math.hypot(dx, dy) > 5) this.pointerMoved = true;
        this.lookYaw = THREE.MathUtils.clamp(this.lookStart.yaw - dx * 0.005, -2.2, 2.2);
        this.lookPitch = THREE.MathUtils.clamp(this.lookStart.pitch - dy * 0.004, -0.75, 0.85);
      }
    });

    dom.addEventListener('pointerup', (e) => {
      this.isLooking = false;
      if (this.pointerMoved) return;

      // Raycast clickable 3D hardware (Probe A/B, Router, GPUs, Monitor)
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.world3d.clickables, false);
      if (hits.length > 0 && hits[0].object.userData.labKey) {
        this.openLab(hits[0].object.userData.labKey);
      }
    });

    // Keyboard shortcuts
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
        this.setDrawerOpen(false);
      }
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this._syncHudOffsets();
      if (this.drawerOpen && this.activeLab === 'probe') {
        this.probeLab.resize();
      }
    });
    this._syncHudOffsets();
  }

  _syncHudOffsets() {
    const topbar = document.querySelector('.hud-topbar');
    if (topbar) {
      const bottom = Math.ceil(topbar.getBoundingClientRect().bottom);
      document.documentElement.style.setProperty('--hud-top', `${bottom + 10}px`);
    }
  }

  launchFromPrompt() {
    const text = this.promptInput.value.trim() || DEFAULT_PROMPT;
    this.promptText = text;
    this.promptInput.value = text;
    this.hasStarted = true;
    this.startOverlay.classList.add('hidden');
    this.miniChatCard.classList.remove('hidden');

    this.playTime = 0;
    this.isPlaying = true;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.setCameraMode('ride');

    this.packetLab.setContext({ mode: this.mode, promptText: text });
    this.gpuLab.setPrompt(text);
    this._updatePlayButton();
    this._syncAllUI(true);
  }

  setMode(nextMode) {
    this.mode = nextMode;
    this.timeline = buildTimeline(nextMode);
    this.modeWiredBtn.classList.toggle('active', nextMode === 'wired');
    this.modeWifiBtn.classList.toggle('active', nextMode === 'wifi');
    this.packetLab.setContext({ mode: nextMode, promptText: this.promptText });
    this._syncAllUI(true);
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    this.camRideBtn.classList.toggle('active', mode === 'ride');
    this.camOverviewBtn.classList.toggle('active', mode === 'overview');
    this.controls.enabled = mode === 'overview';
    if (mode === 'ride') {
      this.lookYaw = 0;
      this.lookPitch = 0;
      this.overviewFlight = null;
      document.querySelectorAll('.realm-btn').forEach((b) => b.classList.remove('active'));
    }
  }

  _flyOverviewTo(posArr, targetArr) {
    this.overviewFlight = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...posArr),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...targetArr),
      t: 0,
    };
  }

  setDrawerOpen(open) {
    this.drawerOpen = open;
    this.labDrawer.classList.toggle('closed', !open);
    this.toggleDrawerBtn.classList.toggle('active', open);
    this.minimapBox.classList.toggle('shifted', open);
    if (open && this.activeLab === 'probe') {
      setTimeout(() => this.probeLab.resize(), 60);
    }
  }

  openLab(labKey) {
    this.switchLab(labKey);
    this.setDrawerOpen(true);
  }

  switchLab(labKey) {
    this.activeLab = labKey;
    document.querySelectorAll('.dtab').forEach((t) => {
      const act = t.dataset.lab === labKey;
      t.classList.toggle('active', act);
      t.setAttribute('aria-selected', String(act));
    });
    const map = {
      probe: 'labPaneProbe',
      packet: 'labPanePacket',
      gpu: 'labPaneGpu',
      split: 'labPaneSplit',
      summary: 'labPaneSummary',
    };
    Object.entries(map).forEach(([k, id]) => {
      document.getElementById(id).classList.toggle('active', k === labKey);
    });
    if (labKey === 'probe') {
      setTimeout(() => this.probeLab.resize(), 40);
    }
  }

  stepBy(delta) {
    this.hasStarted = true;
    this.startOverlay.classList.add('hidden');
    this.miniChatCard.classList.remove('hidden');
    this.isPlaying = false;
    this._updatePlayButton();
    const { step } = this._getCurrentStepInfo();
    const targetIdx = Math.max(0, Math.min(this.timeline.steps.length - 1, step.index + delta));
    const target = this.timeline.steps[targetIdx];
    this.playTime = target.playStart + 0.25;
    this._syncAllUI(true);
  }

  jumpToBookmark(bookmarkKey) {
    const target = this.timeline.steps.find((s) => s.bookmark === bookmarkKey);
    if (!target) return;
    this.hasStarted = true;
    this.startOverlay.classList.add('hidden');
    this.miniChatCard.classList.remove('hidden');
    this.isPlaying = false;
    this.playTime = target.playEnd;
    this._updatePlayButton();
    this.openLab('split');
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

  _syncAllUI(force = false) {
    const { step, stepProgress, simMs } = this._getCurrentStepInfo();

    const fmtSec = (s) => {
      const m = Math.floor(s / 60);
      const sec = (s % 60).toFixed(1).padStart(4, '0');
      return `${String(m).padStart(2, '0')}:${sec}`;
    };
    this.playTimeReadout.textContent = `${fmtSec(this.playTime)} / ${fmtSec(this.timeline.totalPlaySec)}`;
    if (step.scaleMode === 'ns' && this.hasStarted) {
      this.simScaleLabel.textContent = '微觀奈秒尺度 (假設)';
      const nsDemo = (stepProgress * 1.0).toFixed(2);
      this.simTimeReadout.textContent = `${simMs.toFixed(2)} ms (局步 +${nsDemo} ns)`;
    } else {
      this.simScaleLabel.textContent = '示意真實耗時 (假設)';
      this.simTimeReadout.textContent = this.hasStarted ? `${simMs.toFixed(1)} ms` : '0.0 ms';
    }
    this.scrubber.value = this.playTime.toFixed(2);
    this.avatarFormBadge.textContent = FORM_LABELS[step.avatarForm] || '訊號化身';

    // Direction strip (always readable when paused!)
    const dirLabelMap = {
      request: '青色 · 送出 Prompt',
      compute: '翠綠 · 資料中心推論',
      response: '琥珀 · 回傳 AI 回答',
      parallel: '平行 · 螢幕顯示 ∥ GPU 續算',
    };
    this.directionBanner.className = `dir-strip ${step.direction}`;
    this.dirBadge.textContent = this.hasStarted ? dirLabelMap[step.direction] : '待命 · 請按 Enter 開始';
    this.dirFrom.textContent = step.fromLabel;
    this.dirTo.textContent = step.toLabel;

    if (force || step.index !== this.lastStepIndex) {
      this.lastStepIndex = step.index;
      this.stepIndexBadge.textContent = `${step.index + 1} / ${this.timeline.steps.length}`;
      this.stepTitle.textContent = step.title;
      this.stepSummary.textContent = step.summary;
    }

    // Update Home PC Mini Chat AND Live 3D Monitor Screen Texture!
    const extraLan = this.timeline.mode === 'wifi' ? 4.5 : 0;
    const shown = this.hasStarted
      ? RESPONSE_SEGMENTS.filter((s) => simMs >= this.timeline.firstTokenMs + s.displayedMsOffset + extraLan - 0.1)
      : [];
    const replyText = shown.map((s) => s.text).join('');
    const finished = shown.length === RESPONSE_SEGMENTS.length;

    this.world3d.updateMonitorTexture(
      this.promptText,
      replyText,
      !this.hasStarted
        ? 'TLS 1.3 READY'
        : finished
          ? `DONE · TTFT ${this.timeline.firstDisplayMs.toFixed(1)}ms`
          : `${this.mode.toUpperCase()} · ${simMs.toFixed(1)}ms`
    );

    if (this.hasStarted) {
      this.chatLog.innerHTML = `
        <div class="chat-msg user"><span class="who">你</span><p>${this.promptText}</p></div>
        <div class="chat-msg ai"><span class="who">AI</span><p>${
          shown.length === 0
            ? '<span style="color:#94a3b8">訊號穿梭主機板 / CPU / 網路 / GPU 中...</span>'
            : `${replyText}${finished ? '' : '<span class="stream-cursor">▍</span>'}`
        }</p></div>
      `;
    }

    // Sync Split-Screen Lab + Parallel Gantt + Summary
    this.splitLab.update({
      timeline: this.timeline,
      step,
      simMs: this.hasStarted ? simMs : 0,
      promptText: this.promptText,
    });
    this._renderGanttAndSummary(this.hasStarted ? simMs : 0);
  }

  _renderGanttAndSummary(simMs) {
    const tl = this.timeline;
    const maxMs = tl.totalStreamMs;
    const playheadPct = Math.max(0, Math.min(100, (simMs / maxMs) * 100));

    this.ganttModeBadge.textContent = tl.mode === 'wifi' ? 'Wi-Fi 6 (5GHz)' : '有線 1000BASE-T';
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
      ? '切換為 Wi-Fi 再跑一次 ➔'
      : '切換為有線再跑一次 ➔';

    this.summaryGrid.innerHTML = `
      <div class="sum-item featured">
        <span>按下 Enter ➔ 3D 螢幕亮出第一段文字（TTFT 示意總等待）</span>
        <strong class="mono amber">${tl.firstDisplayMs.toFixed(1)} ms</strong>
        <p>目前路徑：<strong>${tl.mode === 'wifi' ? 'Wi-Fi 6 無線' : '有線 1000BASE-T'}</strong>（假設 TCP + TLS 1.3 已建立；有線雙向快約 9.0 ms）。</p>
      </div>
      <div class="sum-item">
        <span>本次耗時最長的階段</span>
        <strong class="mono emerald">${tl.longestPhase.durationMs.toFixed(1)} ms（佔 ${tl.longestPhase.ratioPct}%）</strong>
        <p>${tl.longestPhase.name}：遠超奈秒級主機板走線與毫秒級光纖，是大模型等待時間的核心瓶頸。</p>
      </div>
      <div class="sum-item">
        <span>「首字算出」vs「首段顯示」中間落差</span>
        <strong class="mono cyan">+${tl.betweenTokenAndScreenMs.toFixed(1)} ms</strong>
        <p>首字於 ${tl.firstTokenMs.toFixed(1)} ms 算出，經 SSE 封裝、TLS 加密、光纖回程、區網與螢幕繪製後於 ${tl.firstDisplayMs.toFixed(1)} ms 呈現。</p>
      </div>
    `;
  }

  _updateRideCamera(pos, tangent, step, dt) {
    // First-person rollercoaster chase camera with smooth free-look orbit around the signal!
    const backDist = step.realm === 'cpu' ? 5.6 : step.index >= 16 ? 7.2 : 6.4;
    const upLift = step.realm === 'cpu' ? 2.1 : 2.3;

    // Apply user's free-look yaw/pitch around the signal heading
    const horiz = new THREE.Vector3(tangent.x, 0, tangent.z);
    if (horiz.lengthSq() < 0.001) horiz.set(1, 0, 0);
    horiz.normalize();
    horiz.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.lookYaw);

    const desiredPos = pos.clone()
      .addScaledVector(horiz, -backDist)
      .add(new THREE.Vector3(0, upLift + this.lookPitch * 4.5, 0));

    // When returning to Home Monitor at steps 16-17, frame the 3D Monitor screen straight-on!
    const desiredLook = step.index >= 16
      ? new THREE.Vector3(-7.2, 4.6, -1.0)
      : pos.clone().addScaledVector(horiz, 6.5).add(new THREE.Vector3(0, -this.lookPitch * 2.5, 0));

    const k = Math.min(1, dt * 6.5);
    this.smoothCamPos.lerp(desiredPos, k);
    this.smoothLookAt.lerp(desiredLook, k);
    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);
  }

  _startLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsedSec += dt;

      if (this.isPlaying) {
        this.playTime += dt;
        if (this.playTime >= this.timeline.totalPlaySec) {
          this.playTime = this.timeline.totalPlaySec;
          this.isPlaying = false;
          this._updatePlayButton();
          this.openLab('summary'); // Automatically present final wait-time summary at journey end!
        }
        this._syncAllUI(false);
      }

      const { step, stepProgress } = this._getCurrentStepInfo();
      const curve = this.world3d.tracks[step.trackSeg] || this.world3d.tracks.kbd_to_usb;
      const u = THREE.MathUtils.clamp(stepProgress, 0.001, 0.999);
      const pos = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);

      // Update shapeshifting 3D Signal Avatar & animated 3D world devices
      this.avatar.update({
        pos,
        tangent: tan,
        form: step.avatarForm,
        direction: step.direction,
        clockSec: this.elapsedSec,
      });
      this.world3d.updateWorld(this.elapsedSec, this.hasStarted ? step : null, stepProgress, this.mode);

      // Camera Update
      if (!this.hasStarted && this.cameraMode === 'ride') {
        // Gentle idle breathing framing the 3D Home Desk Monitor & Keyboard before Enter is pressed
        this.camera.position.set(5.5 + Math.sin(this.elapsedSec * 0.4) * 0.6, 5.2, 11.2);
        this.camera.lookAt(-3.2, 3.0, 1.2);
      } else if (this.cameraMode === 'ride') {
        this._updateRideCamera(pos, tan, step, dt);
      } else {
        if (this.overviewFlight) {
          this.overviewFlight.t = Math.min(1, this.overviewFlight.t + dt * 1.6);
          const e = 1 - Math.pow(1 - this.overviewFlight.t, 3);
          this.camera.position.lerpVectors(this.overviewFlight.startPos, this.overviewFlight.endPos, e);
          this.controls.target.lerpVectors(this.overviewFlight.startTarget, this.overviewFlight.endTarget, e);
          if (this.overviewFlight.t >= 1) this.overviewFlight = null;
        }
        this.controls.update();
      }

      this.minimap.render({
        avatarPos: pos,
        avatarTangent: tan,
        mode: this.mode,
        direction: step.direction,
      });

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__signalSim3D = new SignalSimulator3DApp();
});
