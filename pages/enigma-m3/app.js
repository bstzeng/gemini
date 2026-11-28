(() => {
  'use strict';

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const QWERTZ_ROWS = ['QWERTZUIO', 'ASDFGHJK', 'PYXCVBNML'];

  const ROTOR_SPECS = {
    I:   { wiring: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notch: 'Q' },
    II:  { wiring: 'AJDKSIRUXBLHWTMCQGZNPYFVOE', notch: 'E' },
    III: { wiring: 'BDFHJLCPRTXVZNYEIWGAKMUSQO', notch: 'V' },
    IV:  { wiring: 'ESOVPZJAYQUIRHXLNFTGKDCMWB', notch: 'J' },
    V:   { wiring: 'VZBRGITYUPSDNHLXAWMJQOFECK', notch: 'Z' }
  };

  const REFLECTOR_B = 'YRUHQSLDPXNGOKMIEBFZCWVJAT';

  const PLUG_COLORS = [
    '#e05a47', '#e8a838', '#4cb976', '#4a9ee0', '#c06be0',
    '#e07b9d', '#45c2c2', '#d4d448', '#eb8444', '#8e96e8'
  ];

  // ================= Web Audio 機械音效引擎 =================
  class EnigmaAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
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

    createNoiseBuffer(ctx, duration) {
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25));
      }
      return buffer;
    }

    // 按下機械鍵：打字機金屬撞擊 + 齒輪棘輪聲 + 微弱電流繼電器嗡鳴
    playKeyPress(doubleStepped) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // 1. 機械按鍵清脆撞擊 (濾波雜訊)
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.055);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, now);
      bp.Q.setValueAtTime(2.2, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.28, now + 0.003);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      noise.connect(bp).connect(nGain).connect(ctx.destination);
      noise.start(now);

      // 2. 轉子棘輪喀噠聲
      const ratchet = ctx.createOscillator();
      ratchet.type = 'triangle';
      ratchet.frequency.setValueAtTime(doubleStepped ? 520 : 390, now + 0.008);
      ratchet.frequency.exponentialRampToValueAtTime(135, now + 0.042);
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.0001, now);
      rGain.gain.setValueAtTime(0.0001, now + 0.008);
      rGain.gain.linearRampToValueAtTime(doubleStepped ? 0.16 : 0.11, now + 0.012);
      rGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      ratchet.connect(rGain).connect(ctx.destination);
      ratchet.start(now + 0.008);
      ratchet.stop(now + 0.052);

      // 3. 燈絲點亮瞬間微弱繼電器電流聲
      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(120, now + 0.015);
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.0001, now + 0.015);
      hGain.gain.linearRampToValueAtTime(0.025, now + 0.028);
      hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      hum.connect(hGain).connect(ctx.destination);
      hum.start(now + 0.015);
      hum.stop(now + 0.145);
    }

    // 撥動轉子滾輪喀噠聲
    playRotorTick(up) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(up ? 720 : 540, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.026);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    }

    // 插拔跳線聲
    playPlug(connected) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(connected ? 260 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(connected ? 620 : 190, now + 0.045);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    // 任務破譯完成電報提示音
    playSuccessChime() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.095;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
  }

  // ================= 純數學恩尼格瑪 M3 核心引擎 =================
  function charToIdx(ch) {
    return ALPHABET.indexOf(ch);
  }

  function idxToChar(idx) {
    return ALPHABET[((idx % 26) + 26) % 26];
  }

  function rotorForward(wiring, pos, ring, cIdx) {
    const offset = (pos - ring + 26) % 26;
    const entered = (cIdx + offset) % 26;
    const mapped = charToIdx(wiring[entered]);
    return (mapped - offset + 26) % 26;
  }

  function rotorBackward(wiring, pos, ring, cIdx) {
    const offset = (pos - ring + 26) % 26;
    const entered = (cIdx + offset) % 26;
    const mapped = wiring.indexOf(ALPHABET[entered]);
    return (mapped - offset + 26) % 26;
  }

  // 離線計算整段文字（用於準確生成任務密文）
  function simulateEnigmaString(config, text) {
    const rotors = config.rotors.map((id, i) => ({
      id,
      wiring: ROTOR_SPECS[id].wiring,
      notch: charToIdx(ROTOR_SPECS[id].notch),
      pos: charToIdx(config.positions[i]),
      ring: charToIdx(config.rings[i])
    }));

    const plugMap = {};
    (config.plugs || []).forEach(([a, b]) => {
      plugMap[a] = b;
      plugMap[b] = a;
    });

    let out = '';
    const clean = text.toUpperCase().replace(/[^A-Z]/g, '');
    for (let i = 0; i < clean.length; i++) {
      // 正統雙步進邏輯
      const midAtNotch = rotors[1].pos === rotors[1].notch;
      const rightAtNotch = rotors[2].pos === rotors[2].notch;
      if (midAtNotch) {
        rotors[0].pos = (rotors[0].pos + 1) % 26;
        rotors[1].pos = (rotors[1].pos + 1) % 26;
      } else if (rightAtNotch) {
        rotors[1].pos = (rotors[1].pos + 1) % 26;
      }
      rotors[2].pos = (rotors[2].pos + 1) % 26;

      let ch = plugMap[clean[i]] || clean[i];
      let c = charToIdx(ch);
      c = rotorForward(rotors[2].wiring, rotors[2].pos, rotors[2].ring, c);
      c = rotorForward(rotors[1].wiring, rotors[1].pos, rotors[1].ring, c);
      c = rotorForward(rotors[0].wiring, rotors[0].pos, rotors[0].ring, c);
      c = charToIdx(REFLECTOR_B[c]);
      c = rotorBackward(rotors[0].wiring, rotors[0].pos, rotors[0].ring, c);
      c = rotorBackward(rotors[1].wiring, rotors[1].pos, rotors[1].ring, c);
      c = rotorBackward(rotors[2].wiring, rotors[2].pos, rotors[2].ring, c);
      ch = idxToChar(c);
      ch = plugMap[ch] || ch;
      out += ch;
    }
    return out;
  }

  // ================= 歷史破譯任務定義 =================
  const MISSIONS = [
    {
      id: 'm1',
      code: 'INTERCEPT #01 · 1940',
      shortLabel: '任務 01',
      title: '大西洋氣象回報',
      brief: '英國監聽站截獲一則短波氣象密電，尚未啟用插線板。請依當日密鑰調整轉子，並逐鍵輸入密文還原情報。',
      key: {
        rotors: ['I', 'II', 'III'],
        rings: ['A', 'A', 'A'],
        positions: ['M', 'C', 'K'],
        plugs: []
      },
      plaintext: 'WETTERKLARNORD',
      translation: 'WETTER KLAR NORD —「北方海域天候晴朗」'
    },
    {
      id: 'm2',
      code: 'INTERCEPT #02 · 1941',
      shortLabel: '任務 02',
      title: '潛艇狼群集結座標',
      brief: 'U-Boat 艦隊啟用了 3 組插線跳線並更換轉子順序。請先配置插線板與轉子，再破譯截獲密電。',
      key: {
        rotors: ['II', 'IV', 'V'],
        rings: ['A', 'A', 'A'],
        positions: ['B', 'L', 'U'],
        plugs: [['A', 'M'], ['F', 'I'], ['N', 'V']]
      },
      plaintext: 'UBOOTANGRIFFWEST',
      translation: 'UBOOT ANGRIFF WEST —「潛艇部隊於西線展開集結」'
    },
    {
      id: 'm3',
      code: 'INTERCEPT #03 · 1942',
      shortLabel: '任務 03',
      title: '布萊切利園雙步進密電',
      brief: '這份密電包含環設定偏移，且起始位置極接近轉子缺口，輸入過程中將會觸發恩尼格瑪機著名的「雙步進」現象！',
      key: {
        rotors: ['I', 'II', 'III'],
        rings: ['B', 'D', 'F'],
        positions: ['A', 'D', 'U'],
        plugs: [['B', 'Q'], ['C', 'R'], ['D', 'I'], ['E', 'J']]
      },
      plaintext: 'ENIGMADOUBLESTEP',
      translation: 'ENIGMA DOUBLE STEP —「雙步進齒輪組態驗證完成」'
    },
    {
      id: 'm4',
      code: 'INTERCEPT #04 · 1943',
      shortLabel: '任務 04',
      title: '最終緊急作戰指令',
      brief: '最高機密級別截獲電文：五組插線跳線、完整環位偏移與高難度轉子組合。成功還原即可獲得破譯大師認證！',
      key: {
        rotors: ['III', 'V', 'I'],
        rings: ['C', 'H', 'M'],
        positions: ['K', 'E', 'Y'],
        plugs: [['A', 'Z'], ['B', 'Y'], ['G', 'T'], ['H', 'S'], ['L', 'O']]
      },
      plaintext: 'VICTORYATBLETCHLEY',
      translation: 'VICTORY AT BLETCHLEY —「布萊切利園密碼破譯成功！」'
    }
  ];

  // 為每個任務精準生成對應密文
  MISSIONS.forEach((m) => {
    m.ciphertext = simulateEnigmaString(m.key, m.plaintext);
  });

  // ================= 應用程式狀態 =================
  const audio = new EnigmaAudio();

  const state = {
    rotors: [
      { id: 'I', pos: 0, ring: 0 },
      { id: 'II', pos: 0, ring: 0 },
      { id: 'III', pos: 0, ring: 0 }
    ],
    initialPositions: [0, 0, 0],
    plugPairs: [], // array of { a, b, color }
    pendingPlug: null,
    plainHistory: '',
    cipherHistory: '',
    lastLitLamp: null,
    activeKeyDown: null,
    isAutoRunning: false,
    autoTimer: null,
    activeTab: 'guide',
    activeMissionIdx: 0,
    solvedMissions: {},
    tutorialSteps: {
      configured: false,
      typedCount: 0,
      testedReciprocity: false
    }
  };

  // 從 localStorage 載入已破譯任務
  try {
    const saved = localStorage.getItem('enigma_m3_solved_v1');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        state.solvedMissions = parsed;
      }
    }
  } catch (_) {}

  function saveSolvedMissions() {
    try {
      localStorage.setItem('enigma_m3_solved_v1', JSON.stringify(state.solvedMissions));
    } catch (_) {}
  }

  // ================= DOM 元素快取 =================
  const el = {
    btnMute: document.getElementById('btn-mute'),
    muteIcon: document.getElementById('mute-icon'),
    muteLabel: document.getElementById('mute-label'),
    rotorWin: [
      document.getElementById('rotor-win-0'),
      document.getElementById('rotor-win-1'),
      document.getElementById('rotor-win-2')
    ],
    rotorPrev: [
      document.getElementById('rotor-prev-0'),
      document.getElementById('rotor-prev-1'),
      document.getElementById('rotor-prev-2')
    ],
    rotorNext: [
      document.getElementById('rotor-next-0'),
      document.getElementById('rotor-next-1'),
      document.getElementById('rotor-next-2')
    ],
    rotorUp: [
      document.getElementById('rotor-up-0'),
      document.getElementById('rotor-up-1'),
      document.getElementById('rotor-up-2')
    ],
    rotorDn: [
      document.getElementById('rotor-dn-0'),
      document.getElementById('rotor-dn-1'),
      document.getElementById('rotor-dn-2')
    ],
    rotorSel: [
      document.getElementById('rotor-sel-0'),
      document.getElementById('rotor-sel-1'),
      document.getElementById('rotor-sel-2')
    ],
    ringSel: [
      document.getElementById('ring-sel-0'),
      document.getElementById('ring-sel-1'),
      document.getElementById('ring-sel-2')
    ],
    notchInd: [
      document.getElementById('notch-ind-0'),
      document.getElementById('notch-ind-1'),
      document.getElementById('notch-ind-2')
    ],
    initialPosDisplay: document.getElementById('initial-pos-display'),
    btnSetInitial: document.getElementById('btn-set-initial'),
    btnResetRotors: document.getElementById('btn-reset-rotors'),
    lampboard: document.getElementById('lampboard'),
    lastLampReadout: document.getElementById('last-lamp-readout'),
    doubleStepBadge: document.getElementById('double-step-badge'),
    keyboard: document.getElementById('keyboard'),
    plugboard: document.getElementById('plugboard'),
    plugboardStage: document.getElementById('plugboard-stage'),
    plugSvg: document.getElementById('plug-svg'),
    plugCount: document.getElementById('plug-count'),
    btnClearPlugs: document.getElementById('btn-clear-plugs'),
    plugPairsList: document.getElementById('plug-pairs-list'),
    signalSummary: document.getElementById('signal-summary'),
    signalPathNodes: document.getElementById('signal-path-nodes'),
    charCount: document.getElementById('char-count'),
    tapePlain: document.getElementById('tape-plain'),
    tapeCipher: document.getElementById('tape-cipher'),
    btnReciprocity: document.getElementById('btn-reciprocity'),
    btnCopyCipher: document.getElementById('btn-copy-cipher'),
    btnClearTape: document.getElementById('btn-clear-tape'),
    tapeFeedback: document.getElementById('tape-feedback'),
    tabBtnGuide: document.getElementById('tab-btn-guide'),
    tabBtnMissions: document.getElementById('tab-btn-missions'),
    panelGuide: document.getElementById('panel-guide'),
    panelMissions: document.getElementById('panel-missions'),
    missionProgressBadge: document.getElementById('mission-progress-badge'),
    stepCheck1: document.getElementById('step-check-1'),
    stepCheck2: document.getElementById('step-check-2'),
    stepCheck3: document.getElementById('step-check-3'),
    btnPresetBasic: document.getElementById('btn-preset-basic'),
    btnPresetDouble: document.getElementById('btn-preset-double'),
    btnPresetRandom: document.getElementById('btn-preset-random'),
    missionSelector: document.getElementById('mission-selector'),
    missionCard: document.getElementById('mission-card'),
    missionCode: document.getElementById('mission-code'),
    missionStatus: document.getElementById('mission-status'),
    missionTitle: document.getElementById('mission-title'),
    missionBrief: document.getElementById('mission-brief'),
    btnApplyMissionKey: document.getElementById('btn-apply-mission-key'),
    mkRotors: document.getElementById('mk-rotors'),
    mkRotorsOk: document.getElementById('mk-rotors-ok'),
    mkRings: document.getElementById('mk-rings'),
    mkRingsOk: document.getElementById('mk-rings-ok'),
    mkPos: document.getElementById('mk-pos'),
    mkPosOk: document.getElementById('mk-pos-ok'),
    mkPlugs: document.getElementById('mk-plugs'),
    mkPlugsOk: document.getElementById('mk-plugs-ok'),
    btnAutoDecodeMission: document.getElementById('btn-auto-decode-mission'),
    missionCipherDisplay: document.getElementById('mission-cipher-display'),
    missionDecodedPreview: document.getElementById('mission-decoded-preview'),
    missionSuccessBanner: document.getElementById('mission-success-banner'),
    missionTranslation: document.getElementById('mission-translation')
  };

  const lampNodes = {};
  const keyNodes = {};
  const plugNodes = {};

  // ================= 建構硬體面板 DOM =================
  function buildRingSelects() {
    el.ringSel.forEach((sel, slot) => {
      sel.innerHTML = '';
      for (let i = 0; i < 26; i++) {
        const opt = document.createElement('option');
        opt.value = String(i);
        const num = String(i + 1).padStart(2, '0');
        opt.textContent = `${ALPHABET[i]}(${num})`;
        sel.appendChild(opt);
      }
      sel.value = String(state.rotors[slot].ring);
    });
  }

  function buildHardwareGrids() {
    // 1. 燈泡面板
    el.lampboard.innerHTML = '';
    QWERTZ_ROWS.forEach((rowStr) => {
      const row = document.createElement('div');
      row.className = 'qwertz-row';
      for (const ch of rowStr) {
        const bulb = document.createElement('div');
        bulb.className = 'lamp-bulb';
        bulb.textContent = ch;
        bulb.setAttribute('data-letter', ch);
        row.appendChild(bulb);
        lampNodes[ch] = bulb;
      }
      el.lampboard.appendChild(row);
    });

    // 2. 機械鍵盤
    el.keyboard.innerHTML = '';
    QWERTZ_ROWS.forEach((rowStr) => {
      const row = document.createElement('div');
      row.className = 'qwertz-row';
      for (const ch of rowStr) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'enigma-key';
        btn.textContent = ch;
        btn.setAttribute('data-letter', ch);
        btn.setAttribute('aria-label', `按鍵 ${ch}`);

        btn.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          if (state.isAutoRunning) return;
          handleKeyPress(ch);
        });
        btn.addEventListener('pointerup', () => handleKeyRelease(ch));
        btn.addEventListener('pointerleave', () => handleKeyRelease(ch));
        btn.addEventListener('pointercancel', () => handleKeyRelease(ch));

        row.appendChild(btn);
        keyNodes[ch] = btn;
      }
      el.keyboard.appendChild(row);
    });

    // 3. 插線板
    el.plugboard.innerHTML = '';
    QWERTZ_ROWS.forEach((rowStr) => {
      const row = document.createElement('div');
      row.className = 'qwertz-row';
      for (const ch of rowStr) {
        const sock = document.createElement('button');
        sock.type = 'button';
        sock.className = 'plug-socket';
        sock.setAttribute('data-letter', ch);
        sock.setAttribute('aria-label', `插線孔 ${ch}`);
        sock.innerHTML = `<span>${ch}</span><div class="plug-holes"><span class="plug-hole"></span><span class="plug-hole"></span></div>`;
        sock.addEventListener('click', () => handlePlugClick(ch));
        row.appendChild(sock);
        plugNodes[ch] = sock;
      }
      el.plugboard.appendChild(row);
    });
  }

  // ================= 狀態更新與渲染 =================
  function formatFiveGroups(str) {
    if (!str) return '';
    return str.replace(/(.{5})/g, '$1 ').trim();
  }

  function getPlugMap() {
    const map = {};
    state.plugPairs.forEach((p) => {
      map[p.a] = p.b;
      map[p.b] = p.a;
    });
    return map;
  }

  function renderRotors(steppedSlots = []) {
    state.rotors.forEach((r, idx) => {
      const curr = ALPHABET[r.pos];
      const prev = idxToChar(r.pos - 1);
      const next = idxToChar(r.pos + 1);
      el.rotorWin[idx].textContent = curr;
      el.rotorPrev[idx].textContent = prev;
      el.rotorNext[idx].textContent = next;
      el.rotorSel[idx].value = r.id;
      el.ringSel[idx].value = String(r.ring);

      const notchChar = ROTOR_SPECS[r.id].notch;
      const isAtNotch = curr === notchChar;
      el.notchInd[idx].textContent = `缺口 ${notchChar}`;
      el.notchInd[idx].classList.toggle('at-notch', isAtNotch);

      if (steppedSlots.includes(idx)) {
        el.rotorWin[idx].classList.remove('step-pop');
        void el.rotorWin[idx].offsetWidth;
        el.rotorWin[idx].classList.add('step-pop');
        setTimeout(() => el.rotorWin[idx].classList.remove('step-pop'), 150);
      }
    });

    el.initialPosDisplay.textContent = state.initialPositions.map((i) => ALPHABET[i]).join(' - ');
    updateMissionStatusUI();
  }

  function renderPlugboard() {
    Object.values(plugNodes).forEach((sock) => {
      sock.classList.remove('pending', 'connected');
      sock.style.borderColor = '';
      sock.style.color = '';
      sock.style.background = '';
    });

    if (state.pendingPlug && plugNodes[state.pendingPlug]) {
      plugNodes[state.pendingPlug].classList.add('pending');
    }

    state.plugPairs.forEach((pair) => {
      [pair.a, pair.b].forEach((ch) => {
        const sock = plugNodes[ch];
        if (sock) {
          sock.classList.add('connected');
          sock.style.borderColor = pair.color;
          sock.style.color = pair.color;
          sock.style.background = 'rgba(255, 255, 255, 0.06)';
        }
      });
    });

    el.plugCount.textContent = `${state.plugPairs.length} / 10 組`;

    if (state.plugPairs.length === 0) {
      el.plugPairsList.innerHTML = '<span class="plug-empty-hint">尚未插入任何跳線（點選任一插座開始配對）</span>';
    } else {
      el.plugPairsList.innerHTML = '';
      state.plugPairs.forEach((pair, idx) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'plug-pill';
        pill.style.background = pair.color;
        pill.textContent = `${pair.a} ⇄ ${pair.b} ×`;
        pill.title = `點擊拔除 ${pair.a}-${pair.b} 跳線`;
        pill.addEventListener('click', () => {
          state.plugPairs.splice(idx, 1);
          audio.playPlug(false);
          renderPlugboard();
          updateMissionStatusUI();
        });
        el.plugPairsList.appendChild(pill);
      });
    }

    drawPlugCables();
  }

  function drawPlugCables() {
    const svg = el.plugSvg;
    const stageRect = el.plugboardStage.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;

    svg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
    svg.innerHTML = '';

    state.plugPairs.forEach((pair, idx) => {
      const nodeA = plugNodes[pair.a];
      const nodeB = plugNodes[pair.b];
      if (!nodeA || !nodeB) return;

      const rA = nodeA.getBoundingClientRect();
      const rB = nodeB.getBoundingClientRect();
      const x1 = rA.left - stageRect.left + rA.width / 2;
      const y1 = rA.top - stageRect.top + rA.height * 0.65;
      const x2 = rB.left - stageRect.left + rB.width / 2;
      const y2 = rB.top - stageRect.top + rB.height * 0.65;

      const midX = (x1 + x2) / 2;
      const sag = 24 + (idx % 4) * 10 + Math.abs(x2 - x1) * 0.08;
      const midY = Math.max(y1, y2) + sag;

      const shadow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      shadow.setAttribute('d', `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`);
      shadow.setAttribute('fill', 'none');
      shadow.setAttribute('stroke', 'rgba(0,0,0,0.55)');
      shadow.setAttribute('stroke-width', '5');
      shadow.setAttribute('stroke-linecap', 'round');
      svg.appendChild(shadow);

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', pair.color);
      path.setAttribute('stroke-width', '2.8');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('opacity', '0.88');
      svg.appendChild(path);
    });
  }

  function renderTape() {
    el.tapePlain.textContent = formatFiveGroups(state.plainHistory);
    el.tapeCipher.textContent = formatFiveGroups(state.cipherHistory);
    el.charCount.textContent = `${state.plainHistory.length} 字元`;
  }

  function renderSignalPath(trace) {
    el.signalSummary.textContent = `${trace.input} ➔ ${trace.output}${trace.doubleStepped ? '（含雙步進！）' : ''}`;
    el.signalPathNodes.innerHTML = '';

    const steps = [
      { stage: '鍵盤', ch: trace.input, cls: 'fwd' },
      { stage: '插線板', ch: trace.afterPlugIn, cls: 'fwd' },
      { stage: `右(${state.rotors[2].id})`, ch: trace.afterRightFwd, cls: 'fwd' },
      { stage: `中(${state.rotors[1].id})`, ch: trace.afterMidFwd, cls: 'fwd' },
      { stage: `左(${state.rotors[0].id})`, ch: trace.afterLeftFwd, cls: 'fwd' },
      { stage: 'UKW-B', ch: trace.afterReflector, cls: 'ref' },
      { stage: `左回`, ch: trace.afterLeftBwd, cls: 'bwd' },
      { stage: `中回`, ch: trace.afterMidBwd, cls: 'bwd' },
      { stage: `右回`, ch: trace.afterRightBwd, cls: 'bwd' },
      { stage: '插線回', ch: trace.output, cls: 'bwd' },
      { stage: '燈泡', ch: trace.output, cls: 'lamp' }
    ];

    steps.forEach((s, idx) => {
      const node = document.createElement('div');
      node.className = `sig-node ${s.cls}`;
      node.innerHTML = `<span class="sig-stage">${s.stage}</span><span class="sig-letter">${s.ch}</span>`;
      el.signalPathNodes.appendChild(node);

      if (idx < steps.length - 1) {
        const arr = document.createElement('span');
        arr.className = 'sig-arrow';
        arr.textContent = '→';
        el.signalPathNodes.appendChild(arr);
      }
    });
  }

  function updateTutorialChecklist() {
    const s = state.tutorialSteps;
    const setItem = (node, done) => {
      node.classList.toggle('done', done);
      const box = node.querySelector('.check-box');
      if (box) box.textContent = done ? '✓' : '○';
    };
    setItem(el.stepCheck1, s.configured);
    setItem(el.stepCheck2, s.typedCount >= 5);
    setItem(el.stepCheck3, s.testedReciprocity);
  }

  // ================= 恩尼格瑪單鍵加密執行 =================
  function encryptLetter(inputChar) {
    const [left, mid, right] = state.rotors;
    const midAtNotch = mid.pos === charToIdx(ROTOR_SPECS[mid.id].notch);
    const rightAtNotch = right.pos === charToIdx(ROTOR_SPECS[right.id].notch);

    const steppedSlots = [2];
    let doubleStepped = false;

    if (midAtNotch) {
      left.pos = (left.pos + 1) % 26;
      mid.pos = (mid.pos + 1) % 26;
      steppedSlots.push(0, 1);
      doubleStepped = true;
    } else if (rightAtNotch) {
      mid.pos = (mid.pos + 1) % 26;
      steppedSlots.push(1);
    }
    right.pos = (right.pos + 1) % 26;

    const plugMap = getPlugMap();
    const afterPlugIn = plugMap[inputChar] || inputChar;

    let c = charToIdx(afterPlugIn);
    c = rotorForward(ROTOR_SPECS[right.id].wiring, right.pos, right.ring, c);
    const afterRightFwd = idxToChar(c);

    c = rotorForward(ROTOR_SPECS[mid.id].wiring, mid.pos, mid.ring, c);
    const afterMidFwd = idxToChar(c);

    c = rotorForward(ROTOR_SPECS[left.id].wiring, left.pos, left.ring, c);
    const afterLeftFwd = idxToChar(c);

    c = charToIdx(REFLECTOR_B[c]);
    const afterReflector = idxToChar(c);

    c = rotorBackward(ROTOR_SPECS[left.id].wiring, left.pos, left.ring, c);
    const afterLeftBwd = idxToChar(c);

    c = rotorBackward(ROTOR_SPECS[mid.id].wiring, mid.pos, mid.ring, c);
    const afterMidBwd = idxToChar(c);

    c = rotorBackward(ROTOR_SPECS[right.id].wiring, right.pos, right.ring, c);
    const afterRightBwd = idxToChar(c);

    const output = plugMap[afterRightBwd] || afterRightBwd;

    return {
      input: inputChar,
      afterPlugIn,
      afterRightFwd,
      afterMidFwd,
      afterLeftFwd,
      afterReflector,
      afterLeftBwd,
      afterMidBwd,
      afterRightBwd,
      output,
      steppedSlots,
      doubleStepped
    };
  }

  function clearLitLamps() {
    Object.values(lampNodes).forEach((b) => {
      b.classList.remove('lit', 'afterglow');
    });
  }

  function handleKeyPress(ch) {
    if (!ALPHABET.includes(ch)) return;

    // 記錄紙帶起始位（若紙帶為空，先將當下轉子位置鎖定為起始密鑰位）
    if (state.plainHistory.length === 0 && !state.isAutoRunning) {
      state.initialPositions = state.rotors.map((r) => r.pos);
    }

    const trace = encryptLetter(ch);
    audio.playKeyPress(trace.doubleStepped);

    // 燈泡顯示
    clearLitLamps();
    if (lampNodes[trace.output]) {
      lampNodes[trace.output].classList.add('lit');
    }
    state.lastLitLamp = trace.output;
    state.activeKeyDown = ch;
    if (keyNodes[ch]) keyNodes[ch].classList.add('pressed');

    el.lastLampReadout.textContent = `${trace.input} ➔ 燈泡 ${trace.output}`;
    el.doubleStepBadge.hidden = !trace.doubleStepped;

    // 紀錄紙帶
    state.plainHistory += trace.input;
    state.cipherHistory += trace.output;

    // 更新教學進度
    state.tutorialSteps.typedCount += 1;
    updateTutorialChecklist();

    renderRotors(trace.steppedSlots);
    renderTape();
    renderSignalPath(trace);
    checkMissionProgress();
  }

  function handleKeyRelease(ch) {
    if (keyNodes[ch]) keyNodes[ch].classList.remove('pressed');
    if (state.activeKeyDown === ch) {
      state.activeKeyDown = null;
      if (state.lastLitLamp && lampNodes[state.lastLitLamp]) {
        lampNodes[state.lastLitLamp].classList.remove('lit');
        lampNodes[state.lastLitLamp].classList.add('afterglow');
      }
    }
  }

  // ================= 插線板互動 =================
  function handlePlugClick(ch) {
    if (state.isAutoRunning) return;

    // 若已連線則拔除該組
    const existingIdx = state.plugPairs.findIndex((p) => p.a === ch || p.b === ch);
    if (existingIdx !== -1) {
      state.plugPairs.splice(existingIdx, 1);
      state.pendingPlug = null;
      audio.playPlug(false);
      renderPlugboard();
      updateMissionStatusUI();
      return;
    }

    // 取消選擇自己
    if (state.pendingPlug === ch) {
      state.pendingPlug = null;
      renderPlugboard();
      return;
    }

    // 建立新配對
    if (state.pendingPlug) {
      if (state.plugPairs.length >= 10) {
        showTapeFeedback('插線板最多僅支援 10 組跳線（軍用標準配置）！', true);
        state.pendingPlug = null;
        renderPlugboard();
        return;
      }
      const usedColors = new Set(state.plugPairs.map((p) => p.color));
      const color = PLUG_COLORS.find((c) => !usedColors.has(c)) || PLUG_COLORS[state.plugPairs.length % PLUG_COLORS.length];
      const pair = [state.pendingPlug, ch].sort();
      state.plugPairs.push({ a: pair[0], b: pair[1], color });
      state.pendingPlug = null;
      state.tutorialSteps.configured = true;
      audio.playPlug(true);
      updateTutorialChecklist();
      renderPlugboard();
      updateMissionStatusUI();
    } else {
      state.pendingPlug = ch;
      audio.playRotorTick(true);
      renderPlugboard();
    }
  }

  // ================= 紙帶與對稱解密測試 =================
  function showTapeFeedback(msg, isWarn = false) {
    el.tapeFeedback.textContent = msg;
    el.tapeFeedback.style.color = isWarn ? '#f29385' : '#5fd68d';
  }

  function stopAutoRun() {
    if (state.autoTimer) {
      clearTimeout(state.autoTimer);
      state.autoTimer = null;
    }
    state.isAutoRunning = false;
  }

  function runAutoSequence(text, onDone) {
    stopAutoRun();
    const chars = text.toUpperCase().replace(/[^A-Z]/g, '');
    if (!chars.length) return;

    state.isAutoRunning = true;
    let idx = 0;

    const tick = () => {
      if (idx >= chars.length) {
        state.isAutoRunning = false;
        state.autoTimer = null;
        if (onDone) onDone();
        return;
      }
      const ch = chars[idx];
      handleKeyPress(ch);
      setTimeout(() => handleKeyRelease(ch), 70);
      idx += 1;
      state.autoTimer = setTimeout(tick, 115);
    };
    tick();
  }

  function runReciprocityTest() {
    if (state.isAutoRunning) return;
    if (!state.cipherHistory) {
      showTapeFeedback('請先按下幾個字母產生密文，再進行對稱解密測試！', true);
      return;
    }

    const expectedPlain = state.plainHistory;
    const cipherToFeed = state.cipherHistory;

    // 歸回起始轉子位置並清空紙帶
    state.rotors.forEach((r, i) => {
      r.pos = state.initialPositions[i];
    });
    state.plainHistory = '';
    state.cipherHistory = '';
    renderRotors();
    renderTape();
    showTapeFeedback(`已歸回起始位 ${state.initialPositions.map((i) => ALPHABET[i]).join('-')}，正在重新輸入密文驗證對稱性…`);

    runAutoSequence(cipherToFeed, () => {
      state.tutorialSteps.testedReciprocity = true;
      updateTutorialChecklist();
      if (state.cipherHistory === expectedPlain) {
        audio.playSuccessChime();
        showTapeFeedback(`✅ 驗證成功！密文還原為完全一致的明文「${formatFiveGroups(expectedPlain)}」`);
      } else {
        showTapeFeedback('⚠️ 解密結果與原明文不同，請確認過程未中途手動變更轉子或插線。', true);
      }
    });
  }

  // ================= 任務破譯系統 =================
  function buildMissionSelector() {
    el.missionSelector.innerHTML = '';
    MISSIONS.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mission-tab-pill';
      const solved = Boolean(state.solvedMissions[m.id]);
      if (idx === state.activeMissionIdx) btn.classList.add('active');
      if (solved) btn.classList.add('solved');
      btn.textContent = solved ? `✓ ${m.shortLabel}` : m.shortLabel;
      btn.addEventListener('click', () => {
        stopAutoRun();
        state.activeMissionIdx = idx;
        renderMissionPanel();
      });
      el.missionSelector.appendChild(btn);
    });

    const solvedCount = MISSIONS.filter((m) => state.solvedMissions[m.id]).length;
    el.missionProgressBadge.textContent = `${solvedCount}/${MISSIONS.length}`;
  }

  function normalizePlugPairs(pairs) {
    return pairs
      .map((p) => {
        const arr = Array.isArray(p) ? [p[0], p[1]] : [p.a, p.b];
        return arr.sort().join('');
      })
      .sort()
      .join(',');
  }

  function checkMissionKeyMatch(mission) {
    const k = mission.key;
    const rotorsOk = state.rotors.every((r, i) => r.id === k.rotors[i]);
    const ringsOk = state.rotors.every((r, i) => ALPHABET[r.ring] === k.rings[i]);
    const currPosMatch = state.rotors.every((r, i) => ALPHABET[r.pos] === k.positions[i]);
    const initPosMatch = state.initialPositions.every((p, i) => ALPHABET[p] === k.positions[i]);
    const posOk = state.plainHistory.length === 0 ? currPosMatch : initPosMatch;
    const plugsOk = normalizePlugPairs(state.plugPairs) === normalizePlugPairs(k.plugs);
    return { rotorsOk, ringsOk, posOk, plugsOk, allOk: rotorsOk && ringsOk && posOk && plugsOk };
  }

  function renderMissionPanel() {
    buildMissionSelector();
    const m = MISSIONS[state.activeMissionIdx];
    const solved = Boolean(state.solvedMissions[m.id]);

    el.missionCode.textContent = m.code;
    el.missionTitle.textContent = m.title;
    el.missionBrief.textContent = m.brief;
    el.missionStatus.textContent = solved ? '已破譯 ✓' : '待破譯';
    el.missionStatus.classList.toggle('solved', solved);

    el.mkRotors.textContent = m.key.rotors.join(' - ');
    el.mkRings.textContent = m.key.rings.join(' - ');
    el.mkPos.textContent = m.key.positions.join(' - ');
    el.mkPlugs.textContent = m.key.plugs.length
      ? m.key.plugs.map(([a, b]) => `${a}${b}`).join(' ')
      : '無跳線';

    el.missionSuccessBanner.hidden = !solved;
    el.missionTranslation.textContent = m.translation;

    updateMissionStatusUI();
  }

  function updateMissionStatusUI() {
    const m = MISSIONS[state.activeMissionIdx];
    if (!m) return;

    const match = checkMissionKeyMatch(m);
    const setCheck = (node, ok) => {
      node.textContent = ok ? '✓' : '✗';
      node.classList.toggle('ok', ok);
    };
    setCheck(el.mkRotorsOk, match.rotorsOk);
    setCheck(el.mkRingsOk, match.ringsOk);
    setCheck(el.mkPosOk, match.posOk);
    setCheck(el.mkPlugsOk, match.plugsOk);

    // 標記截獲密電的輸入進度
    const typed = state.plainHistory;
    let matchedLen = 0;
    if (match.allOk) {
      while (matchedLen < typed.length && matchedLen < m.ciphertext.length && typed[matchedLen] === m.ciphertext[matchedLen]) {
        matchedLen += 1;
      }
    }

    let html = '';
    for (let i = 0; i < m.ciphertext.length; i++) {
      if (i > 0 && i % 5 === 0) html += ' ';
      const ch = m.ciphertext[i];
      if (i < matchedLen) {
        html += `<span class="done-char">${ch}</span>`;
      } else if (i === matchedLen && match.allOk && state.activeTab === 'missions') {
        html += `<span class="next-char">${ch}</span>`;
      } else {
        html += ch;
      }
    }
    el.missionCipherDisplay.innerHTML = html;

    // 鍵盤綠色提示下一個要輸入的密文字母
    Object.values(keyNodes).forEach((btn) => btn.classList.remove('mission-hint'));
    if (state.activeTab === 'missions' && match.allOk && matchedLen < m.ciphertext.length) {
      const nextCh = m.ciphertext[matchedLen];
      if (keyNodes[nextCh]) keyNodes[nextCh].classList.add('mission-hint');
    }

    if (matchedLen > 0) {
      el.missionDecodedPreview.textContent = state.cipherHistory.slice(0, matchedLen);
    } else {
      el.missionDecodedPreview.textContent = state.solvedMissions[m.id] ? m.plaintext : '—';
    }
  }

  function checkMissionProgress() {
    const m = MISSIONS[state.activeMissionIdx];
    if (!m) return;
    const match = checkMissionKeyMatch(m);
    if (match.allOk && state.plainHistory === m.ciphertext && state.cipherHistory === m.plaintext) {
      if (!state.solvedMissions[m.id]) {
        state.solvedMissions[m.id] = true;
        saveSolvedMissions();
      }
      audio.playSuccessChime();
      renderMissionPanel();
      showTapeFeedback(`🏆 成功破譯「${m.title}」！明文：${m.plaintext}`);
    } else {
      updateMissionStatusUI();
    }
  }

  function applyConfigToMachine(config) {
    stopAutoRun();
    state.rotors = config.rotors.map((id, i) => ({
      id,
      pos: charToIdx(config.positions[i]),
      ring: charToIdx(config.rings[i])
    }));
    state.initialPositions = state.rotors.map((r) => r.pos);
    state.plugPairs = (config.plugs || []).map(([a, b], i) => ({
      a,
      b,
      color: PLUG_COLORS[i % PLUG_COLORS.length]
    }));
    state.pendingPlug = null;
    state.plainHistory = '';
    state.cipherHistory = '';
    clearLitLamps();
    el.lastLampReadout.textContent = '已套用新設定';
    el.doubleStepBadge.hidden = true;
    state.tutorialSteps.configured = true;

    updateTutorialChecklist();
    renderRotors();
    renderPlugboard();
    renderTape();
    renderMissionPanel();
  }

  // ================= 事件綁定 =================
  function bindEvents() {
    // 靜音切換
    el.btnMute.addEventListener('click', () => {
      audio.muted = !audio.muted;
      el.btnMute.classList.toggle('muted', audio.muted);
      el.btnMute.setAttribute('aria-pressed', String(audio.muted));
      el.muteIcon.textContent = audio.muted ? '🔇' : '🔊';
      el.muteLabel.textContent = audio.muted ? '已靜音' : '音效開啟';
    });

    // 轉子控制（上/下滾輪、編號、環設定）
    for (let i = 0; i < 3; i++) {
      el.rotorUp[i].addEventListener('click', () => {
        if (state.isAutoRunning) return;
        state.rotors[i].pos = (state.rotors[i].pos + 1) % 26;
        if (state.plainHistory.length === 0) {
          state.initialPositions[i] = state.rotors[i].pos;
        }
        state.tutorialSteps.configured = true;
        audio.playRotorTick(true);
        updateTutorialChecklist();
        renderRotors([i]);
      });

      el.rotorDn[i].addEventListener('click', () => {
        if (state.isAutoRunning) return;
        state.rotors[i].pos = (state.rotors[i].pos + 25) % 26;
        if (state.plainHistory.length === 0) {
          state.initialPositions[i] = state.rotors[i].pos;
        }
        state.tutorialSteps.configured = true;
        audio.playRotorTick(false);
        updateTutorialChecklist();
        renderRotors([i]);
      });

      el.rotorSel[i].addEventListener('change', (ev) => {
        const chosen = ev.target.value;
        // 避免重複轉子：若其他槽已使用同一轉子，則互換
        const otherIdx = state.rotors.findIndex((r, idx) => idx !== i && r.id === chosen);
        if (otherIdx !== -1) {
          state.rotors[otherIdx].id = state.rotors[i].id;
        }
        state.rotors[i].id = chosen;
        state.tutorialSteps.configured = true;
        audio.playRotorTick(true);
        updateTutorialChecklist();
        renderRotors();
      });

      el.ringSel[i].addEventListener('change', (ev) => {
        state.rotors[i].ring = parseInt(ev.target.value, 10) || 0;
        state.tutorialSteps.configured = true;
        audio.playRotorTick(true);
        updateTutorialChecklist();
        renderRotors();
      });
    }

    // 初始位置設定 / 歸回
    el.btnSetInitial.addEventListener('click', () => {
      state.initialPositions = state.rotors.map((r) => r.pos);
      audio.playRotorTick(true);
      renderRotors();
      showTapeFeedback(`已將 ${state.initialPositions.map((i) => ALPHABET[i]).join('-')} 鎖定為起始密鑰位。`);
    });

    el.btnResetRotors.addEventListener('click', () => {
      stopAutoRun();
      state.rotors.forEach((r, i) => {
        r.pos = state.initialPositions[i];
      });
      audio.playRotorTick(false);
      renderRotors([0, 1, 2]);
      showTapeFeedback('轉子已歸回起始位置。');
    });

    // 清除全部插線
    el.btnClearPlugs.addEventListener('click', () => {
      state.plugPairs = [];
      state.pendingPlug = null;
      audio.playPlug(false);
      renderPlugboard();
      updateMissionStatusUI();
    });

    // 紙帶按鈕
    el.btnReciprocity.addEventListener('click', runReciprocityTest);

    el.btnCopyCipher.addEventListener('click', () => {
      const text = formatFiveGroups(state.cipherHistory);
      if (!text) {
        showTapeFeedback('目前尚無密文可複製。', true);
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showTapeFeedback(`已複製密文：${text}`),
          () => showTapeFeedback('瀏覽器不允許自動複製，請手動選取紙帶文字。', true)
        );
      } else {
        showTapeFeedback(`密文內容：${text}`);
      }
    });

    el.btnClearTape.addEventListener('click', () => {
      stopAutoRun();
      state.plainHistory = '';
      state.cipherHistory = '';
      state.initialPositions = state.rotors.map((r) => r.pos);
      clearLitLamps();
      el.lastLampReadout.textContent = '待機中';
      el.doubleStepBadge.hidden = true;
      renderRotors();
      renderTape();
      showTapeFeedback('紙帶已清空。');
    });

    // 分頁切換
    const switchTab = (tab) => {
      state.activeTab = tab;
      const isGuide = tab === 'guide';
      el.tabBtnGuide.classList.toggle('active', isGuide);
      el.tabBtnGuide.setAttribute('aria-selected', String(isGuide));
      el.panelGuide.hidden = !isGuide;
      el.panelGuide.classList.toggle('active', isGuide);

      el.tabBtnMissions.classList.toggle('active', !isGuide);
      el.tabBtnMissions.setAttribute('aria-selected', String(!isGuide));
      el.panelMissions.hidden = isGuide;
      el.panelMissions.classList.toggle('active', !isGuide);
      updateMissionStatusUI();
    };

    el.tabBtnGuide.addEventListener('click', () => switchTab('guide'));
    el.tabBtnMissions.addEventListener('click', () => switchTab('missions'));

    // 快速範例組態
    el.btnPresetBasic.addEventListener('click', () => {
      applyConfigToMachine({
        rotors: ['I', 'II', 'III'],
        rings: ['A', 'A', 'A'],
        positions: ['A', 'A', 'A'],
        plugs: []
      });
      showTapeFeedback('已套用標準測試設定（I-II-III · 起始 AAA · 無插線）。');
    });

    el.btnPresetDouble.addEventListener('click', () => {
      applyConfigToMachine({
        rotors: ['I', 'II', 'III'],
        rings: ['A', 'A', 'A'],
        positions: ['A', 'D', 'U'],
        plugs: []
      });
      showTapeFeedback('已就緒！連續按下任意 3 個鍵，觀察轉子從 ADU → ADV → AEW → BFX 的雙步進現象！');
    });

    el.btnPresetRandom.addEventListener('click', () => {
      const pool = ['I', 'II', 'III', 'IV', 'V'];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const letters = ALPHABET.split('');
      for (let i = letters.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [letters[i], letters[j]] = [letters[j], letters[i]];
      }
      const plugs = [];
      for (let i = 0; i < 6; i++) {
        plugs.push([letters[i * 2], letters[i * 2 + 1]]);
      }
      applyConfigToMachine({
        rotors: pool.slice(0, 3),
        rings: [ALPHABET[Math.floor(Math.random() * 26)], ALPHABET[Math.floor(Math.random() * 26)], ALPHABET[Math.floor(Math.random() * 26)]],
        positions: [ALPHABET[Math.floor(Math.random() * 26)], ALPHABET[Math.floor(Math.random() * 26)], ALPHABET[Math.floor(Math.random() * 26)]],
        plugs
      });
      showTapeFeedback('已產生全新隨機每日密鑰與 6 組插線！');
    });

    // 任務輔助按鈕
    el.btnApplyMissionKey.addEventListener('click', () => {
      const m = MISSIONS[state.activeMissionIdx];
      applyConfigToMachine(m.key);
      showTapeFeedback(`已套用「${m.title}」當日密鑰，請依綠框提示依序鍵入密文！`);
    });

    el.btnAutoDecodeMission.addEventListener('click', () => {
      const m = MISSIONS[state.activeMissionIdx];
      applyConfigToMachine(m.key);
      showTapeFeedback(`正在自動輸入截獲密電 (${m.ciphertext})…`);
      runAutoSequence(m.ciphertext);
    });

    // 實體鍵盤 A-Z 支援
    window.addEventListener('keydown', (ev) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (state.isAutoRunning) return;

      const key = ev.key.toUpperCase();
      if (key.length === 1 && ALPHABET.includes(key)) {
        ev.preventDefault();
        handleKeyPress(key);
      }
    });

    window.addEventListener('keyup', (ev) => {
      const key = ev.key.toUpperCase();
      if (key.length === 1 && ALPHABET.includes(key)) {
        handleKeyRelease(key);
      }
    });

    window.addEventListener('resize', () => {
      drawPlugCables();
    });
  }

  // ================= 初始化 =================
  buildRingSelects();
  buildHardwareGrids();
  bindEvents();
  renderRotors();
  renderPlugboard();
  renderTape();
  updateTutorialChecklist();
  renderMissionPanel();
})();
