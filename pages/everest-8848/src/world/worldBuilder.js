/**
 * 3D World Props, Landmarks, Camps (EBC/C1-C4/Summit), Icefall Maze,
 * Fixed Ropes, Ladders, Multi-Altitude Weather, Sky, Cloud Sea & Avalanche FX.
 * Uses GPU Thin Instances for high object counts (hundreds of tents, seracs, flags)
 * at smooth 60 FPS (Q16-Q20, Q26-Q28, Q40, Q43, Q77).
 */

import { clamp, hash2, lerp, smoothstep } from "../engine/math.js";

export class EverestWorldBuilder {
  constructor(scene, routeQuery, terrain, floatingOrigin) {
    this.scene = scene;
    this.route = routeQuery;
    this.terrain = terrain;
    this.origin = floatingOrigin;

    const B = window.BABYLON;
    this.root = new B.TransformNode("world_props_root", scene);
    this.skyRoot = new B.TransformNode("sky_root", scene);

    this.origin.onShift((dx, dy, dz) => {
      this.root.position.x -= dx;
      this.root.position.y -= dy;
      this.root.position.z -= dz;
    });

    // Public interactive references
    this.guideLineMesh = null;
    this.waypointBeacon = null;
    this.taiwanFlagNode = null;
    this.sensitiveNodes = [];
    this.campInspectZones = [];
    this.avalancheParticles = [];
    this.avalancheState = { active: false, time: 0, originWorld: null };
    this.cloudMeshes = [];
    this.snowParticles = null;

    this._initLightingAndSky();
    this._buildCamps();
    this._buildIcefallAndLadders();
    this._buildFixedRopesAndMarkers();
    this._buildDeathZoneAndSummit();
    this._buildNavigationAids();
    this._buildCloudSeaAndSnow();
  }

  _toRootLocal(wx, wy, wz) {
    return new window.BABYLON.Vector3(
      wx - this.origin.ox - this.root.position.x,
      wy - this.origin.oy - this.root.position.y,
      wz - this.origin.oz - this.root.position.z
    );
  }

  _initLightingAndSky() {
    const B = window.BABYLON;
    this.hemiLight = new B.HemisphericLight("hemiLight", new B.Vector3(0.2, 1, 0.15), this.scene);
    this.hemiLight.intensity = 0.72;
    this.hemiLight.diffuse = new B.Color3(0.92, 0.96, 1.0);
    this.hemiLight.groundColor = new B.Color3(0.32, 0.38, 0.48);

    this.sunLight = new B.DirectionalLight("sunLight", new B.Vector3(-0.5, -0.75, 0.42), this.scene);
    this.sunLight.intensity = 1.15;
    this.sunLight.diffuse = new B.Color3(1.0, 0.96, 0.89);

    // Player Headlamp (activates automatically at night / dusk / ice cave)
    this.headlamp = new B.SpotLight(
      "playerHeadlamp",
      new B.Vector3(0, 1.7, 0),
      new B.Vector3(0, -0.18, 1),
      Math.PI * 0.46,
      8,
      this.scene
    );
    this.headlamp.intensity = 0;
    this.headlamp.range = 85;
    this.headlamp.diffuse = new B.Color3(1.0, 0.97, 0.88);

    // Sun visual disc + Starfield dome
    this.sunDisc = B.MeshBuilder.CreateSphere("sunDisc", { diameter: 380 }, this.scene);
    const sunMat = new B.StandardMaterial("sunDiscMat", this.scene);
    sunMat.emissiveColor = new B.Color3(1.0, 0.94, 0.78);
    sunMat.disableLighting = true;
    this.sunDisc.material = sunMat;
    this.sunDisc.parent = this.skyRoot;
    this.sunDisc.isPickable = false;

    // Starfield (instanced tiny glowing spheres on high-altitude night dome)
    const starProto = B.MeshBuilder.CreateBox("starProto", { size: 12 }, this.scene);
    const starMat = new B.StandardMaterial("starMat", this.scene);
    starMat.emissiveColor = new B.Color3(0.92, 0.96, 1.0);
    starMat.disableLighting = true;
    starProto.material = starMat;
    starProto.parent = this.skyRoot;
    starProto.isPickable = false;
    const starCount = 260;
    const starMatrices = new Float32Array(starCount * 16);
    for (let i = 0; i < starCount; i++) {
      const u = hash2(i * 13, 7);
      const v = hash2(i * 29, 19);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(0.15 + v * 0.85);
      const r = 7500;
      const sx = r * Math.sin(phi) * Math.cos(theta);
      const sy = r * Math.cos(phi);
      const sz = r * Math.sin(phi) * Math.sin(theta);
      const sc = 0.6 + hash2(i, 91) * 1.4;
      const mat = B.Matrix.Compose(new B.Vector3(sc, sc, sc), B.Quaternion.Identity(), new B.Vector3(sx, sy, sz));
      mat.copyToArray(starMatrices, i * 16);
    }
    starProto.thinInstanceSetBuffer("matrix", starMatrices, 16, true);
    this.starMesh = starProto;
    this.starMat = starMat;
  }

