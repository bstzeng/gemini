/**
 * RCTP Tower ATC — Main Controller
 * Connects ATCEngine, TowerScene3D, RadarView, GroundView, ATCAudio,
 * Flight Strips, Smart Command Dock, Raindrop Glass FX, and Menus.
 */

import {
  STAGES,
  WEATHER_PRESETS,
  buildSandboxConfig,
  getRunwayLabel
} from './data/rctpData.js';
import { ATCEngine, STATES } from './sim/atcEngine.js';
import { TowerScene3D } from './render/towerScene3D.js';
import { RadarView, GroundView } from './ui/radarViews.js';
import { ATCAudio } from './audio/atcAudio.js';

const STORAGE_KEY = 'rctp-tower-atc-records-v1';

const STATE_LABELS = {
  [STATES.APP_FAR]: '遠場進場中',
  [STATES.APP_HANDOFF_TWR]: '⭐ 待交接塔台',
  [STATES.FINAL]: '五邊進場（待核准降落）',
  [STATES.LANDING_ROLL]: '觸地減速滑跑中',
  [STATES.EXITING_RWY]: '脫離跑道中',
  [STATES.WAIT_HANDOFF_GND]: '⭐ 待交接地面滑回',
  [STATES.TAXI_TO_GATE]: '滑行前往登機門',
  [STATES.HOLD_CROSS_RWY]: '⚠️ 跑道口等待穿越！',
  [STATES.GO_AROUND]: '重飛繞圈再進場',
  [STATES.PARKED_DONE]: '已停妥登機門',
  [STATES.AT_GATE]: '⭐ 停機位請求後推',
  [STATES.PUSHING_BACK]: '拖車後推中',
  [STATES.PUSHBACK_DONE]: '⭐ 後推完成待滑行',
  [STATES.TAXI_TO_RWY]: '滑行前往跑道',
  [STATES.HOLD_SHORT_RWY]: '⭐ 跑道外待移交塔台',
  [STATES.READY_FOR_TWR]: '⭐ 跑道外待命起飛',
  [STATES.LINING_UP]: '進跑道對正中',
  [STATES.LINED_UP]: '⭐ 跑道內對正待起飛',
  [STATES.TAKEOFF_ROLL]: '加速起飛滾行中',
  [STATES.CLIMB_OUT]: '⭐ 爬升中待交接離場',
  [STATES.DEPARTED_DONE]: '已移交離場雷達'
};

// DOM References
const shellEl = document.getElementById('app-shell');
const canvas3dWrap = document.getElementById('canvas-3d');
const labelsLayer = document.getElementById('labels-layer');
const rainGlassCanvas = document.getElementById('rain-glass-canvas');
const towerFrameEl = document.getElementById('tower-frame-overlay');
const tutorialBannerEl = document.getElementById('tutorial-banner');
const tutorialTextEl = document.getElementById('tutorial-text');
const alertToastEl = document.getElementById('alert-toast');

const hudStageTitle = document.getElementById('hud-stage-title');
const hudRwyWind = document.getElementById('hud-rwy-wind');
const hudProgress = document.getElementById('hud-progress');
const hudSafety = document.getElementById('hud-safety');
const hudEfficiency = document.getElementById('hud-efficiency');
const cabAtisRwy = document.getElementById('cab-atis-rwy');
const cabAtisWind = document.getElementById('cab-atis-wind');
const cabAtisVis = document.getElementById('cab-atis-vis');
const cabClock = document.getElementById('cab-clock');

const stripsListEl = document.getElementById('strips-list');
const selectedHeaderEl = document.getElementById('selected-header');
const commandButtonsEl = document.getElementById('command-buttons');
const radioLogEl = document.getElementById('radio-log');
const aiStatusPill = document.getElementById('ai-status-pill');

const badgeStrips = document.getElementById('badge-strips');
const badgeGround = document.getElementById('badge-ground');
const badgeRadar = document.getElementById('badge-radar');

