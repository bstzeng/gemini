/**
 * Core Geographic, Physics & Route Math Utilities (Double-Precision JS)
 * Matches tools/geo/generate_demo_data.py 1:1.
 * World Coordinates: X = East (m), Y = Elevation ASL (m), Z = North (m).
 * Origin: Mount Everest Summit (27.9881°N, 86.9250°E, 8848.86 m).
 */

export const SUMMIT_LAT = 27.9881;
export const SUMMIT_LON = 86.9250;
export const SUMMIT_ELEV = 8848.86;
export const EARTH_RADIUS_M = 6371000.0;
const DEG_TO_RAD = Math.PI / 180.0;
const RAD_TO_DEG = 180.0 / Math.PI;

export const ELEVATION_SPEED_CURVE = [
  [5364.0, 1.0],
  [6000.0, 0.95],
  [6500.0, 0.9],
  [7000.0, 0.85],
  [7500.0, 0.75],
  [8000.0, 0.65],
  [8500.0, 0.55],
  [8848.86, 0.45],
];

export const TIME_SCALES = [1, 2, 5, 10, 30, 60];

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * WGS84 (lat, lon deg) -> Local Azimuthal Equidistant (x=East, z=North) in meters.
 */
export function wgs84ToLocalAeqd(lat, lon, originLat = SUMMIT_LAT, originLon = SUMMIT_LON) {
  const phi1 = originLat * DEG_TO_RAD;
  const lam1 = originLon * DEG_TO_RAD;
  const phi = lat * DEG_TO_RAD;
  const lam = lon * DEG_TO_RAD;
  const dlam = lam - lam1;

  const sinP1 = Math.sin(phi1);
  const cosP1 = Math.cos(phi1);
  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);

  const cosC = clamp(sinP1 * sinP + cosP1 * cosP * Math.cos(dlam), -1, 1);
  const c = Math.acos(cosC);
  if (c < 1e-12) return { x: 0, z: 0 };

  const k = (c / Math.sin(c)) * EARTH_RADIUS_M;
  return {
    x: k * cosP * Math.sin(dlam),
    z: k * (cosP1 * sinP - sinP1 * cosP * Math.cos(dlam)),
  };
}

/**
 * Local Azimuthal Equidistant (x=East, z=North) -> WGS84 (lat, lon deg).
 */
export function localAeqdToWgs84(x, z, originLat = SUMMIT_LAT, originLon = SUMMIT_LON) {
  const rho = Math.hypot(x, z);
  if (rho < 1e-9) return { lat: originLat, lon: originLon };

  const c = rho / EARTH_RADIUS_M;
  const sinC = Math.sin(c);
  const cosC = Math.cos(c);

  const phi1 = originLat * DEG_TO_RAD;
  const lam1 = originLon * DEG_TO_RAD;
  const sinP1 = Math.sin(phi1);
  const cosP1 = Math.cos(phi1);

  const phi = Math.asin(clamp(cosC * sinP1 + (z * sinC * cosP1) / rho, -1, 1));
  const lam = lam1 + Math.atan2(x * sinC, rho * cosP1 * cosC - z * sinP1 * sinC);
  return { lat: phi * RAD_TO_DEG, lon: lam * RAD_TO_DEG };
}

/**
 * Approximate Earth curvature vertical drop d^2 / (2R) with smooth near-field fade.
 * Visual only — never written back into elevation, collision, route, or saves.
 */
export function earthCurvatureDrop(horizDistM, fadeStartM = 3000.0, fadeEndM = 12000.0) {
  if (horizDistM <= fadeStartM) return 0;
  const raw = (horizDistM * horizDistM) / (2.0 * EARTH_RADIUS_M);
  if (horizDistM >= fadeEndM) return raw;
  return raw * smoothstep(fadeStartM, fadeEndM, horizDistM);
}

/**
 * Piecewise linear speed multiplier by elevation (Section 2.2).
 */
export function speedFactorForElevation(elevM) {
  const curve = ELEVATION_SPEED_CURVE;
  if (elevM <= curve[0][0]) return curve[0][1];
  if (elevM >= curve[curve.length - 1][0]) return curve[curve.length - 1][1];
  for (let i = 0; i < curve.length - 1; i++) {
    const [e0, f0] = curve[i];
    const [e1, f1] = curve[i + 1];
    if (elevM >= e0 && elevM <= e1) {
      const t = (elevM - e0) / (e1 - e0);
      return f0 + t * (f1 - f0);
    }
  }
  return curve[curve.length - 1][1];
}

/**
 * Ambient air temperature estimate (°C) by elevation and hour of day (display only, Q33).
 */
export function estimateTemperatureC(elevM, simHour) {
  // Lapse rate approx -6.5°C per 1000m from EBC (~-2°C daytime, -14°C night)
  const baseAtEbc = -8 + Math.sin(((simHour - 8) / 24) * Math.PI * 2) * 7.5;
  const lapse = ((elevM - 5364) / 1000) * -6.8;
  return Math.round((baseAtEbc + lapse) * 10) / 10;
}

