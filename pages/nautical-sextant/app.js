(() => {
  'use strict';

  const STORAGE_KEY = 'gemini_nautical_sextant_v1';

  // --- Maritime Missions ---
  const MISSIONS = [
    {
      id: 'formosa',
      shortTitle: '任務一 · 福爾摩沙海域',
      title: '任務一：福爾摩沙黑潮迷霧',
      islandName: '彭佳嶼（台灣北方）',
      desc: '濃霧剛散，正午太陽自雲縫現身。請用六分儀測出太陽高度角求得緯度，並依格林威治天文鐘推算經度，找出隱藏在黑潮上的島嶼！',
      mode: 'sun',
      hemi: 'S',
      declination: 15.0,
      utcMinutes: 234, // 03:54 UTC -> 121.5° E
      targetHo: 80.0,  // Lat = (90 - 80) + 15 = 25.0° N
      startHo: 63.5,
      targetLat: 25.0,
      targetLon: 121.5,
      hint: '當地正午為 03:54 UTC（3.9 小時）。(12.0 − 3.9) × 15° = +121.5° → 東經 121.5° E！'
    },
    {
      id: 'bermuda',
      shortTitle: '任務二 · 百慕達暗礁',
      title: '任務二：北大西洋百慕達夜航',
      islandName: '百慕達群島',
      desc: '夜幕降臨大西洋，甲板羅盤受磁偏角干擾。請改用北極星測出船舶北緯，並根據今日正午留存的格林威治鐘紀錄推算西經位置。',
      mode: 'polaris',
      hemi: 'S',
      declination: 0,
      utcMinutes: 980, // 16:20 UTC -> 65.0° W
      targetHo: 32.3,  // Lat = 32.3° N
      startHo: 48.0,
      targetLat: 32.3,
      targetLon: -65.0,
      hint: '16:20 UTC 等於 16.333 小時。(12.0 − 16.333) × 15° = −65.0° → 西經 65.0° W！'
    },
    {
      id: 'hawaii',
      shortTitle: '任務三 · 夏威夷火山島',
      title: '任務三：太平洋火山群島補給',
      islandName: '夏威夷大島',
      desc: '遠洋補給船航行於浩瀚中太平洋，淡水告急！請在正午觀測太陽下緣對齊海平線，結合秋季赤緯與格林威治時間，精準定位火山補給島。',
      mode: 'sun',
      hemi: 'S',
      declination: -5.0,
      utcMinutes: 1340, // 22:20 UTC -> 155.0° W
      targetHo: 65.0,   // Lat = (90 - 65) + (-5) = 20.0° N
      startHo: 51.0,
      targetLat: 20.0,
      targetLon: -155.0,
      hint: '22:20 UTC 等於 22.333 小時。(12.0 − 22.333) × 15° = −155.0° → 西經 155.0° W！'
    },
    {
      id: 'canary',
      shortTitle: '任務四 · 加那利貿易風',
      title: '任務四：加那利群島貿易風航道',
      islandName: '特內里費島（加那利）',
      desc: '船隊沿非洲西北外海乘著東北信風前進。請在星空下觀測北極星高度角，並透過格林威治鐘時差計算經度，安全駛入加那利港灣。',
      mode: 'polaris',
      hemi: 'S',
      declination: 0,
      utcMinutes: 786, // 13:06 UTC -> 16.5° W
      targetHo: 28.3,  // Lat = 28.3° N
      startHo: 16.0,
      targetLat: 28.3,
      targetLon: -16.5,
      hint: '13:06 UTC 等於 13.1 小時。(12.0 − 13.1) × 15° = −16.5° → 西經 16.5° W！'
    }
  ];

  // --- App State ---
  const state = {
    mode: 'sun', // 'sun' | 'polaris'
    ho: 74.0,
    targetHo: 80.0,
    declination: 15.0,
    hemi: 'S', // 'S' (Sun South) | 'N' (Sun North)
    utcMinutes: 234, // 03:54 UTC
    isLocked: false,
    wasLocked: false,
    activeTab: 'calc', // 'calc' | 'guide' | 'mission'
    activeMissionIdx: 0,
    solvedMissions: [],
    score: 0,
    muted: false,
    oceanOn: false,
    drumOffset: 0
  };

  // --- Load Saved Progress ---
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.solvedMissions)) {
        state.solvedMissions = parsed.solvedMissions;
      }
      if (typeof parsed.score === 'number') {
        state.score = parsed.score;
      }
    } catch (_err) {
      // Ignore storage failures
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          solvedMissions: state.solvedMissions,
          score: state.score
        })
      );
    } catch (_err) {
      // Ignore storage failures
    }
  }

  // --- DOM Elements ---
  const el = {
    oceanToggle: document.getElementById('ocean-toggle'),
    oceanLabel: document.getElementById('ocean-label'),
    muteToggle: document.getElementById('mute-toggle'),
    muteLabel: document.getElementById('mute-label'),

    modeSun: document.getElementById('mode-sun'),
    modePolaris: document.getElementById('mode-polaris'),
    lockBadge: document.getElementById('lock-badge'),
    lockBadgeText: document.getElementById('lock-badge-text'),

    eyepieceShell: document.getElementById('eyepiece-shell'),
    eyepieceCanvas: document.getElementById('eyepiece-canvas'),
    eyepieceHoReadout: document.getElementById('eyepiece-ho-readout'),
    eyepieceHint: document.getElementById('eyepiece-hint'),

    sextantSvg: document.getElementById('sextant-svg'),
    sextantArcTicks: document.getElementById('sextant-arc-ticks'),
    sextantIndexArm: document.getElementById('sextant-index-arm'),
    sextantVernierText: document.getElementById('sextant-vernier-text'),
    sextantPivotHandle: document.getElementById('sextant-pivot-handle'),

    altitudeSlider: document.getElementById('altitude-slider'),
    micrometerDrum: document.getElementById('micrometer-drum'),
    micrometerTicks: document.getElementById('micrometer-ticks'),
    hoDegDisplay: document.getElementById('ho-deg-display'),
    hoDmsDisplay: document.getElementById('ho-dms-display'),
    btnM5: document.getElementById('btn-m5'),
    btnM1: document.getElementById('btn-m1'),
    btnM01: document.getElementById('btn-m01'),
    btnP01: document.getElementById('btn-p01'),
    btnP1: document.getElementById('btn-p1'),
    btnP5: document.getElementById('btn-p5'),

    chartSvg: document.getElementById('chart-svg'),
    chartCrosshair: document.getElementById('chart-crosshair'),
    chartLatLine: document.getElementById('chart-lat-line'),
    chartLonLine: document.getElementById('chart-lon-line'),
    chartPinUser: document.getElementById('chart-pin-user'),
    chartPinTarget: document.getElementById('chart-pin-target'),
    chartIslandLabel: document.getElementById('chart-island-label'),
    chartCoordsOverlay: document.getElementById('chart-coords-overlay'),
    chartStatusOverlay: document.getElementById('chart-status-overlay'),

    tabCalc: document.getElementById('tab-calc'),
    tabGuide: document.getElementById('tab-guide'),
    tabMission: document.getElementById('tab-mission'),
    panelCalc: document.getElementById('panel-calc'),
    panelGuide: document.getElementById('panel-guide'),
    panelMission: document.getElementById('panel-mission'),

    presetTaiwan: document.getElementById('preset-taiwan'),
    presetHawaii: document.getElementById('preset-hawaii'),
    presetAtlantic: document.getElementById('preset-atlantic'),
    presetCapetown: document.getElementById('preset-capetown'),

    declinationRow: document.getElementById('declination-row'),
    declinationSlider: document.getElementById('declination-slider'),
    declinationVal: document.getElementById('declination-val'),
    hemiRow: document.getElementById('hemi-row'),
    hemiSelect: document.getElementById('hemi-select'),

    chronometerUtcDisplay: document.getElementById('chronometer-utc-display'),
    chronometerHandH: document.getElementById('chronometer-hand-h'),
    chronometerHandM: document.getElementById('chronometer-hand-m'),
    utcSlider: document.getElementById('utc-slider'),
    utcDiffDisplay: document.getElementById('utc-diff-display'),

    calcHoVal: document.getElementById('calc-ho-val'),
    calcLatVal: document.getElementById('calc-lat-val'),
    calcLonVal: document.getElementById('calc-lon-val'),
    calcLatFormula: document.getElementById('calc-lat-formula'),
    calcLonFormula: document.getElementById('calc-lon-formula'),

    guideDemo1: document.getElementById('guide-demo-1'),
    guideDemo2: document.getElementById('guide-demo-2'),
    guideDemo3: document.getElementById('guide-demo-3'),

    missionScore: document.getElementById('mission-score'),
    missionCompletedCount: document.getElementById('mission-completed-count'),
    missionList: document.getElementById('mission-list'),
    missionActiveCard: document.getElementById('mission-active-card'),
    missionTitle: document.getElementById('mission-title'),
    missionDesc: document.getElementById('mission-desc'),
    missionBriefMode: document.getElementById('mission-brief-mode'),
    missionBriefDec: document.getElementById('mission-brief-dec'),
    missionBriefUtc: document.getElementById('mission-brief-utc'),
    missionStep1Status: document.getElementById('mission-step1-status'),
    missionLonInput: document.getElementById('mission-lon-input'),
    missionLonDir: document.getElementById('mission-lon-dir'),
    missionHintBtn: document.getElementById('mission-hint-btn'),
    missionHintBox: document.getElementById('mission-hint-box'),
    missionSubmitBtn: document.getElementById('mission-submit-btn'),
    missionFeedback: document.getElementById('mission-feedback'),
    missionNextBtn: document.getElementById('mission-next-btn')
  };

  // --- Web Audio Synthesizer (Brass Ratchet, Lock Chime & Ocean Waves) ---
  let audioCtx = null;
  let lastClickTime = 0;
  let oceanNodes = null;

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playRatchetClick(isFine = false) {
    if (state.muted) return;
    const nowMs = performance.now();
    if (nowMs - lastClickTime < 22) return;
    lastClickTime = nowMs;

    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Crisp metallic brass tick
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = isFine ? 1850 : 1280;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, t + 0.024);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(isFine ? 0.075 : 0.11, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.032);
  }

  function playLockChime() {
    if (state.muted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;

    const freqs = [587.33, 880.0]; // D5 + A5 warm maritime bell harmonic
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.06);

      gain.gain.setValueAtTime(0.0001, t + idx * 0.06);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : 0.08, t + idx * 0.06 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.06 + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.7);
    });
  }

  function playMissionResult(success) {
    if (state.muted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = success ? [523.25, 659.25, 783.99, 1046.5] : [311.13, 277.18];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = success ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.09);

      gain.gain.setValueAtTime(0.0001, t + i * 0.09);
      gain.gain.linearRampToValueAtTime(success ? 0.1 : 0.05, t + i * 0.09 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.4);
    });
  }

  function startOceanSound() {
    const ctx = ensureAudio();
    if (!ctx || oceanNodes) return;

    // Synthesize soft brownian/pink noise buffer (4 seconds seamless loop)
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.4;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(state.muted ? 0.0001 : 0.14, ctx.currentTime + 0.9);

    // Slow LFO for rolling wave swells (~8.5s cycle)
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;

    const lfoFilterGain = ctx.createGain();
    lfoFilterGain.gain.value = 210;

    lfo.connect(lfoFilterGain);
    lfoFilterGain.connect(filter.frequency);

    source.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    source.start();
    lfo.start();

    oceanNodes = { source, lfo, masterGain };
  }

  function stopOceanSound() {
    if (!oceanNodes || !audioCtx) return;
    const { source, lfo, masterGain } = oceanNodes;
    const t = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(t);
    masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), t);
    masterGain.gain.linearRampToValueAtTime(0.0001, t + 0.45);
    setTimeout(() => {
      try {
        source.stop();
        lfo.stop();
      } catch (_e) {}
    }, 500);
    oceanNodes = null;
  }

  function syncOceanMute() {
    if (!oceanNodes || !audioCtx) return;
    const t = audioCtx.currentTime;
    oceanNodes.masterGain.gain.cancelScheduledValues(t);
    oceanNodes.masterGain.gain.linearRampToValueAtTime(state.muted ? 0.0001 : 0.14, t + 0.25);
  }

  // --- Astronomical Math Helpers ---
  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function formatDMS(deg) {
    const abs = Math.abs(deg);
    const d = Math.floor(abs);
    const m = (abs - d) * 60;
    return `${d}° ${m.toFixed(1).padStart(4, '0')}'`;
  }

  function formatUTC(totalMinutes) {
    const mins = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} UTC`;
  }

  function computeLatitude(ho, mode, dec, hemi) {
    if (mode === 'polaris') {
      return clamp(ho, 0, 90);
    }
    const zenithDist = 90 - ho;
    const lat = hemi === 'S' ? zenithDist + dec : -zenithDist + dec;
    return clamp(lat, -89.9, 89.9);
  }

  function computeLongitude(utcMinutes) {
    const utcHours = utcMinutes / 60;
    let lon = (12 - utcHours) * 15;
    if (lon > 180) lon -= 360;
    if (lon < -180) lon += 360;
    return lon;
  }

  function formatLat(lat) {
    const dir = lat >= 0 ? 'N' : 'S';
    return `${Math.abs(lat).toFixed(1)}° ${dir}`;
  }

  function formatLon(lon) {
    const dir = lon >= 0 ? 'E' : 'W';
    return `${Math.abs(lon).toFixed(1)}° ${dir}`;
  }

  function lonLatToChart(lon, lat) {
    const x = ((lon + 180) / 360) * 480;
    const y = ((90 - lat) / 180) * 240;
    return { x: clamp(x, 4, 476), y: clamp(y, 4, 236) };
  }

  // --- Build Engraved Sextant Arc Scale (0° to 90°) ---
  function buildSextantArcScale() {
    const ns = 'http://www.w3.org/2000/svg';
    const cx = 190;
    const cy = 64;
    const frag = document.createDocumentFragment();

    for (let deg = 0; deg <= 90; deg++) {
      // 0° on right (-28°), 45° center (0°), 90° on left (+28°)
      const armRot = ((deg - 45) / 45) * 28;
      const rad = (armRot * Math.PI) / 180;
      const isMajor = deg % 10 === 0;
      const isMid = deg % 5 === 0 && !isMajor;

      const rInner = 234;
      const rOuter = isMajor ? 245 : isMid ? 242 : 239;

      const x1 = cx - rInner * Math.sin(rad);
      const y1 = cy + rInner * Math.cos(rad);
      const x2 = cx - rOuter * Math.sin(rad);
      const y2 = cy + rOuter * Math.cos(rad);

      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', x1.toFixed(2));
      line.setAttribute('y1', y1.toFixed(2));
      line.setAttribute('x2', x2.toFixed(2));
      line.setAttribute('y2', y2.toFixed(2));
      line.setAttribute('stroke', '#1f2937');
      line.setAttribute('stroke-width', isMajor ? '1.3' : isMid ? '0.95' : '0.55');
      frag.appendChild(line);

      if (isMajor && deg % 10 === 0) {
        const rText = 225;
        const tx = cx - rText * Math.sin(rad);
        const ty = cy + rText * Math.cos(rad);
        const text = document.createElementNS(ns, 'text');
        text.setAttribute('x', tx.toFixed(1));
        text.setAttribute('y', ty.toFixed(1));
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('dominant-baseline', 'middle');
        text.setAttribute('fill', '#1c1204');
        text.setAttribute('font-family', 'JetBrains Mono, monospace');
        text.setAttribute('font-size', '7.2');
        text.setAttribute('font-weight', '700');
        text.setAttribute('transform', `rotate(${armRot.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})`);
        text.textContent = `${deg}°`;
        frag.appendChild(text);
      }
    }

    el.sextantArcTicks.appendChild(frag);
  }

  // --- Update Sextant & All Synchronized UI ---
  function setAltitude(newHo, playSound = true, isFine = false) {
    const rounded = Math.round(clamp(newHo, 0, 90) * 10) / 10;
    const prev = state.ho;
    state.ho = rounded;

    if (playSound && Math.abs(rounded - prev) >= 0.05) {
      playRatchetClick(isFine);
    }

    state.drumOffset = (state.drumOffset + (rounded - prev) * 26) % 200;
    el.micrometerTicks.style.backgroundPosition = `${state.drumOffset.toFixed(1)}px 0`;

    updateAllUI();
  }

  function updateAllUI() {
    const ho = state.ho;
    const diff = Math.abs(ho - state.targetHo);
    state.isLocked = diff <= 0.4;

    if (state.isLocked && !state.wasLocked) {
      playLockChime();
    }
    state.wasLocked = state.isLocked;

    // 1. Sextant Arm & Vernier
    const armRot = ((ho - 45) / 45) * 28;
    el.sextantIndexArm.setAttribute('transform', `rotate(${armRot.toFixed(2)} 190 64)`);
    el.sextantVernierText.textContent = `${ho.toFixed(1)}°`;

    // 2. Numeric Displays & Slider
    el.hoDegDisplay.textContent = `${ho.toFixed(1)}°`;
    el.hoDmsDisplay.textContent = formatDMS(ho);
    el.eyepieceHoReadout.textContent = `Ho ${ho.toFixed(1)}°`;
    el.altitudeSlider.value = ho.toFixed(1);
    el.micrometerDrum.setAttribute('aria-valuenow', ho.toFixed(1));

    // 3. Lock Status Badge & Eyepiece Glow Halo
    el.eyepieceShell.classList.toggle('is-locked', state.isLocked);
    el.lockBadge.classList.toggle('is-locked', state.isLocked);
    el.lockBadge.classList.toggle('is-close', !state.isLocked && diff <= 3.0);

    if (state.isLocked) {
      el.lockBadgeText.textContent = 'LOCKED · 已對齊水平線！';
    } else if (diff <= 3.0) {
      const dirHint = ho < state.targetHo ? '微增高度角' : '微減高度角';
      el.lockBadgeText.textContent = `接近水平線（請${dirHint}）`;
    } else {
      const dirHint = ho < state.targetHo ? '▲ 調高 Ho' : '▼ 調低 Ho';
      el.lockBadgeText.textContent = `搜尋天體中（建議 ${dirHint}）`;
    }

    // 4. Mode Controls Visibility
    el.modeSun.classList.toggle('is-active', state.mode === 'sun');
    el.modePolaris.classList.toggle('is-active', state.mode === 'polaris');
    el.declinationRow.style.display = state.mode === 'sun' ? 'block' : 'none';
    el.eyepieceHint.textContent =
      state.mode === 'sun'
        ? '轉動下方六分儀指標臂或微調鼓輪，讓太陽下緣輕觸中央水平線（誤差 ±0.4° 內即鎖定）。'
        : '夜間北極星觀測模式：讓北極星中心對齊中央水平線，此時仰角 Ho 即等於船隻北緯！';

    // 5. Astronomical Navigation Calculator
    const dec = state.declination;
    el.declinationVal.textContent = `${dec >= 0 ? '+' : ''}${dec.toFixed(1)}°`;
    el.declinationSlider.value = String(dec);
    el.hemiSelect.value = state.hemi;

    const utcStr = formatUTC(state.utcMinutes);
    el.chronometerUtcDisplay.textContent = utcStr;
    el.utcSlider.value = String(state.utcMinutes);

    const diffHrs = 12 - state.utcMinutes / 60;
    const diffLabel =
      Math.abs(diffHrs) < 0.05
        ? '與格林威治子午線同步'
        : diffHrs > 0
          ? `比格林威治早 +${diffHrs.toFixed(2)} 小時（東經）`
          : `比格林威治晚 ${diffHrs.toFixed(2)} 小時（西經）`;
    el.utcDiffDisplay.textContent = diffLabel;

    // Analog Chronometer Hands
    const hoursFloat = (state.utcMinutes / 60) % 12;
    const minsFloat = state.utcMinutes % 60;
    const hAngle = (hoursFloat * 30 - 90) * (Math.PI / 180);
    const mAngle = (minsFloat * 6 - 90) * (Math.PI / 180);
    el.chronometerHandH.setAttribute('x2', (32 + 13 * Math.cos(hAngle)).toFixed(1));
    el.chronometerHandH.setAttribute('y2', (32 + 13 * Math.sin(hAngle)).toFixed(1));
    el.chronometerHandM.setAttribute('x2', (32 + 18 * Math.cos(mAngle)).toFixed(1));
    el.chronometerHandM.setAttribute('y2', (32 + 18 * Math.sin(mAngle)).toFixed(1));

    const lat = computeLatitude(ho, state.mode, dec, state.hemi);
    const lon = computeLongitude(state.utcMinutes);

    el.calcHoVal.textContent = `${ho.toFixed(1)}°`;
    el.calcLatVal.textContent = formatLat(lat);
    el.calcLonVal.textContent = formatLon(lon);

    if (state.mode === 'polaris') {
      el.calcLatFormula.textContent = `北極星仰角 Ho = ${ho.toFixed(1)}° N`;
    } else {
      const decSign = dec >= 0 ? `+ ${dec.toFixed(1)}°` : `- ${Math.abs(dec).toFixed(1)}°`;
      el.calcLatFormula.textContent =
        state.hemi === 'S'
          ? `(90° - ${ho.toFixed(1)}°) ${decSign}`
          : `-(90° - ${ho.toFixed(1)}°) ${decSign}`;
    }
    el.calcLonFormula.textContent = `(12:00 - ${utcStr.slice(0, 5)}) × 15°`;

    // 6. Chart Crosshair Update
    let chartLon = lon;
    if (state.activeTab === 'mission') {
      const typed = parseFloat(el.missionLonInput.value);
      if (!Number.isNaN(typed)) {
        const sign = el.missionLonDir.value === 'E' ? 1 : -1;
        chartLon = clamp(typed * sign, -180, 180);
      } else {
        chartLon = 0;
      }
      el.chartCoordsOverlay.textContent = `${formatLat(lat)}, ${
        Number.isNaN(typed) ? '待推算經度' : formatLon(chartLon)
      }`;
      el.chartStatusOverlay.textContent = state.isLocked
        ? '已鎖定緯度線！請輸入依格林威治鐘推算出的經度後點擊標定。'
        : '尋島任務中：先用六分儀鎖定水平線以確定緯度！';
    } else {
      el.chartCoordsOverlay.textContent = `${formatLat(lat)}, ${formatLon(lon)}`;
      el.chartStatusOverlay.textContent = '即時海圖標記：隨六分儀仰角與格林威治鐘同步更新';
    }

    const pt = lonLatToChart(chartLon, lat);
    el.chartLatLine.setAttribute('y1', pt.y.toFixed(1));
    el.chartLatLine.setAttribute('y2', pt.y.toFixed(1));
    el.chartLonLine.setAttribute('x1', pt.x.toFixed(1));
    el.chartLonLine.setAttribute('x2', pt.x.toFixed(1));
    el.chartPinUser.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);

    // 7. Mission Step 1 live status
    if (state.activeTab === 'mission') {
      if (state.isLocked) {
        el.missionStep1Status.textContent = `✓ 已鎖定！觀測 Ho = ${ho.toFixed(1)}° → 緯度 ${formatLat(lat)}`;
        el.missionStep1Status.classList.add('is-ok');
      } else {
        el.missionStep1Status.textContent = `尚未鎖定天體（目前 Ho = ${ho.toFixed(1)}°，請調整至目鏡出現 LOCKED）`;
        el.missionStep1Status.classList.remove('is-ok');
      }
    }
  }

  // --- Split-Mirror Horizon Telescope Canvas Animation ---
  const starField = Array.from({ length: 42 }, (_, idx) => ({
    x: ((idx * 73 + 19) % 100) / 100,
    y: ((idx * 41 + 11) % 48) / 100,
    r: 0.7 + ((idx * 17) % 10) * 0.12,
    phase: idx * 0.8
  }));

  function renderEyepiece(ts) {
    const canvas = el.eyepieceCanvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(220, Math.round(rect.width || 280));
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const w = size;
    const h = size;
    const cx = w / 2;
    const cy = h / 2;
    const radius = w / 2;
    const t = ts * 0.001;

    // Circular aperture clip
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    const isSun = state.mode === 'sun';

    // === LEFT HALF: True Ocean Horizon ===
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, cx, h);
    ctx.clip();

    // Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, cy);
    if (isSun) {
      skyGrad.addColorStop(0, '#0f3561');
      skyGrad.addColorStop(0.58, '#2d6ea3');
      skyGrad.addColorStop(0.88, '#95bcd4');
      skyGrad.addColorStop(1, '#f3d5a5');
    } else {
      skyGrad.addColorStop(0, '#030816');
      skyGrad.addColorStop(0.7, '#091833');
      skyGrad.addColorStop(1, '#152e52');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, cx, cy);

    // Night stars in left sky
    if (!isSun) {
      starField.forEach((s) => {
        const twinkle = 0.45 + 0.55 * Math.sin(t * 2.1 + s.phase);
        ctx.fillStyle = `rgba(226, 240, 255, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * cx, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Ocean below horizon
    const seaGrad = ctx.createLinearGradient(0, cy, 0, h);
    if (isSun) {
      seaGrad.addColorStop(0, '#103b63');
      seaGrad.addColorStop(0.35, '#092746');
      seaGrad.addColorStop(1, '#041224');
    } else {
      seaGrad.addColorStop(0, '#07172b');
      seaGrad.addColorStop(1, '#020812');
    }
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, cy, cx, h - cy);

    // Animated rolling wave lines
    for (let row = 0; row < 11; row++) {
      const yBase = cy + 4 + Math.pow(row, 1.55) * 3.1;
      if (yBase > h) break;
      ctx.beginPath();
      const amp = 0.8 + row * 0.25;
      const freq = 0.085 - row * 0.004;
      for (let x = 0; x <= cx; x += 6) {
        const wy = yBase + Math.sin(x * freq + t * (1.2 + row * 0.14) + row) * amp;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.strokeStyle = isSun
        ? `rgba(243, 213, 141, ${(0.24 - row * 0.016).toFixed(3)})`
        : `rgba(147, 197, 253, ${(0.16 - row * 0.011).toFixed(3)})`;
      ctx.lineWidth = 1 + row * 0.08;
      ctx.stroke();
    }

    // Crisp horizon glow edge
    ctx.strokeStyle = isSun ? 'rgba(255, 240, 196, 0.72)' : 'rgba(148, 195, 255, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.restore();

    // === RIGHT HALF: Silvered Reflected Mirror View ===
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, 0, cx, h);
    ctx.clip();

    // Solar shade filter dark glass background
    const mirrorGrad = ctx.createRadialGradient(cx + radius * 0.35, cy, 12, cx + radius * 0.2, cy, radius);
    if (isSun) {
      mirrorGrad.addColorStop(0, '#1e1913');
      mirrorGrad.addColorStop(1, '#090b10');
    } else {
      mirrorGrad.addColorStop(0, '#071326');
      mirrorGrad.addColorStop(1, '#02060f');
    }
    ctx.fillStyle = mirrorGrad;
    ctx.fillRect(cx, 0, cx, h);

    // Subtle reflected horizon guide extension
    ctx.strokeStyle = state.isLocked ? 'rgba(52, 211, 153, 0.85)' : 'rgba(221, 178, 85, 0.32)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Celestial Body Vertical Position from (targetHo - ho)
    const deltaDeg = state.targetHo - state.ho;
    const pxPerDeg = 14.5;
    const bodyX = cx + radius * 0.38;

    if (isSun) {
      const sunR = Math.max(20, size * 0.09);
      // Bottom limb touches cy when deltaDeg === 0
      const sunY = cy - sunR - deltaDeg * pxPerDeg;

      // Solar Corona Halo
      const corona = ctx.createRadialGradient(bodyX, sunY, sunR * 0.5, bodyX, sunY, sunR * 2.4);
      corona.addColorStop(0, 'rgba(255, 224, 130, 0.72)');
      corona.addColorStop(0.45, 'rgba(245, 158, 11, 0.26)');
      corona.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(bodyX, sunY, sunR * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Solar Disc
      const discGrad = ctx.createRadialGradient(bodyX - 4, sunY - 4, 2, bodyX, sunY, sunR);
      discGrad.addColorStop(0, '#fffbeb');
      discGrad.addColorStop(0.68, '#fcd34d');
      discGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(bodyX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle tangent marker on lower limb when close
      if (Math.abs(deltaDeg) <= 1.2) {
        ctx.strokeStyle = state.isLocked ? '#34d399' : '#fbbf24';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bodyX - sunR * 0.7, sunY + sunR);
        ctx.lineTo(bodyX + sunR * 0.7, sunY + sunR);
        ctx.stroke();
      }
    } else {
      // Polaris + companion faint stars
      const starY = cy - deltaDeg * pxPerDeg;
      const pulse = 1 + 0.09 * Math.sin(t * 3.2);

      // Companion faint stars moving with reflected sky
      const companions = [
        { dx: -26, dy: -34, r: 1.4 },
        { dx: 32, dy: -22, r: 1.2 },
        { dx: 18, dy: 40, r: 1.5 },
        { dx: -30, dy: 28, r: 1.1 }
      ];
      ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
      companions.forEach((c) => {
        ctx.beginPath();
        ctx.arc(bodyX + c.dx, starY + c.dy, c.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Polaris glow halo
      const starGlow = ctx.createRadialGradient(bodyX, starY, 1, bodyX, starY, 24 * pulse);
      starGlow.addColorStop(0, 'rgba(255, 255, 255, 1)');
      starGlow.addColorStop(0.28, 'rgba(186, 230, 253, 0.7)');
      starGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(bodyX, starY, 24 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Crisp 4-point diffraction spikes
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.lineWidth = 1.3;
      const spike = 15 * pulse;
      ctx.beginPath();
      ctx.moveTo(bodyX - spike, starY);
      ctx.lineTo(bodyX + spike, starY);
      ctx.moveTo(bodyX, starY - spike);
      ctx.lineTo(bodyX, starY + spike);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bodyX, starY, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Off-screen guidance arrow if celestial body is outside eyepiece field
    if (Math.abs(deltaDeg) > 8.5) {
      const above = deltaDeg > 0;
      const ay = above ? 28 : h - 28;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.92)';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(above ? '▲ 調高仰角 Ho' : '▼ 調低仰角 Ho', bodyX, ay);
    }

    ctx.restore();

    // === SPLIT MIRROR SEAM & RETICLE ===
    ctx.strokeStyle = 'rgba(245, 218, 147, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // Center reticle ticks
    ctx.strokeStyle = state.isLocked ? '#34d399' : 'rgba(245, 218, 147, 0.72)';
    ctx.lineWidth = state.isLocked ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy);
    ctx.lineTo(cx + 18, cy);
    ctx.stroke();

    // Micro Optical Labels
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255, 244, 209, 0.65)';
    ctx.textAlign = 'left';
    ctx.fillText('HORIZON', 18, cy - 8);
    ctx.textAlign = 'right';
    ctx.fillText(isSun ? 'SUN REFLECT' : 'POLARIS', w - 18, cy - 8);

    // LOCKED Banner Stamp inside Eyepiece
    if (state.isLocked) {
      const pillW = 138;
      const pillH = 24;
      const px = cx - pillW / 2;
      const py = h - 42;
      ctx.fillStyle = 'rgba(6, 78, 59, 0.88)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(px, py, pillW, pillH, 12);
      } else {
        ctx.rect(px, py, pillW, pillH);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#a7f3d0';
      ctx.font = '700 10.5px "JetBrains Mono", "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LOCKED · 已對齊水平線', cx, py + pillH / 2 + 0.5);
    }

    ctx.restore();
    requestAnimationFrame(renderEyepiece);
  }

  // --- Pointer Interactions: Brass Sextant Arm, Micrometer Drum, Eyepiece ---
  function bindInstrumentInteractions() {
    // 1. Direct Drag on Brass Sextant Index Arm
    let draggingArm = false;

    function updateArmFromPointer(e) {
      const rect = el.sextantSvg.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / rect.width) * 380;
      const svgY = ((e.clientY - rect.top) / rect.height) * 350;
      const dx = 190 - svgX;
      const dy = Math.max(20, svgY - 64);
      const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
      const clampedRot = clamp(angleDeg, -28, 28);
      const newHo = 45 + (clampedRot / 28) * 45;
      setAltitude(newHo, true, false);
    }

    el.sextantSvg.addEventListener('pointerdown', (e) => {
      draggingArm = true;
      el.sextantSvg.setPointerCapture(e.pointerId);
      updateArmFromPointer(e);
    });

    el.sextantSvg.addEventListener('pointermove', (e) => {
      if (!draggingArm) return;
      updateArmFromPointer(e);
    });

    const endArm = (e) => {
      if (!draggingArm) return;
      draggingArm = false;
      try {
        el.sextantSvg.releasePointerCapture(e.pointerId);
      } catch (_err) {}
    };
    el.sextantSvg.addEventListener('pointerup', endArm);
    el.sextantSvg.addEventListener('pointercancel', endArm);

    // 2. Interactive Knurled Micrometer Drum (fine ±0.1° drag)
    let draggingDrum = false;
    let drumStartX = 0;
    let drumStartHo = 0;

    el.micrometerDrum.addEventListener('pointerdown', (e) => {
      draggingDrum = true;
      drumStartX = e.clientX;
      drumStartHo = state.ho;
      el.micrometerDrum.setPointerCapture(e.pointerId);
    });

    el.micrometerDrum.addEventListener('pointermove', (e) => {
      if (!draggingDrum) return;
      const dx = e.clientX - drumStartX;
      // 18px drag = 1.0° fine movement
      setAltitude(drumStartHo + dx / 18, true, true);
    });

    const endDrum = (e) => {
      if (!draggingDrum) return;
      draggingDrum = false;
      try {
        el.micrometerDrum.releasePointerCapture(e.pointerId);
      } catch (_err) {}
    };
    el.micrometerDrum.addEventListener('pointerup', endDrum);
    el.micrometerDrum.addEventListener('pointercancel', endDrum);

    el.micrometerDrum.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        setAltitude(state.ho + 0.1, true, true);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        setAltitude(state.ho - 0.1, true, true);
      }
    });

    // 3. Vertical Drag on Eyepiece to Bring Sun/Star Down to Horizon
    let draggingEye = false;
    let eyeStartY = 0;
    let eyeStartHo = 0;

    el.eyepieceShell.addEventListener('pointerdown', (e) => {
      draggingEye = true;
      eyeStartY = e.clientY;
      eyeStartHo = state.ho;
      el.eyepieceShell.setPointerCapture(e.pointerId);
    });

    el.eyepieceShell.addEventListener('pointermove', (e) => {
      if (!draggingEye) return;
      const dy = e.clientY - eyeStartY;
      // Dragging DOWN brings the celestial body DOWN (increases Ho)
      setAltitude(eyeStartHo + dy / 16, true, true);
    });

    const endEye = (e) => {
      if (!draggingEye) return;
      draggingEye = false;
      try {
        el.eyepieceShell.releasePointerCapture(e.pointerId);
      } catch (_err) {}
    };
    el.eyepieceShell.addEventListener('pointerup', endEye);
    el.eyepieceShell.addEventListener('pointercancel', endEye);

    // 4. Coarse Slider & Precision Buttons
    el.altitudeSlider.addEventListener('input', () => {
      setAltitude(parseFloat(el.altitudeSlider.value), true, false);
    });

    const stepBindings = [
      [el.btnM5, -5, false],
      [el.btnM1, -1, false],
      [el.btnM01, -0.1, true],
      [el.btnP01, 0.1, true],
      [el.btnP1, 1, false],
      [el.btnP5, 5, false]
    ];
    stepBindings.forEach(([btn, delta, fine]) => {
      btn.addEventListener('click', () => setAltitude(state.ho + delta, true, fine));
    });
  }

  // --- Mode, Presets, Tabs & Guide ---
  function applyScenario({ mode, hemi = 'S', dec = 0, utcMinutes = 720, targetHo, startHo }) {
    state.mode = mode;
    state.hemi = hemi;
    state.declination = dec;
    state.utcMinutes = utcMinutes;
    state.targetHo = targetHo;
    state.wasLocked = false;
    el.chartPinTarget.setAttribute('visibility', 'hidden');
    setAltitude(startHo, false);
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    const tabs = [
      ['calc', el.tabCalc, el.panelCalc],
      ['guide', el.tabGuide, el.panelGuide],
      ['mission', el.tabMission, el.panelMission]
    ];
    tabs.forEach(([name, btn, panel]) => {
      const active = name === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      panel.classList.toggle('is-active', active);
    });

    if (tabName === 'mission') {
      loadMission(state.activeMissionIdx);
    } else {
      el.chartPinTarget.setAttribute('visibility', 'hidden');
      updateAllUI();
    }
  }

  // --- Mission Logic ---
  function renderMissionSelector() {
    el.missionList.innerHTML = '';
    MISSIONS.forEach((m, idx) => {
      const solved = state.solvedMissions.includes(m.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mission-pick-btn';
      if (idx === state.activeMissionIdx) btn.classList.add('is-active');
      if (solved) btn.classList.add('is-solved');
      btn.innerHTML = `<strong>${solved ? '✓ ' : ''}${m.shortTitle}</strong><span>${
        m.mode === 'sun' ? '正午太陽' : '夜間北極星'
      }</span>`;
      btn.addEventListener('click', () => loadMission(idx));
      el.missionList.appendChild(btn);
    });

    el.missionCompletedCount.textContent = `${state.solvedMissions.length} / ${MISSIONS.length} 座島嶼已發現`;
    el.missionScore.textContent = String(state.score);
  }

  function loadMission(idx) {
    state.activeMissionIdx = idx;
    const m = MISSIONS[idx];

    state.mode = m.mode;
    state.hemi = m.hemi;
    state.declination = m.declination;
    state.utcMinutes = m.utcMinutes;
    state.targetHo = m.targetHo;
    state.wasLocked = false;

    el.missionTitle.textContent = m.title;
    el.missionDesc.textContent = m.desc;
    el.missionBriefMode.textContent = m.mode === 'sun' ? '正午太陽' : '夜間北極星';
    el.missionBriefDec.textContent =
      m.mode === 'sun' ? `${m.declination >= 0 ? '+' : ''}${m.declination.toFixed(1)}°` : '仰角 ≈ 北緯';
    el.missionBriefUtc.textContent = formatUTC(m.utcMinutes);

    el.missionLonInput.value = '';
    el.missionLonDir.value = m.targetLon >= 0 ? 'E' : 'W';
    el.missionHintBox.hidden = true;
    el.missionHintBox.textContent = m.hint;
    el.missionFeedback.hidden = true;
    el.missionNextBtn.hidden = true;
    el.chartPinTarget.setAttribute('visibility', 'hidden');

    renderMissionSelector();
    setAltitude(m.startHo, false);
  }

  function submitMission() {
    const m = MISSIONS[state.activeMissionIdx];
    const lat = computeLatitude(state.ho, state.mode, state.declination, state.hemi);
    const lonMag = parseFloat(el.missionLonInput.value);

    el.missionFeedback.hidden = false;
    el.missionFeedback.classList.remove('is-success', 'is-error');

    if (!state.isLocked) {
      el.missionFeedback.classList.add('is-error');
      el.missionFeedback.textContent =
        '尚未完成步驟 1：請先調整六分儀高度角，讓目鏡中的天體對齊水平線並亮起 LOCKED！';
      playMissionResult(false);
      return;
    }

    if (Number.isNaN(lonMag) || lonMag < 0 || lonMag > 180) {
      el.missionFeedback.classList.add('is-error');
      el.missionFeedback.textContent =
        '請先在步驟 2 輸入你依格林威治時間差（每小時 15°）推算出的經度數值！';
      playMissionResult(false);
      return;
    }

    const userLon = lonMag * (el.missionLonDir.value === 'E' ? 1 : -1);
    const latErr = Math.abs(lat - m.targetLat);
    const lonErr = Math.abs(userLon - m.targetLon);

    if (latErr <= 0.8 && lonErr <= 2.5) {
      // Reveal Hidden Island on Chart!
      const tPt = lonLatToChart(m.targetLon, m.targetLat);
      el.chartPinTarget.setAttribute('visibility', 'visible');
      const circles = el.chartPinTarget.querySelectorAll('circle');
      circles.forEach((c) => {
        c.setAttribute('cx', tPt.x.toFixed(1));
        c.setAttribute('cy', tPt.y.toFixed(1));
      });
      el.chartIslandLabel.setAttribute('x', tPt.x.toFixed(1));
      el.chartIslandLabel.setAttribute('y', Math.max(18, tPt.y - 14).toFixed(1));
      el.chartIslandLabel.textContent = `★ ${m.islandName}`;

      const nmError = Math.round(Math.hypot(latErr, lonErr * Math.cos((m.targetLat * Math.PI) / 180)) * 60);
      const isNew = !state.solvedMissions.includes(m.id);
      if (isNew) {
        state.solvedMissions.push(m.id);
        state.score += nmError <= 25 ? 300 : 200;
        saveProgress();
      }

      el.missionFeedback.classList.add('is-success');
      el.missionFeedback.innerHTML = `<strong>定位成功！發現「${m.islandName}」</strong><br/>目標座標：${formatLat(
        m.targetLat
      )}, ${formatLon(m.targetLon)}（你的誤差約 ${nmError} 海里）${isNew ? ' · 獲得航行積分！' : ''}`;
      el.missionNextBtn.hidden = false;
      playMissionResult(true);
      renderMissionSelector();
    } else {
      el.missionFeedback.classList.add('is-error');
      el.missionFeedback.textContent = `經度誤差過大（目前輸入 ${formatLon(
        userLon
      )}）。請確認當地正午 ${formatUTC(m.utcMinutes)} 與 12:00 的小時差，每差 1 小時等於 15°；若需要可點擊「公式提示」。`;
      playMissionResult(false);
    }
  }

  // --- Wire All Event Listeners ---
  function init() {
    loadProgress();
    buildSextantArcScale();
    bindInstrumentInteractions();

    // Audio toggles
    el.muteToggle.addEventListener('click', () => {
      state.muted = !state.muted;
      el.muteToggle.classList.toggle('is-muted', state.muted);
      el.muteToggle.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
      el.muteLabel.textContent = state.muted ? '已靜音' : '音效開啟';
      syncOceanMute();
    });

    el.oceanToggle.addEventListener('click', () => {
      state.oceanOn = !state.oceanOn;
      el.oceanToggle.classList.toggle('is-active', state.oceanOn);
      el.oceanToggle.setAttribute('aria-pressed', state.oceanOn ? 'true' : 'false');
      el.oceanLabel.textContent = state.oceanOn ? '海浪音：開' : '海浪音：關';
      if (state.oceanOn) startOceanSound();
      else stopOceanSound();
    });

    // Sight modes
    el.modeSun.addEventListener('click', () => {
      if (state.mode === 'sun') return;
      state.mode = 'sun';
      state.targetHo = 72.0;
      state.wasLocked = false;
      playRatchetClick(false);
      updateAllUI();
    });

    el.modePolaris.addEventListener('click', () => {
      if (state.mode === 'polaris') return;
      state.mode = 'polaris';
      state.targetHo = 32.5;
      state.wasLocked = false;
      playRatchetClick(false);
      updateAllUI();
    });

    // Tabs
    el.tabCalc.addEventListener('click', () => switchTab('calc'));
    el.tabGuide.addEventListener('click', () => switchTab('guide'));
    el.tabMission.addEventListener('click', () => switchTab('mission'));

    // Calculator inputs
    el.declinationSlider.addEventListener('input', () => {
      state.declination = parseFloat(el.declinationSlider.value);
      updateAllUI();
    });

    el.hemiSelect.addEventListener('change', () => {
      state.hemi = el.hemiSelect.value;
      updateAllUI();
    });

    el.utcSlider.addEventListener('input', () => {
      state.utcMinutes = parseInt(el.utcSlider.value, 10);
      playRatchetClick(true);
      updateAllUI();
    });

    // Quick Sea Presets
    el.presetTaiwan.addEventListener('click', () => {
      applyScenario({ mode: 'sun', hemi: 'S', dec: 15.0, utcMinutes: 234, targetHo: 80.0, startHo: 74.0 });
      playRatchetClick(false);
    });

    el.presetHawaii.addEventListener('click', () => {
      applyScenario({ mode: 'sun', hemi: 'S', dec: -5.0, utcMinutes: 1340, targetHo: 65.0, startHo: 59.0 });
      playRatchetClick(false);
    });

    el.presetAtlantic.addEventListener('click', () => {
      applyScenario({ mode: 'polaris', hemi: 'S', dec: 0, utcMinutes: 980, targetHo: 32.3, startHo: 27.5 });
      playRatchetClick(false);
    });

    el.presetCapetown.addEventListener('click', () => {
      // Cape Town ~ 34.0° S, 18.5° E -> 10:46 UTC (646 min), Dec -10°, Sun North -> Ho = 66°
      applyScenario({ mode: 'sun', hemi: 'N', dec: -10.0, utcMinutes: 646, targetHo: 66.0, startHo: 60.0 });
      playRatchetClick(false);
    });

    // Interactive Guide Demos
    el.guideDemo1.addEventListener('click', () => {
      applyScenario({ mode: 'polaris', hemi: 'S', dec: 0, utcMinutes: 160, targetHo: 35.0, startHo: 35.0 });
      switchTab('calc');
    });

    el.guideDemo2.addEventListener('click', () => {
      applyScenario({ mode: 'sun', hemi: 'S', dec: 10.0, utcMinutes: 240, targetHo: 76.5, startHo: 76.5 });
      switchTab('calc');
    });

    el.guideDemo3.addEventListener('click', () => {
      applyScenario({ mode: 'sun', hemi: 'S', dec: 15.0, utcMinutes: 234, targetHo: 80.0, startHo: 80.0 });
      switchTab('calc');
    });

    // Mission Controls
    el.missionLonInput.addEventListener('input', () => updateAllUI());
    el.missionLonDir.addEventListener('change', () => updateAllUI());
    el.missionHintBtn.addEventListener('click', () => {
      el.missionHintBox.hidden = !el.missionHintBox.hidden;
    });
    el.missionSubmitBtn.addEventListener('click', submitMission);
    el.missionNextBtn.addEventListener('click', () => {
      loadMission((state.activeMissionIdx + 1) % MISSIONS.length);
    });

    renderMissionSelector();
    updateAllUI();
    requestAnimationFrame(renderEyepiece);
  }

  init();
})();
