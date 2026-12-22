/**
 * Expedition Controller
 * Orchestrates clocks (real vs simulated vs expedition day), scripted weather/time-of-day,
 * camp checkpoints & once-only time-lapse transitions, avalanche & story triggers,
 * full vs segmented summit certification, post-summit choices, and 3D replay playback.
 */

import { clamp, lerp, TIME_SCALES } from "../engine/math.js";
import { ReplayRecorder } from "./saveManager.js";

const REQUIRED_CAMPS = ["EBC", "C1", "C2", "C3", "C4", "SUMMIT"];

export class ExpeditionController {
  constructor(routeQuery, world, player, npcManager, audio, saveManager, historyData) {
    this.route = routeQuery;
    this.world = world;
    this.player = player;
    this.npcs = npcManager;
    this.audio = audio;
    this.saves = saveManager;
    this.history = historyData;
    this.replay = new ReplayRecorder();

    // Clocks (Section 2.1: separate real play time, simulated time, expedition day/hour)
    this.realPlaySec = 0;
    this.simElapsedSec = 0;
    this.simHour = 15.5; // Afternoon briefing at EBC
    this.day = 1;
    this.timeScale = 1;
    this.weather = "clear";

    // Progression & Flags
    this.visitedCamps = { EBC: true, C1: false, C2: false, C3: false, C4: false, SUMMIT: false };
    this.campArrivalTimes = { EBC: "Day 1 · 15:30" };
    this.campTimeSkipped = { EBC: false, C1: false, C2: false, C3: false, C4: false };
    this.triggeredEvents = new Set();
    this.discoveredLandmarks = new Set(["EBC"]);
    this.lastSegmentId = "ebc";

    // Stats
    this.distanceM = 0;
    this.elevGainM = 0;
    this.climberName = "台灣遠征隊員";

    // Completion state (Section 2.5)
    this.completion = {
      summitReached: false,
      fullExpeditionCertified: false,
      isSegmentedExplore: false,
      summitCount: 0,
      returnedToEbc: false,
      summitTimestamp: null,
    };

    // Player settings
    this.settings = {
      showGroundLine: true,
      showWaypoint: true,
      showEnvMarkers: true,
      showOffRouteHint: true,
      showPeakLabels: true,
      showSensitiveMemorial: true,
      showTaiwanFlag: false,
      reduceShake: false,
      hudMode: "dynamic", // dynamic | full | hidden
      muted: false,
      quality: "high",
    };

    // Cutscene / Time-lapse & Replay playback state
    this.isPaused = true; // Paused during initial briefing until player starts
    this.timeLapse = { active: false, fromHour: 15.5, toHour: 2.0, nextDay: 2, progress: 0, label: "" };
    this.replayPlayback = { active: false, frames: [], cursor: 0, speed: 4 };
    this._autoSaveAccum = 0;
    this._lastCampInspectId = null;

    // UI Callbacks (wired by main UI)
    this.callbacks = {
      onRegionTitle: null,
      onGuideNote: null,
      onToast: null,
      onTimeLapseUpdate: null,
      onSummitReached: null,
      onReturnedToEbc: null,
      onHistoryCard: null,
      onCampInspect: null,
      onStateSaved: null,
    };

    // Connect player event callbacks
    this.player.onEventsCrossed = (anchors) => this._handleCrossedAnchors(anchors);
    this.player.onStatusToast = (msg, icon) => this.callbacks.onToast?.(msg, icon);
    this.player.onFallReset = () => {
      // Break replay segment on fall reset so distance is never inflated
      this.replay.breakSegment();
    };

    // Record initial EBC point
    this.replay.record(0, this.player.worldPos, this.player.yaw, "ebc", true);

    // Auto-save on page hide (Section 4)
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && !this.isPaused && this.player.gameMode === "expedition") {
        this.saveToSlot("autosave").catch(() => {});
      }
    });
  }

  applySettings(patch) {
    Object.assign(this.settings, patch);
    this.world.setNavigationOptions({
      showGroundLine: this.settings.showGroundLine,
      showWaypoint: this.settings.showWaypoint,
      showTaiwanFlag: this.settings.showTaiwanFlag,
      showSensitive: this.settings.showSensitiveMemorial,
    });
    this.player.reduceShake = this.settings.reduceShake;
    this.audio.setMuted(this.settings.muted);
  }

  setTimeScale(scale) {
    if (TIME_SCALES.includes(scale)) {
      this.timeScale = scale;
      return scale;
    }
    return this.timeScale;
  }

  stepTimeScale(delta) {
    const idx = TIME_SCALES.indexOf(this.timeScale);
    const next = clamp(idx + delta, 0, TIME_SCALES.length - 1);
    this.timeScale = TIME_SCALES[next];
    return this.timeScale;
  }

  startFromBriefing() {
    this.isPaused = false;
    this.audio.unlock();
    this.applySettings({});
    this.callbacks.onRegionTitle?.("聖母峰大本營 (EBC)", "海拔 5,364 m · 昆布冰河");
    this.callbacks.onGuideNote?.(
      "聖母峰大本營 (EBC)",
      "抬頭即可看見險峻的昆布冰瀑！你可以用 WASD 親自走到第一座鋁梯，或按 F 切換「全自動」讓隊長達瓦帶路。"
    );
  }

  /**
   * Jump directly to a landmark (Main Menu / Map quick jump).
   * In Expedition Mode, skipping unvisited sections marks the run as '分段探索' (Section 2.5).
   * In Free Exploration Mode, never modifies main expedition progress (Q10).
   */
  jumpToLandmark(anchorId, markSegmented = true) {
    const anchor = this.route.getAnchorById(anchorId) || this.route.getCampById(anchorId);
    if (!anchor) return false;
    if (this.player.gameMode === "expedition" && markSegmented && anchor.s > 80) {
      this.completion.isSegmentedExplore = true;
    }
    this.replay.breakSegment();
    this.player.teleportToS(anchor.s, true);
    this.simHour = anchor.simHour ?? this.simHour;
    this.day = anchor.day ?? this.day;
    this.weather = anchor.weather ?? this.weather;
    if (anchor.campId) this.visitedCamps[anchor.campId] = true;
    this.callbacks.onRegionTitle?.(anchor.name, `海拔 ${anchor.elev} m`);
    if (anchor.guideNote) this.callbacks.onGuideNote?.(anchor.name, anchor.guideNote);
    return true;
  }

  /**
   * Post-summit choice: turn around and physically walk all the way back to EBC (Q50).
   */
  beginDescentToEbc() {
    this.player.setDirection(-1);
    this.callbacks.onToast?.("已轉身下山！領隊與方向指標已切換為返回大本營", "⬇️");
    this.callbacks.onRegionTitle?.("下撤返回大本營", "目標：聖母峰大本營 5,364 m");
  }

  fastReturnToEbc() {
    this.completion.returnedToEbc = true;
    this.replay.breakSegment();
    this.player.setDirection(1);
    this.player.teleportToS(0, true);
    this.simHour = 15.5;
    this.weather = "clear";
    this.callbacks.onToast?.("已快速返回聖母峰大本營，行程紀錄與登頂證書已保留！", "🏕️");
    this.saveToSlot("autosave").catch(() => {});
  }

  skipTimeLapse() {
    if (!this.timeLapse.active) return;
    this.simHour = this.timeLapse.toHour;
    this.day = this.timeLapse.nextDay;
    this.timeLapse.active = false;
    this.callbacks.onTimeLapseUpdate?.(null);
  }

  startReplay() {
    const frames = this.replay.getFlatFrames();
    if (frames.length < 2) {
      this.callbacks.onToast?.("尚無足夠足跡可播放 3D 回放，請先移動一段距離。", "🎬");
      return false;
    }
    this.replayPlayback = { active: true, frames, cursor: 0, speed: 6 };
    this.player.setCameraMode("third");
    return true;
  }

  stopReplay() {
    this.replayPlayback.active = false;
    // Restore player to real saved position
    this.player.teleportToS(this.player.routeS, false);
  }

  _handleCrossedAnchors(anchors) {
    let shouldPauseSubstep = false;
    for (const a of anchors) {
      if (a.landmark) this.discoveredLandmarks.add(a.landmark);

      // EBC Departure -> first time leaving EBC switches to 02:00 starry night + headlamp!
      if (a.id === "ebc_puja" && this.player.direction > 0 && !this.campTimeSkipped.EBC) {
        this.campTimeSkipped.EBC = true;
        this._startTimeLapse(this.simHour, 2.0, 2, "出發前往昆布冰瀑 · 凌晨 02:00 啟程");
        this.audio.playMilestoneMotif("ebc_depart");
      }

      // Scripted West Shoulder non-lethal Avalanche (Q43, Q44)
      if (a.eventId === "avalanche_west_shoulder" && !this.triggeredEvents.has(a.eventId)) {
        this.triggeredEvents.add(a.eventId);
        this.world.triggerAvalanche(this.player.worldPos);
        this.player.triggerShake(0.45);
        this.audio.playAvalancheRumble();
        this.callbacks.onToast?.("遠方聖母峰西肩發生雪崩！巨大雪塵翻湧，隊長確認路線安全通行。", "❄️");
      }

      // Milestone music cues (Q59: key moments only)
      if (a.id === "camp1") this.audio.playMilestoneMotif("icefall_sunrise");
      if (a.id === "cwm_entrance") this.audio.playMilestoneMotif("cwm_reveal");
      if (a.id === "camp4") this.audio.playMilestoneMotif("south_col_dusk");

      // Guide notes
      if (a.guideNote && !this.triggeredEvents.has(`guide_${a.id}`)) {
        this.triggeredEvents.add(`guide_${a.id}`);
        this.callbacks.onGuideNote?.(a.name, a.guideNote);
      }

      // Associated historical card notification
      const hist = this.history.find((h) => h.anchorId === a.id);
      if (hist && !this.triggeredEvents.has(hist.id)) {
        this.triggeredEvents.add(hist.id);
        this.callbacks.onHistoryCard?.(hist);
      }

      // Camp arrival logic: Save FIRST, then skippable time-lapse ONCE ONLY (Section 2)
      if (a.campId && a.campId !== "SUMMIT" && a.campId !== "EBC") {
        const firstVisit = !this.visitedCamps[a.campId];
        this.visitedCamps[a.campId] = true;
        if (firstVisit) {
          this.campArrivalTimes[a.campId] = this.formatClockLabel();
          this.saveToSlot("autosave").catch(() => {});
          if (a.nextSimHour != null && !this.campTimeSkipped[a.campId]) {
            this.campTimeSkipped[a.campId] = true;
            this._startTimeLapse(
              this.simHour,
              a.nextSimHour,
              a.nextDay || this.day + 1,
              `抵達 ${a.name} · 營地休整至劇本出發時段`
            );
          }
        }
      }

      // Summit arrival (Section 2.5: award ONCE only, never duplicate on reload/descent/replay!)
      if (a.campId === "SUMMIT" && this.player.direction > 0) {
        const wasReached = this.completion.summitReached;
        this.visitedCamps.SUMMIT = true;
        if (!wasReached) {
          this.campArrivalTimes.SUMMIT = this.formatClockLabel();
          const allSequential = REQUIRED_CAMPS.every((c) => this.visitedCamps[c]) && !this.completion.isSegmentedExplore;
          this.completion.summitReached = true;
          this.completion.fullExpeditionCertified = allSequential;
          this.completion.summitCount = 1;
          this.completion.summitTimestamp = new Date().toISOString();
          this.simHour = 6.15;
          this.weather = "clear";
          this.audio.playMilestoneMotif("summit_dawn");
          this.replay.record(this.realPlaySec, this.player.worldPos, this.player.yaw, "summit", true);
          this.saveToSlot("autosave").catch(() => {});
          this.callbacks.onSummitReached?.(this.getSummaryReport());
          shouldPauseSubstep = true;
        }
      }

      // Returned all the way down to EBC on foot! (M1 descent acceptance!)
      if (a.campId === "EBC" && this.player.direction < 0 && this.completion.summitReached && !this.completion.returnedToEbc) {
        this.completion.returnedToEbc = true;
        this.player.setDriveMode("manual");
        this.saveToSlot("autosave").catch(() => {});
        this.callbacks.onReturnedToEbc?.(this.getSummaryReport());
        shouldPauseSubstep = true;
      }
    }
    return shouldPauseSubstep;
  }

  _startTimeLapse(fromH, toH, nextDay, label) {
    this.timeLapse = {
      active: true,
      fromHour: fromH,
      toHour: toH,
      nextDay,
      progress: 0,
      label,
    };
    this.callbacks.onTimeLapseUpdate?.(this.timeLapse);
  }

  update(realDt) {
    // 1. Read-Only 3D Replay Playback Mode (Q65)
    if (this.replayPlayback.active) {
      const rp = this.replayPlayback;
      rp.cursor += realDt * rp.speed;
      if (rp.cursor >= rp.frames.length - 1) {
        rp.cursor = 0; // loop smoothly
      }
      const i0 = Math.floor(rp.cursor);
      const i1 = Math.min(rp.frames.length - 1, i0 + 1);
      const f0 = rp.frames[i0];
      const f1 = rp.frames[i1];
      const t = rp.cursor - i0;
      const sameSeg = f0.breakId === f1.breakId;
      this.player.worldPos.x = sameSeg ? lerp(f0.x, f1.x, t) : f1.x;
      this.player.worldPos.y = sameSeg ? lerp(f0.y, f1.y, t) : f1.y;
      this.player.worldPos.z = sameSeg ? lerp(f0.z, f1.z, t) : f1.z;
      this.player.yaw = f0.yaw;
      this.player._updateCameraAndAvatar(realDt);
      this.world.updateEnvironment(realDt, 8.5, "clear", this.player.worldPos, this.player.yaw, this.player.camera.position);
      return;
    }

    // 2. Camp Time-Lapse Cutscene (skippable, does NOT add walking distance!)
    if (this.timeLapse.active) {
      this.timeLapse.progress = Math.min(1, this.timeLapse.progress + realDt * 0.45);
      let diff = this.timeLapse.toHour - this.timeLapse.fromHour;
      if (diff <= 0) diff += 24;
      this.simHour = (this.timeLapse.fromHour + diff * this.timeLapse.progress) % 24;
      this.callbacks.onTimeLapseUpdate?.(this.timeLapse);
      if (this.timeLapse.progress >= 1) {
        this.skipTimeLapse();
      }
      this.world.updateEnvironment(realDt, this.simHour, this.weather, this.player.worldPos, this.player.yaw, this.player.camera.position);
      return;
    }

    if (this.isPaused) {
      this.world.updateEnvironment(realDt, this.simHour, this.weather, this.player.worldPos, this.player.yaw, this.player.camera.position);
      return;
    }

    // 3. Normal Simulation Tick
    this.realPlaySec += realDt;
    const step = this.player.update(realDt, this.timeScale, false);
    const sample = step.routeSample;

    if (this.player.gameMode === "expedition") {
      this.distanceM += step.distanceMovedM;
      this.elevGainM += step.gainM;
      this.simElapsedSec += step.simDeltaSec;

      // Smooth scripted time-of-day on final summit push (21:00 -> golden 06:15 dawn by route progress, Section 2.1!)
      if (sample.segmentId === "summit_push" || sample.segmentId === "summit_ridge" || sample.segmentId === "summit") {
        const c4 = this.route.getCampById("C4");
        const frac = clamp((this.player.routeS - c4.s) / Math.max(1, this.route.totalLength - c4.s), 0, 1);
        this.simHour = (21.0 + frac * 9.15) % 24;
        this.day = this.simHour < 12 ? 6 : 5;
      } else {
        // Gentle real-time clock progression along scripted segment
        this.simHour = (this.simHour + step.simDeltaSec / 3600) % 24;
      }

      // Multi-altitude scripted weather blended by route segment (Q14, Q41, Q42)
      this.weather = sample.weather || "clear";

      // Region banner when entering a new named mountain section (Q57)
      if (sample.segmentId !== this.lastSegmentId) {
        this.lastSegmentId = sample.segmentId;
        const labels = {
          ebc: ["聖母峰大本營 (EBC)", "海拔 5,364 m · 冰河碎石營區"],
          icefall: ["昆布冰瀑迷宮", "海拔 5,410 – 6,065 m · 冰塔、冰裂縫與鋁梯"],
          c1: ["一號營地 (Camp 1)", "海拔 6,065 m · 冰瀑頂端"],
          cwm: ["西部冰斗（沉默之谷）", "海拔 6,065 – 6,400 m · 開闊冰川雪原"],
          c2: ["二號營地 (Camp 2 / ABC)", "海拔 6,400 m · 前進基地補給營"],
          lhotse_face: ["洛子冰壁", "海拔 6,400 – 7,200 m · 陡峭藍冰與固定繩"],
          c3: ["三號營地 (Camp 3)", "海拔 7,200 m · 冰壁分層平台"],
          yellow_band: ["黃帶岩層 (Yellow Band)", "海拔 7,460 – 7,650 m · 淺色變質大理岩"],
          geneva_spur: ["日內瓦岩脊", "海拔 7,760 m · 黑色裸岩脊線"],
          c4: ["四號營地・南坳 (South Col)", "海拔 7,950 m · 攻頂前最後營地"],
          summit_push: ["8,000 公尺死亡地帶", "海拔 8,000 – 8,400 m · 頭燈光龍往陽台"],
          summit_ridge: ["東南稜線・攻頂決戰", "海拔 8,400 – 8,848.86 m · 南峰、雪簷與希拉蕊台階"],
          summit: ["世界之巔・聖母峰", "海拔 8,848.86 m"],
        };
        const pair = labels[sample.segmentId];
        if (pair) this.callbacks.onRegionTitle?.(pair[0], pair[1]);
      }

      // Record breadcrumb for 3D replay
      this.replay.record(this.realPlaySec, this.player.worldPos, this.player.yaw, sample.segmentId, false);

      // Periodic autosave every 35 real seconds
      this._autoSaveAccum += realDt;
      if (this._autoSaveAccum >= 35) {
        this._autoSaveAccum = 0;
        this.saveToSlot("autosave").catch(() => {});
      }
    }

    // Update next waypoint beacon ahead along active direction
    const aheadS = clamp(this.player.routeS + this.player.direction * 95, 0, this.route.totalLength);
    const aheadPt = this.route.sampleAtS(aheadS);
    this.world.updateWaypoint(aheadPt);

    // Check inspectable camp facility tents proximity (Q48)
    let foundFacility = null;
    for (const z of this.world.campInspectZones) {
      const d = Math.hypot(this.player.worldPos.x - z.x, this.player.worldPos.z - z.z);
      if (d < z.radius) {
        foundFacility = z;
        break;
      }
    }
    const facId = foundFacility ? foundFacility.id : null;
    if (facId !== this._lastCampInspectId) {
      this._lastCampInspectId = facId;
      this.callbacks.onCampInspect?.(foundFacility);
    }

    // Update 500 NPCs, weather, sky & wind audio
    this.npcs.update(realDt, step.simDeltaSec || realDt, this.simHour, this.player.worldPos, this.player.routeS, this.player.direction);
    this.world.updateEnvironment(realDt, this.simHour, this.weather, this.player.worldPos, this.player.yaw, this.player.camera.position);
    this.audio.updateAmbience(this.player.worldPos.y, this.weather, document.hidden);
  }

  formatClockLabel() {
    const h = Math.floor(this.simHour);
    const m = Math.floor((this.simHour - h) * 60);
    return `Day ${this.day} · ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  serializeState() {
    return {
      worldVersion: this.route.data.worldVersion,
      climberName: this.climberName,
      routeS: Math.round(this.player.routeS * 100) / 100,
      direction: this.player.direction,
      segmentId: this.lastSegmentId,
      safePoint: { ...this.player.safePoint },
      worldPos: {
        x: Math.round(this.player.worldPos.x * 100) / 100,
        y: Math.round(this.player.worldPos.y * 100) / 100,
        z: Math.round(this.player.worldPos.z * 100) / 100,
      },
      yaw: this.player.yaw,
      pitch: this.player.pitch,
      visitedCamps: { ...this.visitedCamps },
      campArrivalTimes: { ...this.campArrivalTimes },
      campTimeSkipped: { ...this.campTimeSkipped },
      triggeredEvents: [...this.triggeredEvents],
      clocks: {
        realPlaySec: Math.round(this.realPlaySec * 10) / 10,
        simElapsedSec: Math.round(this.simElapsedSec * 10) / 10,
        simHour: Math.round(this.simHour * 100) / 100,
        day: this.day,
      },
      weather: this.weather,
      timeScale: this.timeScale,
      driveMode: this.player.driveMode,
      cameraMode: this.player.cameraMode === "free" ? "third" : this.player.cameraMode,
      stats: {
        distanceM: Math.round(this.distanceM * 10) / 10,
        elevGainM: Math.round(this.elevGainM * 10) / 10,
        landmarksFound: [...this.discoveredLandmarks],
      },
      completion: { ...this.completion },
      settings: { ...this.settings },
      replaySegments: this.replay.segments,
    };
  }

  async saveToSlot(slotId = "autosave") {
    const rec = await this.saves.writeSave(slotId, this.serializeState());
    this.callbacks.onStateSaved?.(rec);
    return rec;
  }

  async loadFromSlot(slotId) {
    const data = await this.saves.readSave(slotId);
    if (!data) return false;
    this.applyLoadedSave(data);
    return true;
  }

  applyLoadedSave(data) {
    this.climberName = data.climberName || this.climberName;
    this.player.direction = data.direction || 1;
    this.player.routeS = data.routeS || 0;
    this.player.worldPos = { ...data.worldPos };
    this.player.safePoint = data.safePoint ? { ...data.safePoint } : { ...data.worldPos, s: this.player.routeS };
    this.player.yaw = data.yaw || 0;
    this.player.pitch = data.pitch || 0;
    this.player.setDriveMode(data.driveMode || "manual");
    this.player.setCameraMode(data.cameraMode || "third");

    this.lastSegmentId = data.segmentId || "ebc";
    this.visitedCamps = { EBC: true, C1: false, C2: false, C3: false, C4: false, SUMMIT: false, ...(data.visitedCamps || {}) };
    this.campArrivalTimes = { ...(data.campArrivalTimes || {}) };
    this.campTimeSkipped = { EBC: false, C1: false, C2: false, C3: false, C4: false, ...(data.campTimeSkipped || {}) };
    this.triggeredEvents = new Set(data.triggeredEvents || []);

    if (data.clocks) {
      this.realPlaySec = data.clocks.realPlaySec || 0;
      this.simElapsedSec = data.clocks.simElapsedSec || 0;
      this.simHour = data.clocks.simHour ?? 15.5;
      this.day = data.clocks.day || 1;
    }
    this.weather = data.weather || "clear";
    this.timeScale = data.timeScale || 1;
    this.distanceM = data.stats?.distanceM || 0;
    this.elevGainM = data.stats?.elevGainM || 0;
    this.discoveredLandmarks = new Set(data.stats?.landmarksFound || ["EBC"]);
    this.completion = { ...this.completion, ...(data.completion || {}) };
    if (data.settings) this.applySettings(data.settings);
    this.replay.loadSegments(data.replaySegments);
    this.isPaused = false;
  }

  getSummaryReport() {
    const replayMetrics = this.replay.computeMetrics();
    return {
      climberName: this.climberName,
      isDemoReconstruction: true,
      routeLabel: "尼泊爾南坡（EBC → 南坳 → 東南稜線）",
      summitElevM: 8848.86,
      realPlaySec: Math.round(this.realPlaySec),
      distanceM: Math.round(this.distanceM),
      elevGainM: Math.round(this.elevGainM),
      replayDistanceM: replayMetrics.distanceM,
      replayGainM: replayMetrics.elevGainM,
      campArrivalTimes: { ...this.campArrivalTimes },
      landmarksCount: this.discoveredLandmarks.size,
      completion: { ...this.completion },
      dateStr: new Date().toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" }),
    };
  }
}