/**
 * Deterministic hash noise for procedural snow/rock terrain.
 */
export function hash2(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

export function fbm2D(x, z, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return val / norm;
}

/**
 * Indexed route query engine over densified 3D arc-length samples.
 */
export class RouteQuery {
  constructor(routeData) {
    this.data = routeData;
    this.points = routeData.points;
    this.totalLength = routeData.totalLengthM;
    this.anchors = this.points.filter((p) => p.isAnchor);
    this.camps = this.points.filter((p) => Boolean(p.campId));
    this.landmarks = this.points.filter((p) => Boolean(p.landmark));
    this.ladders = [];
    this._indexSpecialSegments();
  }

  _indexSpecialSegments() {
    for (let i = 0; i < this.points.length - 1; i++) {
      const a = this.points[i];
      const b = this.points[i + 1];
      if (a.action === "ladder_h" || a.action === "ladder_v") {
        // Group consecutive samples of same ladder type
        const prev = this.ladders[this.ladders.length - 1];
        if (prev && prev.endIdx === i && prev.type === a.action) {
          prev.endIdx = i + 1;
          prev.sEnd = b.s;
          prev.end = b;
        } else {
          this.ladders.push({
            type: a.action,
            startIdx: i,
            endIdx: i + 1,
            sStart: a.s,
            sEnd: b.s,
            start: a,
            end: b,
            crevasseDepth: a.crevasseDepth || 26,
          });
        }
      }
    }
  }

  /**
   * Sample interpolated route state at 3D arc-length s (meters).
   */
  sampleAtS(s) {
    const pts = this.points;
    const clampedS = clamp(s, 0, this.totalLength);
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= clampedS) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    const span = Math.max(1e-6, b.s - a.s);
    const t = clamp((clampedS - a.s) / span, 0, 1);

    const x = lerp(a.x, b.x, t);
    const y = lerp(a.y, b.y, t);
    const z = lerp(a.z, b.z, t);

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const hLen = Math.hypot(dx, dz) || 1;

    return {
      s: clampedS,
      index: lo,
      x,
      y,
      z,
      lat: lerp(a.lat, b.lat, t),
      lon: lerp(a.lon, b.lon, t),
      elev: y,
      tx: dx / len,
      ty: dy / len,
      tz: dz / len,
      yaw: Math.atan2(dx, dz),
      slopeRad: Math.atan2(dy, hLen),
      segmentId: a.segmentId,
      surface: a.surface,
      action: a.action,
      gearZone: a.gearZone,
      fixedRope: a.fixedRope,
      weather: a.weather,
      technical: a.technical,
      simHour: a.simHour ?? 6,
      day: a.day ?? 1,
      crevasseDepth: a.crevasseDepth || 0,
    };
  }

  /**
   * Find closest point on route to (x, z), optionally accelerated around hintS.
   */
  findNearest(x, z, hintS = null, windowM = 350) {
    const pts = this.points;
    let startIdx = 0;
    let endIdx = pts.length - 1;

    if (hintS !== null && Number.isFinite(hintS)) {
      const approx = this.sampleAtS(hintS).index;
      startIdx = Math.max(0, approx - Math.ceil(windowM / 12));
      endIdx = Math.min(pts.length - 1, approx + Math.ceil(windowM / 12));
    }

    let bestDistSq = Infinity;
    let bestS = 0;
    let bestPt = pts[0];

    for (let i = startIdx; i < endIdx; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const abLenSq = abx * abx + abz * abz;
      const t = abLenSq > 1e-6 ? clamp(((x - a.x) * abx + (z - a.z) * abz) / abLenSq, 0, 1) : 0;
      const px = a.x + abx * t;
      const pz = a.z + abz * t;
      const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestS = lerp(a.s, b.s, t);
        bestPt = a;
      }
    }

    // If hint search was far (> 180m), fall back to full scan
    if (hintS !== null && bestDistSq > 180 * 180) {
      return this.findNearest(x, z, null);
    }

    const sample = this.sampleAtS(bestS);
    return {
      s: bestS,
      lateralDist: Math.sqrt(bestDistSq),
      sample,
      nearestAnchor: bestPt,
    };
  }

  getAnchorById(id) {
    return this.anchors.find((a) => a.id === id) || null;
  }

  getCampById(campId) {
    return this.camps.find((c) => c.campId === campId) || null;
  }

  getEventsInRange(sFrom, sTo) {
    const lo = Math.min(sFrom, sTo);
    const hi = Math.max(sFrom, sTo);
    const ascending = sTo >= sFrom;
    const hits = this.anchors.filter((a) => a.s > lo && a.s <= hi);
    return ascending ? hits : hits.reverse();
  }
}
