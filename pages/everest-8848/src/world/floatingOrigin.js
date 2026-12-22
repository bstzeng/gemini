/**
 * Floating Origin Manager
 * Keeps Babylon.js scene coordinates close to (0,0,0) so 1:1 scale Himalayan
 * world (11.7 km route + 150 km peaks) has zero float32 precision jitter.
 * Absolute world coordinates are always stored in double precision and NEVER
 * polluted by floating-origin offsets in saves or replay data.
 */

export class FloatingOrigin {
  constructor(initialX = 0, initialY = 0, initialZ = 0, thresholdM = 450) {
    this.ox = initialX;
    this.oy = initialY;
    this.oz = initialZ;
    this.thresholdM = thresholdM;
    this._listeners = [];
  }

  onShift(fn) {
    this._listeners.push(fn);
  }

  /**
   * Convert absolute double-precision world position -> local Babylon space.
   */
  toLocal(wx, wy, wz, outVec = null) {
    const lx = wx - this.ox;
    const ly = wy - this.oy;
    const lz = wz - this.oz;
    if (outVec) {
      outVec.set(lx, ly, lz);
      return outVec;
    }
    return new window.BABYLON.Vector3(lx, ly, lz);
  }

  /**
   * Convert local Babylon coordinates -> absolute world coordinates.
   */
  toWorld(lx, ly, lz) {
    return {
      x: lx + this.ox,
      y: ly + this.oy,
      z: lz + this.oz,
    };
  }

  /**
   * Check whether focus world point drifted beyond threshold and shift if needed.
   */
  updateFocus(wx, wy, wz) {
    const dx = wx - this.ox;
    const dy = wy - this.oy;
    const dz = wz - this.oz;
    if (Math.hypot(dx, dy, dz) < this.thresholdM) return false;

    const shiftX = Math.round(dx);
    const shiftY = Math.round(dy);
    const shiftZ = Math.round(dz);

    this.ox += shiftX;
    this.oy += shiftY;
    this.oz += shiftZ;

    for (let i = 0; i < this._listeners.length; i++) {
      this._listeners[i](shiftX, shiftY, shiftZ, this);
    }
    return true;
  }
}
