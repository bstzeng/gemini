/**
 * 500-NPC Expedition Population & 12-Person Commercial Team (Q51, Q52, Q53, Q54, Q55)
 * - Exact logical population: 500 unique-ID NPCs:
 *   * 200 at EBC
 *   * 150 at High Camps (C1: 35, C2: 60, C3: 30, C4: 25)
 *   * 150 active along the route (including the 11 player companions -> 12-person team!)
 * - State machine: working, moving, climbing, talking, resting, photo, waiting, descending.
 * - Hierarchical LOD:
 *   * Near articulated climber pool (up to 16 nearest NPCs with limb stride & suits)
 *   * Distant GPU ThinInstance silhouettes + glowing night headlamp "光龍" beacons!
 * - Zero player blocking / zero forced queuing (Q54).
 */

import { clamp, hash2, lerp } from "../engine/math.js";

export const TEAM_ROSTER = [
  { id: "npc_team_leader", name: "達瓦·夏爾巴 (Dawa)", role: "隊長", color: [0.96, 0.76, 0.12], offsetS: 6.5, lateral: 0.4 },
  { id: "npc_team_g1", name: "丹增 (Tenzing)", role: "攀登嚮導", color: [0.94, 0.42, 0.12], offsetS: 3.8, lateral: -0.9 },
  { id: "npc_team_g2", name: "帕桑 (Pasang)", role: "攀登嚮導", color: [0.94, 0.42, 0.12], offsetS: -3.2, lateral: 1.0 },
  { id: "npc_team_g3", name: "明瑪 (Mingma)", role: "攀登嚮導", color: [0.94, 0.42, 0.12], offsetS: -7.0, lateral: -0.7 },
  { id: "npc_team_g4", name: "拉克帕 (Lakpa)", role: "壓隊嚮導", color: [0.94, 0.42, 0.12], offsetS: -14.5, lateral: 0.3 },
  { id: "npc_team_c1", name: "林志明（台北）", role: "隊友", color: [0.18, 0.56, 0.88], offsetS: 2.2, lateral: 1.2 },
  { id: "npc_team_c2", name: "陳雅婷（高雄）", role: "隊友", color: [0.85, 0.24, 0.42], offsetS: -2.0, lateral: -1.1 },
  { id: "npc_team_c3", name: "Kenji（東京）", role: "隊友", color: [0.22, 0.74, 0.52], offsetS: -4.8, lateral: 0.8 },
  { id: "npc_team_c4", name: "Emma（倫敦）", role: "隊友", color: [0.64, 0.34, 0.86], offsetS: -6.2, lateral: -1.2 },
  { id: "npc_team_c5", name: "Lukas（蘇黎世）", role: "隊友", color: [0.88, 0.2, 0.2], offsetS: -9.5, lateral: 0.9 },
  { id: "npc_team_c6", name: "Priya（加德滿都）", role: "隊友", color: [0.16, 0.68, 0.78], offsetS: -11.8, lateral: -0.8 },
];

const NPC_STATES = ["working", "moving", "climbing", "talking", "resting", "photo", "waiting", "descending"];

export class NpcManager {
  constructor(scene, routeQuery, terrain, floatingOrigin) {
    this.scene = scene;
    this.route = routeQuery;
    this.terrain = terrain;
    this.origin = floatingOrigin;

    const B = window.BABYLON;
    this.root = new B.TransformNode("npc_root", scene);
    this.origin.onShift((dx, dy, dz) => {
      this.root.position.x -= dx;
      this.root.position.y -= dy;
      this.root.position.z -= dz;
    });

    this.npcs = [];
    this.nearPool = [];
    this._initLogicalPopulation();
    this._initRenderBuffers();
  }

