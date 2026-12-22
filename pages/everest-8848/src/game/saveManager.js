/**
 * Versioned IndexedDB Save System, Revision-Based Conflict Resolution,
 * Offline Sync Queue, and Segmented 3D Replay Recorder (Q65, Section 4).
 *
 * Schema Contract:
 * {
 *   schemaVersion: 1,
 *   worldVersion: "demo-seed-8848-v1",
 *   slotId: "autosave" | "slot-1" | "slot-2" | "slot-3",
 *   revision: number,
 *   updatedAt: ISO string,
 *   routeS, direction, segmentId, safePoint,
 *   worldPos: { x, y, z }, yaw, pitch,
 *   visitedCamps: { EBC, C1, C2, C3, C4, SUMMIT },
 *   campArrivalTimes: { ... },
 *   campTimeSkipped: { ... },
 *   triggeredEvents: string[],
 *   clocks: { realPlaySec, simElapsedSec, simHour, day },
 *   weather, timeScale, driveMode, cameraMode,
 *   stats: { distanceM, elevGainM, landmarksFound: string[] },
 *   completion: { summitReached, fullExpeditionCertified, isSegmentedExplore, summitCount, returnedToEbc },
 *   settings: { ... },
 *   replaySegments: Array<Array<{ t, x, y, z, yaw, elev, segId }>>
 * }
 */

const DB_NAME = "project_everest_8848_db";
const DB_VERSION = 1;
const STORE_SAVES = "saves";
const STORE_SYNC = "sync_queue";
const LS_FALLBACK_PREFIX = "everest_8848_save_";

export const CURRENT_SCHEMA_VERSION = 1;

export function migrateSaveSchema(raw) {
  if (!raw || typeof raw !== "object") return null;
  const copy = JSON.parse(JSON.stringify(raw));
  if (!copy.schemaVersion || copy.schemaVersion < 1) {
    copy.schemaVersion = 1;
    copy.revision = copy.revision || 1;
    copy.completion = copy.completion || {
      summitReached: false,
      fullExpeditionCertified: false,
      isSegmentedExplore: false,
      summitCount: 0,
      returnedToEbc: false,
    };
    copy.replaySegments = copy.replaySegments || [[]];
  }
  return copy;
}

export class SaveManager {
  constructor() {
    this.db = null;
    this.useLocalStorageFallback = false;
  }

