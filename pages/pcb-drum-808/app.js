(() => {
  "use strict";

  /* ------------------------------------------------------------------
   * Constants & Track Definitions
   * ------------------------------------------------------------------ */
  const TRACKS = [
    { id: "bd", code: "BD", nameZh: "808 低音大鼓", defaultMuted: false },
    { id: "sd", code: "SD", nameZh: "808 軍鼓小鼓", defaultMuted: false },
    { id: "ch", code: "CH", nameZh: "閉合腳踏鈸", defaultMuted: false },
    { id: "cp", code: "CP", nameZh: "復古拍手聲", defaultMuted: false },
  ];

  const STEPS = 16;
  const CHALLENGE_STEPS = 8;
  const STORAGE_KEY = "pcb808_challenge_stats_v1";

  const PRESETS = [
    {
      id: "four-on-floor",
      title: "Four-on-the-Floor",
      subtitle: "電子舞曲四拍",
      bpm: 124,
      swing: 0,
      pattern: {
        bd: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        ch: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
        cp: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      },
      lessonDesc:
        "大鼓精準踩在每一拍正拍（第 1、5、9、13 步），創造穩定推進的舞池能量；小鼓與拍手重疊落在第 2、4 拍反拍（5、13 步），閉合鈸落在每拍正中間的後半拍（3、7、11、15 步），形成 House / Techno 最經典的彈跳推進感。",
      lessonTip:
        "💡 動手實驗：播放時試著把 LPF 濾波器慢慢拉低至 800 Hz 再拉回全開，就能做出 DJ 經典的「濾波掃頻」過門！",
    },
    {
      id: "boom-bap",
      title: "Boom Bap",
      subtitle: "經典 Hip-Hop",
      bpm: 92,
      swing: 24,
      pattern: {
        bd: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        ch: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
        cp: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      },
      lessonDesc:
        "「Boom」是沉重的 808 大鼓，「Bap」是響亮俐落的小鼓！大鼓刻意錯開正拍，在第 8 步與第 11 步切分回拉，搭配 24% 的 Swing 搖擺延遲，讓整個節奏出現令人點頭的街頭慵懶律動。",
      lessonTip:
        "💡 動手實驗：試著把 SWING 從 0% 推到 30%，注意聽第 16 步腳踏鈸如何產生「微拖拍」的人性化搖擺！",
    },
    {
      id: "funk-break",
      title: "Funk Break",
      subtitle: "放克切分音",
      bpm: 108,
      swing: 16,
      pattern: {
        bd: [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0],
        ch: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0],
        cp: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
      },
      lessonDesc:
        "放克的靈魂在於『一拍重音（On the One）』與大量的十六分音符鬼音（Ghost Notes）。除了第 5、13 步的主要小鼓外，第 8、10 步的小鼓切分與緊密的三連式鈸聲交織，讓低頻與中頻彼此對話。",
      lessonTip:
        "💡 動手實驗：點擊左側 CH 旁的「M」靜音鈕暫時關掉腳踏鈸，你會立刻聽見大鼓與小鼓之間精妙的切分對話！",
    },
    {
      id: "synthwave-808",
      title: "Synthwave 808",
      subtitle: "80 年代復古合成",
      bpm: 114,
      swing: 6,
      pattern: {
        bd: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        ch: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
        cp: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      },
      lessonDesc:
        "致敬 1980 年代霓虹公路電影！第 1、7、9 步的大鼓搭配第 5、13 步堆疊的『小鼓＋拍手』巨型反拍，再加上帶有推進感的跳動十六分鈸聲，重現經典 Roland TR-808 搭配類比合成器的復古氛圍。",
      lessonTip:
        "💡 動手實驗：將 LPF 稍微調低至 7–9 kHz，會瞬間帶來 80 年代卡帶磁帶的溫暖低保真聽感！",
    },
  ];

  const CHALLENGES = [
    {
      level: 1,
      badge: "LEVEL 1 · 入門",
      title: "基礎四拍脈動",
      bpm: 104,
      hint: "提示：只有 BD（大鼓）與 CH（腳踏鈸）兩條軌道。大鼓落在奇數拍正拍（1、5），腳踏鈸落在奇數步！",
      target: {
        bd: [1, 0, 0, 0, 1, 0, 0, 0],
        sd: [0, 0, 0, 0, 0, 0, 0, 0],
        ch: [1, 0, 1, 0, 1, 0, 1, 0],
        cp: [0, 0, 0, 0, 0, 0, 0, 0],
      },
    },
    {
      level: 2,
      badge: "LEVEL 2 · 基礎",
      title: "搖滾標準重拍",
      bpm: 108,
      hint: "提示：BD、SD、CH 三軌協作。聽清楚大鼓（BD）在第 1 步，小鼓（SD）在第 5 步反拍！",
      target: {
        bd: [1, 0, 0, 0, 0, 0, 1, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 0],
        ch: [1, 0, 1, 0, 1, 0, 1, 0],
        cp: [0, 0, 0, 0, 0, 0, 0, 0],
      },
    },
    {
      level: 3,
      badge: "LEVEL 3 · 進階",
      title: "街頭拍手切分",
      bpm: 102,
      hint: "提示：加入了清脆的 CP（拍手）與小鼓重疊在第 5 步，注意最後第 8 步的額外小細節！",
      target: {
        bd: [1, 0, 0, 1, 0, 0, 0, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 0],
        ch: [1, 0, 1, 0, 1, 0, 1, 0],
        cp: [0, 0, 0, 0, 1, 0, 0, 1],
      },
    },
    {
      level: 4,
      badge: "LEVEL 4 · 挑戰",
      title: "808 迪斯可彈跳",
      bpm: 116,
      hint: "提示：每拍都有大鼓（1、5），但腳踏鈸藏在正拍之後的後半拍（3、7），加上拍手雙連擊！",
      target: {
        bd: [1, 0, 0, 0, 1, 0, 0, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 0],
        ch: [0, 0, 1, 0, 0, 0, 1, 1],
        cp: [0, 0, 0, 0, 1, 0, 1, 0],
      },
    },
    {
      level: 5,
      badge: "LEVEL 5 · 大師",
      title: "放克切分試煉",
      bpm: 106,
      hint: "提示：四軌全開！仔細分辨第 3 步的大鼓切分、第 8 步的小鼓鬼音與雙連拍手。",
      target: {
        bd: [1, 0, 1, 0, 0, 0, 0, 0],
        sd: [0, 0, 0, 0, 1, 0, 0, 1],
        ch: [1, 1, 0, 1, 1, 0, 1, 0],
        cp: [0, 0, 0, 0, 1, 0, 0, 0],
      },
    },
  ];

  /* ------------------------------------------------------------------
   * State
   * ------------------------------------------------------------------ */
  const state = {
    grid: {
      bd: new Array(STEPS).fill(0),
      sd: new Array(STEPS).fill(0),
      ch: new Array(STEPS).fill(0),
      cp: new Array(STEPS).fill(0),
    },
    mutedTracks: {
      bd: false,
      sd: false,
      ch: false,
      cp: false,
    },
    isPlaying: false,
    bpm: 118,
    swing: 0,
    filterNorm: 96,
    volume: 0.82,
    isMuted: false,
    activeTab: "presets", // "presets" | "challenge"
    selectedPresetId: "four-on-floor",

    // Scheduler
    currentStep: 0,
    nextNoteTime: 0,
    timerId: null,
    visualQueue: [],
    lastDrawnStep: -1,

    // Paint drag state
    isPointerPainting: false,
    paintTargetValue: 1,

    // Challenge state
    challengeIndex: 0,
    customChallenge: null,
    isListeningChallenge: false,
    challengeTimers: [],
    challengeSolvedCurrent: false,
    streak: 0,
    bestScore: 0,
  };

  /* ------------------------------------------------------------------
   * DOM References (all verified against index.html)
   * ------------------------------------------------------------------ */
  const dom = {
    muteBtn: document.getElementById("muteBtn"),
    muteLabel: document.getElementById("muteLabel"),
    stepDisplay: document.getElementById("stepDisplay"),
    bpmReadout: document.getElementById("bpmReadout"),
    scopeCanvas: document.getElementById("scopeCanvas"),
    vuMeter: document.getElementById("vuMeter"),

    playBtn: document.getElementById("playBtn"),
    playLed: document.getElementById("playLed"),
    playBtnText: document.getElementById("playBtnText"),
    clearBtn: document.getElementById("clearBtn"),
    randomBtn: document.getElementById("randomBtn"),

    bpmSlider: document.getElementById("bpmSlider"),
    bpmValue: document.getElementById("bpmValue"),
    swingSlider: document.getElementById("swingSlider"),
    swingValue: document.getElementById("swingValue"),
    filterSlider: document.getElementById("filterSlider"),
    filterValue: document.getElementById("filterValue"),
    volumeSlider: document.getElementById("volumeSlider"),
    volumeValue: document.getElementById("volumeValue"),

    challengeGridBanner: document.getElementById("challengeGridBanner"),
    sequencerMatrix: document.getElementById("sequencerMatrix"),
    playheadSteps: document.getElementById("playheadSteps"),
    trackRows: document.getElementById("trackRows"),

    tabBtnPresets: document.getElementById("tabBtnPresets"),
    tabBtnChallenge: document.getElementById("tabBtnChallenge"),
    panelPresets: document.getElementById("panelPresets"),
    panelChallenge: document.getElementById("panelChallenge"),

    presetGrid: document.getElementById("presetGrid"),
    presetLessonBox: document.getElementById("presetLessonBox"),
    lessonTitle: document.getElementById("lessonTitle"),
    lessonDesc: document.getElementById("lessonDesc"),
    lessonTip: document.getElementById("lessonTip"),

    challengeLevelText: document.getElementById("challengeLevelText"),
    challengeStreakText: document.getElementById("challengeStreakText"),
    challengeBestText: document.getElementById("challengeBestText"),
    challengeBadge: document.getElementById("challengeBadge"),
    challengeTitle: document.getElementById("challengeTitle"),
    challengeHint: document.getElementById("challengeHint"),
    challengeListenLeds: document.getElementById("challengeListenLeds"),
    challengeListenBtn: document.getElementById("challengeListenBtn"),
    challengeCheckBtn: document.getElementById("challengeCheckBtn"),
    challengeRevealBtn: document.getElementById("challengeRevealBtn"),
    challengeNextBtn: document.getElementById("challengeNextBtn"),
    challengeRandomBtn: document.getElementById("challengeRandomBtn"),
    challengeFeedback: document.getElementById("challengeFeedback"),
  };

  // Cached grid elements for ultra-fast rendering
  const stepElements = { bd: [], sd: [], ch: [], cp: [] };
  const trackPadElements = {};
  const trackRowElements = {};
  const playheadElements = [];
  const vuSegments = [];
  const challengeLedElements = [];

  /* ------------------------------------------------------------------
   * Storage Helpers (Safe try/catch)
   * ------------------------------------------------------------------ */
  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.bestScore === "number") state.bestScore = parsed.bestScore;
      if (typeof parsed.streak === "number") state.streak = parsed.streak;
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          bestScore: state.bestScore,
          streak: state.streak,
        })
      );
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  /* ------------------------------------------------------------------
   * Web Audio API TR-808 Synthesizer Engine
   * ------------------------------------------------------------------ */
  let audioCtx = null;
  let masterFilter = null;
  let masterCompressor = null;
  let masterGain = null;
  let analyser = null;
  let noiseBuffer = null;

  function normToFilterFreq(norm) {
    // Logarithmic curve from 300 Hz to 18000 Hz
    const min = Math.log(300);
    const max = Math.log(18000);
    return Math.exp(min + (norm / 100) * (max - min));
  }

  function formatFreq(hz) {
    if (hz >= 1000) return `${(hz / 1000).toFixed(1)} kHz`;
    return `${Math.round(hz)} Hz`;
  }

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();

      masterFilter = audioCtx.createBiquadFilter();
      masterFilter.type = "lowpass";
      masterFilter.frequency.value = normToFilterFreq(state.filterNorm);
      masterFilter.Q.value = 1.1;

      masterCompressor = audioCtx.createDynamicsCompressor();
      masterCompressor.threshold.value = -10;
      masterCompressor.knee.value = 12;
      masterCompressor.ratio.value = 4;
      masterCompressor.attack.value = 0.003;
      masterCompressor.release.value = 0.14;

      masterGain = audioCtx.createGain();
      masterGain.gain.value = state.isMuted ? 0 : state.volume;

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;

      masterFilter.connect(masterCompressor);
      masterCompressor.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(audioCtx.destination);

      // Generate reusable 1-second white noise buffer
      const length = audioCtx.sampleRate;
      noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function updateMasterGain() {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    const target = state.isMuted ? 0 : state.volume;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(target, now, 0.012);
  }

  function updateMasterFilter() {
    const hz = normToFilterFreq(state.filterNorm);
    dom.filterValue.textContent = formatFreq(hz);
    if (!audioCtx || !masterFilter) return;
    const now = audioCtx.currentTime;
    masterFilter.frequency.cancelScheduledValues(now);
    masterFilter.frequency.setTargetAtTime(hz, now, 0.015);
  }

  // 1. TR-808 Bass Drum (BD)
  function synthBD(time) {
    const ctx = ensureAudio();

    // Main sub-bass sine oscillator
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.42);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(1.05, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);

    osc.connect(gain);
    gain.connect(masterFilter);
    osc.start(time);
    osc.stop(time + 0.52);

    // Subtle punchy beater click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = "triangle";
    clickOsc.frequency.setValueAtTime(1100, time);
    clickOsc.frequency.exponentialRampToValueAtTime(120, time + 0.012);

    clickGain.gain.setValueAtTime(0.0001, time);
    clickGain.gain.linearRampToValueAtTime(0.26, time + 0.0015);
    clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.016);

    clickOsc.connect(clickGain);
    clickGain.connect(masterFilter);
    clickOsc.start(time);
    clickOsc.stop(time + 0.02);
  }

  // 2. TR-808 Snare Drum (SD)
  function synthSD(time) {
    const ctx = ensureAudio();

    // Dual tonal body
    const body1 = ctx.createOscillator();
    const body2 = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body1.type = "triangle";
    body2.type = "sine";
    body1.frequency.setValueAtTime(215, time);
    body1.frequency.exponentialRampToValueAtTime(145, time + 0.06);
    body2.frequency.setValueAtTime(340, time);
    body2.frequency.exponentialRampToValueAtTime(230, time + 0.05);

    bodyGain.gain.setValueAtTime(0.0001, time);
    bodyGain.gain.linearRampToValueAtTime(0.55, time + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    body1.connect(bodyGain);
    body2.connect(bodyGain);
    bodyGain.connect(masterFilter);
    body1.start(time);
    body2.start(time);
    body1.stop(time + 0.16);
    body2.stop(time + 0.16);

    // Filtered snare wire snap
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1350, time);

    const bp = ctx.createBiquadFilter();
    bp.type = "peaking";
    bp.frequency.setValueAtTime(2800, time);
    bp.gain.setValueAtTime(5, time);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, time);
    noiseGain.gain.linearRampToValueAtTime(0.68, time + 0.002);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.21);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(masterFilter);
    noise.start(time);
    noise.stop(time + 0.23);
  }

  // 3. TR-808 Closed Hi-Hat (CH)
  function synthCH(time) {
    const ctx = ensureAudio();
    const partials = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];

    const metalBus = ctx.createGain();
    metalBus.gain.value = 0.22;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(9800, time);
    bp.Q.setValueAtTime(1.4, time);

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(7200, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.65, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.058);

    partials.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, time);
      osc.connect(metalBus);
      osc.start(time);
      osc.stop(time + 0.07);
    });

    // Add airy crisp noise sheen
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.35;
    noise.connect(nGain);
    nGain.connect(metalBus);
    noise.start(time);
    noise.stop(time + 0.07);

    metalBus.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(masterFilter);
  }

  // 4. TR-808 Hand Clap (CP) — multi-tap resonant envelope
  function synthCP(time) {
    const ctx = ensureAudio();

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(700, time);

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1250, time);
    bp.Q.setValueAtTime(2.3, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);

    // 3 rapid micro-claps + resonant tail
    const taps = [0, 0.011, 0.022];
    taps.forEach((offset) => {
      env.gain.setValueAtTime(0.0001, time + offset);
      env.gain.linearRampToValueAtTime(0.85, time + offset + 0.0015);
      env.gain.exponentialRampToValueAtTime(0.05, time + offset + 0.0095);
    });

    env.gain.setValueAtTime(0.0001, time + 0.033);
    env.gain.linearRampToValueAtTime(0.9, time + 0.035);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.24);

    noise.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(masterFilter);

    noise.start(time);
    noise.stop(time + 0.26);
  }

  function triggerDrum(trackId, time) {
    if (trackId === "bd") synthBD(time);
    else if (trackId === "sd") synthSD(time);
    else if (trackId === "ch") synthCH(time);
    else if (trackId === "cp") synthCP(time);
  }

  function playUiChime(isWin) {
    const ctx = ensureAudio();
    const now = ctx.currentTime + 0.02;
    const notes = isWin ? [523.25, 659.25, 783.99, 1046.5] : [260, 210];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isWin ? "triangle" : "sawtooth";
      osc.frequency.setValueAtTime(freq, now + i * 0.085);
      gain.gain.setValueAtTime(0.0001, now + i * 0.085);
      gain.gain.linearRampToValueAtTime(0.16, now + i * 0.085 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.16);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.18);
    });
  }

  /* ------------------------------------------------------------------
   * Tight Lookahead Sequencer Scheduler
   * ------------------------------------------------------------------ */
  const LOOKAHEAD_MS = 25;
  const SCHEDULE_AHEAD_SEC = 0.11;

  function getActiveStepCount() {
    return state.activeTab === "challenge" ? CHALLENGE_STEPS : STEPS;
  }

  function scheduleStep(stepIndex, time) {
    // Queue visual playhead event
    state.visualQueue.push({ step: stepIndex, time });

    TRACKS.forEach((track) => {
      if (state.mutedTracks[track.id]) return;
      if (state.grid[track.id][stepIndex]) {
        triggerDrum(track.id, time);
      }
    });
  }

  function advanceNote() {
    const secondsPer16th = 60.0 / state.bpm / 4.0;
    const swingFactor = (state.swing / 100) * 0.66; // up to ~26% delay on off-16ths
    const isEven = state.currentStep % 2 === 0;
    const stepDuration = isEven
      ? secondsPer16th * (1 + swingFactor)
      : secondsPer16th * (1 - swingFactor);

    state.nextNoteTime += stepDuration;
    const totalSteps = getActiveStepCount();
    state.currentStep = (state.currentStep + 1) % totalSteps;
  }

  function schedulerTick() {
    if (!audioCtx || !state.isPlaying) return;
    while (state.nextNoteTime < audioCtx.currentTime + SCHEDULE_AHEAD_SEC) {
      scheduleStep(state.currentStep, state.nextNoteTime);
      advanceNote();
    }
  }

  function startPlayback() {
    stopChallengeListen();
    const ctx = ensureAudio();
    if (state.isPlaying) return;

    state.isPlaying = true;
    state.currentStep = 0;
    state.visualQueue = [];
    state.nextNoteTime = ctx.currentTime + 0.05;
    state.timerId = window.setInterval(schedulerTick, LOOKAHEAD_MS);

    dom.playBtn.classList.add("is-playing");
    dom.playBtnText.textContent = "停止";
  }

  function stopPlayback() {
    state.isPlaying = false;
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.visualQueue = [];
    clearPlayheadHighlight();
    dom.stepDisplay.textContent = "--";
    dom.playBtn.classList.remove("is-playing");
    dom.playBtnText.textContent = "播放";
  }

  function togglePlayback() {
    if (state.isPlaying) stopPlayback();
    else startPlayback();
  }

  /* ------------------------------------------------------------------
   * Visual Playhead, Oscilloscope & VU LED Loop
   * ------------------------------------------------------------------ */
  function clearPlayheadHighlight() {
    if (state.lastDrawnStep >= 0) {
      const prev = state.lastDrawnStep;
      if (playheadElements[prev]) playheadElements[prev].classList.remove("is-current");
      TRACKS.forEach((t) => {
        if (stepElements[t.id][prev]) stepElements[t.id][prev].classList.remove("is-playhead");
      });
      state.lastDrawnStep = -1;
    }
  }

  function highlightPlayheadStep(step) {
    clearPlayheadHighlight();
    if (playheadElements[step]) playheadElements[step].classList.add("is-current");

    TRACKS.forEach((t) => {
      const cell = stepElements[t.id][step];
      if (cell) cell.classList.add("is-playhead");
      if (!state.mutedTracks[t.id] && state.grid[t.id][step]) {
        flashTrackPad(t.id);
      }
    });

    dom.stepDisplay.textContent = String(step + 1).padStart(2, "0");
    state.lastDrawnStep = step;
  }

  function flashTrackPad(trackId) {
    const pad = trackPadElements[trackId];
    if (!pad) return;
    pad.classList.add("is-triggered");
    clearTimeout(pad._flashTimer);
    pad._flashTimer = setTimeout(() => pad.classList.remove("is-triggered"), 110);
  }

  const scopeCtx = dom.scopeCanvas.getContext("2d");
  const scopeData = new Uint8Array(128);

  function renderVisualFrame() {
    // 1. Sync playhead to AudioContext clock
    if (state.isPlaying && audioCtx) {
      const now = audioCtx.currentTime;
      let latestStep = -1;
      while (state.visualQueue.length && state.visualQueue[0].time <= now + 0.015) {
        latestStep = state.visualQueue.shift().step;
      }
      if (latestStep !== -1 && latestStep !== state.lastDrawnStep) {
        highlightPlayheadStep(latestStep);
      }
    }

    // 2. Render Oscilloscope & VU Meter
    const w = dom.scopeCanvas.width;
    const h = dom.scopeCanvas.height;
    scopeCtx.clearRect(0, 0, w, h);

    // Subtle scope center grid line
    scopeCtx.strokeStyle = "rgba(232, 196, 104, 0.16)";
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, h / 2);
    scopeCtx.lineTo(w, h / 2);
    scopeCtx.stroke();

    let rms = 0;
    if (analyser && !state.isMuted) {
      analyser.getByteTimeDomainData(scopeData);
      scopeCtx.strokeStyle = "#f6dc93";
      scopeCtx.shadowColor = "rgba(246, 220, 147, 0.7)";
      scopeCtx.shadowBlur = 5;
      scopeCtx.lineWidth = 1.6;
      scopeCtx.beginPath();

      const slice = w / scopeData.length;
      let sumSq = 0;
      for (let i = 0; i < scopeData.length; i++) {
        const norm = (scopeData[i] - 128) / 128;
        sumSq += norm * norm;
        const x = i * slice;
        const y = h / 2 + norm * (h * 0.44);
        if (i === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
      }
      scopeCtx.stroke();
      scopeCtx.shadowBlur = 0;
      rms = Math.sqrt(sumSq / scopeData.length);
    } else {
      scopeCtx.strokeStyle = "rgba(246, 220, 147, 0.35)";
      scopeCtx.lineWidth = 1.3;
      scopeCtx.beginPath();
      scopeCtx.moveTo(0, h / 2);
      scopeCtx.lineTo(w, h / 2);
      scopeCtx.stroke();
    }

    // Update 10-segment VU LED bar
    const litCount = Math.min(vuSegments.length, Math.round(rms * 28));
    for (let i = 0; i < vuSegments.length; i++) {
      const seg = vuSegments[i];
      seg.classList.remove("lit-green", "lit-amber", "lit-red");
      if (i < litCount) {
        if (i >= 8) seg.classList.add("lit-red");
        else if (i >= 6) seg.classList.add("lit-amber");
        else seg.classList.add("lit-green");
      }
    }

    requestAnimationFrame(renderVisualFrame);
  }

  /* ------------------------------------------------------------------
   * Build PCB Sequencer Matrix & UI
   * ------------------------------------------------------------------ */
  function getStepGroup(stepIndex) {
    if (stepIndex < 4) return "red";
    if (stepIndex < 8) return "orange";
    if (stepIndex < 12) return "amber";
    return "white";
  }

  function buildVuMeter() {
    dom.vuMeter.innerHTML = "";
    for (let i = 0; i < 10; i++) {
      const seg = document.createElement("span");
      seg.className = "vu-seg";
      dom.vuMeter.appendChild(seg);
      vuSegments.push(seg);
    }
  }

  function buildSequencerDOM() {
    // 1. Playhead row
    dom.playheadSteps.innerHTML = "";
    for (let s = 0; s < STEPS; s++) {
      const cell = document.createElement("div");
      cell.className = "playhead-cell" + (s % 4 === 0 ? " is-downbeat" : "");
      cell.innerHTML = `<span class="playhead-led"></span><span class="playhead-num">${s + 1}</span>`;
      dom.playheadSteps.appendChild(cell);
      playheadElements.push(cell);
    }

    // 2. Track rows
    dom.trackRows.innerHTML = "";
    TRACKS.forEach((track) => {
      const row = document.createElement("div");
      row.className = "seq-row";
      row.setAttribute("role", "row");
      trackRowElements[track.id] = row;

      // Track Audition Pad + Mute Button
      const ctrl = document.createElement("div");
      ctrl.className = "track-control";

      const pad = document.createElement("button");
      pad.type = "button";
      pad.className = "track-pad";
      pad.setAttribute("aria-label", `試聽 ${track.code} ${track.nameZh}`);
      pad.innerHTML = `
        <span class="track-info">
          <span class="track-code">${track.code}</span>
          <span class="track-zh">${track.nameZh}</span>
        </span>
        <span class="track-trig-led" aria-hidden="true"></span>
      `;
      pad.addEventListener("pointerdown", () => {
        const ctx = ensureAudio();
        triggerDrum(track.id, ctx.currentTime);
        flashTrackPad(track.id);
      });
      trackPadElements[track.id] = pad;

      const muteTrackBtn = document.createElement("button");
      muteTrackBtn.type = "button";
      muteTrackBtn.className = "track-mute-btn";
      muteTrackBtn.textContent = "M";
      muteTrackBtn.title = `靜音 ${track.code}`;
      muteTrackBtn.setAttribute("aria-pressed", "false");
      muteTrackBtn.addEventListener("click", () => {
        state.mutedTracks[track.id] = !state.mutedTracks[track.id];
        muteTrackBtn.classList.toggle("is-muted", state.mutedTracks[track.id]);
        muteTrackBtn.setAttribute("aria-pressed", String(state.mutedTracks[track.id]));
        row.classList.toggle("is-row-muted", state.mutedTracks[track.id]);
      });

      ctrl.appendChild(pad);
      ctrl.appendChild(muteTrackBtn);
      row.appendChild(ctrl);

      // 16 Step Pads
      const stepsWrap = document.createElement("div");
      stepsWrap.className = "steps-row";

      for (let s = 0; s < STEPS; s++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "step-cell";
        btn.dataset.track = track.id;
        btn.dataset.step = String(s);
        btn.dataset.group = getStepGroup(s);
        btn.setAttribute("aria-label", `${track.code} 第 ${s + 1} 步`);
        btn.setAttribute("aria-pressed", "false");
        btn.innerHTML = `<span class="step-led"></span><span class="step-key-bar"></span>`;

        btn.addEventListener("pointerdown", (e) => {
          if (state.activeTab === "challenge" && s >= CHALLENGE_STEPS) return;
          e.preventDefault();
          ensureAudio();
          clearChallengeCellMarks();

          const nextVal = state.grid[track.id][s] ? 0 : 1;
          state.isPointerPainting = true;
          state.paintTargetValue = nextVal;
          setStep(track.id, s, nextVal, true);
        });

        btn.addEventListener("pointerenter", () => {
          if (!state.isPointerPainting) return;
          if (state.activeTab === "challenge" && s >= CHALLENGE_STEPS) return;
          if (state.grid[track.id][s] !== state.paintTargetValue) {
            setStep(track.id, s, state.paintTargetValue, false);
          }
        });

        stepsWrap.appendChild(btn);
        stepElements[track.id].push(btn);
      }

      row.appendChild(stepsWrap);
      dom.trackRows.appendChild(row);
    });

    window.addEventListener("pointerup", () => {
      state.isPointerPainting = false;
    });
    window.addEventListener("pointercancel", () => {
      state.isPointerPainting = false;
    });
  }

  function setStep(trackId, stepIndex, val, auditionOnEnable) {
    state.grid[trackId][stepIndex] = val ? 1 : 0;
    const cell = stepElements[trackId][stepIndex];
    if (cell) {
      cell.classList.toggle("is-on", Boolean(val));
      cell.setAttribute("aria-pressed", String(Boolean(val)));
    }
    if (val && auditionOnEnable && !state.isPlaying) {
      const ctx = ensureAudio();
      triggerDrum(trackId, ctx.currentTime);
      flashTrackPad(trackId);
    }
  }

  function renderGridFromState() {
    TRACKS.forEach((t) => {
      for (let s = 0; s < STEPS; s++) {
        const isOn = Boolean(state.grid[t.id][s]);
        const cell = stepElements[t.id][s];
        cell.classList.toggle("is-on", isOn);
        cell.setAttribute("aria-pressed", String(isOn));
      }
    });
  }

  function clearGrid() {
    clearChallengeCellMarks();
    TRACKS.forEach((t) => {
      state.grid[t.id].fill(0);
    });
    renderGridFromState();
  }

  function randomizeGrid() {
    clearChallengeCellMarks();
    const limit = getActiveStepCount();
    TRACKS.forEach((t) => state.grid[t.id].fill(0));

    for (let s = 0; s < limit; s++) {
      // Musical probability distribution so random beats actually groove!
      if (s === 0) {
        state.grid.bd[s] = 1;
      } else if (s % 4 === 0) {
        state.grid.bd[s] = Math.random() < 0.55 ? 1 : 0;
      } else if (s % 2 === 0) {
        state.grid.bd[s] = Math.random() < 0.28 ? 1 : 0;
      } else {
        state.grid.bd[s] = Math.random() < 0.14 ? 1 : 0;
      }

      if (s === 4 || s === 12) {
        state.grid.sd[s] = 1;
        state.grid.cp[s] = Math.random() < 0.65 ? 1 : 0;
      } else {
        state.grid.sd[s] = Math.random() < 0.1 ? 1 : 0;
        state.grid.cp[s] = Math.random() < 0.12 ? 1 : 0;
      }

      state.grid.ch[s] = s % 2 === 0 ? (Math.random() < 0.78 ? 1 : 0) : Math.random() < 0.34 ? 1 : 0;
    }

    renderGridFromState();
  }

  function applyBpm(val) {
    state.bpm = Math.max(70, Math.min(160, Number(val) || 118));
    dom.bpmSlider.value = String(state.bpm);
    dom.bpmValue.textContent = `${state.bpm} BPM`;
    dom.bpmReadout.textContent = String(state.bpm);
  }

  function applySwing(val) {
    state.swing = Math.max(0, Math.min(40, Number(val) || 0));
    dom.swingSlider.value = String(state.swing);
    dom.swingValue.textContent = `${state.swing}%`;
  }

  /* ------------------------------------------------------------------
   * Classic Presets Panel
   * ------------------------------------------------------------------ */
  function buildPresetCards() {
    dom.presetGrid.innerHTML = "";
    PRESETS.forEach((preset) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "preset-card";
      card.dataset.presetId = preset.id;
      card.innerHTML = `
        <div class="preset-meta">
          <span>${preset.bpm} BPM</span>
          <span>SWING ${preset.swing}%</span>
        </div>
        <div class="preset-name">${preset.title}</div>
        <div class="preset-sub">${preset.subtitle}</div>
      `;
      card.addEventListener("click", () => {
        loadPreset(preset.id, true);
      });
      dom.presetGrid.appendChild(card);
    });
  }

  function loadPreset(presetId, autoPlay) {
    const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
    state.selectedPresetId = preset.id;

    TRACKS.forEach((t) => {
      state.grid[t.id] = preset.pattern[t.id].slice();
    });
    renderGridFromState();
    applyBpm(preset.bpm);
    applySwing(preset.swing);

    // Highlight active card & update lesson explanation
    Array.from(dom.presetGrid.children).forEach((el) => {
      el.classList.toggle("is-selected", el.dataset.presetId === preset.id);
    });
    dom.lessonTitle.textContent = `${preset.title}（${preset.subtitle}）`;
    dom.lessonDesc.textContent = preset.lessonDesc;
    dom.lessonTip.textContent = preset.lessonTip;

    if (autoPlay && !state.isPlaying) {
      startPlayback();
    }
  }

  /* ------------------------------------------------------------------
   * Beat Copy Challenge (8-Step Ear Training)
   * ------------------------------------------------------------------ */
  function buildChallengeLeds() {
    dom.challengeListenLeds.innerHTML = "";
    for (let i = 0; i < CHALLENGE_STEPS; i++) {
      const led = document.createElement("span");
      led.className = "mini-led";
      dom.challengeListenLeds.appendChild(led);
      challengeLedElements.push(led);
    }
  }

  function getCurrentChallenge() {
    return state.customChallenge || CHALLENGES[state.challengeIndex];
  }

  function updateChallengeStatsUI() {
    if (state.customChallenge) {
      dom.challengeLevelText.textContent = "隨機題";
    } else {
      dom.challengeLevelText.textContent = `第 ${state.challengeIndex + 1} 關 / ${CHALLENGES.length}`;
    }
    dom.challengeStreakText.textContent = String(state.streak);
    dom.challengeBestText.textContent = String(state.bestScore);
  }

  function clearChallengeCellMarks() {
    TRACKS.forEach((t) => {
      stepElements[t.id].forEach((cell) => {
        cell.classList.remove("is-missed", "is-correct");
      });
    });
  }

  function loadChallenge(index, customObj = null) {
    stopChallengeListen();
    if (state.isPlaying) stopPlayback();

    state.customChallenge = customObj;
    if (!customObj) {
      state.challengeIndex = ((index % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length;
    }
    state.challengeSolvedCurrent = false;

    const ch = getCurrentChallenge();
    applyBpm(ch.bpm);
    applySwing(0);
    clearGrid();

    dom.challengeBadge.textContent = ch.badge;
    dom.challengeTitle.textContent = ch.title;
    dom.challengeHint.textContent = ch.hint;
    dom.challengeFeedback.className = "challenge-feedback";
    dom.challengeFeedback.textContent =
      "按下「🎧 聆聽目標節奏」試聽 2 遍，接著在 PCB 上點亮前 1–8 步並點擊「✓ 檢查準確度」。";

    updateChallengeStatsUI();
  }

  function generateRandomChallenge() {
    const target = {
      bd: new Array(CHALLENGE_STEPS).fill(0),
      sd: new Array(CHALLENGE_STEPS).fill(0),
      ch: new Array(CHALLENGE_STEPS).fill(0),
      cp: new Array(CHALLENGE_STEPS).fill(0),
    };

    // Always anchor step 0 kick and step 4 snare for musical clarity
    target.bd[0] = 1;
    target.sd[4] = 1;
    if (Math.random() < 0.65) target.bd[Math.random() < 0.5 ? 2 : 6] = 1;
    if (Math.random() < 0.45) target.bd[3] = 1;
    if (Math.random() < 0.4) target.sd[7] = 1;
    if (Math.random() < 0.7) target.cp[4] = 1;
    if (Math.random() < 0.45) target.cp[Math.random() < 0.5 ? 6 : 7] = 1;

    for (let s = 0; s < CHALLENGE_STEPS; s++) {
      target.ch[s] = s % 2 === 0 ? (Math.random() < 0.85 ? 1 : 0) : Math.random() < 0.35 ? 1 : 0;
    }

    const activeTracks = TRACKS.filter((t) => target[t.id].some(Boolean))
      .map((t) => t.code)
      .join("、");

    loadChallenge(state.challengeIndex, {
      level: 99,
      badge: "RANDOM · 自由挑戰",
      title: "隨機 8 步鼓點聽寫",
      bpm: 100 + Math.floor(Math.random() * 20),
      hint: `提示：本題使用軌道包含 ${activeTracks}，仔細聽大鼓與反拍位置！`,
      target,
    });
  }

  function stopChallengeListen() {
    state.isListeningChallenge = false;
    state.challengeTimers.forEach((id) => clearTimeout(id));
    state.challengeTimers = [];
    challengeLedElements.forEach((el) => el.classList.remove("is-lit"));
    dom.challengeListenBtn.textContent = "🎧 聆聽目標節奏";
  }

  function listenChallengeTarget() {
    if (state.isListeningChallenge) {
      stopChallengeListen();
      return;
    }
    if (state.isPlaying) stopPlayback();

    const ctx = ensureAudio();
    const ch = getCurrentChallenge();
    state.isListeningChallenge = true;
    dom.challengeListenBtn.textContent = "⏹ 停止試聽";

    const stepDur = 60 / ch.bpm / 4;
    const loops = 2;
    const totalSteps = CHALLENGE_STEPS * loops;
    const startTime = ctx.currentTime + 0.08;

    for (let i = 0; i < totalSteps; i++) {
      const s = i % CHALLENGE_STEPS;
      const t = startTime + i * stepDur;
      TRACKS.forEach((track) => {
        if (ch.target[track.id][s]) {
          triggerDrum(track.id, t);
        }
      });

      const delayMs = Math.max(0, (t - ctx.currentTime) * 1000);
      const timerId = window.setTimeout(() => {
        challengeLedElements.forEach((el, idx) => el.classList.toggle("is-lit", idx === s));
      }, delayMs);
      state.challengeTimers.push(timerId);
    }

    const endMs = Math.max(0, (startTime + totalSteps * stepDur - ctx.currentTime) * 1000 + 80);
    const endTimer = window.setTimeout(() => {
      stopChallengeListen();
    }, endMs);
    state.challengeTimers.push(endTimer);
  }

  function checkChallengeAnswer() {
    const ch = getCurrentChallenge();
    clearChallengeCellMarks();

    let truePos = 0;
    let falsePos = 0;
    let falseNeg = 0;

    TRACKS.forEach((track) => {
      for (let s = 0; s < CHALLENGE_STEPS; s++) {
        const expected = Boolean(ch.target[track.id][s]);
        const actual = Boolean(state.grid[track.id][s]);
        const cell = stepElements[track.id][s];

        if (expected && actual) {
          truePos++;
          cell.classList.add("is-correct");
        } else if (!expected && actual) {
          falsePos++;
          cell.classList.add("is-missed");
        } else if (expected && !actual) {
          falseNeg++;
          cell.classList.add("is-missed");
        }
      }
    });

    const totalTargetHits = truePos + falseNeg;
    const union = truePos + falsePos + falseNeg;
    const accuracy = union === 0 ? 100 : Math.round((truePos / union) * 100);

    if (falsePos === 0 && falseNeg === 0) {
      if (!state.challengeSolvedCurrent) {
        state.challengeSolvedCurrent = true;
        state.streak += 1;
        const gained = 100 + state.streak * 20;
        if (gained > state.bestScore) state.bestScore = gained;
        else state.bestScore += 100;
        saveStats();
        updateChallengeStatsUI();
      }
      playUiChime(true);
      dom.challengeFeedback.className = "challenge-feedback is-success";
      dom.challengeFeedback.innerHTML = `🎉 <strong>100% 完美命中！</strong>全部 ${totalTargetHits} 個鼓點完全一致！目前連勝 <strong>${state.streak}</strong> 題，點「➜ 下一關」繼續挑戰！`;
    } else {
      state.streak = 0;
      saveStats();
      updateChallengeStatsUI();
      playUiChime(false);
      dom.challengeFeedback.className = "challenge-feedback is-warn";
      dom.challengeFeedback.innerHTML = `準確度 <strong>${accuracy}%</strong>（命中 ${truePos} 個、漏掉 ${falseNeg} 個、多點 ${falsePos} 個）。紅虛線標記處與目標不同，再聽一次微調看看！`;
    }
  }

  function revealChallengeAnswer() {
    const ch = getCurrentChallenge();
    clearChallengeCellMarks();
    TRACKS.forEach((t) => {
      state.grid[t.id].fill(0);
      for (let s = 0; s < CHALLENGE_STEPS; s++) {
        state.grid[t.id][s] = ch.target[t.id][s];
      }
    });
    renderGridFromState();
    dom.challengeFeedback.className = "challenge-feedback";
    dom.challengeFeedback.textContent =
      "已顯示本題標準鼓點排列！按下「播放」可邊看 LED 邊對照節奏結構，或按「➜ 下一關」挑戰新題目。";
  }

  /* ------------------------------------------------------------------
   * Tab Switching (Presets vs Challenge)
   * ------------------------------------------------------------------ */
  function setStepLockState(lockTail) {
    for (let s = CHALLENGE_STEPS; s < STEPS; s++) {
      if (playheadElements[s]) playheadElements[s].classList.toggle("is-locked", lockTail);
      TRACKS.forEach((t) => {
        if (stepElements[t.id][s]) stepElements[t.id][s].classList.toggle("is-locked", lockTail);
      });
    }
  }

  function switchTab(tabName) {
    if (state.activeTab === tabName) return;
    state.activeTab = tabName;

    const isChallenge = tabName === "challenge";
    dom.tabBtnPresets.classList.toggle("is-active", !isChallenge);
    dom.tabBtnPresets.setAttribute("aria-selected", String(!isChallenge));
    dom.tabBtnChallenge.classList.toggle("is-active", isChallenge);
    dom.tabBtnChallenge.setAttribute("aria-selected", String(isChallenge));

    dom.panelPresets.hidden = isChallenge;
    dom.panelChallenge.hidden = !isChallenge;
    dom.challengeGridBanner.hidden = !isChallenge;

    setStepLockState(isChallenge);
    clearChallengeCellMarks();

    if (isChallenge) {
      loadChallenge(state.challengeIndex);
    } else {
      stopChallengeListen();
      loadPreset(state.selectedPresetId, false);
    }
  }

  /* ------------------------------------------------------------------
   * Event Wiring & Initialization
   * ------------------------------------------------------------------ */
  function bindEvents() {
    dom.muteBtn.addEventListener("click", () => {
      state.isMuted = !state.isMuted;
      dom.muteBtn.setAttribute("aria-pressed", String(state.isMuted));
      dom.muteLabel.textContent = state.isMuted ? "已靜音" : "音效開啟";
      updateMasterGain();
    });

    dom.playBtn.addEventListener("click", togglePlayback);

    dom.clearBtn.addEventListener("click", () => {
      clearGrid();
    });

    dom.randomBtn.addEventListener("click", () => {
      ensureAudio();
      randomizeGrid();
    });

    dom.bpmSlider.addEventListener("input", (e) => {
      applyBpm(e.target.value);
    });

    dom.swingSlider.addEventListener("input", (e) => {
      applySwing(e.target.value);
    });

    dom.filterSlider.addEventListener("input", (e) => {
      state.filterNorm = Number(e.target.value);
      updateMasterFilter();
    });

    dom.volumeSlider.addEventListener("input", (e) => {
      const pct = Number(e.target.value);
      state.volume = pct / 100;
      dom.volumeValue.textContent = `${pct}%`;
      updateMasterGain();
    });

    dom.tabBtnPresets.addEventListener("click", () => switchTab("presets"));
    dom.tabBtnChallenge.addEventListener("click", () => switchTab("challenge"));

    dom.challengeListenBtn.addEventListener("click", listenChallengeTarget);
    dom.challengeCheckBtn.addEventListener("click", checkChallengeAnswer);
    dom.challengeRevealBtn.addEventListener("click", revealChallengeAnswer);
    dom.challengeNextBtn.addEventListener("click", () => {
      loadChallenge(state.challengeIndex + 1);
    });
    dom.challengeRandomBtn.addEventListener("click", generateRandomChallenge);

    // Spacebar Play/Stop shortcut
    window.addEventListener("keydown", (e) => {
      if (e.code !== "Space") return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      togglePlayback();
    });
  }

  function init() {
    loadStats();
    buildVuMeter();
    buildSequencerDOM();
    buildPresetCards();
    buildChallengeLeds();
    bindEvents();

    updateMasterFilter();
    dom.volumeValue.textContent = `${Math.round(state.volume * 100)}%`;
    loadPreset("four-on-floor", false);
    updateChallengeStatsUI();

    requestAnimationFrame(renderVisualFrame);
  }

  init();
})();