  _buildCamps() {
    const B = window.BABYLON;

    // Shared expedition dome tent prototype (thin-instanced across EBC & C1-C4)
    const tentProto = B.MeshBuilder.CreateCylinder(
      "tentProto",
      { diameterTop: 0.7, diameterBottom: 3.1, height: 1.75, tessellation: 6 },
      this.scene
    );
    const tentMat = new B.StandardMaterial("tentMat", this.scene);
    tentMat.specularColor = new B.Color3(0.12, 0.12, 0.12);
    tentProto.material = tentMat;
    tentProto.parent = this.root;
    tentProto.isPickable = false;
    tentProto.hasVertexAlpha = false;

    const tentTransforms = [];
    const tentColors = [];

    const palette = [
      [0.95, 0.76, 0.12, 1], // Expedition Yellow
      [0.92, 0.36, 0.12, 1], // Summit Orange
      [0.16, 0.48, 0.82, 1], // Alpine Blue
      [0.84, 0.18, 0.22, 1], // Rescue Red
      [0.86, 0.88, 0.90, 1], // Mess White
    ];

    const addTentCluster = (campAnchor, count, spreadMin, spreadMax, seedOffset, isTerraced = false) => {
      if (!campAnchor) return;
      for (let i = 0; i < count; i++) {
        const r1 = hash2(i + seedOffset, 17);
        const r2 = hash2(i + seedOffset, 53);
        const r3 = hash2(i + seedOffset, 89);
        const angle = r1 * Math.PI * 2;
        const dist = lerp(spreadMin, spreadMax, Math.sqrt(r2));
        // Keep central walking path clear
        let wx = campAnchor.x + Math.cos(angle) * dist;
        let wz = campAnchor.z + Math.sin(angle) * dist;
        if (Math.abs(wx - campAnchor.x) < 6 && Math.abs(wz - campAnchor.z) < 6) {
          wx += 8;
        }
        const tSample = this.terrain.sampleTerrain(wx, wz);
        let wy = tSample.elev + 0.78;
        if (isTerraced) {
          // Camp 3 carved horizontal ledges on Lhotse Face
          wy = campAnchor.y + (Math.floor(r2 * 5) - 2) * 3.8 + 0.8;
        }
        const scale = 0.78 + r3 * 0.52;
        const pos = this._toRootLocal(wx, wy, wz);
        const rot = B.Quaternion.RotationAxis(B.Axis.Y, r3 * Math.PI * 2);
        const mat = B.Matrix.Compose(new B.Vector3(scale, scale * 0.9, scale * 1.18), rot, pos);
        tentTransforms.push(mat);
        const col = palette[Math.floor(hash2(i + seedOffset, 131) * palette.length)];
        tentColors.push(...col);
      }
    };

    const ebc = this.route.getCampById("EBC");
    const c1 = this.route.getCampById("C1");
    const c2 = this.route.getCampById("C2");
    const c3 = this.route.getCampById("C3");
    const c4 = this.route.getCampById("C4");

    // Peak-season EBC: 220 tents across zones; C1: 35; C2: 65; C3: 24 terraced; C4: 32
    addTentCluster(ebc, 220, 12, 138, 100);
    addTentCluster(c1, 35, 10, 58, 400);
    addTentCluster(c2, 65, 12, 82, 700);
    addTentCluster(c3, 24, 8, 36, 1000, true);
    addTentCluster(c4, 32, 10, 52, 1300);

    const matBuf = new Float32Array(tentTransforms.length * 16);
    tentTransforms.forEach((m, i) => m.copyToArray(matBuf, i * 16));
    tentProto.thinInstanceSetBuffer("matrix", matBuf, 16, true);
    tentProto.thinInstanceSetBuffer("color", new Float32Array(tentColors), 4, true);

    // Special Openable/Inspectable Camp Facility Tents (Q48)
    const facilityDefs = [
      { camp: ebc, dx: -11, dz: 6, label: "你的個人帳篷", icon: "⛺", color: [0.98, 0.78, 0.14], desc: "個人高海拔雙層帳，內備羽絨睡袋、頭燈與備用保暖層。" },
      { camp: ebc, dx: 12, dz: 10, label: "商業隊大餐廳帳", icon: "🍲", color: [0.92, 0.94, 0.97], desc: "備有熱薑茶、高山餐食與氣壓氣象圖的隊伍聚會中心。" },
      { camp: ebc, dx: -16, dz: -9, label: "大本營醫療帳 (Everest ER)", icon: "🏥", color: [0.92, 0.24, 0.24], desc: "喜馬拉雅救援協會醫療站，提供血氧檢測與高山症預防科普。" },
      { camp: ebc, dx: 15, dz: -8, label: "隊伍廚房與補給帳", icon: "🔥", color: [0.95, 0.5, 0.15], desc: "夏爾巴廚師團隊每日融雪炊煮，供應全隊高熱量補給。" },
      { camp: ebc, dx: 6, dz: 19, label: "遠征指揮與通訊帳", icon: "📡", color: [0.22, 0.56, 0.88], desc: "接收衛星氣象預報並協調各營地固定繩與氧氣運補。" },
      { camp: ebc, dx: -9, dz: 18, label: "裝備與冰爪整備帳", icon: "🧗", color: [0.28, 0.72, 0.56], desc: "存放鋁梯、冰爪、上升器、氧氣瓶與高海拔連身服。" },
      { camp: c2, dx: 10, dz: 9, label: "C2 前進基地餐廳帳", icon: "🍲", color: [0.92, 0.94, 0.97], desc: "海拔 6,400 m 的進階基地廚房與最後熱食補給站。" },
      { camp: c2, dx: -11, dz: 7, label: "C2 醫療與氧氣檢整站", icon: "🏥", color: [0.92, 0.24, 0.24], desc: "攻頂前最後一次氧氣調節閥與裝備檢查據點。" },
      { camp: c4, dx: 9, dz: 6, label: "南坳環境教育與清山站", icon: "♻️", color: [0.24, 0.78, 0.48], desc: "呈現清山團隊如何回收廢棄氧氣瓶與破損帳篷（環境教育示範點）。" },
    ];

    facilityDefs.forEach((f, idx) => {
      if (!f.camp) return;
      const wx = f.camp.x + f.dx;
      const wz = f.camp.z + f.dz;
      const wy = this.terrain.sampleTerrain(wx, wz).elev;
      const mesh = B.MeshBuilder.CreateBox(`facility_${idx}`, { width: 4.8, height: 2.5, depth: 6.2 }, this.scene);
      const mat = new B.StandardMaterial(`facMat_${idx}`, this.scene);
      mat.diffuseColor = new B.Color3(...f.color);
      mat.emissiveColor = new B.Color3(f.color[0] * 0.22, f.color[1] * 0.22, f.color[2] * 0.22); // Warm lantern glow at night
      mesh.material = mat;
      mesh.parent = this.root;
      mesh.position = this._toRootLocal(wx, wy + 1.25, wz);
      mesh.isPickable = false;

      this.campInspectZones.push({
        id: `fac_${idx}`,
        x: wx,
        y: wy,
        z: wz,
        radius: 6.5,
        label: f.label,
        icon: f.icon,
        desc: f.desc,
      });
    });

    // EBC Helipad & Rescue Helicopter + Puja Altar + Training Ladder (Q16)
    if (ebc) {
      this._buildEbcDetails(ebc);
    }
    const puja = this.route.getAnchorById("ebc_puja");
    if (puja) {
      this._buildPujaAltar(puja.x, puja.y, puja.z);
    }
    if (c4) {
      this._buildSouthColEnvProps(c4);
    }
  }

