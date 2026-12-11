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
 * Specimen 04: Kidney Coronal Cutaway & Nephron Ultrafiltration
 * Left zone: Sculpted bean-shaped kidney with anterior cutaway shell, cortex, 6 renal pyramids, calyces, pelvis, ureter, renal artery & vein.
 * Right zone: Magnified single nephron — afferent/efferent arteriole, tangled glomerulus inside Bowman's capsule, proximal convoluted tubule, Loop of Henle, and collecting duct.
 */
export function buildKidneySpecimen() {
  const group = new THREE.Group();

  // ---- MACRO ZONE (x = -1.25) ----
  const macroGroup = new THREE.Group();
  macroGroup.position.set(-1.25, 0.05, 0);
  group.add(macroGroup);

  const cortexMat = createTissueMaterial({
    color: '#9c3e3a',
    accent: '#4f1816',
    pattern: 'tissue',
    roughness: 0.36,
    clearcoat: 0.56,
    side: THREE.DoubleSide,
  });
  const medullaMat = createTissueMaterial({
    color: '#732428',
    accent: '#3b0e12',
    pattern: 'muscle',
    roughness: 0.42,
    clearcoat: 0.38,
  });
  const pelvisMat = createTissueMaterial({
    color: '#e0c794',
    accent: '#9c804c',
    roughness: 0.44,
    clearcoat: 0.34,
  });
  const arteryMat = createTissueMaterial({ color: '#cf3442', accent: '#69121a', roughness: 0.3, clearcoat: 0.55 });
  const veinMat = createTissueMaterial({ color: '#3562a6', accent: '#193259', roughness: 0.32, clearcoat: 0.5 });

  // Kidney bean deformation helper
  const beanDeform = (v) => {
    v.x *= 0.85;
    v.y *= 1.48;
    v.z *= 0.65;
    // Medial hilum concavity on right side (+x)
    if (v.x > 0.05) {
      const midWeight = Math.exp(-v.y * v.y * 1.45);
      v.x -= midWeight * 0.48;
    }
    // Slight C-curve outer convex bulge on left (-x)
    v.x -= (1 - Math.min(1, Math.abs(v.y) / 1.48)) * 0.08;
  };

  // Posterior solid coronal half
  const backGeo = createSculptedGeometry(1.05, 40, 32, (v) => {
    beanDeform(v);
    if (v.z > 0.02) v.z = 0.02;
  });
  const backBody = new THREE.Mesh(backGeo, cortexMat);
  tagPart(backBody, { hotspotId: 'renal_cortex', role: 'internal' });
  macroGroup.add(backBody);

  // Anterior outer capsule shell (cutaway/translucent toggle)
  const frontGeo = new THREE.SphereGeometry(1.06, 40, 30, -Math.PI * 0.02, Math.PI * 1.04);
  const fp = frontGeo.attributes.position;
  const tv = new THREE.Vector3();
  for (let i = 0; i < fp.count; i++) {
    tv.fromBufferAttribute(fp, i);
    beanDeform(tv);
    fp.setXYZ(i, tv.x, tv.y, tv.z);
  }
  frontGeo.computeVertexNormals();
  const frontShell = new THREE.Mesh(frontGeo, cortexMat.clone());
  frontShell.position.z = 0.03;
  tagPart(frontShell, { hotspotId: 'renal_cortex', role: 'outerShell' });
  macroGroup.add(frontShell);

  // 6 Medullary Renal Pyramids fanned around renal pelvis
  const pyramidAngles = [1.15, 0.72, 0.28, -0.18, -0.65, -1.08];
  pyramidAngles.forEach((ang) => {
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 16), medullaMat);
    const rx = -0.15 - Math.cos(ang) * 0.44;
    const ry = Math.sin(ang) * 0.88;
    pyr.position.set(rx, ry, 0.08);
    // Point apex toward hilum (+0.2, 0)
    pyr.rotation.z = Math.atan2(-ry, 0.2 - rx) - Math.PI / 2;
    pyr.scale.set(1, 1, 0.45);
    tagPart(pyr, { hotspotId: 'renal_cortex', role: 'internal' });
    macroGroup.add(pyr);
  });

  // Renal Pelvis & Ureter
  const pelvisCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.25, 0.1),
    new THREE.Vector3(0.24, -0.05, 0.08),
    new THREE.Vector3(0.55, -0.45, 0.06),
    new THREE.Vector3(0.62, -1.65, 0.02),
  ]);
  const pelvisTube = new THREE.Mesh(
    createTaperedTubeGeometry(pelvisCurve, {
      tubularSegments: 36,
      radialSegments: 14,
      radiusFn: (u) => (u < 0.35 ? 0.26 - u * 0.25 : 0.11),
    }),
    pelvisMat
  );
  tagPart(pelvisTube, { hotspotId: 'renal_pelvis', role: 'internal' });
  macroGroup.add(pelvisTube);

  // Renal Artery & Renal Vein entering Hilum
  const renalArtCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.15, 0.35, -0.08),
    new THREE.Vector3(0.45, 0.22, 0.06),
    new THREE.Vector3(-0.05, 0.28, 0.12),
    new THREE.Vector3(-0.48, 0.72, 0.12),
  ]);
  const renalArt = new THREE.Mesh(
    createTaperedTubeGeometry(renalArtCurve, { tubularSegments: 28, radialSegments: 12, radiusFn: (u) => THREE.MathUtils.lerp(0.14, 0.06, u) }),
    arteryMat
  );
  macroGroup.add(renalArt);

  const renalVeinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.45, -0.58, 0.12),
    new THREE.Vector3(0.05, -0.08, 0.14),
    new THREE.Vector3(0.52, -0.02, 0.12),
    new THREE.Vector3(1.15, 0.05, 0.05),
  ]);
  const renalVein = new THREE.Mesh(
    createTaperedTubeGeometry(renalVeinCurve, { tubularSegments: 28, radialSegments: 12, radiusFn: (u) => THREE.MathUtils.lerp(0.07, 0.15, u) }),
    veinMat
  );
  macroGroup.add(renalVein);

  const macroBloodIn = createParticleFlow(renalArtCurve, { count: 16, radius: 0.045, color: 0xff5263, jitter: 0.03 });
  const macroBloodOut = createParticleFlow(renalVeinCurve, { count: 16, radius: 0.045, color: 0x569eff, jitter: 0.03 });
  const macroUrineOut = createParticleFlow(pelvisCurve, { count: 18, radius: 0.044, color: 0xf5d76e, jitter: 0.04 });
  macroGroup.add(macroBloodIn.mesh, macroBloodOut.mesh, macroUrineOut.mesh);

  // ---- MICRO INSET ZONE: Nephron Unit (x = +1.95) ----
  const microPos = new THREE.Vector3(1.95, 0.08, 0);
  group.add(createMicroInsetFrame(microPos, 1.45, '#c95c4e'));
  group.add(createConnectorBeam(new THREE.Vector3(-1.45, 0.78, 0.18), new THREE.Vector3(0.58, 0.35, 0.05), '#c95c4e'));

  const microGroup = new THREE.Group();
  microGroup.position.copy(microPos);
  group.add(microGroup);

  // Bowman's Capsule (translucent cup around Glomerulus)
  const bowmanMat = new THREE.MeshPhysicalMaterial({
    color: 0xeed9b0,
    roughness: 0.25,
    transparent: true,
    opacity: 0.42,
    clearcoat: 0.65,
    side: THREE.DoubleSide,
  });
  const bowman = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20, 0, Math.PI * 1.55), bowmanMat);
  bowman.position.set(-0.42, 0.72, 0.06);
  bowman.rotation.z = -0.6;
  tagPart(bowman, { hotspotId: 'glomerulus', role: 'internal' });
  microGroup.add(bowman);

  // Glomerular Capillary Knot (knotted glowing red arterial coil inside Bowman's capsule)
  const glomPts = [];
  for (let i = 0; i <= 26; i++) {
    const t = (i / 26) * Math.PI * 4;
    glomPts.push(new THREE.Vector3(
      -0.42 + Math.cos(t) * 0.19 + Math.sin(t * 2.5) * 0.06,
      0.72 + Math.sin(t) * 0.18,
      0.08 + Math.sin(t * 1.5) * 0.12
    ));
  }
  const glomCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, 0.96, 0.05),
    ...glomPts,
    new THREE.Vector3(-0.98, 0.42, 0.05),
  ]);
  const glomMesh = new THREE.Mesh(
    createTaperedTubeGeometry(glomCurve, { tubularSegments: 90, radialSegments: 8, radiusFn: () => 0.042 }),
    arteryMat
  );
  tagPart(glomMesh, { hotspotId: 'glomerulus', role: 'internal' });
  microGroup.add(glomMesh);

  // Nephron Tubule Path: Bowman -> Proximal Convoluted -> Descending Loop of Henle -> Ascending -> Distal -> Collecting Duct
  const nephronCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.68, 0.06),
    new THREE.Vector3(0.24, 0.85, 0.12),
    new THREE.Vector3(0.18, 0.52, 0.16),
    new THREE.Vector3(0.38, 0.34, 0.1),
    new THREE.Vector3(0.08, -0.05, 0.06),
    new THREE.Vector3(0.06, -0.95, 0.06),  // Bottom hairpin of Loop of Henle
    new THREE.Vector3(0.24, -1.06, 0.06),
    new THREE.Vector3(0.42, -0.92, 0.06),
    new THREE.Vector3(0.44, 0.05, 0.08),   // Thick ascending limb
    new THREE.Vector3(0.65, 0.48, 0.12),   // Distal convoluted
    new THREE.Vector3(0.84, 0.32, 0.06),   // Joins Collecting Duct
    new THREE.Vector3(0.86, -0.45, 0.06),
    new THREE.Vector3(0.86, -1.12, 0.06),
  ]);
  const tubuleMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6be78,
    roughness: 0.32,
    transparent: true,
    opacity: 0.62,
    clearcoat: 0.5,
  });
  const tubuleMesh = new THREE.Mesh(
    createTaperedTubeGeometry(nephronCurve, {
      tubularSegments: 110,
      radialSegments: 10,
      radiusFn: (u) => {
        if (u > 0.32 && u < 0.56) return 0.046; // Thin Loop of Henle
        if (u > 0.82) return 0.088;             // Wider Collecting Duct
        return 0.068;
      },
    }),
    tubuleMat
  );
  tagPart(tubuleMesh, { hotspotId: 'henle_loop', role: 'internal' });
  microGroup.add(tubuleMesh);

  // Micro Flows: Glomerular Blood, Filtrate (turns from pale cyan-white to concentrated gold-amber with ADH!), Water Reabsorption droplets
  const glomBlood = createParticleFlow(glomCurve, { count: 28, radius: 0.036, color: 0xff5a66, jitter: 0.01 });
  const filtrateFlow = createParticleFlow(nephronCurve, {
    count: 42,
    radius: 0.042,
    color: 0xb8f2ff,
    secondaryColor: 0xf2b705,
    jitter: 0.015,
    emissiveIntensity: 1.0,
  });
  microGroup.add(glomBlood.mesh, filtrateFlow.mesh);

  // Water reabsorption droplets exiting collecting duct back to interstitium (driven by ADH)
  const reabsorbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.86, -0.25, 0.08),
    new THREE.Vector3(0.64, -0.35, 0.24),
    new THREE.Vector3(0.42, -0.52, 0.28),
  ]);
  const waterReabsorb = createParticleFlow(reabsorbCurve, { count: 14, radius: 0.032, color: 0x62d9ff, jitter: 0.14 });
  microGroup.add(waterReabsorb.mesh);

  return {
    group,
    period: 6.5,
    update(simTime, _phase, params) {
      const gfr = params.gfr ?? 1.0;
      const adh = params.adh ?? 0.8;

      macroBloodIn.update(simTime * 0.28 * gfr);
      macroBloodOut.update(simTime * 0.28 * gfr);
      // Higher ADH -> less volume but richer amber urine color
      const urineVolRatio = THREE.MathUtils.clamp(1.2 - adh * 0.45, 0.32, 1.0);
      macroUrineOut.mesh.material.emissive.setRGB(0.95, THREE.MathUtils.lerp(0.92, 0.62, adh / 1.6), THREE.MathUtils.lerp(0.65, 0.08, adh / 1.6));
      macroUrineOut.update(simTime * 0.18 * gfr, { activeRatio: urineVolRatio });

      glomBlood.update(simTime * 0.22 * gfr);
      filtrateFlow.update(simTime * 0.12 * gfr, { colorTransition: true });
      waterReabsorb.update(simTime * 0.35 * adh, { activeRatio: THREE.MathUtils.clamp(adh / 1.4, 0.15, 1.0) });

      // Subtle glomerular pressure pulsation
      glomMesh.scale.setScalar(1 + Math.sin(simTime * 4.2) * 0.025 * gfr);
    },
  };
}