const modalMenu = document.getElementById('modal-menu');
const btnCloseMenu = document.getElementById('btn-close-menu');
const panelStages = document.getElementById('panel-stages');
const panelSandbox = document.getElementById('panel-sandbox');

const modalCopilot = document.getElementById('modal-copilot');
const modalResults = document.getElementById('modal-results');

// State
let engine = null;
let selectedId = null;
let currentStageConfig = STAGES[0];
let currentDifficulty = 'STANDARD';
let showHints = true;
let zoomedBinoc = false;
let alertTimer = null;
let lastCmdSignature = '';
let lastStripsTick = 0;

const audio = new ATCAudio();

const scene3D = new TowerScene3D(canvas3dWrap, {
  onSelectAircraft: (id) => selectAircraft(id, false),
  onTouchdown: () => audio.playTouchdown(),
  onTakeoffRoar: () => audio.playTakeoffRoar(),
  onLightning: () => audio.playThunder()
});

const radarView = new RadarView(document.getElementById('radar-canvas'), (id) => selectAircraft(id, true));
const groundView = new GroundView(document.getElementById('ground-canvas'), (id) => selectAircraft(id, true));

// ==================== RAINDROPS ON TOWER GLASS FX ====================
const rainDrops = Array.from({ length: 48 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 1.5 + Math.random() * 2.5,
  vy: 0.08 + Math.random() * 0.16
}));
const rainCtx = rainGlassCanvas.getContext('2d');

function renderRainGlass(dt, active) {
  rainGlassCanvas.classList.toggle('active', active);
  if (!active) return;
  const rect = rainGlassCanvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (rainGlassCanvas.width !== w || rainGlassCanvas.height !== h) {
    rainGlassCanvas.width = w;
    rainGlassCanvas.height = h;
  }
  rainCtx.clearRect(0, 0, w, h);
  rainCtx.fillStyle = 'rgba(203, 213, 225, 0.36)';
  rainCtx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  for (const d of rainDrops) {
    d.y += d.vy * dt;
    if (d.y > 1.05) {
      d.y = -0.05;
      d.x = Math.random();
    }
    const px = d.x * w;
    const py = d.y * h;
    rainCtx.beginPath();
    rainCtx.arc(px, py, d.r, 0, Math.PI * 2);
    rainCtx.fill();
    rainCtx.beginPath();
    rainCtx.moveTo(px, py - d.r * 5);
    rainCtx.lineTo(px, py);
    rainCtx.stroke();
  }
}

// ==================== STORAGE ====================
function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch (_) {
    return {};
  }
}

function saveRecord(summary) {
  if (!summary || summary.stageId === 'sandbox') return;
  const rec = loadRecords();
  const prev = rec[summary.stageId];
  if (!prev || summary.overall > prev.overall) {
    rec[summary.stageId] = { grade: summary.grade, overall: summary.overall };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
    } catch (_) {}
  }
}