  async init() {
    if (typeof indexedDB === "undefined") {
      this.useLocalStorageFallback = true;
      return;
    }
    try {
      this.db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_SAVES)) {
            db.createObjectStore(STORE_SAVES, { keyPath: "slotId" });
          }
          if (!db.objectStoreNames.contains(STORE_SYNC)) {
            db.createObjectStore(STORE_SYNC, { keyPath: "id", autoIncrement: true });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      this.useLocalStorageFallback = true;
    }
  }

  async writeSave(slotId, payload) {
    const existing = await this.readSave(slotId);
    const nextRev = existing ? (existing.revision || 0) + 1 : 1;
    const record = {
      ...payload,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      slotId,
      revision: nextRev,
      updatedAt: new Date().toISOString(),
    };

    if (this.useLocalStorageFallback || !this.db) {
      try {
        localStorage.setItem(LS_FALLBACK_PREFIX + slotId, JSON.stringify(record));
      } catch (_) {}
      return record;
    }

    await new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_SAVES, "readwrite");
      tx.objectStore(STORE_SAVES).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return record;
  }

  async readSave(slotId) {
    if (this.useLocalStorageFallback || !this.db) {
      try {
        const raw = localStorage.getItem(LS_FALLBACK_PREFIX + slotId);
        return raw ? migrateSaveSchema(JSON.parse(raw)) : null;
      } catch (_) {
        return null;
      }
    }

    const raw = await new Promise((resolve) => {
      const tx = this.db.transaction(STORE_SAVES, "readonly");
      const req = tx.objectStore(STORE_SAVES).get(slotId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    return migrateSaveSchema(raw);
  }

  async listSaves() {
    if (this.useLocalStorageFallback || !this.db) {
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LS_FALLBACK_PREFIX)) {
          try {
            out.push(migrateSaveSchema(JSON.parse(localStorage.getItem(k))));
          } catch (_) {}
        }
      }
      return out.filter(Boolean).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    }

    const rows = await new Promise((resolve) => {
      const tx = this.db.transaction(STORE_SAVES, "readonly");
      const req = tx.objectStore(STORE_SAVES).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    return rows.map(migrateSaveSchema).filter(Boolean).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  }

  async deleteSave(slotId) {
    if (this.useLocalStorageFallback || !this.db) {
      localStorage.removeItem(LS_FALLBACK_PREFIX + slotId);
      return;
    }
    await new Promise((resolve) => {
      const tx = this.db.transaction(STORE_SAVES, "readwrite");
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  /**
   * Revision-based merge/conflict check for cross-device sync or save import (Section 4).
   * Returns { status: "ok" | "conflict", local, incoming }.
   */
  async importOrSyncSave(incomingRaw) {
    const incoming = migrateSaveSchema(incomingRaw);
    if (!incoming || !incoming.slotId) {
      throw new Error("存檔格式無效，缺少 slotId 或欄位損毀。");
    }
    const local = await this.readSave(incoming.slotId);
    if (local && local.revision >= incoming.revision && local.updatedAt !== incoming.updatedAt) {
      // Keep both copies and let user decide!
      return { status: "conflict", local, incoming };
    }
    await this.writeSave(incoming.slotId, incoming);
    return { status: "ok", local: incoming, incoming };
  }
}

/**
 * Segmented 3D Replay Recorder
 * Records displacement-sampled positions and breaks segments on teleport,
 * save reload, or fall reset so replay distance/gain are never inflated (Section 4).
 */
export class ReplayRecorder {
  constructor() {
    this.segments = [[]];
    this.lastPt = null;
  }

  loadSegments(segments) {
    if (Array.isArray(segments) && segments.length > 0) {
      this.segments = segments.map((seg) => (Array.isArray(seg) ? [...seg] : []));
      this.breakSegment();
    } else {
      this.segments = [[]];
    }
    this.lastPt = null;
  }

  breakSegment() {
    const cur = this.segments[this.segments.length - 1];
    if (cur && cur.length > 0) {
      this.segments.push([]);
    }
    this.lastPt = null;
  }

  record(realPlaySec, worldPos, yaw, segId, force = false) {
    const pt = {
      t: Math.round(realPlaySec * 10) / 10,
      x: Math.round(worldPos.x * 10) / 10,
      y: Math.round(worldPos.y * 10) / 10,
      z: Math.round(worldPos.z * 10) / 10,
      yaw: Math.round(yaw * 100) / 100,
      elev: Math.round(worldPos.y * 10) / 10,
      segId,
    };

    if (!force && this.lastPt) {
      const dist = Math.hypot(pt.x - this.lastPt.x, pt.y - this.lastPt.y, pt.z - this.lastPt.z);
      if (dist < 8.0) return;
    }

    const cur = this.segments[this.segments.length - 1];
    cur.push(pt);
    this.lastPt = pt;

    // Cap total stored points cleanly for IndexedDB efficiency
    const total = this.getTotalPoints();
    if (total > 2600 && this.segments[0].length > 2) {
      this.segments[0].shift();
    }
  }

  getTotalPoints() {
    return this.segments.reduce((acc, s) => acc + s.length, 0);
  }

  /**
   * Compute honest replay distance & cumulative ascent (never bridges across breaks!).
   */
  computeMetrics() {
    let distM = 0;
    let gainM = 0;
    for (const seg of this.segments) {
      for (let i = 1; i < seg.length; i++) {
        const a = seg[i - 1];
        const b = seg[i];
        distM += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        if (b.y > a.y) gainM += b.y - a.y;
      }
    }
    return {
      distanceM: Math.round(distM * 10) / 10,
      elevGainM: Math.round(gainM * 10) / 10,
      pointCount: this.getTotalPoints(),
      segmentCount: this.segments.filter((s) => s.length > 0).length,
    };
  }

  getFlatFrames() {
    const out = [];
    this.segments.forEach((seg, segIdx) => {
      seg.forEach((p) => out.push({ ...p, breakId: segIdx }));
    });
    return out;
  }
}
