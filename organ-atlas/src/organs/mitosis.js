import * as THREE from 'three';
import {
  createTissueMaterial,
  tagPart,
} from '../engine/GeoHelpers.js';

/**
 * Specimen 11: Mitosis & Cytokinesis (2n -> 2 x 2n)
 * Continuous 4-phase 3D animation:
 *  - Prophase (0.00-0.25): Chromosomes condense, centrosomes migrate to poles, nuclear envelope dissolves.
 *  - Metaphase (0.25-0.50): Kinetochore spindle fibers align all 4 chromosome pairs cleanly along metaphase plate.
 *  - Anaphase (0.50-0.75): Sister chromatids separate into V-shapes pulled symmetrically toward opposite poles.
 *  - Telophase & Cytokinesis (0.75-1.00): Golden actin-myosin contractile ring pinches cleavage furrow into 2 identical 2n cells.
 */
export function buildMitosisSpecimen() {
  const group = new THREE.Group();

  // ---- 1. TWO DYNAMIC CELL MEMBRANE LOBES (Merge into 1 parent cell -> cleave into 2 daughter cells) ----
  const membraneBackMat = createTissueMaterial({
    color: '#2c6b63',
    accent: '#133632',
    pattern: 'tissue',
    roughness: 0.34,
    clearcoat: 0.65,
    opacity: 0.52,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const membraneOuterMat = createTissueMaterial({
    color: '#469e8e',
    accent: '#1d544b',
    roughness: 0.25,
    clearcoat: 0.72,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });

  function createCellLobe() {
    const lg = new THREE.Group();
    const back = new THREE.Mesh(
      new THREE.SphereGeometry(1.42, 32, 24, Math.PI * 0.95, Math.PI * 1.1),
      membraneBackMat.clone()
    );
    const outer = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 32, 24, -Math.PI * 0.05, Math.PI * 1.1),
      membraneOuterMat.clone()
    );
    tagPart(outer, { hotspotId: 'cleavage_furrow', role: 'outerShell' });
    lg.add(back, outer);
    return lg;
  }

  const leftCell = createCellLobe();
  const rightCell = createCellLobe();
  group.add(leftCell, rightCell);

  // ---- 2. NUCLEAR ENVELOPES (Parent dissolving in Prophase + 2 Daughters reforming in Telophase) ----
  const nucMat = new THREE.MeshPhysicalMaterial({
    color: 0x76d6b8,
    roughness: 0.2,
    transparent: true,
    opacity: 0.28,
    clearcoat: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const parentNucleus = new THREE.Mesh(new THREE.SphereGeometry(0.95, 24, 18), nucMat.clone());
  const leftNucleus = new THREE.Mesh(new THREE.SphereGeometry(0.68, 22, 16), nucMat.clone());
  const rightNucleus = new THREE.Mesh(new THREE.SphereGeometry(0.68, 22, 16), nucMat.clone());
  group.add(parentNucleus, leftNucleus, rightNucleus);

  // ---- 3. CONTRACTILE ACTIN-MYOSIN RING (Cleavage Furrow) ----
  const furrowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.32, 0.048, 12, 48),
    new THREE.MeshStandardMaterial({
      color: 0xf0be59,
      emissive: 0xd99326,
      emissiveIntensity: 0.9,
      roughness: 0.28,
    })
  );
  furrowRing.rotation.y = Math.PI / 2;
  tagPart(furrowRing, { hotspotId: 'cleavage_furrow', role: 'internal' });
  group.add(furrowRing);

  // ---- 4. POLAR CENTROSOMES (Perpendicular Centriole Pairs + Aster Halo) ----
  const centMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xd48e24,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  function createCentrosome() {
    const cg = new THREE.Group();
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), centMat);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), centMat);
    c2.rotation.z = Math.PI / 2;
    c2.position.set(0.08, 0.06, 0.04);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.25 })
    );
    cg.add(c1, c2, halo);
    tagPart(cg, { hotspotId: 'centrosomes', role: 'internal' });
    return cg;
  }

  const leftPole = createCentrosome();
  const rightPole = createCentrosome();
  group.add(leftPole, rightPole);

  // ---- 5. FOUR CHROMOSOME PAIRS (8 Sister Chromatids with Kinetochores) ----
  const chromPalette = ['#58c796', '#4da6d6', '#e09b54', '#d96472'];
  const kinetMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b3,
    emissive: 0xffc845,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  function createChromatid(hex, armLen) {
    const g = new THREE.Group();
    const mat = createTissueMaterial({ color: hex, accent: '#1b2430', roughness: 0.3, clearcoat: 0.55 });
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, armLen * 0.45, 6, 12), mat);
    upper.position.set(0, armLen * 0.28, 0);
    upper.rotation.z = 0.22;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, armLen * 0.48, 6, 12), mat);
    lower.position.set(0, -armLen * 0.3, 0);
    lower.rotation.z = -0.22;
    const kinet = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), kinetMat);
    g.add(upper, lower, kinet);
    tagPart(g, { hotspotId: 'chromosomes_mitosis', role: 'internal' });
    return { group: g, upper, lower };
  }

  const chromPairs = [];
  const ySlots = [0.78, 0.26, -0.26, -0.78];
  const zSlots = [0.14, -0.1, 0.16, -0.08];
  const lens = [0.58, 0.48, 0.54, 0.42];

  for (let i = 0; i < 4; i++) {
    const leftC = createChromatid(chromPalette[i], lens[i]);
    const rightC = createChromatid(chromPalette[i], lens[i]);
    // Mirror right chromatid so they form a classic X shape when joined
    rightC.upper.rotation.z = -0.22;
    rightC.lower.rotation.z = 0.22;
    group.add(leftC.group, rightC.group);

    chromPairs.push({
      leftC,
      rightC,
      metaY: ySlots[i],
      metaZ: zSlots[i],
      proPos: new THREE.Vector3((i % 2 ? 0.32 : -0.32), ySlots[i] * 0.65, zSlots[i]),
      proRot: (i - 1.5) * 0.65,
    });
  }

  // ---- 6. DYNAMIC MICROTUBULE SPINDLE FIBERS (Connecting Poles <-> Kinetochores + Polar Fibers) ----
  const spindleLineCount = 4 * 2 + 6; // 8 kinetochore fibers + 6 interpolar arcs
  const spindlePosArr = new Float32Array(spindleLineCount * 2 * 3);
  const spindleGeo = new THREE.BufferGeometry();
  spindleGeo.setAttribute('position', new THREE.BufferAttribute(spindlePosArr, 3));
  const spindleMat = new THREE.LineBasicMaterial({
    color: 0x8ef5d4,
    transparent: true,
    opacity: 0.52,
  });
  const spindleLines = new THREE.LineSegments(spindleGeo, spindleMat);
  group.add(spindleLines);

  // Invisible interactive hit proxy cylinders for clicking spindle fibers
  const spindleProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.65, 1.8, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  spindleProxy.rotation.z = Math.PI / 2;
  spindleProxy.position.set(0.9, 0.65, 0);
  tagPart(spindleProxy, { hotspotId: 'spindle_fibers', role: 'internal' });
  group.add(spindleProxy);

  let cyclePhase = 0;

  return {
    group,
    period: 10.0,
    update(_simTime, phase, params, dt) {
      const cycleSpeed = params.cycleSpeed ?? 1.0;
      const checkpoint = params.checkpoint ?? 1.0;

      // Sync with guided step phase while honoring user's cycleSpeed multiplier
      if (dt > 0) {
        cyclePhase = (cyclePhase + (dt / 10.0) * cycleSpeed) % 1;
      } else {
        cyclePhase = phase;
      }
      // If user clicked a guided step (large jump in phase), snap cyclePhase cleanly
      const phaseDiff = Math.abs(phase - cyclePhase);
      if (cycleSpeed === 1.0 && phaseDiff > 0.05 && phaseDiff < 0.95) {
        cyclePhase = phase;
      }

      const p = cyclePhase;

      // Smooth phase interpolators
      const proToMeta = THREE.MathUtils.smoothstep(p, 0.08, 0.30);
      const anaT = THREE.MathUtils.smoothstep(p, 0.50, 0.74);
      const teloT = THREE.MathUtils.smoothstep(p, 0.74, 0.96);

      // 1. Cell separation & elongation
      const cellSepX = anaT * 0.55 + teloT * 0.85; // 0 -> 1.40
      const cellScale = THREE.MathUtils.lerp(1.0, 0.76, teloT);
      leftCell.position.x = -cellSepX;
      rightCell.position.x = cellSepX;
      rightCell.visible = cellSepX > 0.015;
      leftCell.scale.setScalar(cellScale);
      rightCell.scale.setScalar(cellScale);

      // 2. Contractile Ring pinches tightly during Cytokinesis (0.70 -> 0.96)
      const pinch = THREE.MathUtils.smoothstep(p, 0.68, 0.95);
      furrowRing.visible = pinch > 0.02;
      furrowRing.scale.setScalar(THREE.MathUtils.lerp(1.05, 0.14, pinch));
      furrowRing.material.emissiveIntensity = 0.5 + pinch * 1.4;

      // 3. Nuclear envelopes dissolve in Prophase, reform in Telophase
      const parentNucOp = (1 - THREE.MathUtils.smoothstep(p, 0.06, 0.24)) * 0.32;
      parentNucleus.visible = parentNucOp > 0.01;
      parentNucleus.material.opacity = parentNucOp;

      const daughterNucOp = THREE.MathUtils.smoothstep(p, 0.78, 0.94) * 0.34;
      leftNucleus.visible = rightNucleus.visible = daughterNucOp > 0.01;
      leftNucleus.material.opacity = rightNucleus.material.opacity = daughterNucOp;
      leftNucleus.position.set(-cellSepX, 0, 0);
      rightNucleus.position.set(cellSepX, 0, 0);

      // 4. Centrosomes migrate from top-center to opposite poles (x = +-1.75 -> +-1.95)
      const poleX = THREE.MathUtils.lerp(0.35, 1.72, proToMeta) + anaT * 0.26;
      const poleY = THREE.MathUtils.lerp(0.95, 0.0, proToMeta);
      leftPole.position.set(-poleX, poleY, 0.08);
      rightPole.position.set(poleX, poleY, 0.08);
      leftPole.rotation.z = p * Math.PI * 2;
      rightPole.rotation.z = -p * Math.PI * 2;

      // 5. Update 4 Chromosome Pairs & Dynamic Spindle Microtubules
      const posAttr = spindleGeo.attributes.position;
      let idx = 0;
      const writeSeg = (ax, ay, az, bx, by, bz) => {
        posAttr.setXYZ(idx++, ax, ay, az);
        posAttr.setXYZ(idx++, bx, by, bz);
      };

      const spindleVisible = proToMeta > 0.15 && teloT < 0.85;
      spindleMat.opacity = spindleVisible ? 0.52 * (1 - teloT * 0.85) : 0.0;

      chromPairs.forEach((cp, i) => {
        // Under low checkpoint integrity, chromosome 0 lags / misaligns during Metaphase & Anaphase!
        const errorLag = (i === 0 && checkpoint < 0.65) ? (1 - checkpoint) * 0.65 : 0;

        const baseX = THREE.MathUtils.lerp(cp.proPos.x, 0, proToMeta);
        const baseY = THREE.MathUtils.lerp(cp.proPos.y, cp.metaY, proToMeta) * (1 - teloT * 0.32);
        const baseZ = cp.metaZ;

        // Sister chromatids stay joined at x = +-0.055 until Anaphase, then march cleanly to poles!
        const splitDist = 0.055 + anaT * (1.28 - errorLag) + teloT * 0.14;
        const leftX = baseX - splitDist;
        const rightX = baseX + splitDist + errorLag * anaT * 0.6;

        // Gentle metaphase tug-of-war oscillation
        const wiggle = (proToMeta > 0.8 && anaT < 0.05) ? Math.sin(p * 45 + i * 1.4) * 0.035 : 0;

        cp.leftC.group.position.set(leftX + wiggle, baseY, baseZ);
        cp.rightC.group.position.set(rightX + wiggle, baseY, baseZ);

        // Rotate smoothly from random Prophase tumble -> upright Metaphase -> trailing V-shape in Anaphase!
        const rotPro = THREE.MathUtils.lerp(cp.proRot, 0, proToMeta);
        cp.leftC.group.rotation.z = rotPro;
        cp.rightC.group.rotation.z = rotPro;

        // V-shape arm bend during Anaphase pull (arms trail behind centromere!)
        const vBend = 0.22 + anaT * 0.55 * (1 - teloT * 0.5);
        cp.leftC.upper.rotation.z = -vBend;
        cp.leftC.lower.rotation.z = vBend;
        cp.rightC.upper.rotation.z = vBend;
        cp.rightC.lower.rotation.z = -vBend;

        // Draw kinetochore spindle fibers from poles to each chromatid centromere
        writeSeg(leftPole.position.x, leftPole.position.y, leftPole.position.z, cp.leftC.group.position.x, baseY, baseZ);
        writeSeg(rightPole.position.x, rightPole.position.y, rightPole.position.z, cp.rightC.group.position.x, baseY, baseZ);
      });

      // 6 Interpolar stabilizing spindle fibers arching top & bottom
      [-1.1, -0.7, -0.35, 0.35, 0.7, 1.1].forEach((yOff) => {
        writeSeg(leftPole.position.x, leftPole.position.y, 0, 0, yOff * (1 - teloT * 0.5), -0.12);
      });
      posAttr.needsUpdate = true;
    },
  };
}
