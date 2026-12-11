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
 * Specimen 09: Male Reproductive Anatomy & Spermatogenesis
 * Left zone: Testis coronal cutaway showing lobules & coiled seminiferous tubules,
 *   crescent-shaped epididymis (head/body/tail), and ascending vas deferens.
 * Right inset: Magnified cross-section of a seminiferous tubule showing concentric maturation
 *   (spermatogonia -> spermatocytes -> spermatids) and animated flagellated spermatozoa swimming in the lumen.
 */
export function buildMaleReproSpecimen() {
  const group = new THREE.Group();

  // ---- MACRO ZONE (x = -1.25) ----
  const macroGroup = new THREE.Group();
  macroGroup.position.set(-1.25, -0.05, 0);
  group.add(macroGroup);

  const tunicaMat = createTissueMaterial({
    color: '#d9c5b4',
    accent: '#8f7562',
    roughness: 0.36,
    clearcoat: 0.52,
    side: THREE.DoubleSide,
  });
  const lobuleInnerMat = createTissueMaterial({
    color: '#b87668',
    accent: '#6b362d',
    pattern: 'spongy',
    roughness: 0.44,
    clearcoat: 0.34,
  });
  const tubuleMat = createTissueMaterial({
    color: '#d9b589',
    accent: '#8c693e',
    roughness: 0.4,
    clearcoat: 0.36,
  });
  const epiMat = createTissueMaterial({
    color: '#c28c74',
    accent: '#6e4232',
    pattern: 'spongy',
    roughness: 0.4,
    clearcoat: 0.44,
  });
  const ductMat = createTissueMaterial({
    color: '#c7a490',
    accent: '#735342',
    pattern: 'muscle',
    roughness: 0.38,
    clearcoat: 0.42,
  });

  // Testis ovoid posterior half (always visible in cutaway)
  const testisDeform = (v) => {
    v.x *= 0.78;
    v.y *= 1.15;
    v.z *= 0.7;
  };
  const testisBackGeo = createSculptedGeometry(0.95, 36, 28, (v) => {
    testisDeform(v);
    if (v.z > 0.04) v.z = 0.04;
  });
  const testisBack = new THREE.Mesh(testisBackGeo, lobuleInnerMat);
  testisBack.position.set(-0.22, -0.22, 0);
  tagPart(testisBack, { hotspotId: 'seminiferous_tubules', role: 'internal' });
  macroGroup.add(testisBack);

  // Anterior Tunica Albuginea outer shell (Surface / Translucent / Cutaway toggle)
  const shellGeo = new THREE.SphereGeometry(0.97, 34, 26, -Math.PI * 0.04, Math.PI * 1.08);
  const sp = shellGeo.attributes.position;
  const tv = new THREE.Vector3();
  for (let i = 0; i < sp.count; i++) {
    tv.fromBufferAttribute(sp, i);
    testisDeform(tv);
    sp.setXYZ(i, tv.x, tv.y, tv.z);
  }
  shellGeo.computeVertexNormals();
  const testisShell = new THREE.Mesh(shellGeo, tunicaMat);
  testisShell.position.set(-0.22, -0.22, 0.04);
  tagPart(testisShell, { hotspotId: 'seminiferous_tubules', role: 'outerShell' });
  macroGroup.add(testisShell);

  // Coiled Seminiferous Tubules arranged inside 5 visible cutaway lobules
  for (let l = 0; l < 5; l++) {
    const ang = -1.1 + l * 0.55;
    const pts = [];
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const rad = 0.14 + t * 0.56;
      const wobble = Math.sin(k * 2.4 + l) * 0.08;
      pts.push(new THREE.Vector3(
        -0.02 - Math.cos(ang + wobble) * rad * 0.92,
        -0.22 + Math.sin(ang + wobble) * rad * 1.18,
        0.09 + Math.sin(k * 1.7) * 0.04
      ));
    }
    const c = new THREE.CatmullRomCurve3(pts);
    const coil = new THREE.Mesh(
      createTaperedTubeGeometry(c, { tubularSegments: 32, radialSegments: 8, radiusFn: () => 0.042 }),
      tubuleMat
    );
    tagPart(coil, { hotspotId: 'seminiferous_tubules', role: 'internal' });
    macroGroup.add(coil);
  }

  // Crescent Epididymis (Head atop testis -> Body down medial/posterior side -> Tail curving into Vas Deferens)
  const epiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 0.88, 0.08),
    new THREE.Vector3(0.28, 0.82, 0.1),
    new THREE.Vector3(0.62, 0.32, 0.08),
    new THREE.Vector3(0.62, -0.45, 0.06),
    new THREE.Vector3(0.32, -1.18, 0.04),
  ]);
  const epiMesh = new THREE.Mesh(
    createTaperedTubeGeometry(epiCurve, {
      tubularSegments: 42,
      radialSegments: 14,
      radiusFn: (u) => {
        if (u < 0.25) return 0.24 - u * 0.2; // Thick head of epididymis
        return THREE.MathUtils.lerp(0.19, 0.11, (u - 0.25) / 0.75);
      },
    }),
    epiMat
  );
  tagPart(epiMesh, { hotspotId: 'epididymis', role: 'internal' });
  macroGroup.add(epiMesh);

  // Vas Deferens ascending from epididymal tail upward toward pelvic duct
  const vasCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, -1.18, 0.04),
    new THREE.Vector3(0.84, -0.82, 0.02),
    new THREE.Vector3(0.92, 0.15, 0.0),
    new THREE.Vector3(0.86, 1.15, -0.02),
    new THREE.Vector3(1.18, 1.72, -0.08),
  ]);
  const vasMesh = new THREE.Mesh(
    createTaperedTubeGeometry(vasCurve, {
      tubularSegments: 40,
      radialSegments: 12,
      radiusFn: (u) => 0.095 + Math.sin(u * Math.PI) * 0.02,
    }),
    ductMat
  );
  tagPart(vasMesh, { hotspotId: 'vas_deferens', role: 'internal' });
  macroGroup.add(vasMesh);

  // Maturing sperm transport particle stream through Epididymis & Vas Deferens
  const fullTransportCurve = new THREE.CatmullRomCurve3([
    ...epiCurve.getPoints(10),
    ...vasCurve.getPoints(12).slice(1),
  ]);
  const spermStream = createParticleFlow(fullTransportCurve, {
    count: 42,
    radius: 0.038,
    color: 0x7bd4ff,
    secondaryColor: 0xe6fbff,
    jitter: 0.035,
    emissiveIntensity: 1.1,
  });
  macroGroup.add(spermStream.mesh);

  // ---- MICRO INSET ZONE: Seminiferous Tubule Cross-Section & Motile Spermatozoa (x = +1.95) ----
  const microPos = new THREE.Vector3(1.95, 0.05, 0);
  group.add(createMicroInsetFrame(microPos, 1.44, '#4f94c4'));
  group.add(createConnectorBeam(new THREE.Vector3(-1.32, -0.08, 0.18), new THREE.Vector3(0.56, 0.12, 0.05), '#4f94c4'));

  const microGroup = new THREE.Group();
  microGroup.position.copy(microPos);
  group.add(microGroup);

  // Outer basement membrane torus of tubule cross-section
  const wallRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.075, 14, 48),
    createTissueMaterial({ color: '#c48d72', accent: '#754632', roughness: 0.42 })
  );
  tagPart(wallRing, { hotspotId: 'spermatogenesis_micro', role: 'internal' });
  microGroup.add(wallRing);

  // Concentric Differentiation Layers:
  // Layer 1 (outermost): Diploid Spermatogonia (2n)
  const goniaMat = createTissueMaterial({ color: '#396d9c', accent: '#173654', roughness: 0.34, clearcoat: 0.55 });
  // Layer 2 (middle): Meiotic Spermatocytes
  const cyteMat = createTissueMaterial({ color: '#4ea8c9', accent: '#1f5a73', roughness: 0.32, clearcoat: 0.55 });
  // Layer 3 (inner): Haploid Spermatids (1n)
  const tidMat = createTissueMaterial({ color: '#7ad7e8', accent: '#358899', roughness: 0.28, clearcoat: 0.6 });

  const germCells = [];
  const layerConfigs = [
    { count: 16, radius: 1.0, size: 0.125, mat: goniaMat },
    { count: 14, radius: 0.78, size: 0.105, mat: cyteMat },
    { count: 12, radius: 0.58, size: 0.078, mat: tidMat },
  ];
  layerConfigs.forEach((cfg, layerIdx) => {
    for (let i = 0; i < cfg.count; i++) {
      const ang = (i / cfg.count) * Math.PI * 2 + layerIdx * 0.22;
      const cell = new THREE.Mesh(new THREE.SphereGeometry(cfg.size, 14, 12), cfg.mat);
      cell.position.set(Math.cos(ang) * cfg.radius, Math.sin(ang) * cfg.radius, 0.08 + (layerIdx % 2) * 0.04);
      cell.userData = { baseR: cfg.radius, ang, layerIdx };
      tagPart(cell, { hotspotId: 'spermatogenesis_micro', role: 'internal' });
      microGroup.add(cell);
      germCells.push(cell);
    }
  });

  // Animated 3D Spermatozoa (head + glowing mitochondrial midpiece + undulating flagellum) swimming in lumen!
  const spermHeadMat = new THREE.MeshStandardMaterial({
    color: 0xeaf8ff,
    emissive: 0x6ac8f5,
    emissiveIntensity: 0.65,
    roughness: 0.22,
  });
  const midpieceMat = new THREE.MeshStandardMaterial({
    color: 0xf0be59,
    emissive: 0xd49228,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x9be2ff });

  function createSperm3D() {
    const sg = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), spermHeadMat);
    head.scale.set(0.75, 1.35, 0.65);
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.075, 8), midpieceMat);
    mid.position.y = -0.095;

    // 7-segment articulated flagellum tail for fluid swimming wave
    const segs = [];
    for (let k = 0; k < 7; k++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.013 - k * 0.0014, 0.011 - k * 0.0014, 0.062, 6), tailMat);
      seg.position.y = -0.15 - k * 0.055;
      sg.add(seg);
      segs.push(seg);
    }
    sg.add(head, mid);
    tagPart(sg, { hotspotId: 'spermatogenesis_micro', role: 'internal' });
    return { group: sg, segs };
  }

  const swimmers = [];
  for (let i = 0; i < 8; i++) {
    const spObj = createSperm3D();
    spObj.orbitR = 0.14 + (i % 3) * 0.13;
    spObj.angOff = (i / 8) * Math.PI * 2;
    spObj.speedDir = i % 2 === 0 ? 1 : -0.85;
    spObj.zOff = 0.12 + ((i % 3) - 1) * 0.08;
    microGroup.add(spObj.group);
    swimmers.push(spObj);
  }

  return {
    group,
    period: 6.5,
    update(simTime, _phase, params) {
      const hormone = params.hormone ?? 1.0;
      const tempC = params.tempC ?? 34.5;
      const heatFactor = tempC > 35.8 ? Math.max(0.25, 1 - (tempC - 35.8) * 0.28) : 1.0;
      const vigor = THREE.MathUtils.clamp(hormone * heatFactor, 0.2, 1.5);

      // Update macro transport particle stream
      spermStream.update(simTime * 0.14 * vigor, {
        activeRatio: THREE.MathUtils.clamp(vigor * 0.85, 0.25, 1.0),
        colorTransition: true,
      });

      // Subtle concentric mitotic/meiotic pulsing wave moving inward along epithelium
      germCells.forEach((c) => {
        const wave = Math.sin(simTime * 2.6 * vigor - c.userData.layerIdx * 1.1 + c.userData.ang * 2);
        c.scale.setScalar(1 + wave * 0.09);
      });

      // Motile spermatozoa swim around central tubule lumen with undulating sinusoidal flagella
      const activeSwimmers = Math.max(2, Math.round(THREE.MathUtils.clamp(vigor, 0.25, 1.0) * swimmers.length));
      swimmers.forEach((sw, idx) => {
        sw.group.visible = idx < activeSwimmers;
        if (!sw.group.visible) return;

        const theta = sw.angOff + simTime * 0.95 * vigor * sw.speedDir;
        const r = sw.orbitR + Math.sin(simTime * 1.8 + idx) * 0.04;
        sw.group.position.set(Math.cos(theta) * r, Math.sin(theta) * r, sw.zOff);
        // Point head along tangent of swimming orbit
        sw.group.rotation.z = theta + (sw.speedDir > 0 ? 0 : Math.PI);

        // Sinusoidal flagellum wave
        sw.segs.forEach((seg, k) => {
          const amp = (0.012 + k * 0.008) * Math.min(1.25, vigor);
          seg.position.x = Math.sin(simTime * 13 * vigor - k * 0.85 + idx) * amp;
        });
      });
    },
  };
}
