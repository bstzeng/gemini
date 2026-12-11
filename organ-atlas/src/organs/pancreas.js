import * as THREE from 'three';
import {
  createTissueMaterial,
  createSculptedGeometry,
  createTaperedTubeGeometry,
  createParticleFlow,
  createMicroInsetFrame,
  createConnectorBeam,
  tagPart,
} from '../engine/GeoHelpers.js';

/**
 * Specimen 07: Pancreatic Islet of Langerhans & Insulin-GLUT4 Signaling
 * Left zone: Lobulated anatomical pancreas with cutaway parenchyma exposing the main pancreatic duct & scattered glowing islets.
 * Right inset: Magnified endocrine signaling loop — Islet beta cells releasing golden insulin molecules into capillary ->
 *   binding target cell insulin receptors -> dynamically opening GLUT4 channels to draw blood glucose particles into the cell.
 */
export function buildPancreasSpecimen() {
  const group = new THREE.Group();

  // ---- MACRO ZONE: Pancreas (x = -1.35) ----
  const macroGroup = new THREE.Group();
  macroGroup.position.set(-1.35, 0.05, 0);
  group.add(macroGroup);

  const lobuleMat = createTissueMaterial({
    color: '#d9b168',
    accent: '#8f692a',
    pattern: 'spongy',
    roughness: 0.44,
    clearcoat: 0.4,
    side: THREE.DoubleSide,
  });
  const ductMat = createTissueMaterial({
    color: '#efe7cf',
    accent: '#afa282',
    roughness: 0.35,
    clearcoat: 0.5,
  });

  // Tapered organic pancreas body curve (head on viewer's left -> body -> tail pointing up-right)
  const pancCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, -0.58, 0.02),
    new THREE.Vector3(-0.55, -0.18, 0.04),
    new THREE.Vector3(0.05, 0.12, 0.02),
    new THREE.Vector3(0.68, 0.42, -0.02),
    new THREE.Vector3(1.18, 0.62, -0.06),
  ]);

  // Posterior lobulated pancreas base (always visible)
  const pancBack = new THREE.Mesh(
    createTaperedTubeGeometry(pancCurve, {
      tubularSegments: 44,
      radialSegments: 16,
      radiusFn: (u) => {
        const base = THREE.MathUtils.lerp(0.56, 0.18, u);
        return base * (1 + Math.sin(u * 28) * 0.06);
      },
    }),
    lobuleMat
  );
  pancBack.scale.set(1, 1, 0.58);
  pancBack.position.z = -0.1;
  tagPart(pancBack, { hotspotId: 'pancreas_body', role: 'internal' });
  macroGroup.add(pancBack);

  // Anterior lobulated outer shell (toggled by view mode)
  const pancFront = new THREE.Mesh(
    createTaperedTubeGeometry(pancCurve, {
      tubularSegments: 44,
      radialSegments: 16,
      radiusFn: (u) => THREE.MathUtils.lerp(0.58, 0.2, u) * (1 + Math.sin(u * 28) * 0.06),
    }),
    lobuleMat.clone()
  );
  pancFront.scale.set(1, 1, 0.55);
  pancFront.position.z = 0.08;
  tagPart(pancFront, { hotspotId: 'pancreas_body', role: 'outerShell' });
  macroGroup.add(pancFront);

  // Main Pancreatic Duct (Wirsung) exposed cleanly in cutaway
  const ductMesh = new THREE.Mesh(
    createTaperedTubeGeometry(pancCurve, {
      tubularSegments: 36,
      radialSegments: 10,
      radiusFn: (u) => THREE.MathUtils.lerp(0.085, 0.032, u),
    }),
    ductMat
  );
  ductMesh.position.z = 0.12;
  tagPart(ductMesh, { hotspotId: 'pancreas_body', role: 'internal' });
  macroGroup.add(ductMesh);

  // Glowing golden Islets of Langerhans scattered across pancreatic body & tail
  const isletGlows = [];
  const isletMat = new THREE.MeshStandardMaterial({
    color: 0xffe28a,
    emissive: 0xe6a82e,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  [0.2, 0.36, 0.5, 0.65, 0.78, 0.88].forEach((u, idx) => {
    const p = pancCurve.getPointAt(u);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.075 + (idx % 2) * 0.02, 14, 12), isletMat.clone());
    orb.position.set(p.x, p.y + (idx % 2 ? 0.16 : -0.14), 0.16);
    tagPart(orb, { hotspotId: 'pancreas_body', role: 'internal' });
    macroGroup.add(orb);
    isletGlows.push(orb);
  });

  // ---- MICRO INSET ZONE: Islet Beta Cells -> Capillary -> Target Cell Receptors & GLUT4 (x = +1.95) ----
  const microPos = new THREE.Vector3(1.95, 0.05, 0);
  group.add(createMicroInsetFrame(microPos, 1.46, '#d4a259'));
  group.add(createConnectorBeam(new THREE.Vector3(-0.35, 0.52, 0.16), new THREE.Vector3(0.55, 0.25, 0.05), '#d4a259'));

  const microGroup = new THREE.Group();
  microGroup.position.copy(microPos);
  group.add(microGroup);

  // Top cluster: Islet of Langerhans Beta Cells
  const betaMat = createTissueMaterial({
    color: '#e8b354',
    accent: '#966218',
    roughness: 0.34,
    clearcoat: 0.52,
    emissive: '#85530e',
    emissiveIntensity: 0.25,
  });
  const betaGroup = new THREE.Group();
  betaGroup.position.set(-0.22, 0.78, 0.05);
  [
    [0, 0, 0, 0.28],
    [-0.28, -0.06, 0.05, 0.22],
    [0.28, -0.04, 0.04, 0.23],
    [-0.12, 0.22, -0.04, 0.2],
    [0.18, 0.2, -0.03, 0.21],
  ].forEach(([x, y, z, r]) => {
    const cell = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), betaMat);
    cell.position.set(x, y, z);
    tagPart(cell, { hotspotId: 'beta_cells', role: 'internal' });
    betaGroup.add(cell);
  });
  microGroup.add(betaGroup);

  // Middle horizontal Capillary carrying blood glucose & secreted insulin
  const vesselCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.25, 0.12, 0.06),
    new THREE.Vector3(-0.4, 0.14, 0.1),
    new THREE.Vector3(0.45, 0.1, 0.1),
    new THREE.Vector3(1.25, 0.12, 0.06),
  ]);
  const vesselTube = new THREE.Mesh(
    createTaperedTubeGeometry(vesselCurve, { tubularSegments: 36, radialSegments: 14, radiusFn: () => 0.19 }),
    new THREE.MeshPhysicalMaterial({
      color: 0xc23e4a,
      roughness: 0.26,
      transparent: true,
      opacity: 0.34,
      clearcoat: 0.55,
    })
  );
  microGroup.add(vesselTube);

  // Bottom Target Cell Membrane (Muscle / Fat Cell)
  const targetCellGeo = createSculptedGeometry(0.95, 32, 22, (v) => {
    v.x *= 1.18;
    v.y *= 0.55;
    v.z *= 0.62;
    if (v.y > 0.16) v.y = 0.16 + (v.y - 0.16) * 0.2;
  });
  const targetCell = new THREE.Mesh(
    targetCellGeo,
    createTissueMaterial({ color: '#4c708a', accent: '#233b4d', roughness: 0.38, clearcoat: 0.45 })
  );
  targetCell.position.set(0.05, -0.78, 0.04);
  tagPart(targetCell, { hotspotId: 'insulin_receptor', role: 'internal' });
  microGroup.add(targetCell);

  // Y-shaped Insulin Receptors mounted on top of Target Cell
  const receptorGroup = new THREE.Group();
  const recMat = new THREE.MeshStandardMaterial({
    color: 0x62d4cf,
    emissive: 0x2a8f8a,
    emissiveIntensity: 0.35,
    roughness: 0.28,
  });
  const receptors = [];
  [-0.52, -0.05].forEach((rx) => {
    const rg = new THREE.Group();
    rg.position.set(rx, -0.45, 0.12);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.22, 10), recMat.clone());
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.14, 8), recMat.clone());
    armL.position.set(-0.05, 0.12, 0);
    armL.rotation.z = 0.55;
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.14, 8), recMat.clone());
    armR.position.set(0.05, 0.12, 0);
    armR.rotation.z = -0.55;
    rg.add(stem, armL, armR);
    tagPart(rg, { hotspotId: 'insulin_receptor', role: 'internal' });
    receptorGroup.add(rg);
    receptors.push(rg);
  });
  microGroup.add(receptorGroup);

  // GLUT4 Glucose Transporter Channels (dynamically expand & glow when insulin sensitivity is high!)
  const glutMat = new THREE.MeshStandardMaterial({
    color: 0x52c7a2,
    emissive: 0x2fa880,
    emissiveIntensity: 0.4,
    roughness: 0.25,
  });
  const glutChannels = [];
  [0.38, 0.72].forEach((gx) => {
    const ch = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.038, 10, 20), glutMat.clone());
    ch.position.set(gx, -0.46, 0.14);
    ch.rotation.x = Math.PI * 0.42;
    tagPart(ch, { hotspotId: 'glut4_channel', role: 'internal' });
    microGroup.add(ch);
    glutChannels.push(ch);
  });

  // Particle Streams:
  // 1. Blood Glucose (bright white-cyan hexose molecules in capillary)
  const bloodGlucose = createParticleFlow(vesselCurve, {
    count: 34,
    radius: 0.042,
    color: 0xb0f0ff,
    jitter: 0.1,
    emissiveIntensity: 1.1,
  });
  microGroup.add(bloodGlucose.mesh);

  // 2. Insulin secreted from Beta cells -> capillary -> receptors (golden-amber keys)
  const insulinPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.58, 0.12),
    new THREE.Vector3(-0.24, 0.16, 0.14),
    new THREE.Vector3(-0.28, -0.32, 0.14),
  ]);
  const insulinFlow = createParticleFlow(insulinPath, {
    count: 18,
    radius: 0.044,
    color: 0xffc845,
    jitter: 0.12,
    emissiveIntensity: 1.35,
  });
  microGroup.add(insulinFlow.mesh);

  // 3. Glucose Uptake drawn from capillary through GLUT4 channels into target cell!
  const uptakePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, 0.12, 0.14),
    new THREE.Vector3(0.54, -0.32, 0.16),
    new THREE.Vector3(0.45, -0.82, 0.12),
  ]);
  const glucoseUptake = createParticleFlow(uptakePath, {
    count: 20,
    radius: 0.04,
    color: 0x72ffd2,
    jitter: 0.12,
    emissiveIntensity: 1.2,
  });
  microGroup.add(glucoseUptake.mesh);

  return {
    group,
    period: 6.0,
    update(simTime, _phase, params) {
      const glucose = params.glucose ?? 145;
      const sens = params.sensitivity ?? 1.0;

      // Normalize glucose level 70..240 -> 0..1
      const gNorm = THREE.MathUtils.clamp((glucose - 70) / 170, 0.15, 1.0);
      const insulinLevel = THREE.MathUtils.clamp(gNorm * (1.25 - sens * 0.25), 0.15, 1.0);
      const uptakeEff = THREE.MathUtils.clamp(gNorm * sens, 0.12, 1.0);

      // Macro islets glow brighter under elevated blood glucose
      isletGlows.forEach((orb, idx) => {
        const pulse = 0.7 + 0.45 * Math.sin(simTime * 3.2 + idx);
        orb.material.emissiveIntensity = (0.4 + gNorm * 1.4) * pulse;
      });

      betaGroup.scale.setScalar(1 + Math.sin(simTime * 3.5) * 0.03 * gNorm);

      // Receptors flash brightly if sensitive, dim if insulin resistant
      receptors.forEach((rg) => {
        rg.traverse((m) => {
          if (m.isMesh) m.material.emissiveIntensity = 0.15 + sens * 1.15 * (0.6 + 0.4 * Math.sin(simTime * 4));
        });
      });

      // GLUT4 channels visibly dilate wide when insulin signaling works vs pinch shut under resistance!
      glutChannels.forEach((ch) => {
        const openScale = 0.55 + uptakeEff * 0.75;
        ch.scale.set(openScale, openScale, 1);
        ch.material.emissiveIntensity = 0.15 + uptakeEff * 1.25;
      });

      bloodGlucose.update(simTime * 0.22, { activeRatio: 0.3 + gNorm * 0.7 });
      insulinFlow.update(simTime * (0.25 + insulinLevel * 0.35), { activeRatio: insulinLevel });
      glucoseUptake.update(simTime * (0.2 + uptakeEff * 0.45), { activeRatio: uptakeEff });
    },
  };
}
