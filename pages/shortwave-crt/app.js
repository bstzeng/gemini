(function () {
  "use strict";

  /* =========================================================
     1. Safe LocalStorage Helpers
     ========================================================= */
  function safeGetStorage(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      return val !== null ? JSON.parse(val) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeSetStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore restricted storage environments
    }
  }

  /* =========================================================
     2. 5 Hidden Shortwave Stations Definition
     ========================================================= */
  const MIN_FREQ = 3.0;
  const MAX_FREQ = 12.0;

  // Morse sequence for "GEMINI" (--. . -- .. -. ..)
  // Represented as [onDurationUnits, offDurationUnits]
  const GEMINI_MORSE_TIMELINE = (() => {
    const letters = [
      { ch: "G", code: "--." },
      { ch: "E", code: "." },
      { ch: "M", code: "--" },
      { ch: "I", code: ".." },
      { ch: "N", code: "-." },
      { ch: "I", code: ".." }
    ];
    const unit = 0.11; // seconds per dot
    const events = [];
    let t = 0;
    letters.forEach((item) => {
      for (let i = 0; i < item.code.length; i++) {
        const sym = item.code[i];
        const dur = sym === "-" ? unit * 3 : unit;
        events.push({ start: t, end: t + dur, ch: item.ch, code: item.code });
        t += dur + unit; // intra-letter gap
      }
      t += unit * 2; // inter-letter gap (total 3 units)
    });
    const totalDur = t + unit * 6; // pause before repeating
    return { events, totalDur };
  })();

  function getMorseState(timeSec) {
    const t = timeSec % GEMINI_MORSE_TIMELINE.totalDur;
    for (let i = 0; i < GEMINI_MORSE_TIMELINE.events.length; i++) {
      const ev = GEMINI_MORSE_TIMELINE.events[i];
      if (t >= ev.start && t <= ev.end) {
        return { on: true, ch: ev.ch, code: ev.code };
      }
    }
    return { on: false, ch: "", code: "" };
  }

  // Numbers Station timeline: 4-note eerie chime + spoken digits 7 - 3 - 9 - 2
  const NUMBERS_TIMELINE = [
    { start: 0.0, end: 0.35, kind: "chime", freq: 659.25, label: "♪ 前奏信號" },
    { start: 0.42, end: 0.77, kind: "chime", freq: 523.25, label: "♪ 前奏信號" },
    { start: 0.84, end: 1.19, kind: "chime", freq: 587.33, label: "♪ 前奏信號" },
    { start: 1.26, end: 1.75, kind: "chime", freq: 392.0, label: "♪ 前奏信號" },
    { start: 2.2, end: 2.75, kind: "digit", f1: 520, f2: 1480, label: "語音播報：7" },
    { start: 3.05, end: 3.6, kind: "digit", f1: 420, f2: 1850, label: "語音播報：3" },
    { start: 3.9, end: 4.45, kind: "digit", f1: 640, f2: 1180, label: "語音播報：9" },
    { start: 4.75, end: 5.3, kind: "digit", f1: 350, f2: 2050, label: "語音播報：2" }
  ];
  const NUMBERS_PERIOD = 6.2;

  function getNumbersState(timeSec) {
    const t = timeSec % NUMBERS_PERIOD;
    for (let i = 0; i < NUMBERS_TIMELINE.length; i++) {
      const ev = NUMBERS_TIMELINE[i];
      if (t >= ev.start && t <= ev.end) {
        const local = (t - ev.start) / (ev.end - ev.start);
        return { active: true, ev, local };
      }
    }
    return { active: false, ev: null, local: 0 };
  }

  const STATIONS = [
    {
      id: "uvb76",
      freq: 4.625,
      bandwidth: 0.045,
      bandHint: "4.50 – 4.80 MHz",
      name: "UVB-76 蜂鳴器電台 (The Buzzer)",
      code: "MDZhB-76",
      shortDesc: "自冷戰時期持續發射的低沉規律蜂鳴脈衝，波形呈現方波狀短促叢發。",
      clue: "在 4.6 MHz 附近仔細聆聽規律的低頻『嗡—嗡—』蜂鳴聲。"
    },
    {
      id: "numbers",
      freq: 5.840,
      bandwidth: 0.045,
      bandHint: "5.70 – 6.00 MHz",
      name: "神秘數字電台 (Numbers Station)",
      code: "7-3-9-2",
      shortDesc: "詭譎的四音符冷戰鐘聲前奏，隨後播報四組共振峰調變加密數字 7-3-9-2。",
      clue: "在 5.8 MHz 區間搜尋四音階鐘聲與語音調變波形。"
    },
    {
      id: "morse",
      freq: 7.120,
      bandwidth: 0.04,
      bandHint: "7.00 – 7.25 MHz",
      name: "CW 秘密電報台 (Morse Beacon)",
      code: "GEMINI",
      shortDesc: "清晰的 720 Hz 等幅電報（CW），持續以國際摩斯電碼發送呼號 GEMINI。",
      clue: "於 40 米業餘無線電頻段（7.1 MHz 附近）尋找清脆的滴滴答答電報聲。"
    },
    {
      id: "lissajous",
      freq: 9.350,
      bandwidth: 0.045,
      bandHint: "9.20 – 9.50 MHz",
      name: "Lissajous 相位信標 (雙頻諧波)",
      code: "LISSA-3:2",
      shortDesc: "純淨的 3:2 雙頻諧波正弦訊號；切換至 X-Y 模式並微調 PHASE 即可看見立體 3:2 李薩如結！",
      clue: "在 9.3 MHz 附近有純淨雙音和弦；找到後記得切換 X-Y 模式觀察幾何圖形！"
    },
    {
      id: "pulsar",
      freq: 11.480,
      bandwidth: 0.045,
      bandHint: "11.30 – 11.65 MHz",
      name: "太空測距脈衝台 (Pulsar / Telemetry)",
      code: "PULSAR-11",
      shortDesc: "深空測距遙測掃頻脈衝，帶有鋸齒波與都卜勒下掃頻率特徵。",
      clue: "掃描高頻段 11.4 – 11.6 MHz，尋找週期性太空雷達掃頻聲響。"
    }
  ];

  const LAB_PRESETS = {
    "1:1": { label: "測試台：1:1 圓形 / 橢圓", rx: 1, ry: 1 },
    "2:1": { label: "測試台：2:1 蝴蝶結（∞）", rx: 2, ry: 1 },
    "3:2": { label: "測試台：3:2 經典諧波結", rx: 3, ry: 2 },
    "4:3": { label: "測試台：4:3 複雜駐波網", rx: 4, ry: 3 }
  };

  /* =========================================================
     3. Application State
     ========================================================= */
  const state = {
    power: false,
    crtWarmup: 0, // 0..1 smooth beam open/close
    muted: false,
    volume: 0.65,
    freq: 4.600,
    knobAngleDeg: 0,
    timebase: 1.0, // ms/div (0.4..3.6)
    gain: 1.0,     // amplitude multiplier (0.3..2.2)
    phaseDeg: 0,   // 0..360
    xyMode: false,
    labPreset: null, // null = live radio, or "1:1" | "2:1" | "3:2" | "4:3"
    showHints: false,
    discovered: safeGetStorage("shortwave_discovered_v1", {}),
    sMeterSmooth: 0,
    activeStation: null,
    activeStrength: 0,
    lastDetentStep: 0
  };

  /* =========================================================
     4. Web Audio API Real-Time Shortwave Synthesizer
     ========================================================= */
  const RadioAudio = {
    ctx: null,
    initialized: false,
    masterGain: null,
    staticGain: null,
    hetOsc: null,
    hetGain: null,

    // Station voices
    buzzOsc1: null,
    buzzOsc2: null,
    buzzGain: null,

    numOsc1: null,
    numOsc2: null,
    numGain: null,

    cwOsc: null,
    cwGain: null,

    lissaOsc1: null,
    lissaOsc2: null,
    lissaGain: null,

    pulsarOsc: null,
    pulsarGain: null,

    ensureInit() {
      if (this.initialized && this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return true;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master Gain
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.connect(ctx.destination);
      this.masterGain = master;

      // 1) Shortwave Band-limited White Noise Static
      const bufLen = ctx.sampleRate * 3;
      const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const staticBP = ctx.createBiquadFilter();
      staticBP.type = "bandpass";
      staticBP.frequency.setValueAtTime(1350, ctx.currentTime);
      staticBP.Q.setValueAtTime(0.95, ctx.currentTime);

      const staticLP = ctx.createBiquadFilter();
      staticLP.type = "lowpass";
      staticLP.frequency.setValueAtTime(3200, ctx.currentTime);

      const staticGain = ctx.createGain();
      staticGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      noiseSrc.connect(staticBP);
      staticBP.connect(staticLP);
      staticLP.connect(staticGain);
      staticGain.connect(master);
      noiseSrc.start();
      this.staticGain = staticGain;

      // 2) Heterodyne Carrier Tuning Whistle
      const hetOsc = ctx.createOscillator();
      hetOsc.type = "sine";
      hetOsc.frequency.setValueAtTime(900, ctx.currentTime);
      const hetGain = ctx.createGain();
      hetGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      hetOsc.connect(hetGain);
      hetGain.connect(master);
      hetOsc.start();
      this.hetOsc = hetOsc;
      this.hetGain = hetGain;

      // 3) Station 1: UVB-76 Buzzer (gritty dual sawtooth/square through nasal filter)
      const buzzOsc1 = ctx.createOscillator();
      const buzzOsc2 = ctx.createOscillator();
      buzzOsc1.type = "sawtooth";
      buzzOsc2.type = "square";
      buzzOsc1.frequency.setValueAtTime(112, ctx.currentTime);
      buzzOsc2.frequency.setValueAtTime(224, ctx.currentTime);

      const buzzFilter = ctx.createBiquadFilter();
      buzzFilter.type = "bandpass";
      buzzFilter.frequency.setValueAtTime(480, ctx.currentTime);
      buzzFilter.Q.setValueAtTime(2.8, ctx.currentTime);

      const buzzGain = ctx.createGain();
      buzzGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      buzzOsc1.connect(buzzFilter);
      buzzOsc2.connect(buzzFilter);
      buzzFilter.connect(buzzGain);
      buzzGain.connect(master);
      buzzOsc1.start();
      buzzOsc2.start();
      this.buzzOsc1 = buzzOsc1;
      this.buzzOsc2 = buzzOsc2;
      this.buzzGain = buzzGain;

      // 4) Station 2: Numbers Station (eerie chime + speech-like formant synth)
      const numOsc1 = ctx.createOscillator();
      const numOsc2 = ctx.createOscillator();
      numOsc1.type = "triangle";
      numOsc2.type = "sine";
      numOsc1.frequency.setValueAtTime(520, ctx.currentTime);
      numOsc2.frequency.setValueAtTime(1480, ctx.currentTime);
      const numGain = ctx.createGain();
      numGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      numOsc1.connect(numGain);
      numOsc2.connect(numGain);
      numGain.connect(master);
      numOsc1.start();
      numOsc2.start();
      this.numOsc1 = numOsc1;
      this.numOsc2 = numOsc2;
      this.numGain = numGain;

      // 5) Station 3: CW Morse Beacon (720 Hz pure tone)
      const cwOsc = ctx.createOscillator();
      cwOsc.type = "sine";
      cwOsc.frequency.setValueAtTime(720, ctx.currentTime);
      const cwGain = ctx.createGain();
      cwGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      cwOsc.connect(cwGain);
      cwGain.connect(master);
      cwOsc.start();
      this.cwOsc = cwOsc;
      this.cwGain = cwGain;

      // 6) Station 4: Lissajous Harmonic Beacon (330 Hz + 495 Hz exact 2:3 ratio)
      const lissaOsc1 = ctx.createOscillator();
      const lissaOsc2 = ctx.createOscillator();
      lissaOsc1.type = "sine";
      lissaOsc2.type = "sine";
      lissaOsc1.frequency.setValueAtTime(330, ctx.currentTime);
      lissaOsc2.frequency.setValueAtTime(495, ctx.currentTime);
      const lissaGain = ctx.createGain();
      lissaGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      lissaOsc1.connect(lissaGain);
      lissaOsc2.connect(lissaGain);
      lissaGain.connect(master);
      lissaOsc1.start();
      lissaOsc2.start();
      this.lissaOsc1 = lissaOsc1;
      this.lissaOsc2 = lissaOsc2;
      this.lissaGain = lissaGain;

      // 7) Station 5: Space Pulsar / Telemetry Sweep
      const pulsarOsc = ctx.createOscillator();
      pulsarOsc.type = "sawtooth";
      pulsarOsc.frequency.setValueAtTime(600, ctx.currentTime);
      const pulsarFilter = ctx.createBiquadFilter();
      pulsarFilter.type = "bandpass";
      pulsarFilter.frequency.setValueAtTime(1200, ctx.currentTime);
      pulsarFilter.Q.setValueAtTime(3.2, ctx.currentTime);
      const pulsarGain = ctx.createGain();
      pulsarGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      pulsarOsc.connect(pulsarFilter);
      pulsarFilter.connect(pulsarGain);
      pulsarGain.connect(master);
      pulsarOsc.start();
      this.pulsarOsc = pulsarOsc;
      this.pulsarGain = pulsarGain;

      this.initialized = true;
      return true;
    },

    playClick(freq = 1200, vol = 0.08) {
      if (state.muted) return;
      if (!this.ensureInit()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.3, now + 0.024);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    },

    playUnlockChime() {
      if (state.muted) return;
      if (!this.ensureInit()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const start = this.ctx.currentTime + idx * 0.08;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.11, start + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.25);
      });
    },

    update(timeSec, nearestStation, strength, deltaMHz) {
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;

      const effectiveMaster = state.power && !state.muted ? state.volume * 0.72 : 0.0001;
      this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.03);

      if (!state.power || state.muted) {
        this.staticGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.hetGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.buzzGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.numGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.cwGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.lissaGain.gain.setTargetAtTime(0.0001, now, 0.03);
        this.pulsarGain.gain.setTargetAtTime(0.0001, now, 0.03);
        return;
      }

      // Ionospheric QSB slow atmospheric fading
      const qsb = 0.88 + 0.12 * Math.sin(timeSec * 0.9);
      const staticLevel = (0.035 + (1 - strength) * 0.24) * qsb;
      this.staticGain.gain.setTargetAtTime(staticLevel, now, 0.04);

      // Subtle heterodyne carrier whistle when tuning just off-center
      const absD = Math.abs(deltaMHz);
      if (absD > 0.008 && absD < 0.09) {
        const hetFreq = Math.min(2600, Math.max(240, absD * 26000));
        const hetAmp = Math.sin(((absD - 0.008) / 0.082) * Math.PI) * 0.055;
        this.hetOsc.frequency.setTargetAtTime(hetFreq, now, 0.02);
        this.hetGain.gain.setTargetAtTime(hetAmp, now, 0.025);
      } else {
        this.hetGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }

      // Reset all station voices to silent except active one
      const activeId = strength > 0.04 && nearestStation ? nearestStation.id : "";

      // 1) UVB-76 Buzzer: 0.85s ON / 1.45s OFF
      if (activeId === "uvb76") {
        const cycle = timeSec % 2.3;
        const on = cycle < 0.85;
        this.buzzGain.gain.setTargetAtTime(on ? strength * 0.34 : 0.0001, now, 0.012);
      } else {
        this.buzzGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }

      // 2) Numbers Station
      if (activeId === "numbers") {
        const ns = getNumbersState(timeSec);
        if (ns.active && ns.ev) {
          if (ns.ev.kind === "chime") {
            this.numOsc1.frequency.setTargetAtTime(ns.ev.freq, now, 0.01);
            this.numOsc2.frequency.setTargetAtTime(ns.ev.freq * 2, now, 0.01);
            const env = Math.exp(-ns.local * 2.2);
            this.numGain.gain.setTargetAtTime(strength * 0.22 * env, now, 0.012);
          } else {
            // Robotic formant digit sweep
            const vibrato = Math.sin(timeSec * 28) * 18;
            this.numOsc1.frequency.setTargetAtTime(ns.ev.f1 + vibrato, now, 0.015);
            this.numOsc2.frequency.setTargetAtTime(ns.ev.f2 - ns.local * 140, now, 0.015);
            const env = Math.sin(ns.local * Math.PI);
            this.numGain.gain.setTargetAtTime(strength * 0.2 * env, now, 0.015);
          }
        } else {
          this.numGain.gain.setTargetAtTime(0.0001, now, 0.02);
        }
      } else {
        this.numGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }

      // 3) CW Morse Beacon ("GEMINI")
      if (activeId === "morse") {
        const ms = getMorseState(timeSec);
        this.cwGain.gain.setTargetAtTime(ms.on ? strength * 0.24 : 0.0001, now, 0.008);
      } else {
        this.cwGain.gain.setTargetAtTime(0.0001, now, 0.025);
      }

      // 4) Lissajous Harmonic Beacon (330 Hz + 495 Hz)
      if (activeId === "lissajous") {
        const shimmer = 0.92 + 0.08 * Math.sin(timeSec * 2.2);
        this.lissaGain.gain.setTargetAtTime(strength * 0.16 * shimmer, now, 0.03);
      } else {
        this.lissaGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }

      // 5) Space Pulsar / Telemetry Sweep
      if (activeId === "pulsar") {
        const cyc = timeSec % 1.35;
        if (cyc < 0.48) {
          const p = cyc / 0.48;
          const sweepFreq = 1040 - p * 680 + Math.sin(p * 18) * 35;
          this.pulsarOsc.frequency.setTargetAtTime(sweepFreq, now, 0.01);
          const env = Math.sin(p * Math.PI);
          this.pulsarGain.gain.setTargetAtTime(strength * 0.25 * env, now, 0.01);
        } else if (cyc > 0.78 && cyc < 0.87) {
          // Sharp telemetry beacon ping
          this.pulsarOsc.frequency.setTargetAtTime(1480, now, 0.006);
          this.pulsarGain.gain.setTargetAtTime(strength * 0.22, now, 0.008);
        } else {
          this.pulsarGain.gain.setTargetAtTime(0.0001, now, 0.015);
        }
      } else {
        this.pulsarGain.gain.setTargetAtTime(0.0001, now, 0.03);
      }
    }
  };

  /* =========================================================
     5. DOM Element References
     ========================================================= */
  const els = {
    muteBtn: document.getElementById("muteBtn"),
    muteIcon: document.getElementById("muteIcon"),
    muteLabel: document.getElementById("muteLabel"),
    powerLamp: document.getElementById("powerLamp"),
    powerToggleBtn: document.getElementById("powerToggleBtn"),
    powerToggleText: document.getElementById("powerToggleText"),

    crtCanvas: document.getElementById("crtCanvas"),
    crtModeHud: document.getElementById("crtModeHud"),
    crtScaleHud: document.getElementById("crtScaleHud"),
    crtStatusHud: document.getElementById("crtStatusHud"),
    crtLiveDecodeHud: document.getElementById("crtLiveDecodeHud"),

    timebaseSlider: document.getElementById("timebaseSlider"),
    timebaseVal: document.getElementById("timebaseVal"),
    gainSlider: document.getElementById("gainSlider"),
    gainVal: document.getElementById("gainVal"),
    phaseSlider: document.getElementById("phaseSlider"),
    phaseVal: document.getElementById("phaseVal"),
    xyModeBtn: document.getElementById("xyModeBtn"),
    xyLed: document.getElementById("xyLed"),
    xyBtnLabel: document.getElementById("xyBtnLabel"),

    freqDigital: document.getElementById("freqDigital"),
    dialNeedle: document.getElementById("dialNeedle"),
    sMeterText: document.getElementById("sMeterText"),
    sMeterNeedleGroup: document.getElementById("sMeterNeedleGroup"),
    signalLedBar: document.getElementById("signalLedBar"),
    lockPercentText: document.getElementById("lockPercentText"),
    detectedStationHint: document.getElementById("detectedStationHint"),
    logSignalBtn: document.getElementById("logSignalBtn"),

    tuningKnob: document.getElementById("tuningKnob"),
    knobRotor: document.getElementById("knobRotor"),
    freqSlider: document.getElementById("freqSlider"),
    volumeSlider: document.getElementById("volumeSlider"),
    volumeVal: document.getElementById("volumeVal"),
    radioBanner: document.getElementById("radioBanner"),

    tabBtnMission: document.getElementById("tabBtnMission"),
    tabBtnGuide: document.getElementById("tabBtnGuide"),
    tabMission: document.getElementById("tab-mission"),
    tabGuide: document.getElementById("tab-guide"),
    missionCountBadge: document.getElementById("missionCountBadge"),
    missionProgressFill: document.getElementById("missionProgressFill"),
    stationCardsGrid: document.getElementById("stationCardsGrid"),
    toggleHintsBtn: document.getElementById("toggleHintsBtn"),
    resetMissionBtn: document.getElementById("resetMissionBtn"),

    guideGainVal: document.getElementById("guideGainVal"),
    guideTimebaseVal: document.getElementById("guideTimebaseVal"),
    guidePhaseVal: document.getElementById("guidePhaseVal"),
    guideModeVal: document.getElementById("guideModeVal"),
    labActiveBadge: document.getElementById("labActiveBadge"),
    labReturnRadioBtn: document.getElementById("labReturnRadioBtn")
  };

  const ctx2d = els.crtCanvas.getContext("2d");
  const ledBarSpans = Array.from(els.signalLedBar.querySelectorAll("span"));

  /* =========================================================
     6. Frequency & Signal Calculation Helpers
     ========================================================= */
  function clampFreq(f) {
    return Math.round(Math.max(MIN_FREQ, Math.min(MAX_FREQ, f)) * 1000) / 1000;
  }

  function findNearestStation(freq) {
    let best = null;
    let bestDelta = Infinity;
    for (let i = 0; i < STATIONS.length; i++) {
      const d = freq - STATIONS[i].freq;
      if (Math.abs(d) < Math.abs(bestDelta)) {
        bestDelta = d;
        best = STATIONS[i];
      }
    }
    // Gaussian selectivity curve for authentic IF bandpass tuning
    const sigma = best ? best.bandwidth : 0.04;
    const strength = best ? Math.exp(-0.5 * Math.pow(bestDelta / (sigma * 0.55), 2)) : 0;
    return { station: best, delta: bestDelta, strength };
  }

  function setFrequency(newFreq, playTick = false) {
    const clamped = clampFreq(newFreq);
    const diff = clamped - state.freq;
    state.freq = clamped;
    state.knobAngleDeg += diff * 720; // Smooth geared vernier rotation

    // Exit Lab Preset automatically if user manually tunes the radio
    if (state.labPreset !== null && Math.abs(diff) > 0.001) {
      setLabPreset(null);
    }

    const stepIdx = Math.round(clamped * 40);
    if (playTick && stepIdx !== state.lastDetentStep) {
      state.lastDetentStep = stepIdx;
      RadioAudio.playClick(1650, 0.025);
    }

    updateDialUI();
  }

  function updateDialUI() {
    els.freqDigital.textContent = state.freq.toFixed(3);
    els.freqSlider.value = state.freq.toFixed(3);
    els.tuningKnob.setAttribute("aria-valuenow", state.freq.toFixed(3));
    const pct = ((state.freq - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * 100;
    els.dialNeedle.style.left = `${Math.max(2, Math.min(98, pct))}%`;
    els.knobRotor.style.transform = `rotate(${state.knobAngleDeg}deg)`;
  }

  function updateScopeControlsUI() {
    els.timebaseVal.textContent = `${state.timebase.toFixed(1)} ms/div`;
    els.gainVal.textContent = `${state.gain.toFixed(2)}×`;
    els.phaseVal.textContent = `${state.phaseDeg}°`;
    els.crtScaleHud.textContent = `${state.timebase.toFixed(1)} ms/div · ${state.gain.toFixed(1)}× AMP · φ=${state.phaseDeg}°`;
    els.crtModeHud.textContent = state.xyMode ? "MODE: X-Y LISSAJOUS" : "MODE: Y-T TIMEBASE";

    els.xyModeBtn.classList.toggle("active", state.xyMode);
    els.xyModeBtn.setAttribute("aria-pressed", String(state.xyMode));
    els.xyBtnLabel.textContent = state.xyMode ? "X-Y LISSAJOUS：開啟" : "X-Y LISSAJOUS：關閉";

    // Sync Guide Live Readouts
    els.guideGainVal.textContent = `${state.gain.toFixed(2)}×`;
    els.guideTimebaseVal.textContent = `${state.timebase.toFixed(1)} ms/div`;
    els.guidePhaseVal.textContent = `${state.phaseDeg}°`;
    els.guideModeVal.textContent = state.xyMode ? "X-Y 李薩如模式" : "Y-T 時間軸";
  }

  function setLabPreset(presetKey) {
    state.labPreset = presetKey;
    document.querySelectorAll(".lab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lab === presetKey);
    });
    if (presetKey && LAB_PRESETS[presetKey]) {
      if (!state.power) togglePower(true);
      state.xyMode = true;
      els.labActiveBadge.textContent = LAB_PRESETS[presetKey].label;
      els.radioBanner.textContent = `🧪 已切換至「${LAB_PRESETS[presetKey].label}」，試著拖動上方 PHASE 滑桿觀察圖形 3D 旋轉！`;
    } else {
      els.labActiveBadge.textContent = "目前訊號源：即時短波接收機";
    }
    updateScopeControlsUI();
  }

  /* =========================================================
     7. Mission Dossier Rendering & Logging
     ========================================================= */
  function renderMissionCards() {
    const discoveredCount = STATIONS.filter((s) => Boolean(state.discovered[s.id])).length;
    els.missionCountBadge.textContent = `${discoveredCount}/${STATIONS.length}`;
    els.missionProgressFill.style.width = `${(discoveredCount / STATIONS.length) * 100}%`;

    els.stationCardsGrid.innerHTML = "";
    STATIONS.forEach((st, idx) => {
      const unlocked = Boolean(state.discovered[st.id]);
      const card = document.createElement("article");
      card.className = "station-card" + (unlocked ? " unlocked" : "");

      const freqLabel = unlocked
        ? `${st.freq.toFixed(3)} MHz`
        : state.showHints
          ? `線索：${st.bandHint}`
          : "???.??? MHz";

      card.innerHTML = `
        <div class="station-card-top">
          <span class="station-freq-badge">${freqLabel}</span>
          <span class="station-stamp">${unlocked ? "INTERCEPTED ✓" : `TARGET #0${idx + 1}`}</span>
        </div>
        <h4>${unlocked ? st.name : `未截獲神秘電台 #${idx + 1}`}</h4>
        <p>${unlocked ? st.shortDesc : state.showHints ? st.clue : "尚未鎖定此載波。請開啟 POWER 並掃描短波頻段，或點右上「顯示頻段線索」。"}</p>
        <div class="station-code-box">
          ${unlocked ? `解碼識別碼：${st.code}` : "識別碼：[ 尚未破譯 ]"}
        </div>
      `;

      if (unlocked) {
        const jumpBtn = document.createElement("button");
        jumpBtn.type = "button";
        jumpBtn.className = "station-tune-btn";
        jumpBtn.textContent = `📻 快速調諧至 ${st.freq.toFixed(3)} MHz`;
        jumpBtn.addEventListener("click", () => {
          if (!state.power) togglePower(true);
          setLabPreset(null);
          setFrequency(st.freq, true);
          if (st.id === "lissajous") {
            state.xyMode = true;
            state.phaseDeg = 90;
            els.phaseSlider.value = "90";
            updateScopeControlsUI();
          }
          els.radioBanner.textContent = `已快速調諧回已收錄電台：${st.name} (${st.freq.toFixed(3)} MHz)。`;
        });
        card.appendChild(jumpBtn);
      }

      els.stationCardsGrid.appendChild(card);
    });
  }

  function handleLogCurrentStation() {
    if (!state.power || !state.activeStation || state.activeStrength < 0.78) return;
    const st = state.activeStation;

    // Bonus educational check for Lissajous station: encourage X-Y mode if not yet turned on
    if (st.id === "lissajous" && !state.xyMode) {
      state.xyMode = true;
      state.phaseDeg = 90;
      els.phaseSlider.value = "90";
      updateScopeControlsUI();
    }

    const already = Boolean(state.discovered[st.id]);
    state.discovered[st.id] = {
      freq: st.freq,
      code: st.code,
      loggedAt: Date.now()
    };
    safeSetStorage("shortwave_discovered_v1", state.discovered);
    RadioAudio.playUnlockChime();
    renderMissionCards();

    const total = STATIONS.filter((s) => Boolean(state.discovered[s.id])).length;
    if (total === STATIONS.length) {
      els.radioBanner.textContent = `🏆 任務全數達成！你已成功截獲並破譯全部 5 座神秘短波電台（最新：${st.name} · 代碼 ${st.code}）！`;
    } else if (!already) {
      els.radioBanner.textContent = `✅ 成功截獲「${st.name}」！識別碼「${st.code}」已歸檔（進度 ${total}/5）。`;
    } else {
      els.radioBanner.textContent = `📡 電台「${st.name}」已在任務檔案中（代碼：${st.code}）。`;
    }
  }

  /* =========================================================
     8. CRT Phosphor Oscilloscope Renderer (Canvas 60fps)
     ========================================================= */
  function drawGraticule(w, h) {
    ctx2d.save();
    ctx2d.strokeStyle = "rgba(42, 132, 74, 0.24)";
    ctx2d.lineWidth = 1;

    const cols = 10;
    const rows = 8;
    const stepX = w / cols;
    const stepY = h / rows;

    ctx2d.beginPath();
    for (let i = 1; i < cols; i++) {
      const x = Math.round(i * stepX) + 0.5;
      ctx2d.moveTo(x, 0);
      ctx2d.lineTo(x, h);
    }
    for (let j = 1; j < rows; j++) {
      const y = Math.round(j * stepY) + 0.5;
      ctx2d.moveTo(0, y);
      ctx2d.lineTo(w, y);
    }
    ctx2d.stroke();

    // Brighter Center Crosshairs with subdivision ticks
    const cx = Math.round(w / 2) + 0.5;
    const cy = Math.round(h / 2) + 0.5;
    ctx2d.strokeStyle = "rgba(70, 210, 120, 0.36)";
    ctx2d.beginPath();
    ctx2d.moveTo(0, cy);
    ctx2d.lineTo(w, cy);
    ctx2d.moveTo(cx, 0);
    ctx2d.lineTo(cx, h);

    for (let x = 0; x <= w; x += stepX / 5) {
      ctx2d.moveTo(x, cy - 3);
      ctx2d.lineTo(x, cy + 3);
    }
    for (let y = 0; y <= h; y += stepY / 5) {
      ctx2d.moveTo(cx - 3, y);
      ctx2d.lineTo(cx + 3, y);
    }
    ctx2d.stroke();
    ctx2d.restore();
  }

  // Evaluate Y-T station waveform sample at normalized screen x (0..1) and real timeSec
  function sampleStationYT(stationId, xNorm, timeSec, phaseRad) {
    const tb = state.timebase;
    const theta = xNorm * Math.PI * 2 * (3.2 * tb) + timeSec * 7.5 + phaseRad;

    switch (stationId) {
      case "uvb76": {
        // Rhythmic gritty buzzer bursts
        const cycle = (timeSec - xNorm * 0.45 * tb) % 2.3;
        const cPos = cycle < 0 ? cycle + 2.3 : cycle;
        if (cPos < 0.85) {
          const sq = Math.sin(theta * 2.2) + 0.45 * Math.sin(theta * 6.6) + 0.25 * Math.sin(theta * 11);
          return Math.max(-1, Math.min(1, sq * 0.72));
        }
        return (Math.random() - 0.5) * 0.08;
      }
      case "numbers": {
        const ns = getNumbersState(timeSec - xNorm * 0.28 * tb);
        if (!ns.active || !ns.ev) return (Math.random() - 0.5) * 0.07;
        if (ns.ev.kind === "chime") {
          const env = Math.exp(-ns.local * 1.8);
          return Math.sin(theta * (ns.ev.freq / 220)) * env * 0.9;
        }
        // Formant speech packet envelope
        const env = Math.sin(ns.local * Math.PI);
        const carrier = Math.sin(theta * 2.1) * 0.55 + Math.sin(theta * 5.3) * 0.35 + Math.sin(theta * 9.1) * 0.2;
        return carrier * env * 0.92;
      }
      case "morse": {
        const ms = getMorseState(timeSec - xNorm * 0.52 * tb);
        if (!ms.on) return (Math.random() - 0.5) * 0.06;
        return Math.sin(theta * 4.5) * 0.88;
      }
      case "lissajous": {
        // Pure 2:3 harmonic composite wave
        return 0.52 * Math.sin(theta * 2) + 0.52 * Math.sin(theta * 3 + phaseRad);
      }
      case "pulsar": {
        const cyc = (timeSec - xNorm * 0.42 * tb) % 1.35;
        const cPos = cyc < 0 ? cyc + 1.35 : cyc;
        if (cPos < 0.48) {
          const p = cPos / 0.48;
          // FM chirp + sawtooth harmonic
          const fmPhase = (1 - p * 0.6) * theta * 4.2;
          const saw = (2 / Math.PI) * Math.atan(Math.tan(fmPhase * 0.5));
          return saw * Math.sin(p * Math.PI) * 0.95;
        }
        if (cPos > 0.78 && cPos < 0.87) {
          return Math.sin(theta * 8.5) * 0.95;
        }
        return (Math.random() - 0.5) * 0.06;
      }
      default:
        return 0;
    }
  }

  function renderCRTFrame(timeSec) {
    const w = els.crtCanvas.width;
    const h = els.crtCanvas.height;

    // Smooth power-on / power-off CRT warmup transition
    const targetWarm = state.power ? 1 : 0;
    state.crtWarmup += (targetWarm - state.crtWarmup) * 0.14;
    if (Math.abs(state.crtWarmup - targetWarm) < 0.004) state.crtWarmup = targetWarm;

    // Phosphor persistence decay veil
    ctx2d.fillStyle = state.power ? "rgba(2, 14, 7, 0.27)" : "rgba(2, 10, 5, 0.35)";
    ctx2d.fillRect(0, 0, w, h);

    drawGraticule(w, h);

    if (state.crtWarmup <= 0.01) {
      return;
    }

    const cx = w / 2;
    const cy = h / 2;
    const phaseRad = (state.phaseDeg * Math.PI) / 180;
    const ampScale = (h * 0.34) * state.gain * state.crtWarmup;
    const strength = state.activeStrength;
    const st = state.activeStation;

    ctx2d.save();
    ctx2d.lineCap = "round";
    ctx2d.lineJoin = "round";

    // Choose X-Y Lissajous mode vs Y-T Timebase mode
    if (state.xyMode) {
      const points = 420;
      const radiusX = Math.min(w, h) * 0.35 * state.gain * state.crtWarmup;
      const radiusY = Math.min(w, h) * 0.35 * state.gain * state.crtWarmup;

      const drawLissaPass = (strokeColor, width, blur) => {
        ctx2d.beginPath();
        ctx2d.strokeStyle = strokeColor;
        ctx2d.lineWidth = width;
        ctx2d.shadowColor = "#39ff88";
        ctx2d.shadowBlur = blur;

        for (let i = 0; i <= points; i++) {
          const u = (i / points) * Math.PI * 2;
          let xVal = 0;
          let yVal = 0;

          if (state.labPreset && LAB_PRESETS[state.labPreset]) {
            const p = LAB_PRESETS[state.labPreset];
            xVal = Math.sin(p.rx * u + timeSec * 0.45);
            yVal = Math.sin(p.ry * u + phaseRad + timeSec * 0.45);
          } else if (st && st.id === "lissajous" && strength > 0.12) {
            // Live 3:2 Lissajous beacon mixed with radio static depending on tuning lock
            const noiseAmt = (1 - strength) * 0.55;
            xVal = Math.sin(2 * u + timeSec * 0.6) * strength + (Math.random() - 0.5) * noiseAmt;
            yVal = Math.sin(3 * u + phaseRad + timeSec * 0.6) * strength + (Math.random() - 0.5) * noiseAmt;
          } else if (st && strength > 0.25) {
            // Other stations in X-Y mode show chaotic / circular phase clouds
            const s1 = sampleStationYT(st.id, i / points, timeSec, 0);
            const s2 = sampleStationYT(st.id, i / points, timeSec + 0.015, phaseRad + Math.PI / 2);
            const noiseAmt = (1 - strength) * 0.5;
            xVal = s1 * strength + (Math.random() - 0.5) * noiseAmt;
            yVal = s2 * strength + (Math.random() - 0.5) * noiseAmt;
          } else {
            // Pure shortwave static noise ball in X-Y mode
            xVal = (Math.random() - 0.5) * 0.72;
            yVal = (Math.random() - 0.5) * 0.72;
          }

          const px = cx + xVal * radiusX;
          const py = cy - yVal * radiusY;
          if (i === 0) ctx2d.moveTo(px, py);
          else ctx2d.lineTo(px, py);
        }
        ctx2d.stroke();
      };

      // Outer phosphor bloom + inner hot core
      drawLissaPass("rgba(35, 255, 128, 0.45)", 5.5, 16);
      drawLissaPass("#b6ffcf", 2.0, 6);
    } else {
      // Standard Y-T Timebase Oscilloscope Trace
      const samples = 280;
      const halfSpan = (w * 0.5) * state.crtWarmup;
      const startX = cx - halfSpan;
      const spanW = halfSpan * 2;

      // Precompute trace vertices so bloom pass and bright core pass align identically
      const pts = new Float32Array((samples + 1) * 2);
      for (let i = 0; i <= samples; i++) {
        const xNorm = i / samples;
        let ySig = 0;

        if (state.labPreset && LAB_PRESETS[state.labPreset]) {
          const p = LAB_PRESETS[state.labPreset];
          const u = xNorm * Math.PI * 2 * (2.5 * state.timebase) + timeSec * 4;
          ySig = 0.5 * Math.sin(p.rx * u) + 0.5 * Math.sin(p.ry * u + phaseRad);
        } else {
          const noise = (Math.random() - 0.5) * (0.12 + (1 - strength) * 0.72);
          const stationSig = st && strength > 0.03 ? sampleStationYT(st.id, xNorm, timeSec, phaseRad) * strength : 0;
          ySig = stationSig + noise;
        }

        pts[i * 2] = startX + xNorm * spanW;
        pts[i * 2 + 1] = cy - ySig * ampScale;
      }

      // Pass 1: Phosphor outer glow
      ctx2d.beginPath();
      ctx2d.strokeStyle = "rgba(42, 255, 130, 0.42)";
      ctx2d.lineWidth = 5;
      ctx2d.shadowColor = "#39ff88";
      ctx2d.shadowBlur = 14;
      for (let i = 0; i <= samples; i++) {
        const px = pts[i * 2];
        const py = pts[i * 2 + 1];
        if (i === 0) ctx2d.moveTo(px, py);
        else ctx2d.lineTo(px, py);
      }
      ctx2d.stroke();

      // Pass 2: Incandescent emerald-white electron beam core
      ctx2d.beginPath();
      ctx2d.strokeStyle = "#c8ffdb";
      ctx2d.lineWidth = 1.9;
      ctx2d.shadowBlur = 5;
      for (let i = 0; i <= samples; i++) {
        const px = pts[i * 2];
        const py = pts[i * 2 + 1];
        if (i === 0) ctx2d.moveTo(px, py);
        else ctx2d.lineTo(px, py);
      }
      ctx2d.stroke();
    }

    ctx2d.restore();
  }

  /* =========================================================
     9. Main Real-Time Loop (Audio + S-Meter + CRT)
     ========================================================= */
  function tick(nowMs) {
    const timeSec = nowMs / 1000;
    const { station, delta, strength } = findNearestStation(state.freq);
    state.activeStation = station;
    state.activeStrength = state.power ? strength : 0;

    // Update Web Audio real-time synth
    RadioAudio.update(timeSec, station, state.activeStrength, delta);

    // Smooth S-Meter Needle & LED Bar
    const noiseFloor = state.power ? 0.12 + 0.05 * Math.sin(timeSec * 11) + Math.random() * 0.04 : 0;
    const targetMeter = state.power ? Math.min(1, noiseFloor + strength * 0.88) : 0;
    state.sMeterSmooth += (targetMeter - state.sMeterSmooth) * 0.16;

    const angleDeg = -50 + state.sMeterSmooth * 100;
    els.sMeterNeedleGroup.setAttribute("transform", `rotate(${angleDeg.toFixed(1)} 130 92)`);

    // Update S-Unit text & LED bar
    if (!state.power) {
      els.sMeterText.textContent = "OFF";
    } else if (state.sMeterSmooth > 0.88) {
      els.sMeterText.textContent = "S9+20 dB · 極強";
    } else if (state.sMeterSmooth > 0.72) {
      els.sMeterText.textContent = "S9+10 dB · 清晰";
    } else {
      const sUnit = Math.max(1, Math.min(9, Math.round(1 + state.sMeterSmooth * 10.5)));
      els.sMeterText.textContent = `S${sUnit}${sUnit >= 7 ? " · 載波" : " · 雜訊"}`;
    }

    const litCount = state.power ? Math.round(state.sMeterSmooth * 10) : 0;
    ledBarSpans.forEach((span, idx) => {
      span.className = "";
      if (idx < litCount) {
        if (idx >= 8) span.classList.add("lit-red");
        else if (idx >= 6) span.classList.add("lit-amber");
        else span.classList.add("lit-green");
      }
    });

    // Signal lock percentage & live CRT decode readout
    const lockPct = state.power ? Math.round(strength * 100) : 0;
    els.lockPercentText.textContent = `${lockPct}%`;

    if (!state.power) {
      els.crtStatusHud.textContent = "STANDBY · 請開啟右上角 POWER 開關";
      els.crtLiveDecodeHud.textContent = "";
      els.detectedStationHint.textContent = "接收機尚未開機。請點擊右上角 POWER 開關啟動！";
      els.logSignalBtn.disabled = true;
      els.logSignalBtn.classList.remove("ready");
      els.logSignalBtn.textContent = "📡 請先開啟 POWER 電源";
    } else if (state.labPreset && LAB_PRESETS[state.labPreset]) {
      els.crtStatusHud.textContent = LAB_PRESETS[state.labPreset].label;
      els.crtLiveDecodeHud.textContent = "LAB SIGNAL GENERATOR";
      els.detectedStationHint.textContent = "目前正在示波器實驗室模式。轉動調諧旋鈕即可返回即時短波電台。";
      els.logSignalBtn.disabled = true;
      els.logSignalBtn.classList.remove("ready");
      els.logSignalBtn.textContent = "🧪 實驗室測試訊號中";
    } else if (strength >= 0.78 && station) {
      const unlocked = Boolean(state.discovered[station.id]);
      els.crtStatusHud.textContent = `LOCKED · ${state.freq.toFixed(3)} MHz`;

      // Live decoded callout per station
      if (station.id === "uvb76") {
        els.crtLiveDecodeHud.textContent = "BUZZER · MDZhB-76";
      } else if (station.id === "numbers") {
        const ns = getNumbersState(timeSec);
        els.crtLiveDecodeHud.textContent = ns.active && ns.ev ? ns.ev.label : "NUMBERS · 7-3-9-2";
      } else if (station.id === "morse") {
        const ms = getMorseState(timeSec);
        els.crtLiveDecodeHud.textContent = ms.on ? `CW: ${ms.ch} (${ms.code}) · GEMINI` : "CW: GEMINI";
      } else if (station.id === "lissajous") {
        els.crtLiveDecodeHud.textContent = state.xyMode
          ? `X-Y 3:2 LOCK · φ=${state.phaseDeg}°`
          : "提示：切換 X-Y 模式觀察 3:2 圖形！";
      } else if (station.id === "pulsar") {
        els.crtLiveDecodeHud.textContent = "TELEMETRY · PULSAR-11";
      }

      els.detectedStationHint.textContent =
        station.id === "lissajous" && !state.xyMode
          ? "偵測到雙頻諧波信標！建議開啟左側「X-Y 模式」並調整 PHASE 觀察 3:2 李薩如圖形，再登錄代碼！"
          : `訊號已清晰鎖定！點擊下方按鈕即可截獲並登錄此電台代碼。`;

      els.logSignalBtn.disabled = false;
      els.logSignalBtn.classList.add("ready");
      els.logSignalBtn.textContent = unlocked
        ? `✓ 已收錄 (${station.code}) · 再次檢視`
        : `⚡ 截獲並登錄電台訊號！`;
    } else if (strength >= 0.22 && station) {
      els.crtStatusHud.textContent = `CARRIER DETECTED · ${state.freq.toFixed(3)} MHz`;
      els.crtLiveDecodeHud.textContent = delta > 0 ? "◀ 略高，往低頻微調" : "▶ 略低，往高頻微調";
      els.detectedStationHint.textContent = `偵測到微弱載波！請使用 ±0.005 / ±0.010 按鈕或旋鈕微調至訊號鎖定度 ≥ 80%。`;
      els.logSignalBtn.disabled = true;
      els.logSignalBtn.classList.remove("ready");
      els.logSignalBtn.textContent = `📡 訊號微弱 (${lockPct}%) · 繼續微調`;
    } else {
      els.crtStatusHud.textContent = `SCANNING · ${state.freq.toFixed(3)} MHz`;
      els.crtLiveDecodeHud.textContent = "STATIC NOISE";
      els.detectedStationHint.textContent = "目前僅有短波電離層雜訊，請繼續旋轉調諧旋鈕搜尋神秘電台…";
      els.logSignalBtn.disabled = true;
      els.logSignalBtn.classList.remove("ready");
      els.logSignalBtn.textContent = "📡 鎖定電台訊號後可登錄代碼";
    }

    // Draw CRT Phosphor Frame
    renderCRTFrame(timeSec);

    window.requestAnimationFrame(tick);
  }

  /* =========================================================
     10. Power Toggle & Rotary Knob Pointer Interactions
     ========================================================= */
  function togglePower(forceState) {
    const next = typeof forceState === "boolean" ? forceState : !state.power;
    state.power = next;
    if (state.power) {
      RadioAudio.ensureInit();
    }
    RadioAudio.playClick(state.power ? 980 : 540, 0.12);

    els.powerToggleBtn.classList.toggle("is-on", state.power);
    els.powerToggleBtn.setAttribute("aria-pressed", String(state.power));
    els.powerLamp.classList.toggle("on", state.power);
    els.powerToggleText.textContent = state.power ? "ON · 接收機運作中" : "OFF · 點擊開機";

    if (state.power) {
      els.radioBanner.textContent = "短波接收機與 P31 綠色螢光管已暖機啟動！轉動旋鈕開始搜尋 5 個神秘電台。";
    } else {
      els.radioBanner.textContent = "接收機電源已關閉。隨時點擊右上角 POWER 開關重新啟動。";
    }
  }

  function setupRotaryKnob() {
    let dragging = false;
    let lastX = 0;
    let lastAngle = 0;

    function getPointerAngle(e) {
      const rect = els.tuningKnob.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return Math.atan2(e.clientY - cy, e.clientX - cx);
    }

    els.tuningKnob.addEventListener("pointerdown", (e) => {
      dragging = true;
      lastX = e.clientX;
      lastAngle = getPointerAngle(e);
      els.tuningKnob.setPointerCapture(e.pointerId);
      if (!state.power) togglePower(true);
    });

    els.tuningKnob.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const curAngle = getPointerAngle(e);
      let dAngle = curAngle - lastAngle;
      if (dAngle > Math.PI) dAngle -= Math.PI * 2;
      if (dAngle < -Math.PI) dAngle += Math.PI * 2;
      lastAngle = curAngle;

      // Blend angular rotation + horizontal drag for effortless mobile/desktop tuning
      const dx = e.clientX - lastX;
      lastX = e.clientX;

      const deltaFreq = dAngle * 0.14 + dx * 0.0025;
      if (Math.abs(deltaFreq) > 0.0005) {
        setFrequency(state.freq + deltaFreq, true);
      }
    });

    const stopDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      try {
        els.tuningKnob.releasePointerCapture(e.pointerId);
      } catch (_) {
        // Ignore if capture already released
      }
    };

    els.tuningKnob.addEventListener("pointerup", stopDrag);
    els.tuningKnob.addEventListener("pointercancel", stopDrag);

    // Wheel fine tuning
    els.tuningKnob.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (!state.power) togglePower(true);
      const dir = e.deltaY < 0 ? 1 : -1;
      setFrequency(state.freq + dir * 0.01, true);
    }, { passive: false });

    // Keyboard accessibility
    els.tuningKnob.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        setFrequency(state.freq + 0.01, true);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        setFrequency(state.freq - 0.01, true);
      }
    });
  }

  /* =========================================================
     11. Event Bindings & Boot
     ========================================================= */
  function bindEvents() {
    els.powerToggleBtn.addEventListener("click", () => togglePower());

    els.muteBtn.addEventListener("click", () => {
      state.muted = !state.muted;
      els.muteBtn.classList.toggle("muted", state.muted);
      els.muteBtn.setAttribute("aria-pressed", String(state.muted));
      els.muteIcon.textContent = state.muted ? "🔇" : "🔊";
      els.muteLabel.textContent = state.muted ? "已靜音" : "音效開啟";
      if (!state.muted) RadioAudio.playClick(1100, 0.08);
    });

    // Frequency Slider & Precision Step Buttons
    els.freqSlider.addEventListener("input", () => {
      if (!state.power) togglePower(true);
      setFrequency(parseFloat(els.freqSlider.value), false);
    });

    document.querySelectorAll(".step-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.power) togglePower(true);
        const step = parseFloat(btn.dataset.step) || 0;
        setFrequency(state.freq + step, true);
      });
    });

    // Volume
    els.volumeSlider.addEventListener("input", () => {
      state.volume = parseFloat(els.volumeSlider.value);
      els.volumeVal.textContent = `${Math.round(state.volume * 100)}%`;
    });

    // Oscilloscope Controls
    els.timebaseSlider.addEventListener("input", () => {
      state.timebase = parseFloat(els.timebaseSlider.value);
      updateScopeControlsUI();
    });

    els.gainSlider.addEventListener("input", () => {
      state.gain = parseFloat(els.gainSlider.value);
      updateScopeControlsUI();
    });

    els.phaseSlider.addEventListener("input", () => {
      state.phaseDeg = parseInt(els.phaseSlider.value, 10) || 0;
      updateScopeControlsUI();
    });

    els.xyModeBtn.addEventListener("click", () => {
      state.xyMode = !state.xyMode;
      RadioAudio.playClick(state.xyMode ? 1320 : 840, 0.09);
      updateScopeControlsUI();
    });

    // Log Signal Button
    els.logSignalBtn.addEventListener("click", handleLogCurrentStation);

    // Tabs
    const tabBtns = [els.tabBtnMission, els.tabBtnGuide];
    const tabPanels = { mission: els.tabMission, guide: els.tabGuide };
    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        Object.keys(tabPanels).forEach((k) => {
          tabPanels[k].classList.toggle("active", k === target);
        });
      });
    });

    // Mission Hint & Reset
    els.toggleHintsBtn.addEventListener("click", () => {
      state.showHints = !state.showHints;
      els.toggleHintsBtn.textContent = state.showHints ? "🙈 隱藏頻段線索" : "🧭 顯示頻段線索";
      RadioAudio.playClick(1040, 0.06);
      renderMissionCards();
    });

    els.resetMissionBtn.addEventListener("click", () => {
      state.discovered = {};
      safeSetStorage("shortwave_discovered_v1", {});
      RadioAudio.playClick(620, 0.08);
      renderMissionCards();
      els.radioBanner.textContent = "已重設 5 座電台截獲紀錄，重新展開短波監聽任務吧！";
    });

    // Lissajous Lab Presets
    document.querySelectorAll(".lab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        RadioAudio.playClick(1260, 0.08);
        setLabPreset(btn.dataset.lab);
      });
    });

    els.labReturnRadioBtn.addEventListener("click", () => {
      RadioAudio.playClick(920, 0.08);
      setLabPreset(null);
      els.radioBanner.textContent = `已返回即時短波接收機（目前頻率 ${state.freq.toFixed(3)} MHz）。`;
    });

    setupRotaryKnob();
  }

  function init() {
    bindEvents();
    updateDialUI();
    updateScopeControlsUI();
    renderMissionCards();

    // Fill initial dark phosphor background
    ctx2d.fillStyle = "#020c06";
    ctx2d.fillRect(0, 0, els.crtCanvas.width, els.crtCanvas.height);

    window.requestAnimationFrame(tick);
  }

  init();
})();
