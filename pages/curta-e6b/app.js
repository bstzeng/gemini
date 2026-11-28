(() => {
  'use strict';

  const STORAGE_KEY = 'gemini_curta_e6b_v1';

  // --- Curta Challenges ---
  const CURTA_CHALLENGES = [
    {
      id: 'c1',
      title: '關卡 1：經典 5 圈乘法',
      desc: '利用載架平移（×1 與 ×10），在 5 圈以內精準算出 125 × 23！',
      expr: '125 × 23',
      target: 2875,
      maxCranks: 5,
      hint: '先按歸零環並將滑桿設為 000125：在 ×1 搖 3 圈（得 375），再切換至 ×10 搖 2 圈（加 2,500 = 2,875），剛好 5 圈！'
    },
    {
      id: 'c2',
      title: '關卡 2：三圈快速結算',
      desc: '用最少的旋轉次數計算 340 × 12，感受階梯鼓輪十進位平移的威力。',
      expr: '340 × 12',
      target: 4080,
      maxCranks: 3,
      hint: '滑桿設為 000340：在 ×1 搖 2 圈（得 680），切到 ×10 搖 1 圈（加 3,400 = 4,080），僅需 3 圈！'
    },
    {
      id: 'c3',
      title: '關卡 3：高手捷徑乘法（加減混用！）',
      desc: '如果用純加法算 42 × 19 需要 1 + 9 = 10 圈！試著利用「拉起減法套筒 (−)」在 3 圈內解開 42 × 19！',
      expr: '42 × 19',
      target: 798,
      maxCranks: 3,
      hint: '把 19 想成「20 − 1」！滑桿設 000042：先於 ×10 加法 (+) 搖 2 圈得 840；再切換減法 (−) 於 ×1 搖 1 圈減去 42，即得 798（只用 3 圈）！'
    },
    {
      id: 'c4',
      title: '關卡 4：跨百位數高速運算',
      desc: '挑戰三位數乘數：計算 256 × 104，善用 ×100 載架檔位在 5 圈內完成！',
      expr: '256 × 104',
      target: 26624,
      maxCranks: 5,
      hint: '滑桿設為 000256：先切到 ×100 加法搖 1 圈（得 25,600），再切回 ×1 搖 4 圈（加 1,024 = 26,624），總計 5 圈！'
    }
  ];

  // --- E6B Aviation Challenges ---
  const E6B_CHALLENGES = [
    {
      id: 'e1',
      title: '航空任務 1：巡航航程估算',
      desc: '飛機保持地速 120 kt 巡航 45 分鐘。請旋轉銀色內盤將 ▲ 60 對準外圈 12（代表 120），再用紅線對準內圈 45，讀出飛行距離！',
      mode: 'speed',
      targetRate: 120,
      given1: '120 kt',
      given2: '45 分鐘',
      ask: '飛行距離 (NM)',
      unit: 'NM',
      answer: 90,
      tolerance: 1.5,
      hint: '將 ▲ 60 對準外圈 12（120 kt），移動紅線對準內圈 45 分鐘，外圈紅線處即指向 90 NM！'
    },
    {
      id: 'e2',
      title: '航空任務 2：短程進場距離',
      desc: '客機以 150 kt 地速飛向進場點，預計飛行 24 分鐘。請在 E6B 上對齊 ▲ 60 至 15（150 kt），並查出這段距離。',
      mode: 'speed',
      targetRate: 150,
      given1: '150 kt',
      given2: '24 分鐘',
      ask: '飛行距離 (NM)',
      unit: 'NM',
      answer: 60,
      tolerance: 1.5,
      hint: '▲ 60 對準外圈 15（150 kt），紅線移至內圈 24 分鐘，外圈直接對齊 60 NM！'
    },
    {
      id: 'e3',
      title: '航空任務 3：長程燃油規劃',
      desc: '單引擎螺旋槳飛機每小時耗油 12 GPH，預計飛行 75 分鐘（1 小時 15 分）。請切換至耗油率模式並算出總耗油量！',
      mode: 'fuel',
      targetRate: 12,
      given1: '12 GPH',
      given2: '75 分鐘',
      ask: '總耗油量 (GAL)',
      unit: 'GAL',
      answer: 15,
      tolerance: 0.5,
      hint: '將 ▲ 60 對準外圈 12（12 GPH），紅線移至內圈 75（75 分鐘），外圈即讀出 15 GAL！'
    },
    {
      id: 'e4',
      title: '航空任務 4：剩餘抵達時間反推',
      desc: '飛機地速 180 kt，距離目的地機場尚有 75 NM。請將 ▲ 60 對準外圈 18（180 kt），並把紅線移至外圈 75，從內圈讀出還需幾分鐘抵達！',
      mode: 'speed',
      targetRate: 180,
      given1: '180 kt',
      given2: '剩餘 75 NM',
      ask: '所需時間 (min)',
      unit: 'min',
      answer: 25,
      tolerance: 1.0,
      hint: '▲ 60 對準外圈 18（180 kt），旋轉紅線讓外圈讀數落在 75 NM，內圈紅線處正是 25 分鐘！'
    }
  ];

  // --- Application State ---
  const state = {
    instrument: 'curta', // 'curta' | 'e6b'
    muted: false,
    score: 0,
    solvedCurta: [],
    solvedE6b: [],

    curta: {
      digits: [0, 0, 0, 1, 2, 5], // 6 setting sliders (10^5 .. 10^0)
      result: 0,                  // 8-digit result register
      counter: 0,                 // 6-digit revolution counter
      carriageMult: 1,            // 1 | 10 | 100 | 1000
      mode: 'add',                // 'add' | 'sub'
      cranksUsed: 0,
      isCranking: false,
      history: [],
      tab: 'guide',               // 'guide' | 'challenge'
      challengeIdx: 0,
      demoStage: 0
    },

    e6b: {
      mode: 'speed',              // 'speed' | 'fuel'
      wheelAngle: 0,              // degrees clockwise (0..360)
      hairlineAngle: 0,           // degrees clockwise from 12 o'clock (0..360)
      tab: 'guide',               // 'guide' | 'challenge'
      challengeIdx: 0
    }
  };

  // --- Persistence ---
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p.score === 'number') state.score = p.score;
      if (Array.isArray(p.solvedCurta)) state.solvedCurta = p.solvedCurta;
      if (Array.isArray(p.solvedE6b)) state.solvedE6b = p.solvedE6b;
    } catch (_err) {}
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          score: state.score,
          solvedCurta: state.solvedCurta,
          solvedE6b: state.solvedE6b
        })
      );
    } catch (_err) {}
  }

  // --- DOM References ---
  const el = {
    muteToggle: document.getElementById('mute-toggle'),
    muteLabel: document.getElementById('mute-label'),
    switchCurta: document.getElementById('switch-curta'),
    switchE6b: document.getElementById('switch-e6b'),
    sectionCurta: document.getElementById('section-curta'),
    sectionE6b: document.getElementById('section-e6b'),
    globalScore: document.getElementById('global-score'),

    // Curta DOM
    curtaCrankTrigger: document.getElementById('curta-crank-trigger'),
    curtaCrankSvg: document.getElementById('curta-crank-svg'),
    curtaShaftGroup: document.getElementById('curta-shaft-group'),
    curtaSubRing: document.getElementById('curta-sub-ring'),
    curtaCrankRotor: document.getElementById('curta-crank-rotor'),
    curtaCrankBtn: document.getElementById('curta-crank-btn'),
    curtaModeAdd: document.getElementById('curta-mode-add'),
    curtaModeSub: document.getElementById('curta-mode-sub'),
    curtaResultText: document.getElementById('curta-result-text'),
    curtaResultDrums: document.getElementById('curta-result-drums'),
    curtaCounterText: document.getElementById('curta-counter-text'),
    curtaCounterDrums: document.getElementById('curta-counter-drums'),
    pos1: document.getElementById('pos-1'),
    pos10: document.getElementById('pos-10'),
    pos100: document.getElementById('pos-100'),
    pos1000: document.getElementById('pos-1000'),
    curtaClearBtn: document.getElementById('curta-clear-btn'),
    curtaSettingReadout: document.getElementById('curta-setting-readout'),
    curtaCrankCount: document.getElementById('curta-crank-count'),
    curtaResetSliders: document.getElementById('curta-reset-sliders'),
    curtaSlidersGrid: document.getElementById('curta-sliders-grid'),

    curtaTabGuide: document.getElementById('curta-tab-guide'),
    curtaTabChallenge: document.getElementById('curta-tab-challenge'),
    curtaPanelGuide: document.getElementById('curta-panel-guide'),
    curtaPanelChallenge: document.getElementById('curta-panel-challenge'),
    curtaDemoStart: document.getElementById('curta-demo-start'),
    curtaDemoStep: document.getElementById('curta-demo-step'),
    curtaWalkthroughSteps: document.getElementById('curta-walkthrough-steps'),
    curtaWalkthroughStatus: document.getElementById('curta-walkthrough-status'),
    curtaClearLog: document.getElementById('curta-clear-log'),
    curtaHistoryLog: document.getElementById('curta-history-log'),

    curtaChallengeProgress: document.getElementById('curta-challenge-progress'),
    curtaChallengePills: document.getElementById('curta-challenge-pills'),
    curtaChTitle: document.getElementById('curta-ch-title'),
    curtaChDesc: document.getElementById('curta-ch-desc'),
    curtaChExpr: document.getElementById('curta-ch-expr'),
    curtaChTarget: document.getElementById('curta-ch-target'),
    curtaChMaxcranks: document.getElementById('curta-ch-maxcranks'),
    curtaChLiveRes: document.getElementById('curta-ch-live-res'),
    curtaChLiveCranks: document.getElementById('curta-ch-live-cranks'),
    curtaChallengeVerify: document.getElementById('curta-challenge-verify'),
    curtaChallengeHintBtn: document.getElementById('curta-challenge-hint-btn'),
    curtaChallengeNext: document.getElementById('curta-challenge-next'),
    curtaChallengeHint: document.getElementById('curta-challenge-hint'),
    curtaChallengeFeedback: document.getElementById('curta-challenge-feedback'),

    // E6B DOM
    e6bSvg: document.getElementById('e6b-svg'),
    e6bOuterTicks: document.getElementById('e6b-outer-ticks'),
    e6bInnerWheel: document.getElementById('e6b-inner-wheel'),
    e6bInnerTicks: document.getElementById('e6b-inner-ticks'),
    e6bHairlineGroup: document.getElementById('e6b-hairline-group'),
    e6bHairlineHandle: document.getElementById('e6b-hairline-handle'),

    e6bModeSpeed: document.getElementById('e6b-mode-speed'),
    e6bModeFuel: document.getElementById('e6b-mode-fuel'),
    e6bFormulaPill: document.getElementById('e6b-formula-pill'),
    e6bReadRate: document.getElementById('e6b-read-rate'),
    e6bReadRateScale: document.getElementById('e6b-read-rate-scale'),
    e6bReadTime: document.getElementById('e6b-read-time'),
    e6bReadTimeHm: document.getElementById('e6b-read-time-hm'),
    e6bReadResult: document.getElementById('e6b-read-result'),
    e6bReadResultScale: document.getElementById('e6b-read-result-scale'),
    e6bRateLabel: document.getElementById('e6b-rate-label'),
    e6bRateSlider: document.getElementById('e6b-rate-slider'),
    e6bTimeSlider: document.getElementById('e6b-time-slider'),

    e6bTabGuide: document.getElementById('e6b-tab-guide'),
    e6bTabChallenge: document.getElementById('e6b-tab-challenge'),
    e6bPanelGuide: document.getElementById('e6b-panel-guide'),
    e6bPanelChallenge: document.getElementById('e6b-panel-challenge'),
    e6bDemo1: document.getElementById('e6b-demo-1'),
    e6bDemo2: document.getElementById('e6b-demo-2'),

    e6bChallengeProgress: document.getElementById('e6b-challenge-progress'),
    e6bChallengePills: document.getElementById('e6b-challenge-pills'),
    e6bChTitle: document.getElementById('e6b-ch-title'),
    e6bChDesc: document.getElementById('e6b-ch-desc'),
    e6bChGiven1: document.getElementById('e6b-ch-given1'),
    e6bChGiven2: document.getElementById('e6b-ch-given2'),
    e6bChAsk: document.getElementById('e6b-ch-ask'),
    e6bChAlignStatus: document.getElementById('e6b-ch-align-status'),
    e6bAnswerInput: document.getElementById('e6b-answer-input'),
    e6bAnswerUnit: document.getElementById('e6b-answer-unit'),
    e6bChallengeVerify: document.getElementById('e6b-challenge-verify'),
    e6bChallengeHintBtn: document.getElementById('e6b-challenge-hint-btn'),
    e6bChallengeNext: document.getElementById('e6b-challenge-next'),
    e6bChallengeHint: document.getElementById('e6b-challenge-hint'),
    e6bChallengeFeedback: document.getElementById('e6b-challenge-feedback')
  };

  // --- Web Audio Mechanical Sound Synthesizer ---
  let audioCtx = null;
  let lastVernierMs = 0;

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playMetallicImpulse(ctx, when, freq, vol, dur) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.35), when + dur);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + dur + 0.01);
  }

  function playDetentClick(pitch = 1480) {
    if (state.muted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    playMetallicImpulse(ctx, ctx.currentTime, pitch, 0.095, 0.022);
  }

  function playCurtaCrankRatchet(isSub = false) {
    if (state.muted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const base = ctx.currentTime;
    // 9-tooth Leibniz stepped-drum gear train ratchet cadence
    const toothCount = 9;
    for (let i = 0; i < toothCount; i++) {
      const offset = 0.02 + i * 0.032;
      const pitch = (isSub ? 980 : 1220) + (i % 3) * 190 + i * 28;
      playMetallicImpulse(ctx, base + offset, pitch, 0.085, 0.024);
    }
    // End-of-revolution solid detent stop clack
    playMetallicImpulse(ctx, base + 0.34, 620, 0.14, 0.045);
    playMetallicImpulse(ctx, base + 0.345, 1950, 0.07, 0.025);
  }

  function playClearSweep() {
    if (state.muted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const base = ctx.currentTime;
    for (let i = 0; i < 7; i++) {
      playMetallicImpulse(ctx, base + i * 0.028, 1700 - i * 110, 0.075, 0.024);
    }
  }

  function playVernierTick() {
    if (state.muted) return;
    const now = performance.now();
    if (now - lastVernierMs < 32) return;
    lastVernierMs = now;
    const ctx = ensureAudio();
    if (!ctx) return;
    playMetallicImpulse(ctx, ctx.currentTime, 2250, 0.045, 0.014);
  }

  function playFeedbackTone(ok) {
    if (state.muted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const seq = ok ? [523.25, 659.25, 783.99] : [293.66, 246.94];
    seq.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t + idx * 0.085);
      gain.gain.setValueAtTime(0.0001, t + idx * 0.085);
      gain.gain.linearRampToValueAtTime(ok ? 0.095 : 0.045, t + idx * 0.085 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.085 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.085);
      osc.stop(t + idx * 0.085 + 0.36);
    });
  }

  // =========================================================
  // INSTRUMENT 1: CURTA TYPE I LOGIC & INTERACTIONS
  // =========================================================
  function getCurtaSettingValue() {
    return state.curta.digits.reduce((acc, d) => acc * 10 + d, 0);
  }

  function setCurtaSettingValue(num) {
    const clamped = Math.max(0, Math.min(999999, Math.floor(num)));
    const str = String(clamped).padStart(6, '0');
    state.curta.digits = str.split('').map((c) => parseInt(c, 10));
    renderCurtaSliders();
    updateCurtaUI();
  }

  function buildCurtaDrums() {
    el.curtaResultDrums.innerHTML = '';
    for (let i = 0; i < 8; i++) {
      const cell = document.createElement('div');
      cell.className = 'drum-cell';
      cell.textContent = '0';
      el.curtaResultDrums.appendChild(cell);
    }

    el.curtaCounterDrums.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const cell = document.createElement('div');
      cell.className = 'drum-cell';
      cell.textContent = '0';
      el.curtaCounterDrums.appendChild(cell);
    }
  }

  function buildCurtaSliders() {
    const powers = ['10⁵', '10⁴', '10³', '10²', '10¹', '10⁰'];
    el.curtaSlidersGrid.innerHTML = '';

    for (let col = 0; col < 6; col++) {
      const wrap = document.createElement('div');
      wrap.className = 'slider-col';

      const pLabel = document.createElement('span');
      pLabel.className = 'slider-power';
      pLabel.textContent = powers[col];

      const win = document.createElement('div');
      win.className = 'slider-digit-win';
      win.dataset.col = String(col);
      win.textContent = String(state.curta.digits[col]);

      const track = document.createElement('div');
      track.className = 'slider-track';
      track.dataset.col = String(col);

      const knob = document.createElement('div');
      knob.className = 'slider-knob';
      track.appendChild(knob);

      for (let d = 0; d <= 9; d++) {
        const stop = document.createElement('div');
        stop.className = 'slider-stop';
        stop.textContent = String(d);
        track.appendChild(stop);
      }

      // Pointer drag & tap directly on track
      let dragging = false;
      const pickDigitFromPointer = (clientY) => {
        const rect = track.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(0.999, (clientY - rect.top) / rect.height));
        const digit = Math.min(9, Math.max(0, Math.floor(ratio * 10)));
        if (state.curta.digits[col] !== digit) {
          state.curta.digits[col] = digit;
          playDetentClick(1350 + digit * 65);
          renderCurtaSliders();
          updateCurtaUI();
        }
      };

      track.addEventListener('pointerdown', (e) => {
        dragging = true;
        track.setPointerCapture(e.pointerId);
        pickDigitFromPointer(e.clientY);
      });
      track.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        pickDigitFromPointer(e.clientY);
      });
      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        try {
          track.releasePointerCapture(e.pointerId);
        } catch (_err) {}
      };
      track.addEventListener('pointerup', endDrag);
      track.addEventListener('pointercancel', endDrag);

      const nudgeRow = document.createElement('div');
      nudgeRow.className = 'slider-nudge-row';

      const btnDec = document.createElement('button');
      btnDec.type = 'button';
      btnDec.className = 'nudge-btn';
      btnDec.textContent = '−';
      btnDec.setAttribute('aria-label', `第 ${col + 1} 位減一`);
      btnDec.addEventListener('click', () => {
        if (state.curta.digits[col] > 0) {
          state.curta.digits[col] -= 1;
          playDetentClick(1300 + state.curta.digits[col] * 60);
          renderCurtaSliders();
          updateCurtaUI();
        }
      });

      const btnInc = document.createElement('button');
      btnInc.type = 'button';
      btnInc.className = 'nudge-btn';
      btnInc.textContent = '+';
      btnInc.setAttribute('aria-label', `第 ${col + 1} 位加一`);
      btnInc.addEventListener('click', () => {
        if (state.curta.digits[col] < 9) {
          state.curta.digits[col] += 1;
          playDetentClick(1350 + state.curta.digits[col] * 60);
          renderCurtaSliders();
          updateCurtaUI();
        }
      });

      nudgeRow.appendChild(btnDec);
      nudgeRow.appendChild(btnInc);

      wrap.appendChild(pLabel);
      wrap.appendChild(win);
      wrap.appendChild(track);
      wrap.appendChild(nudgeRow);
      el.curtaSlidersGrid.appendChild(wrap);
    }

    renderCurtaSliders();
  }

  function renderCurtaSliders() {
    const cols = el.curtaSlidersGrid.querySelectorAll('.slider-col');
    cols.forEach((colEl, idx) => {
      const digit = state.curta.digits[idx];
      const win = colEl.querySelector('.slider-digit-win');
      const knob = colEl.querySelector('.slider-knob');
      const stops = colEl.querySelectorAll('.slider-stop');
      win.textContent = String(digit);
      // 176px track with 4px top/bottom padding -> 168px usable, 10 stops -> 16.6px spacing
      knob.style.top = `${3 + digit * 16.6}px`;
      stops.forEach((s, d) => s.classList.toggle('is-selected', d === digit));
    });

    const valStr = state.curta.digits.join('');
    el.curtaSettingReadout.textContent = `${valStr.slice(0, 3)},${valStr.slice(3)}`;
  }

  function setCurtaMode(mode) {
    state.curta.mode = mode;
    playDetentClick(mode === 'sub' ? 920 : 1180);
    updateCurtaUI();
  }

  function setCurtaCarriage(mult) {
    state.curta.carriageMult = mult;
    playDetentClick(1620);
    updateCurtaUI();
  }

  function crankCurta() {
    if (state.curta.isCranking) return;
    state.curta.isCranking = true;

    const setting = getCurtaSettingValue();
    const mult = state.curta.carriageMult;
    const sign = state.curta.mode === 'add' ? 1 : -1;
    const delta = setting * mult * sign;

    // Trigger CSS 360° crank animation & gear sound
    el.curtaCrankRotor.classList.remove('is-cranking');
    void el.curtaCrankRotor.offsetWidth;
    el.curtaCrankRotor.classList.add('is-cranking');
    playCurtaCrankRatchet(sign < 0);

    // Update mechanical registers with wrap-around (8-digit result, 6-digit counter)
    const RES_MOD = 100000000;
    const CNT_MOD = 1000000;
    state.curta.result = ((state.curta.result + delta) % RES_MOD + RES_MOD) % RES_MOD;
    state.curta.counter = ((state.curta.counter + sign * mult) % CNT_MOD + CNT_MOD) % CNT_MOD;
    state.curta.cranksUsed += 1;

    const opSign = sign > 0 ? '+' : '−';
    state.curta.history.unshift({
      op: `${opSign} ${setting.toLocaleString()} × ${mult}`,
      res: state.curta.result.toLocaleString(),
      crank: state.curta.cranksUsed
    });
    if (state.curta.history.length > 20) state.curta.history.pop();

    setTimeout(() => {
      state.curta.isCranking = false;
      el.curtaCrankRotor.classList.remove('is-cranking');
    }, 390);

    updateCurtaUI(true);
  }

  function clearCurtaRegisters() {
    state.curta.result = 0;
    state.curta.counter = 0;
    state.curta.cranksUsed = 0;
    playClearSweep();
    updateCurtaUI(true);
  }

  function updateCurtaUI(bumpDrums = false) {
    const c = state.curta;

    // Shaft Add/Sub position
    const isSub = c.mode === 'sub';
    el.curtaShaftGroup.classList.toggle('is-sub', isSub);
    el.curtaSubRing.setAttribute('opacity', isSub ? '0.95' : '0.18');
    el.curtaModeAdd.classList.toggle('is-active', !isSub);
    el.curtaModeSub.classList.toggle('is-sub-active', isSub);

    // Carriage Position Pills
    [
      [1, el.pos1],
      [10, el.pos10],
      [100, el.pos100],
      [1000, el.pos1000]
    ].forEach(([m, btn]) => {
      btn.classList.toggle('is-active', c.carriageMult === m);
    });

    // Update 8-digit Result Drums
    const resStr = String(c.result).padStart(8, '0');
    const resCells = el.curtaResultDrums.children;
    for (let i = 0; i < 8; i++) {
      if (resCells[i].textContent !== resStr[i]) {
        resCells[i].textContent = resStr[i];
        if (bumpDrums) {
          resCells[i].classList.remove('is-bumped');
          void resCells[i].offsetWidth;
          resCells[i].classList.add('is-bumped');
        }
      }
    }
    el.curtaResultText.textContent = c.result.toLocaleString();

    // Update 6-digit Revolution Counter Drums
    const cntStr = String(c.counter).padStart(6, '0');
    const cntCells = el.curtaCounterDrums.children;
    for (let i = 0; i < 6; i++) {
      if (cntCells[i].textContent !== cntStr[i]) {
        cntCells[i].textContent = cntStr[i];
        if (bumpDrums) {
          cntCells[i].classList.remove('is-bumped');
          void cntCells[i].offsetWidth;
          cntCells[i].classList.add('is-bumped');
        }
      }
    }
    el.curtaCounterText.textContent = c.counter.toLocaleString();
    el.curtaCrankCount.textContent = String(c.cranksUsed);

    // Operation Log
    if (c.history.length === 0) {
      el.curtaHistoryLog.innerHTML = '<li class="is-empty">尚未搖動手把…</li>';
    } else {
      el.curtaHistoryLog.innerHTML = c.history
        .map((h) => `<li><span>#${h.crank} ${h.op}</span><strong>= ${h.res}</strong></li>`)
        .join('');
    }

    // Guided 125 × 23 Walkthrough Live Tracker
    const settingVal = getCurtaSettingValue();
    const step1Ok = settingVal === 125;
    const step2Ok = step1Ok && (c.result === 375 || c.result === 1625 || c.result === 2875);
    const step3Ok = step1Ok && c.result === 2875 && c.cranksUsed <= 5;

    const lis = el.curtaWalkthroughSteps.querySelectorAll('li');
    lis[0].classList.toggle('is-done', step1Ok);
    lis[1].classList.toggle('is-done', step2Ok);
    lis[2].classList.toggle('is-done', step3Ok);

    if (step3Ok) {
      el.curtaWalkthroughStatus.textContent = `🎉 太棒了！你只用了 ${c.cranksUsed} 圈就算出 125 × 23 = 2,875（計數器顯示 23）！`;
    } else if (step2Ok) {
      el.curtaWalkthroughStatus.textContent =
        c.carriageMult === 10
          ? `已切換至 ×10！請再搖動手把直到結果變成 2,875（目前 ${c.result.toLocaleString()}）。`
          : '完成個位數 ×3！現在請點擊載架「×10」再搖 2 圈！';
    } else if (step1Ok) {
      el.curtaWalkthroughStatus.textContent = `滑桿已設好 125！請保持在 ×1、加法 (+)，搖動手把 3 圈（目前 ${c.result}）。`;
    } else {
      el.curtaWalkthroughStatus.textContent = '請將下方設定滑桿調為 000,125（或點擊「重設並開始」）。';
    }

    // Live Curta Challenge Readout
    el.curtaChLiveRes.textContent = c.result.toLocaleString();
    el.curtaChLiveCranks.textContent = String(c.cranksUsed);
    el.globalScore.textContent = String(state.score);
  }

  function runCurtaDemoStep() {
    const c = state.curta;
    const setting = getCurtaSettingValue();
    if (setting !== 125 || c.result > 2875 || c.result === 2875) {
      clearCurtaRegisters();
      setCurtaMode('add');
      setCurtaCarriage(1);
      setCurtaSettingValue(125);
      return;
    }
    if (c.result < 375) {
      setCurtaMode('add');
      setCurtaCarriage(1);
      crankCurta();
    } else if (c.carriageMult !== 10) {
      setCurtaCarriage(10);
    } else if (c.result < 2875) {
      setCurtaMode('add');
      crankCurta();
    }
  }

  // --- Curta Challenges ---
  function renderCurtaChallengePills() {
    el.curtaChallengePills.innerHTML = '';
    CURTA_CHALLENGES.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-pill';
      if (idx === state.curta.challengeIdx) btn.classList.add('is-active');
      if (state.solvedCurta.includes(ch.id)) btn.classList.add('is-solved');
      btn.textContent = String(idx + 1);
      btn.addEventListener('click', () => loadCurtaChallenge(idx));
      el.curtaChallengePills.appendChild(btn);
    });
    el.curtaChallengeProgress.textContent = `${state.solvedCurta.length} / ${CURTA_CHALLENGES.length} 關完成`;
  }

  function loadCurtaChallenge(idx) {
    state.curta.challengeIdx = idx;
    const ch = CURTA_CHALLENGES[idx];
    el.curtaChTitle.textContent = ch.title;
    el.curtaChDesc.textContent = ch.desc;
    el.curtaChExpr.textContent = ch.expr;
    el.curtaChTarget.textContent = ch.target.toLocaleString();
    el.curtaChMaxcranks.textContent = `≤ ${ch.maxCranks} 圈`;
    el.curtaChallengeHint.textContent = ch.hint;
    el.curtaChallengeHint.hidden = true;
    el.curtaChallengeFeedback.hidden = true;
    el.curtaChallengeNext.hidden = true;
    renderCurtaChallengePills();
    clearCurtaRegisters();
  }

  function verifyCurtaChallenge() {
    const ch = CURTA_CHALLENGES[state.curta.challengeIdx];
    const res = state.curta.result;
    const cranks = state.curta.cranksUsed;

    el.curtaChallengeFeedback.hidden = false;
    el.curtaChallengeFeedback.classList.remove('is-success', 'is-error');

    if (res !== ch.target) {
      el.curtaChallengeFeedback.classList.add('is-error');
      el.curtaChallengeFeedback.textContent = `目前結果為 ${res.toLocaleString()}，尚未等於目標 ${ch.target.toLocaleString()}。可按「歸零環」重試或查看「捷徑提示」！`;
      playFeedbackTone(false);
      return;
    }

    const optimal = cranks <= ch.maxCranks;
    const isNew = !state.solvedCurta.includes(ch.id);
    if (isNew) {
      state.solvedCurta.push(ch.id);
      state.score += optimal ? 250 : 150;
      saveProgress();
    }

    el.curtaChallengeFeedback.classList.add('is-success');
    el.curtaChallengeFeedback.innerHTML = optimal
      ? `<strong>★ 金牌通關！</strong> 你只用了 <strong>${cranks} 圈</strong>（上限 ${ch.maxCranks} 圈）精準算出 ${ch.expr} = ${ch.target.toLocaleString()}！`
      : `<strong>✓ 計算正確！</strong> 算出 ${ch.target.toLocaleString()}，但用了 ${cranks} 圈（金牌標準為 ≤ ${ch.maxCranks} 圈，善用載架平移與減法可更省力！）。`;

    el.curtaChallengeNext.hidden = false;
    playFeedbackTone(true);
    renderCurtaChallengePills();
    updateCurtaUI();
  }

  // =========================================================
  // INSTRUMENT 2: E6B CIRCULAR LOGARITHMIC SLIDE RULE
  // =========================================================
  function logAngle(val) {
    // Maps any positive value to 0..360 on a 1-decade logarithmic circle (10 -> 0°)
    const log = Math.log10(val);
    const frac = ((log % 1) + 1) % 1;
    return frac * 360;
  }

  function angleToScale10(deg) {
    const norm = ((deg % 360) + 360) % 360;
    return 10 * Math.pow(10, norm / 360);
  }

  function normalizeDeg(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function angularDiff(a, b) {
    const d = Math.abs(normalizeDeg(a) - normalizeDeg(b));
    return Math.min(d, 360 - d);
  }

  function buildE6bScales() {
    const ns = 'http://www.w3.org/2000/svg';
    const cx = 260;
    const cy = 260;

    // Helper to draw radial tick on outer or inner scale
    function addTick(parent, val, r1, r2, stroke, width) {
      const deg = logAngle(val);
      const rad = ((deg - 90) * Math.PI) / 180;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (cx + r1 * Math.cos(rad)).toFixed(2));
      line.setAttribute('y1', (cy + r1 * Math.sin(rad)).toFixed(2));
      line.setAttribute('x2', (cx + r2 * Math.cos(rad)).toFixed(2));
      line.setAttribute('y2', (cy + r2 * Math.sin(rad)).toFixed(2));
      line.setAttribute('stroke', stroke);
      line.setAttribute('stroke-width', width);
      parent.appendChild(line);
    }

    function addLabel(parent, val, rText, textStr, color, size = '10.5') {
      const deg = logAngle(val);
      const rad = ((deg - 90) * Math.PI) / 180;
      const tx = cx + rText * Math.cos(rad);
      const ty = cy + rText * Math.sin(rad);
      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute('x', tx.toFixed(1));
      txt.setAttribute('y', ty.toFixed(1));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('dominant-baseline', 'middle');
      txt.setAttribute('fill', color);
      txt.setAttribute('font-family', 'JetBrains Mono, monospace');
      txt.setAttribute('font-size', size);
      txt.setAttribute('font-weight', '700');
      txt.setAttribute('transform', `rotate(${deg.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})`);
      txt.textContent = textStr;
      parent.appendChild(txt);
    }

    const outerFrag = document.createDocumentFragment();
    const innerFrag = document.createDocumentFragment();

    // Generate authentic logarithmic subdivisions from 10 to 99.5
    const ranges = [
      { start: 10, end: 20, step: 0.2, major: 1, mid: 0.5 },
      { start: 20, end: 40, step: 0.5, major: 5, mid: 1 },
      { start: 40, end: 100, step: 1, major: 5, mid: 5 }
    ];

    ranges.forEach(({ start, end, step, major, mid }) => {
      for (let v = start; v < end - 0.001; v += step) {
        const rounded = Math.round(v * 10) / 10;
        const isMajor = Math.abs(rounded % major) < 0.01 || Math.abs(rounded % major - major) < 0.01;
        const isMid = !isMajor && (Math.abs(rounded % mid) < 0.01 || Math.abs(rounded % mid - mid) < 0.01);

        // Outer scale ticks (pointing outward from r=184)
        const oLen = isMajor ? 16 : isMid ? 11 : 6.5;
        addTick(outerFrag, rounded, 184, 184 + oLen, '#0f172a', isMajor ? '1.5' : isMid ? '1.0' : '0.6');

        // Inner scale ticks (pointing inward from r=182)
        const iLen = isMajor ? 15 : isMid ? 10 : 6;
        addTick(innerFrag, rounded, 182, 182 - iLen, '#0f172a', isMajor ? '1.5' : isMid ? '1.0' : '0.6');
      }
    });

    // Major Number Labels on Outer & Inner Scales
    const majorNums = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
    majorNums.forEach((n) => {
      const isHighlight = n === 10 || n === 60;
      addLabel(outerFrag, n, 211, String(n), n === 10 ? '#b91c1c' : '#0f172a', isHighlight ? '11.5' : '9.5');

      if (n !== 60) {
        addLabel(innerFrag, n, 157, String(n), n === 10 ? '#b45309' : '#0f172a', n === 10 ? '11' : '9.2');
      }
    });

    // Hours:Minutes Inner Concentric Reference (1:00 at 60, 1:30 at 90, 2:00 at 12, 2:30 at 15, 3:00 at 18, 4:00 at 24, 5:00 at 30, 6:00 at 36)
    const hmMarks = [
      [12, '2:00'],
      [15, '2:30'],
      [18, '3:00'],
      [24, '4:00'],
      [30, '5:00'],
      [36, '6:00'],
      [45, '7:30'],
      [60, '1:00'],
      [75, '1:15'],
      [90, '1:30']
    ];
    hmMarks.forEach(([v, txt]) => {
      addLabel(innerFrag, v, 136, txt, '#475569', '7.2');
    });

    // Prominent Crimson Red ▲ 60 SPEED / RATE INDEX Triangle on Inner Wheel!
    const deg60 = logAngle(60);
    const triGroup = document.createElementNS(ns, 'g');
    triGroup.setAttribute('transform', `rotate(${deg60.toFixed(2)} ${cx} ${cy})`);

    const tri = document.createElementNS(ns, 'polygon');
    tri.setAttribute('points', `${cx},${cy - 181} ${cx - 8},${cy - 165} ${cx + 8},${cy - 165}`);
    tri.setAttribute('fill', '#dc2626');
    tri.setAttribute('stroke', '#7f1d1d');
    tri.setAttribute('stroke-width', '0.9');
    triGroup.appendChild(tri);

    const lbl60 = document.createElementNS(ns, 'text');
    lbl60.setAttribute('x', String(cx));
    lbl60.setAttribute('y', String(cy - 153));
    lbl60.setAttribute('text-anchor', 'middle');
    lbl60.setAttribute('fill', '#dc2626');
    lbl60.setAttribute('font-family', 'JetBrains Mono, monospace');
    lbl60.setAttribute('font-size', '11');
    lbl60.setAttribute('font-weight', '700');
    lbl60.textContent = '60';
    triGroup.appendChild(lbl60);

    innerFrag.appendChild(triGroup);

    // Amber ▲ 10 Reference Triangle on Inner Wheel
    const tri10 = document.createElementNS(ns, 'polygon');
    tri10.setAttribute('points', `${cx},${cy - 181} ${cx - 5.5},${cy - 170} ${cx + 5.5},${cy - 170}`);
    tri10.setAttribute('fill', '#d97706');
    innerFrag.appendChild(tri10);

    el.e6bOuterTicks.appendChild(outerFrag);
    el.e6bInnerTicks.appendChild(innerFrag);
  }

  function setE6bByRateAndTime(rate, timeMin) {
    // Align inner ▲ 60 to outer 'rate'
    state.e6b.wheelAngle = normalizeDeg(logAngle(rate) - logAngle(60));
    // Place hairline on inner 'timeMin'
    state.e6b.hairlineAngle = normalizeDeg(state.e6b.wheelAngle + logAngle(timeMin));
    updateE6bUI();
  }

  function getE6bComputedValues() {
    const wAngle = state.e6b.wheelAngle;
    const hAngle = state.e6b.hairlineAngle;

    // Outer angle directly opposite ▲ 60
    const outerAt60Angle = normalizeDeg(wAngle + logAngle(60));
    const rawRateScale = angleToScale10(outerAt60Angle); // 10..99.99

    let rateValue;
    if (state.e6b.mode === 'speed') {
      rateValue = rawRateScale < 50 ? rawRateScale * 10 : rawRateScale;
    } else {
      rateValue = rawRateScale >= 50 ? rawRateScale / 10 : rawRateScale;
    }

    // Inner time value under hairline (10..99.9 min)
    const innerUnderHairline = normalizeDeg(hAngle - wAngle);
    const timeMin = angleToScale10(innerUnderHairline);

    // Raw outer scale value under hairline (10..99.9)
    const rawOuterResult = angleToScale10(hAngle);
    // Exact scaled aviation result (shares exact significant digits with rawOuterResult!)
    const scaledResult = (rateValue * timeMin) / 60;

    return {
      rawRateScale,
      rateValue,
      timeMin,
      rawOuterResult,
      scaledResult,
      outerAt60Angle
    };
  }

  function updateE6bUI() {
    const e = state.e6b;
    el.e6bInnerWheel.setAttribute('transform', `rotate(${e.wheelAngle.toFixed(2)} 260 260)`);
    el.e6bHairlineGroup.setAttribute('transform', `rotate(${e.hairlineAngle.toFixed(2)} 260 260)`);

    const isSpeed = e.mode === 'speed';
    el.e6bModeSpeed.classList.toggle('is-active', isSpeed);
    el.e6bModeFuel.classList.toggle('is-active', !isSpeed);
    el.e6bFormulaPill.textContent = isSpeed ? 'D = V × T ÷ 60' : 'GAL = GPH × T ÷ 60';
    el.e6bRateLabel.textContent = isSpeed ? '轉動內盤：將 ▲ 60 對準速度 (kt)' : '轉動內盤：將 ▲ 60 對準耗油率 (GPH)';

    const vals = getE6bComputedValues();

    el.e6bReadRate.textContent = isSpeed
      ? `${Math.round(vals.rateValue)} kt`
      : `${vals.rateValue.toFixed(1)} GPH`;
    el.e6bReadRateScale.textContent = `外圈刻度 ${vals.rawRateScale.toFixed(1)}`;

    el.e6bReadTime.textContent = `${vals.timeMin.toFixed(1)} min`;
    const totalM = Math.round(vals.timeMin);
    const hrs = Math.floor(totalM / 60);
    const mins = totalM % 60;
    el.e6bReadTimeHm.textContent = `${hrs}:${String(mins).padStart(2, '0')}`;

    el.e6bReadResult.textContent = isSpeed
      ? `${vals.scaledResult.toFixed(1)} NM`
      : `${vals.scaledResult.toFixed(1)} GAL`;
    el.e6bReadResultScale.textContent = `外圈刻度 ${vals.rawOuterResult.toFixed(1)}`;

    // Sync sliders cleanly
    if (isSpeed) {
      el.e6bRateSlider.min = '60';
      el.e6bRateSlider.max = '300';
      el.e6bRateSlider.step = '1';
      el.e6bRateSlider.value = String(Math.round(Math.max(60, Math.min(300, vals.rateValue))));
    } else {
      el.e6bRateSlider.min = '6';
      el.e6bRateSlider.max = '30';
      el.e6bRateSlider.step = '0.5';
      el.e6bRateSlider.value = String(Math.max(6, Math.min(30, vals.rateValue)).toFixed(1));
    }
    el.e6bTimeSlider.value = String(Math.max(10, Math.min(90, vals.timeMin)).toFixed(1));

    // Update quick rate presets labels for Speed vs Fuel mode
    const presetBtns = document.querySelectorAll('.mini-preset');
    const presetVals = isSpeed ? [90, 120, 150, 180] : [8, 10, 12, 15];
    presetBtns.forEach((btn, i) => {
      btn.dataset.rate = String(presetVals[i]);
      btn.textContent = String(presetVals[i]);
    });

    // Update E6B Challenge Alignment Indicator
    const ch = E6B_CHALLENGES[e.challengeIdx];
    const targetOuterAngle = logAngle(ch.targetRate);
    const aligned = angularDiff(vals.outerAt60Angle, targetOuterAngle) <= 4.5;
    el.e6bChAlignStatus.classList.toggle('is-ok', aligned);
    el.e6bChAlignStatus.textContent = aligned
      ? `✓ 已精準對齊！▲ 60 正對準 ${ch.given1}，請用紅線讀出答案並輸入下方。`
      : `尚未對準 ▲ 60 指標：請轉動銀盤將紅色 ▲ 60 對準外圈 ${ch.given1}。`;
  }

  function bindE6bInteractions() {
    function pointerAngleDeg(clientX, clientY) {
      const rect = el.e6bSvg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      // 0 deg at 12 o'clock, increasing clockwise
      return normalizeDeg((Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI + 90);
    }

    // 1. Rotate Inner Aluminum Wheel by dragging
    let draggingWheel = false;
    let wheelStartPointer = 0;
    let wheelStartAngle = 0;
    let lastTickAngle = 0;

    el.e6bInnerWheel.addEventListener('pointerdown', (e) => {
      draggingWheel = true;
      wheelStartPointer = pointerAngleDeg(e.clientX, e.clientY);
      wheelStartAngle = state.e6b.wheelAngle;
      lastTickAngle = wheelStartAngle;
      el.e6bInnerWheel.setPointerCapture(e.pointerId);
    });

    el.e6bInnerWheel.addEventListener('pointermove', (e) => {
      if (!draggingWheel) return;
      const cur = pointerAngleDeg(e.clientX, e.clientY);
      const delta = cur - wheelStartPointer;
      state.e6b.wheelAngle = normalizeDeg(wheelStartAngle + delta);
      if (angularDiff(state.e6b.wheelAngle, lastTickAngle) >= 4) {
        lastTickAngle = state.e6b.wheelAngle;
        playVernierTick();
      }
      updateE6bUI();
    });

    const endWheel = (e) => {
      if (!draggingWheel) return;
      draggingWheel = false;
      try {
        el.e6bInnerWheel.releasePointerCapture(e.pointerId);
      } catch (_err) {}
    };
    el.e6bInnerWheel.addEventListener('pointerup', endWheel);
    el.e6bInnerWheel.addEventListener('pointercancel', endWheel);

    // 2. Rotate Red Hairline Cursor by dragging
    let draggingHairline = false;
    let lastHairTick = 0;

    el.e6bHairlineGroup.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      draggingHairline = true;
      lastHairTick = state.e6b.hairlineAngle;
      el.e6bHairlineGroup.setPointerCapture(e.pointerId);
      state.e6b.hairlineAngle = pointerAngleDeg(e.clientX, e.clientY);
      updateE6bUI();
    });

    el.e6bHairlineGroup.addEventListener('pointermove', (e) => {
      if (!draggingHairline) return;
      state.e6b.hairlineAngle = pointerAngleDeg(e.clientX, e.clientY);
      if (angularDiff(state.e6b.hairlineAngle, lastHairTick) >= 4) {
        lastHairTick = state.e6b.hairlineAngle;
        playVernierTick();
      }
      updateE6bUI();
    });

    const endHairline = (e) => {
      if (!draggingHairline) return;
      draggingHairline = false;
      try {
        el.e6bHairlineGroup.releasePointerCapture(e.pointerId);
      } catch (_err) {}
    };
    el.e6bHairlineGroup.addEventListener('pointerup', endHairline);
    el.e6bHairlineGroup.addEventListener('pointercancel', endHairline);

    // 3. Fine Sliders & Quick Presets
    el.e6bRateSlider.addEventListener('input', () => {
      const rate = parseFloat(el.e6bRateSlider.value);
      const time = parseFloat(el.e6bTimeSlider.value);
      setE6bByRateAndTime(rate, time);
      playVernierTick();
    });

    el.e6bTimeSlider.addEventListener('input', () => {
      const time = parseFloat(el.e6bTimeSlider.value);
      state.e6b.hairlineAngle = normalizeDeg(state.e6b.wheelAngle + logAngle(time));
      playVernierTick();
      updateE6bUI();
    });

    document.querySelectorAll('.mini-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rate = parseFloat(btn.dataset.rate);
        const time = parseFloat(el.e6bTimeSlider.value);
        setE6bByRateAndTime(rate, time);
        playDetentClick(1700);
      });
    });

    document.querySelectorAll('.mini-time').forEach((btn) => {
      btn.addEventListener('click', () => {
        const time = parseFloat(btn.dataset.time);
        state.e6b.hairlineAngle = normalizeDeg(state.e6b.wheelAngle + logAngle(time));
        playDetentClick(1900);
        updateE6bUI();
      });
    });

    el.e6bModeSpeed.addEventListener('click', () => {
      state.e6b.mode = 'speed';
      setE6bByRateAndTime(120, 45);
      playDetentClick(1500);
    });

    el.e6bModeFuel.addEventListener('click', () => {
      state.e6b.mode = 'fuel';
      setE6bByRateAndTime(12, 75);
      playDetentClick(1500);
    });

    el.e6bDemo1.addEventListener('click', () => {
      state.e6b.mode = 'speed';
      setE6bByRateAndTime(120, 45);
      playDetentClick(1650);
    });

    el.e6bDemo2.addEventListener('click', () => {
      state.e6b.mode = 'fuel';
      setE6bByRateAndTime(12, 75);
      playDetentClick(1650);
    });
  }

  // --- E6B Challenges ---
  function renderE6bChallengePills() {
    el.e6bChallengePills.innerHTML = '';
    E6B_CHALLENGES.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-pill';
      if (idx === state.e6b.challengeIdx) btn.classList.add('is-active');
      if (state.solvedE6b.includes(ch.id)) btn.classList.add('is-solved');
      btn.textContent = String(idx + 1);
      btn.addEventListener('click', () => loadE6bChallenge(idx));
      el.e6bChallengePills.appendChild(btn);
    });
    el.e6bChallengeProgress.textContent = `${state.solvedE6b.length} / ${E6B_CHALLENGES.length} 關完成`;
  }

  function loadE6bChallenge(idx) {
    state.e6b.challengeIdx = idx;
    const ch = E6B_CHALLENGES[idx];
    state.e6b.mode = ch.mode;
    // Offset initial wheel so player must actually rotate ▲ 60 to align
    const startRate = ch.mode === 'speed' ? (ch.targetRate === 120 ? 90 : 120) : 18;
    setE6bByRateAndTime(startRate, 30);

    el.e6bChTitle.textContent = ch.title;
    el.e6bChDesc.textContent = ch.desc;
    el.e6bChGiven1.textContent = ch.given1;
    el.e6bChGiven2.textContent = ch.given2;
    el.e6bChAsk.textContent = ch.ask;
    el.e6bAnswerUnit.textContent = ch.unit;
    el.e6bAnswerInput.value = '';
    el.e6bChallengeHint.textContent = ch.hint;
    el.e6bChallengeHint.hidden = true;
    el.e6bChallengeFeedback.hidden = true;
    el.e6bChallengeNext.hidden = true;

    renderE6bChallengePills();
    updateE6bUI();
  }

  function verifyE6bChallenge() {
    const ch = E6B_CHALLENGES[state.e6b.challengeIdx];
    const vals = getE6bComputedValues();
    const aligned = angularDiff(vals.outerAt60Angle, logAngle(ch.targetRate)) <= 4.8;
    const userVal = parseFloat(el.e6bAnswerInput.value);

    el.e6bChallengeFeedback.hidden = false;
    el.e6bChallengeFeedback.classList.remove('is-success', 'is-error');

    if (!aligned) {
      el.e6bChallengeFeedback.classList.add('is-error');
      el.e6bChallengeFeedback.textContent = `請先轉動銀色內盤，將紅色 ▲ 60 指標對準外圈的 ${ch.given1}，再讀取結果！`;
      playFeedbackTone(false);
      return;
    }

    if (Number.isNaN(userVal)) {
      el.e6bChallengeFeedback.classList.add('is-error');
      el.e6bChallengeFeedback.textContent = '請從 E6B 圓盤紅線處讀出數值並輸入答案欄！';
      playFeedbackTone(false);
      return;
    }

    if (Math.abs(userVal - ch.answer) <= ch.tolerance) {
      const isNew = !state.solvedE6b.includes(ch.id);
      if (isNew) {
        state.solvedE6b.push(ch.id);
        state.score += 250;
        saveProgress();
      }
      el.e6bChallengeFeedback.classList.add('is-success');
      el.e6bChallengeFeedback.innerHTML = `<strong>✈ 飛行計算正確！</strong> 精確答案為 <strong>${ch.answer} ${ch.unit}</strong>，已通過本航段驗證！`;
      el.e6bChallengeNext.hidden = false;
      playFeedbackTone(true);
      renderE6bChallengePills();
      el.globalScore.textContent = String(state.score);
    } else {
      el.e6bChallengeFeedback.classList.add('is-error');
      el.e6bChallengeFeedback.textContent = `讀數略有偏差（目前輸入 ${userVal} ${ch.unit}）。請確認紅線已精準對齊 ${ch.given2}，再檢查對面刻度！`;
      playFeedbackTone(false);
    }
  }

  // --- Instrument & Sub-Tab Switching ---
  function switchInstrument(inst) {
    state.instrument = inst;
    const isCurta = inst === 'curta';
    el.switchCurta.classList.toggle('is-active', isCurta);
    el.switchCurta.setAttribute('aria-selected', isCurta ? 'true' : 'false');
    el.switchE6b.classList.toggle('is-active', !isCurta);
    el.switchE6b.setAttribute('aria-selected', !isCurta ? 'true' : 'false');

    el.sectionCurta.classList.toggle('is-active', isCurta);
    el.sectionE6b.classList.toggle('is-active', !isCurta);
    playDetentClick(1550);
  }

  function switchCurtaTab(tab) {
    state.curta.tab = tab;
    const isGuide = tab === 'guide';
    el.curtaTabGuide.classList.toggle('is-active', isGuide);
    el.curtaTabGuide.setAttribute('aria-selected', isGuide ? 'true' : 'false');
    el.curtaTabChallenge.classList.toggle('is-active', !isGuide);
    el.curtaTabChallenge.setAttribute('aria-selected', !isGuide ? 'true' : 'false');
    el.curtaPanelGuide.classList.toggle('is-active', isGuide);
    el.curtaPanelChallenge.classList.toggle('is-active', !isGuide);
    if (!isGuide) loadCurtaChallenge(state.curta.challengeIdx);
  }

  function switchE6bTab(tab) {
    state.e6b.tab = tab;
    const isGuide = tab === 'guide';
    el.e6bTabGuide.classList.toggle('is-active', isGuide);
    el.e6bTabGuide.setAttribute('aria-selected', isGuide ? 'true' : 'false');
    el.e6bTabChallenge.classList.toggle('is-active', !isGuide);
    el.e6bTabChallenge.setAttribute('aria-selected', !isGuide ? 'true' : 'false');
    el.e6bPanelGuide.classList.toggle('is-active', isGuide);
    el.e6bPanelChallenge.classList.toggle('is-active', !isGuide);
    if (!isGuide) loadE6bChallenge(state.e6b.challengeIdx);
  }

  // --- Init ---
  function init() {
    loadProgress();
    buildCurtaDrums();
    buildCurtaSliders();
    buildE6bScales();
    bindE6bInteractions();

    // Global audio & instrument switcher
    el.muteToggle.addEventListener('click', () => {
      state.muted = !state.muted;
      el.muteToggle.classList.toggle('is-muted', state.muted);
      el.muteToggle.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
      el.muteLabel.textContent = state.muted ? '已靜音' : '音效開啟';
    });

    el.switchCurta.addEventListener('click', () => switchInstrument('curta'));
    el.switchE6b.addEventListener('click', () => switchInstrument('e6b'));

    // Curta controls
    el.curtaCrankBtn.addEventListener('click', crankCurta);
    el.curtaCrankTrigger.addEventListener('click', crankCurta);
    el.curtaModeAdd.addEventListener('click', () => setCurtaMode('add'));
    el.curtaModeSub.addEventListener('click', () => setCurtaMode('sub'));
    el.pos1.addEventListener('click', () => setCurtaCarriage(1));
    el.pos10.addEventListener('click', () => setCurtaCarriage(10));
    el.pos100.addEventListener('click', () => setCurtaCarriage(100));
    el.pos1000.addEventListener('click', () => setCurtaCarriage(1000));
    el.curtaClearBtn.addEventListener('click', clearCurtaRegisters);
    el.curtaResetSliders.addEventListener('click', () => {
      playDetentClick(1100);
      setCurtaSettingValue(0);
    });

    el.curtaTabGuide.addEventListener('click', () => switchCurtaTab('guide'));
    el.curtaTabChallenge.addEventListener('click', () => switchCurtaTab('challenge'));
    el.curtaDemoStart.addEventListener('click', () => {
      clearCurtaRegisters();
      setCurtaMode('add');
      setCurtaCarriage(1);
      setCurtaSettingValue(125);
    });
    el.curtaDemoStep.addEventListener('click', runCurtaDemoStep);
    el.curtaClearLog.addEventListener('click', () => {
      state.curta.history = [];
      updateCurtaUI();
    });

    el.curtaChallengeVerify.addEventListener('click', verifyCurtaChallenge);
    el.curtaChallengeHintBtn.addEventListener('click', () => {
      el.curtaChallengeHint.hidden = !el.curtaChallengeHint.hidden;
    });
    el.curtaChallengeNext.addEventListener('click', () => {
      loadCurtaChallenge((state.curta.challengeIdx + 1) % CURTA_CHALLENGES.length);
    });

    // E6B controls
    el.e6bTabGuide.addEventListener('click', () => switchE6bTab('guide'));
    el.e6bTabChallenge.addEventListener('click', () => switchE6bTab('challenge'));
    el.e6bChallengeVerify.addEventListener('click', verifyE6bChallenge);
    el.e6bChallengeHintBtn.addEventListener('click', () => {
      el.e6bChallengeHint.hidden = !el.e6bChallengeHint.hidden;
    });
    el.e6bChallengeNext.addEventListener('click', () => {
      loadE6bChallenge((state.e6b.challengeIdx + 1) % E6B_CHALLENGES.length);
    });

    // Spacebar shortcut to crank Curta when not typing
    document.addEventListener('keydown', (e) => {
      if (state.instrument !== 'curta') return;
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        crankCurta();
      }
    });

    // Initial renders
    renderCurtaChallengePills();
    renderE6bChallengePills();
    updateCurtaUI();
    setE6bByRateAndTime(120, 45);
    el.globalScore.textContent = String(state.score);
  }

  init();
})();
