import * as THREE from 'three';

/**
 * 3D 世界場景建置器：涵蓋六大立體硬體領域與所有軌道曲線
 * 座標佈局（X 軸由左至右貫穿全局）：
 *  - x = -8..10  : 家用電腦 3D 螢幕、機械鍵盤 (Enter) 與 USB 差動纜線
 *  - x = 10..38  : 3D 主機板 PCB 大都會（DDR5 RAM、PCH、探點 A/B 差動走線、緩慢漂移電子雲）
 *  - x = 18..25, y = 2..11 : 微觀深入 CPU 內部（可升起散熱蓋 IHS、L1/L2 快取塔、ALU 管線、CMOS 電晶體閘極陣列）
 *  - x = 38..74  : 有線（PHY/隔離變壓器/RJ45/雙絞線螺旋隧道 z=-8）與 Wi-Fi（RF/天線/電磁波 z=+8）分歧並匯合於整合路由器
 *  - x = 74..128 : ONT 光電轉換、單模光纖全反射玻璃隧道、ISP 接取與骨幹 ＋ 下方琥珀色非對稱回程光纖
 *  - x = 128..178: 資料中心機櫃走廊、100GbE 網卡、分詞器方塊閘門、雙 GPU (HBM + Tensor Core + KV Cache + NVLink 互連橋)
 */

