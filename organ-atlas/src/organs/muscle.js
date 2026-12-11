import * as THREE from 'three';
import {
  createTissueMaterial,
  createSculptedGeometry,
  createTaperedTubeGeometry,
  createMicroInsetFrame,
  createConnectorBeam,
  tagPart,
} from '../engine/GeoHelpers.js';

/**
 * Specimen 06: Biceps Lever & Sarcomere Sliding Filament Mechanism
 * Left zone: Humerus, elbow hinge joint, pivoting radius/ulna forearm, and bulging striated biceps brachii + tendons.
 * Right inset: Magnified sarcomere showing two movable Z-discs, thin actin filaments sliding inward
 *   over central thick myosin filament with actively rowing myosin cross-bridge heads & glowing ATP bursts.
 */
export function buildMuscleSpecimen() {
  const group = new THREE.Group();

  // ---- MACRO ZONE (x = -1.2) ----
  const macroGroup = new THREE.Group();
  macroGroup.position.set(-1.2, 0.0, 0);
  group.add(macroGroup);

  const boneMat = createTissueMaterial({
    color: '#e8e0cf',
    accent: '#b8aa90',
    roughness: 0.42,
    clearcoat: 0.25,
    bumpScale: 0.025,
  });
  const muscleMat = createTissueMaterial({
    color: '#b83c38',
    accent: '#5c1412',
    pattern: 'muscle',
    roughness: 0.38,
    clearcoat: 0.48,
    bumpScale: 0.05,
    side: THREE.DoubleSide,
  });
  const tendonMat = createTissueMaterial({
    color: '#ded7ca',
    accent: '#a39988',
    pattern: 'muscle',
    roughness: 0.35,
    clearcoat: 0.4,
  });

  // Upper Arm Bone: Humerus (vertical fixed bone)
  const humerusCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 1.82, 0),
    new THREE.Vector3(-0.22, 0.5, 0),
    new THREE.Vector3(-0.22, -0.78, 0),
  ]);
  const humerus = new THREE.Mesh(
    createTaperedTubeGeometry(humerusCurve, {
      tubularSegments: 28,
      radialSegments: 14,
      radiusFn: (u) => {
        if (u < 0.14 || u > 0.86) return 0.22; // Proximal & distal condyles
        return 0.135;
      },
    }),
    boneMat
  );
  tagPart(humerus, { hotspotId: 'elbow_joint', role: 'internal' });
  macroGroup.add(humerus);

  // Elbow Joint Capsule
  const elbowSphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), boneMat);
  elbowSphere.position.set(-0.22, -0.82, 0);
  tagPart(elbowSphere, { hotspotId: 'elbow_joint', role: 'internal' });
  macroGroup.add(elbowSphere);

  // Forearm Pivot Group (Radius + Ulna rotating smoothly around elbow)
  const forearmPivot = new THREE.Group();
  forearmPivot.position.set(-0.22, -0.82, 0);
  macroGroup.add(forearmPivot);

  const radiusCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.06),
    new THREE.Vector3(0.85, -0.1, 0.06),
    new THREE.Vector3(1.62, -0.15, 0.04),
  ]);
  const ulnaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, -0.08, -0.06),
    new THREE.Vector3(0.82, -0.22, -0.05),
    new THREE.Vector3(1.6, -0.24, -0.04),
  ]);
  const radiusBone = new THREE.Mesh(
    createTaperedTubeGeometry(radiusCurve, { tubularSegments: 22, radialSegments: 12, radiusFn: (u) => 0.09 + u * 0.025 }),
    boneMat
  );
  const ulnaBone = new THREE.Mesh(
    createTaperedTubeGeometry(ulnaCurve, { tubularSegments: 22, radialSegments: 12, radiusFn: (u) => 0.11 - u * 0.03 }),
    boneMat
  );
  tagPart(radiusBone, { hotspotId: 'elbow_joint', role: 'internal' });
  tagPart(ulnaBone, { hotspotId: 'elbow_joint', role: 'internal' });
  forearmPivot.add(radiusBone, ulnaBone);

  // Biceps Brachii Belly (posterior fascicles + anterior outer epimysium shell)
  const bicepsAnchor = new THREE.Group();
  bicepsAnchor.position.set(0.06, 0.62, 0.08);
  macroGroup.add(bicepsAnchor);

  const bicepsGeo = createSculptedGeometry(0.38, 28, 24, (v) => {
    v.x *= 0.85;
    v.y *= 2.45;
    v.z *= 0.88;
  });
  const bicepsBelly = new THREE.Mesh(bicepsGeo, muscleMat);
  tagPart(bicepsBelly, { hotspotId: 'biceps_belly', role: 'internal' });
  bicepsAnchor.add(bicepsBelly);

  // Outer fascia / epimysium sheath (toggles with ViewMode)
  const fasciaMat = createTissueMaterial({
    color: '#d98a7c',
    accent: '#8a463c',
    roughness: 0.32,
    clearcoat: 0.6,
    side: THREE.DoubleSide,
  });
  const fasciaShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.41, 24, 20, -Math.PI * 0.1, Math.PI * 1.2),
    fasciaMat
  );
  fasciaShell.scale.set(0.88, 2.48, 0.92);
  tagPart(fasciaShell, { hotspotId: 'biceps_belly', role: 'outerShell' });
  bicepsAnchor.add(fasciaShell);

  // Exposed internal muscle fascicle fiber bundles visible when cutaway
  for (let i = -1; i <= 1; i++) {
    const fascicle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.55, 12), muscleMat.clone());
    fascicle.position.set(i * 0.13, 0, 0.16);
    tagPart(fascicle, { hotspotId: 'biceps_belly', role: 'internal' });
    bicepsAnchor.add(fascicle);
  }

  // Dynamic Distal Biceps Tendon linking muscle belly to radial tuberosity
  const distalTendon = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 1.0, 12), tendonMat);
  tagPart(distalTendon, { hotspotId: 'elbow_joint', role: 'internal' });
  macroGroup.add(distalTendon);

  // Proximal shoulder tendon
  const proxTendon = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.55, 12), tendonMat);
  proxTendon.position.set(-0.08, 1.56, 0.05);
  proxTendon.rotation.z = 0.28;
  macroGroup.add(proxTendon);

  // ---- MICRO INSET ZONE: Sarcomere Sliding Filament Unit (x = +1.95) ----
  const microPos = new THREE.Vector3(1.95, 0.05, 0);
  group.add(createMicroInsetFrame(microPos, 1.42, '#d46a4c'));
  group.add(createConnectorBeam(new THREE.Vector3(-0.95, 0.55, 0.25), new THREE.Vector3(0.58, 0.15, 0.05), '#d46a4c'));

  const microGroup = new THREE.Group();
  microGroup.position.copy(microPos);
  group.add(microGroup);

  const zDiscMat = new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.35, metalness: 0.25 });
  const actinMat = new THREE.MeshStandardMaterial({ color: 0x58c4dd, emissive: 0x1a5c70, emissiveIntensity: 0.35, roughness: 0.28 });
  const myosinMat = new THREE.MeshStandardMaterial({ color: 0xd94a58, emissive: 0x6b1520, emissiveIntensity: 0.35, roughness: 0.3 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf0b254, emissive: 0xd48b24, emissiveIntensity: 0.55, roughness: 0.25 });

  // Central M-line & 3 Thick Myosin Filaments (fixed in center)
  const mLine = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.55, 0.12), zDiscMat);
  tagPart(mLine, { hotspotId: 'sarcomere_micro', role: 'internal' });
  microGroup.add(mLine);

  const myosinYs = [-0.46, 0, 0.46];
  const crossBridgeHeads = [];

  myosinYs.forEach((y) => {
    const thick = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 1.48, 12), myosinMat);
    thick.rotation.z = Math.PI / 2;
    thick.position.set(0, y, 0.06);
    tagPart(thick, { hotspotId: 'myosin_head', role: 'internal' });
    microGroup.add(thick);

    // Rowing Myosin Heads projecting upward and downward on both halves
    [-0.58, -0.36, -0.16, 0.16, 0.36, 0.58].forEach((x, idx) => {
      [-1, 1].forEach((dir) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, y + dir * 0.04, 0.06);

        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8), headMat);
        neck.position.y = dir * 0.06;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), headMat);
        bulb.position.y = dir * 0.12;
        pivot.add(neck, bulb);

        pivot.userData = { side: Math.sign(x), dir, idx };
        tagPart(pivot, { hotspotId: 'myosin_head', role: 'internal' });
        microGroup.add(pivot);
        crossBridgeHeads.push(pivot);
      });
    });
  });

  // Movable Left & Right Z-Disc Assemblies carrying Thin Actin Filaments
  function createZAssembly(side) {
    const zg = new THREE.Group();
    const zBar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 1.66, 0.18), zDiscMat);
    tagPart(zBar, { hotspotId: 'sarcomere_micro', role: 'internal' });
    zg.add(zBar);

    [-0.69, -0.23, 0.23, 0.69].forEach((y) => {
      const actin = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.88, 10), actinMat);
      actin.rotation.z = Math.PI / 2;
      actin.position.set(-side * 0.44, y, 0.06);
      tagPart(actin, { hotspotId: 'sarcomere_micro', role: 'internal' });
      zg.add(actin);
    });

    microGroup.add(zg);
    return zg;
  }

  const leftZ = createZAssembly(-1);
  const rightZ = createZAssembly(1);

  // Subtle ATP energy spark orbs flashing during power stroke
  const atpSparks = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe680 });
  for (let i = 0; i < 6; i++) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), sparkMat);
    orb.position.set(-0.5 + (i % 3) * 0.5, i < 3 ? 0.22 : -0.22, 0.2);
    microGroup.add(orb);
    atpSparks.push(orb);
  }

  let cyclePhase = 0;
  const insertWorld = new THREE.Vector3();
  const bellyBottom = new THREE.Vector3();

  return {
    group,
    period: 5.2,
    getAnchorPosition(id) {
      if (id === 'biceps_belly') return new THREE.Vector3(-1.14, bicepsAnchor.position.y, 0.42);
      return null;
    },
    update(simTime, _phase, params, dt) {
      const load = params.load ?? 1.0;
      const cadence = params.cadence ?? 1.0;

      cyclePhase = (cyclePhase + dt * 0.26 * cadence) % 1;
      // Smooth concentric flexion (0 -> 0.55) and eccentric extension (0.55 -> 1.0)
      const contract = 0.5 - 0.5 * Math.cos(cyclePhase * Math.PI * 2);
      const strength = contract * THREE.MathUtils.clamp(load, 0.4, 1.45);

      // 1. Forearm flexes upward (0 rad -> +1.15 rad)
      const flexAngle = 0.08 + strength * 0.92;
      forearmPivot.rotation.z = flexAngle;

      // 2. Biceps belly shortens vertically & bulges radially (constant volume!)
      const shortY = 1 - strength * 0.22;
      const bulgeXZ = 1 + strength * 0.34;
      bicepsAnchor.scale.set(bulgeXZ, shortY, bulgeXZ);
      bicepsAnchor.position.y = 0.56 + strength * 0.22;

      // 3. Recompute distal tendon connecting muscle bottom to forearm radial tuberosity
      bellyBottom.set(bicepsAnchor.position.x, bicepsAnchor.position.y - 0.72 * shortY, 0.08);
      insertWorld.set(0.36, 0.06, 0.06).applyAxisAngle(new THREE.Vector3(0, 0, 1), flexAngle).add(forearmPivot.position);
      const mid = bellyBottom.clone().add(insertWorld).multiplyScalar(0.5);
      distalTendon.position.copy(mid);
      const dirVec = insertWorld.clone().sub(bellyBottom);
      const len = dirVec.length();
      distalTendon.scale.set(1, len, 1);
      distalTendon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec.normalize());

      // 4. Micro Sarcomere: Z-discs slide inward synchronously!
      const zX = THREE.MathUtils.lerp(1.12, 0.68, Math.min(1, strength * 0.88));
      leftZ.position.x = -zX;
      rightZ.position.x = zX;

      // 5. Myosin cross-bridge heads row cyclically toward the M-line
      crossBridgeHeads.forEach((h) => {
        const stroke = Math.sin(simTime * 6.5 * cadence + h.userData.idx * 0.9);
        // Pull inward toward center M-line
        h.rotation.z = h.userData.side * h.userData.dir * (0.28 + stroke * 0.42 * (0.4 + strength * 0.6));
      });

      // 6. ATP hydrolysis flashes
      atpSparks.forEach((orb, idx) => {
        const pulse = Math.max(0, Math.sin(simTime * 7 * cadence + idx * 1.1));
        orb.scale.setScalar(0.15 + pulse * 1.1 * Math.min(1.2, load));
      });
    },
  };
}