// ==================== STAGE LAUNCH ====================
function startStage(stageConfig, spectate = false) {
  audio.unlock();
  audio.stopSpeech();
  currentStageConfig = stageConfig;
  selectedId = null;
  lastCmdSignature = '';

  engine = new ATCEngine(stageConfig, currentDifficulty, {
    onRadio: (entry, speak, pitch) => {
      renderRadioLog();
      if (speak) {
        audio.playRadioClick();
        const rate = engine && engine.timeScale >= 4 ? 1.25 : 1.08;
        audio.speakRadio(entry.en, pitch, rate);
      }
    },
    onAlert: (al) => {
      showAlertToast(al.type, `${al.title} — ${al.detail}`);
      audio.playAlert(al.type);
    },
    onSpawn: (ac) => {
      audio.playChime();
      if (!selectedId) selectAircraft(ac.id, false);
    },
    onFinish: (summary) => {
      saveRecord(summary);
      audio.setRainAmbience(false);
      showResultsModal(summary);
    }
  });

  // Apply copilot checkboxes
  if (spectate) {
    document.getElementById('chk-ai-spectate').checked = true;
  }
  syncCopilotFlags();

  // Setup 3D Weather & Direction
  scene3D.setWeatherAndDirection(stageConfig.weather, stageConfig.dir);
  scene3D.resetTowerView();
  zoomedBinoc = false;
  document.getElementById('btn-cam-zoom').classList.remove('active');
  document.getElementById('btn-cam-tower').classList.add('active');
  document.getElementById('btn-cam-track').classList.remove('active');

  audio.setRainAmbience(stageConfig.weather === 'STORM');

  // Update HUD text
  const rwyPair = stageConfig.dir === '05' ? '05L / 05R' : '23L / 23R';
  const wPreset = WEATHER_PRESETS[stageConfig.weather] || WEATHER_PRESETS.DAY;
  hudStageTitle.textContent = stageConfig.title;
  hudRwyWind.textContent = `RWY ${rwyPair} · ${wPreset.icon} ${stageConfig.wind.speedKt}kt`;
  cabAtisRwy.textContent = `RWY ${rwyPair}`;
  cabAtisWind.textContent = `WIND ${stageConfig.wind.dirDeg}° ${stageConfig.wind.speedKt}KT`;
  cabAtisVis.textContent = `VIS ${wPreset.visibilityText}`;

  // Reset speed UI
  document.querySelectorAll('.spd-btn[data-speed]').forEach((b) => {
    b.classList.toggle('active', b.dataset.speed === '1');
  });
  document.getElementById('btn-pause').textContent = '⏸';
  document.getElementById('btn-pause').classList.remove('active');

  btnCloseMenu.hidden = false;
  modalMenu.hidden = true;
  modalResults.hidden = true;
  renderRadioLog();
  renderStrips();
  renderCommandDock(true);
}

function selectAircraft(id, panTower = true) {
  selectedId = id;
  if (engine && panTower) {
    const ac = engine.aircraft.find((a) => a.id === id);
    if (ac) scene3D.lookAtAircraft(ac);
  }
  renderStrips();
  renderCommandDock(true);
}

function showAlertToast(type, text) {
  alertToastEl.className = `alert-toast ${type}`;
  alertToastEl.textContent = text;
  alertToastEl.hidden = false;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => {
    alertToastEl.hidden = true;
  }, 4600);
}