function makeLabelSprite(text, subtext = '', accent = '#22d3ee', scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(6, 12, 22, 0.88)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 14, 492, 100, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, subtext ? 58 : 74);

  if (subtext) {
    ctx.fillStyle = accent;
    ctx.font = '24px "JetBrains Mono", "Noto Sans TC", sans-serif';
    ctx.fillText(subtext, 256, 94);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.4 * scale, 1.35 * scale, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function buildSignalWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);

  const clickables = [];
  const registerClickable = (obj, labKey, label) => {
    obj.traverse((c) => {
      if (c.isMesh) {
        c.userData.labKey = labKey;
        c.userData.hitLabel = label;
        clickables.push(c);
      }
    });
  };

  // Shared PBR materials
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x141d2e, roughness: 0.42, metalness: 0.65 });
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x091922, roughness: 0.52, metalness: 0.25 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xd98a3c, roughness: 0.28, metalness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0be52, roughness: 0.24, metalness: 0.9 });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const emeraldGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  // Subtle dark floor reference plane with luminous architectural runway lines (not a busy grid)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 90),
    new THREE.MeshStandardMaterial({ color: 0x050810, roughness: 0.85, metalness: 0.15 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(82, -1.6, 0);
  world.add(floor);

  // =========================================================================
  // REALM 1: HOME DESK — 3D LIVE MONITOR & MECHANICAL KEYBOARD (x: -10..10)
  // =========================================================================
  const monitorCanvas = document.createElement('canvas');
  monitorCanvas.width = 768;
  monitorCanvas.height = 448;
  const monitorCtx = monitorCanvas.getContext('2d');
  const monitorTex = new THREE.CanvasTexture(monitorCanvas);
  monitorTex.colorSpace = THREE.SRGBColorSpace;

  function updateMonitorTexture(promptText, replyText, statusLine) {
    const c = monitorCtx;
    c.fillStyle = '#070d18';
    c.fillRect(0, 0, 768, 448);

    // Header strip
    c.fillStyle = '#0f1c30';
    c.fillRect(0, 0, 768, 56);
    c.fillStyle = '#22d3ee';
    c.font = 'bold 22px "JetBrains Mono", "Noto Sans TC", sans-serif';
    c.fillText('HOME PC · AI CHAT TERMINAL', 24, 36);
    c.fillStyle = '#34d399';
    c.font = '18px "JetBrains Mono", sans-serif';
    c.fillText(statusLine || 'TLS 1.3 READY', 490, 36);

    // User Prompt Bubble
    c.fillStyle = 'rgba(34, 211, 238, 0.15)';
    c.strokeStyle = '#22d3ee';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(28, 84, 712, 76, 14);
    c.fill();
    c.stroke();

    c.fillStyle = '#22d3ee';
    c.font = 'bold 20px "Noto Sans TC", sans-serif';
    c.fillText('你（按下 Enter 送出）：', 46, 114);
    c.fillStyle = '#f8fafc';
    c.font = 'bold 26px "Noto Sans TC", sans-serif';
    c.fillText(promptText || '天空為什麼是藍色的？', 46, 146);

    // AI Reply Box
    c.fillStyle = 'rgba(245, 158, 11, 0.12)';
    c.strokeStyle = replyText ? '#f59e0b' : 'rgba(148,163,184,0.3)';
    c.beginPath();
    c.roundRect(28, 184, 712, 232, 14);
    c.fill();
    c.stroke();

    c.fillStyle = '#f59e0b';
    c.font = 'bold 20px "Noto Sans TC", sans-serif';
    c.fillText('AI 串流回覆：', 46, 216);

    c.fillStyle = replyText ? '#fef3c7' : '#64748b';
    c.font = '24px "Noto Sans TC", sans-serif';
    const body = replyText || '等待訊號穿越主機板、光纖與資料中心 GPU...';
    // Wrap text neatly for 3D monitor legibility
    const maxChars = 25;
    let lineY = 258;
    for (let i = 0; i < body.length; i += maxChars) {
      c.fillText(body.slice(i, i + maxChars), 46, lineY);
      lineY += 36;
    }

    monitorTex.needsUpdate = true;
  }
  updateMonitorTexture('天空為什麼是藍色的？', '', 'READY · PRESS ENTER');

  const deskGroup = new THREE.Group();
  world.add(deskGroup);

  // 3D Monitor chassis & live glowing screen
  const monFrame = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 10.6), darkMetal);
  monFrame.position.set(-7.5, 4.6, -1.0);
  const monScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(10.0, 5.6),
    new THREE.MeshBasicMaterial({ map: monitorTex })
  );
  monScreen.rotation.y = Math.PI / 2;
  monScreen.position.set(-7.18, 4.6, -1.0);
  const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 1.4), darkMetal);
  monStand.position.set(-7.8, 0.6, -1.0);
  deskGroup.add(monFrame, monScreen, monStand);
  registerClickable(monFrame, 'split', '家用 3D 電腦螢幕');

  // 3D Mechanical Keyboard with pressable glowing ENTER key
  const kbdBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 9.2), darkMetal);
  kbdBase.position.set(-1.5, 0.0, 2.2);
  deskGroup.add(kbdBase);

  const keyGeo = new THREE.BoxGeometry(0.65, 0.28, 0.65);
  const keyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.25 });
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 9; c++) {
      if (r === 2 && (c === 7 || c === 8)) continue; // reserve for wide Enter key
      const k = new THREE.Mesh(keyGeo, keyMat);
      k.position.set(-2.7 + r * 0.82, 0.34, -1.4 + c * 0.86);
      deskGroup.add(k);
    }
  }
  const enterKey = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.4, 1.65), cyanGlowMat.clone());
  enterKey.position.set(-1.05, 0.42, 4.95);
  deskGroup.add(enterKey);

  const lblKbd = makeLabelSprite('鍵盤 Enter 觸發', 'USB 差動中斷線', '#22d3ee', 0.85);
  lblKbd.position.set(-1.2, 2.6, 5.2);
  deskGroup.add(lblKbd);

  // Transparent USB Cable Tube from keyboard to PCH USB Controller
  const usbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.5, 0.35, 4.95),
    new THREE.Vector3(5.2, 0.5, 6.2),
    new THREE.Vector3(10.8, 0.55, 6.0),
    new THREE.Vector3(14.5, 0.55, 5.8),
  ]);
  const usbSleeve = new THREE.Mesh(
    new THREE.TubeGeometry(usbCurve, 32, 0.28, 10, false),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.24, roughness: 0.2 })
  );
  deskGroup.add(usbSleeve);

  // =========================================================================
  // REALM 1B & 2: 3D MOTHERBOARD METROPOLIS + OPEN-LID MICRO CPU (x: 10..38)
  // =========================================================================
  const moboGroup = new THREE.Group();
  world.add(moboGroup);

  const pcbSlab = new THREE.Mesh(new THREE.BoxGeometry(28, 0.45, 22), pcbMat);
  pcbSlab.position.set(24, -0.35, 0);
  moboGroup.add(pcbSlab);

  // Subtle glowing copper motherboard bus tracks on top surface
  for (let i = -8; i <= 8; i += 2) {
    const trace = new THREE.Mesh(new THREE.BoxGeometry(26, 0.04, 0.08), copperMat);
    trace.position.set(24, -0.1, i);
    moboGroup.add(trace);
  }

  // Decorative VRM heatsinks & SMD Capacitor Towers for rich cyberpunk PCB skyline
  const capGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.05, 12);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 });
  for (let i = 0; i < 10; i++) {
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(13.2 + (i % 5) * 1.1, 0.4, i < 5 ? -7.8 : -9.0);
    moboGroup.add(cap);
  }
  const vrmSink = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 8.2), darkMetal);
  vrmSink.position.set(12.2, 0.95, -0.5);
  moboGroup.add(vrmSink);

  // PCH USB Controller Chip (x: 15, z: 5.8)
  const pchChip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 3.2), darkMetal);
  pchChip.position.set(15.2, 0.32, 5.8);
  const pchGlow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 2.4), cyanGlowMat);
  pchGlow.position.set(15.2, 0.78, 5.8);
  moboGroup.add(pchChip, pchGlow);

  const lblPch = makeLabelSprite('PCH USB 控制器', 'xHCI 中斷發送', '#22d3ee', 0.72);
  lblPch.position.set(15.2, 2.3, 6.2);
  moboGroup.add(lblPch);

  // DDR5 RAM Glowing DIMM Towers (x: 26, z: -7.2)
  const ramGroup = new THREE.Group();
  for (let s = 0; s < 2; s++) {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.8, 0.5), darkMetal);
    stick.position.set(26.5, 1.35, -7.2 - s * 1.15);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 0.56), cyanGlowMat);
    bar.position.set(26.5, 2.75, -7.2 - s * 1.15);
    ramGroup.add(stick, bar);
  }
  moboGroup.add(ramGroup);
  registerClickable(ramGroup, 'probe', 'DDR5 主記憶體');

  const lblRam = makeLabelSprite('DDR5 主記憶體', 'Prompt 緩衝與 DMA 讀取', '#22d3ee', 0.78);
  lblRam.position.set(26.5, 4.4, -7.8);
  moboGroup.add(lblRam);

  // 15 cm Highlighted Differential Trace + 3D Probe Needles A & B + Slow Drift Electron Cloud
  const diffTraceCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(26.5, 0.15, -5.8),
    new THREE.Vector3(29.5, 0.15, -3.5),
    new THREE.Vector3(32.5, 0.15, -3.5),
    new THREE.Vector3(35.0, 0.15, -4.2),
  ]);
  [-0.14, 0.14].forEach((zOff) => {
    const railPts = diffTraceCurve.getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, p.z + zOff));
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 28, 0.055, 8, false), goldMat);
    registerClickable(rail, 'probe', '15cm 差動走線（點此開 A/B 波形）');
    moboGroup.add(rail);
  });

  // 3D Oscilloscope Probe A & Probe B needles perched above the 15cm trace
  function makeProbeNeedle(pos, colorHex, tag) {
    const pg = new THREE.Group();
    pg.position.copy(pos);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 10), goldMat);
    tip.rotation.x = Math.PI;
    tip.position.y = 0.45;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.18, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.45, roughness: 0.3 })
    );
    body.position.y = 2.0;
    pg.add(tip, body);
    const lbl = makeLabelSprite(tag, '點擊量測 1.00ns', colorHex, 0.65);
    lbl.position.y = 3.9;
    pg.add(lbl);
    registerClickable(pg, 'probe', tag);
    moboGroup.add(pg);
  }
  makeProbeNeedle(new THREE.Vector3(27.5, 0.2, -5.0), '#22d3ee', '探點 A (0cm)');
  makeProbeNeedle(new THREE.Vector3(33.5, 0.2, -3.8), '#f59e0b', '探點 B (15cm)');

  // Slow-drifting copper free electron cloud (visually demonstrates slow electron drift vs fast EM wavefront!)
  const electronCount = 42;
  const electronMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.08, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    electronCount
  );
  moboGroup.add(electronMesh);

  // ---- MICRO-DIVE CPU SOCKET + OPENABLE IHS LID + SILICON DIE + CMOS TRANSISTOR ARRAY ----
  const cpuGroup = new THREE.Group();
  cpuGroup.position.set(20.5, 0, 0.2);
  moboGroup.add(cpuGroup);

  // Socket & green/black organic substrate
  const cpuSubstrate = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 7.2), new THREE.MeshStandardMaterial({ color: 0x0b3328, roughness: 0.4 }));
  cpuSubstrate.position.y = 0.18;
  cpuGroup.add(cpuSubstrate);

  // Openeable Brushed-Metal CPU Integrated Heat Spreader (IHS Lid)
  const cpuLid = new THREE.Group();
  cpuLid.position.set(0, 0.72, 0);
  const lidBody = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.36, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.9 })
  );
  cpuLid.add(lidBody);
  const lidLbl = makeLabelSprite('CPU 散熱蓋 (IHS)', '深入核心微架構與電晶體', '#22d3ee', 0.85);
  lidLbl.position.set(0, 1.35, 0);
  cpuLid.add(lidLbl);
  cpuGroup.add(cpuLid);

  // Elevated / Magnified Silicon Micro-Architecture Chamber (y = 1.0 .. 10.5 inside open CPU!)
  const microCpu = new THREE.Group();
  microCpu.position.set(0, 0.5, 0);
  cpuGroup.add(microCpu);

  // Silicon Die Baseplate with glowing lithographic wafer glow
  const siliconDie = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.22, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x082032, emissive: 0x0e4466, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.75 })
  );
  siliconDie.position.y = 0.15;
  microCpu.add(siliconDie);

  // L1 / L2 / L3 Cache SRAM Memory Array Towers (left bank of CPU Die)
  const cacheTowers = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const h = 1.6 + (r === 0 ? 1.0 : 0.4);
      const t = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, h, 0.68),
        new THREE.MeshStandardMaterial({ color: 0x0f3b57, emissive: 0x22d3ee, emissiveIntensity: 0.38, roughness: 0.25 })
      );
      t.position.set(-2.1 + r * 0.92, h / 2 + 0.3, -1.7 + c * 1.12);
      microCpu.add(t);
      cacheTowers.push(t);
    }
  }
  const lblCache = makeLabelSprite('L1 / L2 快取與控制單元', 'FETCH → DECODE 指令管線', '#38bdf8', 0.68);
  lblCache.position.set(-1.5, 4.4, -2.0);
  microCpu.add(lblCache);

  // ALU Execution Core (Spinning holographic register rings at y = 5.4)
  const aluRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.08, 12, 40), cyanGlowMat);
  aluRing1.position.set(0.6, 5.2, 0.0);
  const aluRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.06, 10, 32), emeraldGlowMat);
  aluRing2.position.set(0.6, 5.2, 0.0);
  aluRing2.rotation.x = Math.PI / 2;
  microCpu.add(aluRing1, aluRing2);

  // Microscopic CMOS MOSFET Transistor Gate Array (Elevated crystal deck at y = 7.4..9.4 so rollercoaster swoops right through!)
  const cmosDeck = new THREE.Group();
  cmosDeck.position.set(0.6, 7.6, 0);
  microCpu.add(cmosDeck);

  const cmosBase = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.24, 5.2),
    new THREE.MeshPhysicalMaterial({ color: 0x0a2538, transparent: true, opacity: 0.62, roughness: 0.2 })
  );
  cmosDeck.add(cmosBase);

  const cmosGates = [];
  for (let i = 0; i < 6; i++) {
    const gx = -2.6 + i * 1.05;
    const rowZ = i % 2 === 0 ? -1.1 : 1.1;
    const gateGroup = new THREE.Group();
    gateGroup.position.set(gx, 0.15, rowZ);

    // N+ Source & Drain blocks
    const src = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.55), copperMat);
    src.position.set(-0.34, 0.21, 0);
    const drn = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.55), copperMat);
    drn.position.set(0.34, 0.21, 0);

    // Polysilicon vertical Gate electrode (snaps glowing ON/OFF 0 <-> 1!)
    const gateMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    const gateBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.62), gateMat);
    gateBar.position.set(0, 0.85, 0);

    // Conductive channel bridge between Source & Drain that lights up when Gate = 1
    const channelMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.2 });
    const channel = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.48), channelMat);
    channel.position.set(0, 0.18, 0);

    gateGroup.add(src, drn, gateBar, channel);
    cmosDeck.add(gateGroup);
    cmosGates.push({ gateBar, channel, phaseOff: i * 1.05 });
  }

  const lblCmos = makeLabelSprite('微觀 CMOS 電晶體閘極', 'MOSFET 0 ↔ 1 翻轉執行 TLS 加密', '#34d399', 0.72);
  lblCmos.position.set(0.6, 10.6, 0);
  microCpu.add(lblCmos);

  // Dual NIC Chips on Motherboard right edge
  const ethNic = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 2.6), darkMetal);
  ethNic.position.set(35.8, 0.22, -4.5);
  const wifiNic = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 2.6), darkMetal);
  wifiNic.position.set(35.8, 0.22, 4.5);
  moboGroup.add(ethNic, wifiNic);

  // =========================================================================
  // REALM 3: WIRED vs WI-FI BIFURCATION & INTEGRATED HOME ROUTER (x: 38..76)
  // =========================================================================
  const lanGroup = new THREE.Group();
  world.add(lanGroup);

  // ---- WIRED BRANCH (z = -8) ----
  const wiredGroup = new THREE.Group();
  lanGroup.add(wiredGroup);

  // PHY Chip + 3D Toroidal Magnetics Isolation Transformer Coils + Transparent RJ45 Plug
  const phyBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 2.4), darkMetal);
  phyBox.position.set(41.5, 0.3, -8);
  wiredGroup.add(phyBox);

  // 3 Copper Toroid Coils (Isolation Transformer Magnetics)
  for (let i = 0; i < 3; i++) {
    const toroid = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 10, 22), copperMat);
    toroid.position.set(44.2 + i * 0.65, 0.55, -8);
    toroid.rotation.y = Math.PI / 2;
    wiredGroup.add(toroid);
  }

  // Transparent RJ45 Crystal Plug with 8 gold pins
  const rj45Body = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.35, 1.9),
    new THREE.MeshPhysicalMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.35, roughness: 0.1, clearcoat: 0.8 })
  );
  rj45Body.position.set(48.2, 0.65, -8);
  wiredGroup.add(rj45Body);
  for (let p = 0; p < 8; p++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.09), goldMat);
    pin.position.set(48.4, 1.15, -8.65 + p * 0.185);
    wiredGroup.add(pin);
  }

  // 3D Cat6 Twisted-Pair Copper Helix Tunnel (x: 49.5 .. 69.5, z: -8 -> -1.5)
  const cat6CenterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(49.5, 0.7, -8),
    new THREE.Vector3(56.0, 1.1, -8.2),
    new THREE.Vector3(63.0, 1.1, -6.2),
    new THREE.Vector3(69.5, 0.9, -1.6),
  ]);
  const cat6OuterJacket = new THREE.Mesh(
    new THREE.TubeGeometry(cat6CenterCurve, 44, 0.95, 14, false),
    new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.16, roughness: 0.2, side: THREE.DoubleSide })
  );
  wiredGroup.add(cat6OuterJacket);

  // Two intertwined twisted copper strands inside Cat6 cable
  [0, Math.PI].forEach((phaseOff) => {
    const strandPts = [];
    for (let i = 0; i <= 54; i++) {
      const u = i / 54;
      const pt = cat6CenterCurve.getPointAt(u);
      const ang = u * Math.PI * 16 + phaseOff;
      strandPts.push(new THREE.Vector3(pt.x, pt.y + Math.sin(ang) * 0.42, pt.z + Math.cos(ang) * 0.42));
    }
    const strand = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strandPts), 80, 0.09, 6, false),
      phaseOff === 0 ? copperMat : cyanGlowMat
    );
    wiredGroup.add(strand);
  });

  const lblWired = makeLabelSprite('有線路徑 · 1000BASE-T', 'PHY → 變壓器 → RJ45 → Cat6 雙絞線', '#22d3ee', 0.82);
  lblWired.position.set(57, 3.6, -8.5);
  wiredGroup.add(lblWired);

  // ---- WI-FI BRANCH (z = +8) ----
  const wifiGroup = new THREE.Group();
  lanGroup.add(wifiGroup);

  const rfChip = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.85, 2.5), darkMetal);
  rfChip.position.set(42.2, 0.3, 8);
  const txMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4.4, 12), darkMetal);
  txMast.position.set(46.2, 2.1, 8);
  const txTip = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), cyanGlowMat);
  txTip.position.set(46.2, 4.4, 8);
  wifiGroup.add(rfChip, txMast, txTip);

  // Animated concentric 3D Wi-Fi electromagnetic wavefront rings surfing across air!
  const wifiRings = [];
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.1 + i * 0.25, 0.06, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 })
    );
    ring.rotation.y = Math.PI / 2;
    ring.position.set(49 + i * 3.2, 3.6, 8 - i * 0.55);
    wifiGroup.add(ring);
    wifiRings.push(ring);
  }

  const lblWifi = makeLabelSprite('Wi-Fi 6 · 5 GHz OFDM', '射頻調變 → 天線 → 空間電磁波前', '#38bdf8', 0.82);
  lblWifi.position.set(57, 6.2, 8.2);
  wifiGroup.add(lblWifi);

  // ---- CONVERGENCE: HOME INTEGRATED AP + ROUTER (x: 72, z: 0) ----
  const homeRouterGroup = new THREE.Group();
  homeRouterGroup.position.set(72, 0, 0);
  lanGroup.add(homeRouterGroup);

  const routerChassis = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 3.4, 9.6),
    new THREE.MeshPhysicalMaterial({ color: 0x0f2540, transparent: true, opacity: 0.42, roughness: 0.2, clearcoat: 0.7 })
  );
  routerChassis.position.y = 1.6;
  homeRouterGroup.add(routerChassis);

  // AP Receiver Antenna mounted on +Z side of Integrated Device
  const apMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 4.2, 12), darkMetal);
  apMast.position.set(0, 3.2, 3.8);
  const apTip = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), cyanGlowMat);
  apTip.position.set(0, 5.4, 3.8);
  homeRouterGroup.add(apMast, apTip);

  // Internal NAT / L2 Frame Swap Arch inside Router Core
  const natGate = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.14, 12, 36), amberGlowMat);
  natGate.rotation.y = Math.PI / 2;
  natGate.position.set(0.4, 1.6, 0);
  homeRouterGroup.add(natGate);

  registerClickable(homeRouterGroup, 'packet', '家用整合路由器（點擊檢視入口／出口封包）');
  const lblRouter = makeLabelSprite('家用整合設備（AP＋路由器）', '兩路徑匯合・NAT 查表換 L2 外殼', '#f59e0b', 0.88);
  lblRouter.position.set(0, 6.9, 0);
  homeRouterGroup.add(lblRouter);

  // =========================================================================
  // REALM 4: ONT + TOTAL-INTERNAL-REFLECTION FIBER TUNNEL + ISP (x: 76..128)
  // =========================================================================
  const wanGroup = new THREE.Group();
  world.add(wanGroup);

  // ONT Optical Network Terminal (x: 80)
  const ontBox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3.6), darkMetal);
  ontBox.position.set(80.5, 1.1, -1.2);
  const ontLaser = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.4, 16), cyanGlowMat);
  ontLaser.rotation.z = Math.PI / 2;
  ontLaser.position.set(80.5, 1.3, -1.2);
  wanGroup.add(ontBox, ontLaser);
  registerClickable(ontBox, 'packet', 'ONT 光電轉換器');

  const lblOnt = makeLabelSprite('光纖終端 ONT', '電訊號 ⇄ 1310/1490nm 雷射', '#22d3ee', 0.78);
  lblOnt.position.set(80.5, 4.0, -1.2);
  wanGroup.add(lblOnt);

  // Outbound Glass Optical Fiber Tunnel (x: 82 .. 126, z: -2)
  const fiberOutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(82, 1.3, -1.2),
    new THREE.Vector3(96, 1.8, -3.0),
    new THREE.Vector3(112, 2.2, -3.5),
    new THREE.Vector3(127, 1.8, -1.5),
  ]);
  const fiberGlass = new THREE.Mesh(
    new THREE.TubeGeometry(fiberOutCurve, 64, 1.35, 18, false),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
    })
  );
  wanGroup.add(fiberGlass);

  // Illuminated cladding guide rings along glass fiber tunnel
  for (let i = 1; i <= 9; i++) {
    const u = i / 10;
    const pt = fiberOutCurve.getPointAt(u);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 })
    );
    ring.position.copy(pt);
    ring.rotation.y = Math.PI / 2;
    wanGroup.add(ring);
  }

  // ISP Access (OLT) & ISP Backbone Core Router Portals along the Fiber Tunnel
  const makeIspGate = (x, z, title, sub) => {
    const g = new THREE.Group();
    g.position.set(x, 2.0, z);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.24, 12, 36), darkMetal);
    frame.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.08, 10, 32), cyanGlowMat);
    rim.rotation.y = Math.PI / 2;
    g.add(frame, rim);
    const lbl = makeLabelSprite(title, sub, '#38bdf8', 0.8);
    lbl.position.y = 4.0;
    g.add(lbl);
    registerClickable(g, 'packet', title);
    wanGroup.add(g);
  };
  makeIspGate(98, -3.1, '電信商接取 (OLT/BRAS)', 'FTTH 光訊號彙整');
  makeIspGate(114, -3.4, '電信商骨幹核心 (BGP)', '查表轉發・不解密');

  // Asymmetric Return Fiber Arc (Amber Glass Tunnel curving cleanly at z = +9.5!)
  const fiberReturnCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(128, 1.8, 2.2),
    new THREE.Vector3(114, 1.4, 9.8),
    new THREE.Vector3(96, 1.2, 10.2),
    new THREE.Vector3(81.5, 1.3, 0.2),
  ]);
  const returnGlass = new THREE.Mesh(
    new THREE.TubeGeometry(fiberReturnCurve, 56, 1.05, 16, false),
    new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.16,
      roughness: 0.12,
      side: THREE.DoubleSide,
    })
  );
  wanGroup.add(returnGlass);

  for (let i = 1; i <= 7; i++) {
    const pt = fiberReturnCurve.getPointAt(i / 8);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.05, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.5 })
    );
    ring.position.copy(pt);
    ring.rotation.y = Math.PI / 2;
    wanGroup.add(ring);
  }
  const lblRet = makeLabelSprite('示例回程骨幹光纖', '註：實際網際網路去回程可非對稱', '#f59e0b', 0.8);
  lblRet.position.set(104, 4.1, 10.4);
  wanGroup.add(lblRet);

  // =========================================================================
  // REALM 5: DATA CENTER SERVER HALL & DUAL-GPU INFERENCE CATHEDRAL (x: 128..178)
  // =========================================================================
  const dcGroup = new THREE.Group();
  world.add(dcGroup);

  // Blinking Server Racks lining the Data Center entrance corridor
  const rackLeds = [];
  for (let i = 0; i < 6; i++) {
    const rx = 131 + (i % 3) * 5.2;
    const rz = i < 3 ? -10.5 : 10.5;
    const rack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 8.2, 2.6), darkMetal);
    rack.position.set(rx, 2.6, rz);
    dcGroup.add(rack);

    for (let l = 0; l < 4; l++) {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.14, 0.12),
        (l % 2 === 0 ? cyanGlowMat : emeraldGlowMat).clone()
      );
      led.position.set(rx, 0.6 + l * 1.65, rz + (rz < 0 ? 1.35 : -1.35));
      dcGroup.add(led);
      rackLeds.push(led);
    }
  }

  // TLS Endpoint Decryption Arch & 100GbE NIC (x: 136)
  const tlsArch = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.22, 12, 36), emeraldGlowMat);
  tlsArch.rotation.y = Math.PI / 2;
  tlsArch.position.set(136, 2.2, 0);
  dcGroup.add(tlsArch);
  const lblTls = makeLabelSprite('100GbE 網卡 & API 端點', 'TLS 1.3 解密還原明文', '#34d399', 0.85);
  lblTls.position.set(136, 6.2, 0);
  dcGroup.add(lblTls);

  // BPE Tokenizer Gate with 6 floating 3D Token Cubes (x: 146)
  const tokCubes = [];
  for (let i = 0; i < 6; i++) {
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x0f3b57, emissive: 0x22d3ee, emissiveIntensity: 0.75, roughness: 0.2 })
    );
    cube.position.set(146, 2.2 + ((i % 2) - 0.5) * 1.6, -2.5 + i * 1.0);
    dcGroup.add(cube);
    tokCubes.push(cube);
  }
  const lblTok = makeLabelSprite('BPE 示例分詞器', '切分 6 個中文 Token 方塊', '#22d3ee', 0.8);
  lblTok.position.set(146, 5.5, 0);
  dcGroup.add(lblTok);

  // ---- DUAL GPU ARENA: GPU 0 (z = -7.5) & GPU 1 (z = +7.5) + NVLINK BRIDGE ----
  function buildGpuMonolith(zPos, title, accentHex, accentMat) {
    const g = new THREE.Group();
    g.position.set(164, 0, zPos);

    // GPU Board Base
    const board = new THREE.Mesh(new THREE.BoxGeometry(15, 0.7, 9), darkMetal);
    board.position.y = 0.0;
    g.add(board);

    // Towering HBM3 High-Bandwidth Memory Stacks (4 crystal columns)
    const hbmStacks = [];
    for (let h = 0; h < 4; h++) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 4.8, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x0d2b40, emissive: accentHex, emissiveIntensity: 0.45, roughness: 0.2 })
      );
      col.position.set(-4.6, 2.75, -3.0 + h * 2.0);
      g.add(col);
      hbmStacks.push(col);
    }

    // 4x2 Tensor Core Compute Matrix Array
    const cores = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const core = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), accentMat.clone());
        core.position.set(0.0 + r * 2.1, 1.0, -2.2 + c * 2.2);
        g.add(core);
        cores.push(core);
      }
    }

    // KV Cache Crystal Pillars at rear (+x)
    const kvTower = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 5.6, 6.4),
      new THREE.MeshPhysicalMaterial({ color: 0x34d399, transparent: true, opacity: 0.35, roughness: 0.15, emissive: 0x10b981, emissiveIntensity: 0.4 })
    );
    kvTower.position.set(6.0, 3.1, 0);
    g.add(kvTower);

    const lbl = makeLabelSprite(title, 'HBM3 ＋ Tensor Cores ＋ KV Cache', accentHex, 0.92);
    lbl.position.set(0.5, 7.6, 0);
    g.add(lbl);

    registerClickable(g, 'gpu', `${title}（點擊開啟單／雙 GPU 矩陣計算器）`);
    dcGroup.add(g);
    return { group: g, hbmStacks, cores, kvTower };
  }

  const gpu0 = buildGpuMonolith(-7.8, 'GPU 0（前半維度部分和）', '#22d3ee', cyanGlowMat);
  const gpu1 = buildGpuMonolith(7.8, 'GPU 1（後半維度部分和）', '#f59e0b', amberGlowMat);

  // NVLink High-Speed Interconnect Bridge spanning z = -4.0 .. +4.0 at x = 164
  const nvlinkRails = [];
  for (let i = -1; i <= 1; i++) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 9.2, 12), emeraldGlowMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(164 + i * 1.4, 2.2, 0);
    dcGroup.add(rail);
    nvlinkRails.push(rail);
  }
  const lblNvlink = makeLabelSprite('NVLink 高速互連橋', 'All-Reduce：部分和 8 + 7 = 15', '#34d399', 0.88);
  lblNvlink.position.set(164, 5.4, 0);
  dcGroup.add(lblNvlink);

  // Live 3D Partial-Sum Collision Orbs racing across NVLink!
  const orbGpu0 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 16), cyanGlowMat.clone());
  const orbGpu1 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 16), amberGlowMat.clone());
  const orbSumFlash = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 22, 18),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.0 })
  );
  orbSumFlash.position.set(164, 2.8, 0);
  dcGroup.add(orbGpu0, orbGpu1, orbSumFlash);

  // =========================================================================
  // 3D ROLLERCOASTER TRACK SEGMENTS (Maps every step.trackSeg -> CatmullRomCurve3)
  // =========================================================================
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Build zig-zag Total Internal Reflection path inside the glass fiber tunnel!
  const buildZigZagFiber = (baseCurve, bounces = 12, amp = 0.72) => {
    const pts = [];
    for (let i = 0; i <= bounces; i++) {
      const u = i / bounces;
      const p = baseCurve.getPointAt(u);
      const sign = i === 0 || i === bounces ? 0 : (i % 2 === 0 ? 1 : -1);
      pts.push(new THREE.Vector3(p.x, p.y + sign * amp * 0.65, p.z + sign * amp * 0.55));
    }
    return new THREE.CatmullRomCurve3(pts);
  };

  const tracks = {
    kbd_to_usb: new THREE.CatmullRomCurve3([V(-1.0, 0.8, 4.95), V(4.0, 0.9, 6.0), V(10.5, 0.9, 5.9), V(15.2, 1.1, 5.8)]),
    cpu_dive_cache: new THREE.CatmullRomCurve3([
      V(15.2, 1.1, 5.8),
      V(17.8, 2.4, 2.4),
      V(19.0, 4.2, -0.8),
      V(20.6, 5.4, 0.2),
    ]),
    cpu_cmos_alu: new THREE.CatmullRomCurve3([
      V(20.6, 5.4, 0.2),
      V(18.8, 8.2, -0.5),
      V(21.2, 8.6, 0.4),
      V(23.6, 8.4, -0.6),
      V(25.2, 4.2, -5.2),
    ]),
    ram_probe_dma: new THREE.CatmullRomCurve3([
      V(25.2, 4.2, -5.2),
      V(27.5, 0.9, -5.0),
      V(30.6, 0.9, -3.6),
      V(33.5, 0.9, -3.8),
      V(35.8, 0.9, -4.4),
    ]),
    nic_to_rj45: new THREE.CatmullRomCurve3([
      V(35.8, 0.9, -4.4),
      V(41.5, 1.0, -8.0),
      V(45.0, 1.0, -8.0),
      V(49.5, 0.9, -8.0),
    ]),
    cat6_up: cat6CenterCurve,
    nic_to_wifi_ant: new THREE.CatmullRomCurve3([
      V(35.8, 0.9, 4.5),
      V(42.2, 1.1, 8.0),
      V(46.2, 2.5, 8.0),
      V(46.2, 4.4, 8.0),
    ]),
    wifi_air_up: new THREE.CatmullRomCurve3([
      V(46.2, 4.4, 8.0),
      V(55.0, 4.8, 7.2),
      V(64.5, 4.9, 5.2),
      V(72.0, 5.2, 3.8),
      V(72.0, 1.8, 0.0),
    ]),
    router_to_ont: new THREE.CatmullRomCurve3([
      V(70.0, 1.6, 0.0),
      V(72.4, 1.6, 0.0),
      V(76.5, 1.5, -0.6),
      V(82.0, 1.3, -1.2),
    ]),
    ont_to_isp: buildZigZagFiber(
      new THREE.CatmullRomCurve3([V(82, 1.3, -1.2), V(90, 1.6, -2.3), V(98, 1.9, -3.1)]),
      8,
      0.55
    ),
    isp_to_dc: buildZigZagFiber(
      new THREE.CatmullRomCurve3([V(98, 1.9, -3.1), V(114, 2.2, -3.4), V(127, 1.8, -1.5)]),
      10,
      0.55
    ),
    dc_edge_to_host: new THREE.CatmullRomCurve3([
      V(127, 1.8, -1.5),
      V(132, 2.1, -0.5),
      V(136, 2.2, 0.0),
      V(141, 2.3, 0.0),
    ]),
    host_to_tokenizer_gpu: new THREE.CatmullRomCurve3([
      V(141, 2.3, 0.0),
      V(146, 2.4, 0.0),
      V(153, 2.5, -3.2),
      V(159, 2.6, -7.2),
    ]),
    gpu_prefill_nvlink: new THREE.CatmullRomCurve3([
      V(159, 2.6, -7.2),
      V(164, 2.8, -6.2),
      V(164, 2.8, 0.0),
      V(164, 2.8, 6.2),
      V(167, 3.0, 0.0),
    ]),
    gpu_decode_first: new THREE.CatmullRomCurve3([
      V(167, 3.0, 0.0),
      V(170, 3.4, -3.5),
      V(168, 3.6, 0.0),
      V(156, 3.0, 1.4),
    ]),
    resp_dc_exit: new THREE.CatmullRomCurve3([
      V(156, 3.0, 1.4),
      V(145, 2.6, 1.8),
      V(136, 2.2, 1.8),
      V(128, 1.8, 2.2),
    ]),
    resp_return_fiber: fiberReturnCurve,
    cat6_down: new THREE.CatmullRomCurve3([
      V(72.0, 1.6, 0.0),
      V(63.0, 1.1, -6.2),
      V(49.5, 0.9, -8.0),
      V(35.8, 0.9, -4.4),
      V(26.5, 1.4, -6.8),
    ]),
    wifi_air_down: new THREE.CatmullRomCurve3([
      V(72.0, 4.9, 3.8),
      V(60.0, 4.6, 6.6),
      V(46.2, 4.4, 8.0),
      V(35.8, 0.9, 4.5),
      V(26.5, 1.4, -6.8),
    ]),
    ram_to_screen: new THREE.CatmullRomCurve3([
      V(26.5, 1.4, -6.8),
      V(16.0, 2.8, -3.8),
      V(4.0, 4.0, -2.0),
      V(-4.8, 4.5, -1.0),
    ]),
    stream_complete_orbit: new THREE.CatmullRomCurve3([
      V(-4.8, 4.5, -1.0),
      V(-2.5, 5.2, 2.2),
      V(-3.2, 4.8, -3.5),
      V(-4.2, 4.6, -1.0),
    ]),
  };

  // Static directional guide chevron cones placed along major arteries so paused views show clear direction!
  const chevronGeo = new THREE.ConeGeometry(0.28, 0.68, 8);
  chevronGeo.rotateX(Math.PI / 2);
  const addRouteChevrons = (curve, count, mat) => {
    for (let i = 1; i < count; i++) {
      const u = i / count;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const c = new THREE.Mesh(chevronGeo, mat);
      c.position.copy(p);
      c.lookAt(p.clone().add(t));
      world.add(c);
    }
  };
  addRouteChevrons(fiberOutCurve, 6, cyanGlowMat);
  addRouteChevrons(fiberReturnCurve, 5, amberGlowMat);

  // Per-frame animated world devices (CPU lid lifting, CMOS gates snapping, slow electrons, NVLink orbs)
  const dummy = new THREE.Object3D();
  let dualGpuMode = true;

  function updateWorld(clockSec, currentStep, stepProgress, mode) {
    // 1. Highlight active LAN branch (Wired vs Wi-Fi)
    wiredGroup.traverse((o) => {
      if (o.isMesh && o.material && !o.material.transparent) {
        o.material.opacity = 1;
      }
    });
    lblWired.material.opacity = mode === 'wired' ? 1.0 : 0.32;
    lblWifi.material.opacity = mode === 'wifi' ? 1.0 : 0.32;

    // 2. Depress 3D Enter key during Step 0
    const pressingEnter = currentStep?.index === 0 && stepProgress < 0.45;
    enterKey.position.y = pressingEnter ? 0.24 : 0.42;

    // 3. Smoothly open & elevate CPU Heat Spreader (IHS) during CPU Micro-Dive steps (steps 1–2) or overview hover
    const wantLidOpen = currentStep && (currentStep.index === 1 || currentStep.index === 2);
    const targetLidY = wantLidOpen ? 12.6 : 0.72;
    const targetLidRot = wantLidOpen ? -0.35 : 0;
    cpuLid.position.y += (targetLidY - cpuLid.position.y) * 0.08;
    cpuLid.rotation.x += (targetLidRot - cpuLid.rotation.x) * 0.08;
    microCpu.visible = cpuLid.position.y > 1.2 || (currentStep?.realm === 'cpu');

    // 4. Animate CPU Cache Towers, ALU Rings & CMOS MOSFET 0<->1 Gate Switching!
    aluRing1.rotation.z = clockSec * 1.4;
    aluRing2.rotation.y = -clockSec * 1.8;
    cacheTowers.forEach((t, idx) => {
      t.material.emissiveIntensity = 0.25 + 0.55 * Math.max(0, Math.sin(clockSec * 4.5 + idx * 0.7));
    });
    cmosGates.forEach((g) => {
      const bitOn = Math.sin(clockSec * 6.0 + g.phaseOff) > 0;
      g.gateBar.material.emissiveIntensity = bitOn ? 1.6 : 0.15;
      g.channel.material.opacity = bitOn ? 0.92 : 0.08;
    });

    // 5. Slow-drifting copper free electron cloud on 15cm PCB trace
    for (let i = 0; i < electronCount; i++) {
      const u = ((i / electronCount) + clockSec * 0.012) % 1; // intentionally creeping slowly!
      const p = diffTraceCurve.getPointAt(u);
      const jitterZ = Math.sin(i * 4.1 + clockSec * 3.0) * 0.22;
      dummy.position.set(p.x, p.y + 0.12, p.z + jitterZ);
      dummy.scale.setScalar(0.85);
      dummy.updateMatrix();
      electronMesh.setMatrixAt(i, dummy.matrix);
    }
    electronMesh.instanceMatrix.needsUpdate = true;

    // 6. Wi-Fi electromagnetic wavefront rings pulsing across air
    wifiRings.forEach((r, idx) => {
      const u = ((clockSec * 0.55 + idx / wifiRings.length) % 1);
      r.position.x = 47 + u * 23;
      r.position.z = THREE.MathUtils.lerp(8.0, 4.0, u);
      r.scale.setScalar(0.6 + u * 1.5);
      r.material.opacity = (mode === 'wifi' ? 0.75 : 0.18) * (1 - u * 0.65);
    });

    // 7. Data Center server rack blinking LEDs & Tokenizer cubes floating
    rackLeds.forEach((led, idx) => {
      led.material.emissiveIntensity = 0.4 + 0.9 * Math.max(0, Math.sin(clockSec * 5.2 + idx * 1.3));
    });
    tokCubes.forEach((c, idx) => {
      c.rotation.y = clockSec * 0.9 + idx * 0.5;
      c.position.y = 2.2 + Math.sin(clockSec * 2.4 + idx) * 0.45;
    });

    // 8. Dual-GPU NVLink All-Reduce Partial-Sum Orbs (8 + 7 -> 15 collision burst!)
    const nvCycle = (clockSec * 0.65) % 1;
    if (dualGpuMode) {
      orbGpu0.visible = orbGpu1.visible = true;
      const meetT = Math.min(1, nvCycle * 1.45);
      orbGpu0.position.set(164, 2.8, THREE.MathUtils.lerp(-6.2, 0, meetT));
      orbGpu1.position.set(164, 2.8, THREE.MathUtils.lerp(6.2, 0, meetT));
      const colliding = nvCycle > 0.62 && nvCycle < 0.88;
      orbSumFlash.material.opacity = colliding ? 0.85 * Math.sin(((nvCycle - 0.62) / 0.26) * Math.PI) : 0;
      orbSumFlash.scale.setScalar(1 + orbSumFlash.material.opacity * 0.9);
      gpu1.group.visible = true;
    } else {
      orbGpu0.visible = true;
      orbGpu1.visible = false;
      orbGpu0.position.set(164, 2.8 + Math.sin(clockSec * 4) * 0.4, -7.8);
      orbSumFlash.material.opacity = 0;
      gpu1.group.visible = true;
    }

    // Pulse KV Cache towers during Decode / Parallel return
    const dcActive = currentStep && currentStep.index >= 11;
    [gpu0, gpu1].forEach((g) => {
      g.kvTower.material.emissiveIntensity = dcActive ? 0.5 + 0.5 * Math.sin(clockSec * 5) : 0.22;
    });
  }

  return {
    world,
    tracks,
    clickables,
    updateWorld,
    updateMonitorTexture,
    setDualGpuVisual(isDual) {
      dualGpuMode = isDual;
    },
  };
}
