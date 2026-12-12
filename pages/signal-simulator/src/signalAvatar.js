import * as THREE from 'three';

/**
 * 可隨物理介質真實變形的 3D 訊號化身（Shapeshifting Signal Avatar）
 * 支援形態：
 * - diff_pulse     : 主機板差動雙脈衝（D+ / D- 反相光球 + 方向箭頭）
 * - cpu_logic      : CPU 矽晶圓高速邏輯光流
 * - cmos_gate      : 微觀 CMOS 電晶體 0/1 邏輯脈衝
 * - twisted_helix  : Cat6 雙絞線螺旋纏繞差動脈衝
 * - wifi_wavefront : Wi-Fi 5 GHz 展開電磁波前同心環
 * - fiber_photon   : 光纖雷射光子針（全反射彈跳）
 * - gpu_tensor     : GPU 張量矩陣運算結晶方塊
 * - amber_stream   : 回程琥珀金串流光束
 */
export class SignalAvatar {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);

    // Dynamic point light carried by the signal so nearby chips/walls light up as you pass!
    this.light = new THREE.PointLight(0x22d3ee, 4.2, 16);
    this.root.add(this.light);

    // Always-visible directional arrow cone inside avatar (so paused state unambiguously shows heading!)
    const noseGeo = new THREE.ConeGeometry(0.28, 0.78, 12);
    noseGeo.rotateX(Math.PI / 2);
    this.noseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });
    this.nose = new THREE.Mesh(noseGeo, this.noseMat);
    this.nose.position.z = 0.75;
    this.root.add(this.nose);

    // 1. Differential Dual Pulse (D+ / D-)
    this.diffGroup = new THREE.Group();
    this.dPlus = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 1.8 })
    );
    this.dMinus = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4 })
    );
    this.dPlus.position.set(0.35, 0.18, 0);
    this.dMinus.position.set(-0.35, -0.18, 0);
    this.diffGroup.add(this.dPlus, this.dMinus);
    this.root.add(this.diffGroup);

    // 2. CPU / CMOS Logic Core (octahedron + orbiting bit rings)
    this.cpuGroup = new THREE.Group();
    this.cpuCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x34d399, emissiveIntensity: 1.7, roughness: 0.15 })
    );
    this.cpuRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.055, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    this.cpuGroup.add(this.cpuCore, this.cpuRing);
    this.root.add(this.cpuGroup);

    // 3. Wi-Fi Electromagnetic Wavefront Rings
    this.wifiGroup = new THREE.Group();
    this.wifiWaveRings = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.55 + i * 0.34, 0.045, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 - i * 0.18 })
      );
      r.position.z = 0.4 - i * 0.42;
      this.wifiGroup.add(r);
      this.wifiWaveRings.push(r);
    }
    this.root.add(this.wifiGroup);

    // 4. Fiber Optic Laser Photon Needle
    this.photonGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 2.2, 12),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    beam.rotation.x = Math.PI / 2;
    const halo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 2.4, 12),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.42 })
    );
    halo.rotation.x = Math.PI / 2;
    this.photonGroup.add(beam, halo);
    this.root.add(this.photonGroup);

    // 5. GPU Tensor Cube
    this.tensorGroup = new THREE.Group();
    this.tensorCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.75, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 1.5, roughness: 0.2 })
    );
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.95, 0.95, 0.95)),
      new THREE.LineBasicMaterial({ color: 0x67e8f9 })
    );
    this.tensorGroup.add(this.tensorCube, wire);
    this.root.add(this.tensorGroup);

    // 6. Amber Streaming Comet (Return Reply)
    this.amberGroup = new THREE.Group();
    const amberCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 2.0 })
    );
    this.amberTail1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.055, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 })
    );
    this.amberTail1.position.z = -0.35;
    this.amberTail2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.84, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.5 })
    );
    this.amberTail2.position.z = -0.85;
    this.amberGroup.add(amberCore, this.amberTail1, this.amberTail2);
    this.root.add(this.amberGroup);

    this.currentPos = new THREE.Vector3(-1, 0.8, 4.95);
    this.currentTangent = new THREE.Vector3(1, 0, 0);
    this.form = 'diff_pulse';
  }

  update({ pos, tangent, form, direction, clockSec }) {
    this.currentPos.copy(pos);
    this.currentTangent.copy(tangent).normalize();
    this.form = form;

    this.root.position.copy(pos);
    this.root.lookAt(pos.clone().add(this.currentTangent));

    const isAmber = direction === 'response' || direction === 'parallel' || form === 'amber_stream';
    const isEmerald = form === 'gpu_tensor' || form === 'cmos_gate';
    const colHex = isAmber ? 0xf59e0b : isEmerald ? 0x34d399 : 0x22d3ee;

    this.light.color.setHex(colHex);
    this.noseMat.emissive.setHex(colHex);

    // Toggle visible morph form
    this.diffGroup.visible = form === 'diff_pulse' || form === 'twisted_helix';
    this.cpuGroup.visible = form === 'cpu_logic' || form === 'cmos_gate';
    this.wifiGroup.visible = form === 'wifi_wavefront';
    this.photonGroup.visible = form === 'fiber_photon';
    this.tensorGroup.visible = form === 'gpu_tensor';
    this.amberGroup.visible = form === 'amber_stream';

    if (form === 'twisted_helix') {
      const a = clockSec * 9.0;
      this.dPlus.position.set(Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0);
      this.dMinus.position.set(-Math.cos(a) * 0.38, -Math.sin(a) * 0.38, 0);
      this.dPlus.material.emissive.setHex(isAmber ? 0xf59e0b : 0x22d3ee);
    } else if (form === 'diff_pulse') {
      const wave = Math.sin(clockSec * 12) * 0.22;
      this.dPlus.position.set(0.32, wave, 0);
      this.dMinus.position.set(-0.32, -wave, 0);
      this.dPlus.material.emissive.setHex(0x22d3ee);
    }

    if (this.cpuGroup.visible) {
      this.cpuCore.rotation.y = clockSec * 3.5;
      this.cpuRing.rotation.x = clockSec * 4.2;
    }

    if (this.wifiGroup.visible) {
      this.wifiWaveRings.forEach((r, idx) => {
        const pulse = ((clockSec * 1.8 + idx * 0.25) % 1);
        r.scale.setScalar(0.55 + pulse * 1.15);
        r.material.color.setHex(isAmber ? 0xf59e0b : 0x22d3ee);
        r.material.opacity = (1 - pulse) * 0.9;
      });
    }

    if (this.tensorGroup.visible) {
      this.tensorCube.rotation.set(clockSec * 1.8, clockSec * 2.4, 0);
    }

    if (this.amberGroup.visible) {
      this.amberTail1.rotation.z = clockSec * 4;
      this.amberTail2.rotation.z = -clockSec * 3;
    }
  }
}