// ==================== UI RENDERERS ====================
function renderStageCards() {
  const records = loadRecords();
  panelStages.innerHTML = '';
  for (const st of STAGES) {
    const w = WEATHER_PRESETS[st.weather];
    const rec = records[st.id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stage-card';
    btn.innerHTML = `
      <div class="stage-card-top">
        <span class="stage-num">STAGE 0${st.index} · ${'★'.repeat(st.stars)}</span>
        ${rec ? `<span class="stage-best">最佳 ${rec.grade} (${rec.overall})</span>` : `<span class="stage-num">${st.estMinutes}</span>`}
      </div>
      <h3>${st.title}</h3>
      <p>${st.description}</p>
      <div class="stage-tags">
        <span class="s-tag">${w.icon} ${w.nameZh}</span>
        <span class="s-tag">RWY ${st.dir === '05' ? '05L/05R' : '23L/23R'}</span>
        <span class="s-tag">${st.flights.length} 架次</span>
      </div>
    `;
    btn.addEventListener('click', () => {
      document.getElementById('chk-ai-spectate').checked = false;
      startStage(st, false);
    });
    panelStages.appendChild(btn);
  }
}

function renderRadioLog() {
  if (!engine) return;
  const top = engine.radioLog.slice(0, 4);
  radioLogEl.innerHTML = top
    .map(
      (r) => `
      <div class="radio-line">
        <span class="radio-spk">[${r.speaker}]</span>
        <span class="radio-en">${r.en}</span>
        <span class="radio-zh">${r.zh}</span>
      </div>`
    )
    .join('');
}

function renderStrips() {
  if (!engine) return;
  const active = engine.aircraft
    .filter((a) => !a.completed)
    .sort((a, b) => {
      const emgDiff = (b.emergency ? 1 : 0) - (a.emergency ? 1 : 0);
      if (emgDiff !== 0) return emgDiff;
      const attDiff = (b.needsAttention ? 1 : 0) - (a.needsAttention ? 1 : 0);
      if (attDiff !== 0) return attDiff;
      return a.spawnedAt - b.spawnedAt;
    });

  if (active.length === 0) {
    stripsListEl.innerHTML = `<div style="padding:14px;text-align:center;color:#94a3b8;font-size:12px;">等待下一班機向塔台報到...</div>`;
    return;
  }

  stripsListEl.innerHTML = active
    .map((ac) => {
      const rwyLbl = getRunwayLabel(ac.runway, engine.dir);
      const isSelected = ac.id === selectedId;
      const emgClass = ac.emergency ? 'emg' : ac.kind === 'ARR' ? 'arr' : 'dep';
      const wakeHeavy = ac.acType.wakeRank >= 2 ? 'heavy' : '';
      let stateTxt = STATE_LABELS[ac.state] || ac.state;
      if (ac.state === STATES.FINAL && ac.clearedToLand) stateTxt = '✅ 已許可降落進場中';
      if (ac.holdManual) stateTxt = '⏸ 原地等待中';
      if (ac.emergency === 'MAYDAY') stateTxt = `🚨 MAYDAY · ${stateTxt}`;
      if (ac.emergency === 'LOW_FUEL' && ac.fuelTimer !== null) {
        stateTxt = `⛽ 剩 ${Math.ceil(ac.fuelTimer)}s · ${stateTxt}`;
      }

      const showPatience = engine.difficulty.patienceEnabled && !engine.stage.tutorial;
      const pColor = ac.patience < 35 ? '#ef4444' : ac.patience < 65 ? '#fbbf24' : '#34d399';

      return `
        <div class="strip-card ${emgClass} ${isSelected ? 'selected' : ''}" data-ac-id="${ac.id}" role="option" aria-selected="${isSelected}">
          <div class="strip-bar"></div>
          <div class="strip-main">
            <div class="strip-row-1">
              <span class="strip-callsign">${ac.callsign}</span>
              <span class="strip-airline">${ac.airline.nameZh} · ${ac.acType.code}</span>
              <span class="strip-wake ${wakeHeavy}">${ac.acType.wakeClass}</span>
            </div>
            <div class="strip-row-2">
              <span class="strip-seat">${ac.seat}</span>
              <span class="strip-state">${stateTxt}</span>
            </div>
          </div>
          <div class="strip-right">
            <span class="strip-rwy">${rwyLbl} · ${ac.gate.id}</span>
            ${
              showPatience
                ? `<div class="patience-bar"><div class="patience-fill" style="width:${Math.round(ac.patience)}%;background:${pColor}"></div></div>`
                : ac.needsAttention
                  ? `<span class="strip-dot" title="需要指令"></span>`
                  : ''
            }
          </div>
        </div>
      `;
    })
    .join('');

  stripsListEl.querySelectorAll('.strip-card').forEach((card) => {
    card.addEventListener('click', () => {
      selectAircraft(card.dataset.acId, true);
    });
  });
}

function renderCommandDock(force = false) {
  if (!engine) return;
  const ac = engine.aircraft.find((a) => a.id === selectedId && !a.completed);
  if (!ac) {
    if (lastCmdSignature !== 'NONE' || force) {
      lastCmdSignature = 'NONE';
      selectedHeaderEl.textContent = '請點選上方進度條、3D 飛機或雷達光點';
      commandButtonsEl.innerHTML = '';
    }
    return;
  }

  const cmds = engine.getAvailableCommands(ac);
  const sig = `${ac.id}|${ac.state}|${ac.clearedToLand}|${ac.holdManual}|${cmds.map((c) => `${c.id}:${c.labelZh}:${c.disabled}:${c.recommended}`).join(',')}`;
  if (!force && sig === lastCmdSignature) return;
  lastCmdSignature = sig;

  const rwyLbl = getRunwayLabel(ac.runway, engine.dir);
  const kindStr = ac.kind === 'ARR' ? '進場' : '離場';
  selectedHeaderEl.textContent = `${ac.callsign}（${ac.airline.nameZh} ${ac.acType.code}｜${kindStr} ${rwyLbl}｜${ac.routeLabel}）`;

  if (cmds.length === 0) {
    commandButtonsEl.innerHTML = `<div style="grid-column:1/-1;font-size:12px;color:#94a3b8;padding:10px 4px;">✈️ 班機正依許可執行中，暫時無須下達新指令。</div>`;
    return;
  }

  commandButtonsEl.innerHTML = cmds
    .map(
      (c) => `
      <button type="button"
        class="cmd-btn ${c.style || ''} ${showHints && c.recommended && !c.disabled ? 'recommended' : ''}"
        data-cmd="${c.id}"
        ${c.disabled ? 'disabled' : ''}>
        <span class="kbd-hint">${c.shortcut}</span>
        <strong>${c.labelZh}</strong>
        <small>${c.reason || c.labelEn}</small>
      </button>
    `
    )
    .join('');

  commandButtonsEl.querySelectorAll('.cmd-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      engine.issueCommand(ac.id, btn.dataset.cmd, false);
      renderStrips();
      renderCommandDock(true);
    });
  });
}

