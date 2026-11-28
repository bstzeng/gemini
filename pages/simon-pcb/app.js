(() => {
  "use strict";

  /* ------------------------------------------------------------------
   * Pad & Mode Configuration
   * ------------------------------------------------------------------ */
  const PADS = [
    { id: 0, name: "綠", note: "G4", freq: 392.0, key: "Q" },
    { id: 1, name: "紅", note: "E4", freq: 329.63, key: "W" },
    { id: 2, name: "黃", note: "C4", freq: 261.63, key: "A" },
    { id: 3, name: "藍", note: "C5", freq: 523.25, key: "S" },
  ];

  const MODES = {
    classic: {
      badge: "CLASSIC",
      nameZh: "經典無盡模式",
      ruleShort: "依序重複（逐步加速）",
      startLabel: "START",
    },
    reverse: {
      badge: "REVERSE ⇄",
      nameZh: "倒序挑戰",
      ruleShort: "從尾到頭 ⇄ 倒序輸入",
      startLabel: "START",
    },
    turbo: {
      badge: "TURBO ⚡",
      nameZh: "極速閃電",
      ruleShort: "超快閃光・極限反應",
      startLabel: "START",
    },
    freeplay: {
      badge: "FREE PLAY",
      nameZh: "自由彈奏模式",
      ruleShort: "自由創作與錄音回放",
      startLabel: "FREE",
    },
  };

  const DEMO_MELODIES = {
    fanfare: [2, 1, 0, 3, 0, 3],
    arcade: [2, 1, 0, 1, 0, 3, 3],
    bounce: [0, 1, 2, 1, 0, 0, 3, 0],
  };

  const STORAGE_KEY = "simon_pcb_best_scores_v1";

  /* ------------------------------------------------------------------
   * State
   * ------------------------------------------------------------------ */
  const state = {
    mode: "classic", // classic | reverse | turbo | freeplay
    phase: "idle", // idle | watching | input | gameover | freeplay
    sequence: [],
    expectedIndex: 0,
    level: 0,
    totalHits: 0,
    isMuted: false,
    bestScores: {
      classic: 0,
      reverse: 0,
      turbo: 0,
    },
    newHighThisRun: false,
    history: [], // { round, mode, sequence, passed, detail }

    // Free Play Recorder
    isRecording: false,
    recordedNotes: [], // { pad, deltaMs }
    lastRecordTime: 0,
    isReplayingFreeplay: false,

    // Active timers & playback cancellation token
    timers: [],
    runToken: 0,
  };

  /* ------------------------------------------------------------------
   * DOM References (verified against index.html)
   * ------------------------------------------------------------------ */
  const dom = {
    muteBtn: document.getElementById("muteBtn"),
    muteLabel: document.getElementById("muteLabel"),
    pcbBoard: document.getElementById("pcbBoard"),
    powerLed: document.getElementById("powerLed"),
    modeSilkBadge: document.getElementById("modeSilkBadge"),
    simonSvg: document.getElementById("simonSvg"),

    pads: [
      document.getElementById("pad0"),
      document.getElementById("pad1"),
      document.getElementById("pad2"),
      document.getElementById("pad3"),
    ],
    halos: [
      document.getElementById("halo0"),
      document.getElementById("halo1"),
      document.getElementById("halo2"),
      document.getElementById("halo3"),
    ],

    levelDisplay: document.getElementById("levelDisplay"),
    bestDisplay: document.getElementById("bestDisplay"),
    startBtn: document.getElementById("startBtn"),
    statusLed: document.getElementById("statusLed"),
    startBtnText: document.getElementById("startBtnText"),
    statusBanner: document.getElementById("statusBanner"),
    progressPips: document.getElementById("progressPips"),

    modeGrid: document.getElementById("modeGrid"),
    freeplayPanel: document.getElementById("freeplayPanel"),
    recordBtn: document.getElementById("recordBtn"),
    replayBtn: document.getElementById("replayBtn"),
    clearRecBtn: document.getElementById("clearRecBtn"),
    demoFanfareBtn: document.getElementById("demoFanfareBtn"),
    demoArcadeBtn: document.getElementById("demoArcadeBtn"),
    demoBounceBtn: document.getElementById("demoBounceBtn"),
    freeplayStrip: document.getElementById("freeplayStrip"),

    tabHistory: document.getElementById("tabHistory"),
    tabGuide: document.getElementById("tabGuide"),
    panelHistory: document.getElementById("panelHistory"),
    panelGuide: document.getElementById("panelGuide"),

    modeBestStat: document.getElementById("modeBestStat"),
    totalHitsStat: document.getElementById("totalHitsStat"),
    ruleShortStat: document.getElementById("ruleShortStat"),
    historyList: document.getElementById("historyList"),
  };

  /* ------------------------------------------------------------------
   * Safe Storage
   * ------------------------------------------------------------------ */
  function loadBestScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      ["classic", "reverse", "turbo"].forEach((key) => {
        if (typeof parsed[key] === "number" && parsed[key] >= 0) {
          state.bestScores[key] = parsed[key];
        }
      });
    } catch (_) {
      // Ignore storage errors
    }
  }

  function saveBestScores() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bestScores));
    } catch (_) {
      // Ignore storage errors
    }
  }

  /* ------------------------------------------------------------------
   * Web Audio API Vintage 1978 Resonant Synth Engine
   * ------------------------------------------------------------------ */
  let audioCtx = null;
  let masterGain = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = state.isMuted ? 0 : 0.72;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function updateMuteGain() {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(state.isMuted ? 0 : 0.72, now, 0.015);
  }

  function playPadTone(padId, durationSec = 0.34) {
    const ctx = ensureAudio();
    const pad = PADS[padId];
    if (!pad) return;

    const now = ctx.currentTime;

    // Warm 1978 hybrid voice: resonant triangle + soft filtered square overtone
    const oscMain = ctx.createOscillator();
    const oscHarm = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    oscMain.type = "triangle";
    oscMain.frequency.setValueAtTime(pad.freq, now);

    oscHarm.type = "sine";
    oscHarm.frequency.setValueAtTime(pad.freq * 2, now);

    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.18;

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(2.2, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.55, now + 0.012);
    env.gain.setValueAtTime(0.46, now + Math.max(0.04, durationSec - 0.06));
    env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.04);

    oscMain.connect(filter);
    oscHarm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    oscMain.start(now);
    oscHarm.start(now);
    oscMain.stop(now + durationSec + 0.06);
    oscHarm.stop(now + durationSec + 0.06);
  }

  function playErrorBuzzer() {
    const ctx = ensureAudio();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = "sawtooth";
    osc2.type = "square";
    osc1.frequency.setValueAtTime(112, now);
    osc2.frequency.setValueAtTime(118.5, now);
    osc1.frequency.linearRampToValueAtTime(92, now + 0.55);
    osc2.frequency.linearRampToValueAtTime(96, now + 0.55);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(620, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.42, now + 0.015);
    env.gain.setValueAtTime(0.36, now + 0.44);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.6);
    osc2.stop(now + 0.6);
  }

  function playRoundSuccessChime() {
    const ctx = ensureAudio();
    const now = ctx.currentTime + 0.03;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      env.gain.setValueAtTime(0.0001, now + i * 0.075);
      env.gain.linearRampToValueAtTime(0.18, now + i * 0.075 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.14);
      osc.connect(env);
      env.connect(masterGain);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.16);
    });
  }

  function playHighScoreFanfare() {
    const ctx = ensureAudio();
    const now = ctx.currentTime + 0.05;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.26, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.001, t + (i === 3 ? 0.38 : 0.16));
      osc.connect(env);
      env.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.42);
    });
  }

  /* ------------------------------------------------------------------
   * Timers & Visual Pad Lighting
   * ------------------------------------------------------------------ */
  function clearAllTimers() {
    state.timers.forEach((id) => clearTimeout(id));
    state.timers = [];
  }

  function schedule(fn, delayMs) {
    const id = window.setTimeout(fn, delayMs);
    state.timers.push(id);
    return id;
  }

  function lightPad(padId, durationMs = 300, playSound = true) {
    const padEl = dom.pads[padId];
    const haloEl = dom.halos[padId];
    if (!padEl || !haloEl) return;

    padEl.classList.add("is-lit");
    haloEl.classList.add("is-lit");

    if (playSound) {
      playPadTone(padId, Math.max(0.16, durationMs / 1000));
    }

    clearTimeout(padEl._offTimer);
    padEl._offTimer = window.setTimeout(() => {
      padEl.classList.remove("is-lit");
      haloEl.classList.remove("is-lit");
    }, durationMs);
  }

  function clearAllPadLights() {
    dom.pads.forEach((p) => {
      clearTimeout(p._offTimer);
      p.classList.remove("is-lit");
    });
    dom.halos.forEach((h) => h.classList.remove("is-lit"));
  }

  /* ------------------------------------------------------------------
   * HUD & Display Updates
   * ------------------------------------------------------------------ */
  function format2(num) {
    return String(Math.max(0, num)).padStart(2, "0");
  }

  function setStatus(text, toneClass = "") {
    dom.statusBanner.className = "status-banner" + (toneClass ? ` ${toneClass}` : "");
    dom.statusBanner.textContent = text;

    dom.statusLed.className = "hub-led";
    if (toneClass === "is-watch") dom.statusLed.classList.add("is-watch");
    else if (toneClass === "is-input") dom.statusLed.classList.add("is-input");
    else if (toneClass === "is-error") dom.statusLed.classList.add("is-error");
    else if (state.mode === "freeplay") dom.statusLed.classList.add("is-free");
  }

  function updateReadouts() {
    const isFree = state.mode === "freeplay";
    dom.levelDisplay.textContent = isFree ? "--" : format2(state.level);
    const best = isFree ? state.recordedNotes.length : state.bestScores[state.mode] || 0;
    dom.bestDisplay.textContent = format2(best);

    dom.modeBestStat.textContent = isFree
      ? `${state.recordedNotes.length} 音符`
      : `${state.bestScores[state.mode] || 0} 關`;
    dom.totalHitsStat.textContent = `${state.totalHits} 次`;
    dom.ruleShortStat.textContent = MODES[state.mode].ruleShort;
  }

  function renderProgressPips(total, completed) {
    dom.progressPips.innerHTML = "";
    if (total <= 0 || state.mode === "freeplay") return;
    for (let i = 0; i < total; i++) {
      const dot = document.createElement("span");
      dot.className = "pip-dot" + (i < completed ? " is-done" : "");
      dom.progressPips.appendChild(dot);
    }
  }

  /* ------------------------------------------------------------------
   * Round History Rendering
   * ------------------------------------------------------------------ */
  function addHistoryEntry(entry) {
    state.history.unshift(entry);
    if (state.history.length > 14) state.history.pop();
    renderHistory();
  }

  function renderHistory() {
    if (state.history.length === 0) {
      dom.historyList.innerHTML =
        '<div class="empty-history">尚無回合紀錄。按下 START 挑戰第一關後，每次過關或失誤的序列都會記錄於此供你檢討復盤！</div>';
      return;
    }

    dom.historyList.innerHTML = "";
    state.history.forEach((item) => {
      const card = document.createElement("div");
      card.className = `history-item ${item.passed ? "is-pass" : "is-fail"}`;

      const chipsHtml = item.sequence
        .map((pId) => `<span class="note-chip c-${pId}">${PADS[pId].name}·${PADS[pId].note}</span>`)
        .join("");

      card.innerHTML = `
        <div class="history-item-top">
          <strong>第 ${item.round} 關 · ${MODES[item.mode].nameZh}</strong>
          <span class="history-badge ${item.passed ? "is-pass" : "is-fail"}">${item.detail}</span>
        </div>
        <div class="seq-dots">${chipsHtml}</div>
      `;
      dom.historyList.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------
   * Core Game Engine (Classic, Reverse, Turbo)
   * ------------------------------------------------------------------ */
  function getStepTiming(level) {
    if (state.mode === "turbo") {
      const litMs = Math.max(155, 225 - level * 5);
      const gapMs = Math.max(95, 130 - level * 3);
      return { litMs, gapMs };
    }
    // Classic & Reverse gradually speed up as rounds progress!
    const litMs = Math.max(220, 440 - (level - 1) * 18);
    const gapMs = Math.max(125, 220 - (level - 1) * 9);
    return { litMs, gapMs };
  }

  function startGame() {
    ensureAudio();
    if (state.mode === "freeplay") {
      // In Free Play mode, center button replays recorded melody or plays welcome chime
      if (state.recordedNotes.length > 0) {
        replayFreeplayRecording();
      } else {
        playDemoMelody(DEMO_MELODIES.fanfare);
      }
      return;
    }

    state.runToken += 1;
    clearAllTimers();
    clearAllPadLights();
    dom.pcbBoard.classList.remove("is-error", "is-celebrate");

    state.sequence = [];
    state.level = 0;
    state.expectedIndex = 0;
    state.totalHits = 0;
    state.newHighThisRun = false;
    dom.startBtnText.textContent = "RESET";

    nextRound();
  }

  function nextRound() {
    const token = state.runToken;
    state.level += 1;
    state.expectedIndex = 0;
    state.sequence.push(Math.floor(Math.random() * 4));
    state.phase = "watching";

    updateReadouts();
    renderProgressPips(state.sequence.length, 0);

    const modeHint = state.mode === "reverse" ? "（注意：稍後要倒序輸入！）" : "";
    setStatus(`👀 第 ${state.level} 關：專注觀察燈號與音高…${modeHint}`, "is-watch");

    const { litMs, gapMs } = getStepTiming(state.level);
    const stepStride = litMs + gapMs;

    state.sequence.forEach((padId, idx) => {
      schedule(() => {
        if (state.runToken !== token) return;
        lightPad(padId, litMs, true);
      }, 420 + idx * stepStride);
    });

    const totalWatchMs = 420 + state.sequence.length * stepStride + 80;
    schedule(() => {
      if (state.runToken !== token) return;
      state.phase = "input";
      const promptText =
        state.mode === "reverse"
          ? `⇄ 輪到你了！請「倒序」按下 ${state.sequence.length} 顆按鍵（由最後一顆開始）`
          : `✋ 輪到你了！請依序按下 ${state.sequence.length} 顆按鍵`;
      setStatus(promptText, "is-input");
    }, totalWatchMs);
  }

  function handlePlayerPadPress(padId) {
    ensureAudio();

    // Free Play mode handling
    if (state.mode === "freeplay") {
      if (state.isReplayingFreeplay) return;
      lightPad(padId, 260, true);
      state.totalHits += 1;
      if (state.isRecording) {
        const now = performance.now();
        const deltaMs = state.recordedNotes.length === 0 ? 0 : Math.min(1200, Math.round(now - state.lastRecordTime));
        state.lastRecordTime = now;
        state.recordedNotes.push({ pad: padId, deltaMs });
        renderFreeplayStrip();
      }
      updateReadouts();
      return;
    }

    // Ignore pad taps when watching or idle
    if (state.phase !== "input") return;

    const seq = state.sequence;
    const expectedPad =
      state.mode === "reverse"
        ? seq[seq.length - 1 - state.expectedIndex]
        : seq[state.expectedIndex];

    if (padId === expectedPad) {
      // Correct step!
      const litTime = state.mode === "turbo" ? 190 : 250;
      lightPad(padId, litTime, true);
      state.expectedIndex += 1;
      state.totalHits += 1;
      renderProgressPips(seq.length, state.expectedIndex);
      updateReadouts();

      if (state.expectedIndex >= seq.length) {
        // Round Cleared!
        state.phase = "watching";
        const clearedLevel = state.level;
        const prevBest = state.bestScores[state.mode] || 0;
        let isNewRecord = false;

        if (clearedLevel > prevBest) {
          state.bestScores[state.mode] = clearedLevel;
          saveBestScores();
          isNewRecord = true;
          state.newHighThisRun = true;
        }
        updateReadouts();

        addHistoryEntry({
          round: clearedLevel,
          mode: state.mode,
          sequence: seq.slice(),
          passed: true,
          detail: isNewRecord ? "🏆 刷新紀錄" : "✓ 過關",
        });

        const token = state.runToken;
        if (isNewRecord) {
          dom.pcbBoard.classList.add("is-celebrate");
          setStatus(`🎉 刷新最高紀錄！通過第 ${clearedLevel} 關！準備進入下一關…`, "is-celebrate");
          schedule(() => {
            if (state.runToken !== token) return;
            playHighScoreFanfare();
          }, 220);
          schedule(() => {
            if (state.runToken !== token) return;
            dom.pcbBoard.classList.remove("is-celebrate");
            nextRound();
          }, 1200);
        } else {
          setStatus(`✨ 完美通過第 ${clearedLevel} 關！準備進入第 ${clearedLevel + 1} 關…`, "is-input");
          schedule(() => {
            if (state.runToken !== token) return;
            playRoundSuccessChime();
          }, 220);
          schedule(() => {
            if (state.runToken !== token) return;
            nextRound();
          }, 920);
        }
      }
    } else {
      // Mistake!
      handleMistake(padId, expectedPad);
    }
  }

  function handleMistake(pressedPad, expectedPad) {
    state.phase = "gameover";
    state.runToken += 1;
    clearAllTimers();

    // Flash wrong pad briefly + error buzzer + PCB red flash
    playErrorBuzzer();
    dom.pcbBoard.classList.add("is-error");
    dom.pads.forEach((p, idx) => {
      if (idx === expectedPad) {
        p.classList.add("is-lit");
        dom.halos[idx].classList.add("is-lit");
      }
    });

    const clearedCount = Math.max(0, state.level - 1);
    const stepNum = state.expectedIndex + 1;
    const expectedName = `${PADS[expectedPad].name} (${PADS[expectedPad].note})`;
    const pressedName = `${PADS[pressedPad].name} (${PADS[pressedPad].note})`;

    addHistoryEntry({
      round: state.level,
      mode: state.mode,
      sequence: state.sequence.slice(),
      passed: false,
      detail: `✗ 第 ${stepNum} 步誤按 ${PADS[pressedPad].name}`,
    });

    setStatus(
      `❌ 第 ${state.level} 關失誤（按到 ${pressedName}，正確為 ${expectedName}）。本局共通過 ${clearedCount} 關！按 START 再挑戰`,
      "is-error"
    );
    dom.startBtnText.textContent = "RETRY";

    schedule(() => {
      dom.pcbBoard.classList.remove("is-error");
      clearAllPadLights();
    }, 680);
  }

  /* ------------------------------------------------------------------
   * Free Play Recorder & Demo Melodies
   * ------------------------------------------------------------------ */
  function renderFreeplayStrip() {
    dom.replayBtn.disabled = state.recordedNotes.length === 0 || state.isReplayingFreeplay;
    dom.clearRecBtn.disabled = state.recordedNotes.length === 0 || state.isReplayingFreeplay;

    if (state.recordedNotes.length === 0) {
      dom.freeplayStrip.innerHTML =
        '<span class="empty-hint">直接敲擊 PCB 四象限或按 Q/W/A/S 彈奏；開啟「開始錄音」可記下你的旋律！</span>';
      return;
    }

    dom.freeplayStrip.innerHTML = state.recordedNotes
      .map((item) => `<span class="note-chip c-${item.pad}">${PADS[item.pad].name}·${PADS[item.pad].note}</span>`)
      .join("");
  }

  function toggleRecording() {
    ensureAudio();
    if (state.isReplayingFreeplay) return;

    state.isRecording = !state.isRecording;
    if (state.isRecording) {
      state.recordedNotes = [];
      state.lastRecordTime = performance.now();
      dom.recordBtn.classList.add("is-recording");
      dom.recordBtn.textContent = "⏹ 停止錄音";
      setStatus("🔴 錄音中！請盡情彈奏四顆聲光按鍵，完成後按「停止錄音」", "is-error");
    } else {
      dom.recordBtn.classList.remove("is-recording");
      dom.recordBtn.textContent = "⏺ 開始錄音";
      setStatus(
        state.recordedNotes.length > 0
          ? `✅ 已錄製 ${state.recordedNotes.length} 個音符，點擊「▶ 回放旋律」欣賞作品！`
          : "已停止錄音，尚未錄到音符。",
        "is-input"
      );
    }
    renderFreeplayStrip();
    updateReadouts();
  }

  function replayFreeplayRecording() {
    if (state.recordedNotes.length === 0 || state.isReplayingFreeplay) return;
    if (state.isRecording) toggleRecording();

    ensureAudio();
    const token = ++state.runToken;
    clearAllTimers();
    state.isReplayingFreeplay = true;
    renderFreeplayStrip();
    setStatus(`▶ 正在回放你的旋律（共 ${state.recordedNotes.length} 音）…`, "is-watch");

    let elapsed = 120;
    state.recordedNotes.forEach((item, idx) => {
      if (idx > 0) elapsed += Math.max(150, item.deltaMs);
      const t = elapsed;
      schedule(() => {
        if (state.runToken !== token) return;
        lightPad(item.pad, 250, true);
      }, t);
    });

    schedule(() => {
      if (state.runToken !== token) return;
      state.isReplayingFreeplay = false;
      renderFreeplayStrip();
      setStatus("🎹 回放完成！你可以繼續彈奏或重新錄音。", "is-input");
    }, elapsed + 320);
  }

  function playDemoMelody(padArray) {
    ensureAudio();
    if (state.isRecording) toggleRecording();

    const token = ++state.runToken;
    clearAllTimers();
    state.isReplayingFreeplay = true;
    state.recordedNotes = padArray.map((p, i) => ({ pad: p, deltaMs: i === 0 ? 0 : 280 }));
    renderFreeplayStrip();
    updateReadouts();
    setStatus("🎵 正在播放範本旋律，仔細聽 C 大調四音階組合！", "is-watch");

    padArray.forEach((padId, idx) => {
      schedule(() => {
        if (state.runToken !== token) return;
        lightPad(padId, 240, true);
      }, 100 + idx * 290);
    });

    schedule(() => {
      if (state.runToken !== token) return;
      state.isReplayingFreeplay = false;
      renderFreeplayStrip();
      setStatus("🎹 範本已載入錄音列，你可按「回放旋律」或自己改編！", "is-input");
    }, 100 + padArray.length * 290 + 180);
  }

  /* ------------------------------------------------------------------
   * Mode & Sub-Tab Switching
   * ------------------------------------------------------------------ */
  function selectMode(newMode) {
    if (!MODES[newMode]) return;
    state.mode = newMode;
    state.runToken += 1;
    clearAllTimers();
    clearAllPadLights();
    dom.pcbBoard.classList.remove("is-error", "is-celebrate");

    state.sequence = [];
    state.level = 0;
    state.expectedIndex = 0;
    state.isRecording = false;
    state.isReplayingFreeplay = false;
    dom.recordBtn.classList.remove("is-recording");
    dom.recordBtn.textContent = "⏺ 開始錄音";

    const isFree = newMode === "freeplay";
    state.phase = isFree ? "freeplay" : "idle";

    dom.modeSilkBadge.textContent = MODES[newMode].badge;
    dom.startBtnText.textContent = MODES[newMode].startLabel;
    dom.freeplayPanel.hidden = !isFree;

    // Update mode radio buttons
    dom.modeGrid.querySelectorAll(".mode-btn").forEach((btn) => {
      const active = btn.dataset.mode === newMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    renderProgressPips(0, 0);
    updateReadouts();

    if (isFree) {
      renderFreeplayStrip();
      setStatus("🎹 自由彈奏模式：直接點擊四象限或按 Q/W/A/S 創作旋律！", "");
    } else if (newMode === "reverse") {
      setStatus("⇄ 倒序挑戰就緒！按下 START，記住燈號後從最後一顆反推按下！", "");
    } else if (newMode === "turbo") {
      setStatus("⚡ 極速閃電模式就緒！按下 START 測試你的超高速瞬間記憶！", "");
    } else {
      setStatus("按下中央 START 鍵開始經典聲光記憶挑戰！", "");
    }
  }

  function switchSubTab(tab) {
    const isHistory = tab === "history";
    dom.tabHistory.classList.toggle("is-active", isHistory);
    dom.tabHistory.setAttribute("aria-selected", String(isHistory));
    dom.tabGuide.classList.toggle("is-active", !isHistory);
    dom.tabGuide.setAttribute("aria-selected", String(!isHistory));

    dom.panelHistory.hidden = !isHistory;
    dom.panelGuide.hidden = isHistory;
  }

  /* ------------------------------------------------------------------
   * Events & Keyboard Controls
   * ------------------------------------------------------------------ */
  function bindEvents() {
    // Mute toggle
    dom.muteBtn.addEventListener("click", () => {
      state.isMuted = !state.isMuted;
      dom.muteBtn.setAttribute("aria-pressed", String(state.isMuted));
      dom.muteLabel.textContent = state.isMuted ? "已靜音" : "音效開啟";
      updateMuteGain();
    });

    // Center START / RESET button
    dom.startBtn.addEventListener("click", startGame);

    // 4 Quadrant SVG Pads (Pointer Events for instant mobile & desktop response)
    dom.pads.forEach((padEl, padId) => {
      padEl.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        handlePlayerPadPress(padId);
      });

      padEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handlePlayerPadPress(padId);
        }
      });
    });

    // Mode Selector buttons
    dom.modeGrid.addEventListener("click", (e) => {
      const btn = e.target.closest(".mode-btn");
      if (!btn) return;
      selectMode(btn.dataset.mode);
    });

    // Free Play controls
    dom.recordBtn.addEventListener("click", toggleRecording);
    dom.replayBtn.addEventListener("click", replayFreeplayRecording);
    dom.clearRecBtn.addEventListener("click", () => {
      state.recordedNotes = [];
      renderFreeplayStrip();
      updateReadouts();
      setStatus("🗑 已清空錄音列，隨時可重新錄製新旋律。", "");
    });
    dom.demoFanfareBtn.addEventListener("click", () => playDemoMelody(DEMO_MELODIES.fanfare));
    dom.demoArcadeBtn.addEventListener("click", () => playDemoMelody(DEMO_MELODIES.arcade));
    dom.demoBounceBtn.addEventListener("click", () => playDemoMelody(DEMO_MELODIES.bounce));

    // Sub-tabs
    dom.tabHistory.addEventListener("click", () => switchSubTab("history"));
    dom.tabGuide.addEventListener("click", () => switchSubTab("guide"));

    // Guide Pitch Audition buttons
    dom.panelGuide.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-audition]");
      if (!btn) return;
      const padId = Number(btn.dataset.audition);
      if (state.phase === "watching") return;
      ensureAudio();
      lightPad(padId, 340, true);
    });

    // Global Keyboard Controls: Q/W/A/S & Arrow Keys + Space/Enter to start
    const KEY_MAP = {
      KeyQ: 0,
      ArrowUp: 0,
      KeyW: 1,
      ArrowRight: 1,
      KeyA: 2,
      ArrowLeft: 2,
      KeyS: 3,
      ArrowDown: 3,
    };

    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code in KEY_MAP) {
        e.preventDefault();
        handlePlayerPadPress(KEY_MAP[e.code]);
        return;
      }

      if ((e.code === "Space" || e.code === "Enter") && (state.phase === "idle" || state.phase === "gameover")) {
        if (tag === "BUTTON") return;
        e.preventDefault();
        startGame();
      }
    });
  }

  function init() {
    loadBestScores();
    bindEvents();
    selectMode("classic");
    renderHistory();
  }

  init();
})();