/**
 * 右下角 3D 世界平面小地圖（顯示六大區域、有線／Wi-Fi 雙路、回程光纖與訊號即時位置）
 */
export class WorldMinimap {
  constructor(canvasEl, { onClickX } = {}) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.onClickX = onClickX || (() => {});

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const u = (e.clientX - rect.left) / rect.width;
      const worldX = -10 + u * 192;
      this.onClickX(worldX);
    });
  }

  render({ avatarPos, avatarTangent, mode, direction }) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    c.clearRect(0, 0, w, h);

    c.fillStyle = 'rgba(5, 10, 19, 0.92)';
    c.fillRect(0, 0, w, h);

    const mx = (wx) => ((wx + 12) / 196) * w;
    const mz = (wz) => (h * 0.5) + (wz / 28) * h;

    // 5 Realm backdrop markers
    const zones = [
      { x0: -10, x1: 38, label: '電腦/CPU', col: 'rgba(34,211,238,0.12)' },
      { x0: 39, x1: 75, label: '區網/路由', col: 'rgba(56,189,248,0.12)' },
      { x0: 76, x1: 127, label: '光纖骨幹', col: 'rgba(96,165,250,0.12)' },
      { x0: 128, x1: 178, label: '雙 GPU', col: 'rgba(52,211,153,0.14)' },
    ];
    zones.forEach((z) => {
      const x = mx(z.x0);
      const zw = mx(z.x1) - x;
      c.fillStyle = z.col;
      c.fillRect(x, 12, zw, h - 18);
      c.fillStyle = '#94a3b8';
      c.font = '600 9px "Noto Sans TC", sans-serif';
      c.fillText(z.label, x + 4, 10);
    });

    // Wired & Wi-Fi tracks
    c.strokeStyle = mode === 'wired' ? '#22d3ee' : 'rgba(148,163,184,0.3)';
    c.lineWidth = mode === 'wired' ? 2 : 1;
    c.beginPath();
    c.moveTo(mx(36), mz(-5));
    c.lineTo(mx(54), mz(-8));
    c.lineTo(mx(72), mz(0));
    c.stroke();

    c.strokeStyle = mode === 'wifi' ? '#22d3ee' : 'rgba(148,163,184,0.3)';
    c.lineWidth = mode === 'wifi' ? 2 : 1;
    c.beginPath();
    c.moveTo(mx(36), mz(5));
    c.lineTo(mx(54), mz(8));
    c.lineTo(mx(72), mz(0));
    c.stroke();

    // Outbound cyan fiber & Return amber fiber
    c.strokeStyle = '#22d3ee';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(mx(72), mz(0));
    c.lineTo(mx(114), mz(-3.5));
    c.lineTo(mx(164), mz(-7.5));
    c.stroke();

    c.strokeStyle = '#f59e0b';
    c.setLineDash([4, 3]);
    c.beginPath();
    c.moveTo(mx(164), mz(7.5));
    c.lineTo(mx(104), mz(10));
    c.lineTo(mx(72), mz(0));
    c.stroke();
    c.setLineDash([]);

    // Live Signal Avatar Dot + Heading Arrow
    const px = mx(avatarPos.x);
    const py = mz(avatarPos.z);
    const col = direction === 'response' || direction === 'parallel' ? '#f59e0b' : direction === 'compute' ? '#34d399' : '#22d3ee';

    c.fillStyle = col;
    c.beginPath();
    c.arc(px, py, 5, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px + avatarTangent.x * 9, py + avatarTangent.z * 9);
    c.stroke();
  }
}
