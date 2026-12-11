import * as THREE from 'three';
import {
  createTissueMaterial,
  createTaperedTubeGeometry,
  createParticleFlow,
  tagPart,
} from '../engine/GeoHelpers.js';

/**
 * Specimen 03: Gastric Motility & Acid Digestion
 * Sculpted anatomical J-shaped stomach built from a custom centerline tube with
 * animated travelling peristaltic wave rings, interior rugae folds, glowing HCl acid secretion,
 * and sphincter-regulated chyme propulsion into the duodenum.
 */
export function buildStomachSpecimen() {
  const group = new THREE.Group();

  const outerMat = createTissueMaterial({
    color: '#d47f66',
    accent: '#7a3524',
    pattern: 'muscle',
    roughness: 0.36,
    clearcoat: 0.54,
    side: THREE.DoubleSide,
  });
  const innerRugaeMat = createTissueMaterial({
    color: '#b84942',
    accent: '#631a18',
    pattern: 'spongy',
    roughness: 0.44,
    clearcoat: 0.58,
    side: THREE.DoubleSide,
  });
  const duoMat = createTissueMaterial({
    color: '#cfa07a',
    accent: '#7a5236',
    roughness: 0.42,
    clearcoat: 0.4,
  });

  // Anatomical J-shaped stomach centerline: Esophagus -> Cardia -> Body -> Antrum -> Pylorus -> Duodenum
  const stomachCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 2.05, -0.05),  // Esophagus top
    new THREE.Vector3(-0.42, 1.32, 0.02),   // Cardia / LES
    new THREE.Vector3(-0.88, 0.72, 0.05),   // Fundus / Upper body
    new THREE.Vector3(-0.72, -0.25, 0.08),  // Greater curvature body
    new THREE.Vector3(-0.08, -0.92, 0.06),  // Angular incisure / Antrum
    new THREE.Vector3(0.76, -0.78, 0.02),   // Pyloric antrum
    new THREE.Vector3(1.26, -0.28, -0.04),  // Pyloric sphincter
    new THREE.Vector3(1.62, -0.35, -0.14),  // Duodenal bulb
    new THREE.Vector3(1.66, -1.18, -0.18),  // Descending duodenum
  ]);

  const baseRadiusFn = (u) => {
    if (u < 0.14) return 0.17; // Esophagus
    if (u < 0.22) return THREE.MathUtils.lerp(0.17, 0.55, (u - 0.14) / 0.08);
    if (u < 0.56) return 0.55 + Math.sin(((u - 0.22) / 0.34) * Math.PI) * 0.34; // Wide body
    if (u < 0.78) return THREE.MathUtils.lerp(0.55, 0.21, (u - 0.56) / 0.22); // Taper to pylorus
    if (u < 0.83) return 0.14; // Pyloric sphincter pinch
    return 0.21; // Duodenum
  };

  // Build dynamic half-tube (posterior inner wall) + anterior shell (outer wall) so peristaltic waves visibly deform!
  const T_SEGS = 76;
  const R_SEGS = 20;
  const frames = stomachCurve.computeFrenetFrames(T_SEGS, false);
  const centerPts = [];
  for (let i = 0; i <= T_SEGS; i++) {
    centerPts.push(stomachCurve.getPointAt(i / T_SEGS));
  }

  function buildDynamicHalfStomach(startAngle, endAngle, mat, thicknessOffset = 0, isRugae = false) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= T_SEGS; i++) {
      const u = i / T_SEGS;
      for (let j = 0; j <= R_SEGS; j++) {
        positions.push(0, 0, 0);
        uvs.push(u * 5, j / R_SEGS);
      }
    }
    for (let i = 1; i <= T_SEGS; i++) {
      for (let j = 1; j <= R_SEGS; j++) {
        const a = (R_SEGS + 1) * (i - 1) + (j - 1);
        const b = (R_SEGS + 1) * i + (j - 1);
        const c = (R_SEGS + 1) * i + j;
        const d = (R_SEGS + 1) * (i - 1) + j;
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

    const mesh = new THREE.Mesh(geo, mat);

    function updateWave(wavePos, waveAmp, pylorusOpen) {
      const pos = geo.attributes.position;
      let ptr = 0;
      for (let i = 0; i <= T_SEGS; i++) {
        const u = i / T_SEGS;
        const P = centerPts[i];
        const N = frames.normals[i];
        const B = frames.binormals[i];

        let r = baseRadiusFn(u) + thicknessOffset;

        // Peristaltic ring constriction travelling from body (u=0.25) to pylorus (u=0.80)
        if (u > 0.22 && u < 0.82) {
          const dist = Math.abs(u - wavePos);
          const pinch = Math.exp(-dist * dist * 165) * 0.38 * waveAmp;
          r *= 1 - pinch;
        }
        // Pylorus opens rhythmically as chyme passes
        if (u > 0.77 && u < 0.85) {
          r *= 0.8 + pylorusOpen * 0.55;
        }

        for (let j = 0; j <= R_SEGS; j++) {
          const t = j / R_SEGS;
          const ang = THREE.MathUtils.lerp(startAngle, endAngle, t);
          const rugaeBump = isRugae && u > 0.2 && u < 0.78
            ? Math.sin(t * Math.PI * 10 + u * 22) * 0.032
            : 0;
          const rr = Math.max(0.05, r + rugaeBump);

          const cos = Math.cos(ang);
          const sin = Math.sin(ang);
          const nx = cos * N.x + sin * B.x;
          const ny = cos * N.y + sin * B.y;
          const nz = cos * N.z + sin * B.z;

          pos.setXYZ(ptr++, P.x + rr * nx, P.y + rr * ny, P.z + rr * nz);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }

    updateWave(0.45, 0.8, 0.2);
    return { mesh, updateWave };
  }

  // Posterior inner chamber wall (always visible in cutaway)
  const backWall = buildDynamicHalfStomach(Math.PI * 0.15, Math.PI * 1.15, innerRugaeMat, -0.02, true);
  tagPart(backWall.mesh, { hotspotId: 'rugae', role: 'internal' });
  group.add(backWall.mesh);

  const backSerosa = buildDynamicHalfStomach(Math.PI * 0.15, Math.PI * 1.15, outerMat, 0.03, false);
  tagPart(backSerosa.mesh, { hotspotId: 'antrum', role: 'internal' });
  group.add(backSerosa.mesh);

  // Anterior outer shell (hidden in cutaway, translucent in translucent mode)
  const frontShell = buildDynamicHalfStomach(-Math.PI * 0.85, Math.PI * 0.15, outerMat.clone(), 0.03, false);
  tagPart(frontShell.mesh, { hotspotId: 'antrum', role: 'outerShell' });
  group.add(frontShell.mesh);

  // Sphincter Muscular Rings (Cardia & Pylorus)
  const sphincterMat = createTissueMaterial({ color: '#d45a4a', accent: '#6b1d14', pattern: 'muscle', roughness: 0.35 });
  const cardiaRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 12, 28), sphincterMat);
  cardiaRing.position.set(-0.42, 1.32, 0.02);
  cardiaRing.rotation.x = Math.PI / 2;
  tagPart(cardiaRing, { hotspotId: 'cardia', role: 'internal' });
  group.add(cardiaRing);

  const pylorusRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.06, 12, 28), sphincterMat.clone());
  pylorusRing.position.set(1.26, -0.28, -0.04);
  pylorusRing.rotation.set(0.3, 0.65, Math.PI * 0.35);
  tagPart(pylorusRing, { hotspotId: 'pylorus', role: 'internal' });
  group.add(pylorusRing);

  // Duodenum reference collar
  const duoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.28, -0.28, -0.04),
    new THREE.Vector3(1.62, -0.36, -0.14),
    new THREE.Vector3(1.68, -1.24, -0.18),
  ]);
  const duoTube = new THREE.Mesh(
    createTaperedTubeGeometry(duoCurve, { tubularSegments: 24, radialSegments: 14, radiusFn: () => 0.21 }),
    duoMat
  );
  tagPart(duoTube, { hotspotId: 'pylorus', role: 'internal' });
  group.add(duoTube);

  // Food Bolus -> Chyme Particle Flow (turns from warm amber food to luminous golden-green digested chyme)
  const chymeFlow = createParticleFlow(stomachCurve, {
    count: 54,
    radius: 0.068,
    color: 0xf0b254,
    secondaryColor: 0xcbe86b,
    jitter: 0.14,
    emissiveIntensity: 0.85,
  });
  group.add(chymeFlow.mesh);

  // Gastric Acid (HCl) Droplets secreting from mucosa walls into lumen
  const acidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, 0.55, 0.08),
    new THREE.Vector3(-0.72, -0.18, 0.12),
    new THREE.Vector3(-0.1, -0.78, 0.1),
    new THREE.Vector3(0.62, -0.68, 0.08),
  ]);
  const acidParticles = createParticleFlow(acidCurve, {
    count: 34,
    radius: 0.034,
    color: 0x7aff9c,
    jitter: 0.24,
    emissiveIntensity: 1.35,
  });
  group.add(acidParticles.mesh);

  let wavePhase = 0;

  return {
    group,
    period: 6.5,
    update(simTime, _phase, params, dt) {
      const motility = params.motility ?? 1.0;
      const acidLevel = params.acidLevel ?? 1.0;

      wavePhase = (wavePhase + dt * 0.28 * motility) % 1;
      const waveU = 0.24 + wavePhase * 0.58; // Sweeps from fundus to pylorus
      const pylorusOpen = wavePhase > 0.72 ? Math.sin(((wavePhase - 0.72) / 0.28) * Math.PI) : 0;

      backWall.updateWave(waveU, motility, pylorusOpen);
      backSerosa.updateWave(waveU, motility, pylorusOpen);
      frontShell.updateWave(waveU, motility, pylorusOpen);

      pylorusRing.scale.setScalar(0.88 + pylorusOpen * 0.28);
      cardiaRing.scale.setScalar(1 + Math.sin(simTime * 1.6) * 0.04);

      chymeFlow.update(simTime * 0.085 * motility, { colorTransition: true });
      acidParticles.update(simTime * 0.22 * acidLevel, {
        activeRatio: THREE.MathUtils.clamp(acidLevel / 1.4, 0.25, 1.0),
        pulseScale: 0.75 + acidLevel * 0.35,
      });
    },
  };
}
