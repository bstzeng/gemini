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
 * Specimen 05: Multipolar Neuron Saltatory Conduction & Chemical Synapse
 * Left/Center: Organic soma + branching dendritic arbor + long axon wrapped in segmented myelin sheaths
 *   with Nodes of Ranvier and luminous action-potential pulse rings leaping node-to-node.
 * Right inset: Magnified synaptic cleft with presynaptic vesicles fusing & releasing neurotransmitter particles
 *   across the cleft to bind glowing postsynaptic receptor channels.
 */
export function buildNeuronSpecimen() {
  const group = new THREE.Group();

  const somaMat = createTissueMaterial({
    color: '#348aa7',
    accent: '#174357',
    pattern: 'tissue',
    roughness: 0.32,
    clearcoat: 0.62,
    sheenColor: '#8df5eb',
    side: THREE.DoubleSide,
  });
  const nucleusMat = createTissueMaterial({
    color: '#d4a259',
    accent: '#7a521b',
    roughness: 0.28,
    clearcoat: 0.55,
    emissive: '#6e4a16',
    emissiveIntensity: 0.3,
  });
  const myelinMat = createTissueMaterial({
    color: '#e6dec8',
    accent: '#b0a282',
    roughness: 0.36,
    clearcoat: 0.5,
    side: THREE.DoubleSide,
  });
  const axonMat = createTissueMaterial({
    color: '#2c768f',
    accent: '#123847',
    roughness: 0.35,
    clearcoat: 0.5,
  });

  // ---- SOMA & DENDRITES (x = -2.05) ----
  const somaCenter = new THREE.Vector3(-2.05, 0.25, 0);
  const somaGeo = createSculptedGeometry(0.58, 32, 24, (v) => {
    const bump = Math.sin(v.x * 5) * Math.cos(v.y * 5) * 0.06;
    v.multiplyScalar(1 + bump);
    if (v.z > 0.1) v.z = 0.1; // Posterior open half
  });
  const somaBack = new THREE.Mesh(somaGeo, somaMat);
  somaBack.position.copy(somaCenter);
  tagPart(somaBack, { hotspotId: 'soma', role: 'internal' });
  group.add(somaBack);

  const somaShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 28, 22, -Math.PI * 0.05, Math.PI * 1.1),
    somaMat.clone()
  );
  somaShell.position.copy(somaCenter);
  tagPart(somaShell, { hotspotId: 'soma', role: 'outerShell' });
  group.add(somaShell);

  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), nucleusMat);
  nucleus.position.copy(somaCenter).add(new THREE.Vector3(-0.04, 0.02, 0.06));
  tagPart(nucleus, { hotspotId: 'soma', role: 'internal' });
  group.add(nucleus);

  // Branching Dendritic Arbor radiating outward from Soma
  const dendriteBranches = [
    [[-2.05, 0.55, 0], [-2.55, 1.15, 0.15], [-2.95, 1.55, 0.25]],
    [[-2.55, 1.15, 0.15], [-2.3, 1.65, -0.15]],
    [[-2.45, 0.35, 0.05], [-3.05, 0.62, 0.12], [-3.45, 0.78, 0.05]],
    [[-2.45, 0.1, -0.05], [-3.02, -0.18, -0.2], [-3.42, -0.42, -0.25]],
    [[-2.12, -0.22, 0.04], [-2.55, -0.82, 0.18], [-2.85, -1.25, 0.28]],
    [[-2.55, -0.82, 0.18], [-2.05, -1.28, 0.02]],
    [[-1.85, 0.68, -0.1], [-1.72, 1.32, -0.22], [-1.52, 1.72, -0.18]],
  ];
  dendriteBranches.forEach((pts) => {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const m = new THREE.Mesh(
      createTaperedTubeGeometry(c, {
        tubularSegments: 22,
        radialSegments: 8,
        radiusFn: (u) => THREE.MathUtils.lerp(0.085, 0.018, u),
      }),
      somaMat
    );
    tagPart(m, { hotspotId: 'soma', role: 'internal' });
    group.add(m);
  });

  // ---- AXON & SEGMENTED MYELIN SHEATHS ----
  const axonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.55, 0.22, 0),
    new THREE.Vector3(-0.85, 0.08, 0.06),
    new THREE.Vector3(-0.15, 0.18, 0.02),
    new THREE.Vector3(0.55, 0.04, -0.04),
  ]);
  const axonMesh = new THREE.Mesh(
    createTaperedTubeGeometry(axonCurve, { tubularSegments: 48, radialSegments: 10, radiusFn: () => 0.062 }),
    axonMat
  );
  tagPart(axonMesh, { hotspotId: 'myelin', role: 'internal' });
  group.add(axonMesh);

  // 4 Myelin Sheath Segments separated by bare Nodes of Ranvier
  const myelinSegments = [];
  const nodeUs = [0.06, 0.29, 0.53, 0.77, 0.98];
  for (let i = 0; i < 4; i++) {
    const u0 = nodeUs[i] + 0.03;
    const u1 = nodeUs[i + 1] - 0.03;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      pts.push(axonCurve.getPointAt(THREE.MathUtils.lerp(u0, u1, k / 8)));
    }
    const segCurve = new THREE.CatmullRomCurve3(pts);
    const segMesh = new THREE.Mesh(
      createTaperedTubeGeometry(segCurve, {
        tubularSegments: 18,
        radialSegments: 14,
        radiusFn: (u) => 0.125 + Math.sin(u * Math.PI) * 0.048,
      }),
      myelinMat.clone()
    );
    tagPart(segMesh, { hotspotId: 'myelin', role: 'internal' });
    group.add(segMesh);
    myelinSegments.push(segMesh);
  }

  // Action Potential luminous pulse ring & halo travelling along axon
  const pulseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.042, 12, 28),
    new THREE.MeshBasicMaterial({ color: 0x72fff5 })
  );
  const pulseCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const pulseGroup = new THREE.Group();
  pulseGroup.add(pulseRing, pulseCore);
  group.add(pulseGroup);

  // ---- MICRO INSET ZONE: Chemical Synaptic Cleft (x = +2.0) ----
  const microPos = new THREE.Vector3(2.0, 0.05, 0);
  group.add(createMicroInsetFrame(microPos, 1.42, '#4ecdc4'));
  group.add(createConnectorBeam(new THREE.Vector3(0.55, 0.04, 0), new THREE.Vector3(0.62, 0.05, 0), '#4ecdc4'));

  const microGroup = new THREE.Group();
  microGroup.position.copy(microPos);
  group.add(microGroup);

  // Presynaptic Axon Terminal Bulb (upper dome)
  const preBulbGeo = createSculptedGeometry(0.76, 32, 24, (v) => {
    v.x *= 1.05;
    v.y *= 0.88;
    v.z *= 0.65;
    // Flatten bottom synaptic active zone
    if (v.y < -0.25) v.y = -0.25 - (v.y + 0.25) * 0.18;
    if (v.z > 0.08) v.z = 0.08; // Open cutaway view of vesicles
  });
  const preBulb = new THREE.Mesh(preBulbGeo, somaMat.clone());
  preBulb.position.set(0, 0.56, 0);
  tagPart(preBulb, { hotspotId: 'synapse_cleft', role: 'internal' });
  microGroup.add(preBulb);

  const preShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.76, 26, 20, -Math.PI * 0.05, Math.PI * 1.1),
    somaMat.clone()
  );
  preShell.position.set(0, 0.56, 0);
  preShell.scale.set(1.05, 0.82, 0.66);
  tagPart(preShell, { hotspotId: 'synapse_cleft', role: 'outerShell' });
  microGroup.add(preShell);

  // Synaptic Vesicles docked & descending inside presynaptic terminal
  const vesicles = [];
  const vesMat = new THREE.MeshStandardMaterial({
    color: 0x62f2e8,
    emissive: 0x2ec4b6,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  for (let i = 0; i < 6; i++) {
    const vMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), vesMat.clone());
    vMesh.userData.baseX = -0.38 + (i % 3) * 0.38;
    vMesh.userData.baseY = 0.68 - Math.floor(i / 3) * 0.24;
    vMesh.userData.phaseOff = i * 0.17;
    tagPart(vMesh, { hotspotId: 'synapse_cleft', role: 'internal' });
    microGroup.add(vMesh);
    vesicles.push(vMesh);
  }

  // Postsynaptic Dendritic Spine Membrane (lower dome)
  const postBulbGeo = createSculptedGeometry(0.84, 32, 22, (v) => {
    v.x *= 1.15;
    v.y *= 0.65;
    v.z *= 0.62;
    if (v.y > 0.22) v.y = 0.22 + (v.y - 0.22) * 0.15;
  });
  const postBulb = new THREE.Mesh(postBulbGeo, createTissueMaterial({
    color: '#466c8c',
    accent: '#20364a',
    roughness: 0.35,
    clearcoat: 0.52,
  }));
  postBulb.position.set(0, -0.72, 0);
  tagPart(postBulb, { hotspotId: 'post_receptor', role: 'internal' });
  microGroup.add(postBulb);

  // 5 Postsynaptic Ligand-Gated Receptor Channels perched on postsynaptic membrane
  const receptors = [];
  const recMat = new THREE.MeshStandardMaterial({
    color: 0xd4a259,
    emissive: 0xd4a259,
    emissiveIntensity: 0.3,
    roughness: 0.3,
    metalness: 0.2,
  });
  for (let i = 0; i < 5; i++) {
    const rx = -0.52 + i * 0.26;
    const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.2, 12), recMat.clone());
    rec.position.set(rx, -0.45, 0.1);
    tagPart(rec, { hotspotId: 'post_receptor', role: 'internal' });
    microGroup.add(rec);
    receptors.push(rec);
  }

  // Neurotransmitter Particle Streams crossing the 20nm cleft
  const ntFlows = [-0.42, 0, 0.42].map((xOff) => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xOff * 0.7, 0.22, 0.12),
      new THREE.Vector3(xOff * 0.9, -0.1, 0.16),
      new THREE.Vector3(xOff * 1.1, -0.44, 0.12),
    ]);
    const fl = createParticleFlow(c, { count: 10, radius: 0.034, color: 0x72fff5, jitter: 0.08, emissiveIntensity: 1.3 });
    microGroup.add(fl.mesh);
    return fl;
  });

  // Postsynaptic Sodium (Na+) influx glow particles entering lower dendrite
  const naCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.46, 0.16),
    new THREE.Vector3(0, -0.85, 0.14),
    new THREE.Vector3(0, -1.18, 0.1),
  ]);
  const naInflux = createParticleFlow(naCurve, { count: 14, radius: 0.038, color: 0xffd166, jitter: 0.25, emissiveIntensity: 1.25 });
  microGroup.add(naInflux.mesh);

  let apPhase = 0;
  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();

  return {
    group,
    period: 5.5,
    update(simTime, _phase, params, dt) {
      const fireRate = params.fireRate ?? 0.95;
      const myelin = params.myelination ?? 1.0;

      // Demyelination visibly thins & fades myelin sheaths and slows conduction velocity!
      const speedMul = (0.3 + 0.7 * myelin) * fireRate;
      apPhase = (apPhase + dt * 0.48 * speedMul) % 1;

      myelinSegments.forEach((seg, idx) => {
        const health = THREE.MathUtils.clamp(myelin + (idx % 2 === 0 ? 0.08 : -0.12), 0.2, 1.0);
        seg.scale.setScalar(0.55 + 0.45 * health);
        seg.material.opacity = 0.28 + 0.72 * health;
        seg.material.transparent = health < 0.95;
      });

      // Saltatory leaping when healthy vs sluggish linear crawl when demyelinated
      let u;
      if (myelin > 0.65) {
        // Discrete rapid hops between Nodes of Ranvier
        const segIdx = Math.min(3, Math.floor(apPhase * 4));
        const localT = (apPhase * 4) % 1;
        const snapped = Math.pow(localT, 0.35);
        u = THREE.MathUtils.lerp(nodeUs[segIdx], nodeUs[segIdx + 1], snapped);
      } else {
        u = apPhase;
      }

      axonCurve.getPointAt(THREE.MathUtils.clamp(u, 0, 1), pt);
      axonCurve.getTangentAt(THREE.MathUtils.clamp(u, 0, 1), tan);
      pulseGroup.position.copy(pt);
      pulseGroup.lookAt(pt.clone().add(tan));
      const pulseGlow = 0.85 + 0.35 * Math.sin(apPhase * Math.PI * 8);
      pulseGroup.scale.setScalar(pulseGlow * (0.65 + 0.35 * myelin));

      // Vesicle exocytosis wave near end of conduction cycle
      const releaseWave = apPhase > 0.55 ? Math.sin(((apPhase - 0.55) / 0.45) * Math.PI) : 0;
      vesicles.forEach((v) => {
        const drop = ((simTime * 0.42 * fireRate + v.userData.phaseOff) % 1);
        v.position.set(v.userData.baseX, THREE.MathUtils.lerp(v.userData.baseY, 0.24, drop), 0.1);
        v.scale.setScalar(drop > 0.85 ? 1 - (drop - 0.85) * 4 : 1);
      });

      // Receptors flash gold when bound by neurotransmitters
      receptors.forEach((rec, i) => {
        const flash = 0.3 + 1.4 * Math.max(0, Math.sin(simTime * 4.5 * fireRate - i * 0.5));
        rec.material.emissiveIntensity = flash;
        rec.scale.set(1 + releaseWave * 0.18, 1, 1 + releaseWave * 0.18);
      });

      ntFlows.forEach((fl) => fl.update(simTime * 0.42 * fireRate));
      naInflux.update(simTime * 0.38 * fireRate, { activeRatio: 0.4 + releaseWave * 0.6 });
    },
  };
}