  _initLogicalPopulation() {
    const ebc = this.route.getCampById("EBC");
    const c1 = this.route.getCampById("C1");
    const c2 = this.route.getCampById("C2");
    const c3 = this.route.getCampById("C3");
    const c4 = this.route.getCampById("C4");

    // 1. Add the 11 Commercial Expedition Companions (counted in the 500 total, Q52)
    TEAM_ROSTER.forEach((member, idx) => {
      this.npcs.push({
        id: member.id,
        name: member.name,
        role: member.role,
        isTeam: true,
        zone: "route",
        s: clamp(member.offsetS, 0, this.route.totalLength),
        offsetS: member.offsetS,
        lateral: member.lateral,
        x: ebc.x + member.lateral * 2,
        y: ebc.y,
        z: ebc.z + member.offsetS,
        yaw: 0,
        speed: 1.0,
        dir: 1,
        state: idx === 0 ? "moving" : "waiting",
        color: member.color,
        phase: idx * 0.7,
      });
    });

    // Helper to spawn stationary/patrolling camp NPCs
    const spawnCampNpcs = (camp, zoneName, count, radiusMin, radiusMax, seedBase) => {
      for (let i = 0; i < count; i++) {
        const a = hash2(i + seedBase, 17) * Math.PI * 2;
        const r = lerp(radiusMin, radiusMax, Math.sqrt(hash2(i + seedBase, 31)));
        const wx = camp.x + Math.cos(a) * r;
        const wz = camp.z + Math.sin(a) * r;
        const wy = this.terrain.sampleTerrain(wx, wz).elev;
        const stPick = ["working", "talking", "resting", "photo", "waiting"][Math.floor(hash2(i + seedBase, 47) * 5)];
        const palette = [
          [0.92, 0.22, 0.22],
          [0.95, 0.74, 0.14],
          [0.18, 0.52, 0.86],
          [0.92, 0.44, 0.14],
          [0.24, 0.72, 0.48],
        ];
        this.npcs.push({
          id: `npc_${zoneName}_${i}`,
          name: `${zoneName.toUpperCase()} 隊員 #${i + 1}`,
          role: zoneName === "c4" && i < 6 ? "清山隊員" : "登山隊員",
          isTeam: false,
          zone: zoneName,
          s: camp.s,
          x: wx,
          y: wy,
          z: wz,
          homeX: wx,
          homeZ: wz,
          yaw: hash2(i + seedBase, 61) * Math.PI * 2,
          speed: 0.45 + hash2(i + seedBase, 73) * 0.35,
          dir: 1,
          state: stPick,
          color: palette[i % palette.length],
          phase: hash2(i + seedBase, 83) * Math.PI * 2,
        });
      }
    };

    // Exact initial distribution (Q51): EBC 200, C1 35, C2 60, C3 30, C4 25 (=150 High Camps), Route 139 (+11 team = 150) => Total = 500!
    spawnCampNpcs(ebc, "ebc", 200, 8, 128, 1000);
    spawnCampNpcs(c1, "c1", 35, 7, 52, 2000);
    spawnCampNpcs(c2, "c2", 60, 8, 76, 3000);
    spawnCampNpcs(c3, "c3", 30, 6, 34, 4000);
    spawnCampNpcs(c4, "c4", 25, 7, 46, 5000);

    // 139 other route climbers distributed along EBC -> Summit (forming the famous "光龍" headlamp snake on summit push!)
    const routeCount = 500 - this.npcs.length;
    for (let i = 0; i < routeCount; i++) {
      // Bias extra climbers onto the summit push & ridge (last 18% of route) for authentic headlamp ribbon!
      const isSummitLine = i < 55;
      const frac = isSummitLine
        ? lerp(0.82, 0.995, i / 55)
        : hash2(i + 6000, 19);
      const s = frac * this.route.totalLength;
      const pt = this.route.sampleAtS(s);
      const side = (hash2(i + 6000, 37) - 0.5) * 3.8;
      // Keep clear of player center line so NPCs never block! (Q54)
      const lateral = Math.abs(side) < 1.1 ? (side >= 0 ? 1.5 : -1.5) : side;
      const descending = hash2(i + 6000, 59) > 0.72;
      const palette = [
        [0.92, 0.2, 0.2],
        [0.96, 0.78, 0.14],
        [0.2, 0.56, 0.9],
        [0.94, 0.45, 0.12],
      ];
      this.npcs.push({
        id: `npc_route_${i}`,
        name: `國際隊登山客 #${i + 1}`,
        role: descending ? "下山隊員" : "攀登隊員",
        isTeam: false,
        zone: "route",
        s,
        lateral,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        yaw: pt.yaw,
        speed: 0.72 + hash2(i + 6000, 79) * 0.42,
        dir: descending ? -1 : 1,
        state: descending ? "descending" : pt.action === "ice_climb" || pt.action === "ladder_v" ? "climbing" : "moving",
        color: palette[i % palette.length],
        phase: hash2(i + 6000, 97) * Math.PI * 2,
      });
    }
  }

