import * as THREE from 'three';

const textureCache = new Map();

/**
 * Generates seamless procedural organic micro-texture (color, bump, roughness)
 * so anatomical surfaces exhibit wet cellular grain and fine capillary veining.
 */
export function createOrganicTextures(baseHex, accentHex = '#5a1620', pattern = 'tissue') {
  const key = `${baseHex}_${accentHex}_${pattern}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  // Base fill
  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random for reproducible textures
  let seed = 1337;
  for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (pattern === 'muscle') {
    // Striated longitudinal fibers
    for (let y = 0; y < size; y += 3) {
      const alpha = 0.08 + rand() * 0.14;
      cCtx.strokeStyle = rand() > 0.4 ? accentHex : '#ffffff';
      cCtx.globalAlpha = alpha;
      cCtx.lineWidth = 1 + rand() * 1.5;
      cCtx.beginPath();
      cCtx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        cCtx.lineTo(x, y + Math.sin(x * 0.05 + y * 0.2) * 1.6);
      }
      cCtx.stroke();

      bCtx.strokeStyle = rand() > 0.5 ? '#c8c8c8' : '#404040';
      bCtx.globalAlpha = 0.35;
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(size, y);
      bCtx.stroke();
    }
  } else if (pattern === 'spongy') {
    // Alveolar / lobular honeycomb mottling
    for (let i = 0; i < 160; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 6 + rand() * 16;
      const grad = cCtx.createRadialGradient(x, y, 1, x, y, r);
      grad.addColorStop(0, 'rgba(255,255,255,0.14)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0)');
      grad.addColorStop(1, accentHex);
      cCtx.globalAlpha = 0.22;
      cCtx.fillStyle = grad;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bGrad = bCtx.createRadialGradient(x, y, 1, x, y, r);
      bGrad.addColorStop(0, '#d8d8d8');
      bGrad.addColorStop(1, '#484848');
      bCtx.globalAlpha = 0.3;
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else {
    // Organic cellular mottling + fine branching capillaries
    for (let i = 0; i < 95; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 10 + rand() * 28;
      cCtx.globalAlpha = 0.07 + rand() * 0.08;
      cCtx.fillStyle = rand() > 0.5 ? accentHex : '#ffffff';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.globalAlpha = 0.16;
      bCtx.fillStyle = rand() > 0.5 ? '#b4b4b4' : '#525252';
      bCtx.beginPath();
      bCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Capillary micro-veins
    cCtx.globalAlpha = 0.22;
    cCtx.strokeStyle = accentHex;
    bCtx.globalAlpha = 0.25;
    bCtx.strokeStyle = '#383838';
    for (let v = 0; v < 22; v++) {
      let x = rand() * size;
      let y = rand() * size;
      let angle = rand() * Math.PI * 2;
      cCtx.lineWidth = 0.6 + rand() * 1.1;
      bCtx.lineWidth = 1.0;
      cCtx.beginPath();
      bCtx.beginPath();
      cCtx.moveTo(x, y);
      bCtx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        angle += (rand() - 0.5) * 0.9;
        x += Math.cos(angle) * 14;
        y += Math.sin(angle) * 14;
        cCtx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
      cCtx.stroke();
      bCtx.stroke();
    }
  }

  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.repeat.set(2, 2);
  bumpMap.repeat.set(2, 2);

  const pack = { map, bumpMap };
  textureCache.set(key, pack);
  return pack;
}

/**
 * Wet anatomical tissue MeshPhysicalMaterial with clearcoat sheen and procedural micro-relief.
 */
export function createTissueMaterial({
  color = '#b83c48',
  accent = '#591822',
  pattern = 'tissue',
  roughness = 0.36,
  metalness = 0.02,
  clearcoat = 0.52,
  clearcoatRoughness = 0.24,
  bumpScale = 0.035,
  emissive = '#000000',
  emissiveIntensity = 0,
  opacity = 1,
  transparent = false,
  side = THREE.FrontSide,
  sheen = 0.35,
  sheenColor = '#ffd8dc',
} = {}) {
  const { map, bumpMap } = createOrganicTextures(color, accent, pattern);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness,
    sheen,
    sheenColor: new THREE.Color(sheenColor),
    emissive: new THREE.Color(emissive),
    emissiveIntensity,
    opacity,
    transparent: transparent || opacity < 1,
    side,
  });
  mat.userData.baseOpacity = opacity;
  mat.userData.baseTransparent = transparent || opacity < 1;
  mat.userData.baseEmissive = new THREE.Color(emissive);
  mat.userData.baseEmissiveIntensity = emissiveIntensity;
  return mat;
}

/**
 * Smooth sculpted organic volume created by deforming a high-res sphere.
 */
export function createSculptedGeometry(radius = 1, widthSegs = 40, heightSegs = 32, deformFn = null) {
  const geo = new THREE.SphereGeometry(radius, widthSegs, heightSegs);
  if (deformFn) {
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      deformFn(v);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Variable-radius organic vessel / duct / axon geometry along a 3D CatmullRomCurve3.
 */
export function createTaperedTubeGeometry(curve, {
  tubularSegments = 64,
  radialSegments = 14,
  radiusFn = () => 0.15,
  closed = false,
} = {}) {
  const frames = curve.computeFrenetFrames(tubularSegments, closed);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, P);
    const r = typeof radiusFn === 'function' ? radiusFn(u) : radiusFn;
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      vertex.x = P.x + r * N.x;
      vertex.y = P.y + r * N.y;
      vertex.z = P.z + r * N.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(u * 4, j / radialSegments);
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Instanced particle flow along a 3D curve (RBCs, O2/CO2, filtrate, ions, hormones).
 */
export function createParticleFlow(curve, {
  count = 48,
  radius = 0.055,
  color = 0xff5a66,
  secondaryColor = null,
  jitter = 0.05,
  flattenY = 1,
  emissiveIntensity = 0.9,
} = {}) {
  const geo = new THREE.SphereGeometry(radius, 10, 8);
  if (flattenY !== 1) geo.scale(1, flattenY, 1);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(color),
    emissiveIntensity,
    roughness: 0.25,
    metalness: 0.05,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const baseColor = new THREE.Color(color);
  const altColor = secondaryColor ? new THREE.Color(secondaryColor) : null;
  const tmpColor = new THREE.Color();

  const offsets = [];
  for (let i = 0; i < count; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const rad = ((i * 17) % 10) / 10 * jitter;
    offsets.push({
      u: i / count,
      ox: Math.cos(angle) * rad,
      oy: Math.sin(angle) * rad,
      oz: Math.sin(angle * 1.7) * rad * 0.7,
      scale: 0.8 + ((i * 7) % 5) * 0.1,
    });
    mesh.setColorAt(i, baseColor);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();
  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();

  function update(progress, { speed = 1, activeRatio = 1, colorTransition = false, pulseScale = 1 } = {}) {
    const visibleCount = Math.max(0, Math.round(count * activeRatio));
    for (let i = 0; i < count; i++) {
      if (i >= visibleCount) {
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const o = offsets[i];
      const u = ((o.u + progress * speed) % 1 + 1) % 1;
      curve.getPointAt(u, pt);
      curve.getTangentAt(u, tan);

      dummy.position.set(pt.x + o.ox, pt.y + o.oy, pt.z + o.oz);
      dummy.lookAt(pt.x + tan.x, pt.y + tan.y, pt.z + tan.z);
      dummy.scale.setScalar(o.scale * pulseScale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (altColor && colorTransition) {
        tmpColor.copy(baseColor).lerp(altColor, THREE.MathUtils.smoothstep(u, 0.25, 0.75));
        mesh.setColorAt(i, tmpColor);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (altColor && colorTransition && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }

  return { mesh, update };
}

/**
 * Helper to tag a mesh for interactive raycasting and cutaway/translucent shell modes.
 */
export function tagPart(object, {
  hotspotId = null,
  role = 'internal', // 'internal' | 'outerShell' | 'cutawayCap'
} = {}) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    if (hotspotId) child.userData.hotspotId = hotspotId;
    if (role === 'outerShell') child.userData.isOuterShell = true;
    if (role === 'cutawayCap') child.userData.isCutawayCap = true;
  });
  return object;
}

/**
 * Builds a clean museum magnifying callout ring / lens frame that separates macro & micro zones.
 */
export function createMicroInsetFrame(position, radius = 1.25, accentHex = '#d4a259') {
  const group = new THREE.Group();
  group.position.copy(position);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.022, 12, 64),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.35,
      metalness: 0.75,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.18,
    })
  );
  group.add(ring);

  const backDisc = new THREE.Mesh(
    new THREE.CircleGeometry(radius - 0.02, 48),
    new THREE.MeshBasicMaterial({
      color: 0x0b111b,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  backDisc.position.z = -0.18;
  group.add(backDisc);

  return group;
}

/**
 * Dashed/subtle connector line between macro specimen and magnified micro mechanism zone.
 */
export function createConnectorBeam(fromVec, toVec, colorHex = '#d4a259') {
  const curve = new THREE.CatmullRomCurve3([
    fromVec.clone(),
    fromVec.clone().lerp(toVec, 0.5).add(new THREE.Vector3(0, 0.25, 0.2)),
    toVec.clone(),
  ]);
  const geo = new THREE.TubeGeometry(curve, 24, 0.012, 6, false);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.45,
  });
  return new THREE.Mesh(geo, mat);
}
