/**
 * Interactive 2D Topographic / Satellite-Style & 3D Relief Map (Q63)
 * - Toggleable 2D / 3D terrain relief projection.
 * - Toggleable Elevation contours, Slope heatmap, 500-NPC & Team dots, Breadcrumb trail.
 * - Clickable landmarks for info & quick jump (respecting Expedition vs Explore rules).
 * - Clearly marked "示意重建 · 非現實導航用途".
 */

import { clamp } from "../engine/math.js";

export class ExpeditionMapView {
  constructor(canvas, routeQuery, peaksData, terrain, npcManager, controller) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.route = routeQuery;
    this.peaks = peaksData;
    this.terrain = terrain;
    this.npcs = npcManager;
    this.controller = controller;

    this.mode = "2d"; // 2d | 3d
    this.showContours = true;
    this.showSlope = false;
    this.showNpcs = true;
    this.showTrail = true;

    // Bounding box covering EBC -> Summit + nearby peaks
    this.bounds = {
      minX: -8400,
      maxX: 2200,
      minZ: -3800,
      maxZ: 3400,
    };

    this._landmarkHitboxes = [];
    this.onJumpLandmark = null;

    this.canvas.addEventListener("click", (e) => this._handleClick(e));
  }

  _project(wx, wz, elev = 5364) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const pad = 44;
    const nx = (wx - this.bounds.minX) / (this.bounds.maxX - this.bounds.minX);
    const nz = 1 - (wz - this.bounds.minZ) / (this.bounds.maxZ - this.bounds.minZ);

    if (this.mode === "2d") {
      return {
        sx: pad + nx * (w - pad * 2),
        sy: pad + nz * (h - pad * 2),
      };
    }

    // 3D Isometric relief projection
    const cx = nx - 0.5;
    const cy = nz - 0.5;
    const isoX = (cx - cy * 0.42) * (w * 0.78) + w * 0.52;
    const elevLift = ((elev - 5200) / 3800) * (h * 0.34);
    const isoY = (cy * 0.56 + cx * 0.14) * (h * 0.76) + h * 0.62 - elevLift;
    return { sx: isoX, sy: isoY };
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background topographic/satellite shading grid
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#0b1628");
    bgGrad.addColorStop(1, "#102033");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Render coarse elevation / slope heatmap cells
    const cols = 38;
    const rows = 26;
    const dxW = (this.bounds.maxX - this.bounds.minX) / cols;
    const dzW = (this.bounds.maxZ - this.bounds.minZ) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = this.bounds.minX + (c + 0.5) * dxW;
        const wz = this.bounds.minZ + (r + 0.5) * dzW;
        const sample = this.terrain.sampleTerrain(wx, wz);
        const eNorm = clamp((sample.elev - 5100) / 3800, 0, 1);

        let fill;
        if (this.showSlope) {
          const sE = this.terrain.sampleTerrain(wx + 45, wz).elev;
          const sN = this.terrain.sampleTerrain(wx, wz + 45).elev;
          const slope = Math.hypot(sE - sample.elev, sN - sample.elev) / 45;
          const sn = clamp(slope / 0.9, 0, 1);
          fill = `rgba(${Math.round(30 + sn * 210)}, ${Math.round(160 - sn * 110)}, ${Math.round(110 - sn * 75)}, 0.42)`;
        } else {
          // Pseudo-satellite alpine snow/glacier palette
          const lum = Math.round(28 + eNorm * 165);
          fill = `rgba(${Math.round(lum * 0.78)}, ${Math.round(lum * 0.9)}, ${Math.min(255, Math.round(lum * 1.15))}, 0.34)`;
        }

        const p = this._project(wx, wz, sample.elev);
        ctx.fillStyle = fill;
        ctx.fillRect(p.sx - 12, p.sy - 9, 25, 19);

        // Contour dots every 400m elevation band
        if (this.showContours && Math.abs((sample.elev % 400) - 200) < 28) {
          ctx.fillStyle = "rgba(186, 230, 253, 0.22)";
          ctx.fillRect(p.sx - 1.5, p.sy - 1.5, 3, 3);
        }
      }
    }

    // Draw continuous South Col Route polyline
    const pts = this.route.points;
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const p = this._project(pt.x, pt.z, pt.y);
      if (idx === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    });
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw Player Breadcrumb Trail (honest segmented replay trail)
    if (this.showTrail) {
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.4;
      for (const seg of this.controller.replay.segments) {
        if (seg.length < 2) continue;
        ctx.beginPath();
        seg.forEach((pt, idx) => {
          const p = this._project(pt.x, pt.z, pt.y);
          if (idx === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        });
        ctx.stroke();
      }
    }

    // Draw 500 NPCs & 12-person team
    if (this.showNpcs) {
      for (const n of this.npcs.npcs) {
        const p = this._project(n.x, n.z, n.y);
        ctx.fillStyle = n.isTeam ? "#fb923c" : "rgba(226, 232, 240, 0.45)";
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, n.isTeam ? 3.2 : 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw major surrounding peaks within bounds
    ctx.font = "600 11px 'Noto Sans TC', sans-serif";
    for (const pk of this.peaks) {
      if (pk.x < this.bounds.minX || pk.x > this.bounds.maxX || pk.z < this.bounds.minZ || pk.z > this.bounds.maxZ) continue;
      const p = this._project(pk.x, pk.z, pk.elev);
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy - 6);
      ctx.lineTo(p.sx - 5, p.sy + 4);
      ctx.lineTo(p.sx + 5, p.sy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(226,232,240,0.85)";
      ctx.fillText(`${pk.zh} ${pk.elev}m`, p.sx + 7, p.sy + 3);
    }

    // Draw Camp & Key Landmarks (clickable!)
    this._landmarkHitboxes = [];
    const keyLandmarks = this.route.anchors.filter(
      (a) => a.campId || a.landmark === "LadderH1" || a.landmark === "Balcony" || a.landmark === "SouthSummit"
    );

    keyLandmarks.forEach((a) => {
      const p = this._project(a.x, a.z, a.y);
      const visited = a.campId ? this.controller.visitedCamps[a.campId] : this.controller.discoveredLandmarks.has(a.landmark);

      ctx.fillStyle = a.campId === "SUMMIT" ? "#f43f5e" : visited ? "#22c55e" : "#0ea5e9";
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, a.campId ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 11.5px 'Noto Sans TC', sans-serif";
      const label = a.campId ? `${a.campId} (${Math.round(a.elev)}m)` : a.name;
      ctx.fillText(label, p.sx + 9, p.sy - 5);

      this._landmarkHitboxes.push({ anchor: a, sx: p.sx, sy: p.sy, r: 16 });
    });

    // Draw Player Current Position Pulse
    const wp = this.controller.player.worldPos;
    const pp = this._project(wp.x, wp.z, wp.y);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pp.sx, pp.sy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(pp.sx, pp.sy, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Footer disclaimer badge on map canvas
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.fillRect(12, h - 34, 340, 24);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 11px 'Noto Sans TC', sans-serif";
    ctx.fillText(`示意重建地圖 (${this.mode.toUpperCase()}) · 點擊圓點可傳送地標 · 非現實導航用途`, 20, h - 18);
  }

  _handleClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    for (const hit of this._landmarkHitboxes) {
      if (Math.hypot(mx - hit.sx, my - hit.sy) <= hit.r) {
        this.onJumpLandmark?.(hit.anchor);
        return;
      }
    }
  }
}
