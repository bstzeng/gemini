/**
 * Project Everest 8848.86 — Main Application Entry & Traditional Chinese UI Orchestrator
 */

import { EverestAudio } from "./engine/audio.js";
import { EverestEngine } from "./engine/engine.js";
import { estimateTemperatureC, RouteQuery, speedFactorForElevation, TIME_SCALES } from "./engine/math.js";
import { ExpeditionController } from "./game/expeditionController.js";
import { NpcManager, TEAM_ROSTER } from "./game/npcManager.js";
import { PlayerController } from "./game/player.js";
import { SaveManager } from "./game/saveManager.js";
import { downloadCertificatePng, generateCertificateCanvas } from "./ui/certificate.js";
import { ExpeditionMapView } from "./ui/mapView.js";
import { PeakLabelOverlay } from "./ui/peakLabels.js";
import { FloatingOrigin } from "./world/floatingOrigin.js";
import { EverestTerrain } from "./world/terrain.js";
import { EverestWorldBuilder } from "./world/worldBuilder.js";

const WEATHER_LABELS = {
  clear: "☀️ 晴朗",
  cloudy: "⛅ 多雲",
  snow: "🌨️ 降雪",
  fog: "🌫️ 濃霧",
};

const DRIVE_LABELS = {
  manual: "手動",
  semi: "半自動",
  auto: "全自動",
};

const CAMERA_LABELS = {
  third: "第三人稱",
  first: "第一人稱",
  free: "自由攝影",
};

const GEAR_LABELS = {
  ebc: "大本營羽絨外套・登山杖",
  icefall: "冰瀑頭盔・冰爪・吊帶・冰斧",
  cwm: "高山防風層・冰爪・頭盔",
  high_camp: "重裝羽絨・固定繩上升器",
  summit_suit: "8000m 連身羽絨服・氧氣瓶",
  summit_oxygen: "8000m 連身服・氧氣面罩（自動戴上）",
};

async function loadJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`無法載入資料：${url} (${res.status})`);
  return res.json();
}