  _initRenderBuffers() {
    const B = window.BABYLON;

    // 1. GPU ThinInstance Silhouettes for all 500 NPCs
    this.bodyProto = B.MeshBuilder.CreateCylinder("npcBodyProto", { diameterTop: 0.44, diameterBottom: 0.56, height: 1.72, tessellation: 6 }, this.scene);
    const bodyMat = new B.StandardMaterial("npcBodyMat", this.scene);
    bodyMat.specularColor = new B.Color3(0.1, 0.1, 0.1);
    this.bodyProto.material = bodyMat;
    this.bodyProto.parent = this.root;
    this.bodyProto.isPickable = false;

    // 2. GPU ThinInstance Headlamp Glow Spheres (creates night "光龍" ribbon!)
    this.lampProto = B.MeshBuilder.CreateSphere("npcLampProto", { diameter: 0.46, segments: 5 }, this.scene);
    const lampMat = new B.StandardMaterial("npcLampMat", this.scene);
    lampMat.emissiveColor = new B.Color3(1.0, 0.96, 0.78);
    lampMat.disableLighting = true;
    this.lampProto.material = lampMat;
    this.lampProto.parent = this.root;
    this.lampProto.isPickable = false;

    this.bodyMatrices = new Float32Array(this.npcs.length * 16);
    this.bodyColors = new Float32Array(this.npcs.length * 4);
    this.lampMatrices = new Float32Array(this.npcs.length * 16);

    for (let i = 0; i < this.npcs.length; i++) {
      const c = this.npcs[i].color;
      this.bodyColors[i * 4] = c[0];
      this.bodyColors[i * 4 + 1] = c[1];
      this.bodyColors[i * 4 + 2] = c[2];
      this.bodyColors[i * 4 + 3] = 1.0;
    }
    this.bodyProto.thinInstanceSetBuffer("color", this.bodyColors, 4, true);

    // 3. Detailed Near-LOD Articulated Climber Pool (16 meshes for closest teammates/climbers)
    for (let i = 0; i < 16; i++) {
      const node = new B.TransformNode(`nearNpc_${i}`, this.scene);
      node.parent = this.root;

      const mat = new B.StandardMaterial(`nearNpcMat_${i}`, this.scene);
      const torso = B.MeshBuilder.CreateBox(`nTorso_${i}`, { width: 0.46, height: 0.62, depth: 0.28 }, this.scene);
      torso.position.y = 1.14;
      torso.material = mat;
      torso.parent = node;

      const head = B.MeshBuilder.CreateSphere(`nHead_${i}`, { diameter: 0.29 }, this.scene);
      head.position.y = 1.62;
      const hMat = new B.StandardMaterial(`nHeadMat_${i}`, this.scene);
      hMat.diffuseColor = new B.Color3(0.92, 0.78, 0.16);
      head.material = hMat;
      head.parent = node;

      const legL = B.MeshBuilder.CreateBox(`nLegL_${i}`, { width: 0.16, height: 0.8, depth: 0.18 }, this.scene);
      legL.position.set(-0.12, 0.4, 0);
      legL.parent = node;
      const legR = B.MeshBuilder.CreateBox(`nLegR_${i}`, { width: 0.16, height: 0.8, depth: 0.18 }, this.scene);
      legR.position.set(0.12, 0.4, 0);
      legR.parent = node;

      const pack = B.MeshBuilder.CreateBox(`nPack_${i}`, { width: 0.34, height: 0.48, depth: 0.2 }, this.scene);
      pack.position.set(0, 1.18, -0.22);
      pack.parent = node;

      node.getChildMeshes().forEach((m) => (m.isPickable = false));
      node.setEnabled(false);
      this.nearPool.push({ node, mat, legL, legR });
    }
  }

  getPopulationStats() {
    let ebc = 0,
      high = 0,
      route = 0;
    for (const n of this.npcs) {
      if (n.zone === "ebc") ebc++;
      else if (n.zone === "route") route++;
      else high++;
    }
    return { total: this.npcs.length, ebc, highCamps: high, route };
  }