function render3DLabels() {
  if (!engine) return;
  const labels = scene3D.getProjectedLabels(engine);
  // Keep lightweight DOM pool synced
  labelsLayer.innerHTML = labels
    .map((l) => {
      const cls = [
        'ac-tag-3d',
        l.kind === 'ARR' ? 'arr' : 'dep',
        l.emergency ? 'emg' : '',
        l.id === selectedId ? 'selected' : ''
      ]
        .filter(Boolean)
        .join(' ');
      return `<button type="button" class="${cls}" data-ac-id="${l.id}" style="left:${l.x.toFixed(1)}px;top:${l.y.toFixed(1)}px">${l.callsign}${l.needsAttention ? ' ●' : ''}</button>`;
    })
    .join('');

  labelsLayer.querySelectorAll('.ac-tag-3d').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      selectAircraft(el.dataset.acId, false);
    });
  });
}

function showResultsModal(summary) {
  document.getElementById('res-grade').textContent = summary.grade;
  document.getElementById('res-title').textContent = summary.stageTitle;
  document.getElementById('res-subtitle').textContent =
    summary.grade === 'S'
      ? '完美無瑕的桃園塔台大師級指揮！'
      : summary.grade === 'A'
        ? '流暢安全，表現非常優秀！'
        : '全數班機平安完班，再多留意尾流與跑道間距即可拿 S！';

  document.getElementById('res-flights').textContent = `${summary.completedCount}/${summary.totalFlights}`;
  document.getElementById('res-safety').textContent = String(summary.safetyScore);
  document.getElementById('res-eff').textContent = `${summary.efficiencyScore}%`;
  document.getElementById('res-ga').textContent = String(summary.goAroundCount);
  document.getElementById('res-emg').textContent = `${summary.emergenciesHandled}/${summary.emergenciesTotal}`;
  document.getElementById('res-overall').textContent = String(summary.overall);

  const incEl = document.getElementById('res-incidents');
  if (summary.incidents.length === 0) {
    incEl.innerHTML = `<div class="inc-ok">🏆 本班次零違規、零衝突安全紀錄！</div>`;
  } else {
    incEl.innerHTML = summary.incidents
      .map((i) => `<div class="inc-item"><strong>${i.title}</strong>（-${i.penalty} 分）：${i.detail}</div>`)
      .join('');
  }

  const nextIdx = STAGES.findIndex((s) => s.id === summary.stageId) + 1;
  const nextBtn = document.getElementById('btn-res-next');
  nextBtn.hidden = !(nextIdx > 0 && nextIdx < STAGES.length);
  nextBtn.onclick = () => startStage(STAGES[nextIdx], false);

  renderStageCards();
  modalResults.hidden = false;
}

