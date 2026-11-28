(() => {
  'use strict';

  // ================= Web Audio NASA 音效引擎 =================
  class ApolloAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.alarmTimer = null;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    // NASA DSKY 實體微動開關按鍵聲
    playKeyClick(isSpecial = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isSpecial ? 1150 : 920, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.028);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.036);

      // 短促高頻機械觸點喀噠聲
      const snap = ctx.createOscillator();
      snap.type = 'square';
      snap.frequency.setValueAtTime(2400, now + 0.005);
      const sFilter = ctx.createBiquadFilter();
      sFilter.type = 'bandpass';
      sFilter.frequency.setValueAtTime(2200, now);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0001, now + 0.005);
      sGain.gain.linearRampToValueAtTime(0.07, now + 0.008);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      snap.connect(sFilter).connect(sGain).connect(ctx.destination);
      snap.start(now + 0.005);
      snap.stop(now + 0.025);
    }

    // 燈號測試 (V35E) 確認音
    playLampTestChime() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [660, 880, 1320].forEach((freq, i) => {
        const t = now + i * 0.08;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    }

    // 操作錯誤短促蜂鳴 (OPR ERR)
    playErrorBeep() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(lp).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // 1202 警報循環脈衝警笛 (Master Alarm)
    playAlarmPulse() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const freqs = [750, 1500];
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.12;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2200, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.075, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        osc.connect(lp).connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.115);
      });
    }

    startAlarmLoop() {
      this.stopAlarmLoop();
      this.playAlarmPulse();
      this.alarmTimer = setInterval(() => {
        if (!this.muted) this.playAlarmPulse();
      }, 900);
    }

    stopAlarmLoop() {
      if (this.alarmTimer) {
        clearInterval(this.alarmTimer);
        this.alarmTimer = null;
      }
    }

    // 登月著陸勝利和弦
    playTouchdownFanfare() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const t = now + i * 0.11;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    }
  }

  // ================= DOM 快取 =================
  const el = {
    btnMute: document.getElementById('btn-mute'),
    muteIcon: document.getElementById('mute-icon'),
    muteLabel: document.getElementById('mute-label'),

    // 14 顆警示燈 + COMP ACTY
    lampUplink: document.getElementById('lamp-uplink'),
    lampTemp: document.getElementById('lamp-temp'),
    lampNoatt: document.getElementById('lamp-noatt'),
    lampGimbal: document.getElementById('lamp-gimbal'),
    lampStby: document.getElementById('lamp-stby'),
    lampProg: document.getElementById('lamp-prog'),
    lampKeyrel: document.getElementById('lamp-keyrel'),
    lampRestart: document.getElementById('lamp-restart'),
    lampOprerr: document.getElementById('lamp-oprerr'),
    lampTracker: document.getElementById('lamp-tracker'),
    lampSpare1: document.getElementById('lamp-spare1'),
    lampAlt: document.getElementById('lamp-alt'),
    lampSpare2: document.getElementById('lamp-spare2'),
    lampVel: document.getElementById('lamp-vel'),
    lampCompacty: document.getElementById('lamp-compacty'),

    // EL 顯示數值
    dispProg: document.getElementById('disp-prog'),
    dispVerb: document.getElementById('disp-verb'),
    dispNoun: document.getElementById('disp-noun'),
    dispR1Sign: document.getElementById('disp-r1-sign'),
    dispR1Val: document.getElementById('disp-r1-val'),
    dispR2Sign: document.getElementById('disp-r2-sign'),
    dispR2Val: document.getElementById('disp-r2-val'),
    dispR3Sign: document.getElementById('disp-r3-sign'),
    dispR3Val: document.getElementById('disp-r3-val'),
    elTelemetryCaption: document.getElementById('el-telemetry-caption'),

    // 19 鍵按鈕
    keyVERB: document.getElementById('key-VERB'),
    keyNOUN: document.getElementById('key-NOUN'),
    keyPLUS: document.getElementById('key-PLUS'),
    keyMINUS: document.getElementById('key-MINUS'),
    key0: document.getElementById('key-0'),
    key1: document.getElementById('key-1'),
    key2: document.getElementById('key-2'),
    key3: document.getElementById('key-3'),
    key4: document.getElementById('key-4'),
    key5: document.getElementById('key-5'),
    key6: document.getElementById('key-6'),
    key7: document.getElementById('key-7'),
    key8: document.getElementById('key-8'),
    key9: document.getElementById('key-9'),
    keyCLR: document.getElementById('key-CLR'),
    keyPRO: document.getElementById('key-PRO'),
    keyKEYREL: document.getElementById('key-KEYREL'),
    keyENTR: document.getElementById('key-ENTR'),
    keyRSET: document.getElementById('key-RSET'),

    // 快捷按鈕
    btnTrigger1202: document.getElementById('btn-trigger-1202'),
    btnQuickV35: document.getElementById('btn-quick-v35'),
    btnResetAgc: document.getElementById('btn-reset-agc'),

    // 右側遙測與日誌
    phaseBadge: document.getElementById('phase-badge'),
    lmVisualSvg: document.getElementById('lm-visual-svg'),
    lmCraftGroup: document.getElementById('lm-craft-group'),
    lmFlame: document.getElementById('lm-flame'),
    svgAltText: document.getElementById('svg-alt-text'),
    svgVelText: document.getElementById('svg-vel-text'),
    svgFuelText: document.getElementById('svg-fuel-text'),
    agcLog: document.getElementById('agc-log'),

    // 分頁與任務
    tabBtnGuide: document.getElementById('tab-btn-guide'),
    tabBtnMission: document.getElementById('tab-btn-mission'),
    panelGuide: document.getElementById('panel-guide'),
    panelMission: document.getElementById('panel-mission'),
    missionStepBadge: document.getElementById('mission-step-badge'),
    btnRestartMission: document.getElementById('btn-restart-mission'),
    missionStepsList: document.getElementById('mission-steps-list'),
    missionActivePrompt: document.getElementById('mission-active-prompt'),
    promptStepTitle: document.getElementById('prompt-step-title'),
    btnAutoMissionStep: document.getElementById('btn-auto-mission-step'),
    promptStepDesc: document.getElementById('prompt-step-desc'),
    promptStepKeys: document.getElementById('prompt-step-keys'),
    missionCompleteCard: document.getElementById('mission-complete-card'),
    missionBestStats: document.getElementById('mission-best-stats')
  };

  const ALL_ACTIVE_LAMPS = [
    el.lampUplink, el.lampTemp, el.lampNoatt, el.lampGimbal,
    el.lampStby, el.lampProg, el.lampKeyrel, el.lampRestart,
    el.lampOprerr, el.lampTracker, el.lampAlt, el.lampVel
  ];

  const KEY_MAP = {
    VERB: el.keyVERB, NOUN: el.keyNOUN, '+': el.keyPLUS, '-': el.keyMINUS,
    '0': el.key0, '1': el.key1, '2': el.key2, '3': el.key3, '4': el.key4,
    '5': el.key5, '6': el.key6, '7': el.key7, '8': el.key8, '9': el.key9,
    CLR: el.keyCLR, PRO: el.keyPRO, KEYREL: el.keyKEYREL, ENTR: el.keyENTR, RSET: el.keyRSET
  };

  // ================= 阿波羅 11 號 5 步驟登月任務 =================
  const MISSION_STEPS = [
    {
      id: 'lamp_test',
      title: '步驟 1：全機燈號自檢',
      shortCode: 'V35E',
      keysLabel: 'VERB → 3 → 5 → ENTR',
      desc: '在點火脫離月球軌道前，請先執行 V35E 全機燈號與電致發光顯示器自檢，確認所有警示燈泡與 88888 顯示正常。',
      autoKeys: ['VERB', '3', '5', 'ENTR']
    },
    {
      id: 'prog_63',
      title: '步驟 2：啟動 P63 制動降落',
      shortCode: 'V37E 63E',
      keysLabel: 'VERB → 3 → 7 → ENTR → 6 → 3 → ENTR',
      desc: '休士頓確認「GO for PDI（動力降落點火）！」請執行 V37E 並輸入 63E，切換主程式至 P63 開始下降減速。',
      autoKeys: ['VERB', '3', '7', 'ENTR', '6', '3', 'ENTR']
    },
    {
      id: 'mon_descent',
      title: '步驟 3：監控降落即時遙測',
      shortCode: 'V16N68E',
      keysLabel: 'VERB → 1 → 6 → NOUN → 6 → 8 → ENTR',
      desc: '啟動 V16N68E 即時顯示老鷹號高度、下降速度與推進劑餘量，密切監控降落軌跡。',
      autoKeys: ['VERB', '1', '6', 'NOUN', '6', '8', 'ENTR']
    },
    {
      id: 'clear_1202',
      title: '步驟 4：化解 1202 運算溢位警報',
      shortCode: 'RSET 或 KEY REL + PRO',
      keysLabel: '按下 RSET（或依序按 KEY REL → PRO）',
      desc: '突發狀況！交會雷達資料湧入引發歷史性的「1202 執行溢位警報」！休士頓飛控官評估後判定「GO！繼續降落」——請立即清除警報恢復螢幕導引！',
      autoKeys: ['RSET']
    },
    {
      id: 'prog_66',
      title: '步驟 5：切換 P66 終端手動著陸',
      shortCode: 'V37E 66E',
      keysLabel: 'VERB → 3 → 7 → ENTR → 6 → 6 → ENTR',
      desc: '老鷹號接近布滿巨石的隕石坑！阿姆斯壯決定手動接管最後降落——請輸入 V37E 66E 切換至 P66，引導老鷹號降落寧靜海！',
      autoKeys: ['VERB', '3', '7', 'ENTR', '6', '6', 'ENTR']
    }
  ];

  // ================= AGC 核心模擬狀態 =================
  const audio = new ApolloAudio();

  const state = {
    prog: '00',
    verb: '00',
    noun: '00',
    r1: { sign: '+', val: '00000' },
    r2: { sign: '+', val: '00000' },
    r3: { sign: '+', val: '00000' },
    caption: '待機中：輸入 VERB + 數字 + NOUN + 數字 + ENTR',

    // 鍵盤解析器狀態：IDLE | ENTERING_VERB | ENTERING_NOUN | AWAITING_PROG | ENTERING_DATA
    inputMode: 'IDLE',
    inputBuf: '',
    dataSign: '+',
    flashingVN: false,

    // 監控模式：NONE | MET (V16N36) | DESCENT (V16N68) | ORBIT (V06N43)
    monitorMode: 'NONE',
    lampTestActive: false,
    lampTestTimer: null,

    // 警報狀態
    alarm1202: false,
    keyRelPressedInAlarm: false,
    oprErr: false,

    // 飛行物理模擬（老鷹號）
    altitude: 50000, // 英尺
    velocity: 0,     // 垂直下降速度 ft/s (負值表下降)
    fuel: 100.0,     // %
    landed: false,
    metSeconds: 102 * 3600 + 45 * 60 + 39.0, // 歷史著陸前 MET 102:45:39

    // 任務進度 (0..5)
    missionStep: 0,
    missionCompletions: 0,
    pendingAlarmTrigger: null,
    activeTab: 'guide',

    // 自動按鍵演示鎖
    autoQueueTimer: null,
    isAutoTyping: false
  };

  try {
    const saved = parseInt(localStorage.getItem('apollo_dsky_landings_v1') || '0', 10);
    if (!Number.isNaN(saved) && saved > 0) state.missionCompletions = saved;
  } catch (_) {}

  function saveLandings() {
    try {
      localStorage.setItem('apollo_dsky_landings_v1', String(state.missionCompletions));
    } catch (_) {}
  }

  // ================= 通訊日誌 =================
  function formatMetShort() {
    const total = Math.floor(state.metSeconds);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${String(h).padStart(3, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function addLog(text, type = 'normal') {
    const row = document.createElement('div');
    row.className = `log-entry ${type}`;
    row.innerHTML = `<span class="log-time">[${formatMetShort()}]</span><span>${text}</span>`;
    el.agcLog.prepend(row);
    while (el.agcLog.children.length > 14) {
      el.agcLog.removeChild(el.agcLog.lastChild);
    }
  }

  // ================= EL 顯示與燈號渲染 =================
  function pulseCompActy(duration = 160) {
    el.lampCompacty.classList.add('lit');
    setTimeout(() => {
      if (!state.lampTestActive) {
        el.lampCompacty.classList.remove('lit');
      }
    }, duration);
  }

  function pulseUplink(duration = 280) {
    el.lampUplink.classList.add('lit');
    setTimeout(() => {
      if (!state.lampTestActive) {
        el.lampUplink.classList.remove('lit');
      }
    }, duration);
  }

  function pad5(n) {
    const clamped = Math.min(99999, Math.max(0, Math.round(Math.abs(n))));
    return String(clamped).padStart(5, '0');
  }

  function renderDisplay() {
    if (state.lampTestActive) {
      el.dispProg.textContent = '88';
      el.dispVerb.textContent = '88';
      el.dispNoun.textContent = '88';
      el.dispR1Sign.textContent = '+';
      el.dispR1Val.textContent = '88888';
      el.dispR2Sign.textContent = '+';
      el.dispR2Val.textContent = '88888';
      el.dispR3Sign.textContent = '+';
      el.dispR3Val.textContent = '88888';
      el.dispVerb.classList.remove('flashing');
      el.dispNoun.classList.remove('flashing');
      el.elTelemetryCaption.textContent = 'V35E 燈號與電致發光螢幕測試進行中 (ALL 88888)...';
      return;
    }

    el.dispProg.textContent = state.prog;
    el.dispVerb.textContent = state.verb;
    el.dispNoun.textContent = state.noun;

    el.dispR1Sign.textContent = state.r1.sign;
    el.dispR1Val.textContent = state.r1.val;
    el.dispR2Sign.textContent = state.r2.sign;
    el.dispR2Val.textContent = state.r2.val;
    el.dispR3Sign.textContent = state.r3.sign;
    el.dispR3Val.textContent = state.r3.val;

    const shouldFlash = state.flashingVN || state.inputMode === 'AWAITING_PROG' || state.inputMode === 'ENTERING_DATA';
    el.dispVerb.classList.toggle('flashing', shouldFlash);
    el.dispNoun.classList.toggle('flashing', shouldFlash);

    el.elTelemetryCaption.textContent = state.caption;
  }

  function renderLamps() {
    if (state.lampTestActive) {
      ALL_ACTIVE_LAMPS.forEach((lamp) => {
        lamp.classList.add('lit');
        lamp.classList.remove('blinking');
      });
      el.lampCompacty.classList.add('lit');
      return;
    }

    // 重置燈號再依狀態點亮
    ALL_ACTIVE_LAMPS.forEach((lamp) => {
      lamp.classList.remove('lit', 'blinking');
    });

    if (state.prog === '00' && !state.alarm1202) {
      el.lampStby.classList.add('lit');
    }

    if (state.oprErr) {
      el.lampOprerr.classList.add('lit', 'blinking');
    }

    if (state.alarm1202) {
      el.lampProg.classList.add('lit', 'blinking');
      el.lampRestart.classList.add('lit');
      el.lampOprerr.classList.add('lit', 'blinking');
      if (!state.keyRelPressedInAlarm) {
        el.lampKeyrel.classList.add('lit', 'blinking');
      }
    }

    // 低燃料或高速下降提示燈
    if ((state.prog === '63' || state.prog === '64' || state.prog === '66') && !state.landed) {
      if (state.altitude < 3000) el.lampAlt.classList.add('lit');
      if (Math.abs(state.velocity) > 120) el.lampVel.classList.add('lit');
    }
  }

  function renderLunarVisual() {
    // 高度範圍 0 ~ 50,000 ft 映射至 SVG Y 座標 104 (月面) ~ 24 (軌道)
    const ratio = Math.min(1, Math.max(0, state.altitude / 50000));
    const yPos = 104 - ratio * 80;
    el.lmCraftGroup.setAttribute('transform', `translate(210, ${yPos.toFixed(1)})`);

    const engineActive = (state.prog === '63' || state.prog === '64' || state.prog === '66') && !state.landed;
    el.lmFlame.setAttribute('opacity', engineActive ? '0.92' : '0');

    el.svgAltText.textContent = `ALT: ${Math.round(state.altitude).toLocaleString()} FT`;
    el.svgVelText.textContent = `VEL: ${Math.round(state.velocity)} FT/S`;
    el.svgFuelText.textContent = `FUEL: ${state.fuel.toFixed(1)}%`;

    if (state.alarm1202) {
      el.phaseBadge.textContent = '⚠ 1202 執行溢位警報';
      el.phaseBadge.classList.add('alarm');
    } else if (state.landed) {
      el.phaseBadge.textContent = '🏆 TRANQUILITY BASE · 已著陸';
      el.phaseBadge.classList.remove('alarm');
    } else {
      const names = {
        '00': 'P00 · 軌道待機',
        '63': 'P63 · 制動降落',
        '64': 'P64 · 進場導引',
        '66': 'P66 · 終端手動著陸'
      };
      el.phaseBadge.textContent = names[state.prog] || `P${state.prog} · 運行中`;
      el.phaseBadge.classList.remove('alarm');
    }
  }

  // ================= 1202 歷史警報與清除 =================
  function trigger1202Alarm() {
    if (state.lampTestActive) cancelLampTest();
    state.alarm1202 = true;
    state.keyRelPressedInAlarm = false;
    state.oprErr = false;
    state.inputMode = 'IDLE';
    state.flashingVN = true;
    state.verb = '05';
    state.noun = '09';
    state.r1 = { sign: '+', val: '01202' };
    state.r2 = { sign: '+', val: '00000' };
    state.r3 = { sign: '+', val: '00000' };
    state.caption = '⚠️ 1202 執行溢位警報！請按 RSET 或 KEY REL + PRO 清除';

    audio.startAlarmLoop();
    addLog('⚠️ ALARM 1202 (Executive Overflow)！「休士頓，我們有 1202 程式警報！」', 'alarm');
    addLog('CAPCOM 休士頓：「收到 1202！飛控判定 GO，只要不是持續出現就繼續降落！請按 RSET 清除。」', 'alarm');

    renderLamps();
    renderDisplay();
    renderLunarVisual();
    renderMissionUI();
  }

  function clear1202Alarm(methodLabel) {
    if (!state.alarm1202) return;
    state.alarm1202 = false;
    state.keyRelPressedInAlarm = false;
    state.oprErr = false;
    state.flashingVN = false;
    audio.stopAlarmLoop();
    pulseCompActy(240);

    // 清除後恢復降落遙測顯示
    if (state.monitorMode === 'DESCENT' || state.prog === '63' || state.prog === '64') {
      state.monitorMode = 'DESCENT';
      state.verb = '16';
      state.noun = '68';
      updateDescentDisplay();
    } else {
      state.caption = '警報已解除，導引系統恢復正常。';
    }

    addLog(`✅ 已透過 ${methodLabel} 解除 1202 警報，AGC 導引正常運作！`, 'success');
    if (state.missionStep === 3) {
      advanceMissionStep(4);
    }

    renderLamps();
    renderDisplay();
    renderLunarVisual();
  }

  // ================= AGC 程式執行器 =================
  function cancelLampTest() {
    if (state.lampTestTimer) {
      clearTimeout(state.lampTestTimer);
      state.lampTestTimer = null;
    }
    state.lampTestActive = false;
  }

  function runLampTest() {
    cancelLampTest();
    state.lampTestActive = true;
    state.oprErr = false;
    audio.playLampTestChime();
    addLog('執行 V35E：全機警示燈與 88888 電致發光測試中…');
    renderLamps();
    renderDisplay();

    state.lampTestTimer = setTimeout(() => {
      state.lampTestActive = false;
      state.lampTestTimer = null;
      state.verb = '35';
      state.noun = '00';
      state.caption = 'V35E 燈號與顯示器自檢通過！系統狀態 GO。';
      addLog('✅ V35E 測試完成：14 顆警示燈與 EL 顯示屏均正常。', 'success');
      if (state.missionStep === 0) {
        advanceMissionStep(1);
      }
      renderLamps();
      renderDisplay();
    }, 2400);
  }

  function updateMetDisplay() {
    const total = state.metSeconds;
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    state.r1 = { sign: '+', val: pad5(h) };
    state.r2 = { sign: '+', val: pad5(m) };
    state.r3 = { sign: '+', val: pad5(Math.floor(s * 100)) };
    state.caption = 'V16N36 任務時間 (MET)｜R1 時 · R2 分 · R3 秒(×0.01)';
  }

  function updateDescentDisplay() {
    state.r1 = { sign: '+', val: pad5(state.altitude) };
    state.r2 = { sign: state.velocity < 0 ? '-' : '+', val: pad5(Math.abs(state.velocity)) };
    state.r3 = { sign: '+', val: pad5(Math.round(state.fuel * 100)) };
    state.caption = 'V16N68 動力降落｜R1 高度(英尺) · R2 垂直速度(fps) · R3 燃料(%)';
  }

  function switchMajorProgram(code) {
    const valid = ['00', '63', '64', '66'];
    if (!valid.includes(code)) {
      triggerOprErr(`不支援的主程式代碼 P${code}（支援 00 / 63 / 64 / 66）`);
      return;
    }

    state.prog = code;
    state.flashingVN = false;
    state.inputMode = 'IDLE';
    state.verb = '37';
    state.noun = code;
    pulseUplink();
    pulseCompActy(300);

    if (code === '00') {
      state.landed = false;
      state.altitude = 50000;
      state.velocity = 0;
      state.fuel = 100.0;
      state.monitorMode = 'NONE';
      state.r1 = { sign: '+', val: '00000' };
      state.r2 = { sign: '+', val: '00000' };
      state.r3 = { sign: '+', val: '00000' };
      state.caption = 'P00 電腦待機模式（CMC/LGC Idling）';
      addLog('切換至 P00：登月電腦進入待機狀態。');
    } else if (code === '63') {
      state.landed = false;
      if (state.altitude < 12000) state.altitude = 42000;
      state.velocity = -145;
      state.monitorMode = 'DESCENT';
      state.verb = '16';
      state.noun = '68';
      updateDescentDisplay();
      addLog('🔥 主程式切換至 P63（制動降落階段）：下降引擎點火！', 'success');
      if (state.missionStep === 1) {
        advanceMissionStep(2);
      }
    } else if (code === '64') {
      state.landed = false;
      if (state.altitude > 10000) state.altitude = 7500;
      state.velocity = -62;
      state.monitorMode = 'DESCENT';
      state.verb = '16';
      state.noun = '68';
      updateDescentDisplay();
      addLog('🧭 主程式切換至 P64（進場導引階段）：登月小艇俯仰姿態調整，目視著陸點！', 'success');
    } else if (code === '66') {
      state.landed = false;
      if (state.altitude > 1800) state.altitude = 920;
      state.velocity = -18;
      state.monitorMode = 'DESCENT';
      state.verb = '16';
      state.noun = '68';
      updateDescentDisplay();
      addLog('🕹️ 主程式切換至 P66（終端手動著陸）：阿姆斯壯手動微調降落位置！', 'success');
    }

    renderLamps();
    renderDisplay();
    renderLunarVisual();
  }

  function triggerOprErr(msg) {
    state.oprErr = true;
    state.inputMode = 'IDLE';
    state.inputBuf = '';
    state.flashingVN = false;
    state.caption = `OPR ERR：${msg}（請按 RSET 清除）`;
    audio.playErrorBeep();
    addLog(`❌ OPR ERR：${msg}`, 'alarm');
    renderLamps();
    renderDisplay();
  }

  function executeVerbNoun() {
    const v = state.verb;
    const n = state.noun;
    state.inputMode = 'IDLE';
    state.inputBuf = '';
    state.oprErr = false;
    pulseCompActy(250);

    // V35E：燈號測試
    if (v === '35') {
      runLampTest();
      return;
    }

    // V37E：切換主程式
    if (v === '37') {
      state.inputMode = 'AWAITING_PROG';
      state.inputBuf = '';
      state.flashingVN = true;
      state.noun = '00';
      state.caption = 'V37 切換主程式：請輸入兩位程式代號 (63/64/66/00) 再按 ENTR';
      addLog('輸入 V37E：等待兩位數主程式代碼（例如 63E / 64E / 66E）…');
      renderDisplay();
      return;
    }

    // V16N36E：任務經過時間
    if (v === '16' && n === '36') {
      state.monitorMode = 'MET';
      updateMetDisplay();
      addLog('執行 V16N36E：開始即時監控任務經過時間 (MET)。');
      renderDisplay();
      return;
    }

    // V16N68E：動力降落即時遙測
    if (v === '16' && n === '68') {
      state.monitorMode = 'DESCENT';
      updateDescentDisplay();
      addLog('執行 V16N68E：開啟阿波羅 11 號動力降落即時遙測數據。', 'success');

      if (state.missionStep === 2) {
        advanceMissionStep(3);
        // 進入步驟 4 後 1.5 秒自動觸發歷史性的 1202 警報！
        if (state.pendingAlarmTrigger) clearTimeout(state.pendingAlarmTrigger);
        state.pendingAlarmTrigger = setTimeout(() => {
          state.pendingAlarmTrigger = null;
          if (state.missionStep === 3 && !state.alarm1202) {
            trigger1202Alarm();
          }
        }, 1450);
      }
      renderDisplay();
      return;
    }

    // V06N43E：月球軌道座標
    if (v === '06' && n === '43') {
      state.monitorMode = 'ORBIT';
      state.r1 = { sign: '+', val: '00067' };
      state.r2 = { sign: '+', val: '02347' };
      state.r3 = { sign: '+', val: '06012' };
      state.caption = 'V06N43 月球軌道｜R1 緯度(+0.67°N) · R2 經度(+23.47°E) · R3 軌道高度(60.12 NM)';
      addLog('執行 V06N43E：讀取月球軌道位置（寧靜海上空 0.67°N, 23.47°E）。');
      renderDisplay();
      return;
    }

    // V21N01E：手動載入 R1 數值
    if (v === '21' && n === '01') {
      state.monitorMode = 'NONE';
      state.inputMode = 'ENTERING_DATA';
      state.inputBuf = '';
      state.dataSign = '+';
      state.flashingVN = true;
      state.r1 = { sign: '+', val: '_____' };
      state.caption = 'V21N01 載入暫存器 R1：請按 +/− 與最多 5 位數字後按 ENTR';
      addLog('執行 V21N01E：等待操作員輸入 R1 數值（例如 +12345 + ENTR）。');
      renderDisplay();
      return;
    }

    triggerOprErr(`未知指令 V${v} N${n}（請參考右側指令速查表）`);
  }

  // ================= 19 鍵按鍵處理 =================
  function handleDskyKey(key) {
    const isSpecial = !/^\d$/.test(key);
    audio.playKeyClick(isSpecial);
    pulseCompActy(110);

    // 視覺按壓回饋
    const btn = KEY_MAP[key];
    if (btn) {
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 110);
    }

    // 若正在燈號測試，按 RSET 可提前結束
    if (state.lampTestActive) {
      if (key === 'RSET') {
        cancelLampTest();
        renderLamps();
        renderDisplay();
      }
      return;
    }

    // RSET：清除所有操作錯誤與 1202 警報
    if (key === 'RSET') {
      if (state.alarm1202) {
        clear1202Alarm('RSET');
        return;
      }
      state.oprErr = false;
      state.flashingVN = false;
      if (state.inputMode === 'AWAITING_PROG' || state.inputMode === 'ENTERING_DATA') {
        state.inputMode = 'IDLE';
      }
      state.caption = '已按下 RSET，警示燈號重置完成。';
      renderLamps();
      renderDisplay();
      return;
    }

    // KEY REL：釋放鍵盤控制權
    if (key === 'KEYREL') {
      if (state.alarm1202) {
        state.keyRelPressedInAlarm = true;
        state.caption = 'KEY REL 已確認：請再按 PRO（或 RSET）完成 1202 警報解除！';
        addLog('已按下 KEY REL，等待 PRO 確認恢復顯示…');
        renderLamps();
        renderDisplay();
      } else {
        state.caption = 'KEY REL：鍵盤與顯示器控制權已釋放。';
        renderDisplay();
      }
      return;
    }

    // PRO：繼續執行 (Proceed)
    if (key === 'PRO') {
      if (state.alarm1202) {
        clear1202Alarm(state.keyRelPressedInAlarm ? 'KEY REL + PRO' : 'PRO');
        return;
      }
      state.flashingVN = false;
      state.caption = 'PRO：已確認繼續執行現行導引程序。';
      addLog('按下 PRO：確認繼續執行現行程式。');
      renderDisplay();
      return;
    }

    // CLR：清除目前輸入欄位
    if (key === 'CLR') {
      state.inputBuf = '';
      if (state.inputMode === 'ENTERING_VERB') state.verb = '__';
      else if (state.inputMode === 'ENTERING_NOUN') state.noun = '__';
      else if (state.inputMode === 'AWAITING_PROG') state.noun = '__';
      else if (state.inputMode === 'ENTERING_DATA') state.r1 = { sign: state.dataSign, val: '_____' };
      else state.caption = 'CLR：已清除輸入緩衝區。';
      renderDisplay();
      return;
    }

    // VERB 鍵
    if (key === 'VERB') {
      state.inputMode = 'ENTERING_VERB';
      state.inputBuf = '';
      state.flashingVN = false;
      state.verb = '__';
      state.caption = '輸入 VERB（兩位數動作代碼，例如 35 / 16 / 37）';
      renderDisplay();
      return;
    }

    // NOUN 鍵
    if (key === 'NOUN') {
      state.inputMode = 'ENTERING_NOUN';
      state.inputBuf = '';
      state.noun = '__';
      state.caption = '輸入 NOUN（兩位數資料代碼，例如 36 / 68 / 43）';
      renderDisplay();
      return;
    }

    // 正負號鍵 (用於 V21N01 資料載入)
    if (key === '+' || key === '-') {
      if (state.inputMode === 'ENTERING_DATA') {
        state.dataSign = key;
        state.r1.sign = key;
        renderDisplay();
      } else {
        triggerOprErr('正負號僅在資料載入模式 (如 V21N01E) 使用');
      }
      return;
    }

    // 數字鍵 0–9
    if (/^\d$/.test(key)) {
      if (state.inputMode === 'ENTERING_VERB') {
        if (state.inputBuf.length < 2) {
          state.inputBuf += key;
          state.verb = state.inputBuf.padEnd(2, '_');
          renderDisplay();
        }
      } else if (state.inputMode === 'ENTERING_NOUN') {
        if (state.inputBuf.length < 2) {
          state.inputBuf += key;
          state.noun = state.inputBuf.padEnd(2, '_');
          renderDisplay();
        }
      } else if (state.inputMode === 'AWAITING_PROG') {
        if (state.inputBuf.length < 2) {
          state.inputBuf += key;
          state.noun = state.inputBuf.padEnd(2, '_');
          renderDisplay();
        }
      } else if (state.inputMode === 'ENTERING_DATA') {
        if (state.inputBuf.length < 5) {
          state.inputBuf += key;
          state.r1 = { sign: state.dataSign, val: state.inputBuf.padStart(5, '0') };
          renderDisplay();
        }
      } else {
        triggerOprErr('請先按 VERB 或 NOUN 再輸入數字');
      }
      return;
    }

    // ENTR 確認鍵
    if (key === 'ENTR') {
      if (state.inputMode === 'AWAITING_PROG') {
        if (state.inputBuf.length === 2) {
          switchMajorProgram(state.inputBuf);
        } else {
          triggerOprErr('主程式代碼需為兩位數字（如 63、64、66）');
        }
        return;
      }

      if (state.inputMode === 'ENTERING_DATA') {
        const val = state.inputBuf.padStart(5, '0');
        state.r1 = { sign: state.dataSign, val };
        state.inputMode = 'IDLE';
        state.flashingVN = false;
        state.caption = `已將 ${state.dataSign}${val} 寫入暫存器 R1！`;
        addLog(`✅ V21N01 資料寫入成功：R1 = ${state.dataSign}${val}`, 'success');
        renderDisplay();
        return;
      }

      if (state.inputMode === 'ENTERING_VERB') {
        if (state.inputBuf.length === 2) {
          state.verb = state.inputBuf;
          executeVerbNoun();
        } else {
          triggerOprErr('VERB 代碼需輸入兩位數字');
        }
        return;
      }

      if (state.inputMode === 'ENTERING_NOUN') {
        if (state.inputBuf.length === 2) {
          state.noun = state.inputBuf;
          executeVerbNoun();
        } else {
          triggerOprErr('NOUN 代碼需輸入兩位數字');
        }
        return;
      }

      // 若已在 IDLE 按 ENTR，重跑現行 VERB/NOUN
      executeVerbNoun();
    }
  }

  // ================= 自動按鍵序列演示 =================
  function stopAutoTyping() {
    if (state.autoQueueTimer) {
      clearTimeout(state.autoQueueTimer);
      state.autoQueueTimer = null;
    }
    state.isAutoTyping = false;
  }

  function playKeySequence(keys) {
    stopAutoTyping();
    if (!keys || !keys.length) return;
    state.isAutoTyping = true;
    let i = 0;

    const step = () => {
      if (i >= keys.length) {
        state.isAutoTyping = false;
        state.autoQueueTimer = null;
        return;
      }
      handleDskyKey(keys[i]);
      i += 1;
      state.autoQueueTimer = setTimeout(step, 210);
    };
    step();
  }

  function parseCommandString(cmd) {
    const tokens = [];
    for (const ch of cmd.toUpperCase()) {
      if (ch === 'V') tokens.push('VERB');
      else if (ch === 'N') tokens.push('NOUN');
      else if (ch === 'E') tokens.push('ENTR');
      else if (/\d/.test(ch)) tokens.push(ch);
    }
    return tokens;
  }

  // ================= 阿波羅 11 號任務 UI 與驗證 =================
  function advanceMissionStep(nextStep) {
    if (nextStep <= state.missionStep) return;
    state.missionStep = nextStep;
    if (state.missionStep >= MISSION_STEPS.length) {
      state.missionCompletions += 1;
      saveLandings();
      audio.playTouchdownFanfare();
      addLog('🏆 「Houston, Tranquility Base here. The Eagle has landed!」', 'success');
    }
    renderMissionUI();
  }

  function highlightNextMissionKey() {
    Object.values(KEY_MAP).forEach((btn) => btn && btn.classList.remove('hint-key'));
    if (state.activeTab !== 'mission' || state.missionStep >= MISSION_STEPS.length) return;

    const step = MISSION_STEPS[state.missionStep];
    if (step.id === 'clear_1202') {
      if (state.alarm1202) el.keyRSET.classList.add('hint-key');
      return;
    }
    // 簡易高亮提示第一步鍵（VERB 或當下缺輸入）
    if (state.inputMode === 'IDLE') {
      el.keyVERB.classList.add('hint-key');
    } else if (state.inputMode === 'AWAITING_PROG') {
      el.keyENTR.classList.add('hint-key');
    }
  }

  function renderMissionUI() {
    el.missionStepBadge.textContent = `${Math.min(state.missionStep, MISSION_STEPS.length)}/${MISSION_STEPS.length}`;
    el.missionStepsList.innerHTML = '';

    MISSION_STEPS.forEach((step, idx) => {
      const li = document.createElement('li');
      li.className = 'm-step-item';
      const done = idx < state.missionStep;
      const active = idx === state.missionStep;
      if (done) li.classList.add('done');
      if (active) li.classList.add('active');

      const icon = done ? '✓' : active ? '▶' : '○';
      li.innerHTML = `<span>${icon} ${step.title}</span><span class="m-step-code">${step.shortCode}</span>`;
      el.missionStepsList.appendChild(li);
    });

    const completed = state.missionStep >= MISSION_STEPS.length;
    el.missionActivePrompt.hidden = completed;
    el.missionCompleteCard.hidden = !completed;

    if (!completed) {
      const curr = MISSION_STEPS[state.missionStep];
      el.promptStepTitle.textContent = curr.title;
      el.promptStepDesc.textContent = curr.desc;
      el.promptStepKeys.textContent = curr.keysLabel;
    } else {
      el.missionBestStats.textContent = `累計成功登月次數：${state.missionCompletions} 次 · 著陸餘油：${state.fuel.toFixed(1)}%`;
    }

    highlightNextMissionKey();
  }

  function resetAgcAll(restartMission = false) {
    stopAutoTyping();
    cancelLampTest();
    audio.stopAlarmLoop();
    if (state.pendingAlarmTrigger) {
      clearTimeout(state.pendingAlarmTrigger);
      state.pendingAlarmTrigger = null;
    }

    state.prog = '00';
    state.verb = '00';
    state.noun = '00';
    state.r1 = { sign: '+', val: '00000' };
    state.r2 = { sign: '+', val: '00000' };
    state.r3 = { sign: '+', val: '00000' };
    state.caption = '電腦已重置：待機於 P00（可輸入 V35E 或 V16N68E）';
    state.inputMode = 'IDLE';
    state.inputBuf = '';
    state.flashingVN = false;
    state.monitorMode = 'NONE';
    state.alarm1202 = false;
    state.keyRelPressedInAlarm = false;
    state.oprErr = false;
    state.altitude = 50000;
    state.velocity = 0;
    state.fuel = 100.0;
    state.landed = false;

    if (restartMission) {
      state.missionStep = 0;
      addLog('🌕 阿波羅 11 號登月任務已重新啟動，老鷹號位於月球軌道 50,000 英尺待機。');
    } else {
      addLog('🔄 AGC 導引電腦已完成冷啟動重置。');
    }

    renderLamps();
    renderDisplay();
    renderLunarVisual();
    renderMissionUI();
  }

  // ================= 即時模擬主迴圈 (10Hz) =================
  setInterval(() => {
    state.metSeconds += 0.1;

    // 登月下降物理更新
    if (!state.landed && (state.prog === '63' || state.prog === '64' || state.prog === '66')) {
      if (state.prog === '63') {
        state.velocity = -145;
        state.altitude = Math.max(8500, state.altitude - 14.5);
        state.fuel = Math.max(12, state.fuel - 0.045);
      } else if (state.prog === '64') {
        state.velocity = -55;
        state.altitude = Math.max(1200, state.altitude - 5.5);
        state.fuel = Math.max(8, state.fuel - 0.04);
      } else if (state.prog === '66') {
        // 終端手動降落平緩觸月
        state.velocity = state.altitude > 180 ? -24 : -7;
        state.altitude = Math.max(0, state.altitude + state.velocity * 0.25);
        state.fuel = Math.max(3.2, state.fuel - 0.035);

        if (state.altitude <= 0) {
          state.altitude = 0;
          state.velocity = 0;
          state.landed = true;
          state.caption = '🏆 CONTACT LIGHT! 老鷹號已成功著陸寧靜海 (ALT 00000 FT)';
          if (state.missionStep === 4) {
            advanceMissionStep(5);
          } else {
            audio.playTouchdownFanfare();
            addLog('🏆 著陸感測燈亮起！「休士頓，這裡是寧靜海基地，老鷹號已著陸！」', 'success');
          }
        }
      }
    }

    // 持續更新 EL 顯示器（若非燈號測試且非警報覆寫且非輸入中）
    if (!state.lampTestActive && !state.alarm1202 && state.inputMode === 'IDLE') {
      if (state.monitorMode === 'MET') {
        updateMetDisplay();
        renderDisplay();
      } else if (state.monitorMode === 'DESCENT') {
        updateDescentDisplay();
        renderDisplay();
      }
    }

    renderLamps();
    renderLunarVisual();
  }, 100);

  // ================= 事件綁定 =================
  function bindEvents() {
    // 靜音切換
    el.btnMute.addEventListener('click', () => {
      audio.muted = !audio.muted;
      if (audio.muted) audio.stopAlarmLoop();
      else if (state.alarm1202) audio.startAlarmLoop();

      el.btnMute.classList.toggle('muted', audio.muted);
      el.btnMute.setAttribute('aria-pressed', String(audio.muted));
      el.muteIcon.textContent = audio.muted ? '🔇' : '🔊';
      el.muteLabel.textContent = audio.muted ? '已靜音' : '音效開啟';
    });

    // 19 鍵按鈕點擊
    Object.entries(KEY_MAP).forEach(([keyName, node]) => {
      if (!node) return;
      node.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        if (state.isAutoTyping) stopAutoTyping();
        handleDskyKey(keyName);
      });
    });

    // 底部快捷按鈕
    el.btnTrigger1202.addEventListener('click', () => {
      stopAutoTyping();
      trigger1202Alarm();
    });

    el.btnQuickV35.addEventListener('click', () => {
      playKeySequence(['VERB', '3', '5', 'ENTR']);
    });

    el.btnResetAgc.addEventListener('click', () => resetAgcAll(false));

    // 分頁切換
    const switchTab = (tab) => {
      state.activeTab = tab;
      const isGuide = tab === 'guide';
      el.tabBtnGuide.classList.toggle('active', isGuide);
      el.tabBtnGuide.setAttribute('aria-selected', String(isGuide));
      el.panelGuide.hidden = !isGuide;
      el.panelGuide.classList.toggle('active', isGuide);

      el.tabBtnMission.classList.toggle('active', !isGuide);
      el.tabBtnMission.setAttribute('aria-selected', String(!isGuide));
      el.panelMission.hidden = isGuide;
      el.panelMission.classList.toggle('active', !isGuide);
      highlightNextMissionKey();
    };

    el.tabBtnGuide.addEventListener('click', () => switchTab('guide'));
    el.tabBtnMission.addEventListener('click', () => switchTab('mission'));

    // 指令速查表按鈕
    document.querySelectorAll('.cheat-btn[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-cmd') || '';
        const seq = parseCommandString(cmd);
        playKeySequence(seq);
      });
    });

    // 任務控制按鈕
    el.btnRestartMission.addEventListener('click', () => resetAgcAll(true));

    el.btnAutoMissionStep.addEventListener('click', () => {
      if (state.missionStep >= MISSION_STEPS.length) return;
      const step = MISSION_STEPS[state.missionStep];
      if (step.id === 'clear_1202' && !state.alarm1202) {
        trigger1202Alarm();
        setTimeout(() => playKeySequence(step.autoKeys), 650);
      } else {
        playKeySequence(step.autoKeys);
      }
    });

    // 實體鍵盤操作
    window.addEventListener('keydown', (ev) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const k = ev.key;
      let mapped = null;
      if (/^[0-9]$/.test(k)) mapped = k;
      else if (k === 'v' || k === 'V') mapped = 'VERB';
      else if (k === 'n' || k === 'N') mapped = 'NOUN';
      else if (k === 'Enter') mapped = 'ENTR';
      else if (k === 'p' || k === 'P') mapped = 'PRO';
      else if (k === 'k' || k === 'K') mapped = 'KEYREL';
      else if (k === 'c' || k === 'C' || k === 'Backspace') mapped = 'CLR';
      else if (k === 'r' || k === 'R' || k === 'Escape') mapped = 'RSET';
      else if (k === '+') mapped = '+';
      else if (k === '-') mapped = '-';

      if (mapped) {
        ev.preventDefault();
        if (state.isAutoTyping) stopAutoTyping();
        handleDskyKey(mapped);
      }
    });
  }

  // ================= 初始化 =================
  bindEvents();
  addLog('🛰️ 阿波羅 11 號登月電腦 (AGC Block II) 已開機就緒，目前待機於 P00。');
  addLog('💡 提示：點擊右側指令速查表，或切換至「阿波羅 11 號登月任務」體驗歷史 5 步登月！');
  renderLamps();
  renderDisplay();
  renderLunarVisual();
  renderMissionUI();
})();
