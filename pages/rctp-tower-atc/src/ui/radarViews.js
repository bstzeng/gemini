/**
 * 2D Canvas Renderers for:
 *  1) Approach / Departure Radar Scope (APP/DEP)
 *  2) Taoyuan Surface Movement Radar (ASDE-X Ground Map)
 * Both support crisp DPR scaling and touch/mouse tap-to-select aircraft.
 */

import { AIRPORT, getRunwayLabel } from '../data/rctpData.js';
import { STATES } from '../sim/atcEngine.js';

function resizeCanvasDPR(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { width: rect.width || 1, height: rect.height || 1, dpr };
}

export class RadarView {
  constructor(canvas, onSelect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelect = onSelect;
    this.sweepAngle = 0;
    this.hitTargets = []; // { id, x, y }
    this.showConflictLines = true;

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      let best = null;
      let bestD = 30;
      for (const t of this.hitTargets) {
        const d = Math.hypot(t.x - px, t.y - py);
        if (d < bestD) {
          bestD = d;
          best = t.id;
        }
      }
      if (best && this.onSelect) this.onSelect(best);
    });
  }

  render(engine, selectedId, dt) {
    const { width: w, height: h, dpr } = resizeCanvasDPR(this.canvas);
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Classic modern dark teal ATC radar scope background
    ctx.fillStyle = '#06131a';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const worldRange = 3500; // +-3500 units fits nicely
    const scale = Math.min(w, h) / (worldRange * 2);

    const toScreen = (wx, wz) => ({
      x: cx + wx * scale,
      y: cy + wz * scale
    });

    // Range rings (3, 6, 10, 14 NM visual rings)
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 1;
    for (const rWorld of [750, 1500, 2250, 3000]) {
      const rPx = rWorld * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // Rotating subtle radar sweep wedge
    this.sweepAngle = (this.sweepAngle + dt * 1.05) % (Math.PI * 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.sweepAngle);
    const sweepGrad = ctx.createLinearGradient(0, 0, Math.min(w, h) * 0.48, 0);
    sweepGrad.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
    sweepGrad.addColorStop(1, 'rgba(34, 211, 238, 0.0)');
    ctx.strokeStyle = sweepGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.min(w, h) * 0.48, 0);
    ctx.stroke();
    ctx.restore();

    // Extended Runway Centerlines + Runways
    const dirSign = engine.dir === '05' ? 1 : -1;
    for (const id of ['N', 'S']) {
      const rz = AIRPORT.runways[id].z;
      const p1 = toScreen(-840, rz);
      const p2 = toScreen(840, rz);
      const extStart = toScreen(-dirSign * 3100, rz);
      const extEnd = toScreen(dirSign * 2600, rz);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(extStart.x, extStart.y);
      ctx.lineTo(extEnd.x, extEnd.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = engine.runways[id].closedTimer > 0 ? '#ef4444' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    // Conflict warning lines
    if (this.showConflictLines) {
      for (const c of engine.conflicts) {
        const a = engine.aircraft.find((x) => x.id === c.aId);
        const b = engine.aircraft.find((x) => x.id === c.bId);
        if (!a || !b) continue;
        const pa = toScreen(a.x, a.z);
        const pb = toScreen(b.x, b.z);
        ctx.strokeStyle = c.level === 'DANGER' ? '#ef4444' : '#f59e0b';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
      }
    }

    // Aircraft blips (airborne + active runway)
    this.hitTargets = [];
    ctx.font = '600 10px "JetBrains Mono", monospace';
    for (const ac of engine.aircraft) {
      if (ac.completed && ac.state !== STATES.DEPARTED_DONE) continue;
      if (ac.y < 1 && ac.state !== STATES.TAKEOFF_ROLL && ac.state !== STATES.LANDING_ROLL) continue;

      const p = toScreen(ac.x, ac.z);
      if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) continue;
      this.hitTargets.push({ id: ac.id, x: p.x, y: p.y });

      const isSelected = ac.id === selectedId;
      const color = ac.emergency
        ? '#f87171'
        : ac.kind === 'ARR'
          ? '#fbbf24'
          : '#38bdf8';

      // Velocity leader line
      const vx = Math.cos(ac.heading) * 18;
      const vz = Math.sin(ac.heading) * 18;
      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 2 : 1.3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + vx, p.y + vz);
      ctx.stroke();

      // Blip diamond/square
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isSelected ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();

      if (isSelected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.stroke();
      } else if (ac.needsAttention) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Data block
      const altFt = Math.round((ac.y * 10) / 100) * 100;
      const spdKt = Math.round(ac.speed * 2.1);
      const rwyLbl = getRunwayLabel(ac.runway, engine.dir);
      const tagX = p.x + 10;
      const tagY = p.y - 6;
      ctx.fillStyle = isSelected ? '#ffffff' : color;
      ctx.fillText(`${ac.callsign} ${ac.acType.wakeClass}`, tagX, tagY);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
      ctx.fillText(`${altFt}ft ${spdKt}kt ${rwyLbl}`, tagX, tagY + 11);
    }

    // Header label inside scope
    ctx.fillStyle = 'rgba(34, 211, 238, 0.8)';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText(`RCTP APP/DEP · RWY ${engine.dir === '05' ? '05L/05R' : '23L/23R'}`, 8, 15);
    ctx.restore();
  }
}