// ==================== CONTROLS & EVENTS ====================
function syncCopilotFlags() {
  if (!engine) return;
  engine.aiGround = document.getElementById('chk-ai-ground').checked;
  engine.aiApproach = document.getElementById('chk-ai-approach').checked;
  engine.aiFullSpectate = document.getElementById('chk-ai-spectate').checked;
  const anyAI = engine.aiGround || engine.aiApproach || engine.aiFullSpectate;
  aiStatusPill.hidden = !anyAI;
  aiStatusPill.textContent = engine.aiFullSpectate ? '👀 全自動觀景演示' : '🤖 AI 副手值班中';
}

// Topbar buttons
document.getElementById('btn-menu').addEventListener('click', () => {
  renderStageCards();
  modalMenu.hidden = false;
});
btnCloseMenu.addEventListener('click', () => {
  modalMenu.hidden = true;
});

document.getElementById('tab-stages').addEventListener('click', () => {
  document.getElementById('tab-stages').classList.add('active');
  document.getElementById('tab-sandbox').classList.remove('active');
  panelStages.hidden = false;
  panelSandbox.hidden = true;
});
document.getElementById('tab-sandbox').addEventListener('click', () => {
  document.getElementById('tab-sandbox').classList.add('active');
  document.getElementById('tab-stages').classList.remove('active');
  panelStages.hidden = true;
  panelSandbox.hidden = false;
});

document.querySelectorAll('#diff-pills .diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentDifficulty = btn.dataset.diff;
    document.querySelectorAll('#diff-pills .diff-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

function launchSandbox(spectate) {
  const cfg = buildSandboxConfig({
    dir: document.getElementById('sb-dir').value,
    weather: document.getElementById('sb-weather').value,
    density: document.getElementById('sb-density').value,
    emergencies: document.getElementById('sb-emergencies').checked
  });
  document.getElementById('chk-ai-spectate').checked = spectate;
  startStage(cfg, spectate);
}
document.getElementById('btn-start-sandbox').addEventListener('click', () => launchSandbox(false));
document.getElementById('btn-start-spectate').addEventListener('click', () => launchSandbox(true));

// Speed & Pause
document.getElementById('btn-pause').addEventListener('click', togglePause);
function togglePause() {
  if (!engine) return;
  engine.paused = !engine.paused;
  const btn = document.getElementById('btn-pause');
  btn.textContent = engine.paused ? '▶' : '⏸';
  btn.classList.toggle('active', engine.paused);
}
document.querySelectorAll('.spd-btn[data-speed]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!engine) return;
    engine.timeScale = Number(btn.dataset.speed);
    if (engine.paused) togglePause();
    document.querySelectorAll('.spd-btn[data-speed]').forEach((b) => b.classList.toggle('active', b === btn));
  });
});

// Audio toggles
document.getElementById('btn-sfx').addEventListener('click', (e) => {
  audio.sfxEnabled = !audio.sfxEnabled;
  e.currentTarget.setAttribute('aria-pressed', String(audio.sfxEnabled));
  e.currentTarget.textContent = audio.sfxEnabled ? '🔊' : '🔇';
  if (!audio.sfxEnabled) audio.setRainAmbience(false);
  else if (engine && engine.stage.weather === 'STORM') audio.setRainAmbience(true);
});
document.getElementById('btn-voice').addEventListener('click', (e) => {
  audio.voiceEnabled = !audio.voiceEnabled;
  e.currentTarget.setAttribute('aria-pressed', String(audio.voiceEnabled));
  if (!audio.voiceEnabled) audio.stopSpeech();
});