  _buildEbcDetails(ebc) {
    const B = window.BABYLON;
    // Helipad
    const hx = ebc.x - 28;
    const hz = ebc.z - 22;
    const hy = this.terrain.sampleTerrain(hx, hz).elev;
    const pad = B.MeshBuilder.CreateCylinder("ebcHelipad", { diameter: 14, height: 0.35, tessellation: 20 }, this.scene);
    const padMat = new B.StandardMaterial("helipadMat", this.scene);
    padMat.diffuseColor = new B.Color3(0.24, 0.25, 0.28);
    pad.material = padMat;
    pad.parent = this.root;
    pad.position = this._toRootLocal(hx, hy + 0.18, hz);

    // Stylized Rescue Helicopter (B3 Ecureuil silhouette)
    const heliRoot = new B.TransformNode("ebcHelicopter", this.scene);
    heliRoot.parent = this.root;
    heliRoot.position = this._toRootLocal(hx, hy + 1.6, hz);
    const body = B.MeshBuilder.CreateSphere("heliBody", { diameterX: 2.3, diameterY: 1.9, diameterZ: 4.8 }, this.scene);
    const bodyMat = new B.StandardMaterial("heliMat", this.scene);
    bodyMat.diffuseColor = new B.Color3(0.88, 0.16, 0.18);
    body.material = bodyMat;
    body.parent = heliRoot;
    const tail = B.MeshBuilder.CreateCylinder("heliTail", { diameterTop: 0.22, diameterBottom: 0.65, height: 5.2 }, this.scene);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -4.2;
    tail.material = bodyMat;
    tail.parent = heliRoot;
    const rotor = B.MeshBuilder.CreateBox("heliRotor", { width: 9.2, height: 0.08, depth: 0.32 }, this.scene);
    rotor.position.y = 1.45;
    rotor.parent = heliRoot;
    this.heliRotor = rotor;

    // EBC Ladder Training Rack
    const tx = ebc.x + 19;
    const tz = ebc.z + 18;
    const ty = this.terrain.sampleTerrain(tx, tz).elev;
    this._createAluminumLadderMesh(
      { x: tx, y: ty + 0.55, z: tz },
      { x: tx + 6.5, y: ty + 0.55, z: tz + 2.0 },
      false,
      "ebc_training_ladder"
    );
  }

  _buildPujaAltar(wx, wy, wz) {
    const B = window.BABYLON;
    const stupa = B.MeshBuilder.CreateCylinder("pujaStupa", { diameterTop: 0.8, diameterBottom: 3.4, height: 3.6, tessellation: 8 }, this.scene);
    const stoneMat = new B.StandardMaterial("pujaStone", this.scene);
    stoneMat.diffuseColor = new B.Color3(0.62, 0.61, 0.59);
    stupa.material = stoneMat;
    stupa.parent = this.root;
    stupa.position = this._toRootLocal(wx + 5.5, wy + 1.8, wz + 2);

    const pole = B.MeshBuilder.CreateCylinder("pujaPole", { diameter: 0.14, height: 8.5 }, this.scene);
    pole.parent = this.root;
    pole.position = this._toRootLocal(wx + 5.5, wy + 5.5, wz + 2);

    // Five-color Tibetan prayer flags radiating from Puja pole
    this._buildPrayerFlagLines(wx + 5.5, wy + 8.5, wz + 2, 14, 6);
  }

