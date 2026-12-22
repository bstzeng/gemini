/**
 * 3D-to-2D Projected Himalayan Peak Labels (Q64, Q74)
 * - Always displays Chinese + English name & elevation for major visible peaks.
 * - Uses identical Earth curvature vertical displacement d^2/(2R) as distant terrain.
 * - Handles frustum culling, screen-space overlap avoidance, and hides when UI is hidden.
 */

import { earthCurvatureDrop } from "../engine/math.js";

export class PeakLabelOverlay {
  constructor(containerEl, peaksData, scene, floatingOrigin) {
    this.container = containerEl;
    this.peaks = peaksData;
    this.scene = scene;
    this.origin = floatingOrigin;
    this.enabled = true;
    this.elements = new Map();

    this.container.innerHTML = "";
    for (const peak of this.peaks) {
      const el = document.createElement("div");
      el.className = "peak-label" + (peak.major ? " major" : " minor");
      el.innerHTML = `
        <span class="peak-zh">${peak.zh}</span>
        <span class="peak-meta">${peak.en} · ${peak.elev.toLocaleString()} m</span>
        <span class="peak-dist"></span>
      `;
      el.hidden = true;
      this.container.appendChild(el);
      this.elements.set(peak.id, { el, distEl: el.querySelector(".peak-dist"), peak });
    }
  }

  setVisible(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      for (const item of this.elements.values()) item.el.hidden = true;
    }
  }

  update(camera, viewerWorldPos, weather, isExploreMode = false) {
    if (!this.enabled || !camera || weather === "fog") {
      for (const item of this.elements.values()) item.el.hidden = true;
      return;
    }

    const B = window.BABYLON;
    const engine = this.scene.getEngine();
    const vw = engine.getRenderWidth(true);
    const vh = engine.getRenderHeight(true);
    const cssW = this.container.clientWidth || window.innerWidth;
    const cssH = this.container.clientHeight || window.innerHeight;
    const viewport = camera.viewport.toGlobal(vw, vh);
    const transform = this.scene.getTransformMatrix();
    const camPos = camera.position;
    const camFwd = camera.getForwardRay(1).direction;

    const placedBoxes = [];

    for (const item of this.elements.values()) {
      const { el, distEl, peak } = item;
      if (!peak.major && !isExploreMode) {
        el.hidden = true;
        continue;
      }

      const hDist = Math.hypot(peak.x - viewerWorldPos.x, peak.z - viewerWorldPos.z);
      if (hDist < 180) {
        el.hidden = true;
        continue;
      }

      // Apply exact same Earth curvature drop as distant 3D peak mesh (Q74)
      const drop = earthCurvatureDrop(hDist);
      const localPos = this.origin.toLocal(peak.x, peak.elev + 85 - drop, peak.z);

      // Behind-camera check
      const toPeak = localPos.subtract(camPos);
      if (B.Vector3.Dot(toPeak, camFwd) <= 0) {
        el.hidden = true;
        continue;
      }

      const proj = B.Vector3.Project(localPos, B.Matrix.Identity(), transform, viewport);
      if (proj.z < 0 || proj.z > 1) {
        el.hidden = true;
        continue;
      }

      const sx = (proj.x / vw) * cssW;
      const sy = (proj.y / vh) * cssH;
      if (sx < 30 || sx > cssW - 30 || sy < 52 || sy > cssH - 90) {
        el.hidden = true;
        continue;
      }

      // Simple screen-space overlap avoidance
      const box = { x0: sx - 76, x1: sx + 76, y0: sy - 22, y1: sy + 22 };
      const overlaps = placedBoxes.some(
        (b) => !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1)
      );
      if (overlaps) {
        el.hidden = true;
        continue;
      }
      placedBoxes.push(box);

      distEl.textContent = `${(hDist / 1000).toFixed(1)} km`;
      el.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
      el.hidden = false;
    }
  }
}
