import * as THREE from 'three';
import {
  createTissueMaterial,
  createSculptedGeometry,
  createTaperedTubeGeometry,
  createParticleFlow,
  tagPart,
} from '../engine/GeoHelpers.js';

/**
 * Specimen 01: Human Heart & Cardiac Cycle
 * Features sculpted 4-chamber myocardium with cutaway anterior wall,
 * animated aortic arch & pulmonary trunk, bicuspid/tricuspid/semilunar valve leaflets,
 * glowing SA->AV->Purkinje electrical conduction impulse, and dual arterial/venous RBC flows.
 */
export function buildHeartSpecimen() {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  // Materials
  const myoMat = createTissueMaterial({
    color: '#9e2634',
    accent: '#480d16',
    pattern: 'muscle',
    roughness: 0.34,
    clearcoat: 0.6,
    bumpScale: 0.04,
    sheenColor: '#ff9ea8',
  });
  const shellMat = createTissueMaterial({
    color: '#b02e3d',
    accent: '#56121b',
    pattern: 'muscle',
    roughness: 0.32,
    clearcoat: 0.65,
    bumpScale: 0.045,
    side: THREE.DoubleSide,
  });
  const innerChamberMat = createTissueMaterial({
    color: '#6b1422',
    accent: '#30070e',
    pattern: 'tissue',
    roughness: 0.42,
    clearcoat: 0.45,
    side: THREE.DoubleSide,
  });
  const aortaMat = createTissueMaterial({
    color: '#c93842',
    accent: '#6a151c',
    roughness: 0.3,
    clearcoat: 0.62,
  });
  const veinMat = createTissueMaterial({
    color: '#345d96',
    accent: '#1a3052',
    roughness: 0.34,
    clearcoat: 0.55,
  });
  const valveMat = createTissueMaterial({
    color: '#e6d3c5',
    accent: '#b59482',
    roughness: 0.45,
    clearcoat: 0.3,
    side: THREE.DoubleSide,
  });

  // Posterior myocardial body (always visible)
  const backGeo = createSculptedGeometry(1.38, 44, 34, (v) => {
    // Sculpt anatomical tilted heart cone (wider top, tapered apex pointing down-left/viewer-right)
    const yn = v.y / 1.38;
    const taper = THREE.MathUtils.lerp(0.56, 1.08, (yn + 1) * 0.5);
    v.x *= taper * 0.96;
    v.y *= 1.18;
    v.z *= taper * 0.84;
    // Slight apex tilt toward viewer's right (+x)
    v.x += (1 - yn) * 0.22;
    // Indent anterior face slightly in cutaway cavity
    if (v.z > 0.15) v.z = 0.15 - (v.z - 0.15) * 0.32;
  });
  const backBody = new THREE.Mesh(backGeo, myoMat);
  backBody.castShadow = true;
  backBody.receiveShadow = true;
  tagPart(backBody, { hotspotId: 'left_ventricle', role: 'internal' });
  root.add(backBody);

  // Anterior outer shell (toggled by Surface / Translucent / Cutaway modes)
  const frontGeo = new THREE.SphereGeometry(1.4, 42, 32, -Math.PI * 0.05, Math.PI * 1.1, 0.15, Math.PI * 0.85);
  const fp = frontGeo.attributes.position;
  const tv = new THREE.Vector3();
  for (let i = 0; i < fp.count; i++) {
    tv.fromBufferAttribute(fp, i);
    const yn = tv.y / 1.4;
    const taper = THREE.MathUtils.lerp(0.56, 1.08, (yn + 1) * 0.5);
    tv.x *= taper * 0.98;
    tv.y *= 1.19;
    tv.z *= taper * 0.86;
    tv.x += (1 - yn) * 0.22;
    fp.setXYZ(i, tv.x, tv.y, tv.z);
  }
  frontGeo.computeVertexNormals();
  const anteriorShell = new THREE.Mesh(frontGeo, shellMat);
  anteriorShell.position.z = 0.05;
  tagPart(anteriorShell, { hotspotId: 'left_ventricle', role: 'outerShell' });
  root.add(anteriorShell);

  // Sculpted cutaway chamber cavities (4 chambers + interventricular septum)
  const chambersGroup = new THREE.Group();
  root.add(chambersGroup);

  const mkChamber = (x, y, z, sx, sy, sz, hotspotId) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), innerChamberMat.clone());
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    tagPart(m, { hotspotId, role: 'internal' });
    chambersGroup.add(m);
    return m;
  };

  // Viewer's left = Right Atrium / Right Ventricle (anatomical convention)
  const ra = mkChamber(-0.56, 0.62, 0.18, 0.92, 0.88, 0.65, 'sa_node');
  const rv = mkChamber(-0.34, -0.42, 0.2, 0.88, 1.25, 0.62, 'pulmonary_artery');
  const la = mkChamber(0.45, 0.58, 0.16, 0.86, 0.82, 0.62, 'mitral_valve');
  const lv = mkChamber(0.52, -0.52, 0.2, 0.95, 1.38, 0.65, 'left_ventricle');

  // Interventricular septum ridge
  const septumCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.82, 0.28),
    new THREE.Vector3(0.02, 0.12, 0.34),
    new THREE.Vector3(0.12, -0.68, 0.32),
    new THREE.Vector3(0.32, -1.25, 0.2),
  ]);
  const septum = new THREE.Mesh(
    createTaperedTubeGeometry(septumCurve, {
      tubularSegments: 32,
      radialSegments: 12,
      radiusFn: (u) => 0.11 + Math.sin(u * Math.PI) * 0.04,
    }),
    myoMat
  );
  tagPart(septum, { hotspotId: 'left_ventricle', role: 'internal' });
  chambersGroup.add(septum);

  // Animated Valve Leaflets (Tricuspid, Mitral, Pulmonary, Aortic)
  function createValve(pos, rotZ, hotspotId) {
    const vg = new THREE.Group();
    vg.position.set(...pos);
    vg.rotation.z = rotZ;

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 10, 24), valveMat);
    ring.rotation.x = Math.PI / 2;
    vg.add(ring);

    const leafGeo = new THREE.BoxGeometry(0.19, 0.025, 0.16);
    leafGeo.translate(0.09, 0, 0);

    const leftLeaf = new THREE.Mesh(leafGeo, valveMat.clone());
    leftLeaf.position.set(-0.2, 0, 0);
    const rightLeaf = new THREE.Mesh(leafGeo, valveMat.clone());
    rightLeaf.position.set(0.2, 0, 0);
    rightLeaf.rotation.y = Math.PI;

    vg.add(leftLeaf, rightLeaf);
    tagPart(vg, { hotspotId, role: 'internal' });
    root.add(vg);
    return { group: vg, leftLeaf, rightLeaf };
  }

  const tricuspidValve = createValve([-0.46, 0.12, 0.34], -0.15, 'mitral_valve');
  const mitralValve = createValve([0.46, 0.1, 0.34], 0.18, 'mitral_valve');
  const aorticValve = createValve([0.15, 0.62, 0.32], -0.3, 'aorta');
  const pulmValve = createValve([-0.24, 0.65, 0.44], 0.35, 'pulmonary_artery');

  // Great Vessels
  // 1. Aortic Arch + 3 supra-aortic branches
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.22, 0.35, 0.12),
    new THREE.Vector3(0.12, 1.05, 0.08),
    new THREE.Vector3(0.18, 1.65, -0.02),
    new THREE.Vector3(0.62, 1.55, -0.32),
    new THREE.Vector3(0.68, 0.4, -0.58),
    new THREE.Vector3(0.48, -1.55, -0.55),
  ]);
  const aortaMesh = new THREE.Mesh(
    createTaperedTubeGeometry(aortaCurve, {
      tubularSegments: 64,
      radialSegments: 16,
      radiusFn: (u) => THREE.MathUtils.lerp(0.25, 0.19, u),
    }),
    aortaMat
  );
  tagPart(aortaMesh, { hotspotId: 'aorta', role: 'internal' });
  root.add(aortaMesh);

  // 3 Branches atop Aortic Arch (Brachiocephalic, Left Common Carotid, Left Subclavian)
  [
    [[0.02, 1.62, 0.02], [-0.15, 2.18, 0.02]],
    [[0.25, 1.68, -0.08], [0.22, 2.24, -0.1]],
    [[0.46, 1.64, -0.2], [0.58, 2.18, -0.24]],
  ].forEach(([a, b]) => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const br = new THREE.Mesh(
      createTaperedTubeGeometry(c, { tubularSegments: 16, radialSegments: 10, radiusFn: () => 0.075 }),
      aortaMat
    );
    tagPart(br, { hotspotId: 'aorta', role: 'internal' });
    root.add(br);
  });

  // 2. Pulmonary Trunk bifurcating left & right
  const pulmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.25, 0.32),
    new THREE.Vector3(-0.22, 0.98, 0.45),
    new THREE.Vector3(0.12, 1.22, 0.35),
    new THREE.Vector3(0.98, 1.18, 0.15),
  ]);
  const pulmMesh = new THREE.Mesh(
    createTaperedTubeGeometry(pulmCurve, {
      tubularSegments: 42,
      radialSegments: 14,
      radiusFn: (u) => THREE.MathUtils.lerp(0.21, 0.14, u),
    }),
    veinMat
  );
  tagPart(pulmMesh, { hotspotId: 'pulmonary_artery', role: 'internal' });
  root.add(pulmMesh);

  const pulmRightBranch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 1.12, 0.42),
    new THREE.Vector3(-0.78, 1.15, 0.18),
    new THREE.Vector3(-1.32, 1.06, -0.05),
  ]);
  const pulmRightMesh = new THREE.Mesh(
    createTaperedTubeGeometry(pulmRightBranch, {
      tubularSegments: 24,
      radialSegments: 12,
      radiusFn: (u) => THREE.MathUtils.lerp(0.16, 0.12, u),
    }),
    veinMat
  );
  tagPart(pulmRightMesh, { hotspotId: 'pulmonary_artery', role: 'internal' });
  root.add(pulmRightMesh);

  // 3. Superior & Inferior Vena Cava
  const svcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.88, 2.05, -0.08),
    new THREE.Vector3(-0.82, 1.25, 0.05),
    new THREE.Vector3(-0.68, 0.72, 0.15),
  ]);
  const svcMesh = new THREE.Mesh(
    createTaperedTubeGeometry(svcCurve, { tubularSegments: 24, radialSegments: 14, radiusFn: () => 0.18 }),
    veinMat
  );
  tagPart(svcMesh, { hotspotId: 'sa_node', role: 'internal' });
  root.add(svcMesh);

  // Coronary arteries hugging exterior surface
  const coronaryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.55, 0.62),
    new THREE.Vector3(0.05, 0.02, 0.85),
    new THREE.Vector3(0.18, -0.62, 0.82),
    new THREE.Vector3(0.4, -1.18, 0.56),
  ]);
  const coronary = new THREE.Mesh(
    createTaperedTubeGeometry(coronaryCurve, {
      tubularSegments: 32,
      radialSegments: 8,
      radiusFn: (u) => THREE.MathUtils.lerp(0.045, 0.018, u),
    }),
    aortaMat
  );
  tagPart(coronary, { hotspotId: 'left_ventricle', role: 'outerShell' });
  root.add(coronary);

  // Electrical Conduction System (SA Node -> AV Node -> Bundle -> Purkinje)
  const saNodeMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xffc13b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const saNode = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), saNodeMat);
  saNode.position.set(-0.72, 0.92, 0.36);
  tagPart(saNode, { hotspotId: 'sa_node', role: 'internal' });
  root.add(saNode);

  const avNode = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), saNodeMat.clone());
  avNode.position.set(-0.08, 0.28, 0.42);
  root.add(avNode);

  const conductionCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.72, 0.92, 0.36),
    new THREE.Vector3(-0.42, 0.65, 0.42),
    new THREE.Vector3(-0.08, 0.28, 0.42),
    new THREE.Vector3(0.05, -0.35, 0.42),
    new THREE.Vector3(0.32, -1.05, 0.38),
    new THREE.Vector3(0.75, -0.58, 0.36),
  ]);
  const conductionTube = new THREE.Mesh(
    new THREE.TubeGeometry(conductionCurve, 44, 0.018, 8, false),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.48 })
  );
  root.add(conductionTube);

  const sparkOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
  );
  root.add(sparkOrb);

  // Dual Blood Particle Flows
  const venousFlowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.86, 1.92, -0.05),
    new THREE.Vector3(-0.62, 0.68, 0.24),
    new THREE.Vector3(-0.46, 0.08, 0.32),
    new THREE.Vector3(-0.36, -0.68, 0.28),
    new THREE.Vector3(-0.24, 0.45, 0.42),
    new THREE.Vector3(-0.18, 1.08, 0.44),
    new THREE.Vector3(0.88, 1.18, 0.16),
  ]);
  const venousParticles = createParticleFlow(venousFlowCurve, {
    count: 42,
    radius: 0.052,
    color: 0x4ea3ff,
    jitter: 0.06,
    flattenY: 0.6,
    emissiveIntensity: 1.0,
  });
  root.add(venousParticles.mesh);

  const arterialFlowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.12, 0.65, 0.05),
    new THREE.Vector3(0.52, 0.56, 0.24),
    new THREE.Vector3(0.48, 0.06, 0.32),
    new THREE.Vector3(0.54, -0.82, 0.28),
    new THREE.Vector3(0.22, 0.35, 0.24),
    new THREE.Vector3(0.18, 1.62, 0.02),
    new THREE.Vector3(0.65, 1.38, -0.35),
    new THREE.Vector3(0.52, -1.45, -0.55),
  ]);
  const arterialParticles = createParticleFlow(arterialFlowCurve, {
    count: 48,
    radius: 0.056,
    color: 0xff4757,
    jitter: 0.06,
    flattenY: 0.6,
    emissiveIntensity: 1.1,
  });
  root.add(arterialParticles.mesh);

  let beatPhase = 0;

  return {
    group,
    period: 4.0, // UI narrative cycle length; actual heartbeat driven by BPM
    update(simTime, _phase, params, dt) {
      const bpm = params.bpm ?? 72;
      const contractility = params.contractility ?? 1.0;
      const beatsPerSec = bpm / 60;
      beatPhase = (beatPhase + dt * beatsPerSec) % 1;

      // Atrial systole: 0.0 -> 0.22, Ventricular systole: 0.25 -> 0.62, Diastole: 0.62 -> 1.0
      const atrialPulse = beatPhase < 0.24 ? Math.sin((beatPhase / 0.24) * Math.PI) : 0;
      const ventPulse = beatPhase >= 0.24 && beatPhase < 0.66
        ? Math.pow(Math.sin(((beatPhase - 0.24) / 0.42) * Math.PI), 0.75)
        : 0;

      const amp = 0.095 * contractility;
      // Ventricles squeeze inward while base lifts slightly
      const vScaleX = 1 - ventPulse * amp;
      const vScaleY = 1 - ventPulse * amp * 0.65 + atrialPulse * 0.025;
      root.scale.set(vScaleX, vScaleY, 1 - ventPulse * amp * 0.8);

      // Chamber animations
      ra.scale.set(0.92 * (1 - atrialPulse * 0.2), 0.88 * (1 - atrialPulse * 0.16), 0.65);
      la.scale.set(0.86 * (1 - atrialPulse * 0.2), 0.82 * (1 - atrialPulse * 0.16), 0.62);
      rv.scale.set(0.88 * (1 - ventPulse * 0.24 * contractility), 1.25 * (1 - ventPulse * 0.14), 0.62);
      lv.scale.set(0.95 * (1 - ventPulse * 0.28 * contractility), 1.38 * (1 - ventPulse * 0.16), 0.65);

      // Valve leaflets open/close cleanly out of phase
      const avOpen = beatPhase < 0.26 || beatPhase > 0.68 ? 0.72 : 0.04;
      const semiOpen = beatPhase >= 0.34 && beatPhase < 0.66 ? 0.78 : 0.04;

      tricuspidValve.leftLeaf.rotation.z = -avOpen;
      tricuspidValve.rightLeaf.rotation.z = -avOpen;
      mitralValve.leftLeaf.rotation.z = -avOpen;
      mitralValve.rightLeaf.rotation.z = -avOpen;

      aorticValve.leftLeaf.rotation.z = semiOpen;
      aorticValve.rightLeaf.rotation.z = semiOpen;
      pulmValve.leftLeaf.rotation.z = semiOpen;
      pulmValve.rightLeaf.rotation.z = semiOpen;

      // Electrical impulse along SA -> AV -> Purkinje
      const sparkU = Math.min(1, beatPhase / 0.55);
      if (beatPhase < 0.58) {
        sparkOrb.visible = true;
        conductionCurve.getPointAt(sparkU, sparkOrb.position);
        sparkOrb.scale.setScalar(0.8 + Math.sin(beatPhase * 28) * 0.25);
      } else {
        sparkOrb.visible = false;
      }

      saNode.material.emissiveIntensity = 0.7 + (beatPhase < 0.18 ? 2.4 * Math.sin((beatPhase / 0.18) * Math.PI) : 0);
      avNode.material.emissiveIntensity = 0.5 + (beatPhase > 0.16 && beatPhase < 0.32 ? 2.2 : 0);

      // Blood flow speed accelerates during ejection
      const flowAdvance = simTime * (beatsPerSec * 0.42);
      venousParticles.update(flowAdvance, { speed: 1, pulseScale: 0.92 + ventPulse * 0.2 });
      arterialParticles.update(flowAdvance, { speed: 1.08, pulseScale: 0.92 + ventPulse * 0.24 });
    },
  };
}