  _buildPrayerFlagLines(cx, cy, cz, radius, lineCount) {
    const B = window.BABYLON;
    const flagColors = [
      new B.Color3(0.14, 0.42, 0.86), // Blue (Sky)
      new B.Color3(0.95, 0.96, 0.98), // White (Air)
      new B.Color3(0.88, 0.18, 0.18), // Red (Fire)
      new B.Color3(0.16, 0.68, 0.34), // Green (Water)
      new B.Color3(0.96, 0.78, 0.12), // Yellow (Earth)
    ];

    const flagProto = B.MeshBuilder.CreateBox(`flagProto_${Math.round(cx)}`, { width: 0.45, height: 0.38, depth: 0.03 }, this.scene);
    const fMat = new B.StandardMaterial(`flagMat_${Math.round(cx)}`, this.scene);
    fMat.emissiveColor = new B.Color3(0.08, 0.08, 0.08);
    flagProto.material = fMat;
    flagProto.parent = this.root;
    flagProto.isPickable = false;

    const mats = [];
    const cols = [];
    for (let l = 0; l < lineCount; l++) {
      const ang = (l / lineCount) * Math.PI * 2;
      const steps = 12;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const wx = cx + Math.cos(ang) * radius * t;
        const wz = cz + Math.sin(ang) * radius * t;
        const sag = Math.sin(t * Math.PI) * 1.1;
        const wy = cy - t * 4.5 - sag;
        const pos = this._toRootLocal(wx, wy, wz);
        const rot = B.Quaternion.RotationAxis(B.Axis.Y, ang);
        mats.push(B.Matrix.Compose(new B.Vector3(1, 1, 1), rot, pos));
        const c = flagColors[(s + l) % flagColors.length];
        cols.push(c.r, c.g, c.b, 1);
      }
    }
    const mb = new Float32Array(mats.length * 16);
    mats.forEach((m, i) => m.copyToArray(mb, i * 16));
    flagProto.thinInstanceSetBuffer("matrix", mb, 16, true);
    flagProto.thinInstanceSetBuffer("color", new Float32Array(cols), 4, true);
  }

  _buildSouthColEnvProps(c4) {
    const B = window.BABYLON;
    // Discarded weathered oxygen cylinders for environmental education (Q40)
    const cylProto = B.MeshBuilder.CreateCylinder("oldO2Cyl", { diameter: 0.24, height: 0.85, tessellation: 8 }, this.scene);
    const cylMat = new B.StandardMaterial("oldO2Mat", this.scene);
    cylMat.diffuseColor = new B.Color3(0.84, 0.42, 0.16);
    cylProto.material = cylMat;
    cylProto.parent = this.root;

    const count = 28;
    const matBuf = new Float32Array(count * 16);
    for (let i = 0; i < count; i++) {
      const a = hash2(i, 401) * Math.PI * 2;
      const d = 6 + hash2(i, 409) * 28;
      const wx = c4.x + Math.cos(a) * d;
      const wz = c4.z + Math.sin(a) * d;
      const wy = this.terrain.sampleTerrain(wx, wz).elev + 0.14;
      const rot = B.Quaternion.RotationYawPitchRoll(a, Math.PI * 0.48, hash2(i, 419));
      const m = B.Matrix.Compose(new B.Vector3(1, 1, 1), rot, this._toRootLocal(wx, wy, wz));
      m.copyToArray(matBuf, i * 16);
    }
    cylProto.thinInstanceSetBuffer("matrix", matBuf, 16, true);
  }

  _buildIcefallAndLadders() {
    const B = window.BABYLON;

    // Towering blue-white Seracs along Khumbu Icefall maze (Q17)
    const seracProto = B.MeshBuilder.CreateBox("seracProto", { width: 1, height: 1, depth: 1 }, this.scene);
    const seracMat = new B.StandardMaterial("seracMat", this.scene);
    seracMat.diffuseColor = new B.Color3(0.82, 0.92, 1.0);
    seracMat.specularColor = new B.Color3(0.35, 0.5, 0.65);
    seracMat.specularPower = 36;
    seracProto.material = seracMat;
    seracProto.parent = this.root;
    seracProto.isPickable = false;

    const seracMats = [];
    const seracCols = [];
    const icefallPts = this.route.points.filter((p) => p.segmentId === "icefall");

    icefallPts.forEach((p, idx) => {
      if (idx % 2 !== 0) return;
      for (const side of [-1, 1]) {
        const r1 = hash2(idx * 7 + side, 11);
        const r2 = hash2(idx * 13 + side, 23);
        const r3 = hash2(idx * 19 + side, 37);
        const latOffset = p.action === "squeeze" ? 3.2 : lerp(9, 44, r1);
        const next = icefallPts[Math.min(icefallPts.length - 1, idx + 1)];
        const dx = next.x - p.x || 1;
        const dz = next.z - p.z || 0;
        const len = Math.hypot(dx, dz) || 1;
        const px = p.x + (-dz / len) * side * latOffset;
        const pz = p.z + (dx / len) * side * latOffset;
        const py = this.terrain.sampleTerrain(px, pz).elev;

        const w = lerp(4.5, 16, r2);
        const h = lerp(8, 32, r3);
        const d = lerp(4.5, 15, r1);
        const tiltX = (r1 - 0.5) * 0.25;
        const tiltZ = (r2 - 0.5) * 0.25;
        const rot = B.Quaternion.RotationYawPitchRoll(r3 * Math.PI, tiltX, tiltZ);
        const pos = this._toRootLocal(px, py + h * 0.42, pz);
        seracMats.push(B.Matrix.Compose(new B.Vector3(w, h, d), rot, pos));

        const blueTint = lerp(0.68, 0.94, r2);
        seracCols.push(blueTint * 0.86, blueTint * 0.95, 1.0, 1.0);
      }
    });

    const smBuf = new Float32Array(seracMats.length * 16);
    seracMats.forEach((m, i) => m.copyToArray(smBuf, i * 16));
    seracProto.thinInstanceSetBuffer("matrix", smBuf, 16, true);
    seracProto.thinInstanceSetBuffer("color", new Float32Array(seracCols), 4, true);

    // Blue Ice Cave Archway at icefall_ice_cave (Q17, Q30)
    const cave = this.route.getAnchorById("icefall_ice_cave");
    if (cave) {
      const arch = B.MeshBuilder.CreateTorus("iceCaveArch", { diameter: 6.2, thickness: 2.8, tessellation: 18 }, this.scene);
      const caveMat = new B.StandardMaterial("iceCaveMat", this.scene);
      caveMat.diffuseColor = new B.Color3(0.45, 0.78, 0.96);
      caveMat.emissiveColor = new B.Color3(0.05, 0.14, 0.24);
      arch.material = caveMat;
      arch.parent = this.root;
      arch.position = this._toRootLocal(cave.x, cave.y + 1.4, cave.z);
      arch.scaling = new B.Vector3(1.2, 0.9, 3.6);
      const next = this.route.sampleAtS(cave.s + 15);
      arch.rotation.y = Math.atan2(next.x - cave.x, next.z - cave.z) + Math.PI / 2;
    }

    // Build all Horizontal & Vertical Aluminum Ladders from route metadata (Q8, Q17, Q26, Q27)
    this.route.ladders.forEach((lad, idx) => {
      this._createAluminumLadderMesh(lad.start, lad.end, lad.type === "ladder_v", `route_ladder_${idx}`);
    });
  }

  _createAluminumLadderMesh(startPt, endPt, isVertical, name) {
    const B = window.BABYLON;
    const dx = endPt.x - startPt.x;
    const dy = endPt.y - startPt.y;
    const dz = endPt.z - startPt.z;
    const totalLen = Math.hypot(dx, dy, dz);
    if (totalLen < 1) return;

    const ladderNode = new B.TransformNode(name, this.scene);
    ladderNode.parent = this.root;
    const midX = (startPt.x + endPt.x) * 0.5;
    const midY = (startPt.y + endPt.y) * 0.5 + (isVertical ? 0 : 0.12);
    const midZ = (startPt.z + endPt.z) * 0.5;
    ladderNode.position = this._toRootLocal(midX, midY, midZ);

    // Orient local +Z along start -> end
    const yaw = Math.atan2(dx, dz);
    const horiz = Math.hypot(dx, dz) || 0.001;
    const pitch = -Math.atan2(dy, horiz);
    ladderNode.rotation = new B.Vector3(pitch, yaw, 0);

    const aluMat = new B.StandardMaterial(`${name}_mat`, this.scene);
    aluMat.diffuseColor = new B.Color3(0.84, 0.87, 0.92);
    aluMat.specularColor = new B.Color3(0.95, 0.98, 1.0);
    aluMat.emissiveColor = new B.Color3(0.08, 0.1, 0.14);

    const width = 0.68;
    for (const side of [-1, 1]) {
      const rail = B.MeshBuilder.CreateBox(`${name}_rail_${side}`, { width: 0.07, height: 0.1, depth: totalLen }, this.scene);
      rail.position.x = side * width * 0.5;
      rail.material = aluMat;
      rail.parent = ladderNode;
    }

    const rungStep = 0.42;
    const rungCount = Math.max(4, Math.floor(totalLen / rungStep));
    for (let i = 0; i <= rungCount; i++) {
      const z = -totalLen * 0.5 + (i / rungCount) * totalLen;
      const rung = B.MeshBuilder.CreateBox(`${name}_rung_${i}`, { width: width, height: 0.045, depth: 0.055 }, this.scene);
      rung.position.z = z;
      rung.material = aluMat;
      rung.parent = ladderNode;
    }

    // Subtle bridge plank collision visual guide on horizontal ladders
    if (!isVertical) {
      const ropeRailMat = new B.StandardMaterial(`${name}_handrope`, this.scene);
      ropeRailMat.diffuseColor = new B.Color3(0.95, 0.35, 0.14);
      ropeRailMat.emissiveColor = new B.Color3(0.25, 0.08, 0.02);
      for (const side of [-1, 1]) {
        const hrope = B.MeshBuilder.CreateBox(`${name}_hr_${side}`, { width: 0.035, height: 0.035, depth: totalLen }, this.scene);
        hrope.position.set(side * 0.62, 1.05, 0);
        hrope.material = ropeRailMat;
        hrope.parent = ladderNode;
      }
    }
  }

  _buildFixedRopesAndMarkers() {
    const B = window.BABYLON;
    const pts = this.route.points;

    // Continuous visible fixed ropes along all fixedRope segments (Q8, Q28)
    let ropeChain = [];
    const flushRope = (idx) => {
      if (ropeChain.length >= 2) {
        const line = B.MeshBuilder.CreateLines(`fixed_rope_${idx}`, { points: ropeChain }, this.scene);
        line.color = new B.Color3(0.98, 0.46, 0.14);
        line.parent = this.root;
        line.isPickable = false;
      }
      ropeChain = [];
    };

    // Route bamboo marker wands with red/orange flags every ~45m (Q8)
    const wandProto = B.MeshBuilder.CreateCylinder("wandProto", { diameter: 0.08, height: 2.4, tessellation: 6 }, this.scene);
    const wandMat = new B.StandardMaterial("wandMat", this.scene);
    wandMat.diffuseColor = new B.Color3(0.95, 0.25, 0.15);
    wandMat.emissiveColor = new B.Color3(0.32, 0.08, 0.04);
    wandProto.material = wandMat;
    wandProto.parent = this.root;
    wandProto.isPickable = false;
    const wandMats = [];

    let lastWandS = -999;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.fixedRope) {
        ropeChain.push(this._toRootLocal(p.x, p.y + 0.92, p.z));
      } else {
        flushRope(i);
      }

      if (p.s - lastWandS >= 42) {
        lastWandS = p.s;
        const pos = this._toRootLocal(p.x + 1.4, p.y + 1.1, p.z);
        wandMats.push(B.Matrix.Translation(pos.x, pos.y, pos.z));
      }
    }
    flushRope(pts.length);

    if (wandMats.length > 0) {
      const buf = new Float32Array(wandMats.length * 16);
      wandMats.forEach((m, i) => m.copyToArray(buf, i * 16));
      wandProto.thinInstanceSetBuffer("matrix", buf, 16, true);
    }
  }

  _buildDeathZoneAndSummit() {
    const B = window.BABYLON;
    const summit = this.route.getCampById("SUMMIT");
    if (summit) {
      // Summit prayer flag pole & 8,848.86m commemorative cairn (Q20)
      const pole = B.MeshBuilder.CreateCylinder("summitPole", { diameter: 0.12, height: 3.6 }, this.scene);
      const poleMat = new B.StandardMaterial("summitPoleMat", this.scene);
      poleMat.diffuseColor = new B.Color3(0.88, 0.89, 0.92);
      pole.material = poleMat;
      pole.parent = this.root;
      pole.position = this._toRootLocal(summit.x, summit.y + 1.8, summit.z);

      this._buildPrayerFlagLines(summit.x, summit.y + 3.2, summit.z, 6.5, 5);

      // Optional Taiwan Flag (🇹🇼) on summit (toggleable in Summit Photo/Certificate options, Q65)
      const twRoot = new B.TransformNode("taiwanFlagNode", this.scene);
      twRoot.parent = this.root;
      twRoot.position = this._toRootLocal(summit.x + 1.6, summit.y, summit.z + 0.8);
      const twPole = B.MeshBuilder.CreateCylinder("twPole", { diameter: 0.06, height: 2.6 }, this.scene);
      twPole.position.y = 1.3;
      twPole.parent = twRoot;

      const flagTex = new B.DynamicTexture("twFlagTex", { width: 256, height: 170 }, this.scene, false);
      const fctx = flagTex.getContext();
      fctx.fillStyle = "#FE0000";
      fctx.fillRect(0, 0, 256, 170);
      fctx.fillStyle = "#000095";
      fctx.fillRect(0, 0, 128, 85);
      // 12-ray White Sun emblem
      fctx.save();
      fctx.translate(64, 42.5);
      fctx.fillStyle = "#FFFFFF";
      for (let i = 0; i < 12; i++) {
        fctx.save();
        fctx.rotate((i * Math.PI) / 6);
        fctx.beginPath();
        fctx.moveTo(0, -28);
        fctx.lineTo(5.5, -14);
        fctx.lineTo(-5.5, -14);
        fctx.closePath();
        fctx.fill();
        fctx.restore();
      }
      fctx.fillStyle = "#000095";
      fctx.beginPath();
      fctx.arc(0, 0, 16, 0, Math.PI * 2);
      fctx.fill();
      fctx.fillStyle = "#FFFFFF";
      fctx.beginPath();
      fctx.arc(0, 0, 13.5, 0, Math.PI * 2);
      fctx.fill();
      fctx.restore();
      flagTex.update();

      const flagPlane = B.MeshBuilder.CreatePlane("twFlagPlane", { width: 1.4, height: 0.94, sideOrientation: B.Mesh.DOUBLESIDE }, this.scene);
      const flagMat = new B.StandardMaterial("twFlagMat", this.scene);
      flagMat.diffuseTexture = flagTex;
      flagMat.emissiveColor = new B.Color3(0.25, 0.25, 0.25);
      flagPlane.material = flagMat;
      flagPlane.position.set(0.72, 2.08, 0);
      flagPlane.parent = twRoot;

      twRoot.setEnabled(false); // Player can toggle Taiwan flag option on summit!
      this.taiwanFlagNode = twRoot;
    }

    // Non-graphic Death Zone Memorial Markers (Q35: toggleable sensitive memorial scene)
    const dzAnchors = ["balcony", "south_summit"].map((id) => this.route.getAnchorById(id)).filter(Boolean);
    dzAnchors.forEach((a, idx) => {
      const memorial = new B.TransformNode(`memorial_${idx}`, this.scene);
      memorial.parent = this.root;
      memorial.position = this._toRootLocal(a.x - 4.2, a.y, a.z + 2.5);
      const cairn = B.MeshBuilder.CreateCylinder(`cairn_${idx}`, { diameterTop: 0.5, diameterBottom: 1.4, height: 1.2, tessellation: 6 }, this.scene);
      const cMat = new B.StandardMaterial(`cairnMat_${idx}`, this.scene);
      cMat.diffuseColor = new B.Color3(0.45, 0.48, 0.54);
      cairn.material = cMat;
      cairn.position.y = 0.6;
      cairn.parent = memorial;

      const ribbon = B.MeshBuilder.CreateBox(`ribbon_${idx}`, { width: 0.14, height: 0.9, depth: 0.04 }, this.scene);
      const rMat = new B.StandardMaterial(`ribbonMat_${idx}`, this.scene);
      rMat.diffuseColor = new B.Color3(0.95, 0.78, 0.2);
      rMat.emissiveColor = new B.Color3(0.28, 0.2, 0.04);
      ribbon.material = rMat;
      ribbon.position.set(0, 1.45, 0);
      ribbon.parent = memorial;

      this.sensitiveNodes.push(memorial);
    });
  }

  _buildNavigationAids() {
    const B = window.BABYLON;
    // Toggleable ground guidance line along the full continuous route (Q62)
    const linePts = this.route.points.map((p) => this._toRootLocal(p.x, p.y + 0.35, p.z));
    this.guideLineMesh = B.MeshBuilder.CreateLines("groundGuideLine", { points: linePts }, this.scene);
    this.guideLineMesh.color = new B.Color3(0.2, 0.88, 1.0);
    this.guideLineMesh.alpha = 0.85;
    this.guideLineMesh.parent = this.root;
    this.guideLineMesh.isPickable = false;

    // Glowing floating waypoint marker beacon (Q62)
    this.waypointBeacon = B.MeshBuilder.CreateCylinder("waypointBeacon", { diameterTop: 0.2, diameterBottom: 1.6, height: 22, tessellation: 10 }, this.scene);
    const bMat = new B.StandardMaterial("beaconMat", this.scene);
    bMat.emissiveColor = new B.Color3(0.25, 0.92, 1.0);
    bMat.alpha = 0.35;
    bMat.disableLighting = true;
    this.waypointBeacon.material = bMat;
    this.waypointBeacon.parent = this.root;
    this.waypointBeacon.isPickable = false;
  }

  _buildCloudSeaAndSnow() {
    const B = window.BABYLON;
    // Layered Cloud Sea around 6,550 - 6,900 m that players climb THROUGH on Lhotse Face & look down upon! (Q14)
    const cloudMat = new B.StandardMaterial("cloudSeaMat", this.scene);
    cloudMat.diffuseColor = new B.Color3(0.95, 0.97, 1.0);
    cloudMat.emissiveColor = new B.Color3(0.22, 0.25, 0.32);
    cloudMat.alpha = 0.42;
    cloudMat.backFaceCulling = false;

    const cwm = this.route.getCampById("C2") || { x: -1600, y: 6400, z: -1500 };
    for (let i = 0; i < 36; i++) {
      const ang = hash2(i, 701) * Math.PI * 2;
      const dist = 300 + hash2(i, 709) * 5200;
      const size = 900 + hash2(i, 719) * 2400;
      const elev = 6560 + hash2(i, 727) * 340;
      const disc = B.MeshBuilder.CreateDisc(`cloud_${i}`, { radius: size, tessellation: 12 }, this.scene);
      disc.rotation.x = Math.PI / 2;
      disc.material = cloudMat;
      disc.parent = this.root;
      disc.position = this._toRootLocal(cwm.x + Math.cos(ang) * dist, elev, cwm.z + Math.sin(ang) * dist);
      disc.isPickable = false;
      this.cloudMeshes.push(disc);
    }
    this.cloudMat = cloudMat;

    // Snowfall particles (lightweight pool attached around player camera)
    const snowTex = new B.DynamicTexture("snowFlakeTex", 32, this.scene, false);
    const sctx = snowTex.getContext();
    const grad = sctx.createRadialGradient(16, 16, 2, 16, 16, 15);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 32, 32);
    snowTex.update();

    const ps = new B.ParticleSystem("snowPS", 450, this.scene);
    ps.particleTexture = snowTex;
    ps.emitter = new B.Vector3(0, 12, 0);
    ps.minEmitBox = new B.Vector3(-24, 6, -24);
    ps.maxEmitBox = new B.Vector3(24, 18, 24);
    ps.color1 = new B.Color4(1, 1, 1, 0.85);
    ps.color2 = new B.Color4(0.88, 0.94, 1, 0.75);
    ps.minSize = 0.08;
    ps.maxSize = 0.22;
    ps.minLifeTime = 2.0;
    ps.maxLifeTime = 4.2;
    ps.emitRate = 0;
    ps.gravity = new B.Vector3(-2.4, -3.5, 0.8);
    ps.start();
    this.snowParticles = ps;
  }

  /**
   * Trigger the scripted distant non-lethal West Shoulder avalanche (Q43, Q44).
   */
  triggerAvalanche(playerWorldPos) {
    if (this.avalancheState.active) return;
    const B = window.BABYLON;
    // Place plume dramatically ~160m north-west on the West Shoulder flank (safe distance!)
    const ox = playerWorldPos.x - 135;
    const oy = playerWorldPos.y + 95;
    const oz = playerWorldPos.z + 115;

    this.avalancheState = { active: true, time: 0, originWorld: { x: ox, y: oy, z: oz } };

    // Clean previous particles if any
    this.avalancheParticles.forEach((m) => m.mesh.dispose());
    this.avalancheParticles = [];

    const plumeMat = new B.StandardMaterial("avalanchePlumeMat", this.scene);
    plumeMat.diffuseColor = new B.Color3(0.92, 0.96, 1.0);
    plumeMat.emissiveColor = new B.Color3(0.25, 0.3, 0.38);
    plumeMat.alpha = 0.78;

    for (let i = 0; i < 24; i++) {
      const puff = B.MeshBuilder.CreateSphere(`avPuff_${i}`, { diameter: 14 + hash2(i, 99) * 20, segments: 6 }, this.scene);
      puff.material = plumeMat;
      puff.parent = this.root;
      puff.position = this._toRootLocal(
        ox + (hash2(i, 12) - 0.5) * 45,
        oy + (hash2(i, 34) - 0.5) * 25,
        oz + (hash2(i, 56) - 0.5) * 35
      );
      this.avalancheParticles.push({
        mesh: puff,
        vx: 9 + hash2(i, 71) * 12,
        vy: -11 - hash2(i, 73) * 9,
        vz: -8 - hash2(i, 79) * 9,
      });
    }
    this.avalancheMat = plumeMat;
  }

  setNavigationOptions({ showGroundLine, showWaypoint, showTaiwanFlag, showSensitive }) {
    if (this.guideLineMesh) this.guideLineMesh.isVisible = Boolean(showGroundLine);
    if (this.waypointBeacon) this.waypointBeacon.isVisible = Boolean(showWaypoint);
    if (this.taiwanFlagNode) this.taiwanFlagNode.setEnabled(Boolean(showTaiwanFlag));
    this.sensitiveNodes.forEach((n) => n.setEnabled(Boolean(showSensitive)));
  }

  updateWaypoint(targetWorldPos) {
    if (!this.waypointBeacon || !targetWorldPos) return;
    this.waypointBeacon.position = this._toRootLocal(targetWorldPos.x, targetWorldPos.y + 11, targetWorldPos.z);
  }

  /**
   * Update dynamic day/night sky, altitude-blended weather, cloud sea & avalanche FX.
   */
  updateEnvironment(dt, simHour, weather, playerWorldPos, playerYaw, cameraLocalPos) {
    const B = window.BABYLON;

    // Keep sky dome centered on camera
    this.skyRoot.position.copyFrom(cameraLocalPos);
    if (this.heliRotor) this.heliRotor.rotation.y += dt * 0.4;

    // Sun angle from simulated hour (0..24; sunrise ~5:30, noon 12:00, sunset ~18:30)
    const sunAngle = ((simHour - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    const sunZ = 0.25;

    this.sunLight.direction.set(-sunX, -Math.max(0.08, sunY), -sunZ).normalize();
    this.sunDisc.position.set(sunX * 6500, sunY * 6500, sunZ * 6500);
    this.sunDisc.isVisible = sunY > -0.15;

    // Day/dawn/night sky & light palette
    const daylight = smoothstep(-0.18, 0.22, sunY);
    const dawnGlow = Math.exp(-Math.pow((sunY - 0.04) * 5.5, 2));
    const altDarkening = clamp((playerWorldPos.y - 5364) / 3500, 0, 1);

    // High altitude sky is deeper cobalt blue!
    const daySky = new B.Color3(
      lerp(0.36, 0.14, altDarkening),
      lerp(0.58, 0.34, altDarkening),
      lerp(0.86, 0.68, altDarkening)
    );
    const nightSky = new B.Color3(0.025, 0.04, 0.09);
    const dawnSky = new B.Color3(0.92, 0.46, 0.28);

    let skyR = lerp(nightSky.r, daySky.r, daylight);
    let skyG = lerp(nightSky.g, daySky.g, daylight);
    let skyB = lerp(nightSky.b, daySky.b, daylight);
    skyR = lerp(skyR, dawnSky.r, dawnGlow * 0.55);
    skyG = lerp(skyG, dawnSky.g, dawnGlow * 0.45);
    skyB = lerp(skyB, dawnSky.b, dawnGlow * 0.25);

    // Weather modulation (Q42: clear, cloudy, snow, fog)
    let fogDensity = 0.000045;
    let snowRate = 0;
    if (weather === "cloudy") {
      skyR = lerp(skyR, 0.52 * Math.max(0.18, daylight), 0.4);
      skyG = lerp(skyG, 0.58 * Math.max(0.2, daylight), 0.4);
      skyB = lerp(skyB, 0.66 * Math.max(0.25, daylight), 0.4);
      fogDensity = 0.00018;
    } else if (weather === "snow") {
      skyR = lerp(skyR, 0.62 * Math.max(0.2, daylight), 0.55);
      skyG = lerp(skyG, 0.68 * Math.max(0.22, daylight), 0.55);
      skyB = lerp(skyB, 0.76 * Math.max(0.26, daylight), 0.55);
      fogDensity = 0.00055;
      snowRate = 190;
    } else if (weather === "fog") {
      skyR = lerp(skyR, 0.72 * Math.max(0.22, daylight), 0.75);
      skyG = lerp(skyG, 0.76 * Math.max(0.24, daylight), 0.75);
      skyB = lerp(skyB, 0.82 * Math.max(0.28, daylight), 0.75);
      fogDensity = 0.0032;
    }

    // Extra fog when physically climbing right through the 6,560-6,900m cloud deck! (Q14)
    const inCloudLayer = 1 - Math.min(1, Math.abs(playerWorldPos.y - 6730) / 170);
    if (inCloudLayer > 0.05) {
      fogDensity = Math.max(fogDensity, 0.0024 * inCloudLayer);
    }

    this.scene.clearColor.set(skyR, skyG, skyB, 1);
    this.scene.fogColor.set(skyR, skyG, skyB);
    this.scene.fogDensity = fogDensity;

    // Star visibility at night
    this.starMesh.isVisible = daylight < 0.45 && weather !== "fog";
    if (this.starMesh.isVisible) {
      this.starMat.alpha = clamp((0.45 - daylight) * 2.2, 0, 0.95);
    }

    // Light intensities
    this.sunLight.intensity = lerp(0.12, 1.35, daylight) * (weather === "fog" ? 0.55 : weather === "snow" ? 0.7 : 1);
    this.sunLight.diffuse.set(
      lerp(0.65, 1.0, daylight) + dawnGlow * 0.15,
      lerp(0.72, 0.94, daylight) - dawnGlow * 0.12,
      lerp(0.95, 0.88, daylight) - dawnGlow * 0.25
    );
    this.hemiLight.intensity = lerp(0.24, 0.78, daylight);

    // Cloud sea color
    if (this.cloudMat) {
      const cLum = lerp(0.16, 0.95, daylight);
      this.cloudMat.diffuseColor.set(cLum + dawnGlow * 0.18, cLum * 0.98, cLum * 1.02);
      this.cloudMat.emissiveColor.set(cLum * 0.25 + dawnGlow * 0.14, cLum * 0.25, cLum * 0.3);
    }

    // Headlamp auto-on at night
    const isNight = daylight < 0.32;
    this.headlamp.intensity = isNight ? 2.4 : 0;
    if (isNight) {
      const localP = this.origin.toLocal(playerWorldPos.x, playerWorldPos.y + 1.65, playerWorldPos.z);
      this.headlamp.position.copyFrom(localP);
      this.headlamp.direction.set(Math.sin(playerYaw), -0.2, Math.cos(playerYaw)).normalize();
    }

    // Snowfall particles follow player
    if (this.snowParticles) {
      this.snowParticles.emitRate = snowRate;
      const localP = this.origin.toLocal(playerWorldPos.x, playerWorldPos.y, playerWorldPos.z);
      this.snowParticles.emitter.copyFrom(localP);
    }

    // Avalanche plume motion
    if (this.avalancheState.active) {
      this.avalancheState.time += dt;
      for (const p of this.avalancheParticles) {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const grow = 1 + dt * 0.32;
        p.mesh.scaling.scaleInPlace(grow);
      }
      if (this.avalancheMat) {
        this.avalancheMat.alpha = clamp(1 - this.avalancheState.time / 9.5, 0, 0.78);
      }
      if (this.avalancheState.time >= 9.5) {
        this.avalancheState.active = false;
        this.avalancheParticles.forEach((m) => m.mesh.dispose());
        this.avalancheParticles = [];
      }
    }
  }
}