function formatClock(simHour, day) {
  const h = Math.floor(simHour);
  const m = Math.floor((simHour - h) * 60);
  return `Day ${day} · ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function formatRealTime(sec) {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

async function boot() {
  const loadingEl = document.getElementById("loading-screen");
  const loadingStatus = document.getElementById("loading-status");
  const canvas = document.getElementById("render-canvas");

  try {
    loadingStatus.textContent = "載入 1:1 南坡路線與喜馬拉雅群峰資料…";
    const [routeData, peaksData, historyData, licensesData] = await Promise.all([
      loadJson("./data/built/demo-route.json"),
      loadJson("./data/built/peaks.json"),
      loadJson("./data/built/history.json"),
      loadJson("./data/built/licenses.json"),
    ]);

    loadingStatus.textContent = "初始化 Babylon.js 引擎（優先嘗試 WebGPU，失敗退回 WebGL 2）…";
    const engineWrap = new EverestEngine(canvas);
    const rendererInfo = await engineWrap.init();

    loadingStatus.textContent = "建置 1:1 地形、昆布冰瀑、五大營地與 500 名 NPC…";
    const routeQuery = new RouteQuery(routeData);
    const startPt = routeQuery.points[0];
    const floatingOrigin = new FloatingOrigin(startPt.x, startPt.y, startPt.z);

    const audio = new EverestAudio();
    const saveManager = new SaveManager();
    await saveManager.init();

    const terrain = new EverestTerrain(engineWrap.scene, routeQuery, peaksData, floatingOrigin);
    const world = new EverestWorldBuilder(engineWrap.scene, routeQuery, terrain, floatingOrigin);
    const player = new PlayerController(engineWrap.scene, canvas, routeQuery, terrain, floatingOrigin, audio);
    const npcManager = new NpcManager(engineWrap.scene, routeQuery, terrain, floatingOrigin);
    const controller = new ExpeditionController(routeQuery, world, player, npcManager, audio, saveManager, historyData);

    // Pre-stream initial EBC tiles before showing scene
    terrain.updateStreaming(startPt.x, startPt.y, startPt.z, 0.7, 0.7);
    player._updateCameraAndAvatar(0.016);

    const peakOverlay = new PeakLabelOverlay(
      document.getElementById("peak-labels-layer"),
      peaksData,
      engineWrap.scene,
      floatingOrigin
    );

    const mapCanvas = document.getElementById("map-canvas");
    const mapView = new ExpeditionMapView(mapCanvas, routeQuery, peaksData, terrain, npcManager, controller);

    // Populate Briefing team roster & landmark quick jump list
    const rosterEl = document.getElementById("briefing-roster");
    rosterEl.innerHTML = [
      `<div class="roster-chip you"><strong>你</strong><span>商業隊登山客</span></div>`,
      ...TEAM_ROSTER.map((m) => `<div class="roster-chip"><strong>${m.name}</strong><span>${m.role}</span></div>`),
    ].join("");

    const jumpSelect = document.getElementById("briefing-landmark-select");
    const jumpTargets = routeQuery.anchors.filter((a) => a.campId || a.landmark === "LadderH1" || a.landmark === "Balcony" || a.landmark === "SouthSummit");
    jumpTargets.forEach((a) => {
      const opt = document.createElement("option");
      opt.value = a.id;
      opt.textContent = `${a.name} (${Math.round(a.elev)} m)`;
      jumpSelect.appendChild(opt);
    });

    // Populate History & Licenses drawers
    const historyListEl = document.getElementById("history-list");
    const guideLog = [];
    function renderHistoryList() {
      historyListEl.innerHTML = historyData
        .map(
          (h) => `
        <article class="history-card ${h.sensitive ? "sensitive" : ""}">
          <div class="history-head">
            <span class="history-year">${h.year}</span>
            <strong>${h.title}</strong>
            <span class="history-date">${h.date}</span>
          </div>
          <p>${h.summary}</p>
          <p class="history-geo">地貌與玩法備註：${h.geomorphologyNote}</p>
          <div class="history-source">出處：${h.source}</div>
        </article>`
        )
        .join("");
    }
    renderHistoryList();

    // Check existing autosave for "Continue" button
    const existingAuto = await saveManager.readSave("autosave");
    const btnContinue = document.getElementById("btn-continue-save");
    if (existingAuto) {
      btnContinue.hidden = false;
      btnContinue.textContent = `繼續上次行程（${Math.round(existingAuto.worldPos?.y || 5364)} m · ${existingAuto.segmentId}）`;
    }

    // UI Helper refs
    const hudRoot = document.getElementById("hud-root");
    const briefingModal = document.getElementById("briefing-modal");
    const mapModal = document.getElementById("map-modal");
    const menuModal = document.getElementById("menu-modal");
    const summitModal = document.getElementById("summit-modal");
    const guideModal = document.getElementById("guide-modal");
    const timelapseOverlay = document.getElementById("timelapse-overlay");
    const replayBar = document.getElementById("replay-bar");
    const toastEl = document.getElementById("toast");
    const regionBanner = document.getElementById("region-banner");
    const facilityBanner = document.getElementById("facility-banner");

    let toastTimer = null;
    function showToast(text, icon = "🏔️") {
      toastEl.innerHTML = `<span>${icon}</span> <span>${text}</span>`;
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => (toastEl.hidden = true), 4200);
    }

    let regionTimer = null;
    function showRegionBanner(title, subtitle) {
      document.getElementById("region-title").textContent = title;
      document.getElementById("region-sub").textContent = subtitle;
      regionBanner.hidden = false;
      clearTimeout(regionTimer);
      regionTimer = setTimeout(() => (regionBanner.hidden = true), 4600);
    }

    function pushGuideNote(title, text) {
      guideLog.unshift({ title, text, time: controller.formatClockLabel() });
      document.getElementById("guide-banner-title").textContent = title;
      document.getElementById("guide-banner-text").textContent = text;
      document.getElementById("guide-banner").hidden = false;
      const logEl = document.getElementById("guide-log-list");
      logEl.innerHTML = guideLog
        .map((g) => `<div class="guide-entry"><strong>${g.title}</strong> <small>${g.time}</small><p>${g.text}</p></div>`)
        .join("");
    }

    function syncInputBlock() {
      const anyModalOpen = !briefingModal.hidden || !mapModal.hidden || !menuModal.hidden || !summitModal.hidden || !guideModal.hidden;
      player.inputBlockedByUI = anyModalOpen;
    }

    // Wire Controller Callbacks
    controller.callbacks.onToast = showToast;
    controller.callbacks.onRegionTitle = showRegionBanner;
    controller.callbacks.onGuideNote = pushGuideNote;
    controller.callbacks.onHistoryCard = (h) => {
      showToast(`解鎖歷史檔案：${h.title}（按導覽/歷史可隨時重讀）`, "📜");
    };
    controller.callbacks.onCampInspect = (fac) => {
      if (fac) {
        facilityBanner.innerHTML = `<strong>${fac.icon} ${fac.label}</strong><p>${fac.desc}</p>`;
        facilityBanner.hidden = false;
      } else {
        facilityBanner.hidden = true;
      }
    };
    controller.callbacks.onTimeLapseUpdate = (tl) => {
      if (!tl || !tl.active) {
        timelapseOverlay.hidden = true;
      } else {
        timelapseOverlay.hidden = false;
        document.getElementById("timelapse-label").textContent = tl.label;
        document.getElementById("timelapse-clock").textContent = formatClock(controller.simHour, controller.day);
        document.getElementById("timelapse-fill").style.width = `${Math.round(tl.progress * 100)}%`;
      }
    };
    controller.callbacks.onSummitReached = (report) => {
      openSummitModal(report);
    };
    controller.callbacks.onReturnedToEbc = (report) => {
      showToast("🎉 恭喜完成完整往返遠征：大本營 → 8,848.86 m 峰頂 → 徒步返回大本營！", "🏆");
      openSummitModal(report, true);
    };

    function openSummitModal(report, isRoundTrip = false) {
      document.getElementById("summit-heading").textContent = isRoundTrip
        ? "🏆 完整往返遠征達成！"
        : "🏔️ 登頂成功！海拔 8,848.86 公尺";
      document.getElementById("summit-badge").textContent = report.completion.fullExpeditionCertified
        ? "★ 完整連續遠征認證（EBC → C1 → C2 → C3 → C4 → 峰頂）"
        : "◎ 分段探索紀念（含快速跳轉紀錄）";
      document.getElementById("summit-stats").innerHTML = `
        <div><span>實際遊玩時間</span><strong>${formatRealTime(report.realPlaySec)}</strong></div>
        <div><span>總步行里程</span><strong>${(report.distanceM / 1000).toFixed(2)} km</strong></div>
        <div><span>累積垂直爬升</span><strong>+${report.elevGainM} m</strong></div>
        <div><span>回放校核里程</span><strong>${(report.replayDistanceM / 1000).toFixed(2)} km</strong></div>
      `;
      const prevCanvas = generateCertificateCanvas(report, routeData, controller.settings.showTaiwanFlag);
      const previewImg = document.getElementById("cert-preview-img");
      previewImg.src = prevCanvas.toDataURL("image/png");
      summitModal.hidden = false;
      syncInputBlock();
    }

    // Briefing buttons
    document.getElementById("btn-start-expedition").addEventListener("click", () => {
      controller.climberName = document.getElementById("input-climber-name").value.trim() || "台灣遠征隊員";
      player.gameMode = "expedition";
      briefingModal.hidden = true;
      controller.startFromBriefing();
      syncInputBlock();
    });

    document.getElementById("btn-start-auto").addEventListener("click", () => {
      controller.climberName = document.getElementById("input-climber-name").value.trim() || "台灣遠征隊員";
      player.gameMode = "expedition";
      briefingModal.hidden = true;
      controller.startFromBriefing();
      player.setDriveMode("auto");
      controller.setTimeScale(5);
      showToast("已啟動全自動攀登（5× 倍速），隨時按 W/A/S/D 可立即接管！", "🤖");
      syncInputBlock();
    });

    document.getElementById("btn-start-explore").addEventListener("click", () => {
      player.gameMode = "explore";
      briefingModal.hidden = true;
      controller.isPaused = false;
      audio.unlock();
      showToast("自由探索模式：WASD+Space/C 自由飛行、辨識喜馬拉雅群峰，不改動主線進度！", "🦅");
      syncInputBlock();
    });

    btnContinue.addEventListener("click", async () => {
      const ok = await controller.loadFromSlot("autosave");
      if (ok) {
        briefingModal.hidden = true;
        audio.unlock();
        showToast("已恢復上次遠征進度！", "💾");
        syncInputBlock();
      }
    });

    document.getElementById("btn-briefing-jump").addEventListener("click", () => {
      const id = jumpSelect.value;
      player.gameMode = "expedition";
      briefingModal.hidden = true;
      controller.isPaused = false;
      audio.unlock();
      controller.jumpToLandmark(id, true);
      showToast("已從所選地標開始（紀錄標註為分段探索）", "📍");
      syncInputBlock();
    });

    // Skip time-lapse button
    document.getElementById("btn-skip-timelapse").addEventListener("click", () => controller.skipTimeLapse());

    // HUD Quick Buttons
    document.getElementById("btn-mode-drive").addEventListener("click", () => {
      const next = player.cycleDriveMode();
      showToast(`操控模式切換：${DRIVE_LABELS[next]}`, "🧭");
    });

    document.getElementById("btn-mode-cam").addEventListener("click", () => {
      const next = player.cycleCameraMode();
      showToast(`視角切換：${CAMERA_LABELS[next]}`, "📷");
    });

    document.getElementById("btn-speed-down").addEventListener("click", () => controller.stepTimeScale(-1));
    document.getElementById("btn-speed-up").addEventListener("click", () => controller.stepTimeScale(1));

    document.getElementById("btn-open-map").addEventListener("click", () => {
      mapModal.hidden = !mapModal.hidden;
      if (!mapModal.hidden) mapView.render();
      syncInputBlock();
    });
    document.getElementById("btn-close-map").addEventListener("click", () => {
      mapModal.hidden = true;
      syncInputBlock();
    });

    document.getElementById("btn-open-guide").addEventListener("click", () => {
      guideModal.hidden = !guideModal.hidden;
      syncInputBlock();
    });
    document.getElementById("btn-close-guide").addEventListener("click", () => {
      guideModal.hidden = true;
      syncInputBlock();
    });

    document.getElementById("btn-open-menu").addEventListener("click", async () => {
      menuModal.hidden = !menuModal.hidden;
      if (!menuModal.hidden) await refreshSavesUI();
      syncInputBlock();
    });
    document.getElementById("btn-close-menu").addEventListener("click", () => {
      menuModal.hidden = true;
      syncInputBlock();
    });

    document.getElementById("btn-toggle-hud").addEventListener("click", cycleHudMode);
    document.getElementById("btn-hud-restore").addEventListener("click", () => {
      controller.settings.hudMode = "dynamic";
      applyHudVisibility();
    });

    function cycleHudMode() {
      const order = ["dynamic", "full", "hidden"];
      controller.settings.hudMode = order[(order.indexOf(controller.settings.hudMode) + 1) % order.length];
      applyHudVisibility();
    }

    function applyHudVisibility() {
      const mode = controller.settings.hudMode;
      hudRoot.dataset.hudMode = mode;
      const hidden = mode === "hidden";
      hudRoot.hidden = hidden;
      document.getElementById("btn-hud-restore").hidden = !hidden;
      // Q64: hide peak labels together when hiding all UI!
      peakOverlay.setVisible(!hidden && controller.settings.showPeakLabels);
    }

    // Map layer toggles
    document.getElementById("btn-map-2d3d").addEventListener("click", (e) => {
      mapView.mode = mapView.mode === "2d" ? "3d" : "2d";
      e.target.textContent = mapView.mode === "2d" ? "切換 3D 地形圖" : "切換 2D 等高線圖";
      mapView.render();
    });
    document.getElementById("chk-map-slope").addEventListener("change", (e) => {
      mapView.showSlope = e.target.checked;
      mapView.render();
    });
    document.getElementById("chk-map-npcs").addEventListener("change", (e) => {
      mapView.showNpcs = e.target.checked;
      mapView.render();
    });
    mapView.onJumpLandmark = (anchor) => {
      controller.jumpToLandmark(anchor.id, player.gameMode === "expedition");
      mapModal.hidden = true;
      syncInputBlock();
      showToast(`已傳送至 ${anchor.name} (${Math.round(anchor.elev)} m)`, "📍");
    };

    // Summit Modal Actions (Q50, Q65)
    document.getElementById("btn-summit-stay").addEventListener("click", () => {
      summitModal.hidden = true;
      syncInputBlock();
      showToast("你選擇留在峰頂欣賞 360° 群山，隨時可從選單下載證書或開始下山。", "🌅");
    });
    document.getElementById("btn-summit-descend").addEventListener("click", () => {
      summitModal.hidden = true;
      controller.beginDescentToEbc();
      syncInputBlock();
    });
    document.getElementById("btn-summit-fast-ebc").addEventListener("click", () => {
      summitModal.hidden = true;
      controller.fastReturnToEbc();
      syncInputBlock();
    });
    document.getElementById("btn-download-cert").addEventListener("click", () => {
      downloadCertificatePng(controller.getSummaryReport(), routeData, controller.settings.showTaiwanFlag);
      showToast("已下載登頂紀念證書 PNG！", "📜");
    });
    document.getElementById("chk-summit-tw-flag").addEventListener("change", (e) => {
      controller.applySettings({ showTaiwanFlag: e.target.checked });
      const prevCanvas = generateCertificateCanvas(controller.getSummaryReport(), routeData, e.target.checked);
      document.getElementById("cert-preview-img").src = prevCanvas.toDataURL("image/png");
    });
    document.getElementById("btn-start-replay").addEventListener("click", () => {
      summitModal.hidden = true;
      menuModal.hidden = true;
      if (controller.startReplay()) {
        replayBar.hidden = false;
      }
      syncInputBlock();
    });

    // 3D Replay controls
    document.getElementById("btn-replay-stop").addEventListener("click", () => {
      controller.stopReplay();
      replayBar.hidden = true;
    });
    document.getElementById("btn-replay-speed").addEventListener("click", (e) => {
      const speeds = [2, 6, 15, 30];
      const next = speeds[(speeds.indexOf(controller.replayPlayback.speed) + 1) % speeds.length];
      controller.replayPlayback.speed = next;
      e.target.textContent = `速度 ${next}×`;
    });

    // Save slots & Settings UI
    async function refreshSavesUI() {
      const list = await saveManager.listSaves();
      const el = document.getElementById("save-slots-list");
      el.innerHTML =
        list.length === 0
          ? `<p class="muted">尚無存檔紀錄。</p>`
          : list
              .map(
                (s) => `
          <div class="save-row">
            <div>
              <strong>${s.slotId}</strong> (rev.${s.revision})
              <div class="muted">${Math.round(s.worldPos?.y || 5364)} m · ${s.segmentId} · ${new Date(s.updatedAt).toLocaleString("zh-TW")}</div>
            </div>
            <div class="save-actions">
              <button class="mini-btn" data-load-slot="${s.slotId}">讀取</button>
              <button class="mini-btn" data-export-slot="${s.slotId}">匯出</button>
            </div>
          </div>`
              )
              .join("");

      el.querySelectorAll("[data-load-slot]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          await controller.loadFromSlot(btn.dataset.loadSlot);
          menuModal.hidden = true;
          syncInputBlock();
          showToast(`已讀取存檔 ${btn.dataset.loadSlot}`, "📂");
        });
      });

      el.querySelectorAll("[data-export-slot]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const data = await saveManager.readSave(btn.dataset.exportSlot);
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `everest-${btn.dataset.exportSlot}.json`;
          a.click();
          URL.revokeObjectURL(url);
        });
      });

      // Telemetry box
      const tel = engineWrap.getTelemetry();
      const pop = npcManager.getPopulationStats();
      document.getElementById("telemetry-box").innerHTML = `
        後端：<b>${tel.backend}</b> (${tel.fallbackReason || "Native"}) · FPS: <b>${tel.fps}</b> ·
        幀時間中位數/P95：<b>${tel.medianMs} / ${tel.p95Ms} ms</b> ·
        活躍瓦片：<b>${terrain.getTileCount()}</b> ·
        邏輯 NPC：<b>${pop.total}</b> (EBC ${pop.ebc} / 高山營 ${pop.highCamps} / 路線 ${pop.route})
      `;
    }

    document.getElementById("btn-manual-save").addEventListener("click", async () => {
      const slot = document.getElementById("save-slot-select").value;
      await controller.saveToSlot(slot);
      await refreshSavesUI();
      showToast(`已儲存至 ${slot}`, "💾");
    });

    document.getElementById("btn-menu-replay").addEventListener("click", () => {
      menuModal.hidden = true;
      if (controller.startReplay()) replayBar.hidden = false;
      syncInputBlock();
    });

    document.getElementById("btn-menu-cert").addEventListener("click", () => {
      menuModal.hidden = true;
      openSummitModal(controller.getSummaryReport());
    });

    document.getElementById("btn-toggle-explore").addEventListener("click", () => {
      player.gameMode = player.gameMode === "explore" ? "expedition" : "explore";
      showToast(
        player.gameMode === "explore" ? "已切換為自由探索模式（不改主線進度）" : "已返回主線登山模式",
        player.gameMode === "explore" ? "🦅" : "🧗"
      );
      menuModal.hidden = true;
      syncInputBlock();
    });

    // Settings checkboxes
    const bindSetting = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.checked = Boolean(controller.settings[key]);
      el.addEventListener("change", () => {
        controller.applySettings({ [key]: el.checked });
        if (key === "showPeakLabels") applyHudVisibility();
      });
    };
    bindSetting("set-ground-line", "showGroundLine");
    bindSetting("set-waypoint", "showWaypoint");
    bindSetting("set-peak-labels", "showPeakLabels");
    bindSetting("set-sensitive", "showSensitiveMemorial");
    bindSetting("set-taiwan-flag", "showTaiwanFlag");
    bindSetting("set-reduce-shake", "reduceShake");
    bindSetting("set-mute", "muted");

    document.getElementById("set-quality").addEventListener("change", (e) => {
      engineWrap.setQuality(e.target.value);
      controller.settings.quality = e.target.value;
    });

    // Global Hotkeys (Section 4: V, F, M, H, +/-, Esc)
    window.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
      if (e.code === "KeyV") {
        const next = player.cycleCameraMode();
        showToast(`視角切換：${CAMERA_LABELS[next]}`, "📷");
      } else if (e.code === "KeyF") {
        const next = player.cycleDriveMode();
        showToast(`操控模式：${DRIVE_LABELS[next]}`, "🧭");
      } else if (e.code === "KeyM") {
        mapModal.hidden = !mapModal.hidden;
        if (!mapModal.hidden) mapView.render();
        syncInputBlock();
      } else if (e.code === "KeyH") {
        cycleHudMode();
      } else if (e.code === "Equal" || e.code === "NumpadAdd") {
        const sc = controller.stepTimeScale(1);
        showToast(`時間倍率：${sc}×`, "⏩");
      } else if (e.code === "Minus" || e.code === "NumpadSubtract") {
        const sc = controller.stepTimeScale(-1);
        showToast(`時間倍率：${sc}×`, "⏪");
      } else if (e.code === "Escape") {
        if (!mapModal.hidden || !guideModal.hidden || !summitModal.hidden) {
          mapModal.hidden = true;
          guideModal.hidden = true;
          summitModal.hidden = true;
        } else if (briefingModal.hidden) {
          menuModal.hidden = !menuModal.hidden;
          if (!menuModal.hidden) refreshSavesUI();
        }
        syncInputBlock();
      }
    });

    // Mobile / Touch Virtual Joystick (Q21)
    const joyZone = document.getElementById("touch-joystick");
    const joyKnob = document.getElementById("touch-knob");
    let joyOrigin = null;
    joyZone.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      audio.unlock();
      const rect = joyZone.getBoundingClientRect();
      joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.width * 0.42 };
      joyZone.setPointerCapture(e.pointerId);
    });
    joyZone.addEventListener("pointermove", (e) => {
      if (!joyOrigin) return;
      e.stopPropagation();
      const dx = e.clientX - joyOrigin.x;
      const dy = e.clientY - joyOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, joyOrigin.r);
      const ang = Math.atan2(dy, dx);
      const nx = (Math.cos(ang) * clamped) / joyOrigin.r;
      const ny = (Math.sin(ang) * clamped) / joyOrigin.r;
      player.touchMove.x = nx;
      player.touchMove.y = -ny;
      joyKnob.style.transform = `translate(${nx * joyOrigin.r}px, ${ny * joyOrigin.r}px)`;
    });
    const resetJoy = () => {
      joyOrigin = null;
      player.touchMove.x = 0;
      player.touchMove.y = 0;
      joyKnob.style.transform = "translate(0, 0)";
    };
    joyZone.addEventListener("pointerup", resetJoy);
    joyZone.addEventListener("pointercancel", resetJoy);

    document.getElementById("touch-jump").addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      player.touchJumpQueued = true;
    });

    // Main Render & UI Update Loop
    let uiAccum = 0;
    engineWrap.onUpdate((realDt) => {
      controller.update(realDt);
      const wp = player.cameraMode === "free" ? player.freeCamPos : player.worldPos;
      terrain.updateStreaming(wp.x, wp.y, wp.z, Math.sin(player.yaw), Math.cos(player.yaw));
      peakOverlay.update(player.camera, wp, controller.weather, player.gameMode === "explore");

      uiAccum += realDt;
      if (uiAccum >= 0.12) {
        uiAccum = 0;
        updateHudDOM();
      }
    });

    function updateHudDOM() {
      const elev = player.worldPos.y;
      const pct = Math.min(100, Math.max(0, (player.routeS / routeQuery.totalLength) * 100));
      const tempC = estimateTemperatureC(elev, controller.simHour);
      const sf = speedFactorForElevation(elev);

      document.getElementById("hud-elev").textContent = `${elev.toFixed(1)} m`;
      document.getElementById("hud-temp").textContent = `${tempC > 0 ? "+" : ""}${tempC}°C`;
      document.getElementById("hud-clock").textContent = formatClock(controller.simHour, controller.day);
      document.getElementById("hud-weather").textContent = WEATHER_LABELS[controller.weather] || "☀️ 晴朗";
      document.getElementById("hud-progress-fill").style.width = `${pct.toFixed(1)}%`;
      document.getElementById("hud-progress-text").textContent = `${pct.toFixed(1)}% · ${(controller.distanceM / 1000).toFixed(2)} km`;
      document.getElementById("hud-speed-val").textContent = `${controller.timeScale}×`;
      document.getElementById("btn-mode-drive").textContent = `操控：${DRIVE_LABELS[player.driveMode]}`;
      document.getElementById("btn-mode-cam").textContent = `視角：${CAMERA_LABELS[player.cameraMode]}`;
      document.getElementById("hud-gear").textContent = GEAR_LABELS[player.gearZone] || "";
      document.getElementById("hud-rope").textContent = player.clippedToRope ? "🪢 已扣接固定繩" : "自由行走區";
      document.getElementById("hud-rope").classList.toggle("active", player.clippedToRope);
      document.getElementById("hud-dir").textContent = player.direction > 0 ? "⬆️ 攻頂方向" : "⬇️ 下山返回 EBC";
      document.getElementById("hud-speed-factor").textContent = `高海拔步速 ${Math.round(sf * 100)}%`;

      // Smart off-route prompt (Q62)
      const near = routeQuery.findNearest(player.worldPos.x, player.worldPos.z, player.routeS);
      const offRouteEl = document.getElementById("offroute-pill");
      offRouteEl.hidden = !(controller.settings.showOffRouteHint && near.lateralDist > 26 && player.gameMode === "expedition");

      // Dynamic HUD fade when stationary for > 6 seconds (Q61)
      if (controller.settings.hudMode === "dynamic") {
        const idleSec = (performance.now() - player.lastMovedRealTime) / 1000;
        hudRoot.classList.toggle("hud-faded", idleSec > 6.5 && !player.isMoving);
      } else {
        hudRoot.classList.remove("hud-faded");
      }

      // Live Replay bar readout
      if (controller.replayPlayback.active) {
        const rp = controller.replayPlayback;
        const pctRp = Math.round((rp.cursor / Math.max(1, rp.frames.length - 1)) * 100);
        document.getElementById("replay-progress").textContent = `3D 回放中（唯讀，可拖曳轉視角）· ${pctRp}%`;
      }
    }

    // Start Babylon render loop!
    engineWrap.startLoop();

    // Hide loading screen & reveal opening briefing
    loadingEl.hidden = true;
    briefingModal.hidden = false;
    syncInputBlock();

    // Expose automation & diagnostics hook
    window.__EVEREST_APP__ = {
      engineWrap,
      rendererInfo,
      routeQuery,
      terrain,
      world,
      player,
      npcManager,
      controller,
      saveManager,
      mapView,
      licensesData,
      generateCertificateCanvas,
    };
  } catch (err) {
    console.error("[Everest Boot Error]", err);
    loadingStatus.innerHTML = `<div class="error-box"><strong>啟動失敗</strong><p>${err?.message || err}</p></div>`;
  }
}

boot();