  update(realDt, simDt, simHour, playerWorldPos, playerS, playerDir) {
    const B = window.BABYLON;
    const isNight = simHour < 6.0 || simHour > 18.2;
    const hiddenMat = B.Matrix.Scaling(0, 0, 0);
    const rootOffX = this.origin.ox + this.root.position.x;
    const rootOffY = this.origin.oy + this.root.position.y;
    const rootOffZ = this.origin.oz + this.root.position.z;

    const nearCandidates = [];

    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      n.phase += realDt * 3.5;

      if (n.isTeam) {
        // 11 companions follow player's expedition progress & direction seamlessly without duplicating across zones! (Q52)
        const desiredS = clamp(playerS + n.offsetS * playerDir, 0, this.route.totalLength);
        n.s = lerp(n.s, desiredS, Math.min(1, realDt * 2.5));
        const pt = this.route.sampleAtS(n.s);
        const perpX = -pt.tz;
        const perpZ = pt.tx;
        n.x = pt.x + perpX * n.lateral;
        n.z = pt.z + perpZ * n.lateral;
        n.y = pt.y;
        n.yaw = playerDir >= 0 ? pt.yaw : pt.yaw + Math.PI;
        n.state = Math.abs(desiredS - n.s) > 0.4 ? (pt.action === "ice_climb" ? "climbing" : playerDir < 0 ? "descending" : "moving") : "waiting";
      } else if (n.zone === "route") {
        // Other route climbers steadily move along South Col route (looping cleanly)
        n.s += n.dir * n.speed * Math.min(simDt, 4.0) * 0.45;
        if (n.s > this.route.totalLength - 8) n.dir = -1;
        if (n.s < 80) n.dir = 1;
        const pt = this.route.sampleAtS(n.s);
        n.x = pt.x - pt.tz * n.lateral;
        n.z = pt.z + pt.tx * n.lateral;
        n.y = pt.y;
        n.yaw = n.dir >= 0 ? pt.yaw : pt.yaw + Math.PI;
        n.state = n.dir < 0 ? "descending" : pt.action === "ice_climb" ? "climbing" : "moving";
      } else {
        // Camp NPCs gently bustle near their home tents (working, talking, resting, photo)
        if (n.state === "working" || n.state === "moving") {
          const wander = Math.sin(n.phase * 0.18 + i) * 2.4;
          n.x = n.homeX + Math.cos(n.yaw) * wander;
          n.z = n.homeZ + Math.sin(n.yaw) * wander;
        }
      }

      const distSq =
        (n.x - playerWorldPos.x) * (n.x - playerWorldPos.x) +
        (n.y - playerWorldPos.y) * (n.y - playerWorldPos.y) +
        (n.z - playerWorldPos.z) * (n.z - playerWorldPos.z);

      if (distSq < 85 * 85) {
        nearCandidates.push({ idx: i, npc: n, distSq });
      }

      const lx = n.x - rootOffX;
      const ly = n.y - rootOffY;
      const lz = n.z - rootOffZ;

      // Render distant silhouettes within 1800 m; headlamps visible up to 4200 m at night!
      if (distSq < 1800 * 1800) {
        const mat = B.Matrix.Translation(lx, ly + 0.86, lz);
        mat.copyToArray(this.bodyMatrices, i * 16);
      } else {
        hiddenMat.copyToArray(this.bodyMatrices, i * 16);
      }

      if (isNight && distSq < 4200 * 4200 && (n.zone === "route" || distSq < 900 * 900)) {
        const lampScale = clamp(1 + Math.sqrt(distSq) / 220, 1, 5.5);
        const lMat = B.Matrix.Compose(
          new B.Vector3(lampScale, lampScale, lampScale),
          B.Quaternion.Identity(),
          new B.Vector3(lx, ly + 1.66, lz)
        );
        lMat.copyToArray(this.lampMatrices, i * 16);
      } else {
        hiddenMat.copyToArray(this.lampMatrices, i * 16);
      }
    }

    // Assign closest 16 NPCs to articulated detailed climber pool & hide their coarse cylinder
    nearCandidates.sort((a, b) => a.distSq - b.distSq);
    const activeNear = Math.min(this.nearPool.length, nearCandidates.length);
    for (let k = 0; k < this.nearPool.length; k++) {
      const slot = this.nearPool[k];
      if (k < activeNear) {
        const { idx, npc } = nearCandidates[k];
        slot.node.setEnabled(true);
        slot.node.position.set(npc.x - rootOffX, npc.y - rootOffY, npc.z - rootOffZ);
        slot.node.rotation.y = npc.yaw;
        slot.mat.diffuseColor.set(npc.color[0], npc.color[1], npc.color[2]);
        const swing = npc.state === "moving" || npc.state === "climbing" || npc.state === "descending" ? Math.sin(npc.phase * 2.1) * 0.4 : 0;
        slot.legL.rotation.x = swing;
        slot.legR.rotation.x = -swing;
        hiddenMat.copyToArray(this.bodyMatrices, idx * 16);
      } else {
        slot.node.setEnabled(false);
      }
    }

    this.bodyProto.thinInstanceSetBuffer("matrix", this.bodyMatrices, 16, false);
    this.lampProto.thinInstanceSetBuffer("matrix", this.lampMatrices, 16, false);
  }
}
