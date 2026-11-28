(function () {
  "use strict";

  /* =========================================================
     1. Web Audio API Synthesizer (Mechanical Chrome Switches)
     ========================================================= */
  const SoundEngine = {
    ctx: null,
    muted: false,
    noiseBuffer: null,

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 0.06);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    },

    playSwitchSnap(isUp = true) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // 1) Crisp metallic transient click (bandpass filtered noise burst)
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(isUp ? 3100 : 2400, now);
        bp.Q.setValueAtTime(2.6, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.32, now + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.04);
      }

      // 2) Mechanical spring ping + chassis thud
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(isUp ? 920 : 680, now);
      osc.frequency.exponentialRampToValueAtTime(isUp ? 220 : 155, now + 0.025);

      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(0.14, now + 0.002);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    },

    playClockTick() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.012);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.028, now + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.02);
    },

    playTone(freq, duration = 0.12, type = "sine", vol = 0.12, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    },

    playSuccess() {
      this.playTone(587.33, 0.1, "triangle", 0.12, 0);
      this.playTone(880, 0.18, "triangle", 0.14, 0.08);
    },

    playError() {
      this.playTone(210, 0.16, "sawtooth", 0.09, 0);
      this.playTone(165, 0.22, "sawtooth", 0.08, 0.1);
    },

    playHit() {
      this.playTone(760, 0.07, "square", 0.08, 0);
      this.playTone(1140, 0.1, "triangle", 0.1, 0.05);
    },

    playSpawn() {
      this.playTone(300, 0.11, "sawtooth", 0.08, 0);
      this.playTone(195, 0.14, "sawtooth", 0.08, 0.07);
    },

    playWaveClear() {
      this.playTone(523.25, 0.09, "triangle", 0.12, 0);
      this.playTone(659.25, 0.09, "triangle", 0.12, 0.09);
      this.playTone(783.99, 0.09, "triangle", 0.12, 0.18);
      this.playTone(1046.5, 0.24, "triangle", 0.15, 0.27);
    }
  };

  /* =========================================================
     2. Safe LocalStorage Helpers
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
      // Ignore private-mode / sandboxed storage errors
    }
  }

  /* =========================================================
     3. Altair 8800 Machine State & Intel 8080 Subset CPU
     ========================================================= */
  const RAM_SIZE = 256;
  const state = {
    ram: new Uint8Array(RAM_SIZE),
    switches: 0,           // 16-bit integer (bits 15..0)
    sensePulseMask: 0,     // Edge-triggered switch mask for Kill the Bit IN 0xFF
    pc: 0,                 // 0..255 (16-bit displayed on A15..A0)
    addrBus: 0,            // Current displayed address LEDs
    dataBus: 0,            // Current displayed data LEDs (D7..D0)
    regA: 0,
    regB: 0,
    running: false,
    halted: false,
    clockHz: 6,
    timerId: null,
    memPage: 0,            // 0..3 (64 bytes per page)
    activeProgram: "none", // "none" | "killbit" | "counter" | "adder"
    statusLeds: {
      INTE: false,
      PROT: false,
      MEMR: true,
      INP: false,
      M1: false,
      OUT: false,
      HLTA: false,
      STACK: false,
      WO: true,
      INT: false,
      WAIT: true,
      HLDA: false
    },
    walkthrough: {
      step1: false,
      step2: false,
      step3: false,
      step4: false
    },
    quiz: {
      target: 42,
      score: 0,
      streak: 0,
      best: safeGetStorage("altair_quiz_best", 0),
      difficulty: "normal"
    },
    ktb: {
      active: false,
      bits: 0x01,
      score: 0,
      wave: 1,
      best: safeGetStorage("altair_ktb_best", 0),
      speedHz: 2.2,
      timerId: null
    }
  };

  /* =========================================================
     4. Formatting & 8080 Disassembler Helpers
     ========================================================= */
  function toBin(val, width) {
    return (val >>> 0).toString(2).padStart(width, "0");
  }

  function toHex(val, width) {
    return (val >>> 0).toString(16).toUpperCase().padStart(width, "0");
  }

  function toOct(val, width) {
    return (val >>> 0).toString(8).padStart(width, "0");
  }

  function format16Bin(val) {
    const b = toBin(val & 0xFFFF, 16);
    return `${b.slice(0, 4)} ${b.slice(4, 8)} ${b.slice(8, 12)} ${b.slice(12, 16)}`;
  }

  function disassembleAt(addr) {
    const a = addr & 0xFF;
    const op = state.ram[a];
    const b1 = state.ram[(a + 1) & 0xFF];
    const b2 = state.ram[(a + 2) & 0xFF];
    const addr16 = ((b2 << 8) | b1) & 0xFFFF;

    switch (op) {
      case 0x00: return "NOP";
      case 0x06: return `MVI B, 0x${toHex(b1, 2)}`;
      case 0x07: return "RLC (A 左旋轉)";
      case 0x0F: return "RRC (A 右旋轉)";
      case 0x32: return `STA 0x${toHex(addr16, 4)}`;
      case 0x3A: return `LDA 0x${toHex(addr16, 4)}`;
      case 0x3C: return "INR A (A + 1)";
      case 0x3D: return "DCR A (A - 1)";
      case 0x3E: return `MVI A, 0x${toHex(b1, 2)}`;
      case 0x47: return "MOV B, A";
      case 0x76: return "HLT (停機)";
      case 0x78: return "MOV A, B";
      case 0x80: return "ADD B (A + B)";
      case 0xA8: return "XRA B (A XOR B)";
      case 0xC3: return `JMP 0x${toHex(addr16, 4)}`;
      case 0xD3: return `OUT 0x${toHex(b1, 2)} (輸出 LED)`;
      case 0xDB: return `IN 0x${toHex(b1, 2)} (讀取開關)`;
      default: return `DB 0x${toHex(op, 2)} (資料位元組)`;
    }
  }

  /* =========================================================
     5. Built-in 1975 Classic Programs (Real 8080 Machine Code)
     ========================================================= */
  const PROGRAMS = {
    killbit: {
      name: "經典紅光跑馬燈（Kill the Bit）",
      defaultHz: 4,
      bytes: [
        0x3E, 0x01,       // 0x00: MVI A, 01h
        0xD3, 0x00,       // 0x02: OUT 00h  (display A on D7..D0)
        0x07,             // 0x04: RLC      (rotate left)
        0x47,             // 0x05: MOV B, A
        0xDB, 0xFF,       // 0x06: IN FFh   (read sense switches S7..S0)
        0xA8,             // 0x08: XRA B    (XOR switch pulse with bit)
        0xC3, 0x02, 0x00  // 0x09: JMP 0002h
      ]
    },
    counter: {
      name: "二進位計數器（Binary Counter）",
      defaultHz: 8,
      bytes: [
        0x3E, 0x00,       // 0x00: MVI A, 00h
        0xD3, 0x00,       // 0x02: OUT 00h  (display A on D7..D0)
        0x3C,             // 0x04: INR A    (A = A + 1)
        0xC3, 0x02, 0x00  // 0x05: JMP 0002h
      ]
    },
    adder: {
      name: "8-bit 加法程式（Simple Adder）",
      defaultHz: 3,
      bytes: [
        0x3A, 0x20, 0x00, // 0x00: LDA 0020h
        0x47,             // 0x03: MOV B, A
        0x3A, 0x21, 0x00, // 0x04: LDA 0021h
        0x80,             // 0x07: ADD B
        0x32, 0x22, 0x00, // 0x08: STA 0022h
        0xD3, 0x00,       // 0x0B: OUT 00h
        0x76              // 0x0D: HLT
      ]
    }
  };

  /* =========================================================
     6. DOM Elements & Initialization
     ========================================================= */
  const els = {
    muteBtn: document.getElementById("muteBtn"),
    muteIcon: document.getElementById("muteIcon"),
    muteLabel: document.getElementById("muteLabel"),
    cpuStateBadge: document.getElementById("cpuStateBadge"),
    addressSwitchBank: document.getElementById("addressSwitchBank"),
    clearSwitchesBtn: document.getElementById("clearSwitchesBtn"),
    invertLowByteBtn: document.getElementById("invertLowByteBtn"),
    swRunStop: document.getElementById("sw-RUNSTOP"),
    swStep: document.getElementById("sw-STEP"),
    swExamine: document.getElementById("sw-EXAMINE"),
    swExamineNext: document.getElementById("sw-EXAMINE-NEXT"),
    swDeposit: document.getElementById("sw-DEPOSIT"),
    swDepositNext: document.getElementById("sw-DEPOSIT-NEXT"),
    swReset: document.getElementById("sw-RESET"),
    swClear: document.getElementById("sw-CLEAR"),
    clockSpeedSlider: document.getElementById("clockSpeedSlider"),
    clockSpeedValue: document.getElementById("clockSpeedValue"),
    readoutSwBin: document.getElementById("readoutSwBin"),
    readoutSwNums: document.getElementById("readoutSwNums"),
    readoutCpu: document.getElementById("readoutCpu"),
    readoutDisasm: document.getElementById("readoutDisasm"),
    actionLog: document.getElementById("actionLog"),

    // Tabs
    tabBtnPrograms: document.getElementById("tabBtnPrograms"),
    tabBtnTutorial: document.getElementById("tabBtnTutorial"),
    tabBtnChallenge: document.getElementById("tabBtnChallenge"),
    tabPrograms: document.getElementById("tab-programs"),
    tabTutorial: document.getElementById("tab-tutorial"),
    tabChallenge: document.getElementById("tab-challenge"),

    // Programs & Memory
    loadKillBitBtn: document.getElementById("loadKillBitBtn"),
    loadKillBitStepBtn: document.getElementById("loadKillBitStepBtn"),
    loadCounterBtn: document.getElementById("loadCounterBtn"),
    loadCounterStepBtn: document.getElementById("loadCounterStepBtn"),
    loadAdderBtn: document.getElementById("loadAdderBtn"),
    loadAdderStepBtn: document.getElementById("loadAdderStepBtn"),
    adderValA: document.getElementById("adderValA"),
    adderValB: document.getElementById("adderValB"),
    adderResultVal: document.getElementById("adderResultVal"),
    memPageButtons: document.getElementById("memPageButtons"),
    wipeRamBtn: document.getElementById("wipeRamBtn"),
    memoryGrid: document.getElementById("memoryGrid"),

    // Tutorial
    tutorialBitCards: document.getElementById("tutorialBitCards"),
    tutorialFormula: document.getElementById("tutorialFormula"),
    tutorialBases: document.getElementById("tutorialBases"),
    walkthroughProgress: document.getElementById("walkthroughProgress"),
    resetWalkthroughBtn: document.getElementById("resetWalkthroughBtn"),
    step1: document.getElementById("step-1"),
    step2: document.getElementById("step-2"),
    step3: document.getElementById("step-3"),
    step4: document.getElementById("step-4"),

    // Quiz
    quizScore: document.getElementById("quizScore"),
    quizStreak: document.getElementById("quizStreak"),
    quizBest: document.getElementById("quizBest"),
    quizDifficulty: document.getElementById("quizDifficulty"),
    quizNewBtn: document.getElementById("quizNewBtn"),
    quizTargetDisplay: document.getElementById("quizTargetDisplay"),
    quizCurrentVal: document.getElementById("quizCurrentVal"),
    quizSubmitBtn: document.getElementById("quizSubmitBtn"),
    quizHintBtn: document.getElementById("quizHintBtn"),
    quizFeedback: document.getElementById("quizFeedback"),

    // Kill the Bit Arcade
    ktbScore: document.getElementById("ktbScore"),
    ktbWave: document.getElementById("ktbWave"),
    ktbBest: document.getElementById("ktbBest"),
    ktbMirror: document.getElementById("ktbMirror"),
    ktbRemaining: document.getElementById("ktbRemaining"),
    ktbSpeedLabel: document.getElementById("ktbSpeedLabel"),
    ktbStartBtn: document.getElementById("ktbStartBtn"),
    ktbStopBtn: document.getElementById("ktbStopBtn"),
    ktbFeedback: document.getElementById("ktbFeedback")
  };

  // Cache LED elements
  const statusLedEls = {};
  ["INTE", "PROT", "MEMR", "INP", "M1", "OUT", "HLTA", "STACK", "WO", "INT", "WAIT", "HLDA"].forEach((name) => {
    statusLedEls[name] = document.getElementById(`led-${name}`);
  });

  const dataLedEls = [];
  for (let i = 0; i < 8; i++) {
    dataLedEls[i] = document.getElementById(`led-D${i}`);
  }

  const addrLedEls = [];
  for (let i = 0; i < 16; i++) {
    addrLedEls[i] = document.getElementById(`led-A${i}`);
  }

  const switchUnitEls = [];
  const switchBtnEls = [];
  const switchStateEls = [];

  /* =========================================================
     7. Build Dynamic Front-Panel Switches & Tutorial Widgets
     ========================================================= */
  function buildAddressSwitches() {
    const groups = [
      [15],
      [14, 13, 12],
      [11, 10, 9],
      [8, 7, 6],
      [5, 4, 3],
      [2, 1, 0]
    ];

    els.addressSwitchBank.innerHTML = "";
    groups.forEach((bits) => {
      const groupEl = document.createElement("div");
      groupEl.className = "sw-octal-group" + (bits[bits.length - 1] <= 7 ? " low-byte" : "");

      bits.forEach((bit) => {
        const unit = document.createElement("div");
        unit.className = "sw-unit";

        const bitState = document.createElement("span");
        bitState.className = "sw-bit-state";
        bitState.textContent = "0";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "toggle-switch";
        btn.setAttribute("aria-label", `開關 S${bit}`);
        btn.setAttribute("aria-pressed", "false");
        btn.dataset.bit = String(bit);
        btn.innerHTML = `<span class="switch-collar"><span class="switch-bat"></span></span>`;

        btn.addEventListener("click", () => toggleAddressSwitch(bit));

        const lbl = document.createElement("span");
        lbl.className = "sw-label";
        lbl.textContent = `S${bit}`;

        const weight = document.createElement("span");
        weight.className = "sw-weight";
        weight.textContent = bit <= 7 ? String(1 << bit) : `2^${bit}`;

        unit.appendChild(bitState);
        unit.appendChild(btn);
        unit.appendChild(lbl);
        unit.appendChild(weight);
        groupEl.appendChild(unit);

        switchUnitEls[bit] = unit;
        switchBtnEls[bit] = btn;
        switchStateEls[bit] = bitState;
      });

      els.addressSwitchBank.appendChild(groupEl);
    });
  }

  const tutorialCardEls = [];
  function buildTutorialBitCards() {
    els.tutorialBitCards.innerHTML = "";
    for (let bit = 7; bit >= 0; bit--) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "bit-card";
      card.innerHTML = `
        <span class="bit-card-name">S${bit}</span>
        <span class="bit-card-val">0</span>
        <span class="bit-card-weight">+${1 << bit}</span>
      `;
      card.addEventListener("click", () => toggleAddressSwitch(bit));
      els.tutorialBitCards.appendChild(card);
      tutorialCardEls[bit] = card;
    }
  }

  const ktbSlotEls = [];
  function buildKtbMirror() {
    els.ktbMirror.innerHTML = "";
    for (let bit = 7; bit >= 0; bit--) {
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "ktb-slot";
      slot.innerHTML = `<div class="ktb-dot"></div><span>S${bit}</span>`;
      slot.addEventListener("click", () => {
        if (state.ktb.active) {
          toggleAddressSwitch(bit);
        }
      });
      els.ktbMirror.appendChild(slot);
      ktbSlotEls[bit] = slot;
    }
  }

  /* =========================================================
     8. UI Render & Synchronization
     ========================================================= */
  function setLog(msg) {
    els.actionLog.textContent = msg;
  }

  function renderFrontPanel() {
    // Status LEDs
    Object.keys(statusLedEls).forEach((name) => {
      if (statusLedEls[name]) {
        statusLedEls[name].classList.toggle("on", Boolean(state.statusLeds[name]));
      }
    });

    // Data LEDs (D7..D0)
    for (let i = 0; i < 8; i++) {
      if (dataLedEls[i]) {
        dataLedEls[i].classList.toggle("on", Boolean((state.dataBus >> i) & 1));
      }
    }

    // Address LEDs (A15..A0)
    for (let i = 0; i < 16; i++) {
      if (addrLedEls[i]) {
        addrLedEls[i].classList.toggle("on", Boolean((state.addrBus >> i) & 1));
      }
    }

    // Switches (S15..S0)
    for (let i = 0; i < 16; i++) {
      const isOn = Boolean((state.switches >> i) & 1);
      if (switchUnitEls[i]) switchUnitEls[i].classList.toggle("is-on", isOn);
      if (switchBtnEls[i]) {
        switchBtnEls[i].classList.toggle("is-up", isOn);
        switchBtnEls[i].setAttribute("aria-pressed", String(isOn));
      }
      if (switchStateEls[i]) switchStateEls[i].textContent = isOn ? "1" : "0";
    }

    // STOP / RUN latching switch
    els.swRunStop.classList.toggle("is-up", state.running);
    els.swRunStop.setAttribute("aria-pressed", String(state.running));

    // CPU State Badge
    if (state.ktb.active) {
      els.cpuStateBadge.textContent = `GAME · KILL THE BIT (W${state.ktb.wave})`;
      els.cpuStateBadge.classList.add("running");
    } else if (state.running) {
      els.cpuStateBadge.textContent = `RUNNING · ${state.clockHz} Hz`;
      els.cpuStateBadge.classList.add("running");
    } else if (state.halted) {
      els.cpuStateBadge.textContent = "HALTED · HLTA";
      els.cpuStateBadge.classList.remove("running");
    } else {
      els.cpuStateBadge.textContent = "STOPPED · WAIT";
      els.cpuStateBadge.classList.remove("running");
    }

    // Telemetry Readouts
    const lowByte = state.switches & 0xFF;
    els.readoutSwBin.textContent = format16Bin(state.switches);
    els.readoutSwNums.textContent =
      `低8位: DEC ${lowByte} · HEX ${toHex(lowByte, 2)} · OCT ${toOct(lowByte, 3)}` +
      (state.switches > 255 ? ` | 16位: ${state.switches} (0x${toHex(state.switches, 4)})` : "");
    els.readoutCpu.textContent =
      `PC 0x${toHex(state.pc, 2)} · DATA 0x${toHex(state.dataBus, 2)} · A=0x${toHex(state.regA, 2)} B=0x${toHex(state.regB, 2)}`;
    els.readoutDisasm.textContent = `0x${toHex(state.pc, 2)}: ${disassembleAt(state.pc)}`;

    // Sync Adder result display
    els.adderResultVal.textContent = `${state.ram[0x22]} (0x${toHex(state.ram[0x22], 2)})`;

    // Sync Tutorial Bit Cards & Formula
    const activeWeights = [];
    for (let bit = 7; bit >= 0; bit--) {
      const isOn = Boolean((lowByte >> bit) & 1);
      if (tutorialCardEls[bit]) {
        tutorialCardEls[bit].classList.toggle("active", isOn);
        const valEl = tutorialCardEls[bit].querySelector(".bit-card-val");
        if (valEl) valEl.textContent = isOn ? "1" : "0";
      }
      if (isOn) activeWeights.push(1 << bit);
    }
    els.tutorialFormula.textContent = activeWeights.length
      ? `目前總和：${activeWeights.join(" + ")} = ${lowByte} (十進位)`
      : `目前總和：0 = 0 (十進位)`;
    els.tutorialBases.textContent = `二進位：${toBin(lowByte, 8)} · 十六進位：0x${toHex(lowByte, 2)} · 八進位：${toOct(lowByte, 3)}`;

    // Sync Quiz Current Switch Value
    els.quizCurrentVal.textContent = `${lowByte} (${toBin(lowByte, 8)} · 0x${toHex(lowByte, 2)})`;

    // Sync Kill the Bit Mirror
    for (let bit = 0; bit < 8; bit++) {
      if (ktbSlotEls[bit]) {
        ktbSlotEls[bit].classList.toggle("lit", Boolean((state.dataBus >> bit) & 1));
      }
    }
  }

  function renderMemoryGrid() {
    const startAddr = state.memPage * 64;
    els.memoryGrid.innerHTML = "";
    for (let offset = 0; offset < 64; offset++) {
      const addr = startAddr + offset;
      const val = state.ram[addr];
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "mem-cell";
      if (val !== 0) cell.classList.add("nonzero");
      if (addr === (state.pc & 0xFF)) cell.classList.add("is-pc");
      cell.title = `位址 0x${toHex(addr, 2)} (${addr}) = 0x${toHex(val, 2)} (${val}) · ${disassembleAt(addr)}`;
      cell.innerHTML = `<span class="mem-addr">${toHex(addr, 2)}</span><span class="mem-val">${toHex(val, 2)}</span>`;
      cell.addEventListener("click", () => {
        if (state.running) stopCpu();
        if (state.ktb.active) stopKtbGame();
        SoundEngine.playSwitchSnap(true);
        state.pc = addr;
        state.addrBus = addr;
        state.dataBus = state.ram[addr];
        state.statusLeds.MEMR = true;
        state.statusLeds.WO = true;
        setLog(`已選取記憶體位址 0x${toHex(addr, 2)}（數值 0x${toHex(val, 2)} · ${disassembleAt(addr)}）。`);
        renderFrontPanel();
        renderMemoryGrid();
      });
      els.memoryGrid.appendChild(cell);
    }
  }

  function renderWalkthrough() {
    const steps = [
      { key: "step1", el: els.step1 },
      { key: "step2", el: els.step2 },
      { key: "step3", el: els.step3 },
      { key: "step4", el: els.step4 }
    ];
    let doneCount = 0;
    steps.forEach((s) => {
      const done = state.walkthrough[s.key];
      if (done) doneCount++;
      s.el.classList.toggle("done", done);
      const chk = s.el.querySelector(".step-check");
      if (chk) chk.textContent = done ? "✓" : "○";
    });
    els.walkthroughProgress.textContent = doneCount === 4
      ? "🎉 全部完成！(4 / 4)"
      : `完成度：${doneCount} / 4`;
  }

  /* =========================================================
     9. Front-Panel Switch Actions & CPU Execution Engine
     ========================================================= */
  function animateMomentary(btn) {
    btn.classList.add("is-pressed");
    SoundEngine.playSwitchSnap(true);
    window.setTimeout(() => {
      btn.classList.remove("is-pressed");
      SoundEngine.playSwitchSnap(false);
    }, 125);
  }

  function toggleAddressSwitch(bit) {
    const mask = 1 << bit;
    const wasOn = Boolean(state.switches & mask);
    state.switches ^= mask;
    const nowOn = !wasOn;
    SoundEngine.playSwitchSnap(nowOn);

    // For Kill the Bit 8080 program: latch switch toggle edge for IN 0xFF
    if (bit <= 7 && nowOn) {
      state.sensePulseMask |= mask;
    }

    // If Arcade Kill the Bit mode is active, apply immediate responsive XOR
    if (state.ktb.active && bit <= 7) {
      handleKtbSwitchFlip(bit);
    }

    renderFrontPanel();
  }

  function stepCpu(silent = false) {
    if (state.halted) {
      stopCpu();
      return;
    }

    const pc = state.pc & 0xFF;
    const op = state.ram[pc];
    state.addrBus = pc;

    // Reset transient bus LEDs
    state.statusLeds.M1 = true;
    state.statusLeds.MEMR = true;
    state.statusLeds.INP = false;
    state.statusLeds.OUT = false;
    state.statusLeds.WO = true;
    state.statusLeds.HLTA = false;
    state.statusLeds.WAIT = !state.running;

    let nextPc = (pc + 1) & 0xFF;
    let displayData = op;
    let msg = `執行 0x${toHex(pc, 2)}: ${disassembleAt(pc)}`;

    switch (op) {
      case 0x00: // NOP
        break;
      case 0x3E: { // MVI A, imm
        const imm = state.ram[(pc + 1) & 0xFF];
        state.regA = imm;
        nextPc = (pc + 2) & 0xFF;
        displayData = imm;
        break;
      }
      case 0x06: { // MVI B, imm
        const imm = state.ram[(pc + 1) & 0xFF];
        state.regB = imm;
        nextPc = (pc + 2) & 0xFF;
        displayData = imm;
        break;
      }
      case 0x3C: // INR A
        state.regA = (state.regA + 1) & 0xFF;
        displayData = state.regA;
        break;
      case 0x3D: // DCR A
        state.regA = (state.regA - 1) & 0xFF;
        displayData = state.regA;
        break;
      case 0x07: // RLC
        state.regA = (((state.regA << 1) | (state.regA >> 7)) & 0xFF);
        displayData = state.regA;
        break;
      case 0x0F: // RRC
        state.regA = (((state.regA >> 1) | ((state.regA & 1) << 7)) & 0xFF);
        displayData = state.regA;
        break;
      case 0x47: // MOV B, A
        state.regB = state.regA;
        displayData = state.regB;
        break;
      case 0x78: // MOV A, B
        state.regA = state.regB;
        displayData = state.regA;
        break;
      case 0x80: // ADD B
        state.regA = (state.regA + state.regB) & 0xFF;
        displayData = state.regA;
        break;
      case 0xA8: // XRA B
        state.regA = (state.regA ^ state.regB) & 0xFF;
        displayData = state.regA;
        break;
      case 0xDB: { // IN port
        const port = state.ram[(pc + 1) & 0xFF];
        state.statusLeds.INP = true;
        state.statusLeds.MEMR = false;
        if (port === 0xFF) {
          // Use edge-latched switch flip for Kill the Bit so a switch press toggles cleanly once
          if (state.activeProgram === "killbit") {
            state.regA = state.sensePulseMask & 0xFF;
            state.sensePulseMask = 0;
          } else {
            state.regA = state.switches & 0xFF;
          }
        }
        displayData = state.regA;
        nextPc = (pc + 2) & 0xFF;
        break;
      }
      case 0xD3: { // OUT port
        state.statusLeds.OUT = true;
        state.statusLeds.MEMR = false;
        state.statusLeds.WO = false;
        displayData = state.regA;
        // Mirror accumulator on A15..A8 as classic Altair front-panel visual flair
        state.addrBus = ((state.regA & 0xFF) << 8) | pc;
        nextPc = (pc + 2) & 0xFF;
        break;
      }
      case 0x3A: { // LDA addr
        const target = state.ram[(pc + 1) & 0xFF];
        state.regA = state.ram[target];
        state.addrBus = target;
        displayData = state.regA;
        nextPc = (pc + 3) & 0xFF;
        break;
      }
      case 0x32: { // STA addr
        const target = state.ram[(pc + 1) & 0xFF];
        state.ram[target] = state.regA;
        state.addrBus = target;
        state.statusLeds.MEMR = false;
        state.statusLeds.WO = false;
        displayData = state.regA;
        nextPc = (pc + 3) & 0xFF;
        break;
      }
      case 0xC3: { // JMP addr
        const target = state.ram[(pc + 1) & 0xFF];
        nextPc = target;
        displayData = state.regA;
        break;
      }
      case 0x76: { // HLT
        state.halted = true;
        state.statusLeds.HLTA = true;
        state.statusLeds.WAIT = true;
        nextPc = pc;
        displayData = state.regA;
        stopCpu();
        msg = `CPU 已於位址 0x${toHex(pc, 2)} 停機 (HLT)！結果 A = ${state.regA} (0x${toHex(state.regA, 2)})。`;
        SoundEngine.playSuccess();
        break;
      }
      default:
        // Unknown opcode treated as NOP
        break;
    }

    state.pc = nextPc;
    // Keep OUT data visible during loops like counter/killbit
    if (state.activeProgram === "counter" || state.activeProgram === "killbit") {
      state.dataBus = state.regA;
    } else {
      state.dataBus = displayData;
    }

    if (!silent) {
      setLog(msg);
      if (state.clockHz <= 10) SoundEngine.playClockTick();
    }

    // Walkthrough step 4 completion
    if (!state.walkthrough.step4) {
      state.walkthrough.step4 = true;
      renderWalkthrough();
    }

    renderFrontPanel();
    // Refresh memory grid if currently visible and low clock or on write/step
    if (!state.running || op === 0x32 || op === 0x76) {
      renderMemoryGrid();
    }
  }

  function startCpu() {
    if (state.ktb.active) stopKtbGame();
    if (state.running) return;
    state.halted = false;
    state.running = true;
    state.statusLeds.WAIT = false;
    state.statusLeds.HLTA = false;
    scheduleCpuTimer();
    setLog(`CPU 開始以 ${state.clockHz} Hz 執行（起點 PC = 0x${toHex(state.pc, 2)}）。`);
    renderFrontPanel();
  }

  function stopCpu() {
    state.running = false;
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
    state.statusLeds.WAIT = true;
    renderFrontPanel();
    renderMemoryGrid();
  }

  function scheduleCpuTimer() {
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
    }
    // For smooth Kill the Bit & Counter visual loops, step one full display cycle or instruction
    const intervalMs = Math.max(30, Math.round(1000 / state.clockHz));
    state.timerId = window.setInterval(() => {
      if (!state.running) return;
      if (state.activeProgram === "killbit") {
        // Execute instructions until OUT or max 8 steps so every beat cleanly rotates 1 LED
        let guard = 0;
        do {
          stepCpu(true);
          guard++;
        } while (state.running && state.ram[state.pc & 0xFF] !== 0xD3 && guard < 8);
        if (state.clockHz <= 8) SoundEngine.playClockTick();
        // If user killed all bits in CPU Kill the Bit program, respawn after brief victory chime!
        if (state.regA === 0 && guard > 0) {
          SoundEngine.playWaveClear();
          setLog("⚡ 太神了！你消滅了所有光點！按 RESET 可重新開始，或切換至「挑戰分頁」打分數！");
          state.regA = 0x01;
        }
      } else if (state.activeProgram === "counter") {
        let guard = 0;
        do {
          stepCpu(true);
          guard++;
        } while (state.running && state.ram[state.pc & 0xFF] !== 0xD3 && guard < 6);
        if (state.clockHz <= 8) SoundEngine.playClockTick();
      } else {
        stepCpu(false);
      }
    }, intervalMs);
  }

  /* Control Switch Handlers */
  function handleExamine() {
    if (state.running) stopCpu();
    if (state.ktb.active) stopKtbGame();
    animateMomentary(els.swExamine);
    const addr = state.switches & 0xFF;
    state.pc = addr;
    state.addrBus = addr;
    state.dataBus = state.ram[addr];
    state.halted = false;
    state.statusLeds.MEMR = true;
    state.statusLeds.WO = true;
    state.statusLeds.HLTA = false;
    state.memPage = Math.floor(addr / 64);
    syncMemPageButtons();

    if (addr === 0x10 && !state.walkthrough.step1) {
      state.walkthrough.step1 = true;
      SoundEngine.playSuccess();
      renderWalkthrough();
    }

    setLog(`EXAMINE：已跳至位址 0x${toHex(addr, 2)}，讀取資料 0x${toHex(state.dataBus, 2)}（${disassembleAt(addr)}）。`);
    renderFrontPanel();
    renderMemoryGrid();
  }

  function handleExamineNext() {
    if (state.running) stopCpu();
    if (state.ktb.active) stopKtbGame();
    animateMomentary(els.swExamineNext);
    const addr = (state.pc + 1) & 0xFF;
    state.pc = addr;
    state.addrBus = addr;
    state.dataBus = state.ram[addr];
    state.statusLeds.MEMR = true;
    state.statusLeds.WO = true;
    state.memPage = Math.floor(addr / 64);
    syncMemPageButtons();
    setLog(`EXAMINE NEXT：位址前進至 0x${toHex(addr, 2)}，資料 0x${toHex(state.dataBus, 2)}（${disassembleAt(addr)}）。`);
    renderFrontPanel();
    renderMemoryGrid();
  }

  function handleDeposit() {
    if (state.running) stopCpu();
    if (state.ktb.active) stopKtbGame();
    animateMomentary(els.swDeposit);
    const addr = state.pc & 0xFF;
    const val = state.switches & 0xFF;
    state.ram[addr] = val;
    state.addrBus = addr;
    state.dataBus = val;
    state.statusLeds.MEMR = false;
    state.statusLeds.WO = false;

    if (addr === 0x10 && val === 0x0A && !state.walkthrough.step2) {
      state.walkthrough.step2 = true;
      SoundEngine.playSuccess();
      renderWalkthrough();
    }

    setLog(`DEPOSIT：已將 0x${toHex(val, 2)} (${val}) 寫入位址 0x${toHex(addr, 2)}。`);
    renderFrontPanel();
    renderMemoryGrid();
  }

  function handleDepositNext() {
    if (state.running) stopCpu();
    if (state.ktb.active) stopKtbGame();
    animateMomentary(els.swDepositNext);
    const addr = (state.pc + 1) & 0xFF;
    const val = state.switches & 0xFF;
    state.pc = addr;
    state.ram[addr] = val;
    state.addrBus = addr;
    state.dataBus = val;
    state.statusLeds.MEMR = false;
    state.statusLeds.WO = false;
    state.memPage = Math.floor(addr / 64);
    syncMemPageButtons();

    if (addr === 0x11 && val !== 0 && !state.walkthrough.step3) {
      state.walkthrough.step3 = true;
      SoundEngine.playSuccess();
      renderWalkthrough();
    }

    setLog(`DEPOSIT NEXT：位址前進至 0x${toHex(addr, 2)} 並寫入 0x${toHex(val, 2)} (${val})。`);
    renderFrontPanel();
    renderMemoryGrid();
  }

  function handleReset() {
    if (state.running) stopCpu();
    if (state.ktb.active) stopKtbGame();
    animateMomentary(els.swReset);
    state.pc = 0;
    state.addrBus = 0;
    state.dataBus = state.ram[0];
    state.regA = 0;
    state.regB = 0;
    state.halted = false;
    state.sensePulseMask = 0;
    state.statusLeds.HLTA = false;
    state.statusLeds.WAIT = true;
    state.statusLeds.MEMR = true;
    state.memPage = 0;
    syncMemPageButtons();
    setLog("RESET：程式計數器 PC 已重設回 0x0000（記憶體程式保留）。");
    renderFrontPanel();
    renderMemoryGrid();
  }

  function handleClear() {
    if (state.running) stopCpu();
    if (state.ktb.active) stopKtbGame();
    animateMomentary(els.swClear);
    state.switches = 0;
    state.regA = 0;
    state.regB = 0;
    state.halted = false;
    state.sensePulseMask = 0;
    state.statusLeds.HLTA = false;
    state.statusLeds.INT = false;
    state.statusLeds.INTE = false;
    state.statusLeds.WAIT = true;
    setLog("CLEAR：已清除暫存器、中斷旗標與全部 16 個開關。");
    renderFrontPanel();
  }

  function handleSingleStep() {
    if (state.ktb.active) stopKtbGame();
    if (state.running) stopCpu();
    animateMomentary(els.swStep);
    if (state.halted) {
      setLog("CPU 目前處於 HLT 停機狀態，請先按 RESET 再重新執行。");
      return;
    }
    stepCpu(false);
  }

  function handleRunStop() {
    if (state.ktb.active) stopKtbGame();
    SoundEngine.playSwitchSnap(!state.running);
    if (state.running) {
      stopCpu();
      setLog(`STOP：CPU 已暫停於位址 0x${toHex(state.pc, 2)}。`);
    } else {
      startCpu();
    }
  }

  /* =========================================================
     10. Built-in Program Loader
     ========================================================= */
  function loadProgram(key, autoRun) {
    if (state.running) stopCpu();
    if (state.ktb.active) stopKtbGame();

    const prog = PROGRAMS[key];
    if (!prog) return;

    // Clear program region 0x00..0x1F before loading
    for (let i = 0; i < 0x20; i++) {
      state.ram[i] = 0;
    }
    prog.bytes.forEach((b, idx) => {
      state.ram[idx] = b;
    });

    if (key === "adder") {
      const a = Math.max(0, Math.min(255, parseInt(els.adderValA.value, 10) || 0));
      const b = Math.max(0, Math.min(255, parseInt(els.adderValB.value, 10) || 0));
      els.adderValA.value = String(a);
      els.adderValB.value = String(b);
      state.ram[0x20] = a;
      state.ram[0x21] = b;
      state.ram[0x22] = 0;
    }

    state.activeProgram = key;
    state.pc = 0;
    state.addrBus = 0;
    state.dataBus = state.ram[0];
    state.regA = 0;
    state.regB = 0;
    state.halted = false;
    state.sensePulseMask = 0;
    state.memPage = 0;
    syncMemPageButtons();

    state.clockHz = prog.defaultHz;
    els.clockSpeedSlider.value = String(state.clockHz);
    els.clockSpeedValue.textContent = `${state.clockHz} Hz`;

    SoundEngine.playSuccess();
    renderFrontPanel();
    renderMemoryGrid();

    if (autoRun) {
      startCpu();
      setLog(`已載入並執行「${prog.name}」！` + (key === "killbit" ? " 試著在紅點經過時向上撥動對應的 S7–S0 開關！" : ""));
    } else {
      setLog(`已載入「${prog.name}」至位址 0x00。按下前面板的 SINGLE STEP 即可逐條觀察指令執行！`);
    }
  }

  function syncMemPageButtons() {
    const btns = els.memPageButtons.querySelectorAll(".page-btn");
    btns.forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.page) === state.memPage);
    });
  }

  /* =========================================================
     11. Binary Switch Quiz Challenge
     ========================================================= */
  function generateQuizTarget() {
    const diff = els.quizDifficulty.value;
    state.quiz.difficulty = diff;
    let next;
    if (diff === "easy") {
      next = Math.floor(Math.random() * 15) + 1; // 1..15
    } else {
      next = Math.floor(Math.random() * 254) + 1; // 1..254
    }
    state.quiz.target = next;

    if (diff === "hex") {
      els.quizTargetDisplay.textContent = `0x${toHex(next, 2)}`;
    } else {
      els.quizTargetDisplay.textContent = `${next}`;
    }

    els.quizFeedback.className = "quiz-feedback";
    els.quizFeedback.textContent =
      diff === "easy"
        ? "請使用 S3–S0（8, 4, 2, 1）排出目標數字，再按「送出檢驗」！"
        : diff === "hex"
          ? "提示：十六進位高 4 位對應 S7–S4，低 4 位對應 S3–S0！"
          : "提示：從最大權重 128 開始往下減，就能快速排出二進位！";
    renderFrontPanel();
  }

  function checkQuizAnswer() {
    const current = state.switches & 0xFF;
    const target = state.quiz.target;

    if (current === target) {
      state.quiz.streak += 1;
      const pts = (state.quiz.difficulty === "hex" ? 20 : state.quiz.difficulty === "normal" ? 15 : 10) + state.quiz.streak * 2;
      state.quiz.score += pts;
      if (state.quiz.streak > state.quiz.best) {
        state.quiz.best = state.quiz.streak;
        safeSetStorage("altair_quiz_best", state.quiz.best);
      }
      SoundEngine.playSuccess();
      els.quizFeedback.className = "quiz-feedback success";
      els.quizFeedback.textContent = `✓ 完全正確！${target} = ${toBin(target, 8)} (0x${toHex(target, 2)})，獲得 +${pts} 分！即將出下一題…`;
      updateQuizScoreUi();
      window.setTimeout(() => {
        generateQuizTarget();
      }, 1200);
    } else {
      state.quiz.streak = 0;
      SoundEngine.playError();
      els.quizFeedback.className = "quiz-feedback error";
      const diffMsg = current < target ? `還差 +${target - current}` : `超過了 ${current - target}`;
      els.quizFeedback.textContent = `✗ 目前開關值為 ${current} (${toBin(current, 8)})，距離目標 ${diffMsg}，再調整看看！`;
      updateQuizScoreUi();
    }
  }

  function showQuizHint() {
    const target = state.quiz.target;
    const parts = [];
    for (let bit = 7; bit >= 0; bit--) {
      if ((target >> bit) & 1) {
        parts.push(`S${bit}(${1 << bit})`);
      }
    }
    SoundEngine.playTone(620, 0.08, "sine", 0.08);
    els.quizFeedback.className = "quiz-feedback";
    els.quizFeedback.textContent = `💡 位元分解：${target} = ${parts.join(" + ")}`;
  }

  function updateQuizScoreUi() {
    els.quizScore.textContent = String(state.quiz.score);
    els.quizStreak.textContent = String(state.quiz.streak);
    els.quizBest.textContent = String(state.quiz.best);
  }

  /* =========================================================
     12. 1975 Arcade Game: Kill the Bit (Playable on Front Panel)
     ========================================================= */
  function countBits(byte) {
    let n = byte & 0xFF;
    let c = 0;
    while (n) {
      c += n & 1;
      n >>= 1;
    }
    return c;
  }

  function startKtbGame() {
    if (state.running) stopCpu();
    stopKtbGame(true);

    state.ktb.active = true;
    state.ktb.score = 0;
    state.ktb.wave = 1;
    state.ktb.bits = 0x01; // Start with 1 rotating bit
    state.ktb.speedHz = 2.0;

    state.dataBus = state.ktb.bits;
    state.addrBus = (state.ktb.bits << 8);
    state.statusLeds.WAIT = false;
    state.statusLeds.OUT = true;
    state.statusLeds.INP = true;

    updateKtbUi();
    els.ktbFeedback.className = "quiz-feedback";
    els.ktbFeedback.textContent = "🔥 第 1 關開始！看準紅燈位置，點擊上方前面板的 S7–S0 開關（或下方對應鍵）消滅它！";
    setLog("Kill the Bit 街機模式進行中：撥動對應開關 S7–S0 即可消滅經過的紅點！");
    SoundEngine.playSuccess();

    scheduleKtbTick();
    renderFrontPanel();
  }

  function scheduleKtbTick() {
    if (state.ktb.timerId !== null) {
      window.clearInterval(state.ktb.timerId);
    }
    const ms = Math.max(180, Math.round(1000 / state.ktb.speedHz));
    state.ktb.timerId = window.setInterval(() => {
      if (!state.ktb.active) return;
      // Rotate left 1 bit across D7..D0
      state.ktb.bits = (((state.ktb.bits << 1) | (state.ktb.bits >> 7)) & 0xFF);
      state.dataBus = state.ktb.bits;
      state.addrBus = (state.ktb.bits << 8) | state.ktb.wave;
      SoundEngine.playClockTick();
      updateKtbUi();
      renderFrontPanel();
    }, ms);
  }

  function handleKtbSwitchFlip(bit) {
    const mask = 1 << bit;
    const wasLit = Boolean(state.ktb.bits & mask);
    state.ktb.bits ^= mask;
    state.dataBus = state.ktb.bits;
    state.addrBus = (state.ktb.bits << 8) | state.ktb.wave;

    if (wasLit) {
      state.ktb.score += 10 * state.ktb.wave;
      if (state.ktb.score > state.ktb.best) {
        state.ktb.best = state.ktb.score;
        safeSetStorage("altair_ktb_best", state.ktb.best);
      }
      SoundEngine.playHit();
      els.ktbFeedback.className = "quiz-feedback success";
      els.ktbFeedback.textContent = `💥 命中 S${bit}！消滅一顆紅點！`;

      // Check Wave Clear
      if (state.ktb.bits === 0) {
        state.ktb.wave += 1;
        state.ktb.score += 50;
        if (state.ktb.score > state.ktb.best) {
          state.ktb.best = state.ktb.score;
          safeSetStorage("altair_ktb_best", state.ktb.best);
        }
        SoundEngine.playWaveClear();
        els.ktbFeedback.className = "quiz-feedback success";
        els.ktbFeedback.textContent = `🏆 第 ${state.ktb.wave - 1} 關清空！+50 過關獎勵，進入第 ${state.ktb.wave} 關（速度加快）！`;

        // Spawn next wave pattern
        const patterns = [0x01, 0x11, 0x25, 0x55, 0x49, 0xA5, 0xDB];
        state.ktb.bits = patterns[(state.ktb.wave - 1) % patterns.length];
        state.ktb.speedHz = Math.min(5.2, +(2.0 + (state.ktb.wave - 1) * 0.45).toFixed(2));
        state.dataBus = state.ktb.bits;
        scheduleKtbTick();
      }
    } else {
      SoundEngine.playSpawn();
      els.ktbFeedback.className = "quiz-feedback error";
      els.ktbFeedback.textContent = `⚠️ 錯過 S${bit}！反而在該位置多生出一顆紅點！`;
      if (state.ktb.bits === 0xFF) {
        els.ktbFeedback.textContent = `💀 全部 8 顆紅燈都被填滿了！最終得分 ${state.ktb.score} 分，按「開始」再挑戰一次！`;
        stopKtbGame(true);
      }
    }

    updateKtbUi();
    renderFrontPanel();
  }

  function stopKtbGame(silent = false) {
    state.ktb.active = false;
    if (state.ktb.timerId !== null) {
      window.clearInterval(state.ktb.timerId);
      state.ktb.timerId = null;
    }
    state.statusLeds.WAIT = true;
    state.statusLeds.OUT = false;
    state.statusLeds.INP = false;
    if (!silent) {
      els.ktbFeedback.className = "quiz-feedback";
      els.ktbFeedback.textContent = "遊戲已結束。隨時按下「開始 Kill the Bit」重新挑戰！";
      setLog("已結束 Kill the Bit 模式，恢復 Altair 8800 一般前面板控制。");
    }
    updateKtbUi();
    renderFrontPanel();
  }

  function updateKtbUi() {
    els.ktbScore.textContent = String(state.ktb.score);
    els.ktbWave.textContent = String(state.ktb.wave);
    els.ktbBest.textContent = String(state.ktb.best);
    els.ktbRemaining.textContent = String(state.ktb.active ? countBits(state.ktb.bits) : 0);
    els.ktbSpeedLabel.textContent = `${state.ktb.speedHz.toFixed(1)} Hz`;
  }

  /* =========================================================
     13. Event Listeners & Tab Switching
     ========================================================= */
  function bindEvents() {
    // Mute toggle
    els.muteBtn.addEventListener("click", () => {
      SoundEngine.muted = !SoundEngine.muted;
      els.muteBtn.classList.toggle("muted", SoundEngine.muted);
      els.muteBtn.setAttribute("aria-pressed", String(SoundEngine.muted));
      els.muteIcon.textContent = SoundEngine.muted ? "🔇" : "🔊";
      els.muteLabel.textContent = SoundEngine.muted ? "已靜音" : "音效開啟";
      if (!SoundEngine.muted) SoundEngine.playSwitchSnap(true);
    });

    // Quick switch helpers
    els.clearSwitchesBtn.addEventListener("click", () => {
      state.switches = 0;
      SoundEngine.playSwitchSnap(false);
      renderFrontPanel();
    });

    els.invertLowByteBtn.addEventListener("click", () => {
      state.switches ^= 0xFF;
      SoundEngine.playSwitchSnap(true);
      renderFrontPanel();
    });

    // Control switches
    els.swRunStop.addEventListener("click", handleRunStop);
    els.swStep.addEventListener("click", handleSingleStep);
    els.swExamine.addEventListener("click", handleExamine);
    els.swExamineNext.addEventListener("click", handleExamineNext);
    els.swDeposit.addEventListener("click", handleDeposit);
    els.swDepositNext.addEventListener("click", handleDepositNext);
    els.swReset.addEventListener("click", handleReset);
    els.swClear.addEventListener("click", handleClear);

    // Clock speed slider
    els.clockSpeedSlider.addEventListener("input", () => {
      state.clockHz = Number(els.clockSpeedSlider.value);
      els.clockSpeedValue.textContent = `${state.clockHz} Hz`;
      if (state.running) {
        scheduleCpuTimer();
      }
      renderFrontPanel();
    });

    // Built-in program loaders
    els.loadKillBitBtn.addEventListener("click", () => loadProgram("killbit", true));
    els.loadKillBitStepBtn.addEventListener("click", () => loadProgram("killbit", false));
    els.loadCounterBtn.addEventListener("click", () => loadProgram("counter", true));
    els.loadCounterStepBtn.addEventListener("click", () => loadProgram("counter", false));
    els.loadAdderBtn.addEventListener("click", () => loadProgram("adder", true));
    els.loadAdderStepBtn.addEventListener("click", () => loadProgram("adder", false));

    // Memory page buttons
    els.memPageButtons.querySelectorAll(".page-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.memPage = Number(btn.dataset.page);
        syncMemPageButtons();
        renderMemoryGrid();
      });
    });

    els.wipeRamBtn.addEventListener("click", () => {
      if (state.running) stopCpu();
      state.ram.fill(0);
      state.activeProgram = "none";
      state.dataBus = 0;
      SoundEngine.playSwitchSnap(false);
      setLog("已清空全部 256 Bytes 記憶體（RAM 0x00–0xFF）。");
      renderFrontPanel();
      renderMemoryGrid();
    });

    // Tabs
    const tabBtns = [els.tabBtnPrograms, els.tabBtnTutorial, els.tabBtnChallenge];
    const tabPanels = {
      programs: els.tabPrograms,
      tutorial: els.tabTutorial,
      challenge: els.tabChallenge
    };

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        tabBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        Object.keys(tabPanels).forEach((key) => {
          tabPanels[key].classList.toggle("active", key === target);
        });
      });
    });

    // Walkthrough reset
    els.resetWalkthroughBtn.addEventListener("click", () => {
      state.walkthrough = { step1: false, step2: false, step3: false, step4: false };
      renderWalkthrough();
      SoundEngine.playSwitchSnap(false);
    });

    // Quiz events
    els.quizDifficulty.addEventListener("change", generateQuizTarget);
    els.quizNewBtn.addEventListener("click", generateQuizTarget);
    els.quizSubmitBtn.addEventListener("click", checkQuizAnswer);
    els.quizHintBtn.addEventListener("click", showQuizHint);

    // Kill the Bit Arcade events
    els.ktbStartBtn.addEventListener("click", startKtbGame);
    els.ktbStopBtn.addEventListener("click", () => stopKtbGame(false));
  }

  /* =========================================================
     14. Boot Sequence
     ========================================================= */
  function init() {
    buildAddressSwitches();
    buildTutorialBitCards();
    buildKtbMirror();
    bindEvents();

    // Pre-populate the Binary Counter program into RAM (stopped) so memory isn't empty on first load
    PROGRAMS.counter.bytes.forEach((b, i) => {
      state.ram[i] = b;
    });
    state.activeProgram = "counter";
    state.dataBus = state.ram[0];

    updateQuizScoreUi();
    updateKtbUi();
    generateQuizTarget();
    renderWalkthrough();
    renderFrontPanel();
    renderMemoryGrid();
  }

  init();
})();
