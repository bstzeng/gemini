import * as THREE from 'three';
import {
  createTissueMaterial,
  tagPart,
} from '../engine/GeoHelpers.js';

/**
 * Specimen 12: Meiosis I & II with Genetic Crossing-Over (2n -> 4 x 1n)
 * Continuous 4-stage 3D animation:
 *  - Stage 1 (0.00-0.28): Prophase I — Paternal (blue) & Maternal (coral) homologous chromosomes synapse
 *      into tetrads; golden Chiasma flares trigger real-time DNA tip swapping (two-tone recombinant chromatids!).
 *  - Stage 2 (0.28-0.56): Meiosis I — Whole homologous chromosomes separate left/right into 2 haploid (1n) cells
 *      (with Nondisjunction simulation when separation accuracy slider is lowered!).
 *  - Stage 3 (0.56-0.80): Meiosis II — Vertical spindles form in both secondary cells to pull sister chromatids up/down.
 *  - Stage 4 (0.80-1.00): Cytokinesis II — Cleaves into 4 genetically unique haploid (1n) gametes in a 2x2 quartet.
 */
export function buildMeiosisSpecimen() {
  const group = new THREE.Group();

  // ---- 1. FOUR DYNAMIC GAMETE CELL MEMBRANES (1 parent -> 2 secondary -> 4 haploid gametes) ----
  const cellBackMat = createTissueMaterial({
    color: '#6b4f3a',
    accent: '#302014',
    pattern: 'tissue',
    roughness: 0.36,
    clearcoat: 0.62,
    opacity: 0.45,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const cellOuterMat = createTissueMaterial({
    color: '#a87d56',
    accent: '#543b24',
    roughness: 0.28,
    clearcoat: 0.68,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });

  function createGameteCell() {
    const cg = new THREE.Group();
    const back = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 28, 22, Math.PI * 0.95, Math.PI * 1.1),
      cellBackMat.clone()
    );
    const outer = new THREE.Mesh(
      new THREE.SphereGeometry(1.41, 28, 22, -Math.PI * 0.05, Math.PI * 1.1),
      cellOuterMat.clone()
    );
    tagPart(outer, { hotspotId: 'haploid_gametes', role: 'outerShell' });
    cg.add(back, outer);
    return cg;
  }

  // 4 cells: TL, BL, TR, BR
  const cells = [createGameteCell(), createGameteCell(), createGameteCell(), createGameteCell()];
  cells.forEach((c) => group.add(c));

  // ---- 2. RECOMBINANT CHROMATID BUILDER (2-Segment Arms that visually swap tip colors at Crossing-Over!) ----
  const PATERNAL_HEX = '#458fd6'; // Cobalt blue
  const MATERNAL_HEX = '#d95866'; // Warm coral crimson
  const centMat = new THREE.MeshStandardMaterial({
    color: 0xffdf80,
    emissive: 0xe6a122,
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });

  function createTwoToneChromatid(baseHex, len, isInnerForCrossover) {
    const cg = new THREE.Group();
    const mainMat = createTissueMaterial({ color: baseHex, accent: '#17212e', roughness: 0.3, clearcoat: 0.55 });
    const tipMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(baseHex),
      roughness: 0.3,
      clearcoat: 0.55,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    });

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, len * 0.44, 6, 12), mainMat);
    upperArm.position.y = len * 0.28;

    const lowerProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, len * 0.2, 6, 10), mainMat);
    lowerProx.position.y = -len * 0.16;

    // Distal lower segment that visually swaps colors with homolog during Crossing-Over!
    const lowerTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, len * 0.24, 6, 10), tipMat);
    lowerTip.position.y = -len * 0.42;

    const centromere = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), centMat);

    cg.add(upperArm, lowerProx, lowerTip, centromere);
    tagPart(cg, { hotspotId: 'homologous_pair', role: 'internal' });
    return {
      group: cg,
      tipMat,
      baseColor: new THREE.Color(baseHex),
      swapColor: new THREE.Color(baseHex === PATERNAL_HEX ? MATERNAL_HEX : PATERNAL_HEX),
      isInner: isInnerForCrossover,
    };
  }

  // Create 2 Homologous Tetrad Sets (Pair A = large chromosome, Pair B = shorter chromosome)
  // Each pair has Paternal (2 sister chromatids: outer + inner) and Maternal (2 sister chromatids: inner + outer)
  const pairs = [
    { len: 0.62, yOff: 0.42, zOff: 0.12 },
    { len: 0.44, yOff: -0.44, zOff: -0.06 },
  ].map((cfg) => {
    const patOuter = createTwoToneChromatid(PATERNAL_HEX, cfg.len, false);
    const patInner = createTwoToneChromatid(PATERNAL_HEX, cfg.len, true);
    const matInner = createTwoToneChromatid(MATERNAL_HEX, cfg.len, true);
    const matOuter = createTwoToneChromatid(MATERNAL_HEX, cfg.len, false);
    [patOuter, patInner, matInner, matOuter].forEach((c) => group.add(c.group));
    return { cfg, patOuter, patInner, matInner, matOuter };
  });

  // Glowing Golden Chiasma Crossing-Over Sparks (flare brightly during Prophase I synapsis)
  const chiasmaFlashes = pairs.map((p) => {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe480, transparent: true, opacity: 0.9 })
    );
    orb.position.set(0, p.cfg.yOff - p.cfg.len * 0.38, p.cfg.zOff + 0.12);
    tagPart(orb, { hotspotId: 'chiasma_crossover', role: 'internal' });
    group.add(orb);
    return orb;
  });

  // ---- 3. DYNAMIC SPINDLE FIBERS (Horizontal in Meiosis I -> Vertical inside both secondary cells in Meiosis II) ----
  const spindleLineCount = 16;
  const spArr = new Float32Array(spindleLineCount * 2 * 3);
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spArr, 3));
  const spMat = new THREE.LineBasicMaterial({ color: 0xf5cc7a, transparent: true, opacity: 0.48 });
  const spLines = new THREE.LineSegments(spGeo, spMat);
  group.add(spLines);

  // 4 Secondary Meiosis II Pole Markers (top/bottom of left & right secondary cells)
  const poleOrbGeo = new THREE.SphereGeometry(0.085, 12, 10);
  const poleOrbMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const poles = [
    new THREE.Mesh(poleOrbGeo, poleOrbMat),
    new THREE.Mesh(poleOrbGeo, poleOrbMat),
    new THREE.Mesh(poleOrbGeo, poleOrbMat),
    new THREE.Mesh(poleOrbGeo, poleOrbMat),
  ];
  poles.forEach((po) => {
    tagPart(po, { hotspotId: 'meiosis_ii_spindle', role: 'internal' });
    group.add(po);
  });

  const tmpColor = new THREE.Color();

  return {
    group,
    period: 12.0,
    update(_simTime, phase, params) {
      const crossover = params.crossover ?? 1.0;
      const accuracy = params.accuracy ?? 1.0;

      // Phase windows:
      // 0.00-0.28: Prophase I Synapsis & Crossing-Over
      // 0.28-0.56: Meiosis I (Homologs separate Left vs Right)
      // 0.56-0.80: Meiosis II (Sister chromatids separate Up vs Down in both cells)
      // 0.80-1.00: Four Haploid Gametes quartet settled
      const crossPeak = Math.sin(THREE.MathUtils.clamp((phase - 0.05) / 0.2, 0, 1) * Math.PI);
      const swapProgress = THREE.MathUtils.smoothstep(phase, 0.14, 0.25) * THREE.MathUtils.clamp(crossover, 0.2, 1.0);
      const sep1 = THREE.MathUtils.smoothstep(phase, 0.30, 0.54);
      const sep2 = THREE.MathUtils.smoothstep(phase, 0.58, 0.82);

      // 1. Cell positions evolve smoothly: (0,0) -> (+-1.45, 0) -> (+-1.45, +-0.98)
      const cx = sep1 * 1.48;
      const cy = sep2 * 0.98;
      const cScale = THREE.MathUtils.lerp(1.0, 0.72, sep1) * THREE.MathUtils.lerp(1.0, 0.74, sep2);

      cells[0].position.set(-cx, cy, 0);   // Top-Left gamete (also acts as single parent in Prophase I)
      cells[1].position.set(-cx, -cy, 0);  // Bottom-Left gamete
      cells[2].position.set(cx, cy, 0);    // Top-Right gamete
      cells[3].position.set(cx, -cy, 0);   // Bottom-Right gamete
      cells[0].visible = true;
      cells[2].visible = sep1 > 0.015;
      cells[1].visible = sep2 > 0.015;
      cells[3].visible = sep2 > 0.015;
      cells.forEach((c) => c.scale.setScalar(cScale));

      // 2. Chiasma Crossing-Over Flashes glow intensely during Prophase I synapsis
      chiasmaFlashes.forEach((orb) => {
        const show = crossPeak > 0.05 && phase < 0.30;
        orb.visible = show;
        orb.scale.setScalar((0.4 + crossPeak * 1.15) * (0.55 + crossover * 0.5));
        orb.material.opacity = crossPeak * 0.9;
      });

      // 3. Position Chromatids & Apply Two-Tone Color Swapping!
      const spPos = spGeo.attributes.position;
      let sIdx = 0;
      const writeSp = (ax, ay, az, bx, by, bz) => {
        spPos.setXYZ(sIdx++, ax, ay, az);
        spPos.setXYZ(sIdx++, bx, by, bz);
      };

      // Update Pole positions (Horizontal M-I poles -> Vertical M-II poles in each secondary cell)
      if (phase < 0.56) {
        const m1PoleX = 1.65 + sep1 * 0.45;
        poles[0].position.set(-m1PoleX, 0, 0.1);
        poles[1].position.set(m1PoleX, 0, 0.1);
        poles[2].visible = poles[3].visible = false;
        poles[0].visible = poles[1].visible = phase > 0.18;
      } else {
        poles[0].visible = poles[1].visible = poles[2].visible = poles[3].visible = phase < 0.92;
        const m2PoleY = 1.15 + sep2 * 0.25;
        poles[0].position.set(-cx, m2PoleY, 0.1);
        poles[1].position.set(-cx, -m2PoleY, 0.1);
        poles[2].position.set(cx, m2PoleY, 0.1);
        poles[3].position.set(cx, -m2PoleY, 0.1);
      }

      pairs.forEach((p, pairIdx) => {
        const { patOuter, patInner, matInner, matOuter, cfg } = p;

        // Swap distal tip colors of the two inner non-sister chromatids!
        [patInner, matInner].forEach((ch) => {
          tmpColor.copy(ch.baseColor).lerp(ch.swapColor, swapProgress);
          ch.tipMat.color.copy(tmpColor);
          ch.tipMat.emissive.copy(tmpColor);
          ch.tipMat.emissiveIntensity = crossPeak * 0.9 + swapProgress * 0.22;
        });

        // Under Nondisjunction (accuracy < 0.55), Pair 0's Maternal homolog mistakenly drags to the LEFT cell too!
        const nondisjunct = pairIdx === 0 && accuracy < 0.55;
        const patDirX = -1;
        const matDirX = nondisjunct ? -1 : 1;

        const pairShiftX = (pairIdx === 0 ? -0.18 : 0.18) * sep2;
        const baseY = cfg.yOff * (1 - sep2 * 0.78);

        // Horizontal separation in Meiosis I (homologs pull left & right)
        const synGap = THREE.MathUtils.lerp(0.18, 0.11, crossPeak);
        const patX = patDirX * (synGap + sep1 * (1.35 + (nondisjunct ? -0.22 : 0))) + pairShiftX;
        const matX = matDirX * (synGap + sep1 * (1.35 + (nondisjunct ? 0.24 : 0))) + pairShiftX;

        // Vertical separation in Meiosis II (sister chromatids split into Top vs Bottom gametes!)
        const sisSplitY = 0.06 + sep2 * 0.94;
        const sisSplitX = (1 - sep2) * 0.085;

        // Slight inward tilt during Crossing-Over so inner lower tips physically touch at Chiasma!
        const crossTilt = crossPeak * 0.32 * (1 - sep1);

        patOuter.group.position.set(patX - sisSplitX, baseY + sisSplitY * (sep2 > 0.01 ? 1 : 0), cfg.zOff);
        patInner.group.position.set(patX + sisSplitX, baseY - sisSplitY * (sep2 > 0.01 ? 1 : 0), cfg.zOff);
        matInner.group.position.set(matX - sisSplitX, baseY + sisSplitY * (sep2 > 0.01 ? 1 : 0), cfg.zOff);
        matOuter.group.position.set(matX + sisSplitX, baseY - sisSplitY * (sep2 > 0.01 ? 1 : 0), cfg.zOff);

        patOuter.group.rotation.z = 0.12 * (1 - sep2);
        patInner.group.rotation.z = -crossTilt;
        matInner.group.rotation.z = crossTilt;
        matOuter.group.rotation.z = -0.12 * (1 - sep2);

        // Draw dynamic spindle lines
        if (phase > 0.22 && phase < 0.56) {
          writeSp(poles[0].position.x, 0, 0.1, patX, baseY, cfg.zOff);
          writeSp(nondisjunct ? poles[0].position.x : poles[1].position.x, 0, 0.1, matX, baseY, cfg.zOff);
          writeSp(poles[0].position.x, 0, 0.1, patX, baseY + 0.12, cfg.zOff);
          writeSp(nondisjunct ? poles[0].position.x : poles[1].position.x, 0, 0.1, matX, baseY - 0.12, cfg.zOff);
        } else if (phase >= 0.56 && phase < 0.90) {
          writeSp(poles[0].position.x, poles[0].position.y, 0.1, patOuter.group.position.x, patOuter.group.position.y, cfg.zOff);
          writeSp(poles[1].position.x, poles[1].position.y, 0.1, patInner.group.position.x, patInner.group.position.y, cfg.zOff);
          const rightTopPole = nondisjunct ? poles[0] : poles[2];
          const rightBotPole = nondisjunct ? poles[1] : poles[3];
          writeSp(rightTopPole.position.x, rightTopPole.position.y, 0.1, matInner.group.position.x, matInner.group.position.y, cfg.zOff);
          writeSp(rightBotPole.position.x, rightBotPole.position.y, 0.1, matOuter.group.position.x, matOuter.group.position.y, cfg.zOff);
        }
      });

      // Zero out any unused line slots cleanly
      while (sIdx < spindleLineCount * 2) {
        spPos.setXYZ(sIdx++, 0, 0, 0);
      }
      spMat.opacity = (phase > 0.22 && phase < 0.90) ? 0.48 : 0.0;
      spPos.needsUpdate = true;
    },
  };
}