// Copilot & Display Modal
document.getElementById('btn-copilot').addEventListener('click', () => {
  modalCopilot.hidden = false;
});
document.getElementById('btn-close-copilot').addEventListener('click', () => {
  modalCopilot.hidden = true;
});
document.getElementById('btn-done-copilot').addEventListener('click', () => {
  modalCopilot.hidden = true;
});
document.getElementById('btn-restart-stage').addEventListener('click', () => {
  modalCopilot.hidden = true;
  startStage(currentStageConfig, document.getElementById('chk-ai-spectate').checked);
});
['chk-ai-ground', 'chk-ai-approach', 'chk-ai-spectate'].forEach((id) => {
  document.getElementById(id).addEventListener('change', syncCopilotFlags);
});
document.getElementById('chk-conflict-lines').addEventListener('change', (e) => {
  radarView.showConflictLines = e.target.checked;
});
document.getElementById('chk-hints').addEventListener('change', (e) => {
  showHints = e.target.checked;
  renderCommandDock(true);
});
document.getElementById('chk-frame').addEventListener('change', (e) => {
  towerFrameEl.classList.toggle('hidden', !e.target.checked);
});
document.getElementById('chk-quality').addEventListener('change', (e) => {
  scene3D.setQuality(e.target.checked ? 'HIGH' : 'STANDARD');
});

// Camera Buttons
document.getElementById('btn-cam-tower').addEventListener('click', () => {
  scene3D.resetTowerView();
  zoomedBinoc = false;
  document.getElementById('btn-cam-tower').classList.add('active');
  document.getElementById('btn-cam-track').classList.remove('active');
  document.getElementById('btn-cam-zoom').classList.remove('active');
});
document.getElementById('btn-cam-track').addEventListener('click', () => {
  if (!selectedId && engine && engine.aircraft.length > 0) {
    const first = engine.aircraft.find((a) => !a.completed);
    if (first) selectAircraft(first.id, false);
  }
  scene3D.setCameraMode('TRACK');
  document.getElementById('btn-cam-track').classList.add('active');
  document.getElementById('btn-cam-tower').classList.remove('active');
});
document.getElementById('btn-cam-zoom').addEventListener('click', (e) => {
  zoomedBinoc = !zoomedBinoc;
  scene3D.setCameraMode('TOWER');
  scene3D.setBinocularsZoom(zoomedBinoc);
  e.currentTarget.classList.toggle('active', zoomedBinoc);
  document.getElementById('btn-cam-tower').classList.add('active');
  document.getElementById('btn-cam-track').classList.remove('active');
});
document.getElementById('btn-expand-3d').addEventListener('click', () => {
  shellEl.classList.remove('expand-deck');
  shellEl.classList.toggle('expand-3d');
});
document.getElementById('btn-expand-deck').addEventListener('click', (e) => {
  shellEl.classList.remove('expand-3d');
  const expanded = shellEl.classList.toggle('expand-deck');
  e.currentTarget.textContent = expanded ? '▼' : '▲';
});

// Mobile Portrait Tabs
document.querySelectorAll('.m-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;
    document.querySelectorAll('.m-tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.deck-pane').forEach((p) => p.classList.toggle('active-pane', p.dataset.pane === target));
  });
});

// Results Modal Buttons
document.getElementById('btn-res-menu').addEventListener('click', () => {
  modalResults.hidden = true;
  renderStageCards();
  modalMenu.hidden = false;
});
document.getElementById('btn-res-replay').addEventListener('click', () => {
  modalResults.hidden = true;
  startStage(currentStageConfig, false);
});

