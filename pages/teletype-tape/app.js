(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_COL = 32;
  const QUIZ_STORAGE_KEY = 'teletype_tape_quiz_best_v1';

  // ==================== BAUDOT ITA2 TABLES ====================
  const BAUDOT_LTRS_ENC = {
    'A': 0b00011, 'B': 0b11001, 'C': 0b01110, 'D': 0b01001, 'E': 0b00001,
    'F': 0b01101, 'G': 0b11010, 'H': 0b10100, 'I': 0b00110, 'J': 0b01011,
    'K': 0b01111, 'L': 0b10010, 'M': 0b11100, 'N': 0b01100, 'O': 0b11000,
    'P': 0b10110, 'Q': 0b10111, 'R': 0b01010, 'S': 0b00101, 'T': 0b10000,
    'U': 0b00111, 'V': 0b11110, 'W': 0b10011, 'X': 0b11101, 'Y': 0b10101,
    'Z': 0b10001
  };
  const BAUDOT_FIGS_ENC = {
    '1': 0b10111, '2': 0b10011, '3': 0b00001, '4': 0b01010, '5': 0b10000,
    '6': 0b10101, '7': 0b00111, '8': 0b00110, '9': 0b11000, '0': 0b10110,
    '-': 0b00011, '?': 0b11001, ':': 0b01110, '!': 0b01101, '.': 0b11100,
    ',': 0b01100, '/': 0b11101, '(': 0b01111, ')': 0b10010, '\x07': 0b01011
  };
  const BAUDOT_COMMON = {
    ' ': 0b00100,
    '\n': 0b01000 // CR/LF simplified for demo
  };
  const BAUDOT_LTRS_CODE = 0b11111; // 31
  const BAUDOT_FIGS_CODE = 0b11011; // 27

  const BAUDOT_LTRS_DEC = {};
  Object.entries(BAUDOT_LTRS_ENC).forEach(([k, v]) => { BAUDOT_LTRS_DEC[v] = k; });
  const BAUDOT_FIGS_DEC = {};
  Object.entries(BAUDOT_FIGS_ENC).forEach(([k, v]) => { BAUDOT_FIGS_DEC[v] = k; });

  const QUIZ_WORDS = [
    'BIT', 'CPU', 'CAT', 'SOS', 'TTY', 'HEX', 'RAM', 'ROM', 'IBM',
    'NET', 'BUG', 'LOG', 'ADA', 'LED', 'KEY', 'BUS', 'DATA', 'CODE', 'TAPE'
  ];

  // ==================== DOM REFERENCES ====================
  const muteBtn = document.getElementById('muteBtn');
  const muteBtnText = document.getElementById('muteBtnText');

  const tabDeckBtn = document.getElementById('tabDeckBtn');
  const tabGuideBtn = document.getElementById('tabGuideBtn');
  const tabQuizBtn = document.getElementById('tabQuizBtn');
  const panelDeck = document.getElementById('panelDeck');
  const panelGuide = document.getElementById('panelGuide');
  const panelQuiz = document.getElementById('panelQuiz');

  const encAsciiBtn = document.getElementById('encAsciiBtn');
  const encBaudotBtn = document.getElementById('encBaudotBtn');
  const encodingInfoTag = document.getElementById('encodingInfoTag');
  const batchInput = document.getElementById('batchInput');
  const batchPunchBtn = document.getElementById('batchPunchBtn');
  const clearTapeBtn = document.getElementById('clearTapeBtn');

  const tapeCountBadge = document.getElementById('tapeCountBadge');
  const tapeInspector = document.getElementById('tapeInspector');
  const feedReaderBtn = document.getElementById('feedReaderBtn');
  const pauseReaderBtn = document.getElementById('pauseReaderBtn');
  const readerSpeedSelect = document.getElementById('readerSpeedSelect');
  const readerStatusText = document.getElementById('readerStatusText');
  const readerLeds = document.getElementById('readerLeds');

  const tapeLegend = document.getElementById('tapeLegend');
  const tapeScrollArea = document.getElementById('tapeScrollArea');
  const opticalLaserBar = document.getElementById('opticalLaserBar');
  const tapeStripSvg = document.getElementById('tapeStripSvg');

  const printoutPaper = document.getElementById('printoutPaper');
  const printoutColDisplay = document.getElementById('printoutColDisplay');
  const bellLamp = document.getElementById('bellLamp');
  const clearPaperBtn = document.getElementById('clearPaperBtn');
  const teletypeKeyboard = document.getElementById('teletypeKeyboard');

  // Tab 2 Sandbox
  const sandboxPins = document.getElementById('sandboxPins');
  const sandboxDec = document.getElementById('sandboxDec');
  const sandboxBin = document.getElementById('sandboxBin');
  const sandboxHex = document.getElementById('sandboxHex');
  const sandboxChar = document.getElementById('sandboxChar');
  const sandboxNote = document.getElementById('sandboxNote');
  const sandboxResetBtn = document.getElementById('sandboxResetBtn');

  // Tab 3 Quiz
  const quizModeSingleBtn = document.getElementById('quizModeSingleBtn');
  const quizModeWordBtn = document.getElementById('quizModeWordBtn');
  const quizScore = document.getElementById('quizScore');
  const quizStreak = document.getElementById('quizStreak');
  const quizAcc = document.getElementById('quizAcc');
  const quizBest = document.getElementById('quizBest');
  const quizHintToggleBtn = document.getElementById('quizHintToggleBtn');
  const quizHintBox = document.getElementById('quizHintBox');
  const quizTapeDisplay = document.getElementById('quizTapeDisplay');
  const quizChoices = document.getElementById('quizChoices');
  const quizInputWrap = document.getElementById('quizInputWrap');
  const quizAnswerInput = document.getElementById('quizAnswerInput');
  const quizSubmitBtn = document.getElementById('quizSubmitBtn');
  const quizNextBtn = document.getElementById('quizNextBtn');
  const quizFeedback = document.getElementById('quizFeedback');

  // ==================== WEB AUDIO ENGINE ====================
  class TeletypeAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
    }

    ensure() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.72;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(flag) {
      this.muted = flag;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(flag ? 0 : 0.72, this.ctx.currentTime, 0.02);
      }
    }

    playPunchClack() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;

      // 1. Paper punch crunch (bandpass filtered noise burst)
      const len = Math.floor(ctx.sampleRate * 0.032);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850 + Math.random() * 350;
      bp.Q.value = 1.4;

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.45, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      noise.start(now);

      // 2. Type-bar metallic hammer clack
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310 + Math.random() * 50, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.028);
      og.gain.setValueAtTime(0.24, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      osc.connect(og);
      og.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.034);
    }

    playBellDing() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const partials = [
        { freq: 2210, gain: 0.2, decay: 1.05 },
        { freq: 4480, gain: 0.11, decay: 0.65 },
        { freq: 6810, gain: 0.05, decay: 0.35 }
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = p.freq;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(p.gain, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + p.decay + 0.03);
      });
    }

    playOpticalStep(holeCount) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Subtle stepper motor pulse
      const motor = ctx.createOscillator();
      const mg = ctx.createGain();
      motor.type = 'sawtooth';
      motor.frequency.value = 115;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      mg.gain.setValueAtTime(0.06, now);
      mg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      motor.connect(lp);
      lp.connect(mg);
      mg.connect(this.master);
      motor.start(now);
      motor.stop(now + 0.05);

      // Optical sensor beep proportional to detected holes
      const tone = ctx.createOscillator();
      const tg = ctx.createGain();
      tone.type = 'sine';
      tone.frequency.value = 540 + holeCount * 75;
      tg.gain.setValueAtTime(0.001, now);
      tg.gain.linearRampToValueAtTime(0.075, now + 0.008);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      tone.connect(tg);
      tg.connect(this.master);
      tone.start(now);
      tone.stop(now + 0.06);
    }

    playQuizFeedback(ok) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      if (ok) {
        [659.25, 987.77].forEach((f, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          g.gain.setValueAtTime(0.001, now + i * 0.08);
          g.gain.linearRampToValueAtTime(0.14, now + i * 0.08 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
          o.connect(g);
          g.connect(this.master);
          o.start(now + i * 0.08);
          o.stop(now + i * 0.08 + 0.24);
        });
      } else {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.value = 180;
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        o.connect(g);
        g.connect(this.master);
        o.start(now);
        o.stop(now + 0.26);
      }
    }
  }

  const audio = new TeletypeAudio();

  // ==================== APP STATE ====================
  const state = {
    encoding: 'ascii', // 'ascii' | 'baudot'
    frames: [], // { code: number, label: string, char: string, isShift?: 'LTRS'|'FIGS' }
    baudotPunchShift: 'LTRS',
    batchTimers: [],
    // Optical reader state
    readerRunning: false,
    readerIndex: 0,
    readerTimer: null,
    readerBaudotShift: 'LTRS',
    // Printout state
    printText: '',
    printCol: 0,
    // Sandbox state (8-bit value, default 'A' = 65)
    sandboxValue: 65,
    // Quiz state
    quizMode: 'single', // 'single' | 'word'
    quizTarget: '',
    quizScore: 0,
    quizStreak: 0,
    quizTotal: 0,
    quizCorrect: 0,
    quizBest: 0,
    quizLocked: false
  };

  // ==================== HELPERS ====================
  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  function toBinary(num, bits) {
    return (num & ((1 << bits) - 1)).toString(2).padStart(bits, '0');
  }

  function countBits(num, bits) {
    let c = 0;
    for (let i = 0; i < bits; i++) {
      if ((num >> i) & 1) c++;
    }
    return c;
  }

  function getAsciiLabel(code) {
    if (code === 32) return 'SP';
    if (code === 13 || code === 10) return 'CR';
    if (code === 7) return 'BEL';
    if (code === 127 || code === 255) return 'DEL';
    if (code >= 33 && code <= 126) return String.fromCharCode(code);
    return 'CTL';
  }

  // ==================== TABS & MUTE ====================
  function switchTab(name) {
    const items = [
      { name: 'deck', btn: tabDeckBtn, panel: panelDeck },
      { name: 'guide', btn: tabGuideBtn, panel: panelGuide },
      { name: 'quiz', btn: tabQuizBtn, panel: panelQuiz }
    ];
    items.forEach((it) => {
      const act = it.name === name;
      it.btn.classList.toggle('active', act);
      it.btn.setAttribute('aria-selected', String(act));
      it.panel.classList.toggle('active', act);
    });
  }

  tabDeckBtn.addEventListener('click', () => switchTab('deck'));
  tabGuideBtn.addEventListener('click', () => switchTab('guide'));
  tabQuizBtn.addEventListener('click', () => switchTab('quiz'));

  muteBtn.addEventListener('click', () => {
    const next = !audio.muted;
    audio.setMuted(next);
    muteBtn.setAttribute('aria-pressed', String(next));
    muteBtnText.textContent = next ? '🔇 靜音中' : '🔊 音效開啟';
  });

  // ==================== ENCODING & PUNCHING ====================
  function getTrackLayout(enc) {
    if (enc === 'baudot') {
      // 5 data tracks + 1 sprocket hole between b3 and b2: [16, 8, SPROCKET, 4, 2, 1]
      return [
        { type: 'bit', bit: 4, weight: 16, label: 'b4(16)' },
        { type: 'bit', bit: 3, weight: 8, label: 'b3(8)' },
        { type: 'sprocket', label: '⚙ 導孔' },
        { type: 'bit', bit: 2, weight: 4, label: 'b2(4)' },
        { type: 'bit', bit: 1, weight: 2, label: 'b1(2)' },
        { type: 'bit', bit: 0, weight: 1, label: 'b0(1)' }
      ];
    }
    // 8-bit ASCII ASR-33 tape layout: [128, 64, 32, 16, 8, SPROCKET, 4, 2, 1]
    return [
      { type: 'bit', bit: 7, weight: 128, label: 'b7(128)' },
      { type: 'bit', bit: 6, weight: 64, label: 'b6(64)' },
      { type: 'bit', bit: 5, weight: 32, label: 'b5(32)' },
      { type: 'bit', bit: 4, weight: 16, label: 'b4(16)' },
      { type: 'bit', bit: 3, weight: 8, label: 'b3(8)' },
      { type: 'sprocket', label: '⚙ 導孔' },
      { type: 'bit', bit: 2, weight: 4, label: 'b2(4)' },
      { type: 'bit', bit: 1, weight: 2, label: 'b1(2)' },
      { type: 'bit', bit: 0, weight: 1, label: 'b0(1)' }
    ];
  }

  function renderLegendAndLeds() {
    const layout = getTrackLayout(state.encoding);
    tapeLegend.innerHTML = '';
    layout.forEach((tr) => {
      const div = document.createElement('div');
      div.textContent = tr.label;
      if (tr.type === 'sprocket') div.className = 'legend-sprocket';
      tapeLegend.appendChild(div);
    });

    // Always render 8 optical LEDs (128..1), dim top 3 in Baudot mode
    const weights = [128, 64, 32, 16, 8, 4, 2, 1];
    readerLeds.innerHTML = '';
    weights.forEach((w, idx) => {
      const bitPos = 7 - idx;
      const item = document.createElement('div');
      item.className = 'bit-led-item';
      if (state.encoding === 'baudot' && bitPos > 4) {
        item.classList.add('inactive');
      }
      item.innerHTML = `
        <span class="bit-led-dot" id="optLed_${bitPos}"></span>
        <span class="bit-led-label">${w}</span>
      `;
      readerLeds.appendChild(item);
    });
  }

  function setOpticalLeds(code, bits) {
    for (let b = 0; b < 8; b++) {
      const el = document.getElementById(`optLed_${b}`);
      if (!el) continue;
      const lit = b < bits && ((code >> b) & 1) === 1;
      el.classList.toggle('lit', lit);
    }
  }

  function setEncoding(enc) {
    if (state.encoding === enc) return;
    stopOpticalReader();
    clearBatchTimers();
    state.encoding = enc;
    encAsciiBtn.classList.toggle('active', enc === 'ascii');
    encBaudotBtn.classList.toggle('active', enc === 'baudot');
    encodingInfoTag.textContent = enc === 'ascii'
      ? '標準 8 軌紙帶 • 權重 128..1（5+3 防呆導孔）'
      : '1930s 5 軌鮑多碼 • 自動插入 LTRS/FIGS 換檔碼';

    // Re-encode existing characters into new format so user can compare immediately!
    const existingText = state.frames
      .filter((f) => !f.isShift && f.char && f.char !== '\x7f')
      .map((f) => f.char)
      .join('');
    state.frames = [];
    state.baudotPunchShift = 'LTRS';
    renderLegendAndLeds();
    if (existingText.length > 0) {
      for (const ch of existingText) {
        pushCharToTape(ch, true);
      }
    }
    renderPaperTape();
  }

  encAsciiBtn.addEventListener('click', () => setEncoding('ascii'));
  encBaudotBtn.addEventListener('click', () => setEncoding('baudot'));

  function pushCharToTape(rawChar, silent = false) {
    const ch = rawChar === '\r' ? '\n' : rawChar.toUpperCase();

    if (state.encoding === 'ascii') {
      let code = ch.charCodeAt(0);
      if (ch === '\n') code = 13;
      if (ch === '\x7f') code = 127;
      if (code < 0 || code > 127) return;
      state.frames.push({
        code,
        label: getAsciiLabel(code),
        char: ch
      });
      if (!silent) {
        audio.playPunchClack();
        if (code === 13 || code === 7) triggerBellRing();
      }
    } else {
      // 5-bit Baudot ITA2
      if (ch === '\x7f') {
        state.frames.push({ code: 0b11111, label: 'LTRS', char: '', isShift: 'LTRS' });
        state.baudotPunchShift = 'LTRS';
        if (!silent) audio.playPunchClack();
      } else if (BAUDOT_COMMON[ch] !== undefined) {
        const code = BAUDOT_COMMON[ch];
        state.frames.push({ code, label: ch === ' ' ? 'SP' : 'CR', char: ch });
        if (!silent) {
          audio.playPunchClack();
          if (ch === '\n') triggerBellRing();
        }
      } else if (BAUDOT_LTRS_ENC[ch] !== undefined) {
        if (state.baudotPunchShift !== 'LTRS') {
          state.frames.push({ code: BAUDOT_LTRS_CODE, label: 'LTRS', char: '', isShift: 'LTRS' });
          state.baudotPunchShift = 'LTRS';
        }
        state.frames.push({ code: BAUDOT_LTRS_ENC[ch], label: ch, char: ch });
        if (!silent) audio.playPunchClack();
      } else if (BAUDOT_FIGS_ENC[ch] !== undefined) {
        if (state.baudotPunchShift !== 'FIGS') {
          state.frames.push({ code: BAUDOT_FIGS_CODE, label: 'FIGS', char: '', isShift: 'FIGS' });
          state.baudotPunchShift = 'FIGS';
        }
        state.frames.push({
          code: BAUDOT_FIGS_ENC[ch],
          label: ch === '\x07' ? 'BEL' : ch,
          char: ch
        });
        if (!silent) {
          audio.playPunchClack();
          if (ch === '\x07') triggerBellRing();
        }
      } else {
        return;
      }
    }

    if (!silent) {
      renderPaperTape(true);
      const lastIdx = state.frames.length - 1;
      if (lastIdx >= 0) inspectColumn(lastIdx);
    }
  }

  function triggerBellRing() {
    audio.playBellDing();
    bellLamp.classList.add('ring');
    setTimeout(() => bellLamp.classList.remove('ring'), 650);
  }

  // ==================== RENDER PUNCHED PAPER TAPE SVG ====================
  const COL_W = 38;
  const LEADER_W = 44;

  function renderPaperTape(scrollToEnd = false) {
    const bits = state.encoding === 'baudot' ? 5 : 8;
    const layout = getTrackLayout(state.encoding);
    const frameCount = state.frames.length;
    const minCols = Math.max(frameCount, 12);
    const totalW = LEADER_W * 2 + minCols * COL_W;
    const svgH = 224;
    const tapeTop = 26;
    const tapeBottom = 198;
    const tapeH = tapeBottom - tapeTop;

    tapeStripSvg.setAttribute('width', String(totalW));
    tapeStripSvg.setAttribute('height', String(svgH));
    tapeStripSvg.setAttribute('viewBox', `0 0 ${totalW} ${svgH}`);
    tapeStripSvg.innerHTML = '';

    // Torn yellow-ivory paper tape body polygon
    const leftEdge = `M 0 ${tapeTop + 6} L 8 ${tapeTop} L ${totalW - 8} ${tapeTop} L ${totalW} ${tapeTop + 8} L ${totalW - 6} ${tapeTop + tapeH * 0.35} L ${totalW} ${tapeTop + tapeH * 0.65} L ${totalW - 8} ${tapeBottom} L 8 ${tapeBottom} L 0 ${tapeBottom - 8} L 6 ${tapeTop + tapeH * 0.5} Z`;
    tapeStripSvg.appendChild(createSvgEl('path', {
      d: leftEdge,
      fill: '#f3e2a2',
      stroke: '#c9b163',
      'stroke-width': 2
    }));

    // Subtle paper grain / edge crease lines
    tapeStripSvg.appendChild(createSvgEl('line', {
      x1: 10, y1: tapeTop + 3, x2: totalW - 10, y2: tapeTop + 3,
      stroke: 'rgba(255,255,255,0.45)', 'stroke-width': 1.5
    }));
    tapeStripSvg.appendChild(createSvgEl('line', {
      x1: 10, y1: tapeBottom - 3, x2: totalW - 10, y2: tapeBottom - 3,
      stroke: 'rgba(140,112,42,0.35)', 'stroke-width': 1.5
    }));

    // Compute Y position for each track row
    const trackCount = layout.length;
    const padY = 14;
    const stepY = (tapeH - padY * 2) / (trackCount - 1);
    const trackYs = layout.map((_, idx) => tapeTop + padY + idx * stepY);
    const sprocketRowIdx = layout.findIndex((t) => t.type === 'sprocket');
    const sprocketY = trackYs[sprocketRowIdx];

    // Continuous sprocket holes in leader & trailer
    for (let sx = 20; sx < totalW - 14; sx += 19) {
      tapeStripSvg.appendChild(createSvgEl('circle', {
        cx: sx, cy: sprocketY, r: 3.1,
        fill: '#191916', stroke: '#bfa658', 'stroke-width': 0.8
      }));
    }

    // Render each punched frame column
    state.frames.forEach((frame, idx) => {
      const cx = LEADER_W + idx * COL_W + COL_W / 2;
      const g = createSvgEl('g', {
        class: 'tape-col-group',
        id: `tapeCol_${idx}`
      });

      // Clickable highlight rect
      g.appendChild(createSvgEl('rect', {
        x: cx - COL_W / 2 + 1,
        y: tapeTop + 1,
        width: COL_W - 2,
        height: tapeH - 2,
        fill: 'transparent',
        class: 'tape-col-bg'
      }));

      // Top character label
      const topLbl = createSvgEl('text', {
        x: cx,
        y: 17,
        'text-anchor': 'middle',
        fill: frame.isShift ? '#ffba52' : '#f3e7b8',
        'font-size': frame.label.length > 2 ? '10' : '12',
        'font-weight': '800',
        'font-family': 'ui-monospace, Menlo, monospace'
      });
      topLbl.textContent = frame.label;
      g.appendChild(topLbl);

      // Data holes
      layout.forEach((tr, rIdx) => {
        if (tr.type !== 'bit') return;
        const isOne = ((frame.code >> tr.bit) & 1) === 1;
        const cy = trackYs[rIdx];
        if (isOne) {
          g.appendChild(createSvgEl('circle', {
            cx, cy, r: bits === 5 ? 7.2 : 6.1,
            fill: '#161613',
            stroke: '#bda457',
            'stroke-width': 1
          }));
        } else {
          // Faint unpunched guide dot
          g.appendChild(createSvgEl('circle', {
            cx, cy, r: 1.5,
            fill: 'rgba(130, 108, 46, 0.25)'
          }));
        }
      });

      // Bottom binary readout
      const binLbl = createSvgEl('text', {
        x: cx,
        y: svgH - 7,
        'text-anchor': 'middle',
        fill: '#b8c3ac',
        'font-size': bits === 8 ? '7.5' : '9',
        'font-weight': '700',
        'font-family': 'ui-monospace, Menlo, monospace'
      });
      binLbl.textContent = toBinary(frame.code, bits);
      g.appendChild(binLbl);

      g.addEventListener('click', () => inspectColumn(idx));
      tapeStripSvg.appendChild(g);
    });

    if (frameCount === 0) {
      const emptyTxt = createSvgEl('text', {
        x: totalW / 2,
        y: tapeTop + tapeH / 2 + 5,
        'text-anchor': 'middle',
        fill: 'rgba(92, 74, 24, 0.6)',
        'font-size': '14',
        'font-weight': '800',
        'font-family': 'Noto Sans TC, sans-serif'
      });
      emptyTxt.textContent = '空白紙帶 • 請打字或點擊上方經典電文開始打孔';
      tapeStripSvg.appendChild(emptyTxt);
    }

    tapeCountBadge.textContent = `${frameCount} 欄紙帶`;
    if (scrollToEnd) {
      tapeScrollArea.scrollLeft = tapeScrollArea.scrollWidth;
    }
  }

  function inspectColumn(idx) {
    const frame = state.frames[idx];
    if (!frame) return;
    const bits = state.encoding === 'baudot' ? 5 : 8;
    const activeWeights = [];
    for (let b = bits - 1; b >= 0; b--) {
      if ((frame.code >> b) & 1) activeWeights.push(1 << b);
    }
    const sumExpr = activeWeights.length ? activeWeights.join('+') : '0';
    tapeInspector.textContent = `第 ${idx + 1} 欄 [${frame.label}] • BIN ${toBinary(frame.code, bits)} • DEC ${frame.code} (${sumExpr})`;
    setOpticalLeds(frame.code, bits);
  }

  // ==================== BATCH PUNCH & PRESETS ====================
  function clearBatchTimers() {
    state.batchTimers.forEach((id) => clearTimeout(id));
    state.batchTimers = [];
  }

  function batchPunchString(text) {
    const clean = text.trim().toUpperCase();
    if (!clean) return;
    stopOpticalReader();
    clearBatchTimers();
    audio.ensure();
    const chars = clean.split('');
    chars.forEach((ch, idx) => {
      const id = setTimeout(() => {
        pushCharToTape(ch, false);
      }, idx * 72);
      state.batchTimers.push(id);
    });
  }

  batchPunchBtn.addEventListener('click', () => {
    batchPunchString(batchInput.value);
    batchInput.value = '';
  });

  batchInput.addEventListener('keydown', (evt) => {
    if (evt.key === 'Enter') {
      evt.preventDefault();
      batchPunchString(batchInput.value);
      batchInput.value = '';
    }
  });

  clearTapeBtn.addEventListener('click', () => {
    stopOpticalReader();
    clearBatchTimers();
    state.frames = [];
    state.baudotPunchShift = 'LTRS';
    setOpticalLeds(0, 8);
    tapeInspector.textContent = '紙帶已清空，請重新打字或選擇經典電文。';
    renderPaperTape();
  });

  document.querySelectorAll('.preset-chip[data-text]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopOpticalReader();
      clearBatchTimers();
      state.frames = [];
      state.baudotPunchShift = 'LTRS';
      renderPaperTape();
      batchPunchString(btn.getAttribute('data-text') || '');
    });
  });

  // ==================== OPTICAL TAPE READER & GREEN-BAR PRINTOUT ====================
  function renderPrintout() {
    printoutPaper.innerHTML = '';
    const textNode = document.createTextNode(state.printText);
    const cursor = document.createElement('span');
    cursor.className = 'print-cursor';
    printoutPaper.appendChild(textNode);
    printoutPaper.appendChild(cursor);
    printoutPaper.scrollTop = printoutPaper.scrollHeight;
    printoutColDisplay.textContent = `COL ${String(state.printCol).padStart(2, '0')} / ${MAX_COL}`;
  }

  function appendPrintedChar(ch) {
    if (ch === '\x07') {
      triggerBellRing();
      state.printText += '[BELL]';
      state.printCol += 6;
    } else if (ch === '\n' || ch === '\r') {
      triggerBellRing();
      state.printText += '\n';
      state.printCol = 0;
    } else if (ch === '\x7f') {
      // DEL / RUBOUT is ignored by optical reader!
      return;
    } else {
      state.printText += ch;
      state.printCol++;
      if (state.printCol >= MAX_COL) {
        triggerBellRing();
        state.printText += '\n';
        state.printCol = 0;
      }
    }
    renderPrintout();
  }

  function clearOpticalHighlight() {
    document.querySelectorAll('.tape-col-group.reading').forEach((el) => el.classList.remove('reading'));
  }

  function stopOpticalReader() {
    if (state.readerTimer) {
      clearTimeout(state.readerTimer);
      state.readerTimer = null;
    }
    state.readerRunning = false;
    opticalLaserBar.classList.remove('active');
    feedReaderBtn.disabled = false;
    pauseReaderBtn.disabled = true;
    clearOpticalHighlight();
  }

  function stepOpticalReader() {
    if (!state.readerRunning) return;
    if (state.readerIndex >= state.frames.length) {
      stopOpticalReader();
      readerStatusText.textContent = `✅ 掃描還原完成（共讀取 ${state.frames.length} 欄）`;
      setOpticalLeds(0, 8);
      return;
    }

    const idx = state.readerIndex;
    const frame = state.frames[idx];
    const bits = state.encoding === 'baudot' ? 5 : 8;

    // Highlight column & align glowing red laser bar directly over this column!
    clearOpticalHighlight();
    const colEl = document.getElementById(`tapeCol_${idx}`);
    if (colEl) colEl.classList.add('reading');

    const colCenterX = 16 + LEADER_W + idx * COL_W + COL_W / 2;
    opticalLaserBar.style.left = `${colCenterX - 3}px`;
    opticalLaserBar.classList.add('active');

    // Keep active read head centered in scrollable chute
    const targetScroll = Math.max(0, colCenterX - tapeScrollArea.clientWidth * 0.45);
    tapeScrollArea.scrollTo({ left: targetScroll, behavior: 'smooth' });

    // Light up optical bit LEDs
    setOpticalLeds(frame.code, bits);
    const holes = countBits(frame.code, bits);
    audio.playOpticalStep(holes);

    // Decode from raw binary holes!
    if (state.encoding === 'ascii') {
      const code = frame.code;
      readerStatusText.textContent = `光學掃描中 [${idx + 1}/${state.frames.length}] → ${toBinary(code, 8)} (${frame.label})`;
      if (code === 127 || code === 255) {
        // RUBOUT skipped!
      } else if (code === 13 || code === 10) {
        appendPrintedChar('\n');
      } else if (code === 7) {
        appendPrintedChar('\x07');
      } else if (code >= 32 && code <= 126) {
        appendPrintedChar(String.fromCharCode(code));
      }
    } else {
      const code = frame.code;
      if (code === BAUDOT_LTRS_CODE) {
        state.readerBaudotShift = 'LTRS';
        readerStatusText.textContent = `光學掃描 [${idx + 1}/${state.frames.length}] → 換檔至字母模式 (LTRS)`;
      } else if (code === BAUDOT_FIGS_CODE) {
        state.readerBaudotShift = 'FIGS';
        readerStatusText.textContent = `光學掃描 [${idx + 1}/${state.frames.length}] → 換檔至數字模式 (FIGS)`;
      } else if (code === 0b00100) {
        appendPrintedChar(' ');
        readerStatusText.textContent = `光學掃描 [${idx + 1}/${state.frames.length}] → SPACE`;
      } else if (code === 0b01000) {
        appendPrintedChar('\n');
        readerStatusText.textContent = `光學掃描 [${idx + 1}/${state.frames.length}] → CR`;
      } else {
        const decoded = state.readerBaudotShift === 'LTRS'
          ? BAUDOT_LTRS_DEC[code]
          : BAUDOT_FIGS_DEC[code];
        if (decoded) appendPrintedChar(decoded);
        readerStatusText.textContent = `光學掃描 [${idx + 1}/${state.frames.length}] (${state.readerBaudotShift}) → ${decoded || '?'}`;
      }
    }

    state.readerIndex++;
    const delayMs = parseInt(readerSpeedSelect.value, 10) || 180;
    state.readerTimer = setTimeout(stepOpticalReader, delayMs);
  }

  feedReaderBtn.addEventListener('click', () => {
    if (state.frames.length === 0) {
      readerStatusText.textContent = '⚠️ 目前是空白紙帶！請先打字或點擊經典電文打孔。';
      return;
    }
    audio.ensure();
    if (state.readerIndex >= state.frames.length) {
      state.readerIndex = 0;
      state.readerBaudotShift = 'LTRS';
      if (state.printText.length > 0 && !state.printText.endsWith('\n')) {
        state.printText += '\n';
        state.printCol = 0;
        renderPrintout();
      }
    }
    state.readerRunning = true;
    feedReaderBtn.disabled = true;
    pauseReaderBtn.disabled = false;
    stepOpticalReader();
  });

  pauseReaderBtn.addEventListener('click', () => {
    stopOpticalReader();
    readerStatusText.textContent = `⏸ 已暫停於第 ${state.readerIndex} 欄（按「餵入光學讀卡機」繼續）`;
  });

  clearPaperBtn.addEventListener('click', () => {
    state.printText = '';
    state.printCol = 0;
    renderPrintout();
  });

  // ==================== BUILD VINTAGE ROUND-KEYCAP KEYBOARD ====================
  const KBD_ROWS = [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-'],
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ':'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '?'],
    [
      { label: '🔔 BELL', val: '\x07', cls: 'wide action-bell' },
      { label: 'SPACE', val: ' ', cls: 'spacebar' },
      { label: '↵ CR/LF', val: '\n', cls: 'wide' },
      { label: 'RUBOUT', val: '\x7f', cls: 'wide action-del' }
    ]
  ];

  function buildKeyboard() {
    teletypeKeyboard.innerHTML = '';
    KBD_ROWS.forEach((row) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'kbd-row';
      row.forEach((item) => {
        const isObj = typeof item === 'object';
        const label = isObj ? item.label : item;
        const val = isObj ? item.val : item;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tty-key${isObj && item.cls ? ' ' + item.cls : ''}`;
        btn.textContent = label;
        btn.dataset.val = val;
        btn.addEventListener('click', () => {
          audio.ensure();
          pushCharToTape(val, false);
        });
        rowEl.appendChild(btn);
      });
      teletypeKeyboard.appendChild(rowEl);
    });
  }

  // Physical keyboard listener on Tab 1
  window.addEventListener('keydown', (evt) => {
    if (!panelDeck.classList.contains('active')) return;
    if (document.activeElement === batchInput) return;
    if (evt.metaKey || evt.ctrlKey || evt.altKey) return;

    let mapped = null;
    if (evt.key === 'Enter') {
      mapped = '\n';
      evt.preventDefault();
    } else if (evt.key === 'Backspace' || evt.key === 'Delete') {
      mapped = '\x7f';
      evt.preventDefault();
    } else if (evt.key === ' ') {
      mapped = ' ';
      evt.preventDefault();
    } else if (evt.key.length === 1 && /^[a-zA-Z0-9\-:.,?!()\/]$/.test(evt.key)) {
      mapped = evt.key.toUpperCase();
    }

    if (mapped !== null) {
      audio.ensure();
      pushCharToTape(mapped, false);
      const keyBtn = Array.from(teletypeKeyboard.querySelectorAll('.tty-key')).find(
        (b) => b.dataset.val === mapped
      );
      if (keyBtn) {
        keyBtn.classList.add('pressed');
        setTimeout(() => keyBtn.classList.remove('pressed'), 120);
      }
    }
  });

  // ==================== TAB 2: INTERACTIVE BIT PUNCH SANDBOX ====================
  function renderSandbox() {
    const val = state.sandboxValue;
    const layout = getTrackLayout('ascii');
    sandboxPins.innerHTML = '';

    layout.forEach((tr) => {
      if (tr.type === 'sprocket') {
        const div = document.createElement('div');
        div.className = 'sprocket-divider';
        div.innerHTML = '<span class="pin-weight">⚙ 導孔</span><span class="sprocket-hole-dot" title="齒輪傳動導孔"></span>';
        sandboxPins.appendChild(div);
        return;
      }
      const isOne = ((val >> tr.bit) & 1) === 1;
      const row = document.createElement('div');
      row.className = 'sandbox-pin-row';
      const lbl = document.createElement('span');
      lbl.className = 'pin-weight';
      lbl.textContent = `${tr.label}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pin-btn${isOne ? ' punched' : ''}`;
      btn.textContent = isOne ? '1' : '0';
      btn.setAttribute('aria-pressed', String(isOne));
      btn.title = `切換位元 ${tr.label}`;
      btn.addEventListener('click', () => {
        audio.ensure();
        audio.playPunchClack();
        state.sandboxValue ^= (1 << tr.bit);
        renderSandbox();
      });
      row.appendChild(lbl);
      row.appendChild(btn);
      sandboxPins.appendChild(row);
    });

    sandboxDec.textContent = String(val);
    sandboxBin.textContent = toBinary(val, 8);
    sandboxHex.textContent = `0x${val.toString(16).toUpperCase().padStart(2, '0')}`;

    const activeWeights = [];
    for (let b = 7; b >= 0; b--) {
      if ((val >> b) & 1) activeWeights.push(1 << b);
    }
    const expr = activeWeights.length ? activeWeights.join(' + ') : '0';

    if (val === 32) {
      sandboxChar.textContent = 'SPACE';
      sandboxNote.textContent = `${expr} = 32 → 空白鍵（SPACE）`;
    } else if (val === 127 || val === 255) {
      sandboxChar.textContent = 'DEL';
      sandboxNote.textContent = `${expr} = ${val} → RUBOUT / DEL 刪除碼（全孔作廢，讀帶機自動略過！）`;
    } else if (val === 7) {
      sandboxChar.textContent = 'BEL';
      sandboxNote.textContent = `${expr} = 7 → 響鈴控制碼 BEL（觸發電傳打字機金屬鈴 DING!）`;
    } else if (val === 13) {
      sandboxChar.textContent = 'CR';
      sandboxNote.textContent = `${expr} = 13 → 歸位控制碼 CR（印字頭回到最左側）`;
    } else if (val >= 33 && val <= 126) {
      const c = String.fromCharCode(val);
      sandboxChar.textContent = c;
      sandboxNote.textContent = `${expr} = ${val} → 可列印 ASCII 字元「${c}」`;
    } else if (val > 127) {
      sandboxChar.textContent = 'EXT';
      sandboxNote.textContent = `${expr} = ${val} → 最高位元 b7 (128) 被打孔（早期常用作同位檢查 Parity Bit）`;
    } else {
      sandboxChar.textContent = 'CTL';
      sandboxNote.textContent = `${expr} = ${val} → ASCII 控制字元（0–31 用於控制機器動作）`;
    }
  }

  sandboxResetBtn.addEventListener('click', () => {
    state.sandboxValue = 0;
    renderSandbox();
  });

  document.querySelectorAll('.preset-chip[data-sandbox-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-sandbox-char');
      audio.ensure();
      audio.playPunchClack();
      state.sandboxValue = target === 'DEL' ? 127 : target.charCodeAt(0);
      renderSandbox();
    });
  });

  // ==================== TAB 3: OPTICAL HOLE DECODER QUIZ ====================
  function loadQuizBest() {
    try {
      const saved = localStorage.getItem(QUIZ_STORAGE_KEY);
      if (saved) state.quizBest = Math.max(0, parseInt(saved, 10) || 0);
    } catch (_) {}
    quizBest.textContent = String(state.quizBest);
  }

  function saveQuizBest() {
    if (state.quizScore > state.quizBest) {
      state.quizBest = state.quizScore;
      quizBest.textContent = String(state.quizBest);
      try {
        localStorage.setItem(QUIZ_STORAGE_KEY, String(state.quizBest));
      } catch (_) {}
    }
  }

  function updateQuizStats() {
    quizScore.textContent = String(state.quizScore);
    quizStreak.textContent = String(state.quizStreak);
    const acc = state.quizTotal > 0 ? Math.round((state.quizCorrect / state.quizTotal) * 100) : 0;
    quizAcc.textContent = `${acc}%`;
    quizBest.textContent = String(state.quizBest);
  }

  function renderQuizTapeSvg(word) {
    const layout = getTrackLayout('ascii');
    const colW = 58;
    const rulerW = 80;
    const padRight = 32;
    const totalW = rulerW + word.length * colW + padRight;
    const svgH = 256;
    const tapeTop = 20;
    const tapeBottom = 224;
    const tapeH = tapeBottom - tapeTop;

    quizTapeDisplay.setAttribute('width', String(totalW));
    quizTapeDisplay.setAttribute('height', String(svgH));
    quizTapeDisplay.setAttribute('viewBox', `0 0 ${totalW} ${svgH}`);
    quizTapeDisplay.innerHTML = '';

    // Tape paper strip
    quizTapeDisplay.appendChild(createSvgEl('rect', {
      x: rulerW - 8,
      y: tapeTop,
      width: word.length * colW + padRight + 4,
      height: tapeH,
      rx: 6,
      fill: '#f3e2a2',
      stroke: '#c8b062',
      'stroke-width': 2
    }));

    const padY = 16;
    const stepY = (tapeH - padY * 2) / (layout.length - 1);
    const trackYs = layout.map((_, idx) => tapeTop + padY + idx * stepY);

    // Left track weight ruler
    layout.forEach((tr, rIdx) => {
      const y = trackYs[rIdx];
      const txt = createSvgEl('text', {
        x: rulerW - 16,
        y: y + 4,
        'text-anchor': 'end',
        fill: tr.type === 'sprocket' ? '#f3c862' : '#d8decb',
        'font-size': '11',
        'font-weight': '800',
        'font-family': 'ui-monospace, Menlo, monospace'
      });
      txt.textContent = tr.label;
      quizTapeDisplay.appendChild(txt);

      // Faint alignment guideline across tape
      quizTapeDisplay.appendChild(createSvgEl('line', {
        x1: rulerW - 6, y1: y, x2: totalW - 8, y2: y,
        stroke: 'rgba(130, 108, 46, 0.16)', 'stroke-width': 1
      }));
    });

    // Draw each mystery character column
    word.split('').forEach((ch, idx) => {
      const code = ch.charCodeAt(0);
      const cx = rulerW + idx * colW + colW / 2;

      const idxLabel = createSvgEl('text', {
        x: cx,
        y: svgH - 8,
        'text-anchor': 'middle',
        fill: '#f3e2a2',
        'font-size': '12',
        'font-weight': '800',
        'font-family': 'ui-monospace, Menlo, monospace'
      });
      idxLabel.textContent = `字元 #${idx + 1}`;
      quizTapeDisplay.appendChild(idxLabel);

      layout.forEach((tr, rIdx) => {
        const cy = trackYs[rIdx];
        if (tr.type === 'sprocket') {
          quizTapeDisplay.appendChild(createSvgEl('circle', {
            cx, cy, r: 4,
            fill: '#191916', stroke: '#bfa658', 'stroke-width': 1
          }));
          return;
        }
        const isOne = ((code >> tr.bit) & 1) === 1;
        if (isOne) {
          quizTapeDisplay.appendChild(createSvgEl('circle', {
            cx, cy, r: 8,
            fill: '#151512', stroke: '#bfa658', 'stroke-width': 1.2
          }));
        } else {
          quizTapeDisplay.appendChild(createSvgEl('circle', {
            cx, cy, r: 2.2,
            fill: 'rgba(130, 108, 46, 0.28)'
          }));
        }
      });
    });
  }

  function nextQuizQuestion() {
    state.quizLocked = false;
    quizAnswerInput.value = '';
    quizFeedback.className = 'quiz-feedback';

    if (state.quizMode === 'single') {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const target = letters[Math.floor(Math.random() * letters.length)];
      state.quizTarget = target;
      renderQuizTapeSvg(target);

      // Generate 4 distinct choices
      const opts = new Set([target]);
      while (opts.size < 4) {
        opts.add(letters[Math.floor(Math.random() * letters.length)]);
      }
      const shuffled = Array.from(opts).sort(() => Math.random() - 0.5);
      quizChoices.classList.remove('hidden');
      quizChoices.innerHTML = '';
      shuffled.forEach((ch) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';
        btn.textContent = ch;
        btn.addEventListener('click', () => evaluateQuizAnswer(ch, btn));
        quizChoices.appendChild(btn);
      });
      quizFeedback.textContent = '請加總黑色穿孔的二進位權重，選出或輸入對應的英文字母！';
    } else {
      const word = QUIZ_WORDS[Math.floor(Math.random() * QUIZ_WORDS.length)];
      state.quizTarget = word;
      renderQuizTapeSvg(word);
      quizChoices.classList.add('hidden');
      quizFeedback.textContent = `請逐欄解讀這 ${word.length} 個 ASCII 字母，並在下方輸入框送出完整單字！`;
    }
  }

  function buildAnswerBreakdown(word) {
    return word.split('').map((ch) => {
      const code = ch.charCodeAt(0);
      const weights = [];
      for (let b = 7; b >= 0; b--) {
        if ((code >> b) & 1) weights.push(1 << b);
      }
      return `${ch}(${weights.join('+')}=${code})`;
    }).join('　');
  }

  function evaluateQuizAnswer(rawInput, clickedBtn = null) {
    if (state.quizLocked) return;
    const guess = rawInput.trim().toUpperCase();
    if (!guess) return;

    state.quizLocked = true;
    state.quizTotal++;
    const isCorrect = guess === state.quizTarget;
    const breakdown = buildAnswerBreakdown(state.quizTarget);

    // Disable choice buttons & mark answer
    quizChoices.querySelectorAll('.choice-btn').forEach((b) => {
      b.disabled = true;
      if (b.textContent === state.quizTarget) b.classList.add('correct');
      else if (b === clickedBtn && !isCorrect) b.classList.add('wrong');
    });

    if (isCorrect) {
      state.quizCorrect++;
      state.quizStreak++;
      const pts = (state.quizMode === 'word' ? 150 : 60) + state.quizStreak * 15;
      state.quizScore += pts;
      saveQuizBest();
      audio.playQuizFeedback(true);
      quizFeedback.className = 'quiz-feedback ok';
      quizFeedback.innerHTML = `✅ 解碼正確！答案正是 <strong>${state.quizTarget}</strong>（+${pts} 分）<br />孔位解析：${breakdown}`;
    } else {
      state.quizStreak = 0;
      audio.playQuizFeedback(false);
      quizFeedback.className = 'quiz-feedback err';
      quizFeedback.innerHTML = `❌ 差一點！正確答案是 <strong>${state.quizTarget}</strong>（你答了 ${guess}）<br />孔位解析：${breakdown}`;
    }
    updateQuizStats();
  }

  quizModeSingleBtn.addEventListener('click', () => {
    state.quizMode = 'single';
    quizModeSingleBtn.classList.add('active');
    quizModeWordBtn.classList.remove('active');
    nextQuizQuestion();
  });

  quizModeWordBtn.addEventListener('click', () => {
    state.quizMode = 'word';
    quizModeWordBtn.classList.add('active');
    quizModeSingleBtn.classList.remove('active');
    nextQuizQuestion();
  });

  quizHintToggleBtn.addEventListener('click', () => {
    const hidden = quizHintBox.classList.toggle('hidden');
    quizHintToggleBtn.textContent = hidden ? '💡 顯示 ASCII 速查提示' : '🙈 隱藏速查提示';
  });

  quizSubmitBtn.addEventListener('click', () => evaluateQuizAnswer(quizAnswerInput.value));
  quizAnswerInput.addEventListener('keydown', (evt) => {
    if (evt.key === 'Enter') {
      evt.preventDefault();
      if (state.quizLocked) nextQuizQuestion();
      else evaluateQuizAnswer(quizAnswerInput.value);
    }
  });
  quizNextBtn.addEventListener('click', nextQuizQuestion);

  // ==================== INIT ====================
  buildKeyboard();
  renderLegendAndLeds();
  renderPrintout();
  renderSandbox();
  loadQuizBest();
  updateQuizStats();
  nextQuizQuestion();

  // Pre-punch a welcoming sample tape silently so user sees rich perforated paper tape right away!
  'HELLO 1963'.split('').forEach((ch) => pushCharToTape(ch, true));
  renderPaperTape(false);
  inspectColumn(0);
})();