export class GroundView {
  constructor(canvas, onSelect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelect = onSelect;
    this.hitTargets = [];
    this.blinkClock = 0;

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      let best = null;
      let bestD = 30;
      for (const t of this.hitTargets) {
        const d = Math.hypot(t.x - px, t.y - py);
        if (d < bestD) {
          bestD = d;
          best = t.id;
        }
      }
      if (best && this.onSelect) this.onSelect(best);
    });
  }

  render(engine, selectedId, dt) {
    this.blinkClock += dt;
    const { width: w, height: h, dpr } = resizeCanvasDPR(this.canvas);
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // High-contrast ASDE-X dark slate surface radar
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(0, 0, w, h);

    // Fit airport bounds X: [-920, 920], Z: [-550, 400]
    const worldW = 1920;
    const worldH = 1040;
    const scale = Math.min((w - 16) / worldW, (h - 24) / worldH);
    const cx = w / 2;
    const cy = h / 2 + 65 * scale; // Center nicely including north cargo apron

    const toS = (wx, wz) => ({ x: cx + wx * scale, y: cy + wz * scale });

    // Taxiways network
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(4, 18 * scale);
    ctx.lineCap = 'round';
    const drawLine = (x1, z1, x2, z2) => {
      const a = toS(x1, z1);
      const b = toS(x2, z2);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };

    // Parallel taxiways
    drawLine(-780, -218, 780, -218);
    drawLine(-760, -176, 760, -176);
    drawLine(-780, 218, 780, 218);
    drawLine(-760, 176, 760, 176);
    drawLine(-500, -398, 500, -398);

    // Cross-field & connectors
    drawLine(AIRPORT.crossFieldX.W, -218, AIRPORT.crossFieldX.W, 218);
    drawLine(AIRPORT.crossFieldX.E, -218, AIRPORT.crossFieldX.E, 218);
    for (const x of [-760, -440, -160, 0, 160, 440, 760]) {
      drawLine(x, -310, x, -176);
      drawLine(x, 310, x, 176);
    }
    for (const x of AIRPORT.cargoCrossX) {
      drawLine(x, -398, x, -310);
    }

    // Terminals T1, T2 & Cargo boxes
    const drawRect = (wx, wz, ww, wh, fill, label) => {
      const p = toS(wx - ww / 2, wz - wh / 2);
      ctx.fillStyle = fill;
      ctx.fillRect(p.x, p.y, ww * scale, wh * scale);
      if (label) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 10px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, p.x + (ww * scale) / 2, p.y + (wh * scale) / 2);
      }
    };
    drawRect(-240, 0, 270, 90, '#1e293b', 'T1 航廈');
    drawRect(240, 0, 290, 96, '#1e293b', 'T2 航廈');
    drawRect(0, -520, 620, 58, '#172554', '北貨運坪 CARGO');

    // Tower dot
    const tp = toS(AIRPORT.towerPos.x, AIRPORT.towerPos.z);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Runways 05L/23R & 05R/23L
    for (const id of ['N', 'S']) {
      const rwy = AIRPORT.runways[id];
      const rState = engine.runways[id];
      const p = toS(-840, rwy.z - 22);
      const rw = 1680 * scale;
      const rh = Math.max(8, 44 * scale);

      ctx.fillStyle = rState.closedTimer > 0 ? '#7f1d1d' : '#1e293b';
      ctx.fillRect(p.x, p.y, rw, rh);
      ctx.strokeStyle = rState.closedTimer > 0 ? '#ef4444' : '#94a3b8';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(p.x, p.y, rw, rh);

      // Runway end labels
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(rwy.label05, p.x + 4, p.y + rh / 2);
      ctx.textAlign = 'right';
      ctx.fillText(rwy.label23, p.x + rw - 4, p.y + rh / 2);

      // Wake turbulence countdown badge or Closed FOD badge!
      ctx.textAlign = 'center';
      if (rState.closedTimer > 0) {
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(`🚧 FOD 封閉 ${Math.ceil(rState.closedTimer)}s`, p.x + rw / 2, p.y + rh / 2);
      } else if (rState.wakeTimer > 0) {
        ctx.fillStyle = '#fde047';
        ctx.fillText(`🌪️ 尾流 ${rState.wakeClass} ${Math.ceil(rState.wakeTimer)}s`, p.x + rw / 2, p.y + rh / 2);
      }
    }

    // Gate labels (compact)
    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    for (const g of AIRPORT.gates) {
      const gp = toS(g.x, g.z + (g.side === 'N' ? 18 : g.side === 'S' ? -18 : -16));
      ctx.fillText(g.id, gp.x, gp.y);
    }

    // Ground vehicles (FOD car, Fire truck, Tugs)
    for (const v of engine.vehicles) {
      const vp = toS(v.x, v.z);
      ctx.fillStyle = v.kind === 'FIRE_TRUCK' ? '#ef4444' : '#facc15';
      ctx.fillRect(vp.x - 3, vp.y - 3, 6, 6);
    }

    // Aircraft on ground & short final
    this.hitTargets = [];
    const blink = Math.floor(this.blinkClock * 4) % 2 === 0;
    for (const ac of engine.aircraft) {
      if (ac.completed && ac.state !== STATES.PARKED_DONE) continue;
      if (ac.y > 42) continue;

      const p = toS(ac.x, ac.z);
      if (p.x < -15 || p.x > w + 15 || p.y < -15 || p.y > h + 15) continue;
      if (!ac.completed) this.hitTargets.push({ id: ac.id, x: p.x, y: p.y });

      const isSelected = ac.id === selectedId;
      const color = ac.completed
        ? '#64748b'
        : ac.emergency
          ? '#f87171'
          : ac.state === STATES.HOLD_CROSS_RWY
            ? blink ? '#f59e0b' : '#fef08a'
            : ac.kind === 'ARR'
              ? '#fbbf24'
              : '#38bdf8';

      // Flashing hold-short ring if waiting to cross a runway!
      if (ac.state === STATES.HOLD_CROSS_RWY) {
        ctx.strokeStyle = blink ? '#f59e0b' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw oriented airplane silhouette
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ac.heading);
      ctx.fillStyle = color;
      const sz = ac.acType.scale * 5.2;
      ctx.beginPath();
      ctx.moveTo(sz * 1.35, 0);
      ctx.lineTo(-sz * 0.2, sz * 1.15);
      ctx.lineTo(-sz * 0.55, sz * 0.9);
      ctx.lineTo(-sz * 0.25, 0.4);
      ctx.lineTo(-sz * 1.1, sz * 0.45);
      ctx.lineTo(-sz * 1.25, 0);
      ctx.lineTo(-sz * 1.1, -sz * 0.45);
      ctx.lineTo(-sz * 0.25, -0.4);
      ctx.lineTo(-sz * 0.55, -sz * 0.9);
      ctx.lineTo(-sz * 0.2, -sz * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (isSelected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (!ac.completed) {
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isSelected ? '#ffffff' : color;
        ctx.fillText(ac.callsign, p.x, p.y - 11);
      }
    }

    // Header label
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText('ASDE-X 桃園機場地面雷達', 8, 15);
    ctx.restore();
  }
}
