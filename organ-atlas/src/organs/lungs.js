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
 * Specimen 02: Lungs & Alveolar Gas Exchange
 * Left zone: Macro trachea, bronchial tree, expandable lungs with cutaway shell, moving dome diaphragm.
 * Right zone: Magnified alveolar cluster wrapped by capillary network showing real-time blue->red O2 uptake & CO2 exhalation.
 */
export function buildLungsSpecimen() {
  const group = new THREE.Group();

  // ---- MACRO ZONE (x = -0.95) ----
  const macroGroup = new THREE.Group();
  macroGroup.position.set(-0.95, 0.0, 0);
  group.add(macroGroup);

  const tracheaMat = createTissueMaterial({
    color: '#d9b5a6',
    accent: '#8c6558',
    roughness: 0.42,
    clearcoat: 0.35,
  });
  const cartilageMat = new THREE.MeshStandardMaterial({
    color: 0xe9dcd1,
    roughness: 0.45,
    metalness: 0.05,
  });
  const lungOuterMat = createTissueMaterial({
    color: '#d47f8c',
    accent: '#7a3542',
    pattern: 'spongy',
    roughness: 0.44,
    clearcoat: 0.42,
    side: THREE.DoubleSide,
  });
  const lungInnerMat = createTissueMaterial({
    color: '#b25867',
    accent: '#632631',
    pattern: 'spongy',
    roughness: 0.5,
    clearcoat: 0.28,
  });
  const diaMat = createTissueMaterial({
    color: '#a84d42',
    accent: '#591e18',
    pattern: 'muscle',
    roughness: 0.42,
    clearcoat: 0.35,
  });

  // Trachea & cartilage C-rings
  const tracheaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.95, 0),
    new THREE.Vector3(0, 1.25, 0),
    new THREE.Vector3(0, 0.78, 0),
  ]);
  const tracheaMesh = new THREE.Mesh(
    createTaperedTubeGeometry(tracheaCurve, { tubularSegments: 24, radialSegments: 14, radiusFn: () => 0.14 }),
    tracheaMat
  );
  tagPart(tracheaMesh, { hotspotId: 'bronchial_tree', role: 'internal' });
  macroGroup.add(tracheaMesh);

  for (let i = 0; i < 9; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 20, Math.PI * 1.55), cartilageMat);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = -Math.PI * 0.25;
    ring.position.y = 0.92 + i * 0.115;
    tagPart(ring, { hotspotId: 'bronchial_tree', role: 'internal' });
    macroGroup.add(ring);
  }

  // Bronchial Tree (branches into left and right lungs)
  const bronchiGroup = new THREE.Group();
  macroGroup.add(bronchiGroup);

  const branchDefs = [
    [[0, 0.82, 0], [-0.42, 0.52, 0.02], [-0.88, 0.22, 0.05]],
    [[0, 0.82, 0], [0.42, 0.54, 0.02], [0.82, 0.26, 0.04]],
    [[-0.52, 0.44, 0.03], [-0.88, 0.68, 0.08], [-1.1, 0.85, 0.05]],
    [[-0.68, 0.34, 0.04], [-1.05, -0.15, 0.06], [-1.18, -0.58, 0.02]],
    [[-0.48, 0.45, 0.02], [-0.62, -0.12, 0.05], [-0.72, -0.55, 0.02]],
    [[0.52, 0.46, 0.02], [0.88, 0.72, 0.06], [1.05, 0.86, 0.04]],
    [[0.65, 0.36, 0.03], [0.95, -0.12, 0.05], [1.06, -0.56, 0.02]],
    [[0.48, 0.46, 0.02], [0.62, -0.1, 0.04], [0.7, -0.48, 0.02]],
  ];

  const bronchiMeshes = [];
  branchDefs.forEach((pts, idx) => {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const r0 = idx < 2 ? 0.105 : 0.062;
    const r1 = idx < 2 ? 0.065 : 0.026;
    const m = new THREE.Mesh(
      createTaperedTubeGeometry(c, {
        tubularSegments: 22,
        radialSegments: 10,
        radiusFn: (u) => THREE.MathUtils.lerp(r0, r1, u),
      }),
      tracheaMat
    );
    tagPart(m, { hotspotId: 'bronchial_tree', role: 'internal' });
    bronchiGroup.add(m);
    bronchiMeshes.push(m);
  });

  // Left & Right Lung Lobes (posterior solid + anterior cutaway shell)
  function createLung(side) {
    const lg = new THREE.Group();
    lg.position.set(side * 0.84, 0.15, 0);

    const deform = (v) => {
      const yn = v.y / 0.82;
      // Cone-shaped apex at top, broader concave base at bottom
      const widthMod = THREE.MathUtils.lerp(1.12, 0.48, (yn + 1) * 0.5);
      v.x *= widthMod * 0.82;
      v.y *= 1.48;
      v.z *= widthMod * 0.78;
      // Cardiac notch on medial side of left lung (+side)
      if (side > 0 && v.x < 0 && v.y < 0.1) {
        v.x += 0.18 * (1 - Math.abs(v.y + 0.3));
      }
      // Concave diaphragmatic base
      if (v.y < -0.95) {
        v.y += Math.max(0, 0.18 - Math.hypot(v.x, v.z) * 0.18);
      }
    };

    const backGeo = createSculptedGeometry(0.82, 32, 26, (v) => {
      deform(v);
      if (v.z > 0.05) v.z = 0.05 - (v.z - 0.05) * 0.25;
    });
    const backMesh = new THREE.Mesh(backGeo, lungInnerMat.clone());
    tagPart(backMesh, { hotspotId: 'lung_parenchyma', role: 'internal' });
    lg.add(backMesh);

    const shellGeo = new THREE.SphereGeometry(0.84, 32, 26, -Math.PI * 0.05, Math.PI * 1.1, 0.08, Math.PI * 0.88);
    const sp = shellGeo.attributes.position;
    const tv = new THREE.Vector3();
    for (let i = 0; i < sp.count; i++) {
      tv.fromBufferAttribute(sp, i);
      deform(tv);
      sp.setXYZ(i, tv.x, tv.y, tv.z);
    }
    shellGeo.computeVertexNormals();
    const frontShell = new THREE.Mesh(shellGeo, lungOuterMat.clone());
    frontShell.position.z = 0.03;
    tagPart(frontShell, { hotspotId: 'lung_parenchyma', role: 'outerShell' });
    lg.add(frontShell);

    macroGroup.add(lg);
    return lg;
  }

  const rightLung = createLung(-1);
  const leftLung = createLung(1);

  // Diaphragm Dome
  const diaGeo = new THREE.SphereGeometry(1.48, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.34);
  const dp = diaGeo.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    dp.setXYZ(i, dp.getX(i) * 1.06, dp.getY(i) * 0.55, dp.getZ(i) * 0.62);
  }
  diaGeo.computeVertexNormals();
  const diaphragm = new THREE.Mesh(diaGeo, diaMat);
  diaphragm.position.set(0, -1.65, 0);
  tagPart(diaphragm, { hotspotId: 'diaphragm', role: 'internal' });
  macroGroup.add(diaphragm);

  // Macro Airflow Particles inside trachea & bronchi
  const airPathL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.98, 0.04),
    new THREE.Vector3(0, 0.85, 0.04),
    new THREE.Vector3(-0.55, 0.42, 0.08),
    new THREE.Vector3(-1.05, -0.22, 0.1),
  ]);
  const airPathR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.98, 0.04),
    new THREE.Vector3(0, 0.85, 0.04),
    new THREE.Vector3(0.55, 0.45, 0.08),
    new THREE.Vector3(0.95, -0.18, 0.1),
  ]);
  const airParticlesL = createParticleFlow(airPathL, { count: 22, radius: 0.042, color: 0x74e5ff, jitter: 0.04 });
  const airParticlesR = createParticleFlow(airPathR, { count: 22, radius: 0.042, color: 0x74e5ff, jitter: 0.04 });
  macroGroup.add(airParticlesL.mesh, airParticlesR.mesh);

  // ---- MICRO INSET ZONE: Alveolar Sac & Capillary Gas Exchange (x = +2.05) ----
  const microPos = new THREE.Vector3(2.05, 0.15, 0);
  const microFrame = createMicroInsetFrame(microPos, 1.38, '#4db6d6');
  group.add(microFrame);

  const connector = createConnectorBeam(new THREE.Vector3(0.18, -0.18, 0.25), new THREE.Vector3(0.75, 0.15, 0.1), '#4db6d6');
  group.add(connector);

  const microGroup = new THREE.Group();
  microGroup.position.copy(microPos);
  group.add(microGroup);

  const alveolusMat = createTissueMaterial({
    color: '#ebb0bc',
    accent: '#ad5e6d',
    pattern: 'spongy',
    roughness: 0.38,
    clearcoat: 0.48,
    opacity: 0.92,
  });

  // Grape-like Alveolar Sac Cluster
  const alveolusCoords = [
    [0, 0.12, 0, 0.42],
    [-0.36, 0.34, 0.1, 0.33],
    [0.36, 0.32, 0.08, 0.34],
    [-0.4, -0.18, 0.12, 0.34],
    [0.38, -0.2, 0.1, 0.32],
    [0.02, -0.38, 0.14, 0.34],
    [0.04, 0.56, 0.06, 0.28],
  ];
  const alveoliCluster = new THREE.Group();
  alveolusCoords.forEach(([x, y, z, r]) => {
    const sac = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 18), alveolusMat);
    sac.position.set(x, y, z);
    tagPart(sac, { hotspotId: 'alveoli_micro', role: 'internal' });
    alveoliCluster.add(sac);
  });
  microGroup.add(alveoliCluster);

  // Capillary Wrapping Loop (transitions from deoxygenated venous blue to oxygenated arterial red)
  const capCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, 0.65, 0.24),
    new THREE.Vector3(-0.62, 0.32, 0.46),
    new THREE.Vector3(-0.18, 0.12, 0.54),
    new THREE.Vector3(0.32, -0.05, 0.52),
    new THREE.Vector3(0.72, -0.32, 0.42),
    new THREE.Vector3(1.02, -0.68, 0.18),
  ]);
  const capMat = new THREE.MeshPhysicalMaterial({
    color: 0x7c8ca8,
    roughness: 0.3,
    transparent: true,
    opacity: 0.38,
    clearcoat: 0.5,
  });
  const capTube = new THREE.Mesh(new THREE.TubeGeometry(capCurve, 48, 0.11, 12, false), capMat);
  tagPart(capTube, { hotspotId: 'alveoli_micro', role: 'internal' });
  microGroup.add(capTube);

  // Capillary RBCs changing smoothly from venous blue to bright arterial crimson!
  const capillaryRBCs = createParticleFlow(capCurve, {
    count: 26,
    radius: 0.062,
    color: 0x4b8df8,
    secondaryColor: 0xff4757,
    jitter: 0.02,
    flattenY: 0.55,
    emissiveIntensity: 1.05,
  });
  microGroup.add(capillaryRBCs.mesh);

  // O2 molecules diffusing from alveolus into capillary, CO2 diffusing opposite
  const o2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, 0.32, 0.25),
    new THREE.Vector3(0.05, 0.15, 0.42),
    new THREE.Vector3(0.18, 0.0, 0.52),
  ]);
  const co2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 0.18, 0.5),
    new THREE.Vector3(-0.18, 0.32, 0.38),
    new THREE.Vector3(-0.08, 0.52, 0.24),
  ]);
  const o2Diffusion = createParticleFlow(o2Curve, { count: 10, radius: 0.036, color: 0x56f0ff, jitter: 0.05 });
  const co2Diffusion = createParticleFlow(co2Curve, { count: 10, radius: 0.036, color: 0xffb347, jitter: 0.05 });
  microGroup.add(o2Diffusion.mesh, co2Diffusion.mesh);

  let breathPhase = 0;

  return {
    group,
    period: 5.0,
    getAnchorPosition(id) {
      if (id === 'diaphragm') return new THREE.Vector3(-0.95, diaphragm.position.y + 0.55, 0.3);
      return null;
    },
    update(simTime, _phase, params, dt) {
      const respRate = params.respRate ?? 14;
      const airwayOpen = params.airwayOpen ?? 1.0;
      const cyclesPerSec = respRate / 60;
      breathPhase = (breathPhase + dt * cyclesPerSec) % 1;

      // Smooth inhalation (0 -> 0.48) and passive exhalation (0.48 -> 1.0)
      const expand = 0.5 - 0.5 * Math.cos(breathPhase * Math.PI * 2);
      const effectiveExpand = expand * THREE.MathUtils.clamp(airwayOpen, 0.45, 1.2);

      // Lungs inflate & deflate
      const sx = 1 + effectiveExpand * 0.16;
      const sy = 1 + effectiveExpand * 0.11;
      const sz = 1 + effectiveExpand * 0.18;
      rightLung.scale.set(sx, sy, sz);
      leftLung.scale.set(sx, sy, sz);

      // Bronchi constriction reflects airway patency!
      const bScale = 0.72 + airwayOpen * 0.28;
      bronchiMeshes.forEach((m, idx) => {
        if (idx >= 2) m.scale.set(bScale, 1, bScale);
      });

      // Diaphragm flattens downward on inhalation
      diaphragm.position.y = -1.55 - effectiveExpand * 0.34;
      diaphragm.scale.set(1, 1 - effectiveExpand * 0.26, 1);

      // Airflow direction flips between inhalation (cyan) and exhalation (warm amber CO2)
      const inhaling = breathPhase < 0.5;
      const airDir = inhaling ? 1 : -1;
      const airColor = inhaling ? 0x6ae8ff : 0xffb05c;
      airParticlesL.mesh.material.emissive.setHex(airColor);
      airParticlesR.mesh.material.emissive.setHex(airColor);
      airParticlesL.update(simTime * (0.4 + cyclesPerSec * 0.9) * airDir, { activeRatio: Math.min(1, airwayOpen) });
      airParticlesR.update(simTime * (0.4 + cyclesPerSec * 0.9) * airDir, { activeRatio: Math.min(1, airwayOpen) });

      // Micro Alveoli pulse subtly with breathing & continuously exchange gases
      alveoliCluster.scale.setScalar(1 + effectiveExpand * 0.12);
      capillaryRBCs.update(simTime * 0.22, { colorTransition: true });
      o2Diffusion.update(simTime * 0.55, { activeRatio: Math.min(1, airwayOpen) });
      co2Diffusion.update(simTime * 0.48, { activeRatio: Math.min(1, airwayOpen) });
    },
  };
}
