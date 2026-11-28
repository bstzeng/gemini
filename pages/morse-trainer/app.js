(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Exact 26-letter International Morse Binary Tree matching the physical PCB card
  // Left branch = DAH (-), Right branch = DIT (.)
  const NODES = {
    ROOT: { x: 215, y: 124, code: "", parent: null, color: "amber" },

    // Left (DAH-first) side — warm ruby red LEDs (matching M, K in reference PCB)
    T: { x: 168, y: 156, code: "-", parent: "ROOT", color: "red", lx: 0, ly: -14 },
    M: { x: 104, y: 156, code: "--", parent: "T", color: "red", lx: 0, ly: -14 },
    O: { x: 44, y: 156, code: "---", parent: "M", color: "red", lx: 0, ly: -14 },

    G: { x: 104, y: 216, code: "--.", parent: "M", color: "red", lx: 18, ly: 4 },
    Q: { x: 44, y: 216, code: "--.-", parent: "G", color: "red", lx: 0, ly: 20 },
    Z: { x: 104, y: 266, code: "--..", parent: "G", color: "red", lx: 18, ly: 4 },

    N: { x: 168, y: 316, code: "-.", parent: "T", color: "red", lx: 18, ly: 4 },
    K: { x: 104, y: 316, code: "-.-", parent: "N", color: "red", lx: 0, ly: -14 },
    Y: { x: 44, y: 316, code: "-.--", parent: "K", color: "red", lx: 0, ly: -14 },
    C: { x: 104, y: 366, code: "-.-.", parent: "K", color: "red", lx: 18, ly: 4 },

    D: { x: 168, y: 406, code: "-..", parent: "N", color: "red", lx: 18, ly: 4 },
    X: { x: 104, y: 406, code: "-..-", parent: "D", color: "red", lx: -18, ly: 4 },
    B: { x: 168, y: 456, code: "-...", parent: "D", color: "red", lx: -18, ly: 4 },

    // Right (DIT-first) side — emerald green & warm gold LEDs (matching A, W, P, E..H)
    E: { x: 262, y: 156, code: ".", parent: "ROOT", color: "amber", lx: 0, ly: -14 },
    I: { x: 310, y: 156, code: "..", parent: "E", color: "amber", lx: 0, ly: -14 },
    S: { x: 352, y: 156, code: "...", parent: "I", color: "amber", lx: 0, ly: -14 },
    H: { x: 388, y: 156, code: "....", parent: "S", color: "amber", lx: 0, ly: -14 },

    U: { x: 310, y: 216, code: "..-", parent: "I", color: "amber", lx: -18, ly: 4 },
    F: { x: 310, y: 266, code: "..-.", parent: "U", color: "amber", lx: 18, ly: 4 },
    V: { x: 352, y: 216, code: "...-", parent: "S", color: "amber", lx: 18, ly: 4 },

    A: { x: 262, y: 316, code: ".-", parent: "E", color: "green", lx: -18, ly: 4 },
    R: { x: 316, y: 316, code: ".-.", parent: "A", color: "green", lx: 0, ly: 20 },
    L: { x: 374, y: 316, code: ".-..", parent: "R", color: "amber", lx: 0, ly: -14 },

    W: { x: 262, y: 406, code: ".--", parent: "A", color: "amber", lx: -20, ly: 4 },
    P: { x: 316, y: 406, code: ".--.", parent: "W", color: "amber", lx: 18, ly: 4 },
    J: { x: 262, y: 456, code: ".---", parent: "W", color: "amber", lx: 18, ly: 4 }
  };

  const CODE_TO_LETTER = {};
  const LETTER_TO_CODE = {};
  Object.entries(NODES).forEach(([key, node]) => {
    if (key !== "ROOT") {
      CODE_TO_LETTER[node.code] = key;
      LETTER_TO_CODE[key] = node.code;
    }
  });

  const COLOR_THEME = {
    red: {
      core: "#ff5c5c",
      bloom: "#ff2a2a",
      trace: "#ff5757",
      filter: "url(#glow-red)"
    },
    green: {
      core: "#6effa8",
      bloom: "#1aff6c",
      trace: "#3bff87",
      filter: "url(#glow-green)"
    },
    amber: {
      core: "#fff1a8",
      bloom: "#ffcc33",
      trace: "#ffda57",
      filter: "url(#glow-amber)"
    }
  };

  // DOM References
  const pcbShell = document.getElementById("pcb-shell");
  const tracesBaseLayer = document.getElementById("traces-base");
  const tracesActiveLayer = document.getElementById("traces-active");
  const nodesLayer = document.getElementById("nodes-layer");
  const meterBarsLayer = document.getElementById("meter-bars");
  const speakerHolesLayer = document.getElementById("speaker-holes");
  const brassKeyEl = document.getElementById("brass-key");
  const oledInputEl = document.getElementById("oled-input");
  const oledStreamEl = document.getElementById("oled-stream");
  const meterWpmLabelEl = document.getElementById("meter-wpm-label");

  const muteToggleBtn = document.getElementById("mute-toggle");
  const muteLabelEl = document.getElementById("mute-label");
  const btnDit = document.getElementById("btn-dit");
  const btnDah = document.getElementById("btn-dah");
  const btnCommit = document.getElementById("btn-commit");

  const decodedTextEl = document.getElementById("decoded-text");
  const decodedMorseEl = document.getElementById("decoded-morse");
  const btnCopyTape = document.getElementById("btn-copy-tape");
  const btnClearTape = document.getElementById("btn-clear-tape");

  const btnRecord = document.getElementById("btn-record");
  const recLabelEl = document.getElementById("rec-label");
  const btnReplay = document.getElementById("btn-replay");
  const recStatusEl = document.getElementById("rec-status");

  const txInputEl = document.getElementById("tx-input");
  const btnTxPlay = document.getElementById("btn-tx-play");
  const btnTxStop = document.getElementById("btn-tx-stop");
  const txProgressEl = document.getElementById("tx-progress");

  const quizTargetEl = document.getElementById("quiz-target");
  const quizFeedbackEl = document.getElementById("quiz-feedback");
  const quizStreakEl = document.getElementById("quiz-streak");
  const btnQuizHint = document.getElementById("btn-quiz-hint");
  const btnQuizNext = document.getElementById("btn-quiz-next");

  const sliderFreq = document.getElementById("slider-freq");
  const sliderWpm = document.getElementById("slider-wpm");
  const sliderVol = document.getElementById("slider-vol");
  const valFreq = document.getElementById("val-freq");
  const valWpm = document.getElementById("val-wpm");
  const valVol = document.getElementById("val-vol");
  const toastEl = document.getElementById("toast");

  // State
  let audioCtx = null;
  let activeOsc = null;
  let activeGain = null;
  let isMuted = false;
  let frequency = 700;
  let wpm = 15;
  let volume = 0.7;
  let waveformMode = "sine"; // "sine" | "buzzer"

  let currentMode = "free"; // "free" | "tx" | "quiz"
  let currentCode = "";
  let decodedMessage = "";
  let keyDownTime = 0;
  let isKeyPressed = false;
  let letterGapTimer = null;
  let wordGapTimer = null;
  let playbackCancelToken = 0;
  let toastTimer = null;

  // Recording state: stores [{ type: "down"|"up", t: ms }]
  let isRecording = false;
  let recordStartTime = 0;
  let recordedEvents = [];

  // Quiz state
  const ALPHABET = Object.keys(LETTER_TO_CODE);
  let quizLetter = "A";
  let quizStreak = 0;

  // Map DOM elements for quick LED updates
  const nodeEls = {};
  const activeTraceEls = {};
  const meterBarEls = [];

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  function unitMs() {
    return Math.round(1200 / wpm);
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  // ---------- Build PCB SVG Elements ----------
  function buildSignalMeter() {
    for (let i = 0; i < 10; i++) {
      const bar = createSvgEl("rect", {
        x: 6 + i * 11.4,
        y: 6,
        width: 8,
        height: 14,
        rx: 1.5,
        fill: "#18202c",
        stroke: "rgba(212,175,55,0.22)",
        "stroke-width": 0.6
      });
      meterBarsLayer.appendChild(bar);
      meterBarEls.push(bar);
    }
  }

  function setSignalMeter(level) {
    // level: 0..10
    meterBarEls.forEach((bar, idx) => {
      if (idx < level) {
        const fill = idx >= 8 ? "#ff4d4d" : idx >= 5 ? "#fbbf24" : "#34ff8a";
        bar.setAttribute("fill", fill);
      } else {
        bar.setAttribute("fill", "#18202c");
      }
    });
  }

  function buildSpeakerGrille() {
    const rows = 7;
    const cols = 10;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dot = createSvgEl("circle", {
          cx: 5 + c * 9.3,
          cy: 5 + r * 9.2,
          r: 2.2,
          fill: "#040507",
          stroke: "rgba(212, 175, 55, 0.52)",
          "stroke-width": 0.8,
          class: "speaker-hole"
        });
        speakerHolesLayer.appendChild(dot);
      }
    }
  }

  function buildTracePath(parent, child) {
    if (parent === NODES.ROOT) {
      // Chamfered 45-degree PCB trace from antenna root to T or E
      return `M ${parent.x} ${parent.y} L ${parent.x} ${child.y - 12} L ${child.x} ${child.y}`;
    }
    if (parent.x === child.x || parent.y === child.y) {
      return `M ${parent.x} ${parent.y} L ${child.x} ${child.y}`;
    }
    return `M ${parent.x} ${parent.y} L ${child.x} ${parent.y} L ${child.x} ${child.y}`;
  }

  function buildPcbTree() {
    Object.entries(NODES).forEach(([key, node]) => {
      if (!node.parent) return;
      const parent = NODES[node.parent];
      const d = buildTracePath(parent, node);
      const theme = COLOR_THEME[node.color];

      // Base gold trace
      tracesBaseLayer.appendChild(
        createSvgEl("path", {
          d,
          class: "pcb-trace-base"
        })
      );

      // Glowing illuminated trace
      const glowTrace = createSvgEl("path", {
        d,
        class: "pcb-trace-glow",
        stroke: theme.trace,
        filter: "url(#trace-glow)"
      });
      tracesActiveLayer.appendChild(glowTrace);
      activeTraceEls[key] = glowTrace;
    });

    Object.entries(NODES).forEach(([key, node]) => {
      if (key === "ROOT") return;
      const theme = COLOR_THEME[node.color];
      const g = createSvgEl("g", {
        class: "led-node",
        transform: `translate(${node.x}, ${node.y})`,
        tabindex: "0",
        role: "button",
        "aria-label": `字母 ${key}，摩爾斯電碼 ${node.code.replace(/\./g, "點").replace(/-/g, "劃")}`
      });

      // Outer glow halo (hidden until active/visited)
      const bloom = createSvgEl("circle", {
        cx: 0,
        cy: 0,
        r: 14,
        fill: theme.bloom,
        filter: theme.filter,
        class: "led-bloom"
      });

      const isDit = node.code.endsWith(".");
      const parentNode = NODES[node.parent];
      const isVerticalDash = !isDit && parentNode && parentNode.x === node.x;

      // Gold SMD solder pad housing & LED lens core
      // DIT (.) = Circle, DAH (-) = Rectangle (horizontal or vertical following PCB trace)
      let padOuter;
      let core;

      if (isDit) {
        padOuter = createSvgEl("circle", {
          cx: 0,
          cy: 0,
          r: 6.8,
          fill: "#171a22",
          stroke: "url(#gold-pad)",
          "stroke-width": 1.6,
          class: "led-pad-outer"
        });
        core = createSvgEl("circle", {
          cx: 0,
          cy: 0,
          r: 4.1,
          fill: "#2b303c",
          class: "led-core"
        });
      } else if (isVerticalDash) {
        padOuter = createSvgEl("rect", {
          x: -5.2,
          y: -8.5,
          width: 10.4,
          height: 17,
          rx: 2.4,
          fill: "#171a22",
          stroke: "url(#gold-pad)",
          "stroke-width": 1.6,
          class: "led-pad-outer"
        });
        core = createSvgEl("rect", {
          x: -2.8,
          y: -5.2,
          width: 5.6,
          height: 10.4,
          rx: 1.4,
          fill: "#2b303c",
          class: "led-core"
        });
      } else {
        padOuter = createSvgEl("rect", {
          x: -8.5,
          y: -5.2,
          width: 17,
          height: 10.4,
          rx: 2.4,
          fill: "#171a22",
          stroke: "url(#gold-pad)",
          "stroke-width": 1.6,
          class: "led-pad-outer"
        });
        core = createSvgEl("rect", {
          x: -5.2,
          y: -2.8,
          width: 10.4,
          height: 5.6,
          rx: 1.4,
          fill: "#2b303c",
          class: "led-core"
        });
      }

      // Silkscreen Letter label
      const label = createSvgEl("text", {
        x: node.lx,
        y: node.ly,
        "text-anchor": "middle",
        class: "led-label"
      });
      label.textContent = key;

      g.append(bloom, padOuter, core, label);
      nodesLayer.appendChild(g);
      nodeEls[key] = { g, core, theme };

      const triggerDemo = () => {
        playSingleLetter(key);
      };
      g.addEventListener("click", triggerDemo);
      g.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          triggerDemo();
        }
      });
    });
  }

  // ---------- LED Illumination Engine ----------
  function clearAllLights() {
    Object.values(nodeEls).forEach(({ g, core }) => {
      g.classList.remove("active", "visited");
      core.setAttribute("fill", "#2b303c");
    });
    Object.values(activeTraceEls).forEach((el) => el.classList.remove("lit"));
  }

  function illuminateCode(code, highlightFinal = true) {
    clearAllLights();
    if (!code) return;

    let prefix = "";
    let lastValidLetter = null;

    for (let i = 0; i < code.length; i++) {
      prefix += code[i];
      const letter = CODE_TO_LETTER[prefix];
      if (!letter) break;
      lastValidLetter = letter;

      const traceEl = activeTraceEls[letter];
      if (traceEl) traceEl.classList.add("lit");

      const item = nodeEls[letter];
      if (item) {
        item.g.classList.add("visited");
        item.core.setAttribute("fill", item.theme.core);
      }
    }

    if (highlightFinal && lastValidLetter && nodeEls[lastValidLetter]) {
      const finalItem = nodeEls[lastValidLetter];
      finalItem.g.classList.add("active");
      finalItem.core.setAttribute("fill", "#ffffff");
    }
  }

  function updateOled(code, statusLine) {
    const matched = CODE_TO_LETTER[code] || (code ? "?" : "--");
    const displayCode = code || "--";
    oledInputEl.textContent = `INPUT: ${displayCode} [${matched}]`;
    if (typeof statusLine === "string") {
      oledStreamEl.textContent = statusLine.slice(-22);
    }
  }

  function updateTapeUI() {
    decodedTextEl.textContent = decodedMessage || "等待發報...";
    const matched = CODE_TO_LETTER[currentCode];
    if (currentCode) {
      decodedMorseEl.textContent = `目前輸入：${currentCode}${matched ? ` → ${matched}` : " (無對應字母)"}`;
    } else {
      decodedMorseEl.textContent = "目前輸入：—";
    }
  }

  // ---------- Web Audio CW Oscillator ----------
  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return null;
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function startTone() {
    pcbShell.classList.add("transmitting");
    setSignalMeter(isMuted ? 5 : Math.max(2, Math.round(volume * 10)));

    if (isMuted || volume <= 0) return;
    const ctx = ensureAudio();
    if (!ctx) return;

    stopTone(true);

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (waveformMode === "buzzer") {
      // Warm physical piezo buzzer timbre (filtered triangle/square blend)
      osc.type = "sawtooth";
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(frequency * 1.15, now);
      filter.Q.setValueAtTime(2.6, now);
      osc.frequency.setValueAtTime(frequency, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      // Clean CW sine tone
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, now);
      osc.connect(gain);
    }

    const peak = volume * (waveformMode === "buzzer" ? 0.34 : 0.42);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), now + 0.007);
    gain.connect(ctx.destination);

    osc.start(now);
    activeOsc = osc;
    activeGain = gain;
  }

  function stopTone(immediate = false) {
    if (!immediate) {
      pcbShell.classList.remove("transmitting");
      setSignalMeter(0);
    }
    if (activeOsc && activeGain && audioCtx) {
      const now = audioCtx.currentTime;
      const oscRef = activeOsc;
      const gainRef = activeGain;
      activeOsc = null;
      activeGain = null;
      try {
        gainRef.gain.cancelScheduledValues(now);
        gainRef.gain.setValueAtTime(Math.max(0.0001, gainRef.gain.value), now);
        gainRef.gain.exponentialRampToValueAtTime(0.0001, now + 0.008);
        oscRef.stop(now + 0.012);
      } catch (_) {}
    }
  }

  // ---------- Keying & Decoding Logic ----------
  function clearGapTimers() {
    clearTimeout(letterGapTimer);
    clearTimeout(wordGapTimer);
  }

  function commitCurrentLetter() {
    clearGapTimers();
    if (!currentCode) return;

    const letter = CODE_TO_LETTER[currentCode] || "?";

    if (currentMode === "quiz") {
      handleQuizSubmission(currentCode, letter);
    } else {
      decodedMessage += letter;
      updateTapeUI();
      updateOled(currentCode, decodedMessage || "READY");
    }

    currentCode = "";
    updateTapeUI();

    wordGapTimer = setTimeout(() => {
      if (currentMode === "free" && decodedMessage && !decodedMessage.endsWith(" ")) {
        decodedMessage += " ";
        updateTapeUI();
      }
      clearAllLights();
      updateOled("", decodedMessage.trim() || "READY · PRESS KEY");
    }, Math.max(700, unitMs() * 7));
  }

  function pushSymbol(symbol) {
    clearGapTimers();
    if (currentCode.length >= 4) {
      commitCurrentLetter();
    }
    currentCode += symbol;
    illuminateCode(currentCode, true);
    updateOled(currentCode, decodedMessage || (currentMode === "quiz" ? `QUIZ: ${quizLetter}` : "KEYING..."));
    updateTapeUI();

    const gapDelay = Math.max(420, unitMs() * 3.8);
    letterGapTimer = setTimeout(() => {
      commitCurrentLetter();
    }, gapDelay);
  }

  function handleKeyDown() {
    if (isKeyPressed) return;
    cancelAutoPlayback();
    isKeyPressed = true;
    clearGapTimers();
    keyDownTime = performance.now();
    brassKeyEl.classList.add("pressed");
    startTone();

    if (isRecording) {
      recordedEvents.push({ type: "down", t: performance.now() - recordStartTime });
    }
  }

  function handleKeyUp() {
    if (!isKeyPressed) return;
    isKeyPressed = false;
    brassKeyEl.classList.remove("pressed");
    stopTone();

    const duration = performance.now() - keyDownTime;
    if (isRecording) {
      recordedEvents.push({ type: "up", t: performance.now() - recordStartTime });
    }

    const dahThreshold = Math.max(155, unitMs() * 2.2);
    const symbol = duration >= dahThreshold ? "-" : ".";
    pushSymbol(symbol);
  }

  function triggerQuickSymbol(symbol) {
    cancelAutoPlayback();
    const u = unitMs();
    const dur = symbol === "-" ? u * 3 : u;
    const now = performance.now();

    brassKeyEl.classList.add("pressed");
    startTone();
    if (isRecording) {
      recordedEvents.push({ type: "down", t: now - recordStartTime });
    }

    setTimeout(() => {
      brassKeyEl.classList.remove("pressed");
      stopTone();
      if (isRecording) {
        recordedEvents.push({ type: "up", t: performance.now() - recordStartTime });
      }
      pushSymbol(symbol);
    }, dur);
  }

  // ---------- Auto Playback (Click Letter / Text TX / Replay) ----------
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function cancelAutoPlayback() {
    playbackCancelToken++;
    stopTone();
    brassKeyEl.classList.remove("pressed");
    btnTxStop.disabled = true;
    btnTxPlay.disabled = false;
  }

  async function playSingleLetter(letter) {
    const code = LETTER_TO_CODE[letter];
    if (!code) return;
    cancelAutoPlayback();
    const token = playbackCancelToken;
    const u = unitMs();

    clearAllLights();
    updateOled("", `DEMO: ${letter} (${code})`);

    let partial = "";
    for (let i = 0; i < code.length; i++) {
      if (token !== playbackCancelToken) return;
      const sym = code[i];
      partial += sym;
      illuminateCode(partial, true);
      updateOled(partial, `DEMO: ${letter} (${code})`);
      brassKeyEl.classList.add("pressed");
      startTone();
      await sleep(sym === "-" ? u * 3 : u);
      if (token !== playbackCancelToken) return;
      brassKeyEl.classList.remove("pressed");
      stopTone();
      await sleep(u);
    }

    await sleep(650);
    if (token === playbackCancelToken) {
      updateOled(code, `LETTER: ${letter}`);
    }
  }

  async function playTextSequence(rawText) {
    const clean = rawText.toUpperCase().replace(/[^A-Z ]/g, "").trim();
    if (!clean) {
      showToast("請輸入英文字母 A–Z");
      return;
    }

    cancelAutoPlayback();
    const token = playbackCancelToken;
    const u = unitMs();

    btnTxPlay.disabled = true;
    btnTxStop.disabled = false;
    txProgressEl.textContent = `發報中：${clean}`;

    for (let idx = 0; idx < clean.length; idx++) {
      if (token !== playbackCancelToken) return;
      const ch = clean[idx];

      if (ch === " ") {
        clearAllLights();
        updateOled("", `TX: ${clean.slice(0, idx + 1)}`);
        await sleep(u * 4);
        continue;
      }

      const code = LETTER_TO_CODE[ch];
      if (!code) continue;

      let partial = "";
      txProgressEl.textContent = `正在發報 [${ch}] (${code}) · ${idx + 1}/${clean.length}`;

      for (let s = 0; s < code.length; s++) {
        if (token !== playbackCancelToken) return;
        const sym = code[s];
        partial += sym;
        illuminateCode(partial, true);
        updateOled(partial, `TX: ${clean.slice(0, idx + 1)}`);
        brassKeyEl.classList.add("pressed");
        startTone();
        await sleep(sym === "-" ? u * 3 : u);
        if (token !== playbackCancelToken) return;
        brassKeyEl.classList.remove("pressed");
        stopTone();
        await sleep(u);
      }

      await sleep(u * 2.5);
    }

    if (token === playbackCancelToken) {
      btnTxPlay.disabled = false;
      btnTxStop.disabled = true;
      txProgressEl.textContent = `發報完成：${clean}`;
    }
  }

  async function replayRecording() {
    if (recordedEvents.length < 2) {
      showToast("目前還沒有錄音記錄");
      return;
    }

    cancelAutoPlayback();
    const token = playbackCancelToken;
    const firstT = recordedEvents[0].t;
    let lastT = firstT;
    let downAt = 0;
    let replayCode = "";

    clearAllLights();
    recStatusEl.textContent = "正在聲光回放錄音...";
    updateOled("", "REPLAYING...");

    for (let i = 0; i < recordedEvents.length; i++) {
      if (token !== playbackCancelToken) return;
      const ev = recordedEvents[i];
      const wait = Math.max(0, ev.t - lastT);
      if (wait > Math.max(420, unitMs() * 3.8) && ev.type === "down" && replayCode) {
        replayCode = "";
        clearAllLights();
      }
      await sleep(wait);
      if (token !== playbackCancelToken) return;
      lastT = ev.t;

      if (ev.type === "down") {
        downAt = ev.t;
        brassKeyEl.classList.add("pressed");
        startTone();
      } else {
        brassKeyEl.classList.remove("pressed");
        stopTone();
        const dur = ev.t - downAt;
        const sym = dur >= Math.max(155, unitMs() * 2.2) ? "-" : ".";
        replayCode = replayCode.length >= 4 ? sym : replayCode + sym;
        illuminateCode(replayCode, true);
        updateOled(replayCode, "REPLAYING...");
      }
    }

    if (token === playbackCancelToken) {
      recStatusEl.textContent = `回放完成（共 ${Math.floor(recordedEvents.length / 2)} 次按鍵）`;
    }
  }

  // ---------- Quiz Mode ----------
  function nextQuizQuestion() {
    clearAllLights();
    currentCode = "";
    const next = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    quizLetter = next;
    quizTargetEl.textContent = quizLetter;
    quizFeedbackEl.textContent = "請用黃銅鍵或空白鍵敲出此字母";
    quizFeedbackEl.className = "quiz-feedback";
    updateOled("", `QUIZ TARGET: ${quizLetter}`);
  }

  function handleQuizSubmission(code, letter) {
    const expected = LETTER_TO_CODE[quizLetter];
    if (code === expected) {
      quizStreak++;
      quizStreakEl.textContent = `連勝 ${quizStreak}`;
      quizFeedbackEl.textContent = `答對了！${quizLetter} = ${expected}`;
      quizFeedbackEl.className = "quiz-feedback correct";
      updateOled(code, `CORRECT! [${quizLetter}]`);
      setTimeout(() => {
        if (currentMode === "quiz") nextQuizQuestion();
      }, 950);
    } else {
      quizStreak = 0;
      quizStreakEl.textContent = "連勝 0";
      quizFeedbackEl.textContent = `你敲的是 ${code} (${letter})，正確是 ${expected}，再試一次！`;
      quizFeedbackEl.className = "quiz-feedback wrong";
      updateOled(code, `TRY AGAIN (${quizLetter})`);
    }
  }

  // ---------- Bind Events ----------
  // Brass Key Pointer Events (works smoothly on mobile touch & desktop mouse)
  brassKeyEl.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    try {
      brassKeyEl.setPointerCapture(e.pointerId);
    } catch (_) {}
    handleKeyDown();
  });

  brassKeyEl.addEventListener("pointerup", (e) => {
    e.preventDefault();
    handleKeyUp();
  });

  brassKeyEl.addEventListener("pointercancel", () => {
    handleKeyUp();
  });

  // Keyboard shortcuts (Space = Straight Key, Z = Dit, X = Dah)
  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) handleKeyDown();
    } else if ((e.key === "z" || e.key === "Z") && !e.repeat) {
      triggerQuickSymbol(".");
    } else if ((e.key === "x" || e.key === "X") && !e.repeat) {
      triggerQuickSymbol("-");
    }
  });

  window.addEventListener("keyup", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (e.code === "Space") {
      e.preventDefault();
      handleKeyUp();
    }
  });

  btnDit.addEventListener("click", () => triggerQuickSymbol("."));
  btnDah.addEventListener("click", () => triggerQuickSymbol("-"));
  btnCommit.addEventListener("click", () => commitCurrentLetter());

  // Mute toggle
  muteToggleBtn.addEventListener("click", () => {
    isMuted = !isMuted;
    muteToggleBtn.setAttribute("aria-pressed", String(isMuted));
    muteLabelEl.textContent = isMuted ? "已靜音" : "音效開啟";
    if (isMuted) stopTone();
  });

  // Mode Tabs
  document.querySelectorAll(".mode-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      cancelAutoPlayback();
      currentMode = tab.dataset.mode;
      document.querySelectorAll(".mode-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
      });
      document.getElementById("mode-free").hidden = currentMode !== "free";
      document.getElementById("mode-tx").hidden = currentMode !== "tx";
      document.getElementById("mode-quiz").hidden = currentMode !== "quiz";

      if (currentMode === "quiz") {
        nextQuizQuestion();
      } else {
        updateOled(currentCode, decodedMessage || "READY · PRESS KEY");
      }
    });
  });

  // Tape actions
  btnClearTape.addEventListener("click", () => {
    clearGapTimers();
    currentCode = "";
    decodedMessage = "";
    clearAllLights();
    updateTapeUI();
    updateOled("", "READY · PRESS KEY");
  });

  btnCopyTape.addEventListener("click", async () => {
    const text = decodedMessage.trim();
    if (!text) {
      showToast("目前還沒有可複製的譯文");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已複製：${text}`);
    } catch (_) {
      showToast("無法存取剪貼簿");
    }
  });

  // Record & Replay
  btnRecord.addEventListener("click", () => {
    if (!isRecording) {
      cancelAutoPlayback();
      isRecording = true;
      recordedEvents = [];
      recordStartTime = performance.now();
      btnRecord.classList.add("recording");
      recLabelEl.textContent = "停止錄音";
      btnReplay.disabled = true;
      recStatusEl.textContent = "錄音中... 請按下黃銅鍵或空白鍵發報";
    } else {
      isRecording = false;
      btnRecord.classList.remove("recording");
      recLabelEl.textContent = "開始錄音記錄";
      const strokes = Math.floor(recordedEvents.length / 2);
      btnReplay.disabled = strokes === 0;
      recStatusEl.textContent =
        strokes > 0 ? `已錄製 ${strokes} 次發報按鍵，可點擊「聲光回放」。` : "未錄製到按鍵輸入。";
    }
  });

  btnReplay.addEventListener("click", () => replayRecording());

  // Text TX
  btnTxPlay.addEventListener("click", () => playTextSequence(txInputEl.value));
  btnTxStop.addEventListener("click", () => {
    cancelAutoPlayback();
    txProgressEl.textContent = "已停止發報";
  });

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      txInputEl.value = chip.dataset.text;
      playTextSequence(txInputEl.value);
    });
  });

  // Quiz controls
  btnQuizHint.addEventListener("click", () => playSingleLetter(quizLetter));
  btnQuizNext.addEventListener("click", () => nextQuizQuestion());

  // Sliders & Tone selector
  sliderFreq.addEventListener("input", () => {
    frequency = Number(sliderFreq.value);
    valFreq.textContent = `${frequency} Hz`;
  });

  sliderWpm.addEventListener("input", () => {
    wpm = Number(sliderWpm.value);
    valWpm.textContent = `${wpm} WPM`;
    meterWpmLabelEl.textContent = `${wpm} WPM`;
  });

  sliderVol.addEventListener("input", () => {
    volume = Number(sliderVol.value) / 100;
    valVol.textContent = `${sliderVol.value}%`;
  });

  document.querySelectorAll(".tone-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      waveformMode = btn.dataset.wave;
      document.querySelectorAll(".tone-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  // ---------- Initialize ----------
  buildSignalMeter();
  buildSpeakerGrille();
  buildPcbTree();
  // Startup showcase glow matching the OLED readout: INPUT: .- [A]
  illuminateCode(".-", true);
  updateOled(".-", "MODEL MCT-P100 READY");
})();