// Keyboard Shortcuts (Desktop)
window.addEventListener('keydown', (e) => {
  if (!modalMenu.hidden || !modalCopilot.hidden || !modalResults.hidden) return;
  if (e.code === 'Space') {
    e.preventDefault();
    togglePause();
  } else if (e.code === 'Tab' && engine) {
    e.preventDefault();
    const urgent = engine.aircraft.filter((a) => !a.completed && a.needsAttention);
    const pool = urgent.length > 0 ? urgent : engine.aircraft.filter((a) => !a.completed);
    if (pool.length > 0) {
      const idx = pool.findIndex((a) => a.id === selectedId);
      const next = pool[(idx + 1) % pool.length];
      selectAircraft(next.id, true);
    }
  } else if (/^Digit[1-6]$/.test(e.code) && engine && selectedId) {
    const num = Number(e.code.replace('Digit', ''));
    const ac = engine.aircraft.find((a) => a.id === selectedId && !a.completed);
    if (!ac) return;
    const cmds = engine.getAvailableCommands(ac);
    const target = cmds[num - 1];
    if (target && !target.disabled) {
      audio.unlock();
      engine.issueCommand(ac.id, target.id, false);
      renderStrips();
      renderCommandDock(true);
    }
  }
});

// ==================== MAIN ANIMATION LOOP ====================
let lastTs = performance.now();

function frame(now) {
  const rawDt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  if (engine) {
    engine.step(rawDt);
    scene3D.syncAndRender(engine, selectedId, rawDt);
    radarView.render(engine, selectedId, rawDt);
    groundView.render(engine, selectedId, rawDt);
    renderRainGlass(rawDt, engine.stage.weather === 'STORM');

    // Update live HUD metrics
    hudProgress.textContent = `${engine.completedCount}/${engine.totalFlights}`;
    hudSafety.textContent = String(Math.round(engine.safetyScore));
    hudEfficiency.textContent = String(Math.round(engine.efficiencyScore));

    // Clock starting at 08:00 / 17:30 / 23:00 depending on weather
    const baseMin =
      engine.stage.weather === 'DUSK' ? 17 * 60 + 20 : engine.stage.weather === 'NIGHT' || engine.stage.weather === 'STORM' ? 23 * 60 : engine.stage.weather === 'FOG' ? 5 * 60 + 40 : 8 * 60;
    const totalMin = Math.floor(baseMin + engine.time * 0.5);
    const hh = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    cabClock.textContent = `${hh}:${mm} LT`;

    // Tutorial hint
    const tutHint = engine.getTutorialHint();
    if (tutHint) {
      tutorialBannerEl.hidden = false;
      tutorialTextEl.textContent = tutHint;
    } else {
      tutorialBannerEl.hidden = true;
    }

    // Mobile tab badges
    const att = engine.getAttentionCounts();
    const setBadge = (el, n) => {
      el.hidden = n <= 0;
      el.textContent = String(n);
    };
    setBadge(badgeStrips, att.total);
    setBadge(badgeGround, att.gnd);
    setBadge(badgeRadar, att.app);

    // Throttled DOM updates (~4 Hz) for smooth touch tapping
    lastStripsTick += rawDt;
    if (lastStripsTick >= 0.25) {
      lastStripsTick = 0;
      renderStrips();
      renderCommandDock(false);
      render3DLabels();
    }
  } else {
    // Background idle pan while menu is open
    scene3D.towerYaw += rawDt * 0.04;
    scene3D.syncAndRender(
      {
        aircraft: [],
        vehicles: [],
        runways: { N: { closedTimer: 0 }, S: { closedTimer: 0 } },
        fxEvents: []
      },
      null,
      rawDt
    );
  }

  requestAnimationFrame(frame);
}

// Bootstrap
renderStageCards();
scene3D.setWeatherAndDirection('DAY', '05');
scene3D.resetTowerView();
const urlParams = new URLSearchParams(window.location.search);
const autoStage = urlParams.get('stage');
if (autoStage) {
  const found = STAGES.find((s) => s.id === autoStage);
  if (found) startStage(found, urlParams.get('spectate') === '1');
}
requestAnimationFrame(frame);
