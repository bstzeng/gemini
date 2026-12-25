/**
 * Three.js 3D Taoyuan International Airport (RCTP) & Control Tower Scene
 * Japanese ATC-inspired clean, vivid daylight/dusk/night/fog/storm visuals,
 * mobile & tablet optimized with InstancedMesh airport lighting & touch gestures.
 */

import * as THREE from 'three';
import { AIRPORT, WEATHER_PRESETS } from '../data/rctpData.js';

function createRunwayTexture(labelLeft, labelRight) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Crisp dark asphalt
  ctx.fillStyle = '#2d333d';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle asphalt grain + tire touchdown rubber marks
  ctx.fillStyle = 'rgba(15, 18, 22, 0.42)';
  ctx.fillRect(260, 56, 360, 144);
  ctx.fillRect(c.width - 620, 56, 360, 144);

  // Side white edge lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 12, c.width, 6);
  ctx.fillRect(0, c.height - 18, c.width, 6);

  // Threshold piano keys (both ends)
  for (let i = 0; i < 8; i++) {
    const y = 30 + i * 25;
    ctx.fillRect(24, y, 76, 13);
    ctx.fillRect(c.width - 100, y, 76, 13);
  }

  // Runway numbers
  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 66px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Left end (05L / 05R) rotated to face incoming +X
  ctx.save();
  ctx.translate(182, c.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(labelLeft, 0, 0);
  ctx.restore();

  // Right end (23R / 23L) rotated to face incoming -X
  ctx.save();
  ctx.translate(c.width - 182, c.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(labelRight, 0, 0);
  ctx.restore();
  ctx.restore();

  // Aiming points
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(320, 52, 95, 22);
  ctx.fillRect(320, c.height - 74, 95, 22);
  ctx.fillRect(c.width - 415, 52, 95, 22);
  ctx.fillRect(c.width - 415, c.height - 74, 95, 22);

  // Centerline dashes
  for (let x = 250; x < c.width - 250; x += 92) {
    ctx.fillRect(x, c.height / 2 - 4, 48, 8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function createTailTexture(airline) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = airline.tail;
  ctx.fillRect(0, 0, 128, 128);

  // Distinct recognizable livery motifs
  if (airline.code === 'CAL') {
    // Plum blossom stylized pink petals
    ctx.fillStyle = '#f472b6';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(64, 64, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (airline.code === 'EVA') {
    // Green base + sweeping orange & light-green diagonal bars
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.lineTo(128, 36);
    ctx.lineTo(128, 64);
    ctx.lineTo(0, 128);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(70, 56, 22, 0, Math.PI * 2);
    ctx.fill();
  } else if (airline.code === 'SJX') {
    // Obsidian slate + rose-gold north star emblem
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.moveTo(64, 24);
    ctx.lineTo(74, 54);
    ctx.lineTo(104, 64);
    ctx.lineTo(74, 74);
    ctx.lineTo(64, 104);
    ctx.lineTo(54, 74);
    ctx.lineTo(24, 64);
    ctx.lineTo(54, 54);
    ctx.closePath();
    ctx.fill();
  } else if (airline.code === 'TTW') {
    // Bold tiger stripes
    ctx.fillStyle = '#18181b';
    for (let y = 12; y < 120; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y + 10);
      ctx.lineTo(128, y + 20);
      ctx.lineTo(0, y + 10);
      ctx.closePath();
      ctx.fill();
    }
  } else if (airline.code === 'ANA') {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(128, 12);
    ctx.lineTo(128, 52);
    ctx.lineTo(40, 128);
    ctx.closePath();
    ctx.fill();
  } else if (airline.code === 'JAL') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(64, 64, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 70, 14, Math.PI, 0);
    ctx.fill();
  } else if (airline.code === 'CPA') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 92);
    ctx.quadraticCurveTo(64, 28, 108, 42);
    ctx.stroke();
  } else if (airline.code === 'FDX') {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 74, 128, 28);
  }

  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createSkyTexture(topHex, horizonHex) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.55, horizonHex);
  grad.addColorStop(1.0, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}

