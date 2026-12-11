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
 * Specimen 10: Female Reproductive Cycle, Oogenesis & Ovulation
 * Left zone: Coronal cutaway Uterus with cycle-responsive Endometrium thickness,
 *   Cervix, bilateral Fallopian Tubes with waving Fimbriae, bilateral Ovaries, and drifting Oocyte.
 * Right inset: Magnified Ovarian Cortex showing primordial -> growing -> mature Graafian follicle
 *   rupturing during ovulation to release Secondary Oocyte (with Zona Pellucida), then transforming into golden Corpus Luteum.
 */
export function buildFemaleReproSpecimen() {
  const group = new THREE.Group();

  // ---- MACRO ZONE: Uterus, Fallopian Tubes & Ovaries (x = -1.25) ----
  const macroGroup = new THREE.Group();
  macroGroup.position.set(-1.25, 0.0, 0);
  group.add(macroGroup);

  const myometriumMat = createTissueMaterial({
    color: '#bd5c6c',
    accent: '#6b2532',
    pattern: 'muscle',
    roughness: 0.36,
    clearcoat: 0.5,
    side: THREE.DoubleSide,
  });
  const endometriumMat = createTissueMaterial({
    color: '#d9485b',
    accent: '#7d1828',
    pattern: 'spongy',
    roughness: 0.42,
    clearcoat: 0.56,
  });
  const tubeMat = createTissueMaterial({
    color: '#cf7484',
    accent: '#7a3342',
    roughness: 0.38,
    clearcoat: 0.45,
  });
  const ovaryMat = createTissueMaterial({
    color: '#e6cfc2',
    accent: '#a38273',
    pattern: 'spongy',
    roughness: 0.4,
    clearcoat: 0.42,
  });

  // Pear-shaped Uterus deformation
  const uterusDeform = (v) => {
    const yn = v.y / 0.95; // -1 bottom cervix, +1 top fundus
    const widthProfile = yn > 0
      ? 0.95 + Math.sin(yn * Math.PI * 0.5) * 0.25
      : THREE.MathUtils.lerp(0.32, 0.95, yn + 1);
    v.x *= widthProfile * 0.85;
    v.y *= 1.15;
    v.z *= widthProfile * 0.58;
  };

  // Posterior solid Uterus body
  const utBackGeo = createSculptedGeometry(0.95, 36, 28, (v) => {
    uterusDeform(v);
    if (v.z > 0.03) v.z = 0.03;
  });
  const utBack = new THREE.Mesh(utBackGeo, myometriumMat);
  utBack.position.set(0, -0.08, 0);
  tagPart(utBack, { hotspotId: 'endometrium', role: 'internal' });
  macroGroup.add(utBack);

  // Anterior Uterus outer shell (toggled by viewMode)
  const utShellGeo = new THREE.SphereGeometry(0.97, 34, 26, -Math.PI * 0.04, Math.PI * 1.08);
  const usp = utShellGeo.attributes.position;
  const tv = new THREE.Vector3();
  for (let i = 0; i < usp.count; i++) {
    tv.fromBufferAttribute(usp, i);
    uterusDeform(tv);
    usp.setXYZ(i, tv.x, tv.y, tv.z);
  }
  utShellGeo.computeVertexNormals();
  const utShell = new THREE.Mesh(utShellGeo, myometriumMat.clone());
  utShell.position.set(0, -0.08, 0.04);
  tagPart(utShell, { hotspotId: 'endometrium', role: 'outerShell' });
  macroGroup.add(utShell);

  // Inner triangular Endometrial Lining (scales dynamically with menstrual cycle day!)
  const endoGeo = createSculptedGeometry(0.62, 24, 20, (v) => {
    const yn = v.y / 0.62;
    const w = THREE.MathUtils.lerp(0.24, 0.92, (yn + 1) * 0.5);
    v.x *= w;
    v.y *= 1.25;
    v.z *= 0.24;
  });
  const endometrium = new THREE.Mesh(endoGeo, endometriumMat);
  endometrium.position.set(0, 0.02, 0.08);
  tagPart(endometrium, { hotspotId: 'endometrium', role: 'internal' });
  macroGroup.add(endometrium);

  // Cervix & Vaginal Fornix Collar
  const cervix = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.52, 20), myometriumMat);
  cervix.position.set(0, -1.24, 0);
  tagPart(cervix, { hotspotId: 'cervix', role: 'internal' });
  macroGroup.add(cervix);

  // Bilateral Fallopian Tubes + Waving Fimbriae + Ovaries
  const fimbriaeGroups = [];
  let rightTubeCurve = null;

  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.55, 0.68, 0.02),
      new THREE.Vector3(side * 0.96, 0.98, 0.04),
      new THREE.Vector3(side * 1.42, 0.84, 0.05),
      new THREE.Vector3(side * 1.54, 0.42, 0.04),
    ]);
    if (side === 1) rightTubeCurve = curve;

    const tube = new THREE.Mesh(
      createTaperedTubeGeometry(curve, {
        tubularSegments: 32,
        radialSegments: 12,
        radiusFn: (u) => THREE.MathUtils.lerp(0.085, 0.14, Math.pow(u, 1.5)),
      }),
      tubeMat
    );
    tagPart(tube, { hotspotId: 'fallopian_tube', role: 'internal' });
    macroGroup.add(tube);

    // Waving finger-like Fimbriae framing the ovary
    const fimGroup = new THREE.Group();
    fimGroup.position.set(side * 1.54, 0.4, 0.04);
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2;
      const finger = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24, 8), tubeMat);
      finger.position.set(Math.cos(ang) * 0.1, -0.1, Math.sin(ang) * 0.08);
      finger.rotation.z = Math.cos(ang) * 0.45;
      finger.rotation.x = Math.PI + Math.sin(ang) * 0.35;
      tagPart(finger, { hotspotId: 'fallopian_tube', role: 'internal' });
      fimGroup.add(finger);
    }
    macroGroup.add(fimGroup);
    fimbriaeGroups.push(fimGroup);

    // Almond-shaped Ovary suspended below fimbriae
    const ov = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 18), ovaryMat);
    ov.scale.set(1.22, 0.82, 0.72);
    ov.position.set(side * 1.24, 0.08, 0.04);
    tagPart(ov, { hotspotId: 'ovarian_follicle', role: 'internal' });
    macroGroup.add(ov);
  });

  // Glowing macro released Oocyte travelling from right ovary -> fallopian tube -> uterine cavity
  const macroEgg = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 16, 14),
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffc86b,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    })
  );
  macroGroup.add(macroEgg);

  // ---- MICRO INSET ZONE: Ovarian Follicle Maturation, Ovulation & Corpus Luteum (x = +1.95) ----
  const microPos = new THREE.Vector3(1.95, 0.05, 0);
  group.add(createMicroInsetFrame(microPos, 1.44, '#d97383'));
  group.add(createConnectorBeam(new THREE.Vector3(0.04, 0.1, 0.14), new THREE.Vector3(0.55, 0.12, 0.05), '#d97383'));

  const microGroup = new THREE.Group();
  microGroup.position.copy(microPos);
  group.add(microGroup);

  // Ovarian Stroma Background Cushion
  const stroma = new THREE.Mesh(
    createSculptedGeometry(1.12, 32, 24, (v) => { v.x *= 1.05; v.y *= 0.92; v.z *= 0.26; }),
    createTissueMaterial({ color: '#d9aba0', accent: '#8f5950', pattern: 'spongy', roughness: 0.46 })
  );
  stroma.position.z = -0.1;
  tagPart(stroma, { hotspotId: 'ovarian_follicle', role: 'internal' });
  microGroup.add(stroma);

  // Stage 1: Primordial & Primary Follicles (top-left of ovary cortex)
  const follMat = createTissueMaterial({ color: '#f2c8ce', accent: '#b56775', roughness: 0.35, clearcoat: 0.45 });
  const eggCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xf2b749,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  [
    [-0.68, 0.42, 0.12],
    [-0.45, 0.68, 0.16],
    [-0.08, 0.72, 0.24],
  ].forEach(([x, y, r]) => {
    const fol = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), follMat);
    fol.position.set(x, y, 0.08);
    const core = new THREE.Mesh(new THREE.SphereGeometry(r * 0.42, 12, 10), eggCoreMat);
    core.position.set(x, y, 0.1 + r * 0.35);
    tagPart(fol, { hotspotId: 'ovarian_follicle', role: 'internal' });
    microGroup.add(fol, core);
  });

  // Stage 2: Mature Graafian Follicle (right cortex edge) with translucent fluid antrum
  const graafianGroup = new THREE.Group();
  graafianGroup.position.set(0.54, 0.28, 0.12);
  const graafianWall = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 24, 18, 0, Math.PI * 1.72),
    createTissueMaterial({ color: '#e89ba8', accent: '#994756', roughness: 0.32, clearcoat: 0.55, side: THREE.DoubleSide })
  );
  graafianWall.rotation.y = 0.4;
  const antrumFluid = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 18, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x9ce8ff, transparent: true, opacity: 0.38, roughness: 0.15, clearcoat: 0.7 })
  );
  tagPart(graafianWall, { hotspotId: 'ovarian_follicle', role: 'internal' });
  graafianGroup.add(graafianWall, antrumFluid);
  microGroup.add(graafianGroup);

  // Ovulated Secondary Oocyte + translucent Zona Pellucida halo emerging from ruptured follicle!
  const ovulatedGroup = new THREE.Group();
  const oocyteSphere = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), eggCoreMat.clone());
  const zonaHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 18, 14),
    new THREE.MeshPhysicalMaterial({
      color: 0xffe9b5,
      transparent: true,
      opacity: 0.36,
      roughness: 0.2,
      clearcoat: 0.7,
    })
  );
  ovulatedGroup.add(oocyteSphere, zonaHalo);
  tagPart(ovulatedGroup, { hotspotId: 'ovarian_follicle', role: 'internal' });
  microGroup.add(ovulatedGroup);

  // Stage 3: Golden Corpus Luteum (bottom of ovary cortex, blooming during luteal phase)
  const luteumGeo = createSculptedGeometry(0.38, 24, 20, (v) => {
    const fold = 1 + 0.16 * Math.sin(v.x * 11) * Math.cos(v.y * 11);
    v.multiplyScalar(fold);
    v.z *= 0.55;
  });
  const corpusLuteum = new THREE.Mesh(
    luteumGeo,
    createTissueMaterial({
      color: '#ebb649',
      accent: '#9c6614',
      pattern: 'spongy',
      roughness: 0.36,
      emissive: '#8f5c0d',
      emissiveIntensity: 0.35,
    })
  );
  corpusLuteum.position.set(-0.22, -0.58, 0.12);
  tagPart(corpusLuteum, { hotspotId: 'ovarian_follicle', role: 'internal' });
  microGroup.add(corpusLuteum);

  // Progesterone hormone particles radiating from Corpus Luteum
  const progCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, -0.58, 0.16),
    new THREE.Vector3(-0.65, -0.45, 0.22),
    new THREE.Vector3(-1.05, -0.25, 0.2),
  ]);
  const progFlow = createParticleFlow(progCurve, {
    count: 14,
    radius: 0.036,
    color: 0xffd166,
    jitter: 0.16,
    emissiveIntensity: 1.2,
  });
  microGroup.add(progFlow.mesh);

  return {
    group,
    period: 7.0,
    update(simTime, phase, params) {
      const day = params.cycleDay ?? 14;
      const lh = params.lhSurge ?? 1.2;

      // Combine user's cycleDay with gentle cyclic animation so ovulation & luteal pulses remain vivid
      const normDay = (day - 1) / 27; // 0..1 across 28-day cycle
      const endoScale = day <= 5
        ? THREE.MathUtils.lerp(0.85, 0.52, (day - 1) / 4)
        : day <= 14
          ? THREE.MathUtils.lerp(0.55, 0.96, (day - 5) / 9)
          : 0.96 + Math.sin(((day - 14) / 14) * Math.PI) * 0.18;

      endometrium.scale.set(0.85 + endoScale * 0.24, 0.9 + endoScale * 0.15, 0.8 + endoScale * 0.45);
      // Richer crimson vascularity during secretory luteal phase
      endometrium.material.emissive.setHex(day > 14 ? 0x4a0b16 : 0x1a0408);
      endometrium.material.emissiveIntensity = 0.2 + endoScale * 0.35;

      // Gently wave fallopian tube fimbriae
      fimbriaeGroups.forEach((fg, idx) => {
        fg.rotation.z = Math.sin(simTime * 2.4 + idx) * 0.16;
      });

      // Macro egg travels backwards along right fallopian tube (from ovary u=1 toward uterus u=0)
      const eggTravel = (simTime * 0.18) % 1;
      if (rightTubeCurve) {
        rightTubeCurve.getPointAt(1 - eggTravel, macroEgg.position);
        macroEgg.position.z += 0.12;
        const showEgg = day >= 12;
        macroEgg.visible = showEgg;
        macroEgg.scale.setScalar(0.85 + Math.sin(simTime * 5) * 0.15);
      }

      // Micro Ovulation eruption animation driven by phase + LH surge
      const ovulWindow = Math.max(0, Math.sin(phase * Math.PI));
      const ejectDist = ovulWindow * (0.42 + lh * 0.28);
      graafianGroup.scale.setScalar(0.86 + Math.min(0.28, lh * 0.18) * (1 - ovulWindow * 0.25));
      ovulatedGroup.position.set(0.56 + ejectDist * 0.72, 0.28 + ejectDist * 0.32, 0.22);
      ovulatedGroup.rotation.z = simTime * 0.8;

      // Corpus Luteum blooms larger and secretes progesterone in luteal phase (day > 14)
      const lutealStrength = day > 14 ? 0.85 + 0.45 * Math.sin(((day - 14) / 14) * Math.PI) : 0.48 + normDay * 0.25;
      corpusLuteum.scale.setScalar(lutealStrength + Math.sin(simTime * 2.8) * 0.04);
      corpusLuteum.material.emissiveIntensity = 0.2 + lutealStrength * 0.55;

      progFlow.update(simTime * 0.32, { activeRatio: THREE.MathUtils.clamp(lutealStrength * 0.85, 0.2, 1.0) });
    },
  };
}
