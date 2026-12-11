import * as THREE from 'three';
import {
  createTissueMaterial,
  createSculptedGeometry,
  tagPart,
} from '../engine/GeoHelpers.js';

/**
 * Specimen 08: Innate Phagocytosis & Adaptive Antibody Neutralization
 * Left: Amoeboid Macrophage with animated undulating membrane pseudopodia & glowing internal phagolysosomes.
 * Center: Enveloped viruses studded with crimson spike glycoproteins getting neutralized & pulled into macrophage engulfment pocket.
 * Right: Plasma B-Cell actively secreting swarms of 3D Y-shaped IgG antibodies that fly out and lock onto virus spikes.
 */
export function buildImmuneSpecimen() {
  const group = new THREE.Group();

  // ---- 1. MACROPHAGE WITH DYNAMIC PSEUDOPODIA (x = -1.35) ----
  const macGroup = new THREE.Group();
  macGroup.position.set(-1.35, 0.0, 0);
  group.add(macGroup);

  const macMat = createTissueMaterial({
    color: '#3c9684',
    accent: '#184a40',
    pattern: 'spongy',
    roughness: 0.34,
    clearcoat: 0.62,
    sheenColor: '#9efae0',
    side: THREE.DoubleSide,
  });

  // Posterior half of macrophage body (with engulfment notch on right +x)
  const macGeo = new THREE.SphereGeometry(1.08, 36, 28);
  const baseMacPos = macGeo.attributes.position.array.slice();
  const macBody = new THREE.Mesh(macGeo, macMat);
  tagPart(macBody, { hotspotId: 'macrophage', role: 'internal' });
  macGroup.add(macBody);

  // Translucent outer membrane shell layer for viewMode control
  const macShell = new THREE.Mesh(
    new THREE.SphereGeometry(1.14, 30, 24, -Math.PI * 0.05, Math.PI * 1.1),
    createTissueMaterial({
      color: '#52b8a3',
      accent: '#246658',
      roughness: 0.25,
      clearcoat: 0.7,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
  );
  tagPart(macShell, { hotspotId: 'macrophage', role: 'outerShell' });
  macGroup.add(macShell);

  // Two animated pincer pseudopodia reaching toward incoming virus on the right (+x)
  const pseudoGeo = createSculptedGeometry(0.32, 20, 16, (v) => {
    v.x *= 2.4;
    v.y *= 0.75;
    v.z *= 0.85;
  });
  const upperPseudo = new THREE.Mesh(pseudoGeo, macMat);
  upperPseudo.position.set(0.85, 0.45, 0.05);
  const lowerPseudo = new THREE.Mesh(pseudoGeo, macMat);
  lowerPseudo.position.set(0.85, -0.42, 0.05);
  tagPart(upperPseudo, { hotspotId: 'macrophage', role: 'internal' });
  tagPart(lowerPseudo, { hotspotId: 'macrophage', role: 'internal' });
  macGroup.add(upperPseudo, lowerPseudo);

  // Internal Kidney-shaped Nucleus & Glowing Enzymatic Lysosomes
  const macNucleus = new THREE.Mesh(
    createSculptedGeometry(0.42, 20, 16, (v) => { v.x *= 0.8; v.y *= 1.25; v.z *= 0.65; }),
    createTissueMaterial({ color: '#2b5876', accent: '#12293b', roughness: 0.35 })
  );
  macNucleus.position.set(-0.35, 0.1, 0.14);
  tagPart(macNucleus, { hotspotId: 'macrophage', role: 'internal' });
  macGroup.add(macNucleus);

  const lysosomes = [];
  const lysoMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffa62b,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  [
    [0.12, -0.35, 0.24],
    [0.28, 0.22, 0.22],
    [-0.08, -0.52, 0.18],
    [0.35, -0.15, 0.25],
  ].forEach(([x, y, z]) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), lysoMat.clone());
    l.position.set(x, y, z);
    l.userData.home = new THREE.Vector3(x, y, z);
    tagPart(l, { hotspotId: 'lysosome', role: 'internal' });
    macGroup.add(l);
    lysosomes.push(l);
  });

  // ---- 2. ENVELOPED VIRUSES WITH SPIKE GLYCOPROTEINS ----
  const virusBodyMat = createTissueMaterial({
    color: '#c9384a',
    accent: '#63111c',
    roughness: 0.36,
    clearcoat: 0.45,
  });
  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0xff6b6b,
    emissive: 0xb01e2e,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  function createVirusMesh(scale = 1) {
    const vg = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 2), virusBodyMat);
    vg.add(core);

    // 18 radial club-shaped spike proteins
    const spikeDirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
      [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0],
      [0.7, 0, 0.7], [-0.7, 0, 0.7], [0.7, 0, -0.7], [-0.7, 0, -0.7],
      [0, 0.7, 0.7], [0, -0.7, 0.7], [0, 0.7, -0.7], [0, -0.7, -0.7],
    ];
    spikeDirs.forEach((d) => {
      const dir = new THREE.Vector3(...d).normalize();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.14, 6), spikeMat);
      stem.position.copy(dir).multiplyScalar(0.31);
      stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), spikeMat);
      cap.position.copy(dir).multiplyScalar(0.38);
      vg.add(stem, cap);
    });

    vg.scale.setScalar(scale);
    tagPart(vg, { hotspotId: 'pathogen_virus', role: 'internal' });
    return vg;
  }

  const viruses = [];
  for (let i = 0; i < 5; i++) {
    const v = createVirusMesh(i === 0 ? 1.05 : 0.76);
    v.userData = {
      idx: i,
      phaseOff: i * 0.2,
      yBase: (i - 2) * 0.42,
      zBase: ((i % 3) - 1) * 0.35,
    };
    group.add(v);
    viruses.push(v);
  }

  // ---- 3. PLASMA B-CELL & 3D Y-SHAPED IgG ANTIBODIES (x = +1.95) ----
  const bCellGroup = new THREE.Group();
  bCellGroup.position.set(1.95, 0.1, 0);
  group.add(bCellGroup);

  const bCellMat = createTissueMaterial({
    color: '#467ab8',
    accent: '#1b385e',
    pattern: 'tissue',
    roughness: 0.32,
    clearcoat: 0.58,
    sheenColor: '#a8d5ff',
  });
  const bCellBody = new THREE.Mesh(new THREE.SphereGeometry(0.76, 30, 24), bCellMat);
  tagPart(bCellBody, { hotspotId: 'b_cell_antibody', role: 'internal' });
  bCellGroup.add(bCellBody);

  // Subtle concentric endoplasmic reticulum glow rings inside B-cell (active antibody factory)
  const erRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.035, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0x8bd3ff, transparent: true, opacity: 0.55 })
  );
  erRing.position.z = 0.4;
  bCellGroup.add(erRing);

  // Helper to build a crisp 3D Y-shaped IgG Antibody
  const abMat = new THREE.MeshStandardMaterial({
    color: 0x72ffd2,
    emissive: 0x35c99c,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.1,
  });
  function createYAntibody() {
    const yg = new THREE.Group();
    const fcStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 8), abMat);
    fcStem.position.y = -0.09;
    const fabL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), abMat);
    fabL.position.set(-0.06, 0.06, 0);
    fabL.rotation.z = 0.65;
    const fabR = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), abMat);
    fabR.position.set(0.06, 0.06, 0);
    fabR.rotation.z = -0.65;
    yg.add(fcStem, fabL, fabR);
    tagPart(yg, { hotspotId: 'b_cell_antibody', role: 'internal' });
    return yg;
  }

  const antibodies = [];
  for (let i = 0; i < 18; i++) {
    const ab = createYAntibody();
    ab.userData = {
      phaseOff: i / 18,
      targetVirus: i % viruses.length,
      arcY: (Math.sin(i * 2.1)) * 0.85,
      arcZ: (Math.cos(i * 1.7)) * 0.55,
      dockAngle: (i / 18) * Math.PI * 2,
    };
    group.add(ab);
    antibodies.push(ab);
  }

  return {
    group,
    period: 6.5,
    update(simTime, _phase, params) {
      const load = params.pathogenLoad ?? 0.95;
      const abBurst = params.antibodyBurst ?? 1.1;

      // 1. Macrophage gentle amoeboid breathing deformation
      const posAttr = macGeo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = baseMacPos[i * 3];
        const by = baseMacPos[i * 3 + 1];
        const bz = baseMacPos[i * 3 + 2];
        const wave = 1 + 0.055 * Math.sin(bx * 3.5 + simTime * 2.4) * Math.cos(by * 3.2 - simTime * 1.8);
        // Carve anterior cutaway subtly so lysosomes & engulfed target are readable
        let nx = bx * wave;
        let ny = by * wave;
        let nz = bz * wave;
        if (nx > 0.45 && Math.abs(ny) < 0.55) {
          nx -= 0.28; // Phagocytic cup indentation
        }
        if (nz > 0.25) nz = 0.25;
        posAttr.setXYZ(i, nx, ny, nz);
      }
      posAttr.needsUpdate = true;
      macGeo.computeVertexNormals();

      // Pincer pseudopodia close rhythmically around engulfed hero virus
      const bite = 0.5 + 0.5 * Math.sin(simTime * 1.9);
      upperPseudo.rotation.z = -0.15 - bite * 0.36;
      lowerPseudo.rotation.z = 0.15 + bite * 0.36;

      // Lysosomes orbit and pulse toward the phagocytic cup to digest engulfed pathogen
      lysosomes.forEach((l, idx) => {
        const home = l.userData.home;
        l.position.set(
          home.x + Math.sin(simTime * 2.1 + idx) * 0.14 + bite * 0.12,
          home.y + Math.cos(simTime * 1.8 + idx * 1.3) * 0.1,
          home.z
        );
        l.material.emissiveIntensity = 0.75 + bite * 1.15;
      });

      // 2. Viruses drift from center-right into macrophage engulfment zone & get broken down
      const activeViruses = Math.max(2, Math.min(5, Math.round(load * 3.5)));
      viruses.forEach((v, idx) => {
        if (idx >= activeViruses) {
          v.visible = false;
          return;
        }
        v.visible = true;
        const cycle = (simTime * 0.18 * (0.7 + load * 0.35) + v.userData.phaseOff) % 1;
        // x moves from +0.75 -> -0.95 (engulfed inside macrophage)
        const vx = THREE.MathUtils.lerp(0.75, -0.98, cycle);
        const vy = v.userData.yBase * (1 - cycle * 0.75) + Math.sin(simTime * 2.2 + idx) * 0.12;
        const vz = v.userData.zBase * (1 - cycle * 0.6);
        v.position.set(vx, vy, vz);
        v.rotation.set(simTime * 0.6 + idx, simTime * 0.9, 0);

        // Shrink & dissolve inside phagolysosome at end of cycle
        const baseScale = idx === 0 ? 1.05 : 0.76;
        const dissolve = cycle > 0.8 ? 1 - (cycle - 0.8) * 4.5 : 1;
        v.scale.setScalar(Math.max(0.05, baseScale * dissolve));
      });

      // 3. B-cell pulses while launching swarms of Y-shaped IgG antibodies that lock onto active viruses
      bCellBody.scale.setScalar(1 + Math.sin(simTime * 3.4) * 0.04 * abBurst);
      erRing.rotation.z = simTime * 0.8;

      const activeAbCount = Math.round(THREE.MathUtils.clamp(abBurst / 1.8, 0.25, 1.0) * antibodies.length);
      antibodies.forEach((ab, idx) => {
        if (idx >= activeAbCount) {
          ab.visible = false;
          return;
        }
        ab.visible = true;
        const target = viruses[ab.userData.targetVirus % activeViruses];
        const t = (simTime * 0.34 * (0.65 + abBurst * 0.35) + ab.userData.phaseOff) % 1;

        const startX = 1.45;
        const startY = 0.1 + ab.userData.arcY * 0.25;
        const startZ = 0.1;

        // Fly in smooth arc from B-cell and dock onto virus surface!
        const dockDist = 0.36;
        const endX = target.position.x + Math.cos(ab.userData.dockAngle) * dockDist;
        const endY = target.position.y + Math.sin(ab.userData.dockAngle) * dockDist;
        const endZ = target.position.z + 0.15;

        const flyT = Math.min(1, t * 1.45);
        const eased = 1 - Math.pow(1 - flyT, 2.2);

        ab.position.set(
          THREE.MathUtils.lerp(startX, endX, eased),
          THREE.MathUtils.lerp(startY, endY, eased) + Math.sin(eased * Math.PI) * ab.userData.arcY * 0.4,
          THREE.MathUtils.lerp(startZ, endZ, eased) + Math.sin(eased * Math.PI) * ab.userData.arcZ * 0.3
        );

        // Orient Y-arms (Fab) pointing toward the virus center
        const lookVec = target.position.clone().sub(ab.position);
        if (lookVec.lengthSq() > 0.0001) {
          ab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lookVec.normalize());
        }
      });
    },
  };
}
