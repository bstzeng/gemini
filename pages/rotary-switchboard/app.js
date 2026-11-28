(() => {
  'use strict';

  // ==================== CONSTANTS ====================
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DIAL_CX = 180;
  const DIAL_CY = 180;
  const HOLE_ORBIT = 116;
  const HOLE_RADIUS = 18.5;
  const STOP_ANGLE_DEG = 34;

  const DIAL_DIGITS = [
    { digit: '1', pulses: 1, alpha: '', angle: -30 },
    { digit: '2', pulses: 2, alpha: 'ABC', angle: -57 },
    { digit: '3', pulses: 3, alpha: 'DEF', angle: -84 },
    { digit: '4', pulses: 4, alpha: 'GHI', angle: -111 },
    { digit: '5', pulses: 5, alpha: 'JKL', angle: -138 },
    { digit: '6', pulses: 6, alpha: 'MNO', angle: -165 },
    { digit: '7', pulses: 7, alpha: 'PRS', angle: -192 },
    { digit: '8', pulses: 8, alpha: 'TUV', angle: -219 },
    { digit: '9', pulses: 9, alpha: 'WXY', angle: -246 },
    { digit: '0', pulses: 10, alpha: 'OPER', angle: -273 }
  ];

  const DTMF_ROWS = [697, 770, 852, 941];
  const DTMF_COLS = [1209, 1336, 1477];
  const DTMF_KEYS = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['*', '0', '#']
  ];
  const DTMF_ALPHA = {
    '1': '', '2': 'ABC', '3': 'DEF',
    '4': 'GHI', '5': 'JKL', '6': 'MNO',
    '7': 'PRS', '8': 'TUV', '9': 'WXY',
    '*': 'STAR', '0': 'OPER', '#': 'POUND'
  };
  const DTMF_FREQ_MAP = {};
  DTMF_KEYS.forEach((row, r) => {
    row.forEach((key, c) => {
      DTMF_FREQ_MAP[key] = [DTMF_ROWS[r], DTMF_COLS[c]];
    });
  });

  const SB_DESTINATIONS = [
    { id: 0, code: '1', name: '市長室', eng: 'MAYOR OFFICE' },
    { id: 1, code: '2', name: '氣象局', eng: 'WEATHER BUREAU' },
    { id: 2, code: '3', name: '鐵路局', eng: 'RAILWAY CTRL' },
    { id: 3, code: '4', name: '電報局', eng: 'TELEGRAPH HQ' }
  ];
  const SB_CALLER_CODES = ['A', 'B', 'C', 'D'];
  const CORD_COLORS = ['#c43f3f', '#dba12b', '#2f9e66', '#457db8'];
  const SB_STORAGE_KEY = 'rotary_switchboard_best_v1';

  // ==================== DOM REFERENCES ====================
  const muteBtn = document.getElementById('muteBtn');
  const muteBtnText = document.getElementById('muteBtnText');

  const tabDialBtn = document.getElementById('tabDialBtn');
  const tabSwitchBtn = document.getElementById('tabSwitchBtn');
  const tabGuideBtn = document.getElementById('tabGuideBtn');
  const panelDial = document.getElementById('panelDial');
  const panelSwitch = document.getElementById('panelSwitch');
  const panelGuide = document.getElementById('panelGuide');

  const hookBtn = document.getElementById('hookBtn');
  const hookStatusText = document.getElementById('hookStatusText');
  const hookLamp = document.getElementById('hookLamp');
  const lineStatusBadge = document.getElementById('lineStatusBadge');
  const modePulseBtn = document.getElementById('modePulseBtn');
  const modeDtmfBtn = document.getElementById('modeDtmfBtn');

  const dialSvg = document.getElementById('dialSvg');
  const dialRotorGroup = document.getElementById('dialRotorGroup');
  const dialNumbersGroup = document.getElementById('dialNumbersGroup');
  const dialHolesGroup = document.getElementById('dialHolesGroup');
  const dialHintText = document.getElementById('dialHintText');

  const dialedDisplay = document.getElementById('dialedDisplay');
  const callResultBox = document.getElementById('callResultBox');
  const clearNumBtn = document.getElementById('clearNumBtn');
  const redialBtn = document.getElementById('redialBtn');
  const hangupBtn = document.getElementById('hangupBtn');

  const pulseScopeCanvas = document.getElementById('pulseScopeCanvas');
  const scopeModeLabel = document.getElementById('scopeModeLabel');
  const pulseLed = document.getElementById('pulseLed');
  const pulseCountDisplay = document.getElementById('pulseCountDisplay');
  const freqReadout = document.getElementById('freqReadout');
  const dtmfMatrix = document.getElementById('dtmfMatrix');
  const dtmfOverlayNotice = document.getElementById('dtmfOverlayNotice');

  const shiftStartBtn = document.getElementById('shiftStartBtn');
  const shiftResetBtn = document.getElementById('shiftResetBtn');
  const sbTimer = document.getElementById('sbTimer');
  const sbScore = document.getElementById('sbScore');
  const sbCombo = document.getElementById('sbCombo');
  const sbCompleted = document.getElementById('sbCompleted');
  const sbMissed = document.getElementById('sbMissed');
  const sbBest = document.getElementById('sbBest');
  const switchboardStage = document.getElementById('switchboardStage');
  const cordSvg = document.getElementById('cordSvg');
  const callerSlots = document.getElementById('callerSlots');
  const destSlots = document.getElementById('destSlots');
  const sbInstruction = document.getElementById('sbInstruction');
  const sbOverlay = document.getElementById('sbOverlay');
  const sbOverlayTitle = document.getElementById('sbOverlayTitle');
  const sbOverlayBody = document.getElementById('sbOverlayBody');
  const sbOverlayBtn = document.getElementById('sbOverlayBtn');

  const guideDemoPulse = document.getElementById('guideDemoPulse');
  const guideDemoDtmf = document.getElementById('guideDemoDtmf');
  const guideDemoSwitch = document.getElementById('guideDemoSwitch');

  // ==================== WEB AUDIO ENGINE ====================
  class TelecomAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.masterGain = null;
      this.dialToneNodes = null;
      this.activeTimers = [];
    }

    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(flag) {
      this.muted = flag;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(flag ? 0 : 0.72, this.ctx.currentTime, 0.02);
      }
    }

    startDialTone() {
      const ctx = this.ensure();
      if (!ctx) return;
      this.stopDialTone();
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.04);
      g.connect(this.masterGain);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.value = 350;
      o2.frequency.value = 440;
      o1.connect(g);
      o2.connect(g);
      o1.start(now);
      o2.start(now);
      this.dialToneNodes = { o1, o2, g };
    }

    stopDialTone() {
      if (!this.dialToneNodes || !this.ctx) return;
      const { o1, o2, g } = this.dialToneNodes;
      const now = this.ctx.currentTime;
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
        o1.stop(now + 0.05);
        o2.stop(now + 0.05);
      } catch (_) {}
      this.dialToneNodes = null;
    }

    playDualTone(f1, f2, duration = 0.2, volume = 0.14) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.012);
      g.gain.setValueAtTime(volume, now + Math.max(0.02, duration - 0.02));
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      g.connect(this.masterGain);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.value = f1;
      o2.frequency.value = f2;
      o1.connect(g);
      o2.connect(g);
      o1.start(now);
      o2.start(now);
      o1.stop(now + duration + 0.02);
      o2.stop(now + duration + 0.02);
    }

    playSingleTone(freq, duration = 0.2, volume = 0.14, type = 'sine') {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.01);
      g.gain.setValueAtTime(volume, now + Math.max(0.02, duration - 0.02));
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      g.connect(this.masterGain);

      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.connect(g);
      o.start(now);
      o.stop(now + duration + 0.02);
    }

    playPulseClick() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Filtered noise burst for mechanical governor escapement click
      const len = Math.floor(ctx.sampleRate * 0.018);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2100;
      filter.Q.value = 1.8;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);

      // Slight metallic body knock
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.015);
      og.gain.setValueAtTime(0.18, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.02);
    }

    playRatchetTick() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.01);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.014);
    }

    playHookClack(isOffHook) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(isOffHook ? 240 : 180, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.045);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    playTelephoneBell() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const dur = 0.52;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.001, now);
      out.gain.linearRampToValueAtTime(0.16, now + 0.02);
      out.gain.setValueAtTime(0.16, now + dur - 0.08);
      out.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      // Tremolo AM modulator (~18 Hz clapper)
      const modGain = ctx.createGain();
      modGain.gain.value = 0.55;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 18;
      const lfoScale = ctx.createGain();
      lfoScale.gain.value = 0.45;
      lfo.connect(lfoScale);
      lfoScale.connect(modGain.gain);

      const b1 = ctx.createOscillator();
      const b2 = ctx.createOscillator();
      b1.type = 'sine';
      b2.type = 'triangle';
      b1.frequency.value = 1420;
      b2.frequency.value = 2190;
      b1.connect(modGain);
      b2.connect(modGain);
      modGain.connect(out);
      out.connect(this.masterGain);

      lfo.start(now);
      b1.start(now);
      b2.start(now);
      lfo.stop(now + dur + 0.02);
      b1.stop(now + dur + 0.02);
      b2.stop(now + dur + 0.02);
    }

    playPlugInsert() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.055);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.065);
      setTimeout(() => this.playPulseClick(), 22);
    }

    playPlugUnplug() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.075);
    }

    playChime() {
      this.playSingleTone(880, 0.14, 0.12, 'sine');
      setTimeout(() => this.playSingleTone(1318.5, 0.22, 0.12, 'sine'), 90);
    }

    playErrorBuzz() {
      this.playSingleTone(175, 0.22, 0.16, 'sawtooth');
    }
  }

  const audio = new TelecomAudio();

  // ==================== APP STATE (TAB 1) ====================
  const dialState = {
    mode: 'pulse', // 'pulse' | 'dtmf'
    offHook: false,
    dialed: '',
    lastDialed: '117',
    isAnimating: false,
    currentAngle: 0,
    dragActive: false,
    dragDigitObj: null,
    dragStartPointerAngle: 0,
    dragLastRatchetAngle: 0,
    dragMaxAngle: 0,
    dragMoved: false,
    callTimers: [],
    autoEvalTimer: null,
    // Oscilloscope state
    scopeVoltage: 48, // 48 = Open/Break, 12 = Closed Loop Off-Hook
    scopeModeSignal: 'dc', // 'dc' | 'dtmf' | 'tone'
    scopeFreqs: [0, 0],
    scopeHistory: new Array(220).fill(48),
    pulseTotalThisDigit: 0,
    activeDtmfTimer: null
  };

  // ==================== TABS & MUTE ====================
  function switchTab(tabName) {
    const map = [
      { name: 'dial', btn: tabDialBtn, panel: panelDial },
      { name: 'switch', btn: tabSwitchBtn, panel: panelSwitch },
      { name: 'guide', btn: tabGuideBtn, panel: panelGuide }
    ];
    map.forEach((item) => {
      const isActive = item.name === tabName;
      item.btn.classList.toggle('active', isActive);
      item.btn.setAttribute('aria-selected', String(isActive));
      item.panel.classList.toggle('active', isActive);
    });
    if (tabName === 'switch') {
      requestAnimationFrame(drawSwitchboardCords);
    }
    if (tabName !== 'dial') {
      audio.stopDialTone();
    } else if (dialState.offHook && dialState.dialed.length === 0) {
      audio.startDialTone();
    }
  }

  tabDialBtn.addEventListener('click', () => switchTab('dial'));
  tabSwitchBtn.addEventListener('click', () => switchTab('switch'));
  tabGuideBtn.addEventListener('click', () => switchTab('guide'));

  muteBtn.addEventListener('click', () => {
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    muteBtn.setAttribute('aria-pressed', String(nextMuted));
    muteBtnText.textContent = nextMuted ? '🔇 靜音中' : '🔊 音效開啟';
  });

  // ==================== BUILD SVG ROTARY DIAL ====================
  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  function buildRotaryDial() {
    dialNumbersGroup.innerHTML = '';
    dialHolesGroup.innerHTML = '';

    // 1. Fixed number & letters underneath holes
    DIAL_DIGITS.forEach((d) => {
      const rad = degToRad(d.angle);
      const nx = DIAL_CX + Math.cos(rad) * HOLE_ORBIT;
      const ny = DIAL_CY + Math.sin(rad) * HOLE_ORBIT;

      // Subtle ring around fixed number
      dialNumbersGroup.appendChild(createSvgEl('circle', {
        cx: nx, cy: ny, r: 19,
        fill: '#fbf5e6', stroke: '#cbb48a', 'stroke-width': 1
      }));

      const numText = createSvgEl('text', {
        x: nx,
        y: d.alpha ? ny + 4 : ny + 7,
        'text-anchor': 'middle',
        class: 'dial-digit-text'
      });
      numText.textContent = d.digit;
      dialNumbersGroup.appendChild(numText);

      if (d.alpha) {
        const alphaText = createSvgEl('text', {
          x: nx,
          y: ny + 15,
          'text-anchor': 'middle',
          class: 'dial-alpha-text'
        });
        alphaText.textContent = d.alpha;
        dialNumbersGroup.appendChild(alphaText);
      }
    });

    // 2. Rotating Finger Wheel with cut-out holes via mask
    const defs = createSvgEl('defs');
    const mask = createSvgEl('mask', { id: 'fingerWheelMask' });
    mask.appendChild(createSvgEl('circle', { cx: DIAL_CX, cy: DIAL_CY, r: 146, fill: 'white' }));
    mask.appendChild(createSvgEl('circle', { cx: DIAL_CX, cy: DIAL_CY, r: 62, fill: 'black' }));
    DIAL_DIGITS.forEach((d) => {
      const rad = degToRad(d.angle);
      const hx = DIAL_CX + Math.cos(rad) * HOLE_ORBIT;
      const hy = DIAL_CY + Math.sin(rad) * HOLE_ORBIT;
      mask.appendChild(createSvgEl('circle', { cx: hx, cy: hy, r: HOLE_RADIUS, fill: 'black' }));
    });
    defs.appendChild(mask);
    dialHolesGroup.appendChild(defs);

    // Smoked metallic-acrylic finger plate
    dialHolesGroup.appendChild(createSvgEl('circle', {
      cx: DIAL_CX,
      cy: DIAL_CY,
      r: 145,
      fill: 'url(#acrylicWheelGrad)',
      stroke: 'rgba(242,213,139,0.55)',
      'stroke-width': 2,
      mask: 'url(#fingerWheelMask)'
    }));

    // Subtle decorative groove
    dialHolesGroup.appendChild(createSvgEl('circle', {
      cx: DIAL_CX,
      cy: DIAL_CY,
      r: 89,
      fill: 'none',
      stroke: 'rgba(255,245,220,0.16)',
      'stroke-width': 1,
      mask: 'url(#fingerWheelMask)'
    }));

    // Bevel rims + interactive hit targets for each finger hole
    DIAL_DIGITS.forEach((d) => {
      const rad = degToRad(d.angle);
      const hx = DIAL_CX + Math.cos(rad) * HOLE_ORBIT;
      const hy = DIAL_CY + Math.sin(rad) * HOLE_ORBIT;

      dialHolesGroup.appendChild(createSvgEl('circle', {
        cx: hx,
        cy: hy,
        r: HOLE_RADIUS,
        fill: 'none',
        stroke: 'rgba(242,213,139,0.72)',
        'stroke-width': 2
      }));

      const hit = createSvgEl('circle', {
        cx: hx,
        cy: hy,
        r: HOLE_RADIUS + 4,
        class: 'finger-hole-hit',
        'data-digit': d.digit,
        'aria-label': `數字 ${d.digit}`
      });
      dialHolesGroup.appendChild(hit);
    });
  }

  function setRotorAngle(deg) {
    dialState.currentAngle = deg;
    dialRotorGroup.setAttribute('transform', `rotate(${deg.toFixed(2)} ${DIAL_CX} ${DIAL_CY})`);
  }

  function getMaxAngleForDigit(digitObj) {
    return STOP_ANGLE_DEG - digitObj.angle;
  }

  function getPointerAngleDeg(evt) {
    const rect = dialSvg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(evt.clientY - cy, evt.clientX - cx) * 180) / Math.PI;
  }

  function normalizeDeltaDeg(delta) {
    let d = delta;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
  }

  // ==================== DIAL INTERACTION (DRAG & CLICK) ====================
  dialSvg.addEventListener('pointerdown', (evt) => {
    if (dialState.isAnimating) return;
    const hit = evt.target.closest('.finger-hole-hit');
    if (!hit) return;
    const digitStr = hit.getAttribute('data-digit');
    const digitObj = DIAL_DIGITS.find((item) => item.digit === digitStr);
    if (!digitObj) return;

    audio.ensure();
    if (!dialState.offHook) {
      setOffHook(true, true);
    }

    dialState.dragActive = true;
    dialState.dragDigitObj = digitObj;
    dialState.dragStartPointerAngle = getPointerAngleDeg(evt);
    dialState.dragLastRatchetAngle = 0;
    dialState.dragMaxAngle = getMaxAngleForDigit(digitObj);
    dialState.dragMoved = false;
    dialSvg.setPointerCapture(evt.pointerId);
    evt.preventDefault();
  });

  dialSvg.addEventListener('pointermove', (evt) => {
    if (!dialState.dragActive || !dialState.dragDigitObj) return;
    const curPtr = getPointerAngleDeg(evt);
    const step = normalizeDeltaDeg(curPtr - dialState.dragStartPointerAngle);
    dialState.dragStartPointerAngle = curPtr;

    const nextAngle = Math.max(0, Math.min(dialState.dragMaxAngle, dialState.currentAngle + step));
    if (Math.abs(nextAngle - dialState.currentAngle) > 0.3) {
      if (nextAngle > 6) dialState.dragMoved = true;
      setRotorAngle(nextAngle);
      if (nextAngle - dialState.dragLastRatchetAngle >= 24) {
        dialState.dragLastRatchetAngle = nextAngle;
        audio.playRatchetTick();
      }
    }
  });

  function finishDrag(evt) {
    if (!dialState.dragActive || !dialState.dragDigitObj) return;
    const digitObj = dialState.dragDigitObj;
    const maxAngle = dialState.dragMaxAngle;
    const moved = dialState.dragMoved;
    dialState.dragActive = false;
    dialState.dragDigitObj = null;
    try {
      dialSvg.releasePointerCapture(evt.pointerId);
    } catch (_) {}

    if (!moved && dialState.currentAngle < 8) {
      // Treat as tap/click -> smoothly wind to stop then spring back!
      triggerAutoWindDigit(digitObj);
    } else if (dialState.currentAngle >= maxAngle * 0.82) {
      // Reached finger stop -> spring back and transmit!
      springBackAndEmit(digitObj, dialState.currentAngle);
    } else {
      // Released too early -> silent spring return
      dialHintText.innerHTML = '⚠️ 未轉到黃銅檔片，撥號未成立！請轉到底再放開，或直接點擊數字孔。';
      springBackSilent(dialState.currentAngle);
    }
  }

  dialSvg.addEventListener('pointerup', finishDrag);
  dialSvg.addEventListener('pointercancel', finishDrag);

  function triggerAutoWindDigit(digitObj) {
    if (dialState.isAnimating) return;
    if (!dialState.offHook) setOffHook(true, true);
    dialState.isAnimating = true;
    const target = getMaxAngleForDigit(digitObj);
    const startAngle = dialState.currentAngle;
    const windDuration = 180 + digitObj.pulses * 26;
    const startTs = performance.now();
    let lastTick = startAngle;

    function windFrame(now) {
      const t = Math.min(1, (now - startTs) / windDuration);
      const ease = 1 - Math.pow(1 - t, 3);
      const ang = startAngle + (target - startAngle) * ease;
      setRotorAngle(ang);
      if (ang - lastTick >= 28) {
        lastTick = ang;
        audio.playRatchetTick();
      }
      if (t < 1) {
        requestAnimationFrame(windFrame);
      } else {
        setTimeout(() => springBackAndEmit(digitObj, target), 55);
      }
    }
    requestAnimationFrame(windFrame);
  }

  function springBackSilent(fromAngle) {
    dialState.isAnimating = true;
    const startTs = performance.now();
    const dur = Math.max(140, (fromAngle / 300) * 420);
    function frame(now) {
      const t = Math.min(1, (now - startTs) / dur);
      setRotorAngle(fromAngle * (1 - t));
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        setRotorAngle(0);
        dialState.isAnimating = false;
      }
    }
    requestAnimationFrame(frame);
  }

  function springBackAndEmit(digitObj, fromAngle) {
    dialState.isAnimating = true;
    audio.stopDialTone();
    clearCallTimers();

    if (dialState.mode === 'dtmf') {
      // In DTMF mode, still return the wheel briskly AND emit authentic dual-tone beep!
      emitDtmfKey(digitObj.digit, false);
      const startTs = performance.now();
      const dur = Math.max(200, (fromAngle / 300) * 460);
      function frame(now) {
        const t = Math.min(1, (now - startTs) / dur);
        setRotorAngle(fromAngle * (1 - t));
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          setRotorAngle(0);
          dialState.isAnimating = false;
          registerDialedDigit(digitObj.digit);
        }
      }
      requestAnimationFrame(frame);
      return;
    }

    // Authentic Pulse Dialing: 10 pulses per second (100ms per pulse, 60ms break / 40ms make)
    const pulses = digitObj.pulses;
    const pulsePeriodMs = 100;
    const returnDuration = pulses * pulsePeriodMs + 130;
    const startTs = performance.now();
    let pulsesFired = 0;

    dialState.scopeModeSignal = 'dc';
    dialState.pulseTotalThisDigit = 0;
    pulseCountDisplay.textContent = `發送脈衝 0 / ${pulses}`;
    freqReadout.textContent = '10 PPS LOOP BREAK';

    function frame(now) {
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / returnDuration);
      setRotorAngle(fromAngle * (1 - t));

      const shouldHaveFired = Math.min(pulses, Math.floor((elapsed - 20) / pulsePeriodMs) + 1);
      while (pulsesFired < shouldHaveFired && elapsed >= 20) {
        pulsesFired++;
        fireOneLoopPulse(pulsesFired, pulses);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        setRotorAngle(0);
        dialState.isAnimating = false;
        dialState.scopeVoltage = 12;
        pulseLed.classList.remove('lit');
        freqReadout.textContent = '12V DC LOOP CLOSED';
        registerDialedDigit(digitObj.digit);
      }
    }
    requestAnimationFrame(frame);
  }

  function fireOneLoopPulse(idx, total) {
    audio.playPulseClick();
    dialState.scopeVoltage = 48; // Break = Open circuit = 48V
    pulseLed.classList.add('lit');
    pulseCountDisplay.textContent = `發送脈衝 ${idx} / ${total}`;
    setTimeout(() => {
      if (dialState.offHook) {
        dialState.scopeVoltage = 12; // Make = Closed loop = 12V
      }
      pulseLed.classList.remove('lit');
    }, 58);
  }

  // ==================== HOOK SWITCH & CALL ROUTING ====================
  function clearCallTimers() {
    dialState.callTimers.forEach((id) => clearTimeout(id));
    dialState.callTimers = [];
    if (dialState.autoEvalTimer) {
      clearTimeout(dialState.autoEvalTimer);
      dialState.autoEvalTimer = null;
    }
  }

  function scheduleCall(fn, ms) {
    const id = setTimeout(fn, ms);
    dialState.callTimers.push(id);
    return id;
  }

  function setOffHook(offHook, silentDialTone = false) {
    clearCallTimers();
    dialState.offHook = offHook;
    hookBtn.setAttribute('aria-pressed', String(offHook));
    hookLamp.classList.toggle('lit', offHook);

    if (offHook) {
      audio.playHookClack(true);
      hookStatusText.textContent = '放下聽筒（掛斷 ON-HOOK）';
      lineStatusBadge.textContent = '離機 OFF-HOOK • 12V 迴路接通';
      lineStatusBadge.className = 'line-badge off-hook';
      dialState.scopeVoltage = 12;
      dialState.scopeModeSignal = 'tone';
      dialState.scopeFreqs = [350, 440];
      freqReadout.textContent = '350 + 440 Hz 撥號音';
      if (!silentDialTone) {
        audio.startDialTone();
        callResultBox.innerHTML = '📞 聽筒已拿起！聽到標準 <strong>350 + 440 Hz 撥號音</strong>，請開始轉動轉盤撥號。';
      }
    } else {
      audio.stopDialTone();
      audio.playHookClack(false);
      hookStatusText.textContent = '拿起聽筒（OFF-HOOK）';
      lineStatusBadge.textContent = '掛機 ON-HOOK • 48V 待機';
      lineStatusBadge.className = 'line-badge on-hook';
      dialState.dialed = '';
      dialedDisplay.textContent = '---';
      dialState.scopeVoltage = 48;
      dialState.scopeModeSignal = 'dc';
      dialState.scopeFreqs = [0, 0];
      pulseCountDisplay.textContent = '待機 0 次脈衝';
      freqReadout.textContent = '48V DC OPEN';
      callResultBox.innerHTML = '已掛斷聽筒。拿起聽筒可聽見撥號音，或點擊下方 1958 特殊號碼簿快速體驗！';
    }
  }

  hookBtn.addEventListener('click', () => setOffHook(!dialState.offHook));
  hangupBtn.addEventListener('click', () => setOffHook(false));

  clearNumBtn.addEventListener('click', () => {
    clearCallTimers();
    dialState.dialed = '';
    dialedDisplay.textContent = '---';
    if (dialState.offHook) {
      audio.startDialTone();
      dialState.scopeModeSignal = 'tone';
      dialState.scopeFreqs = [350, 440];
      freqReadout.textContent = '350 + 440 Hz 撥號音';
      callResultBox.textContent = '號碼已清除，請重新撥號。';
    }
  });

  redialBtn.addEventListener('click', () => {
    if (dialState.isAnimating) return;
    autoDialSequence(dialState.lastDialed || '117');
  });

  function setDialMode(mode) {
    dialState.mode = mode;
    modePulseBtn.classList.toggle('active', mode === 'pulse');
    modeDtmfBtn.classList.toggle('active', mode === 'dtmf');
    if (mode === 'pulse') {
      scopeModeLabel.textContent = 'PULSE 10 PPS 脈衝波';
      dtmfOverlayNotice.textContent = '目前為脈衝模式（仍可點按鍵試聽 DTMF）';
    } else {
      scopeModeLabel.textContent = 'DTMF 雙音多頻疊加波';
      dtmfOverlayNotice.textContent = 'DTMF 啟用中 • 轉盤與按鍵同步發音';
    }
  }

  modePulseBtn.addEventListener('click', () => setDialMode('pulse'));
  modeDtmfBtn.addEventListener('click', () => setDialMode('dtmf'));

  function registerDialedDigit(ch) {
    dialState.dialed += ch;
    dialedDisplay.textContent = dialState.dialed;
    if (dialState.dialed.length >= 1) {
      dialState.lastDialed = dialState.dialed;
    }

    if (dialState.autoEvalTimer) clearTimeout(dialState.autoEvalTimer);

    // Immediate matches for known special numbers
    if (['117', '119', '888', '104'].includes(dialState.dialed)) {
      routeCall(dialState.dialed);
    } else if (dialState.dialed === '0') {
      dialState.autoEvalTimer = setTimeout(() => {
        if (dialState.dialed === '0') routeCall('0');
      }, 1100);
    } else if (dialState.dialed.length >= 3) {
      dialState.autoEvalTimer = setTimeout(() => {
        routeCall(dialState.dialed);
      }, 900);
    }
  }

  function routeCall(num) {
    clearCallTimers();
    audio.stopDialTone();
    lineStatusBadge.textContent = `撥通中 ${num} • 振鈴 440+480 Hz`;
    lineStatusBadge.className = 'line-badge off-hook';
    callResultBox.innerHTML = `🔔 正在呼叫 <strong>${num}</strong>… 聽見回鈴音（440 + 480 Hz）`;

    // Play 2 crisp ringback bursts (440 + 480 Hz)
    const playRingback = () => {
      dialState.scopeModeSignal = 'tone';
      dialState.scopeFreqs = [440, 480];
      freqReadout.textContent = '440 + 480 Hz 回鈴音';
      audio.playDualTone(440, 480, 0.95, 0.11);
    };

    playRingback();
    scheduleCall(() => {
      dialState.scopeModeSignal = 'dc';
      dialState.scopeVoltage = 12;
      freqReadout.textContent = 'RINGBACK PAUSE';
    }, 960);

    scheduleCall(() => {
      if (!dialState.offHook) return;
      if (num === '117') {
        answer117TimeService();
      } else if (num === '119') {
        answer119TestLine();
      } else if (num === '888') {
        answer888SecretMessage();
      } else if (num === '104') {
        answer104Directory();
      } else if (num === '0') {
        answer0Operator();
      } else {
        answerUnknownNumber(num);
      }
    }, 1550);
  }

  function answer117TimeService() {
    lineStatusBadge.textContent = '已接通 • 117 中原標準報時台';
    lineStatusBadge.className = 'line-badge connected';
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    callResultBox.innerHTML = `🕒 <strong>【117 報時台】</strong>「下面音響，中原標準時間 <strong>${hh} 點 ${mm} 分 ${ss} 秒</strong>：嘟—嘟—嘟—逼！」`;

    // Classic 3 short 800Hz pips + 1 long 1000Hz pip
    [0, 450, 900].forEach((delay) => {
      scheduleCall(() => {
        dialState.scopeModeSignal = 'tone';
        dialState.scopeFreqs = [800, 0];
        freqReadout.textContent = '800 Hz 報時預備音';
        audio.playSingleTone(800, 0.14, 0.15);
      }, delay);
    });
    scheduleCall(() => {
      dialState.scopeModeSignal = 'tone';
      dialState.scopeFreqs = [1000, 0];
      freqReadout.textContent = '1000 Hz 整點報時基準音';
      audio.playSingleTone(1000, 0.55, 0.18);
    }, 1350);
    scheduleCall(() => {
      dialState.scopeModeSignal = 'dc';
      freqReadout.textContent = '12V DC CONNECTED';
    }, 1950);
  }

  function answer119TestLine() {
    lineStatusBadge.textContent = '已接通 • 119 機房線路測試';
    lineStatusBadge.className = 'line-badge connected';
    callResultBox.innerHTML = '🔧 <strong>【119 機房測試音專線】</strong>正在發送 1004 Hz 標準毫瓦基準音（0 dBm）… 迴路電阻 380Ω，通話品質優良！';
    dialState.scopeModeSignal = 'tone';
    dialState.scopeFreqs = [1004, 0];
    freqReadout.textContent = '1004 Hz MILLIWATT TEST';
    audio.playSingleTone(1004, 1.35, 0.14);
    scheduleCall(() => {
      dialState.scopeModeSignal = 'dc';
      freqReadout.textContent = 'TEST PASS • 0 dBm';
    }, 1400);
  }

  function answer888SecretMessage() {
    lineStatusBadge.textContent = '已接通 • 888 神秘留言信箱';
    lineStatusBadge.className = 'line-badge connected';
    callResultBox.innerHTML = '📼 <strong>【1958 台北機房神秘留言】</strong>「滋…如果你聽到這段錄音，代表這台 500 型電木轉盤機依然健在！別忘了去『限時人工接線生』幫氣象局轉接重要颱風電報喔！」';
    // Vintage chime chord progression
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      scheduleCall(() => {
        dialState.scopeModeSignal = 'tone';
        dialState.scopeFreqs = [f, f * 0.5];
        freqReadout.textContent = `${Math.round(f)} Hz CHIME`;
        audio.playDualTone(f, f * 0.5, 0.28, 0.1);
      }, idx * 210);
    });
    scheduleCall(() => {
      dialState.scopeModeSignal = 'dc';
      freqReadout.textContent = 'VOICE MAIL END';
    }, 1000);
  }

  function answer104Directory() {
    lineStatusBadge.textContent = '已接通 • 104 人工查號台';
    lineStatusBadge.className = 'line-badge connected';
    callResultBox.innerHTML = '📋 <strong>【104 查號台】</strong>「您好！本局彩蛋專線包含：<strong>117</strong> 報時台、<strong>119</strong> 機房測試音、<strong>888</strong> 1958 神秘留言，以及直撥 <strong>0</strong> 呼叫人工總機喔！」';
    audio.playChime();
    freqReadout.textContent = 'OPERATOR CONNECTED';
  }

  function answer0Operator() {
    lineStatusBadge.textContent = '已接通 • 0 號人工總機';
    lineStatusBadge.className = 'line-badge connected';
    callResultBox.innerHTML = '👩‍💼 <strong>【總機小姐】</strong>「台北中央總機您好，現在正是高峰時段，正缺一位接線生！<button type="button" id="jumpSwitchInline" class="mini-btn" style="margin-left:8px;">立即前往交換台值班 →</button>」';
    audio.playChime();
    const btn = document.getElementById('jumpSwitchInline');
    if (btn) btn.addEventListener('click', () => switchTab('switch'));
  }

  function answerUnknownNumber(num) {
    lineStatusBadge.textContent = '無法接通 • 空號 / 忙線';
    lineStatusBadge.className = 'line-badge on-hook';
    callResultBox.innerHTML = `🚫 您撥的號碼 <strong>${num}</strong> 目前為空號或忙線（SIT 三音警告 + 480/620 Hz 忙線音）。請試著撥打 <strong>117、119、888、104 或 0</strong>！`;

    // SIT Tri-tone: 950 -> 1400 -> 1800 Hz
    const sit = [950, 1400, 1800];
    sit.forEach((f, i) => {
      scheduleCall(() => {
        dialState.scopeModeSignal = 'tone';
        dialState.scopeFreqs = [f, 0];
        freqReadout.textContent = `SIT ${f} Hz`;
        audio.playSingleTone(f, 0.25, 0.13);
      }, i * 260);
    });
    // Followed by 2 busy bursts (480 + 620 Hz)
    [920, 1620].forEach((delay) => {
      scheduleCall(() => {
        dialState.scopeModeSignal = 'tone';
        dialState.scopeFreqs = [480, 620];
        freqReadout.textContent = '480 + 620 Hz 忙線音';
        audio.playDualTone(480, 620, 0.36, 0.12);
      }, delay);
    });
    scheduleCall(() => {
      dialState.scopeModeSignal = 'dc';
      freqReadout.textContent = 'LINE BUSY';
    }, 2050);
  }

  // Auto-dial sequence helper (for directory chips & guide demos)
  function autoDialSequence(numStr) {
    if (dialState.isAnimating) return;
    clearCallTimers();
    dialState.dialed = '';
    dialedDisplay.textContent = '---';
    if (!dialState.offHook) setOffHook(true, true);

    const chars = String(numStr).split('');
    let idx = 0;

    function nextChar() {
      if (idx >= chars.length) return;
      const ch = chars[idx++];
      const digitObj = DIAL_DIGITS.find((d) => d.digit === ch);
      if (!digitObj) {
        nextChar();
        return;
      }
      if (dialState.mode === 'dtmf') {
        emitDtmfKey(ch, true);
        scheduleCall(nextChar, 320);
      } else {
        triggerAutoWindDigit(digitObj);
        const waitMs = 180 + digitObj.pulses * 26 + 65 + digitObj.pulses * 100 + 240;
        scheduleCall(nextChar, waitMs);
      }
    }
    nextChar();
  }

  document.querySelectorAll('.dir-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const num = btn.getAttribute('data-dial');
      if (num) autoDialSequence(num);
    });
  });

  // ==================== BUILD DTMF MATRIX ====================
  function buildDtmfMatrix() {
    dtmfMatrix.innerHTML = '';
    DTMF_KEYS.forEach((row, r) => {
      const rowFreq = DTMF_ROWS[r];
      const hdr = document.createElement('span');
      hdr.className = 'freq-hdr';
      hdr.dataset.rowFreq = String(rowFreq);
      hdr.textContent = String(rowFreq);
      dtmfMatrix.appendChild(hdr);

      row.forEach((key, c) => {
        const colFreq = DTMF_COLS[c];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dtmf-key';
        btn.dataset.key = key;
        btn.dataset.rowFreq = String(rowFreq);
        btn.dataset.colFreq = String(colFreq);
        btn.innerHTML = `<strong>${key}</strong><small>${DTMF_ALPHA[key] || '&nbsp;'}</small>`;
        btn.addEventListener('click', () => {
          audio.ensure();
          if (!dialState.offHook) setOffHook(true, true);
          emitDtmfKey(key, true);
        });
        dtmfMatrix.appendChild(btn);
      });
    });
  }

  function emitDtmfKey(key, shouldRegister = true) {
    const pair = DTMF_FREQ_MAP[key];
    if (!pair) return;
    const [fRow, fCol] = pair;
    audio.stopDialTone();
    audio.playDualTone(fRow, fCol, 0.22, 0.14);

    dialState.scopeModeSignal = 'dtmf';
    dialState.scopeFreqs = [fRow, fCol];
    freqReadout.textContent = `${fRow} Hz + ${fCol} Hz`;
    pulseCountDisplay.textContent = `DTMF 鍵 [${key}] 雙音疊加`;
    pulseLed.classList.add('lit');

    // Highlight matrix headers and key
    document.querySelectorAll('.freq-hdr.active, .dtmf-key.active').forEach((el) => el.classList.remove('active'));
    const rHdr = document.querySelector(`.freq-hdr[data-row-freq="${fRow}"]`);
    const cHdr = document.querySelector(`.freq-hdr[data-col-freq="${fCol}"]`);
    const kBtn = document.querySelector(`.dtmf-key[data-key="${key}"]`);
    if (rHdr) rHdr.classList.add('active');
    if (cHdr) cHdr.classList.add('active');
    if (kBtn) kBtn.classList.add('active');

    if (dialState.activeDtmfTimer) clearTimeout(dialState.activeDtmfTimer);
    dialState.activeDtmfTimer = setTimeout(() => {
      document.querySelectorAll('.freq-hdr.active, .dtmf-key.active').forEach((el) => el.classList.remove('active'));
      pulseLed.classList.remove('lit');
      if (dialState.scopeModeSignal === 'dtmf') {
        dialState.scopeModeSignal = 'dc';
      }
    }, 260);

    if (shouldRegister) {
      registerDialedDigit(key);
    }
  }

  // Physical keyboard support on Tab 1
  window.addEventListener('keydown', (evt) => {
    if (!panelDial.classList.contains('active')) return;
    if (evt.metaKey || evt.ctrlKey || evt.altKey) return;
    if (/^[0-9]$/.test(evt.key)) {
      if (dialState.mode === 'dtmf') {
        if (!dialState.offHook) setOffHook(true, true);
        emitDtmfKey(evt.key, true);
      } else {
        const d = DIAL_DIGITS.find((item) => item.digit === evt.key);
        if (d) triggerAutoWindDigit(d);
      }
    } else if (evt.key === '*' || evt.key === '#') {
      if (!dialState.offHook) setOffHook(true, true);
      emitDtmfKey(evt.key, true);
    } else if (evt.key === 'Escape') {
      setOffHook(false);
    }
  });

  // ==================== OSCILLOSCOPE ANIMATION ====================
  const scopeCtx = pulseScopeCanvas.getContext('2d');
  let scopePhase = 0;

  function renderOscilloscope() {
    const w = pulseScopeCanvas.width;
    const h = pulseScopeCanvas.height;

    // Background + phosphor grid
    scopeCtx.fillStyle = '#07140e';
    scopeCtx.fillRect(0, 0, w, h);

    scopeCtx.strokeStyle = 'rgba(66, 255, 158, 0.12)';
    scopeCtx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) {
      scopeCtx.beginPath();
      scopeCtx.moveTo(x, 0);
      scopeCtx.lineTo(x, h);
      scopeCtx.stroke();
    }
    for (let y = 0; y <= h; y += 34) {
      scopeCtx.beginPath();
      scopeCtx.moveTo(0, y);
      scopeCtx.lineTo(w, y);
      scopeCtx.stroke();
    }

    // Labels
    scopeCtx.fillStyle = 'rgba(130, 255, 190, 0.55)';
    scopeCtx.font = '11px ui-monospace, Menlo, monospace';
    scopeCtx.fillText('48V (BREAK)', 8, 22);
    scopeCtx.fillText('12V (LOOP)', 8, h - 14);

    scopeCtx.strokeStyle = '#42ff9e';
    scopeCtx.lineWidth = 2.4;
    scopeCtx.shadowColor = '#42ff9e';
    scopeCtx.shadowBlur = 10;
    scopeCtx.beginPath();

    if (dialState.scopeModeSignal === 'dtmf' || dialState.scopeModeSignal === 'tone') {
      const [f1, f2] = dialState.scopeFreqs;
      scopePhase += 0.16;
      const mid = h / 2;
      const amp = f2 > 0 ? h * 0.21 : h * 0.34;
      for (let x = 0; x < w; x++) {
        const t = (x / w) * 0.014 + scopePhase * 0.002;
        let yVal = Math.sin(2 * Math.PI * (f1 || 440) * t);
        if (f2 > 0) yVal += Math.sin(2 * Math.PI * f2 * t);
        const py = mid - yVal * amp;
        if (x === 0) scopeCtx.moveTo(x, py);
        else scopeCtx.lineTo(x, py);
      }
    } else {
      // Shift DC / Pulse history buffer
      dialState.scopeHistory.push(dialState.scopeVoltage);
      if (dialState.scopeHistory.length > 220) {
        dialState.scopeHistory.shift();
      }
      const len = dialState.scopeHistory.length;
      for (let i = 0; i < len; i++) {
        const v = dialState.scopeHistory[i];
        const px = (i / (len - 1)) * w;
        const py = v > 30 ? 34 : h - 34;
        if (i === 0) scopeCtx.moveTo(px, py);
        else scopeCtx.lineTo(px, py);
      }
    }

    scopeCtx.stroke();
    scopeCtx.shadowBlur = 0;

    requestAnimationFrame(renderOscilloscope);
  }

  // ==================== TAB 2: MANUAL SWITCHBOARD MINI-GAME ====================
  const sbState = {
    running: false,
    timeLeft: 60,
    score: 0,
    combo: 1,
    completed: 0,
    missed: 0,
    best: 0,
    selectedCaller: null,
    dragPointer: null,
    spawnCooldown: 0.6,
    lastFrameTs: 0,
    rafId: null,
    callers: SB_CALLER_CODES.map((code, idx) => ({
      id: idx,
      code,
      state: 'idle', // 'idle' | 'ringing' | 'talking' | 'done'
      targetDest: null,
      connectedDest: null,
      urgent: false,
      patience: 100,
      maxPatience: 100,
      talkTime: 0,
      maxTalkTime: 5,
      cordColor: CORD_COLORS[idx]
    })),
    destBusyBy: [null, null, null, null]
  };

  function loadBestScore() {
    try {
      const saved = localStorage.getItem(SB_STORAGE_KEY);
      if (saved) sbState.best = Math.max(0, parseInt(saved, 10) || 0);
    } catch (_) {}
    sbBest.textContent = String(sbState.best);
  }

  function saveBestScore() {
    if (sbState.score > sbState.best) {
      sbState.best = sbState.score;
      sbBest.textContent = String(sbState.best);
      try {
        localStorage.setItem(SB_STORAGE_KEY, String(sbState.best));
      } catch (_) {}
    }
  }

  function buildSwitchboardUI() {
    callerSlots.innerHTML = '';
    sbState.callers.forEach((c) => {
      const card = document.createElement('div');
      card.className = 'jack-card';
      card.id = `callerCard_${c.id}`;
      card.dataset.callerId = String(c.id);
      card.innerHTML = `
        <div class="jack-head">
          <span class="jack-code">來電 ${c.code}</span>
          <span class="sb-lamp" id="callerLamp_${c.id}"></span>
        </div>
        <div class="jack-title" id="callerTitle_${c.id}">待機中</div>
        <div class="jack-sub" id="callerSub_${c.id}">等待進線…</div>
        <div class="patience-track"><div class="patience-fill" id="callerBar_${c.id}"></div></div>
        <div class="jack-socket" id="callerSocket_${c.id}"></div>
      `;
      card.addEventListener('click', () => handleCallerClick(c.id));
      callerSlots.appendChild(card);
    });

    destSlots.innerHTML = '';
    SB_DESTINATIONS.forEach((d) => {
      const card = document.createElement('div');
      card.className = 'jack-card';
      card.id = `destCard_${d.id}`;
      card.dataset.destId = String(d.id);
      card.innerHTML = `
        <div class="jack-head">
          <span class="jack-code">分機 ${d.code}</span>
          <span class="sb-lamp" id="destLamp_${d.id}"></span>
        </div>
        <div class="jack-socket" id="destSocket_${d.id}"></div>
        <div class="jack-title">${d.name}</div>
        <div class="jack-sub" id="destSub_${d.id}">${d.eng} • 空閒</div>
      `;
      card.addEventListener('click', () => handleDestClick(d.id));
      destSlots.appendChild(card);
    });
  }

  function updateSwitchboardVisuals() {
    sbTimer.textContent = `${Math.ceil(sbState.timeLeft)}s`;
    sbScore.textContent = String(sbState.score);
    sbCombo.textContent = `x${sbState.combo}`;
    sbCompleted.textContent = String(sbState.completed);
    sbMissed.textContent = String(sbState.missed);

    sbState.callers.forEach((c) => {
      const card = document.getElementById(`callerCard_${c.id}`);
      const lamp = document.getElementById(`callerLamp_${c.id}`);
      const title = document.getElementById(`callerTitle_${c.id}`);
      const sub = document.getElementById(`callerSub_${c.id}`);
      const bar = document.getElementById(`callerBar_${c.id}`);
      const socket = document.getElementById(`callerSocket_${c.id}`);

      card.classList.toggle('selected', sbState.selectedCaller === c.id);
      card.classList.toggle('ringing', c.state === 'ringing');
      card.classList.toggle('urgent', c.state === 'ringing' && c.urgent);
      card.classList.toggle('done', c.state === 'done');

      lamp.className = 'sb-lamp';
      bar.className = 'patience-fill';
      socket.classList.toggle('plugged', c.connectedDest !== null);

      if (c.state === 'idle') {
        title.textContent = '待機中';
        sub.textContent = '線路空閒';
        bar.style.width = '0%';
      } else if (c.state === 'ringing') {
        const destName = SB_DESTINATIONS[c.targetDest].name;
        lamp.classList.add('ring');
        title.textContent = c.urgent ? `⚡ 急件：${destName}` : `請轉：${destName}`;
        sub.textContent = `來電 ${c.code} 響鈴中！請接分機 ${c.targetDest + 1}`;
        bar.style.width = `${Math.max(0, (c.patience / c.maxPatience) * 100)}%`;
      } else if (c.state === 'talking') {
        const destName = SB_DESTINATIONS[c.connectedDest].name;
        lamp.classList.add('talk');
        title.textContent = `通話中：${destName}`;
        sub.textContent = '銅線導通中，請稍候…';
        bar.classList.add('talking');
        bar.style.width = `${Math.min(100, (c.talkTime / c.maxTalkTime) * 100)}%`;
      } else if (c.state === 'done') {
        lamp.classList.add('done');
        title.textContent = '✅ 通話結束！';
        sub.textContent = '點此拔除跳線清場 (+40)';
        bar.classList.add('talking');
        bar.style.width = '100%';
      }
    });

    SB_DESTINATIONS.forEach((d) => {
      const busyCallerId = sbState.destBusyBy[d.id];
      const lamp = document.getElementById(`destLamp_${d.id}`);
      const sub = document.getElementById(`destSub_${d.id}`);
      const socket = document.getElementById(`destSocket_${d.id}`);
      const card = document.getElementById(`destCard_${d.id}`);

      lamp.className = 'sb-lamp';
      socket.classList.toggle('plugged', busyCallerId !== null);
      card.classList.remove('done');

      if (busyCallerId === null) {
        sub.textContent = `${d.eng} • 空閒`;
      } else {
        const caller = sbState.callers[busyCallerId];
        if (caller.state === 'done') {
          lamp.classList.add('done');
          card.classList.add('done');
          sub.textContent = `來電 ${caller.code} 已結束 • 點此拔線`;
        } else {
          lamp.classList.add('talk');
          sub.textContent = `與來電 ${caller.code} 通話中`;
        }
      }
    });

    drawSwitchboardCords();
  }

  function getSocketCenter(el) {
    const stageRect = switchboardStage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return {
      x: r.left - stageRect.left + r.width / 2,
      y: r.top - stageRect.top + r.height / 2
    };
  }

  function drawSwitchboardCords() {
    if (!panelSwitch.classList.contains('active')) return;
    const w = switchboardStage.clientWidth;
    const h = switchboardStage.clientHeight;
    cordSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    cordSvg.innerHTML = '';

    sbState.callers.forEach((c) => {
      if (c.connectedDest === null) return;
      const fromEl = document.getElementById(`callerSocket_${c.id}`);
      const toEl = document.getElementById(`destSocket_${c.connectedDest}`);
      if (!fromEl || !toEl) return;
      const p1 = getSocketCenter(fromEl);
      const p2 = getSocketCenter(toEl);
      drawBezierCord(p1, p2, c.cordColor, c.state === 'done');
    });

    // Live preview cord if a ringing caller is selected and mouse moved
    if (sbState.selectedCaller !== null && sbState.dragPointer) {
      const c = sbState.callers[sbState.selectedCaller];
      const fromEl = document.getElementById(`callerSocket_${c.id}`);
      if (fromEl) {
        const p1 = getSocketCenter(fromEl);
        drawBezierCord(p1, sbState.dragPointer, c.cordColor, false, true);
      }
    }
  }

  function drawBezierCord(p1, p2, color, isDone, isPreview = false) {
    const midX = (p1.x + p2.x) / 2;
    const sag = Math.min(115, Math.max(48, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.36));
    const ctrlY = Math.max(p1.y, p2.y) * 0.55 + Math.min(p1.y, p2.y) * 0.45 + sag * 0.45;
    const d = `M ${p1.x} ${p1.y} Q ${midX} ${ctrlY} ${p2.x} ${p2.y}`;

    // Cord shadow
    cordSvg.appendChild(createSvgEl('path', {
      d,
      fill: 'none',
      stroke: 'rgba(0,0,0,0.55)',
      'stroke-width': 10,
      'stroke-linecap': 'round',
      transform: 'translate(0, 6)'
    }));

    // Main cloth-braided cord
    cordSvg.appendChild(createSvgEl('path', {
      d,
      fill: 'none',
      stroke: isDone ? '#2fe689' : color,
      'stroke-width': 7,
      'stroke-linecap': 'round',
      'stroke-dasharray': isPreview ? '8 6' : 'none',
      opacity: isPreview ? 0.85 : 1
    }));

    // Specular braid highlight
    cordSvg.appendChild(createSvgEl('path', {
      d,
      fill: 'none',
      stroke: 'rgba(255,255,255,0.28)',
      'stroke-width': 2,
      'stroke-dasharray': '5 7',
      'stroke-linecap': 'round'
    }));

    // Brass plug caps at endpoints
    [p1, p2].forEach((pt) => {
      cordSvg.appendChild(createSvgEl('circle', {
        cx: pt.x, cy: pt.y, r: 9,
        fill: '#e6c06d', stroke: '#4a320a', 'stroke-width': 2
      }));
      cordSvg.appendChild(createSvgEl('circle', {
        cx: pt.x, cy: pt.y, r: 4,
        fill: color
      }));
    });
  }

  switchboardStage.addEventListener('pointermove', (evt) => {
    if (!sbState.running || sbState.selectedCaller === null) return;
    const rect = switchboardStage.getBoundingClientRect();
    sbState.dragPointer = {
      x: evt.clientX - rect.left,
      y: evt.clientY - rect.top
    };
    drawSwitchboardCords();
  });

  function handleCallerClick(callerId) {
    if (!sbState.running) return;
    const caller = sbState.callers[callerId];
    audio.ensure();

    if (caller.state === 'done') {
      unplugCord(callerId);
      return;
    }

    if (caller.state === 'ringing') {
      if (sbState.selectedCaller === callerId) {
        sbState.selectedCaller = null;
        sbState.dragPointer = null;
      } else {
        sbState.selectedCaller = callerId;
        audio.playRatchetTick();
        const destName = SB_DESTINATIONS[caller.targetDest].name;
        sbInstruction.innerHTML = `🔌 已拿起<strong>來電 ${caller.code}</strong> 的插頭！請點擊下方 <strong>分機 ${caller.targetDest + 1}【${destName}】</strong> 完成轉接！`;
      }
      updateSwitchboardVisuals();
    }
  }

  function handleDestClick(destId) {
    if (!sbState.running) return;
    audio.ensure();

    // If destination is connected to a finished call, allow clicking destination to unplug too!
    const busyCallerId = sbState.destBusyBy[destId];
    if (busyCallerId !== null && sbState.callers[busyCallerId].state === 'done') {
      unplugCord(busyCallerId);
      return;
    }

    if (sbState.selectedCaller === null) {
      sbInstruction.textContent = '💡 請先點擊上方亮起紅燈的來電插孔（A–D），再點擊對應的目標單位！';
      return;
    }

    const caller = sbState.callers[sbState.selectedCaller];
    if (caller.state !== 'ringing') {
      sbState.selectedCaller = null;
      return;
    }

    if (busyCallerId !== null) {
      flashError(`destCard_${destId}`);
      audio.playErrorBuzz();
      sbInstruction.innerHTML = `⚠️ <strong>${SB_DESTINATIONS[destId].name}</strong> 目前佔線中！請等前通電話結束拔線後再接。`;
      return;
    }

    if (destId === caller.targetDest) {
      // Correct patch connection!
      caller.state = 'talking';
      caller.connectedDest = destId;
      caller.talkTime = 0;
      caller.maxTalkTime = caller.urgent ? 3.8 : 4.8;
      sbState.destBusyBy[destId] = caller.id;
      sbState.selectedCaller = null;
      sbState.dragPointer = null;

      const basePts = caller.urgent ? 180 : 100;
      const earned = basePts * sbState.combo;
      sbState.score += earned;
      sbState.completed++;
      sbState.combo = Math.min(5, sbState.combo + 1);

      audio.playPlugInsert();
      sbInstruction.innerHTML = `✅ 成功將<strong>來電 ${caller.code}</strong> 轉接至<strong>${SB_DESTINATIONS[destId].name}</strong>！得分 <strong>+${earned}</strong>（連擊 x${sbState.combo}）`;
      updateSwitchboardVisuals();
    } else {
      // Wrong destination
      flashError(`destCard_${destId}`);
      audio.playErrorBuzz();
      caller.patience = Math.max(5, caller.patience - 18);
      sbState.combo = 1;
      sbInstruction.innerHTML = `❌ 接錯單位了！來電 ${caller.code} 要找的是 <strong>${SB_DESTINATIONS[caller.targetDest].name}</strong>（連擊重置）`;
      updateSwitchboardVisuals();
    }
  }

  function unplugCord(callerId) {
    const caller = sbState.callers[callerId];
    if (caller.connectedDest !== null) {
      sbState.destBusyBy[caller.connectedDest] = null;
    }
    caller.connectedDest = null;
    caller.targetDest = null;
    caller.state = 'idle';
    caller.urgent = false;
    caller.patience = 100;
    caller.talkTime = 0;

    const bonus = 40 * sbState.combo;
    sbState.score += bonus;
    audio.playPlugUnplug();
    sbInstruction.innerHTML = `🧹 已拔線清空來電 ${caller.code}！清場加分 <strong>+${bonus}</strong>`;
    updateSwitchboardVisuals();
  }

  function flashError(elId) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.classList.remove('error-flash');
    void el.offsetWidth;
    el.classList.add('error-flash');
  }

  function spawnIncomingCall() {
    const idleCallers = sbState.callers.filter((c) => c.state === 'idle');
    if (idleCallers.length === 0) return;

    // Prefer destinations not currently requested by another ringing caller
    const requestedDests = new Set(
      sbState.callers.filter((c) => c.state === 'ringing').map((c) => c.targetDest)
    );
    const preferredDests = SB_DESTINATIONS.filter(
      (d) => sbState.destBusyBy[d.id] === null && !requestedDests.has(d.id)
    );
    const pool = preferredDests.length > 0 ? preferredDests : SB_DESTINATIONS.filter((d) => !requestedDests.has(d.id));
    if (pool.length === 0) return;

    const caller = idleCallers[Math.floor(Math.random() * idleCallers.length)];
    const dest = pool[Math.floor(Math.random() * pool.length)];
    const isUrgent = sbState.timeLeft < 48 && Math.random() < 0.28;

    caller.state = 'ringing';
    caller.targetDest = dest.id;
    caller.urgent = isUrgent;
    caller.maxPatience = isUrgent ? 8.5 : 12.5;
    caller.patience = caller.maxPatience;
    audio.playTelephoneBell();
    updateSwitchboardVisuals();
  }

  function startShift() {
    audio.ensure();
    resetSwitchboardState();
    sbState.running = true;
    sbOverlay.classList.add('hidden');
    shiftStartBtn.textContent = '⏸ 值班進行中…';
    shiftStartBtn.disabled = true;
    sbInstruction.textContent = '📞 高峰時段開始！注意來電響鈴，迅速插線轉接並在亮綠燈時拔線！';

    // Spawn first call right away
    spawnIncomingCall();
    sbState.spawnCooldown = 2.6;
    sbState.lastFrameTs = performance.now();
    sbState.rafId = requestAnimationFrame(switchboardTick);
  }

  function resetSwitchboardState() {
    if (sbState.rafId) {
      cancelAnimationFrame(sbState.rafId);
      sbState.rafId = null;
    }
    sbState.running = false;
    sbState.timeLeft = 60;
    sbState.score = 0;
    sbState.combo = 1;
    sbState.completed = 0;
    sbState.missed = 0;
    sbState.selectedCaller = null;
    sbState.dragPointer = null;
    sbState.destBusyBy = [null, null, null, null];
    sbState.callers.forEach((c) => {
      c.state = 'idle';
      c.targetDest = null;
      c.connectedDest = null;
      c.urgent = false;
      c.patience = 100;
      c.talkTime = 0;
    });
    shiftStartBtn.textContent = '▶ 開始 60 秒值班';
    shiftStartBtn.disabled = false;
    updateSwitchboardVisuals();
  }

  function endShift() {
    sbState.running = false;
    if (sbState.rafId) {
      cancelAnimationFrame(sbState.rafId);
      sbState.rafId = null;
    }
    saveBestScore();
    shiftStartBtn.textContent = '▶ 開始 60 秒值班';
    shiftStartBtn.disabled = false;
    audio.playChime();

    let rank = '見習接線生';
    if (sbState.score >= 3200) rank = '👑 首席金牌總機長';
    else if (sbState.score >= 1800) rank = '⭐ 資深金牌話務員';
    else if (sbState.score >= 900) rank = '📞 熟練值班話務員';

    sbOverlayTitle.textContent = `值班結束！稱號：${rank}`;
    sbOverlayBody.innerHTML = `
      本場得分：<strong>${sbState.score} 分</strong>（歷史最高：${sbState.best} 分）<br />
      成功轉接：<strong>${sbState.completed} 通</strong>　｜　漏接來電：<strong>${sbState.missed} 通</strong><br /><br />
      小訣竅：通話結束亮<strong>綠燈</strong>時馬上拔線，能更快騰出分機並賺取連擊清場加分！
    `;
    sbOverlayBtn.textContent = '↺ 再挑戰 60 秒高峰值班';
    sbOverlay.classList.remove('hidden');
  }

  function switchboardTick(now) {
    if (!sbState.running) return;
    const dt = Math.min(0.1, (now - sbState.lastFrameTs) / 1000);
    sbState.lastFrameTs = now;

    sbState.timeLeft = Math.max(0, sbState.timeLeft - dt);
    if (sbState.timeLeft <= 0) {
      updateSwitchboardVisuals();
      endShift();
      return;
    }

    // Spawn logic: gradually faster as shift progresses
    sbState.spawnCooldown -= dt;
    const activeCount = sbState.callers.filter((c) => c.state !== 'idle').length;
    if (sbState.spawnCooldown <= 0 && activeCount < 4) {
      spawnIncomingCall();
      const progress = (60 - sbState.timeLeft) / 60;
      sbState.spawnCooldown = Math.max(1.8, 3.6 - progress * 1.5);
    }

    // Update each caller line
    sbState.callers.forEach((c) => {
      if (c.state === 'ringing') {
        c.patience -= dt;
        if (c.patience <= 0) {
          c.state = 'idle';
          c.targetDest = null;
          c.urgent = false;
          if (sbState.selectedCaller === c.id) {
            sbState.selectedCaller = null;
            sbState.dragPointer = null;
          }
          sbState.missed++;
          sbState.combo = 1;
          audio.playErrorBuzz();
          sbInstruction.innerHTML = `⏰ 漏接了 <strong>來電 ${c.code}</strong>！對方已掛斷（連擊歸零）。`;
        }
      } else if (c.state === 'talking') {
        c.talkTime += dt;
        if (c.talkTime >= c.maxTalkTime) {
          c.state = 'done';
          audio.playChime();
        }
      }
    });

    updateSwitchboardVisuals();
    sbState.rafId = requestAnimationFrame(switchboardTick);
  }

  shiftStartBtn.addEventListener('click', startShift);
  sbOverlayBtn.addEventListener('click', startShift);
  shiftResetBtn.addEventListener('click', () => {
    resetSwitchboardState();
    sbOverlayTitle.textContent = '歡迎來到人工總機交換台';
    sbOverlayBtn.textContent = '▶ 戴上耳機，開始值班！';
    sbOverlay.classList.remove('hidden');
  });

  window.addEventListener('resize', drawSwitchboardCords);

  // ==================== TAB 3: GUIDE DEMO BUTTONS ====================
  guideDemoPulse.addEventListener('click', () => {
    switchTab('dial');
    setDialMode('pulse');
    autoDialSequence('0');
  });

  guideDemoDtmf.addEventListener('click', () => {
    switchTab('dial');
    setDialMode('dtmf');
    autoDialSequence('117');
  });

  guideDemoSwitch.addEventListener('click', () => {
    switchTab('switch');
  });

  // ==================== INIT ====================
  buildRotaryDial();
  buildDtmfMatrix();
  buildSwitchboardUI();
  loadBestScore();
  updateSwitchboardVisuals();
  requestAnimationFrame(renderOscilloscope);
})();
