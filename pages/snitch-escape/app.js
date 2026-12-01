(function () {
  const canvasWrap = document.getElementById("canvas-wrap");
  const dangerVignette = document.getElementById("danger-vignette");
  const flashOverlay = document.getElementById("flash-overlay");
  const lightningOverlay = document.getElementById("lightning-overlay");
  const btnCamera = document.getElementById("btn-camera");
  const camLabel = document.getElementById("cam-label");
  const btnMute = document.getElementById("btn-mute");
  const muteLabel = document.getElementById("mute-label");

  const hudScore = document.getElementById("hud-score");
  const hudCombo = document.getElementById("hud-combo");
  const hudTime = document.getElementById("hud-time");
  const hudBest = document.getElementById("hud-best");
  const commentaryText = document.getElementById("commentary-text");
  const calloutEl = document.getElementById("callout");

  const missionCountEl = document.getElementById("mission-count");
  const missionListEl = document.getElementById("mission-list");
  const mNearMiss = document.getElementById("m-nearmiss");
  const mHoop = document.getElementById("m-hoop");
  const mBonk = document.getElementById("m-bonk");
  const mFlash = document.getElementById("m-flash");
  const mBludger = document.getElementById("m-bludger");

  const radarCanvas = document.getElementById("radar-canvas");
  const radarCtx = radarCanvas.getContext("2d");
  const dangerDistEl = document.getElementById("danger-dist");

  const staminaFill = document.getElementById("stamina-fill");
  const dangerFill = document.getElementById("danger-fill");
  const btnDash = document.getElementById("btn-dash");
  const btnFlash = document.getElementById("btn-flash");
  const btnUturn = document.getElementById("btn-uturn");
  const cdFlashEl = document.getElementById("cd-flash");
  const cdUturnEl = document.getElementById("cd-uturn");

  const mobileJoyZone = document.getElementById("mobile-joy-zone");
  const joyKnob = document.getElementById("joy-knob");

  const startOverlay = document.getElementById("start-overlay");
  const btnStart = document.getElementById("btn-start");
  const webglWarning = document.getElementById("webgl-warning");
  const gameoverOverlay = document.getElementById("gameover-overlay");
  const goTitle = document.getElementById("go-title");
  const goCause = document.getElementById("go-cause");
  const goScore = document.getElementById("go-score");
  const goTime = document.getElementById("go-time");
  const goMissions = document.getElementById("go-missions");
  const goBonks = document.getElementById("go-bonks");
  const btnRestart = document.getElementById("btn-restart");
  const btnMenu = document.getElementById("btn-menu");

  // ---------- Storage ----------
  function loadBest() {
    try {
      return Number(localStorage.getItem("snitch-escape-best") || 0);
    } catch (_) {
      return 0;
    }
  }
  function saveBest(val) {
    try {
      localStorage.setItem("snitch-escape-best", String(Math.floor(val)));
    } catch (_) {}
  }

  let bestScore = loadBest();
  hudBest.textContent = String(bestScore);

  // ---------- Web Audio Storm + Wing Buzz + Comedic SFX ----------
  let audioCtx = null;
  let isMuted = false;
  let buzzOsc = null;
  let buzzGain = null;
  let rainNode = null;
  let rainGain = null;
  let rainFilter = null;

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function startAmbientAudio() {
    if (isMuted) return;
    const ctx = ensureAudio();
    if (!ctx) return;

    // 1. Snitch rapid metallic wing buzz
    if (!buzzOsc) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 195;
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      buzzOsc = osc;
      buzzGain = gain;
    }

    // 2. Continuous storm rain + howling stadium wind
    if (!rainNode) {
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const out = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        out[i] = (lastOut + 0.06 * white) / 1.06;
        lastOut = out[i];
      }
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 950;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0.055;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      rainNode = src;
      rainFilter = filter;
      rainGain = gain;
    }
  }

  function updateAmbientAudio(speedRatio, active) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    if (buzzOsc && buzzGain) {
      if (isMuted || !active) {
        buzzGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } else {
        buzzOsc.frequency.setTargetAtTime(185 + speedRatio * 165, now, 0.05);
        buzzGain.gain.setTargetAtTime(0.015 + speedRatio * 0.024, now, 0.05);
      }
    }
    if (rainGain && rainFilter) {
      if (isMuted) {
        rainGain.gain.setTargetAtTime(0.0001, now, 0.1);
      } else {
        rainGain.gain.setTargetAtTime(active ? 0.06 + speedRatio * 0.05 : 0.035, now, 0.15);
        rainFilter.frequency.setTargetAtTime(active ? 850 + speedRatio * 680 : 720, now, 0.15);
      }
    }
  }

  function playTone(freq, endFreq, dur, type, vol) {
    if (isMuted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol || 0.16, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function sfxThunder() {
    if (isMuted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 1.9;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    for (let i = 0; i < data.length; i++) {
      b0 = b0 * 0.96 + (Math.random() * 2 - 1) * 0.16;
      const env = Math.pow(1 - i / data.length, 1.4);
      data[i] = b0 * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  function sfxNearMiss() {
    playTone(620, 1340, 0.16, "triangle", 0.16);
    setTimeout(() => playTone(1040, 1680, 0.15, "sine", 0.14), 65);
  }

  function sfxHoop() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => playTone(f, f * 1.03, 0.18, "triangle", 0.15), i * 52);
    });
  }

  function sfxBonk() {
    playTone(250, 68, 0.24, "sawtooth", 0.24);
    setTimeout(() => playTone(940, 410, 0.28, "sine", 0.14), 105);
    setTimeout(() => playTone(460, 880, 0.22, "sine", 0.11), 230);
  }

  function sfxFlash() {
    playTone(1520, 340, 0.36, "sine", 0.2);
    playTone(920, 2240, 0.26, "triangle", 0.13);
  }

  function sfxUturn() {
    playTone(440, 1020, 0.14, "sine", 0.16);
  }

  function sfxCaught() {
    [349, 330, 311, 293].forEach((f, i) => {
      const d = i === 3 ? 0.55 : 0.22;
      setTimeout(() => playTone(f, i === 3 ? f * 0.84 : f * 0.96, d, "sawtooth", 0.16), i * 230);
    });
  }

  // ---------- Callout & Announcer ----------
  let calloutTimer = null;
  function showCallout(text) {
    calloutEl.textContent = text;
    calloutEl.hidden = false;
    calloutEl.style.animation = "none";
    void calloutEl.offsetWidth;
    calloutEl.style.animation = "";
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => {
      calloutEl.hidden = true;
    }, 1350);
  }

  function sayCommentary(text) {
    commentaryText.textContent = text;
  }

  const NEAR_MISS_QUIPS = [
    "暴雨中擦身閃避！搜捕手的手套只抓到一掌雨水！",
    "太滑溜啦！這顆金探子被雨淋得像塗了蠟一樣抓不住！",
    "差 1 公分！火炬看台上的觀眾全部拍爛欄杆大笑！",
    "搜捕手冒雨撲空，眼鏡起霧氣到掃帚都在抖！"
  ];

  const BONK_QUIPS = [
    "【驚爆】雨勢太大視線不良，兩位搜捕手在半空頭撞頭啦！",
    "雷雨夜世紀車禍！紅袍跟綠袍互相撞出滿天金星！",
    "神操作！金探子一個假動作讓兩位王牌搜捕手抱在一起轉圈圈！"
  ];

  const HOOP_QUIPS = [
    "金光劃破雨幕穿過得分環！全場火炬瞬間沸騰！",
    "超帥穿環特技！金探子像黃金流星一樣在雨夜發光！",
    "嗖——穿環加速！後面追兵差點一頭撞上冰冷金門柱！"
  ];

  // ---------- Check Three.js ----------
  if (typeof window.THREE === "undefined") {
    webglWarning.hidden = false;
    webglWarning.textContent = "無法載入 3D 引擎（Three.js），請確認網路連線後重新整理頁面。";
    btnStart.disabled = true;
    return;
  }

  const THREE = window.THREE;

  // ---------- Three.js Stormy Gothic Night Scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050914);
  scene.fog = new THREE.FogExp2(0x070d1c, 0.0032);

  const camera = new THREE.PerspectiveCamera(82, window.innerWidth / window.innerHeight, 0.2, 580);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if ("toneMapping" in renderer && THREE.ACESFilmicToneMapping) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
  }
  canvasWrap.appendChild(renderer.domElement);

  // Storm Night Lighting
  const hemiLight = new THREE.HemisphereLight(0x28436e, 0x09131c, 0.72);
  scene.add(hemiLight);

  // Cool moonlight breaking faintly through storm clouds
  const moonLight = new THREE.DirectionalLight(0x7aa7e8, 0.65);
  moonLight.position.set(-70, 120, -90);
  scene.add(moonLight);

  // Warm ambient stadium torch bounce
  const warmFillLight = new THREE.PointLight(0xff7b24, 1.0, 190);
  warmFillLight.position.set(0, 32, 0);
  scene.add(warmFillLight);

  // Dynamic Lightning Flash Directional Light
  const lightningLight = new THREE.DirectionalLight(0xcceeff, 0);
  lightningLight.position.set(90, 140, -60);
  scene.add(lightningLight);

  // ---------- Procedural Textures (Zero External Images) ----------
  function createWetPitchTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const g = c.getContext("2d");
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 === 0 ? "#0c2519" : "#103021";
      g.fillRect(0, i * 32, 512, 32);
    }
    // Subtle rain puddles sheen
    for (let p = 0; p < 28; p++) {
      const rx = Math.random() * 512;
      const ry = Math.random() * 512;
      const rad = 14 + Math.random() * 28;
      const grad = g.createRadialGradient(rx, ry, 2, rx, ry, rad);
      grad.addColorStop(0, "rgba(120, 180, 220, 0.14)");
      grad.addColorStop(1, "rgba(120, 180, 220, 0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(rx, ry, rad, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(210, 230, 240, 0.28)";
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(256, 256, 220, 240, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(36, 256);
    g.lineTo(476, 256);
    g.stroke();
    g.beginPath();
    g.arc(256, 256, 48, 0, Math.PI * 2);
    g.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function createSnitchFiligreeTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, "#ffe484");
    bg.addColorStop(0.5, "#d89c1c");
    bg.addColorStop(1, "#ffdc73");
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 256);

    // Delicate ornate arcane filigree etchings
    g.strokeStyle = "rgba(92, 54, 4, 0.62)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(512, 128);
    g.stroke();

    for (let x = 32; x < 512; x += 64) {
      g.beginPath();
      g.arc(x, 128, 22, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "rgba(255, 248, 196, 0.7)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(x, 128, 13, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = "rgba(92, 54, 4, 0.62)";
      g.lineWidth = 2.5;
    }

    // Diagonal filigree bands
    g.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      g.moveTo(x, 78);
      g.quadraticCurveTo(x + 16, 102, x + 32, 78);
      g.moveTo(x, 178);
      g.quadraticCurveTo(x + 16, 154, x + 32, 178);
    }
    g.stroke();

    return new THREE.CanvasTexture(c);
  }

  function createWingTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 256, 128);

    // Translucent silver-gold feather silhouette
    const grad = g.createLinearGradient(0, 64, 256, 64);
    grad.addColorStop(0, "rgba(255, 246, 200, 0.96)");
    grad.addColorStop(0.5, "rgba(241, 245, 255, 0.78)");
    grad.addColorStop(1, "rgba(254, 240, 138, 0.18)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(4, 68);
    g.quadraticCurveTo(80, 6, 248, 28);
    g.quadraticCurveTo(212, 74, 232, 92);
    g.quadraticCurveTo(130, 118, 4, 78);
    g.closePath();
    g.fill();

    // Glowing etched filigree veins
    g.strokeStyle = "rgba(255, 235, 155, 0.9)";
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(8, 70);
    g.quadraticCurveTo(115, 42, 240, 32);
    g.stroke();

    g.lineWidth = 1.3;
    for (let i = 1; i <= 7; i++) {
      const t = i * 28;
      g.beginPath();
      g.moveTo(20 + t * 0.7, 62 - i * 3);
      g.lineTo(48 + t * 0.85, 96 - i * 4);
      g.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  function createGlowSpriteTexture(innerColor, midColor) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.35, midColor);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  const goldGlowTex = createGlowSpriteTexture("rgba(255,253,220,1)", "rgba(251,191,36,0.52)");
  const torchGlowTex = createGlowSpriteTexture("rgba(255,240,185,0.98)", "rgba(249,115,22,0.45)");

  // ---------- Stadium Arena Bounds ----------
  const ARENA_RX = 72;
  const ARENA_RZ = 104;
  const ARENA_MAX_Y = 58;
  const ARENA_MIN_Y = 3.2;

  // Wet Rain-Slicked Ground Pitch
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(155, 48),
    new THREE.MeshStandardMaterial({
      map: createWetPitchTexture(),
      roughness: 0.36,
      metalness: 0.16
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- 12 Gothic Torchlit Stone Grandstand Towers ----------
  const HOUSE_COLORS = [0x7f1d1d, 0x14532d, 0x1e3a8a, 0x854d0e];
  const HOUSE_ACCENTS = [0xd97706, 0x94a3b8, 0x60a5fa, 0xca8a04];
  const banners = [];
  const torchSprites = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x1e2230,
    roughness: 0.85,
    metalness: 0.12
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x111522,
    roughness: 0.72,
    metalness: 0.2
  });
  const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const tx = Math.cos(angle) * (ARENA_RX + 14);
    const tz = Math.sin(angle) * (ARENA_RZ + 14);
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);
    tower.lookAt(0, 0, 0);

    const hColor = HOUSE_COLORS[i % 4];
    const aColor = HOUSE_ACCENTS[i % 4];

    // Dark Gothic stone column
    const base = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 10.2, 40, 8), stoneMat);
    base.position.y = 20;
    tower.add(base);

    // Stone battlement ring
    const parapet = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 9.5, 4, 8), stoneMat);
    parapet.position.y = 40;
    tower.add(parapet);

    // House draped awning band
    const awning = new THREE.Mesh(
      new THREE.CylinderGeometry(9.6, 9.4, 8.5, 8),
      new THREE.MeshStandardMaterial({ color: hColor, roughness: 0.7 })
    );
    awning.position.y = 33.5;
    tower.add(awning);

    // Steep Gothic slate spire
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.8, 22, 8), slateRoofMat);
    roof.position.y = 53;
    tower.add(roof);

    // Gold lightning rod spire finial
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.28, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.25 })
    );
    rod.position.y = 65;
    tower.add(rod);

    // Glowing gothic arched windows
    for (let w = -1; w <= 1; w += 2) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 4.2), windowGlowMat);
      win.position.set(w * 3.1, 25, 8.95);
      tower.add(win);
    }

    // Rain-heavy fluttering house banner
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(5.0, 15),
      new THREE.MeshStandardMaterial({ color: aColor, side: THREE.DoubleSide, roughness: 0.55 })
    );
    banner.position.set(0, 19, 9.6);
    tower.add(banner);
    banners.push({ mesh: banner, phase: i * 0.7 });

    // Twin flickering Flame Torch Braziers on each tower!
    for (let side = -1; side <= 1; side += 2) {
      const brazier = new THREE.Mesh(
        new THREE.ConeGeometry(1.1, 1.6, 6),
        new THREE.MeshStandardMaterial({ color: 0x262626, metalness: 0.7, roughness: 0.4 })
      );
      brazier.rotation.x = Math.PI;
      brazier.position.set(side * 5.8, 39.2, 8.6);
      tower.add(brazier);

      const flame = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: torchGlowTex,
          color: 0xff922b,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      flame.position.set(side * 5.8, 41.4, 8.6);
      flame.scale.set(6.8, 7.6, 1);
      tower.add(flame);
      torchSprites.push({ sprite: flame, phase: i * 1.3 + side });
    }

    scene.add(tower);
  }

  // ---------- 6 Ornate Burnished Gold Goal Hoops ----------
  const hoops = [];
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5c542,
    emissive: 0x6b4300,
    emissiveIntensity: 0.85,
    metalness: 0.9,
    roughness: 0.18
  });

  const hoopConfigs = [
    { x: -15, y: 20, z: -76 },
    { x: 0, y: 28, z: -80 },
    { x: 15, y: 22, z: -76 },
    { x: -15, y: 22, z: 76 },
    { x: 0, y: 28, z: 80 },
    { x: 15, y: 20, z: 76 }
  ];

  hoopConfigs.forEach((cfg) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, cfg.y - 4.4, 12), goldMat);
    pole.position.set(cfg.x, (cfg.y - 4.4) / 2, cfg.z);
    g.add(pole);

    // Ornate collar below hoop
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.24, 8, 16), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(cfg.x, cfg.y - 4.6, cfg.z);
    g.add(collar);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.42, 14, 32), goldMat);
    ring.position.set(cfg.x, cfg.y, cfg.z);
    g.add(ring);

    // Soft golden beacon halo at hoop center
    const hoopGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: goldGlowTex,
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    hoopGlow.position.set(cfg.x, cfg.y, cfg.z);
    hoopGlow.scale.set(13, 13, 1);
    g.add(hoopGlow);

    scene.add(g);
    hoops.push({
      pos: new THREE.Vector3(cfg.x, cfg.y, cfg.z),
      radius: 4.5,
      ring,
      cooldown: 0
    });
  });

  // ---------- Overhead Storm Clouds & 3D Forked Lightning ----------
  const cloudMeshes = [];
  const stormCloudMat = new THREE.MeshStandardMaterial({
    color: 0x0b1224,
    emissive: 0x040915,
    roughness: 1
  });
  for (let i = 0; i < 24; i++) {
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(12 + Math.random() * 14, 10, 8), stormCloudMat);
    cloud.scale.set(2.4, 0.55, 1.6);
    cloud.position.set(
      (Math.random() - 0.5) * 320,
      82 + Math.random() * 26,
      (Math.random() - 0.5) * 320
    );
    scene.add(cloud);
    cloudMeshes.push(cloud);
  }

  // 3D Lightning Bolt Line
  const lightningMat = new THREE.LineBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0
  });
  const lightningGeo = new THREE.BufferGeometry();
  const lightningVerts = new Float32Array(12 * 3);
  lightningGeo.setAttribute("position", new THREE.BufferAttribute(lightningVerts, 3));
  const lightningBolt = new THREE.Line(lightningGeo, lightningMat);
  scene.add(lightningBolt);

  let nextLightningIn = 4.5;
  let lightningTimer = 0;

  function triggerLightningStrike() {
    const angle = Math.random() * Math.PI * 2;
    const dist = 110 + Math.random() * 65;
    let bx = Math.cos(angle) * dist;
    let bz = Math.sin(angle) * dist;
    const startY = 105;

    for (let i = 0; i < 12; i++) {
      const y = startY - (i / 11) * startY;
      const jitter = i === 0 ? 0 : 7.5;
      lightningVerts[i * 3] = bx + (Math.random() - 0.5) * jitter;
      lightningVerts[i * 3 + 1] = y;
      lightningVerts[i * 3 + 2] = bz + (Math.random() - 0.5) * jitter;
    }
    lightningGeo.attributes.position.needsUpdate = true;

    lightningLight.position.set(bx, 110, bz);
    lightningLight.intensity = 5.2;
    lightningMat.opacity = 1;
    lightningTimer = 0.28;
    lightningOverlay.style.opacity = "0.75";
    setTimeout(() => {
      lightningOverlay.style.opacity = "0";
    }, 110);

    setTimeout(() => {
      if (!isMuted) sfxThunder();
    }, 320 + Math.random() * 320);
  }

  // ---------- 3D Diagonal Rain Streak System ----------
  const RAIN_COUNT = 1200;
  const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
  const rainOffsets = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainOffsets.push({
      x: (Math.random() - 0.5) * 90,
      y: (Math.random() - 0.5) * 60,
      z: (Math.random() - 0.5) * 90,
      speed: 44 + Math.random() * 22
    });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0x9ec5e8,
    transparent: true,
    opacity: 0.36
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  scene.add(rainLines);

  function updateRain(dt, centerPos) {
    const windX = 7.5;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const r = rainOffsets[i];
      r.y -= r.speed * dt;
      r.x -= windX * dt;
      if (r.y < -30) {
        r.y += 60;
        r.x = (Math.random() - 0.5) * 90;
        r.z = (Math.random() - 0.5) * 90;
      }
      if (r.x < -45) r.x += 90;
      const wx = centerPos.x + r.x;
      const wy = Math.max(0.5, centerPos.y + r.y);
      const wz = centerPos.z + r.z;

      const idx = i * 6;
      rainPositions[idx] = wx;
      rainPositions[idx + 1] = wy;
      rainPositions[idx + 2] = wz;
      rainPositions[idx + 3] = wx + 0.32;
      rainPositions[idx + 4] = wy + 1.85;
      rainPositions[idx + 5] = wz;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  // ---------- Build Exquisite Detailed Golden Snitch ----------
  const snitchGroup = new THREE.Group();
  const filigreeTex = createSnitchFiligreeTexture();
  const wingTex = createWingTexture();

  const snitchCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.64, 32, 32),
    new THREE.MeshStandardMaterial({
      map: filigreeTex,
      color: 0xffdc64,
      emissive: 0xc27803,
      emissiveIntensity: 0.95,
      metalness: 0.94,
      roughness: 0.14
    })
  );
  snitchGroup.add(snitchCore);

  // Dual ornate engraved meridian rings
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfff5c0,
    emissive: 0x996515,
    metalness: 0.96,
    roughness: 0.12
  });
  const seam1 = new THREE.Mesh(new THREE.TorusGeometry(0.655, 0.036, 10, 32), ringMat);
  const seam2 = new THREE.Mesh(new THREE.TorusGeometry(0.655, 0.028, 10, 32), ringMat);
  seam2.rotation.x = Math.PI / 2;
  snitchGroup.add(seam1, seam2);

  // Delicate translucent filigree feathered wings
  const wingMat = new THREE.MeshStandardMaterial({
    map: wingTex,
    color: 0xfef9c3,
    emissive: 0xd4a438,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    roughness: 0.18,
    metalness: 0.65,
    depthWrite: false
  });

  function makeOrnateWing(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.56, 0.14, 0.04);

    // Brass hinge socket
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), ringMat);
    pivot.add(socket);

    // Primary feathered wing plane
    const primary = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.15), wingMat);
    primary.position.set(side * 1.32, 0.06, 0);
    if (side < 0) primary.scale.x = -1;
    pivot.add(primary);

    // Secondary subtle inner sheen layer
    const secondary = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.85), wingMat);
    secondary.position.set(side * 1.05, -0.04, 0.08);
    secondary.rotation.y = side * -0.18;
    if (side < 0) secondary.scale.x = -1;
    pivot.add(secondary);

    return pivot;
  }

  const leftWing = makeOrnateWing(-1);
  const rightWing = makeOrnateWing(1);
  snitchGroup.add(leftWing, rightWing);

  // Brilliant radiant golden aura sprite (shines brightly against dark rain!)
  const snitchHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: goldGlowTex,
      color: 0xfde047,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  snitchHalo.scale.set(4.2, 4.2, 1);
  snitchGroup.add(snitchHalo);

  const snitchLight = new THREE.PointLight(0xffd646, 3.6, 32);
  snitchGroup.add(snitchLight);
  scene.add(snitchGroup);

  // Brilliant Golden Meteor Stardust Trail
  const TRAIL_COUNT = 120;
  const trailPositions = new Float32Array(TRAIL_COUNT * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
  const trailMat = new THREE.PointsMaterial({
    map: goldGlowTex,
    color: 0xfef08a,
    size: 1.55,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const trailPoints = new THREE.Points(trailGeo, trailMat);
  scene.add(trailPoints);
  let trailIdx = 0;

  // ---------- Build Refined Proportional Fantasy Seekers & Racing Brooms ----------
  function createSeekerMesh(robeColor, accentColor, hairColor, broomWoodColor) {
    const g = new THREE.Group();

    const woodMat = new THREE.MeshStandardMaterial({
      color: broomWoodColor,
      roughness: 0.35,
      metalness: 0.18
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.88,
      roughness: 0.22
    });
    const robeMat = new THREE.MeshStandardMaterial({
      color: robeColor,
      roughness: 0.72,
      metalness: 0.08
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.45,
      metalness: 0.35
    });
    const darkLeatherMat = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c6a6, roughness: 0.62 });

    // Aerodynamic Racing Broomstick (front faces -Z)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 5.4, 12), woodMat);
    shaft.rotation.x = Math.PI / 2;
    g.add(shaft);

    // Gold engraved tip ferrule + racing band
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 10), brassMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -2.9;
    g.add(tip);

    const brassClamp = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 16), brassMat);
    brassClamp.position.z = 2.05;
    g.add(brassClamp);

    // Tapered racing birch-twig broom tail
    const twigs = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.95, 10),
      new THREE.MeshStandardMaterial({ color: 0x6b4c26, roughness: 0.88 })
    );
    twigs.rotation.x = -Math.PI / 2;
    twigs.position.z = 3.0;
    g.add(twigs);

    // Subtle wand-tip / rain lantern glow so player tracks pursuers cleanly in the storm!
    const broomGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: torchGlowTex,
        color: accentColor,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    broomGlow.position.set(0, 0.35, -2.95);
    broomGlow.scale.set(2.4, 2.4, 1);
    g.add(broomGlow);

    // Proportional Wizard Rider leaning aerodynamically forward
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.72), darkLeatherMat);
    hips.position.set(0, 0.35, 0.45);
    g.add(hips);

    // Legs gripping broom footrests
    for (let s = -1; s <= 1; s += 2) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 1.05, 8), darkLeatherMat);
      leg.position.set(s * 0.28, -0.1, 0.65);
      leg.rotation.x = 0.55;
      g.add(leg);
    }

    // Sculpted leaning torso & Quidditch robes
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.35, 10), robeMat);
    torso.position.set(0, 0.92, -0.02);
    torso.rotation.x = -0.68;
    g.add(torso);

    // Shoulder mantle / collar
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.28, 10), trimMat);
    mantle.position.set(0, 1.35, -0.42);
    mantle.rotation.x = -0.68;
    g.add(mantle);

    // Flowing rain-drenched cloak billowing behind
    const cape = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 2.45, 2, 4),
      new THREE.MeshStandardMaterial({ color: robeColor, side: THREE.DoubleSide, roughness: 0.75 })
    );
    cape.position.set(0, 1.18, 1.15);
    cape.rotation.x = 1.18;
    g.add(cape);

    // House scarf tail
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.85), trimMat);
    scarf.position.set(0.18, 1.38, 0.65);
    scarf.rotation.x = 0.2;
    g.add(scarf);

    // Proportional Head & Hood/Hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 16), skinMat);
    head.position.set(0, 1.56, -0.82);
    g.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.365, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.75 })
    );
    hair.position.set(0, 1.59, -0.78);
    g.add(hair);

    // Left arm gripping broom handle
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 1.15, 8), robeMat);
    leftArm.position.set(-0.32, 0.85, -0.88);
    leftArm.rotation.x = 0.72;
    g.add(leftArm);

    // Right arm reaching forward with leather Seeker glove
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 1.45, 8), robeMat);
    rightArm.rotation.x = Math.PI / 2 - 0.12;
    rightArm.position.set(0.38, 1.24, -1.45);
    g.add(rightArm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), darkLeatherMat);
    glove.position.set(0.38, 1.32, -2.22);
    g.add(glove);

    // Arcane dizzy stars halo (visible when stunned!)
    const starsGroup = new THREE.Group();
    starsGroup.position.set(0, 2.28, -0.82);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), starMat);
      star.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
      starsGroup.add(star);
    }
    starsGroup.visible = false;
    g.add(starsGroup);

    return { group: g, starsGroup, cape, scarf };
  }

  // ---------- Build Heavy Cast-Iron Bludgers ----------
  function createBludgerMesh() {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0x161b26,
        emissive: 0x5c0a0a,
        emissiveIntensity: 0.7,
        metalness: 0.9,
        roughness: 0.3
      })
    );
    const dangerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.75 })
    );
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: torchGlowTex,
        color: 0xef4444,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    glow.scale.set(3.8, 3.8, 1);
    g.add(ball, dangerRing, glow);
    return g;
  }

  // ---------- Game State ----------
  let difficulty = "normal";
  let isPlaying = false;
  // 0 = 第三人稱廣角 (Wide), 1 = 超廣角全景 (Ultra Wide), 2 = 金探子第一人稱 (First Person)
  let cameraMode = 0;
  let score = 0;
  let combo = 1;
  let comboTimer = 0;
  let elapsed = 0;
  let stamina = 100;
  let flashCooldown = 0;
  let uturnCooldown = 0;
  let bonkCount = 0;
  let flashBlindCount = 0;
  let bludgerHitCount = 0;
  let nearMissCount = 0;
  let hoopCount = 0;
  let shakeTime = 0;

  const player = {
    pos: new THREE.Vector3(0, 22, 0),
    vel: new THREE.Vector3(0, 0, -24),
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 26
  };

  let seekers = [];
  let bludgers = [];

  const keys = {};
  let mouseNormX = 0;
  let mouseNormY = 0;
  let mouseActive = false;
  let joyX = 0;
  let joyY = 0;
  let joyActive = false;
  let dashHeld = false;

  const DIFF_CONFIG = {
    chill: { seekerCount: 2, bludgerCount: 1, baseSpeed: 19, accel: 0.08 },
    normal: { seekerCount: 2, bludgerCount: 2, baseSpeed: 24.5, accel: 0.14 },
    chaos: { seekerCount: 3, bludgerCount: 3, baseSpeed: 27.5, accel: 0.19 }
  };

  const SEEKER_PROFILES = [
    { name: "紅袍「波仔」", robe: 0x991b1b, accent: 0xfbbf24, hair: 0x111827, wood: 0x4b2612, colorHex: "#ef4444" },
    { name: "綠袍「馬份」", robe: 0x14532d, accent: 0xd1d5db, hair: 0xfef3c7, wood: 0x171717, colorHex: "#22c55e" },
    { name: "藍袍「鷹眼」", robe: 0x1e3a8a, accent: 0x60a5fa, hair: 0x3b1e08, wood: 0x3a2414, colorHex: "#3b82f6" }
  ];

  const CATCH_EXCUSES = [
    "在暴雨裡滑壘飛撲，竟然用下巴把你夾住了！",
    "眼鏡起霧盲抓一通，居然歪打正著一把逮住你！",
    "掃帚打滑失控大迴轉，結果剛好把你兜進披風裡！",
    "使出傳說中的「顏面攔截術」，兩敗俱傷但還是抓到你了！"
  ];

  function clearEntities() {
    seekers.forEach((s) => scene.remove(s.mesh.group));
    bludgers.forEach((b) => scene.remove(b.mesh));
    seekers = [];
    bludgers = [];
  }

  function spawnEntities() {
    clearEntities();
    const cfg = DIFF_CONFIG[difficulty] || DIFF_CONFIG.normal;

    for (let i = 0; i < cfg.seekerCount; i++) {
      const prof = SEEKER_PROFILES[i % SEEKER_PROFILES.length];
      const mesh = createSeekerMesh(prof.robe, prof.accent, prof.hair, prof.wood);
      const angle = (i / cfg.seekerCount) * Math.PI * 2 + 0.5;
      const pos = new THREE.Vector3(Math.cos(angle) * 48, 22 + i * 5, Math.sin(angle) * 58);
      mesh.group.position.copy(pos);
      scene.add(mesh.group);
      seekers.push({
        profile: prof,
        mesh,
        pos,
        vel: new THREE.Vector3(0, 0, 0),
        speed: cfg.baseSpeed + i * 1.1,
        stunTimer: 0,
        nearMissCd: 0
      });
    }

    for (let i = 0; i < cfg.bludgerCount; i++) {
      const mesh = createBludgerMesh();
      const pos = new THREE.Vector3(i % 2 === 0 ? -36 : 36, 16 + i * 8, -30 + i * 32);
      mesh.position.copy(pos);
      scene.add(mesh);
      bludgers.push({
        mesh,
        pos,
        vel: new THREE.Vector3(14, 0, 12),
        hitCd: 0
      });
    }
  }

  function updateMissionUI() {
    mNearMiss.textContent = `${Math.min(nearMissCount, 5)}/5`;
    mHoop.textContent = `${Math.min(hoopCount, 3)}/3`;
    mBonk.textContent = `${Math.min(bonkCount, 1)}/1`;
    mFlash.textContent = `${Math.min(flashBlindCount, 2)}/2`;
    mBludger.textContent = `${Math.min(bludgerHitCount, 1)}/1`;

    const checks = {
      nearmiss: nearMissCount >= 5,
      hoop: hoopCount >= 3,
      bonk: bonkCount >= 1,
      flash: flashBlindCount >= 2,
      bludger: bludgerHitCount >= 1
    };

    let done = 0;
    Object.entries(checks).forEach(([key, ok]) => {
      const li = missionListEl.querySelector(`li[data-mission="${key}"]`);
      if (li) li.classList.toggle("done", ok);
      if (ok) done++;
    });
    missionCountEl.textContent = `${done}/5`;
    return done;
  }

  function addScore(basePoints, raiseCombo) {
    if (raiseCombo) {
      combo = Math.min(8, combo + 1);
      comboTimer = 6.5;
    }
    score += Math.round(basePoints * combo);
    hudScore.textContent = String(score);
    hudCombo.textContent = `x${combo}`;
    if (score > bestScore) {
      bestScore = score;
      hudBest.textContent = String(bestScore);
      saveBest(bestScore);
    }
  }

  function triggerDazzleFlash() {
    if (!isPlaying || flashCooldown > 0) return;
    flashCooldown = 7.5;
    sfxFlash();
    flashOverlay.style.opacity = "0.94";
    setTimeout(() => {
      flashOverlay.style.opacity = "0";
    }, 100);

    let blinded = 0;
    seekers.forEach((s) => {
      if (s.pos.distanceTo(player.pos) < 35) {
        s.stunTimer = Math.max(s.stunTimer, 3.6);
        blinded++;
      }
    });

    if (blinded > 0) {
      flashBlindCount += blinded;
      addScore(260 * blinded, true);
      showCallout(`✨ 炫光閃瞎 ×${blinded}！+${260 * blinded * combo}`);
      sayCommentary(`黑夜裡開遠光燈啦！${blinded} 位搜捕手被閃瞎在雨中亂轉！`);
      updateMissionUI();
    } else {
      showCallout("✨ 金光綻放！（太遠沒閃到追兵）");
    }
  }

  function triggerUturn() {
    if (!isPlaying || uturnCooldown > 0) return;
    uturnCooldown = 3.2;
    player.yaw += Math.PI;
    player.pitch = -player.pitch * 0.4;
    stamina = Math.min(100, stamina + 18);
    sfxUturn();
    showCallout("🌀 180° 假動作甩尾！");
    sayCommentary("金探子在暴雨裡瞬間急停反折！追兵煞車不及全部衝過頭！");
  }

  function startGame() {
    ensureAudio();
    startAmbientAudio();
    isPlaying = true;
    score = 0;
    combo = 1;
    comboTimer = 0;
    elapsed = 0;
    stamina = 100;
    flashCooldown = 0;
    uturnCooldown = 0;
    bonkCount = 0;
    flashBlindCount = 0;
    bludgerHitCount = 0;
    nearMissCount = 0;
    hoopCount = 0;
    shakeTime = 0;

    player.pos.set(0, 22, 18);
    player.yaw = 0;
    player.pitch = 0;
    player.roll = 0;
    player.speed = 26;

    for (let i = 0; i < TRAIL_COUNT; i++) {
      trailPositions[i * 3] = player.pos.x;
      trailPositions[i * 3 + 1] = player.pos.y;
      trailPositions[i * 3 + 2] = player.pos.z;
    }
    trailGeo.attributes.position.needsUpdate = true;

    spawnEntities();
    updateMissionUI();
    hudScore.textContent = "0";
    hudCombo.textContent = "x1";
    hudTime.textContent = "00:00";
    startOverlay.hidden = true;
    gameoverOverlay.hidden = true;
    triggerLightningStrike();
    sayCommentary("雷鳴響起！金探子衝進暴雨夜空！紅綠搜捕手冒雨殺過來了！");
  }

  function endGame(catcherName) {
    isPlaying = false;
    updateAmbientAudio(0, false);
    sfxCaught();
    dangerVignette.style.opacity = "0";

    const excuse = CATCH_EXCUSES[Math.floor(Math.random() * CATCH_EXCUSES.length)];
    const doneCount = updateMissionUI();

    let rank = "雨夜小金球 🐣";
    if (score >= 8000) rank = "雷雨傳說・全場氣瘋金探子 🏆";
    else if (score >= 4000) rank = "暴雨抹油閃電流星 ⚡";
    else if (score >= 1800) rank = "魁地奇戲耍大師 😂";
    else if (score >= 600) rank = "逃亡見習金球 ✨";

    goTitle.textContent = rank;
    goCause.textContent = `${catcherName}${excuse}`;
    goScore.textContent = String(score);
    goTime.textContent = formatTime(elapsed);
    goMissions.textContent = `${doneCount}/5`;
    goBonks.textContent = `${bonkCount} 次`;
    gameoverOverlay.hidden = false;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // ---------- Radar ----------
  function drawRadar() {
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    radarCtx.clearRect(0, 0, w, h);

    radarCtx.strokeStyle = "rgba(234, 179, 8, 0.24)";
    radarCtx.lineWidth = 1;
    [22, 44, 64].forEach((r) => {
      radarCtx.beginPath();
      radarCtx.arc(cx, cy, r, 0, Math.PI * 2);
      radarCtx.stroke();
    });

    radarCtx.beginPath();
    radarCtx.moveTo(cx, 4);
    radarCtx.lineTo(cx, h - 4);
    radarCtx.moveTo(4, cy);
    radarCtx.lineTo(w - 4, cy);
    radarCtx.stroke();

    const scale = 0.72;
    const cosY = Math.cos(player.yaw);
    const sinY = Math.sin(player.yaw);

    function plotRel(worldPos, color, r) {
      const dx = worldPos.x - player.pos.x;
      const dz = worldPos.z - player.pos.z;
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;
      let px = cx + rx * scale;
      let py = cy + rz * scale;
      const dist = Math.hypot(px - cx, py - cy);
      if (dist > 60) {
        px = cx + ((px - cx) / dist) * 60;
        py = cy + ((py - cy) / dist) * 60;
      }
      radarCtx.fillStyle = color;
      radarCtx.beginPath();
      radarCtx.arc(px, py, r, 0, Math.PI * 2);
      radarCtx.fill();
    }

    bludgers.forEach((b) => plotRel(b.pos, "#94a3b8", 3.5));
    seekers.forEach((s) => plotRel(s.pos, s.stunTimer > 0 ? "#fde047" : s.profile.colorHex, 5));

    radarCtx.fillStyle = "#fef08a";
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, 4.4, 0, Math.PI * 2);
    radarCtx.fill();
  }

  // ---------- Main Animation Loop ----------
  let lastTime = performance.now();
  const tmpVec = new THREE.Vector3();
  const forwardVec = new THREE.Vector3();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Flickering gothic torches + storm-blown banners
    banners.forEach((b) => {
      b.mesh.rotation.y = Math.sin(now * 0.0055 + b.phase) * 0.24;
    });
    torchSprites.forEach((t) => {
      const flicker = 0.88 + Math.sin(now * 0.018 + t.phase) * 0.14 + Math.cos(now * 0.031 + t.phase) * 0.08;
      t.sprite.scale.set(6.5 * flicker, 7.5 * flicker, 1);
    });

    // Periodic dramatic lightning strikes
    nextLightningIn -= dt;
    if (nextLightningIn <= 0) {
      nextLightningIn = 6.5 + Math.random() * 8.5;
      triggerLightningStrike();
    }
    if (lightningTimer > 0) {
      lightningTimer -= dt;
      const intensity = Math.max(0, lightningTimer / 0.28);
      lightningLight.intensity = intensity * 5.2 * (Math.random() > 0.25 ? 1 : 0.35);
      lightningMat.opacity = intensity;
      stormCloudMat.emissive.setRGB(0.08 * intensity, 0.16 * intensity, 0.28 * intensity);
    } else {
      lightningLight.intensity = 0;
      lightningMat.opacity = 0;
      stormCloudMat.emissive.setHex(0x040915);
    }

    if (!isPlaying) {
      const orbitA = now * 0.00024;
      camera.position.set(Math.cos(orbitA) * 76, 34 + Math.sin(orbitA * 2) * 5, Math.sin(orbitA) * 84);
      camera.lookAt(0, 18, 0);
      snitchGroup.position.set(Math.cos(now * 0.0022) * 14, 24 + Math.sin(now * 0.0042) * 3, Math.sin(now * 0.0022) * 18);
      snitchGroup.rotation.y = now * 0.0018;
      leftWing.rotation.z = Math.sin(now * 0.055) * 0.78;
      rightWing.rotation.z = -Math.sin(now * 0.055) * 0.78;
      updateRain(dt, camera.position);
      renderer.render(scene, camera);
      return;
    }

    elapsed += dt;
    hudTime.textContent = formatTime(elapsed);

    score += Math.round(dt * 12 * combo);
    hudScore.textContent = String(score);
    if (score > bestScore) {
      bestScore = score;
      hudBest.textContent = String(bestScore);
    }

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 1;
        hudCombo.textContent = "x1";
      }
    }

    if (flashCooldown > 0) {
      flashCooldown = Math.max(0, flashCooldown - dt);
      btnFlash.classList.add("cooling");
      cdFlashEl.textContent = `${flashCooldown.toFixed(1)}s`;
    } else {
      btnFlash.classList.remove("cooling");
      cdFlashEl.textContent = "就緒";
    }

    if (uturnCooldown > 0) {
      uturnCooldown = Math.max(0, uturnCooldown - dt);
      btnUturn.classList.add("cooling");
      cdUturnEl.textContent = `${uturnCooldown.toFixed(1)}s`;
    } else {
      btnUturn.classList.remove("cooling");
      cdUturnEl.textContent = "就緒";
    }

    // ---------- Player Steering ----------
    let turnInput = 0;
    let pitchInput = 0;

    if (keys["KeyA"] || keys["ArrowLeft"]) turnInput += 1;
    if (keys["KeyD"] || keys["ArrowRight"]) turnInput -= 1;
    if (keys["KeyW"] || keys["ArrowUp"]) pitchInput += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) pitchInput -= 1;

    if (joyActive) {
      turnInput -= joyX * 1.15;
      pitchInput -= joyY * 1.05;
    } else if (mouseActive && turnInput === 0 && pitchInput === 0) {
      const mx = Math.abs(mouseNormX) < 0.08 ? 0 : mouseNormX;
      const my = Math.abs(mouseNormY) < 0.08 ? 0 : mouseNormY;
      turnInput -= mx * 1.15;
      pitchInput -= my * 0.95;
    }

    const boosting = (keys["Space"] || dashHeld) && stamina > 3;
    if (boosting) {
      stamina = Math.max(0, stamina - dt * 36);
    } else {
      stamina = Math.min(100, stamina + dt * 16);
    }
    staminaFill.style.width = `${stamina}%`;

    const targetSpeed = boosting ? 48 : 27;
    player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 7);

    player.yaw += turnInput * 2.55 * dt;
    player.pitch = Math.max(-0.92, Math.min(0.92, player.pitch + pitchInput * 2.1 * dt));
    if (Math.abs(pitchInput) < 0.05) {
      player.pitch *= Math.pow(0.45, dt);
    }
    player.roll += (turnInput * 0.65 - player.roll) * Math.min(1, dt * 8);

    forwardVec.set(
      -Math.sin(player.yaw) * Math.cos(player.pitch),
      Math.sin(player.pitch),
      -Math.cos(player.yaw) * Math.cos(player.pitch)
    ).normalize();

    player.vel.copy(forwardVec).multiplyScalar(player.speed);
    player.pos.addScaledVector(player.vel, dt);

    const ovalNorm = (player.pos.x * player.pos.x) / (ARENA_RX * ARENA_RX) + (player.pos.z * player.pos.z) / (ARENA_RZ * ARENA_RZ);
    if (ovalNorm > 1) {
      const inv = 1 / Math.sqrt(ovalNorm);
      player.pos.x *= inv;
      player.pos.z *= inv;
      player.yaw = Math.atan2(-player.pos.x, -player.pos.z) + Math.PI;
    }
    if (player.pos.y < ARENA_MIN_Y) {
      player.pos.y = ARENA_MIN_Y;
      player.pitch = Math.max(0.08, player.pitch);
    } else if (player.pos.y > ARENA_MAX_Y) {
      player.pos.y = ARENA_MAX_Y;
      player.pitch = Math.min(-0.08, player.pitch);
    }

    // Update Ornate Snitch & Wings + Golden Glow
    snitchGroup.position.copy(player.pos);
    snitchGroup.rotation.set(player.pitch, player.yaw, player.roll, "YXZ");
    const flapSpeed = boosting ? 0.105 : 0.064;
    const flap = Math.sin(now * flapSpeed) * 0.82;
    leftWing.rotation.z = flap;
    rightWing.rotation.z = -flap;
    const haloScale = boosting ? 5.6 : 4.2 + Math.sin(now * 0.012) * 0.35;
    snitchHalo.scale.set(haloScale, haloScale, 1);
    snitchLight.intensity = boosting ? 5.2 : 3.6;
    snitchGroup.visible = cameraMode !== 2;

    updateAmbientAudio(boosting ? 1 : 0.35, true);

    // Brilliant Golden Meteor Trail (2 particles per frame when dashing!)
    const emitCount = boosting ? 2 : 1;
    for (let e = 0; e < emitCount; e++) {
      trailPositions[trailIdx * 3] = player.pos.x + (Math.random() - 0.5) * 0.4;
      trailPositions[trailIdx * 3 + 1] = player.pos.y + (Math.random() - 0.5) * 0.4;
      trailPositions[trailIdx * 3 + 2] = player.pos.z + (Math.random() - 0.5) * 0.4;
      trailIdx = (trailIdx + 1) % TRAIL_COUNT;
    }
    trailGeo.attributes.position.needsUpdate = true;

    // ---------- Check Hoop Threading ----------
    hoops.forEach((h) => {
      if (h.cooldown > 0) h.cooldown -= dt;
      const dist = player.pos.distanceTo(h.pos);
      if (dist < h.radius - 0.4 && Math.abs(player.pos.z - h.pos.z) < 2.2 && h.cooldown <= 0) {
        h.cooldown = 3.5;
        hoopCount++;
        stamina = Math.min(100, stamina + 38);
        addScore(220, true);
        sfxHoop();
        showCallout(`⭕ 穿環戲耍！+${220 * combo}`);
        sayCommentary(HOOP_QUIPS[hoopCount % HOOP_QUIPS.length]);
        updateMissionUI();
      }
    });

    // ---------- Update AI Seekers ----------
    const diffCfg = DIFF_CONFIG[difficulty] || DIFF_CONFIG.normal;
    let closestDist = 999;

    seekers.forEach((s, idx) => {
      if (s.nearMissCd > 0) s.nearMissCd -= dt;

      // Flowing cape & scarf flutter in rain
      s.mesh.cape.rotation.x = 1.12 + Math.sin(now * 0.018 + idx) * 0.14;
      s.mesh.scarf.rotation.y = Math.sin(now * 0.02 + idx) * 0.18;

      if (s.stunTimer > 0) {
        s.stunTimer -= dt;
        s.mesh.starsGroup.visible = true;
        s.mesh.starsGroup.rotation.y += dt * 7.5;
        s.mesh.group.rotation.y += dt * 8.5;
        s.mesh.group.position.y = Math.max(5, s.pos.y + Math.sin(now * 0.01 + idx) * 0.06);
        return;
      }

      s.mesh.starsGroup.visible = false;
      const currentSpd = Math.min(s.speed + elapsed * diffCfg.accel, 39);
      const distToPlayer = s.pos.distanceTo(player.pos);
      const leadTime = Math.min(0.45, distToPlayer / 75);
      tmpVec.copy(player.pos).addScaledVector(player.vel, leadTime);

      const desiredDir = tmpVec.sub(s.pos).normalize();
      const desiredVel = desiredDir.multiplyScalar(currentSpd);
      s.vel.lerp(desiredVel, Math.min(1, dt * 2.4));
      s.pos.addScaledVector(s.vel, dt);
      s.pos.y = Math.max(4, Math.min(ARENA_MAX_Y, s.pos.y));

      s.mesh.group.position.copy(s.pos);
      const lookTarget = tmpVec.copy(s.pos).add(s.vel);
      s.mesh.group.lookAt(lookTarget);
      s.mesh.group.rotateY(Math.PI);

      // Hoop post bonk!
      hoops.forEach((h) => {
        const dRing = Math.abs(s.pos.distanceTo(h.pos) - h.radius);
        if (dRing < 1.2 && Math.abs(s.pos.z - h.pos.z) < 1.3) {
          s.stunTimer = 3.2;
          sfxBonk();
          addScore(300, true);
          showCallout(`🔔 撞上金門柱！+${300 * combo}`);
          sayCommentary(`${s.profile.name} 雨中視線模糊，一頭撞上金色門環「噹！」一聲！`);
        }
      });

      const dNow = s.pos.distanceTo(player.pos);
      if (dNow < closestDist) closestDist = dNow;

      if (dNow < 2.25) {
        endGame(s.profile.name);
        return;
      }

      if (dNow < 6.4 && dNow > 2.6 && s.nearMissCd <= 0) {
        s.nearMissCd = 2.8;
        nearMissCount++;
        addScore(150, true);
        sfxNearMiss();
        showCallout(`😜 貼臉嘲諷！+${150 * combo}`);
        sayCommentary(NEAR_MISS_QUIPS[nearMissCount % NEAR_MISS_QUIPS.length]);
        updateMissionUI();
      }
    });

    if (!isPlaying) return;

    // ---------- Seeker-vs-Seeker Collision ----------
    for (let i = 0; i < seekers.length; i++) {
      for (let j = i + 1; j < seekers.length; j++) {
        const a = seekers[i];
        const b = seekers[j];
        if (a.stunTimer > 0 || b.stunTimer > 0) continue;
        if (a.pos.distanceTo(b.pos) < 3.6) {
          a.stunTimer = 4.2;
          b.stunTimer = 4.2;
          const push = tmpVec.copy(a.pos).sub(b.pos).normalize().multiplyScalar(5);
          a.pos.add(push);
          b.pos.sub(push);
          bonkCount++;
          shakeTime = 0.35;
          addScore(500, true);
          sfxBonk();
          showCallout(`💥 雙搜捕手頭撞頭 BONK！+${500 * combo}`);
          sayCommentary(BONK_QUIPS[bonkCount % BONK_QUIPS.length]);
          updateMissionUI();
        }
      }
    }

    // ---------- Update Bludgers ----------
    bludgers.forEach((b) => {
      if (b.hitCd > 0) b.hitCd -= dt;
      const toPlayer = tmpVec.copy(player.pos).sub(b.pos).normalize().multiplyScalar(23);
      b.vel.lerp(toPlayer, Math.min(1, dt * 1.1));
      b.pos.addScaledVector(b.vel, dt);
      b.pos.y = Math.max(4, Math.min(ARENA_MAX_Y, b.pos.y));
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.x += dt * 4;
      b.mesh.rotation.y += dt * 5;

      seekers.forEach((s) => {
        if (s.stunTimer <= 0 && b.hitCd <= 0 && b.pos.distanceTo(s.pos) < 3.1) {
          s.stunTimer = 4.5;
          b.hitCd = 2.5;
          b.vel.negate();
          bludgerHitCount++;
          shakeTime = 0.25;
          addScore(420, true);
          sfxBonk();
          showCallout(`⚾ 搏格擊落追兵！+${420 * combo}`);
          sayCommentary(`漂亮！黑鐵搏格從雨幕裡衝出，把 ${s.profile.name} 打得原地旋轉！`);
          updateMissionUI();
        }
      });

      if (b.hitCd <= 0 && b.pos.distanceTo(player.pos) < 2.0) {
        b.hitCd = 2.0;
        b.vel.negate();
        stamina = Math.max(0, stamina - 35);
        shakeTime = 0.32;
        sfxBonk();
        showCallout("😵 被搏格擦到了！快加速！");
        sayCommentary("好險！金探子被搏格彈了一下，在雨中打轉一圈又穩住啦！");
      }
    });

    // ---------- Danger Proximity HUD ----------
    const dangerRatio = Math.max(0, Math.min(1, 1 - (closestDist - 2.5) / 22));
    dangerFill.style.width = `${Math.round(dangerRatio * 100)}%`;
    dangerVignette.style.opacity = String(dangerRatio * 0.85);
    dangerDistEl.textContent =
      closestDist < 8 ? "😱 危險！" : closestDist < 18 ? `⚠ ${closestDist.toFixed(0)}m` : "安全";

    // ---------- Camera ----------
    let targetFov = 82;
    if (cameraMode === 2) {
      targetFov = boosting ? 82 : 74;
      camera.position.copy(player.pos);
      const look = tmpVec.copy(player.pos).addScaledVector(forwardVec, 20);
      camera.lookAt(look);
    } else {
      const isUltra = cameraMode === 1;
      const baseDist = isUltra ? 22.0 : 15.5;
      const boostExtra = boosting ? 3.2 : 0;
      const baseHeight = isUltra ? 7.2 : 4.8;
      targetFov = (isUltra ? 90 : 82) + (boosting ? 7 : 0);

      const camOffset = tmpVec.copy(forwardVec).multiplyScalar(-(baseDist + boostExtra));
      camOffset.y += baseHeight;
      const desiredCam = new THREE.Vector3().copy(player.pos).add(camOffset);
      desiredCam.y = Math.max(2.6, desiredCam.y);
      camera.position.lerp(desiredCam, Math.min(1, dt * 8.0));
      const lookAhead = new THREE.Vector3().copy(player.pos).addScaledVector(forwardVec, isUltra ? 6 : 8);
      camera.lookAt(lookAhead);
    }

    if (Math.abs(camera.fov - targetFov) > 0.08) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
      camera.updateProjectionMatrix();
    }

    if (shakeTime > 0) {
      shakeTime -= dt;
      camera.position.x += (Math.random() - 0.5) * 0.9;
      camera.position.y += (Math.random() - 0.5) * 0.9;
    }

    updateRain(dt, player.pos);
    drawRadar();
    renderer.render(scene, camera);
  }

  // ---------- Event Listeners ----------
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      mouseActive = true;
      mouseNormX = (e.clientX / window.innerWidth) * 2 - 1;
      mouseNormY = (e.clientY / window.innerHeight) * 2 - 1;
    }
  });

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Space" && isPlaying) e.preventDefault();
    if (e.code === "KeyE" && !e.repeat) triggerDazzleFlash();
    if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.repeat) triggerUturn();
    if (e.code === "KeyV" && !e.repeat) toggleCamera();
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  const CAM_LABELS = ["第三人稱廣角", "超廣角全景", "金探子第一人稱"];
  function toggleCamera() {
    cameraMode = (cameraMode + 1) % 3;
    camLabel.textContent = CAM_LABELS[cameraMode];
  }

  btnCamera.addEventListener("click", toggleCamera);

  btnMute.addEventListener("click", () => {
    isMuted = !isMuted;
    btnMute.setAttribute("aria-pressed", String(isMuted));
    muteLabel.textContent = isMuted ? "🔇 已靜音" : "🔊 音效開";
    if (isMuted) updateAmbientAudio(0, false);
    else startAmbientAudio();
  });

  btnDash.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dashHeld = true;
  });
  window.addEventListener("pointerup", () => {
    dashHeld = false;
  });
  btnFlash.addEventListener("click", triggerDazzleFlash);
  btnUturn.addEventListener("click", triggerUturn);

  // Mobile Virtual Joystick
  let joyCenterX = 0;
  let joyCenterY = 0;
  mobileJoyZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const rect = mobileJoyZone.getBoundingClientRect();
    joyCenterX = rect.left + rect.width / 2;
    joyCenterY = rect.top + rect.height / 2;
    joyActive = true;
    updateJoy(e.clientX, e.clientY);
  });
  window.addEventListener("pointermove", (e) => {
    if (joyActive) updateJoy(e.clientX, e.clientY);
  });
  window.addEventListener("pointerup", () => {
    if (joyActive) {
      joyActive = false;
      joyX = 0;
      joyY = 0;
      joyKnob.style.transform = "translate(0px, 0px)";
    }
  });

  function updateJoy(cx, cy) {
    const maxR = 36;
    let dx = cx - joyCenterX;
    let dy = cy - joyCenterY;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    joyX = dx / maxR;
    joyY = dy / maxR;
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  document.querySelectorAll(".diff-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      difficulty = btn.dataset.diff;
      document.querySelectorAll(".diff-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  btnStart.addEventListener("click", startGame);
  btnRestart.addEventListener("click", startGame);
  btnMenu.addEventListener("click", () => {
    gameoverOverlay.hidden = true;
    startOverlay.hidden = false;
  });

  requestAnimationFrame(animate);
})();