export class TowerScene3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = 'STANDARD'; // STANDARD | HIGH
    this.weather = WEATHER_PRESETS.DAY;
    this.dir = '05';

    // Camera state
    this.cameraMode = 'TOWER'; // TOWER | TRACK
    this.towerYaw = -Math.PI * 0.45; // Look roughly toward North Runway 05L & T1/T2
    this.towerPitch = -0.14;
    this.towerFov = 48;
    this.trackAzimuth = 0.7;
    this.trackDistance = 125;

    this.selectedId = null;
    this.aircraftMeshes = new Map(); // id -> { group, strobeL, strobeR, beacon, landingCone, wakeGlow }
    this.vehicleMeshes = new Map(); // id -> { group, beacon }
    this.tailTextures = new Map();
    this.jetbridges = new Map(); // gateId -> { bridgeMesh, baseZ, side }
    this.smokeParticles = [];
    this.papiLamps = { N: [], S: [] };
    this.closedXMarkers = { N: null, S: null };
    this.nightLightMeshes = [];
    this.terminalWindowMats = [];
    this.lightningTimer = 0;
    this.flashIntensity = 0;
    this.clockTime = 0;

    this._initRenderer();
    this._initScene();
    this._buildAirport();
    this._initPointerControls();
    this._initResizeObserver();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
    this.renderer.setSize(this.container.clientWidth || 800, this.container.clientHeight || 420);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(
      this.towerFov,
      (this.container.clientWidth || 800) / Math.max(1, this.container.clientHeight || 420),
      1,
      8500
    );
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#cde8ff', 0.00018);

    // Sky dome
    const skyGeo = new THREE.SphereGeometry(5200, 24, 16);
    this.skyMat = new THREE.MeshBasicMaterial({
      map: createSkyTexture('#2b7de9', '#b9e2ff'),
      side: THREE.BackSide,
      fog: false
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    // Lights
    this.hemiLight = new THREE.HemisphereLight('#a8d5ff', '#3f6212', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff8e7', 1.4);
    this.sunLight.position.set(600, 920, -420);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 100;
    this.sunLight.shadow.camera.far = 2600;
    const s = 920;
    this.sunLight.shadow.camera.left = -s;
    this.sunLight.shadow.camera.right = s;
    this.sunLight.shadow.camera.top = s;
    this.sunLight.shadow.camera.bottom = -s;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Stylized Clouds
    this.cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 });
    for (let i = 0; i < 22; i++) {
      const cluster = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const r = 45 + ((i * 13 + p * 17) % 40);
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
        m.position.set((p - 1) * 48, (p % 2) * 14, ((p * 23) % 30) - 15);
        m.scale.set(1.5, 0.55, 1.1);
        cluster.add(m);
      }
      const angle = (i / 22) * Math.PI * 2;
      const dist = 1650 + (i % 4) * 420;
      cluster.position.set(Math.cos(angle) * dist, 520 + (i % 3) * 130, Math.sin(angle) * dist);
      this.cloudGroup.add(cluster);
    }
    this.scene.add(this.cloudGroup);

    // 3D Rain streaks (visible during STORM)
    const rainCount = 900;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 900;
      rainPos[i * 3 + 1] = Math.random() * 240;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 900;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({ color: '#cbd5e1', size: 2.2, transparent: true, opacity: 0.65 });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // Selection ring around chosen plane
    const ringGeo = new THREE.RingGeometry(18, 22, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.selectionRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: '#22d3ee', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);
  }

  _buildAirport() {
    // 1. Airfield lush grass ground + distant Taoyuan terrain hills
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(7600, 7600),
      new THREE.MeshLambertMaterial({ color: '#5fa452' })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Subtle infield brighter grass rectangle
    const infield = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 1260),
      new THREE.MeshLambertMaterial({ color: '#6cb359' })
    );
    infield.rotation.x = -Math.PI / 2;
    infield.position.y = 0.08;
    infield.receiveShadow = true;
    this.scene.add(infield);

    // Distant hills (Linkou plateau & Guanyinshan silhouette)
    const hillMat = new THREE.MeshLambertMaterial({ color: '#4d8259' });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 3200 + (i % 3) * 350;
      const h = 140 + ((i * 53) % 180);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(460 + (i % 3) * 140, h, 7), hillMat);
      cone.position.set(Math.cos(a) * r, h * 0.45, Math.sin(a) * r);
      this.scene.add(cone);
    }

    // 2. Concrete Aprons (T1/T2 North & South + Cargo North Apron)
    const apronMat = new THREE.MeshLambertMaterial({ color: '#9aa4b2' });
    const paxApron = new THREE.Mesh(new THREE.PlaneGeometry(920, 310), apronMat);
    paxApron.rotation.x = -Math.PI / 2;
    paxApron.position.set(0, 0.16, 0);
    paxApron.receiveShadow = true;
    this.scene.add(paxApron);

    const cargoApron = new THREE.Mesh(new THREE.PlaneGeometry(760, 130), apronMat);
    cargoApron.rotation.x = -Math.PI / 2;
    cargoApron.position.set(0, 0.16, -458);
    cargoApron.receiveShadow = true;
    this.scene.add(cargoApron);

    // 3. Taxiways (asphalt strips + yellow centerline)
    const taxiMat = new THREE.MeshLambertMaterial({ color: '#475569' });
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
    const addTaxiStrip = (x1, z1, x2, z2, width = 22) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len + width * 0.4, width), taxiMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
      mesh.position.set((x1 + x2) / 2, 0.22, (z1 + z2) / 2);
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const line = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.5), yellowLineMat);
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
      line.position.set((x1 + x2) / 2, 0.26, (z1 + z2) / 2);
      this.scene.add(line);
    };

    // Dual parallel taxiways North & South + North Cargo taxiway
    addTaxiStrip(-780, -218, 780, -218, 22);
    addTaxiStrip(-760, -176, 760, -176, 20);
    addTaxiStrip(-780, 218, 780, 218, 22);
    addTaxiStrip(-760, 176, 760, 176, 20);
    addTaxiStrip(-520, -398, 520, -398, 22);

    // Cross-field taxiways around T1/T2
    addTaxiStrip(AIRPORT.crossFieldX.W, -218, AIRPORT.crossFieldX.W, 218, 22);
    addTaxiStrip(AIRPORT.crossFieldX.E, -218, AIRPORT.crossFieldX.E, 218, 22);

    // Runway connectors
    for (const cx of AIRPORT.connectorsX) {
      addTaxiStrip(cx, -310, cx, -176, 20);
      addTaxiStrip(cx, 310, cx, 176, 20);
    }
    // Rapid exit connectors
    addTaxiStrip(160, -310, 160, -176, 18);
    addTaxiStrip(-160, -310, -160, -176, 18);
    addTaxiStrip(160, 310, 160, 176, 18);
    addTaxiStrip(-160, 310, -160, 176, 18);

    // Cargo crossing connectors across Runway N!
    for (const cx of AIRPORT.cargoCrossX) {
      addTaxiStrip(cx, -398, cx, -310, 22);
    }

    // Hold-short red/yellow stop bars
    const stopBarMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    for (const cx of [-760, 760]) {
      for (const z of [-252, 252]) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.2), stopBarMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(cx, 0.31, z);
        this.scene.add(bar);
      }
    }
    for (const cx of AIRPORT.cargoCrossX) {
      for (const z of [-356, -264]) {
        const bar = new THREE.Mesh(new THREE.PlaneGeometry(24, 3.2), stopBarMat);
        bar.rotation.x = -Math.PI / 2;
        bar.position.set(cx, 0.31, z);
        this.scene.add(bar);
      }
    }

    // 4. Dual Runways 05L/23R (North) & 05R/23L (South)
    const rwyN = new THREE.Mesh(
      new THREE.PlaneGeometry(AIRPORT.runwayLength, AIRPORT.runwayWidth),
      new THREE.MeshStandardMaterial({ map: createRunwayTexture('05L', '23R'), roughness: 0.78, metalness: 0.05 })
    );
    rwyN.rotation.x = -Math.PI / 2;
    rwyN.position.set(0, 0.32, AIRPORT.runways.N.z);
    rwyN.receiveShadow = true;
    this.rwyNMat = rwyN.material;
    this.scene.add(rwyN);

    const rwyS = new THREE.Mesh(
      new THREE.PlaneGeometry(AIRPORT.runwayLength, AIRPORT.runwayWidth),
      new THREE.MeshStandardMaterial({ map: createRunwayTexture('05R', '23L'), roughness: 0.78, metalness: 0.05 })
    );
    rwyS.rotation.x = -Math.PI / 2;
    rwyS.position.set(0, 0.32, AIRPORT.runways.S.z);
    rwyS.receiveShadow = true;
    this.rwySMat = rwyS.material;
    this.scene.add(rwyS);

    // Closed Runway Giant Red X overlays
    for (const id of ['N', 'S']) {
      const grp = new THREE.Group();
      const xMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
      for (const offset of [-520, 0, 520]) {
        const b1 = new THREE.Mesh(new THREE.PlaneGeometry(58, 9), xMat);
        b1.rotation.x = -Math.PI / 2;
        b1.rotation.z = Math.PI / 4;
        b1.position.set(offset, 0.55, AIRPORT.runways[id].z);
        const b2 = new THREE.Mesh(new THREE.PlaneGeometry(58, 9), xMat);
        b2.rotation.x = -Math.PI / 2;
        b2.rotation.z = -Math.PI / 4;
        b2.position.set(offset, 0.55, AIRPORT.runways[id].z);
        grp.add(b1, b2);
      }
      grp.visible = false;
      this.closedXMarkers[id] = grp;
      this.scene.add(grp);
    }

    // 5. T1 & T2 Terminals + Cargo Hangars + New Control Tower
    this._buildTerminalsAndTower();

    // 6. Airport Lighting (InstancedMesh for crisp 60fps mobile performance)
    this._buildAirportLights();

    // 7. PAPI Lights & Windsock
    this._buildPapiAndWindsock();
  }

  _buildTerminalsAndTower() {
    const wallMat = new THREE.MeshLambertMaterial({ color: '#f1f5f9' });
    const roofT1Mat = new THREE.MeshLambertMaterial({ color: '#e2e8f0' });
    const roofT2Mat = new THREE.MeshLambertMaterial({ color: '#cbd5e1' });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0c4a6e',
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.45
    });
    this.terminalWindowMats.push(glassMat);

    // --- T1 Terminal (West, signature Taoyuan sweeping cantilevered eaves) ---
    const t1 = new THREE.Group();
    const t1Body = new THREE.Mesh(new THREE.BoxGeometry(275, 22, 86), wallMat);
    t1Body.position.set(-240, 11, 0);
    t1Body.castShadow = true;
    t1Body.receiveShadow = true;
    t1.add(t1Body);

    const t1Glass = new THREE.Mesh(new THREE.BoxGeometry(278, 12, 88), glassMat);
    t1Glass.position.set(-240, 12, 0);
    t1.add(t1Glass);

    // Sweeping T1 roof wings
    const t1RoofL = new THREE.Mesh(new THREE.BoxGeometry(295, 3, 56), roofT1Mat);
    t1RoofL.position.set(-240, 24, -24);
    t1RoofL.rotation.x = -0.14;
    const t1RoofR = new THREE.Mesh(new THREE.BoxGeometry(295, 3, 56), roofT1Mat);
    t1RoofR.position.set(-240, 24, 24);
    t1RoofR.rotation.x = 0.14;
    t1.add(t1RoofL, t1RoofR);
    this.scene.add(t1);

    // --- T2 Terminal (East, modern curved wing terminal) ---
    const t2 = new THREE.Group();
    const t2Body = new THREE.Mesh(new THREE.BoxGeometry(295, 26, 94), wallMat);
    t2Body.position.set(240, 13, 0);
    t2Body.castShadow = true;
    t2Body.receiveShadow = true;
    t2.add(t2Body);

    const t2Glass = new THREE.Mesh(new THREE.BoxGeometry(298, 16, 96), glassMat);
    t2Glass.position.set(240, 14, 0);
    t2.add(t2Glass);

    const t2Roof = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 312, 12, 1, false, 0, Math.PI), roofT2Mat);
    t2Roof.rotation.z = Math.PI / 2;
    t2Roof.scale.set(0.65, 1, 3.2);
    t2Roof.position.set(240, 25, 0);
    t2.add(t2Roof);
    this.scene.add(t2);

    // Skytrain connector bridge between T1 & T2
    const skytrain = new THREE.Mesh(new THREE.BoxGeometry(190, 9, 14), glassMat);
    skytrain.position.set(0, 14, 0);
    this.scene.add(skytrain);

    // --- New Taoyuan Control Tower (sleek white sculptural shaft + octagonal cab) ---
    const twr = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 12.5, 48, 12), wallMat);
    shaft.position.y = 24;
    shaft.castShadow = true;
    twr.add(shaft);

    const cabBase = new THREE.Mesh(new THREE.CylinderGeometry(15, 10, 6, 8), roofT2Mat);
    cabBase.position.y = 50;
    twr.add(cabBase);

    const cabGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(17.5, 15, 9, 8),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', transparent: true, opacity: 0.42, roughness: 0.1 })
    );
    cabGlass.position.y = 57;
    twr.add(cabGlass);

    const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(19, 17, 3, 8), wallMat);
    cabRoof.position.y = 63;
    twr.add(cabRoof);

    // Rotating airport surface radar dome on roof
    this.towerRadarBar = new THREE.Mesh(new THREE.BoxGeometry(11, 1.4, 2.4), new THREE.MeshLambertMaterial({ color: '#f97316' }));
    this.towerRadarBar.position.y = 66.5;
    twr.add(this.towerRadarBar);

    twr.position.set(AIRPORT.towerPos.x, 0, AIRPORT.towerPos.z);
    this.towerMesh = twr;
    this.scene.add(twr);

    // --- North Cargo Warehouses & Hangars ---
    const cargoRoofMat = new THREE.MeshLambertMaterial({ color: '#3b82f6' });
    const cargoWallMat = new THREE.MeshLambertMaterial({ color: '#e2e8f0' });
    for (const cx of [-220, 0, 220]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(175, 22, 62), cargoWallMat);
      b.position.set(cx, 11, -535);
      b.castShadow = true;
      const r = new THREE.Mesh(new THREE.BoxGeometry(180, 3, 66), cargoRoofMat);
      r.position.set(cx, 23, -535);
      this.scene.add(b, r);
    }

    // --- Jetbridges & Gate Service Vehicles ---
    const jbMat = new THREE.MeshLambertMaterial({ color: '#e2e8f0' });
    const cartMat = new THREE.MeshLambertMaterial({ color: '#f59e0b' });
    for (const g of AIRPORT.gates) {
      // Painted gate center tick
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 32), new THREE.MeshBasicMaterial({ color: '#facc15' }));
      tick.rotation.x = -Math.PI / 2;
      tick.position.set(g.x, 0.25, g.z);
      this.scene.add(tick);

      if (g.kind === 'PAX') {
        const dirZ = g.side === 'N' ? -1 : 1;
        const jb = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 34), jbMat);
        const baseZ = g.side === 'N' ? -58 : 58;
        jb.position.set(g.x + 11, 7.5, baseZ + dirZ * 14);
        this.scene.add(jb);
        this.jetbridges.set(g.id, { mesh: jb, baseZ, dirZ, progress: 0 });

        // Cute parked apron baggage tug/cart
        const cart = new THREE.Mesh(new THREE.BoxGeometry(7, 3.2, 4), cartMat);
        cart.position.set(g.x - 16, 1.8, g.z - dirZ * 10);
        this.scene.add(cart);
      }
    }
  }

  _buildAirportLights() {
    const bulbGeo = new THREE.SphereGeometry(1.5, 6, 6);
    const addInstancedLights = (positions, colorHex) => {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const inst = new THREE.InstancedMesh(bulbGeo, mat, positions.length);
      const dummy = new THREE.Object3D();
      positions.forEach((p, idx) => {
        dummy.position.set(p[0], p[1], p[2]);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.visible = false;
      this.nightLightMeshes.push(inst);
      this.scene.add(inst);
    };

    const whiteEdge = [];
    const greenCenter = [];
    const blueTaxi = [];
    const alsAmber = [];

    for (const id of ['N', 'S']) {
      const rz = AIRPORT.runways[id].z;
      for (let x = -820; x <= 820; x += 65) {
        whiteEdge.push([x, 1.4, rz - 25], [x, 1.4, rz + 25]);
      }
      // Approach Lighting System (ALS) beyond both thresholds
      for (let step = 1; step <= 6; step++) {
        const dx = 850 + step * 52;
        alsAmber.push([-dx, 2.2, rz], [-dx, 2.2, rz - 12], [-dx, 2.2, rz + 12]);
        alsAmber.push([dx, 2.2, rz], [dx, 2.2, rz - 12], [dx, 2.2, rz + 12]);
      }
    }

    // Taxiway blue edge & green centerline lights
    for (const tz of [-218, -176, 176, 218]) {
      for (let x = -760; x <= 760; x += 80) {
        blueTaxi.push([x, 1.2, tz - 11], [x, 1.2, tz + 11]);
        greenCenter.push([x, 0.8, tz]);
      }
    }

    addInstancedLights(whiteEdge, '#fffbeb');
    addInstancedLights(alsAmber, '#fbbf24');
    addInstancedLights(blueTaxi, '#38bdf8');
    addInstancedLights(greenCenter, '#34d399');
  }

  _buildPapiAndWindsock() {
    // 4-lamp PAPI boxes at active runway sides
    const lampGeo = new THREE.SphereGeometry(2.4, 8, 8);
    for (const id of ['N', 'S']) {
      const rz = AIRPORT.runways[id].z;
      const sideOffset = id === 'N' ? -36 : 36;
      const lamps = [];
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: i < 2 ? '#ffffff' : '#ef4444' });
        const m = new THREE.Mesh(lampGeo, mat);
        m.position.set(-640, 2.8, rz + sideOffset + (id === 'N' ? -i * 6.5 : i * 6.5));
        this.scene.add(m);
        lamps.push({ mesh: m, mat });
      }
      this.papiLamps[id] = lamps;
    }

    // Windsock pole near midfield
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 22, 8), new THREE.MeshLambertMaterial({ color: '#e2e8f0' }));
    pole.position.set(-100, 11, -256);
    this.scene.add(pole);

    this.windsockPivot = new THREE.Group();
    this.windsockPivot.position.set(-100, 21.5, -256);
    const sockMat1 = new THREE.MeshLambertMaterial({ color: '#f97316' });
    const sockMat2 = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7 - i * 0.25, 2.0 - i * 0.25, 4.2, 8),
        i % 2 === 0 ? sockMat1 : sockMat2
      );
      seg.rotation.z = Math.PI / 2;
      seg.position.x = 2.4 + i * 4.0;
      this.windsockPivot.add(seg);
    }
    this.scene.add(this.windsockPivot);
  }

  _getTailTexture(airline) {
    const key = airline.code + (airline.cargo ? 'F' : '');
    if (!this.tailTextures.has(key)) {
      this.tailTextures.set(key, createTailTexture(airline));
    }
    return this.tailTextures.get(key);
  }

  _createAircraftMesh(ac) {
    const group = new THREE.Group();
    const s = ac.acType.scale;
    const al = ac.airline;

    const bodyMat = new THREE.MeshStandardMaterial({ color: al.primary, roughness: 0.35, metalness: 0.1 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: al.belly, roughness: 0.45, metalness: 0.12 });
    const wingMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4, metalness: 0.2 });
    const engMat = new THREE.MeshStandardMaterial({ color: al.accent, roughness: 0.35, metalness: 0.25 });
    const tailMat = new THREE.MeshStandardMaterial({ map: this._getTailTexture(al), roughness: 0.38 });
    const cockpitMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.6 });

    // Fuselage (+X is forward nose!)
    const fuseLen = 28 * s;
    const fuseRad = 2.25 * s;
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(fuseRad, fuseRad * 0.9, fuseLen, 14), bodyMat);
    fuse.rotation.z = -Math.PI / 2;
    fuse.position.y = 3.8 * s;
    fuse.castShadow = true;
    group.add(fuse);

    // Nose cone
    const nose = new THREE.Mesh(new THREE.SphereGeometry(fuseRad, 12, 10), bodyMat);
    nose.scale.set(1.9, 1, 1);
    nose.position.set(fuseLen / 2, 3.8 * s, 0);
    group.add(nose);

    // Cockpit windshield strip
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.6 * s, 1.1 * s, 2.7 * s), cockpitMat);
    cockpit.position.set(fuseLen / 2 + 1.0 * s, 4.4 * s, 0);
    group.add(cockpit);

    // Belly lower stripe
    const belly = new THREE.Mesh(new THREE.BoxGeometry(fuseLen * 0.92, 1.3 * s, fuseRad * 1.65), bellyMat);
    belly.position.set(0, 2.5 * s, 0);
    group.add(belly);

    // B747-8F iconic upper deck hump!
    if (ac.acType.isDoubleDeck) {
      const hump = new THREE.Mesh(new THREE.BoxGeometry(11 * s, 2.2 * s, 3.4 * s), bodyMat);
      hump.position.set(fuseLen * 0.22, 5.9 * s, 0);
      group.add(hump);
    }

    // Swept Main Wings
    const wingSpan = 30 * s;
    const wingShape = new THREE.Shape();
    wingShape.moveTo(4.2 * s, 0);
    wingShape.lineTo(-4.8 * s, wingSpan / 2);
    wingShape.lineTo(-7.2 * s, wingSpan / 2);
    wingShape.lineTo(-2.5 * s, 0);
    wingShape.lineTo(-7.2 * s, -wingSpan / 2);
    wingShape.lineTo(-4.8 * s, -wingSpan / 2);
    wingShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.65 * s, bevelEnabled: false });
    wingGeo.rotateX(Math.PI / 2);
    const wings = new THREE.Mesh(wingGeo, wingMat);
    wings.position.set(1.5 * s, 3.4 * s, 0);
    wings.castShadow = true;
    group.add(wings);

    // Vertical Tail Stabilizer
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(-6.2 * s, 0);
    tailShape.lineTo(-8.8 * s, 7.6 * s);
    tailShape.lineTo(-4.6 * s, 7.6 * s);
    tailShape.closePath();
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.55 * s, bevelEnabled: false });
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(-fuseLen / 2 + 5.5 * s, 4.8 * s, -0.27 * s);
    tail.castShadow = true;
    group.add(tail);

    // Horizontal Tailplanes
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.6 * s, 0.45 * s, 11.5 * s), wingMat);
    hStab.position.set(-fuseLen / 2 + 1.8 * s, 4.3 * s, 0);
    group.add(hStab);

    // Underwing Jet Engines (2 or 4)
    const engOffsets = ac.acType.engines === 4 ? [-10.5, -5.8, 5.8, 10.5] : [-6.2, 6.2];
    for (const ez of engOffsets) {
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(1.05 * s, 0.9 * s, 4.2 * s, 10), engMat);
      eng.rotation.z = Math.PI / 2;
      eng.position.set(1.2 * s - Math.abs(ez) * 0.22 * s, 2.2 * s, ez * s);
      group.add(eng);
    }

    // Navigation Lights (Port Red, Starboard Green) + Blinking Strobes + Red Beacon
    const navL = new THREE.Mesh(new THREE.SphereGeometry(0.55 * s, 6, 6), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    navL.position.set(-4.8 * s, 3.5 * s, -wingSpan / 2);
    const navR = new THREE.Mesh(new THREE.SphereGeometry(0.55 * s, 6, 6), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
    navR.position.set(-4.8 * s, 3.5 * s, wingSpan / 2);
    const strobeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const strobeL = new THREE.Mesh(new THREE.SphereGeometry(0.85 * s, 6, 6), strobeMat);
    strobeL.position.set(-5.6 * s, 3.5 * s, -wingSpan / 2);
    const strobeR = new THREE.Mesh(new THREE.SphereGeometry(0.85 * s, 6, 6), strobeMat);
    strobeR.position.set(-5.6 * s, 3.5 * s, wingSpan / 2);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.75 * s, 6, 6), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    beacon.position.set(0, 6.4 * s, 0);
    group.add(navL, navR, strobeL, strobeR, beacon);

    // Forward Landing Light Cone
    const coneGeo = new THREE.ConeGeometry(8 * s, 42 * s, 10, 1, true);
    coneGeo.rotateZ(Math.PI / 2);
    const landingCone = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({ color: '#fef9c3', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    landingCone.position.set(fuseLen / 2 + 21 * s, 2.4 * s, 0);
    group.add(landingCone);

    // Tag for raycasting tap-to-select
    group.userData.aircraftId = ac.id;
    group.traverse((obj) => {
      obj.userData.aircraftId = ac.id;
    });

    this.scene.add(group);
    return { group, strobeL, strobeR, beacon, landingCone };
  }

  _createVehicleMesh(v) {
    const group = new THREE.Group();
    const isFire = v.kind === 'FIRE_TRUCK';
    const isTug = v.kind === 'TUG';
    const bodyColor = isFire ? '#dc2626' : '#facc15';
    const len = isFire ? 15 : isTug ? 9 : 11;
    const h = isFire ? 5.2 : isTug ? 2.6 : 3.6;
    const w = isFire ? 5.2 : 4.2;

    const body = new THREE.Mesh(new THREE.BoxGeometry(len, h, w), new THREE.MeshLambertMaterial({ color: bodyColor }));
    body.position.y = h / 2 + 0.6;
    body.castShadow = true;
    group.add(body);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 6, 6),
      new THREE.MeshBasicMaterial({ color: isFire ? '#ef4444' : '#f59e0b' })
    );
    beacon.position.y = h + 1.4;
    group.add(beacon);

    this.scene.add(group);
    return { group, beacon };
  }

  spawnTouchdownSmoke(x, z) {
    const geo = new THREE.SphereGeometry(4.2, 8, 6);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.72 });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x + (Math.random() - 0.5) * 14, 2.5 + Math.random() * 2, z + (Math.random() - 0.5) * 10);
      this.scene.add(m);
      this.smokeParticles.push({
        mesh: m,
        mat,
        vx: (Math.random() - 0.5) * 10,
        vy: 4 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 10,
        age: 0,
        maxAge: 1.5 + Math.random() * 0.6
      });
    }
  }

  setWeatherAndDirection(weatherId, dir) {
    this.weather = WEATHER_PRESETS[weatherId] || WEATHER_PRESETS.DAY;
    this.dir = dir || '05';

    // Update Sky Dome & Fog
    this.skyMat.map = createSkyTexture(this.weather.skyTop, this.weather.skyHorizon);
    this.skyMat.needsUpdate = true;
    this.scene.fog = new THREE.FogExp2(this.weather.fogColor, this.weather.fogDensity);

    // Update Lights
    this.sunLight.color.set(this.weather.sunColor);
    this.sunLight.intensity = this.weather.sunIntensity;
    this.sunLight.position.set(...this.weather.sunPos);
    this.hemiLight.color.set(this.weather.ambientColor);
    this.hemiLight.intensity = this.weather.ambientIntensity;

    // Night/Dusk/Fog/Storm airport lighting
    for (const m of this.nightLightMeshes) {
      m.visible = this.weather.lightsOn;
    }
    for (const mat of this.terminalWindowMats) {
      mat.emissiveIntensity = this.weather.lightsOn ? 1.15 : 0.25;
      mat.emissive.set(this.weather.lightsOn ? '#fbbf24' : '#0c4a6e');
    }

    // Wet runway gloss during storm
    const wetRough = this.weather.rain ? 0.34 : 0.78;
    this.rwyNMat.roughness = wetRough;
    this.rwySMat.roughness = wetRough;

    this.rainPoints.visible = this.weather.rain;
    this.cloudGroup.visible = !this.weather.fogHeavy;

    // Move PAPI lights to active threshold end
    const papiX = this.dir === '05' ? -640 : 640;
    for (const id of ['N', 'S']) {
      this.papiLamps[id].forEach((l) => {
        l.mesh.position.x = papiX;
      });
    }

    // Orient windsock toward wind direction
    const windRad = this.dir === '05' ? 0 : Math.PI;
    this.windsockPivot.rotation.y = windRad;
  }

  setQuality(quality) {
    this.quality = quality;
    const maxDpr = quality === 'HIGH' ? 2.0 : 1.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.sunLight.castShadow = quality === 'HIGH';
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    if (mode === 'TOWER') {
      this.towerMesh.visible = false; // Don't block view from inside cab
    } else {
      this.towerMesh.visible = true;
    }
  }

  resetTowerView() {
    this.setCameraMode('TOWER');
    this.towerYaw = this.dir === '05' ? -Math.PI * 0.48 : Math.PI * 0.48;
    this.towerPitch = -0.14;
    this.towerFov = 48;
    this.camera.fov = this.towerFov;
    this.camera.updateProjectionMatrix();
  }

  lookAtAircraft(ac) {
    if (!ac) return;
    if (this.cameraMode === 'TOWER') {
      const dx = ac.x - AIRPORT.towerPos.x;
      const dy = ac.y + 4 - AIRPORT.towerPos.y;
      const dz = ac.z - AIRPORT.towerPos.z;
      this.towerYaw = Math.atan2(dz, dx);
      this.towerPitch = Math.max(-0.55, Math.min(0.32, Math.atan2(dy, Math.hypot(dx, dz))));
    }
  }

  setBinocularsZoom(zoomed) {
    this.towerFov = zoomed ? 20 : 48;
    this.camera.fov = this.towerFov;
    this.camera.updateProjectionMatrix();
  }

  syncAndRender(engine, selectedId, dt) {
    this.selectedId = selectedId;
    this.clockTime += dt;

    // Drain FX events (touchdown smoke)
    while (engine.fxEvents.length > 0) {
      const ev = engine.fxEvents.shift();
      if (ev.type === 'TOUCHDOWN_SMOKE') {
        this.spawnTouchdownSmoke(ev.x, ev.z);
        if (this.callbacks.onTouchdown) this.callbacks.onTouchdown(ev);
      } else if (ev.type === 'TAKEOFF_ROAR') {
        if (this.callbacks.onTakeoffRoar) this.callbacks.onTakeoffRoar(ev);
      }
    }

    // Rotate tower radar bar & animate windsock
    if (this.towerRadarBar) this.towerRadarBar.rotation.y += dt * 3.2;
    if (this.windsockPivot) {
      this.windsockPivot.rotation.z = Math.sin(this.clockTime * 5.2) * 0.08 - 0.08;
    }

    // Closed runway X markers
    this.closedXMarkers.N.visible = engine.runways.N.closedTimer > 0;
    this.closedXMarkers.S.visible = engine.runways.S.closedTimer > 0;

    // Sync aircraft meshes
    const activeIds = new Set();
    let selectedAc = null;

    for (const ac of engine.aircraft) {
      // Remove departed planes far out
      if (ac.completed && ac.state === 'DEPARTED_DONE' && ac.y >= 620) continue;
      activeIds.add(ac.id);
      if (ac.id === selectedId) selectedAc = ac;

      let entry = this.aircraftMeshes.get(ac.id);
      if (!entry) {
        entry = this._createAircraftMesh(ac);
        this.aircraftMeshes.set(ac.id, entry);
      }

      entry.group.position.set(ac.x, ac.y, ac.z);
      // Note: heading 0 = +X, heading PI/2 = +Z -> Three.js rotation.y = -heading
      entry.group.rotation.order = 'YXZ';
      entry.group.rotation.y = -ac.heading;
      entry.group.rotation.z = ac.pitch;
      entry.group.rotation.x = ac.roll;

      // Blinking strobes & beacons
      const strobeOn = Math.floor(this.clockTime * 3.5 + ac.x * 0.01) % 3 === 0;
      entry.strobeL.visible = strobeOn;
      entry.strobeR.visible = strobeOn;
      entry.beacon.visible = Math.floor(this.clockTime * 2.2) % 2 === 0;
      entry.landingCone.visible = ac.landingLights && (this.weather.lightsOn || ac.y > 2);
    }

    // Cleanup removed aircraft meshes
    for (const [id, entry] of this.aircraftMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        this.aircraftMeshes.delete(id);
      }
    }

    // Animate jetbridges toward parked planes
    const connectedGates = new Set(engine.aircraft.filter((a) => a.jetbridgeConnected).map((a) => a.gate.id));
    for (const [gateId, jb] of this.jetbridges.entries()) {
      const target = connectedGates.has(gateId) ? 1 : 0;
      jb.progress += (target - jb.progress) * Math.min(1, dt * 2.5);
      jb.mesh.position.z = jb.baseZ + jb.dirZ * (14 + jb.progress * 15);
    }

    // Sync ground vehicles (Tug, FOD car, Fire truck)
    const activeVeh = new Set();
    for (const v of engine.vehicles) {
      activeVeh.add(v.id);
      let entry = this.vehicleMeshes.get(v.id);
      if (!entry) {
        entry = this._createVehicleMesh(v);
        this.vehicleMeshes.set(v.id, entry);
      }
      entry.group.position.set(v.x, 0, v.z);
      entry.group.rotation.y = -v.heading;
      entry.beacon.visible = Math.floor(this.clockTime * 7) % 2 === 0;
    }
    for (const [id, entry] of this.vehicleMeshes.entries()) {
      if (!activeVeh.has(id)) {
        this.scene.remove(entry.group);
        this.vehicleMeshes.delete(id);
      }
    }

    // Update Dynamic PAPI lights based on closest approaching aircraft per runway
    for (const id of ['N', 'S']) {
      const app = engine.aircraft.find(
        (a) => !a.completed && a.runway === id && (a.state === 'FINAL' || a.state === 'APP_HANDOFF_TWR')
      );
      let whites = 2;
      if (app) {
        const threshX = this.dir === '05' ? -760 : 760;
        const dist = Math.max(10, Math.abs(app.x - threshX));
        const ratio = app.y / dist;
        if (ratio > 0.17) whites = 3;
        else if (ratio < 0.12) whites = 1;
        else whites = 2;
      }
      this.papiLamps[id].forEach((l, idx) => {
        l.mat.color.set(idx < whites ? '#ffffff' : '#ef4444');
      });
    }

    // Selection ring
    if (selectedAc && !selectedAc.completed) {
      this.selectionRing.visible = true;
      this.selectionRing.position.set(selectedAc.x, Math.max(0.9, selectedAc.y + 0.5), selectedAc.z);
      const pulse = 1 + Math.sin(this.clockTime * 6) * 0.12;
      this.selectionRing.scale.set(pulse * selectedAc.acType.scale, pulse * selectedAc.acType.scale, 1);
    } else {
      this.selectionRing.visible = false;
    }

    // Update Touchdown Smoke particles
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const p = this.smokeParticles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.smokeParticles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = p.age / p.maxAge;
      const sc = 1 + t * 2.4;
      p.mesh.scale.set(sc, sc * 0.7, sc);
      p.mat.opacity = 0.72 * (1 - t);
    }

    // Rain & Lightning animation in STORM
    if (this.weather.rain && this.rainPoints.visible) {
      const posAttr = this.rainPoints.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - 180 * dt;
        if (y < 0) y = 240;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
      this.rainPoints.position.set(this.camera.position.x, 0, this.camera.position.z);
    }

    if (this.weather.lightning) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 11;
        this.flashIntensity = 2.6;
        if (this.callbacks.onLightning) this.callbacks.onLightning();
      }
      if (this.flashIntensity > 0) {
        this.flashIntensity = Math.max(0, this.flashIntensity - dt * 9);
        this.sunLight.intensity = this.weather.sunIntensity + this.flashIntensity;
      }
    }

    // Update Camera position
    if (this.cameraMode === 'TRACK' && selectedAc) {
      this.towerMesh.visible = true;
      const dist = this.trackDistance * selectedAc.acType.scale;
      const angle = -selectedAc.heading + Math.PI + this.trackAzimuth;
      const cx = selectedAc.x + Math.cos(angle) * dist;
      const cz = selectedAc.z - Math.sin(angle) * dist;
      const cy = Math.max(12, selectedAc.y + 34);
      this.camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 6));
      this.camera.lookAt(selectedAc.x, selectedAc.y + 5, selectedAc.z);
    } else {
      if (this.cameraMode === 'TRACK' && !selectedAc) {
        this.setCameraMode('TOWER');
      }
      this.towerMesh.visible = false;
      const tx = AIRPORT.towerPos.x;
      const ty = AIRPORT.towerPos.y;
      const tz = AIRPORT.towerPos.z;
      this.camera.position.set(tx, ty, tz);
      const lookX = tx + Math.cos(this.towerYaw) * Math.cos(this.towerPitch) * 200;
      const lookY = ty + Math.sin(this.towerPitch) * 200;
      const lookZ = tz + Math.sin(this.towerYaw) * Math.cos(this.towerPitch) * 200;
      this.camera.lookAt(lookX, lookY, lookZ);
    }

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Projects visible aircraft into 2D screen coordinates for crisp floating labels.
   * Returns empty list in heavy fog when aircraft are far, encouraging real radar reliance!
   */
  getProjectedLabels(engine) {
    const labels = [];
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const vec = new THREE.Vector3();

    for (const ac of engine.aircraft) {
      if (ac.completed) continue;
      // In heavy fog, hide distant 3D labels beyond 340 units so players genuinely rely on 2D Radar & ASDE-X!
      const distFromCam = Math.hypot(ac.x - this.camera.position.x, ac.y - this.camera.position.y, ac.z - this.camera.position.z);
      if (this.weather.fogHeavy && distFromCam > 360) continue;

      vec.set(ac.x, ac.y + 13 * ac.acType.scale, ac.z);
      vec.project(this.camera);
      if (vec.z > 1) continue;
      const sx = (vec.x * 0.5 + 0.5) * w;
      const sy = (-vec.y * 0.5 + 0.5) * h;
      if (sx < -40 || sx > w + 40 || sy < -20 || sy > h + 20) continue;
      labels.push({
        id: ac.id,
        callsign: ac.callsign,
        kind: ac.kind,
        emergency: ac.emergency,
        needsAttention: ac.needsAttention,
        x: sx,
        y: sy
      });
    }
    return labels;
  }

  _initPointerControls() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';

    const pointers = new Map();
    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;
    let lastPinchDist = null;
    const raycaster = new THREE.Raycaster();

    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        dragging = true;
        movedDist = 0;
        lastX = e.clientX;
        lastY = e.clientY;
        lastPinchDist = null;
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist !== null) {
          const delta = lastPinchDist - dist;
          if (this.cameraMode === 'TOWER') {
            this.towerFov = Math.max(16, Math.min(60, this.towerFov + delta * 0.12));
            this.camera.fov = this.towerFov;
            this.camera.updateProjectionMatrix();
          } else {
            this.trackDistance = Math.max(55, Math.min(260, this.trackDistance + delta * 0.45));
          }
        }
        lastPinchDist = dist;
        movedDist += 10;
        return;
      }

      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist += Math.hypot(dx, dy);

      const sens = this.cameraMode === 'TOWER' ? (this.towerFov / 48) * 0.0042 : 0.0065;
      if (this.cameraMode === 'TOWER') {
        this.towerYaw -= dx * sens;
        this.towerPitch = Math.max(-0.58, Math.min(0.32, this.towerPitch - dy * sens));
      } else {
        this.trackAzimuth -= dx * sens;
      }
    });

    const endPointer = (e) => {
      const wasSingleTap = pointers.size === 1 && movedDist < 9;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinchDist = null;
      if (pointers.size === 0) dragging = false;

      if (wasSingleTap) {
        const rect = el.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(ndc, this.camera);
        const meshes = Array.from(this.aircraftMeshes.values()).map((entry) => entry.group);
        const hits = raycaster.intersectObjects(meshes, true);
        if (hits.length > 0 && hits[0].object.userData.aircraftId) {
          if (this.callbacks.onSelectAircraft) {
            this.callbacks.onSelectAircraft(hits[0].object.userData.aircraftId);
          }
        }
      }
    };

    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);

    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.cameraMode === 'TOWER') {
          this.towerFov = Math.max(16, Math.min(60, this.towerFov + e.deltaY * 0.03));
          this.camera.fov = this.towerFov;
          this.camera.updateProjectionMatrix();
        } else {
          this.trackDistance = Math.max(55, Math.min(260, this.trackDistance + e.deltaY * 0.14));
        }
      },
      { passive: false }
    );
  }

  _initResizeObserver() {
    this.resizeObserver = new ResizeObserver(() => {
      const w = this.container.clientWidth || 800;
      const h = Math.max(1, this.container.clientHeight || 360);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this.resizeObserver.observe(this.container);
  }
}
