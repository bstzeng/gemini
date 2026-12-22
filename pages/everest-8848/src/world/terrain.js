/**
 * Deterministic 1:1 Scale Everest Terrain Streamer & Distant 150km Himalayan Massifs
 * - Bounded LRU tile cache (240 m tiles, 25x25 grid) streamed around player focus.
 * - Exact route corridor anchoring + real 10-45 m deep 3D crevasses under ladders.
 * - Slope & elevation procedural PBR vertex coloring (gravel, blue ice, yellow band, rock, snow).
 * - 150 km Himalayan peak silhouettes with visual Earth curvature drop d^2/(2R) (Q9, Q74).
 */

import { clamp, earthCurvatureDrop, fbm2D, lerp, smoothstep } from "../engine/math.js";

export const TILE_SIZE = 240;
export const TILE_SUBDIVS = 24;
const MAX_CACHED_TILES = 49;

export class EverestTerrain {
  constructor(scene, routeQuery, peaksData, floatingOrigin) {
    this.scene = scene;
    this.route = routeQuery;
    this.peaks = peaksData;
    this.origin = floatingOrigin;

    const B = window.BABYLON;
    this.root = new B.TransformNode("terrain_root", scene);
    this.distantRoot = new B.TransformNode("distant_peaks_root", scene);

    // Terrain vertex-colored material (high contrast, matte snow/rock with subtle specular on ice)
    this.terrainMat = new B.StandardMaterial("terrainMat", scene);
    this.terrainMat.diffuseColor = new B.Color3(1, 1, 1);
    this.terrainMat.specularColor = new B.Color3(0.18, 0.22, 0.28);
    this.terrainMat.specularPower = 24;
    this.terrainMat.backFaceCulling = true;

    this.distantMat = new B.StandardMaterial("distantPeakMat", scene);
    this.distantMat.diffuseColor = new B.Color3(1, 1, 1);
    this.distantMat.specularColor = new B.Color3(0.08, 0.1, 0.14);
    this.distantMat.emissiveColor = new B.Color3(0.03, 0.04, 0.06);

    // Spatial hash of route segments for ultra-fast terrain height queries
    this.gridCellSize = 260;
    this.routeSpatialGrid = new Map();
    this._buildRouteSpatialGrid();

    // Tile cache: key "tx,tz" -> { mesh, tx, tz, lastUsed, worldOriginX, worldOriginZ }
    this.tiles = new Map();
    this.frameCounter = 0;

    // Distant peak meshes for curvature updates
    this.distantPeakNodes = [];
    this._buildDistantPeaks();

    // Sync floating origin shifts
    this.origin.onShift((dx, dy, dz) => {
      this.root.position.x -= dx;
      this.root.position.y -= dy;
      this.root.position.z -= dz;
      this.distantRoot.position.x -= dx;
      this.distantRoot.position.y -= dy;
      this.distantRoot.position.z -= dz;
    });
  }

  _buildRouteSpatialGrid() {
    const pts = this.route.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const minX = Math.floor(Math.min(a.x, b.x) / this.gridCellSize) - 1;
      const maxX = Math.floor(Math.max(a.x, b.x) / this.gridCellSize) + 1;
      const minZ = Math.floor(Math.min(a.z, b.z) / this.gridCellSize) - 1;
      const maxZ = Math.floor(Math.max(a.z, b.z) / this.gridCellSize) + 1;
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gz = minZ; gz <= maxZ; gz++) {
          const key = `${gx},${gz}`;
          let list = this.routeSpatialGrid.get(key);
          if (!list) {
            list = [];
            this.routeSpatialGrid.set(key, list);
          }
          list.push(i);
        }
      }
    }
  }

  _nearestRouteFast(wx, wz) {
    const gx = Math.floor(wx / this.gridCellSize);
    const gz = Math.floor(wz / this.gridCellSize);
    const list = this.routeSpatialGrid.get(`${gx},${gz}`);
    const pts = this.route.points;

    let bestDistSq = Infinity;
    let bestY = 5364;
    let bestPt = pts[0];
    let bestT = 0;
    let bestIdx = 0;

    if (list && list.length > 0) {
      for (let k = 0; k < list.length; k++) {
        const i = list[k];
        const a = pts[i];
        const b = pts[i + 1];
        const abx = b.x - a.x;
        const abz = b.z - a.z;
        const abLenSq = abx * abx + abz * abz;
        const t = abLenSq > 1e-6 ? clamp(((wx - a.x) * abx + (wz - a.z) * abz) / abLenSq, 0, 1) : 0;
        const px = a.x + abx * t;
        const pz = a.z + abz * t;
        const dSq = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestY = lerp(a.y, b.y, t);
          bestPt = a;
          bestT = t;
          bestIdx = i;
        }
      }
    } else {
      // Coarse fallback scan every 12th segment for off-corridor terrain
      for (let i = 0; i < pts.length - 1; i += 12) {
        const a = pts[i];
        const dSq = (wx - a.x) * (wx - a.x) + (wz - a.z) * (wz - a.z);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestY = a.y;
          bestPt = a;
          bestIdx = i;
        }
      }
    }

    const nextPt = pts[Math.min(pts.length - 1, bestIdx + 1)];
    const segDx = nextPt.x - bestPt.x;
    const segDz = nextPt.z - bestPt.z;
    const segLen = Math.hypot(segDx, segDz) || 1;
    // Signed perpendicular distance (+ right, - left)
    const perp = ((wx - bestPt.x) * -segDz + (wz - bestPt.z) * segDx) / segLen;

    return {
      dist: Math.sqrt(bestDistSq),
      perp,
      routeY: bestY,
      sample: bestPt,
      t: bestT,
    };
  }

  /**
   * Evaluate deterministic 1:1 terrain height and surface classification at (wx, wz).
   * Carves real 3D crevasses under horizontal ladder segments and shapes ridges/valleys.
   */
  sampleTerrain(wx, wz) {
    const near = this._nearestRouteFast(wx, wz);
    const d = near.dist;
    const seg = near.sample.segmentId;
    const action = near.sample.action;

    // Multi-scale procedural alpine relief
    const ridgeNoise = (fbm2D(wx * 0.0014 + 3.1, wz * 0.0014 - 1.7, 4) - 0.5) * 260;
    const medNoise = (fbm2D(wx * 0.0065 - 5.2, wz * 0.0065 + 4.3, 3) - 0.5) * 42;
    const fineNoise = (fbm2D(wx * 0.032, wz * 0.032, 2) - 0.5) * 4.5;

    let elev = near.routeY;
    let inCrevasse = false;

    // Segment-specific macro geomorphology outside the walkable corridor
    if (seg === "ebc") {
      // Wide flat glacial moraine bowl at EBC (radius ~160m walkable) rising into steep mountain walls beyond
      const flatBlend = smoothstep(45, 220, d);
      const moraineHumps = (fbm2D(wx * 0.018, wz * 0.018, 3) - 0.45) * 9 * smoothstep(22, 95, d);
      const wallRise = Math.max(0, d - 190) * 0.52;
      elev = near.routeY + moraineHumps + flatBlend * (medNoise * 0.5 + wallRise + Math.max(0, ridgeNoise * 0.45));
    } else if (seg === "icefall") {
      // Chaotic glacial valley with flanking ridges + crevasses under horizontal ladders
      const corridorFlat = smoothstep(7, 36, d);
      const seracUndulation = (fbm2D(wx * 0.025, wz * 0.025, 3) - 0.45) * 24 * corridorFlat;
      const valleyWalls = Math.pow(Math.max(0, d - 90) / 140, 1.35) * 85;
      elev = near.routeY + seracUndulation + valleyWalls + corridorFlat * (medNoise * 0.55 + fineNoise);

      if (action === "ladder_h") {
        // Real 3D crevasse carved directly beneath the aluminum ladder!
        const depth = near.sample.crevasseDepth || 30;
        const alongProfile = Math.sin(near.t * Math.PI); // Deepest in middle of ladder
        const acrossProfile = 1 - smoothstep(18, 42, Math.abs(near.perp));
        const carve = depth * alongProfile * acrossProfile;
        if (carve > 3.5) {
          elev -= carve;
          inCrevasse = true;
        }
      }
    } else if (seg === "c1" || seg === "cwm" || seg === "c2") {
      // Broad glacial snow basin ("Valley of Silence") flanked by Nuptse (South) and Everest West Shoulder (North)
      const basinFlat = smoothstep(28, 120, d);
      const valleyWalls = Math.pow(Math.max(0, d - 160) / 180, 1.5) * 165;
      elev = near.routeY + basinFlat * (medNoise * 0.35 + fineNoise * 0.6) + valleyWalls;

      if (action === "ladder_h") {
        const depth = near.sample.crevasseDepth || 22;
        const carve = depth * Math.sin(near.t * Math.PI) * (1 - smoothstep(14, 34, Math.abs(near.perp)));
        if (carve > 3.0) {
          elev -= carve;
          inCrevasse = true;
        }
      }
    } else if (seg === "lhotse_face" || seg === "c3") {
      // Steep mountainside: slopes down to the west (left) and rises up to Lhotse on the east (right)
      const campFlat = seg === "c3" ? smoothstep(18, 65, d) : smoothstep(7, 32, d);
      const faceSlope = near.perp * 0.32 * campFlat;
      elev = near.routeY + faceSlope + campFlat * (medNoise * 0.6 + fineNoise);
    } else if (seg === "yellow_band" || seg === "geneva_spur") {
      const corridor = smoothstep(7, 34, d);
      const rockyDrop = -Math.max(0, d - 28) * 0.38;
      elev = near.routeY + corridor * (rockyDrop + medNoise * 0.8 + fineNoise * 1.3);
    } else if (seg === "c4") {
      // Windswept South Col saddle: fairly flat ~120m across, drops off East/West
      const saddleFlat = smoothstep(38, 110, d);
      const colDrop = -Math.pow(Math.max(0, d - 95) / 150, 1.3) * 95;
      elev = near.routeY + saddleFlat * (medNoise * 0.4 + fineNoise) + colDrop;
    } else {
      // Summit Push, Balcony, South Summit, Cornice Traverse, Hillary Step, Summit:
      // Dramatic knife-edge Southeast Ridge dropping sharply on BOTH sides!
      const ridgeWidth = seg === "summit" ? 11 : seg === "summit_ridge" ? 6.5 : 14;
      const dropStart = smoothstep(ridgeWidth * 0.55, ridgeWidth * 2.2, d);
      const abyssDrop = -Math.pow(Math.max(0, d - ridgeWidth * 0.7), 1.24) * (seg === "summit_ridge" ? 1.05 : 0.68);
      elev = near.routeY + dropStart * (abyssDrop + medNoise * 0.65 + fineNoise);
    }

    // Clamp summit peak so nearby ridge noise never rises above 8,848.86 m
    if (Math.hypot(wx, wz) < 350 && elev > 8848.86) {
      elev = 8848.86 - Math.min(18, Math.hypot(wx, wz) * 0.08);
    }

    return {
      elev,
      routeY: near.routeY,
      surface: near.sample.surface,
      segmentId: seg,
      action,
      inCrevasse,
      distToRoute: d,
    };
  }

  /**
   * Walkable height for player/NPC collision: uses ladder bridge height when on a ladder,
   * otherwise exact terrain elevation.
   */
  sampleWalkableHeight(wx, wz, onLadderBridge = false) {
    const t = this.sampleTerrain(wx, wz);
    if (onLadderBridge && t.action === "ladder_h" && t.distToRoute < 2.2) {
      return { elev: t.routeY + 0.14, surface: "aluminum_ladder", inCrevasse: false, terrain: t };
    }
    return { elev: t.elev, surface: t.surface, inCrevasse: t.inCrevasse, terrain: t };
  }

  _colorForVertex(wx, elev, wz, slopeY, info) {
    // Realistic alpine snow/ice/rock transition based on slope, elevation & geological band (Q72)
    const n = fbm2D(wx * 0.015, wz * 0.015, 2);

    // Crevasse dark deep blue-black walls (Q18)
    if (info.inCrevasse) {
      const depthBelow = clamp((info.routeY - elev) / 34, 0, 1);
      return [
        lerp(0.32, 0.03, depthBelow),
        lerp(0.62, 0.09, depthBelow),
        lerp(0.84, 0.18, depthBelow),
      ];
    }

    // Yellow Band geological marble stratum (~7,350 - 7,680 m)
    if (info.segmentId === "yellow_band" || (elev > 7360 && elev < 7660 && slopeY < 0.86)) {
      const rockMix = clamp((0.92 - slopeY) * 3.0 + 0.35, 0, 1);
      return [
        lerp(0.86, 0.72 + n * 0.1, rockMix),
        lerp(0.88, 0.62 + n * 0.08, rockMix),
        lerp(0.92, 0.41 + n * 0.06, rockMix),
      ];
    }

    // EBC & C2 glacial moraine gravel
    if ((info.segmentId === "ebc" || info.segmentId === "c2") && info.distToRoute < 170) {
      const snowDust = smoothstep(0.62, 0.9, n);
      return [
        lerp(0.37 + n * 0.1, 0.82, snowDust * 0.45),
        lerp(0.36 + n * 0.09, 0.85, snowDust * 0.45),
        lerp(0.38 + n * 0.08, 0.9, snowDust * 0.45),
      ];
    }

    // Steep exposed Himalayan black/grey granite rock
    if (slopeY < 0.66 || (info.segmentId === "geneva_spur" && slopeY < 0.84)) {
      const rock = 0.22 + n * 0.16;
      return [rock * 0.95, rock * 0.98, rock * 1.08];
    }

    // Blue glacial ice (Icefall & Lhotse Face)
    if (info.segmentId === "icefall" || info.segmentId === "lhotse_face") {
      const iceMix = clamp((0.96 - slopeY) * 2.5 + (0.55 - n * 0.4), 0.15, 0.88);
      return [
        lerp(0.92, 0.56, iceMix),
        lerp(0.95, 0.78, iceMix),
        lerp(0.99, 0.94, iceMix),
      ];
    }

    // Crisp high-altitude sunlit white snow with subtle cool shadow tint
    const tint = 0.89 + n * 0.09;
    return [tint * 0.97, tint * 0.99, Math.min(1, tint * 1.03)];
  }

  _buildTileMesh(tx, tz) {
    const B = window.BABYLON;
    const worldX0 = tx * TILE_SIZE;
    const worldZ0 = tz * TILE_SIZE;
    const N = TILE_SUBDIVS;
    const step = TILE_SIZE / N;

    const positions = new Float32Array((N + 1) * (N + 1) * 3);
    const colors = new Float32Array((N + 1) * (N + 1) * 4);
    const indices = [];
    const infos = new Array((N + 1) * (N + 1));

    // Sample heights (with shared boundary samples so adjacent tiles stitch seamlessly!)
    for (let iz = 0; iz <= N; iz++) {
      for (let ix = 0; ix <= N; ix++) {
        const idx = iz * (N + 1) + ix;
        const wx = worldX0 + ix * step;
        const wz = worldZ0 + iz * step;
        const info = this.sampleTerrain(wx, wz);
        infos[idx] = info;
        positions[idx * 3] = ix * step;
        positions[idx * 3 + 1] = info.elev;
        positions[idx * 3 + 2] = iz * step;
      }
    }

    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const a = iz * (N + 1) + ix;
        const b = a + 1;
        const c = a + (N + 1);
        const d = c + 1;
        // Upward-facing winding in Babylon LH system
        indices.push(a, c, b, b, c, d);
      }
    }

    const normals = new Float32Array(positions.length);
    B.VertexData.ComputeNormals(positions, indices, normals);

    for (let iz = 0; iz <= N; iz++) {
      for (let ix = 0; ix <= N; ix++) {
        const idx = iz * (N + 1) + ix;
        const wx = worldX0 + ix * step;
        const wz = worldZ0 + iz * step;
        const ny = Math.abs(normals[idx * 3 + 1]);
        const [r, g, b] = this._colorForVertex(wx, positions[idx * 3 + 1], wz, ny, infos[idx]);
        colors[idx * 4] = r;
        colors[idx * 4 + 1] = g;
        colors[idx * 4 + 2] = b;
        colors[idx * 4 + 3] = 1.0;
      }
    }

    const mesh = new B.Mesh(`tile_${tx}_${tz}`, this.scene);
    const vd = new B.VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.normals = normals;
    vd.colors = colors;
    vd.applyToMesh(mesh, false);

    mesh.material = this.terrainMat;
    mesh.parent = this.root;
    // Place relative to root's initial world offset
    mesh.position.set(worldX0 - this.root.position.x - this.origin.ox, -this.root.position.y - this.origin.oy, worldZ0 - this.root.position.z - this.origin.oz);
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.freezeNormals();

    return { mesh, tx, tz, worldX0, worldZ0, lastUsed: this.frameCounter };
  }

  /**
   * Stream tiles around player world position (wx, wz) with forward preload bias
   * and bounded LRU cache eviction (Q77).
   */
  updateStreaming(wx, wy, wz, forwardX = 0, forwardZ = 1) {
    this.frameCounter++;
    const focusX = wx + forwardX * 140;
    const focusZ = wz + forwardZ * 140;
    const cx = Math.floor(focusX / TILE_SIZE);
    const cz = Math.floor(focusZ / TILE_SIZE);
    const radius = 3; // 7x7 tiles = 1.68 km high-detail sliding window

    let builtThisFrame = 0;
    const maxBuildsPerFrame = 3;

    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const tx = cx + dx;
        const tz = cz + dz;
        const key = `${tx},${tz}`;
        const existing = this.tiles.get(key);
        if (existing) {
          existing.lastUsed = this.frameCounter;
        } else if (builtThisFrame < maxBuildsPerFrame) {
          const tile = this._buildTileMesh(tx, tz);
          this.tiles.set(key, tile);
          builtThisFrame++;
        }
      }
    }

    // Evict oldest tiles beyond cache cap
    if (this.tiles.size > MAX_CACHED_TILES) {
      const entries = [...this.tiles.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed);
      const toRemove = entries.length - MAX_CACHED_TILES;
      for (let i = 0; i < toRemove; i++) {
        const [k, tile] = entries[i];
        tile.mesh.dispose();
        this.tiles.delete(k);
      }
    }

    // Update distant 150km peak Earth curvature vertical drop relative to viewer (Q74)
    for (let i = 0; i < this.distantPeakNodes.length; i++) {
      const item = this.distantPeakNodes[i];
      const hDist = Math.hypot(item.peak.x - wx, item.peak.z - wz);
      const drop = earthCurvatureDrop(hDist);
      item.mesh.position.y = item.baseLocalY - drop;
    }
  }

  /**
   * Build procedural 150 km Himalayan mountain ring silhouettes (Q9, Q64, Q74).
   * Always self-hosted so external imagery failure never leaves a blank horizon.
   */
  _buildDistantPeaks() {
    const B = window.BABYLON;

    for (const peak of this.peaks) {
      // Skip Everest summit itself (already represented by high-detail route terrain)
      if (peak.id === "everest") continue;

      const rad = peak.radiusM || 3200;
      const baseElev = 4100;
      const height = Math.max(1200, peak.elev - baseElev);

      // Sculpt faceted pyramidal alpine mountain with snow cap & dark granite flanks
      const rings = 7;
      const segs = 14;
      const positions = [];
      const colors = [];
      const indices = [];

      // Apex vertex
      positions.push(0, height, 0);
      colors.push(0.95, 0.97, 1.0, 1.0);

      for (let r = 1; r <= rings; r++) {
        const frac = r / rings;
        const y = height * (1 - Math.pow(frac, 0.85));
        const ringRad = rad * Math.pow(frac, 1.15);
        for (let s = 0; s < segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          // Sharp arête ridges
          const ridge = 1 + Math.sin(ang * 3 + peak.lat * 7) * 0.22 + Math.cos(ang * 5 - peak.lon * 4) * 0.12;
          const px = Math.cos(ang) * ringRad * ridge;
          const pz = Math.sin(ang) * ringRad * ridge;
          const jitterY = (fbm2D(px * 0.0008 + peak.lat, pz * 0.0008 + peak.lon, 2) - 0.5) * height * 0.14 * frac;
          positions.push(px, y + jitterY, pz);

          const snowMask = clamp((y / height) * 1.35 + (ridge - 1) * 0.8, 0.15, 1);
          colors.push(
            lerp(0.24, 0.93, snowMask),
            lerp(0.27, 0.96, snowMask),
            lerp(0.35, 1.0, snowMask),
            1.0
          );
        }
      }

      // Connect apex to first ring
      for (let s = 0; s < segs; s++) {
        const next = (s + 1) % segs;
        indices.push(0, 1 + next, 1 + s);
      }
      // Connect rings
      for (let r = 1; r < rings; r++) {
        const rowA = 1 + (r - 1) * segs;
        const rowB = 1 + r * segs;
        for (let s = 0; s < segs; s++) {
          const next = (s + 1) % segs;
          indices.push(rowA + s, rowA + next, rowB + s);
          indices.push(rowA + next, rowB + next, rowB + s);
        }
      }

      const normals = new Float32Array(positions.length);
      B.VertexData.ComputeNormals(positions, indices, normals);

      const mesh = new B.Mesh(`peak_${peak.id}`, this.scene);
      const vd = new B.VertexData();
      vd.positions = positions;
      vd.indices = indices;
      vd.normals = normals;
      vd.colors = colors;
      vd.applyToMesh(mesh, false);

      mesh.material = this.distantMat;
      mesh.parent = this.distantRoot;
      const baseLocalY = baseElev - this.origin.oy;
      mesh.position.set(peak.x - this.origin.ox, baseLocalY, peak.z - this.origin.oz);
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = false;

      this.distantPeakNodes.push({ peak, mesh, baseLocalY });
    }
  }

  getTileCount() {
    return this.tiles.size;
  }

  clearTileCache() {
    for (const tile of this.tiles.values()) {
      tile.mesh.dispose();
    }
    this.tiles.clear();
  }
}
