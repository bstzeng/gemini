(function () {
  const canvasWrap = document.getElementById("canvas-wrap");
  const uvOverlay = document.getElementById("uv-overlay");
  const alertOverlay = document.getElementById("alert-overlay");
  const focusBadge = document.getElementById("focus-badge");

  const btnMute = document.getElementById("btn-mute");
  const muteLabel = document.getElementById("mute-label");
  const phaseStepEl = document.getElementById("phase-step");
  const phaseTitleEl = document.getElementById("phase-title");
  const weatherBadgeEl = document.getElementById("weather-badge");
  const beakStatusEl = document.getElementById("beak-status");
  const nestDistEl = document.getElementById("nest-dist");

  const storyIconEl = document.getElementById("story-icon");
  const storyTextEl = document.getElementById("story-text");
  const calloutEl = document.getElementById("callout");

  const panelNestBuild = document.getElementById("panel-nest-build");
  const nestProgressPct = document.getElementById("nest-progress-pct");
  const matTwigEl = document.getElementById("mat-twig");
  const matMossEl = document.getElementById("mat-moss");
  const matSilkEl = document.getElementById("mat-silk");

  const panelIncubate = document.getElementById("panel-incubate");
  const eggPctEl = document.getElementById("egg-pct");
  const eggBarEl = document.getElementById("egg-bar");

  const panelChicks = document.getElementById("panel-chicks");
  const nestCleanBadge = document.getElementById("nest-clean-badge");
  const cleanHintEl = document.getElementById("clean-hint");
  const chicksListEl = document.getElementById("chicks-list");

  const uvStateLabel = document.getElementById("uv-state-label");
  const senseDescEl = document.getElementById("sense-desc");

  const eventCard = document.getElementById("event-card");
  const eventTitleEl = document.getElementById("event-title");
  const eventDescEl = document.getElementById("event-desc");

  const staminaFill = document.getElementById("stamina-fill");
  const altitudePill = document.getElementById("altitude-pill");
  const btnFlap = document.getElementById("btn-flap");
  const btnUv = document.getElementById("btn-uv");
  const btnAction = document.getElementById("btn-action");
  const actionLabel = document.getElementById("action-label");
  const btnHome = document.getElementById("btn-home");
  const homeLabel = document.getElementById("home-label");
  const btnWarn = document.getElementById("btn-warn");

  const mobileJoyZone = document.getElementById("mobile-joy-zone");
  const joyKnob = document.getElementById("joy-knob");

  const startOverlay = document.getElementById("start-overlay");
  const btnStart = document.getElementById("btn-start");
  const webglWarning = document.getElementById("webgl-warning");

  const finaleOverlay = document.getElementById("finale-overlay");
  const pcTitle = document.getElementById("pc-title");
  const pcSubtitle = document.getElementById("pc-subtitle");
  const pcBird = document.getElementById("pc-bird");
  const pcTime = document.getElementById("pc-time");
  const pcBugs = document.getElementById("pc-bugs");
  const pcCravings = document.getElementById("pc-cravings");
  const pcCare = document.getElementById("pc-care");
  const pcStars = document.getElementById("pc-stars");
  const pcNotes = document.getElementById("pc-notes");
  const btnContinueFly = document.getElementById("btn-continue-fly");
  const btnReplay = document.getElementById("btn-replay");

  // ---------- Bird Species Profiles ----------
  const BIRDS = {
    whiteeye: {
      name: "綠繡眼",
      bodyColor: 0x8cc63f,
      bellyColor: 0xfefce8,
      headColor: 0x84cc16,
      wingColor: 0x4d7c0f,
      beakColor: 0x334155,
      tailLen: 1.0,
      hasEyeRing: true,
      speed: 19,
      boostSpeed: 31,
      carryMax: 1,
      uvRadius: 65,
      catchBonus: 1.25,
      scareRadius: 20,
      senseNote: "綠繡眼專長：樹冠間的毛毛蟲與漿果 UV 螢光特別明亮！"
    },
    swallow: {
      name: "家燕",
      bodyColor: 0x1e3a8a,
      bellyColor: 0xf8fafc,
      headColor: 0x172554,
      wingColor: 0x0f172a,
      throatColor: 0xd9480f,
      beakColor: 0x1e293b,
      tailLen: 1.75,
      forkedTail: true,
      speed: 24,
      boostSpeed: 39,
      carryMax: 1,
      uvRadius: 72,
      catchBonus: 1.55,
      scareRadius: 18,
      senseNote: "家燕專長：空中飛蟲在鳥眼 UV 下會顯示飛行光跡，攔截範圍更大！"
    },
    magpie: {
      name: "台灣藍鵲",
      bodyColor: 0x2563eb,
      bellyColor: 0x1d4ed8,
      headColor: 0x0f172a,
      wingColor: 0x1e40af,
      beakColor: 0xdc2626,
      tailLen: 2.8,
      longTail: true,
      speed: 21,
      boostSpeed: 34,
      carryMax: 2,
      uvRadius: 92,
      catchBonus: 1.25,
      scareRadius: 34,
      senseNote: "台灣藍鵲專長：一次可叼 2 份材料／蟲子，超廣鳥眼與霸氣驅鷹！"
    }
  };

  const FOOD_META = {
    worm: { label: "🪱 蚯蚓", nutrition: 42, growth: 26, color: 0xf472b6 },
    caterpillar: { label: "🐛 毛毛蟲", nutrition: 34, growth: 22, color: 0xa3e635 },
    dragonfly: { label: "🦋 蜻蜓", nutrition: 46, growth: 30, color: 0x38bdf8 },
    berry: { label: "🫐 漿果", nutrition: 22, growth: 13, color: 0xa855f7 }
  };

  const MAT_META = {
    twig: { label: "🪵 細樹枝", color: 0x92400e },
    moss: { label: "🌿 柔軟苔蘚", color: 0x4ade80 },
    silk: { label: "🕸 黏合蛛絲", color: 0xe0f2fe }
  };

  // ---------- Web Audio Gentle Ghibli Nature Soundscape ----------
  let audioCtx = null;
  let isMuted = false;
  let windGain = null;
  let rainGain = null;
  let soilGain = null;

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

  function startAmbience() {
    if (isMuted) return;
    const ctx = ensureAudio();
    if (!ctx || windGain) return;

    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
      data[i] = last;
    }

    // Soft meadow breeze
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 520;
    windFilter.Q.value = 0.8;
    windGain = ctx.createGain();
    windGain.gain.value = 0.032;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSrc.start();

    // Gentle sunshower rain (fades in only when raining)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "highpass";
    rainFilter.frequency.value = 1200;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(ctx.destination);
    rainSrc.start();

    // Underground soil-rustle heard when Bird UV Sight is active near ground
    const soilSrc = ctx.createBufferSource();
    soilSrc.buffer = buf;
    soilSrc.loop = true;
    const soilFilter = ctx.createBiquadFilter();
    soilFilter.type = "bandpass";
    soilFilter.frequency.value = 1800;
    soilFilter.Q.value = 2.8;
    soilGain = ctx.createGain();
    soilGain.gain.value = 0.0001;
    soilSrc.connect(soilFilter);
    soilFilter.connect(soilGain);
    soilGain.connect(ctx.destination);
    soilSrc.start();
  }

  function updateAmbience(raining, uvNearGround) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    if (windGain) windGain.gain.setTargetAtTime(isMuted ? 0.0001 : 0.03, now, 0.15);
    if (rainGain) rainGain.gain.setTargetAtTime(isMuted || !raining ? 0.0001 : 0.055, now, 0.25);
    if (soilGain) soilGain.gain.setTargetAtTime(isMuted || !uvNearGround ? 0.0001 : 0.04, now, 0.12);
  }

  function playNote(f1, f2, dur, type, vol) {
    if (isMuted) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(f1, now);
    if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function sfxFlap() {
    playNote(180, 95, 0.12, "triangle", 0.06);
  }

  function sfxChirp(happy) {
    if (happy) {
      playNote(1480, 1980, 0.09, "sine", 0.1);
      setTimeout(() => playNote(1760, 2240, 0.11, "sine", 0.09), 95);
    } else {
      playNote(1620, 1320, 0.08, "sine", 0.07);
    }
  }

  function sfxPopCatch() {
    playNote(420, 880, 0.1, "triangle", 0.14);
    setTimeout(() => playNote(920, 1280, 0.12, "sine", 0.11), 65);
  }

  function sfxUvToggle(on) {
    playNote(on ? 520 : 880, on ? 1040 : 520, 0.24, "sine", 0.1);
  }

  function sfxEggCrack() {
    playNote(680, 220, 0.07, "sawtooth", 0.1);
    setTimeout(() => sfxChirp(true), 120);
  }

  function sfxHawkCry() {
    playNote(1880, 1120, 0.42, "sawtooth", 0.11);
  }

  function sfxWarnCall() {
    playNote(2100, 1700, 0.1, "triangle", 0.13);
    setTimeout(() => playNote(2100, 1700, 0.1, "triangle", 0.13), 120);
  }

  function sfxCelebration() {
    // Ghibli-like warm pentatonic chime arpeggio
    [523, 587, 659, 784, 880, 1046, 1175].forEach((f, i) => {
      setTimeout(() => playNote(f, f * 1.01, 0.38, "triangle", 0.12), i * 115);
    });
  }

  // ---------- UI Helpers ----------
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
    }, 1500);
  }

  function setStory(icon, text) {
    storyIconEl.textContent = icon;
    storyTextEl.textContent = text;
  }

  // ---------- Check Three.js ----------
  if (typeof window.THREE === "undefined") {
    webglWarning.hidden = false;
    webglWarning.textContent = "無法載入 3D 引擎（Three.js），請確認網路連線後重新整理頁面。";
    btnStart.disabled = true;
    return;
  }

  const THREE = window.THREE;

  // ---------- Three.js Ghibli Meadow & Giant Camphor Tree Scene ----------
  const scene = new THREE.Scene();
  const skyDayColor = new THREE.Color(0x88ccf8);
  const skySunsetColor = new THREE.Color(0xf6b97b);
  const skyRainColor = new THREE.Color(0x6e8599);
  const skyUvColor = new THREE.Color(0x2c2459);

  scene.background = skyDayColor.clone();
  scene.fog = new THREE.FogExp2(0x9bd6f5, 0.0034);

  // Comfortable wide 3rd-person FOV from day 1!
  const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.15, 450);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasWrap.appendChild(renderer.domElement);

  // Warm Ghibli Sunlight & Hemisphere Bounce
  const hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x4b8a42, 0.98);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.25);
  sunLight.position.set(65, 95, 55);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  scene.add(sunLight);

  // ---------- Procedural Ghibli Textures ----------
  function createMeadowTexture() {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const g = c.getContext("2d");
    g.fillStyle = "#5aa84f";
    g.fillRect(0, 0, 512, 512);

    // Painterly sunlit grass patches
    for (let i = 0; i < 420; i++) {
      g.fillStyle = i % 3 === 0 ? "rgba(134, 214, 102, 0.35)" : "rgba(63, 138, 65, 0.32)";
      g.beginPath();
      g.arc(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 26, 0, Math.PI * 2);
      g.fill();
    }
    // Tiny wildflowers
    const flowerCols = ["#fff9c4", "#fbcfe8", "#fde68a", "#ffffff"];
    for (let i = 0; i < 160; i++) {
      g.fillStyle = flowerCols[i % flowerCols.length];
      g.beginPath();
      g.arc(Math.random() * 512, Math.random() * 512, 1.8 + Math.random() * 1.5, 0, Math.PI * 2);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 5);
    return tex;
  }

  function createGlowTex(c0, c1) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 3, 64, 64, 64);
    grad.addColorStop(0, c0);
    grad.addColorStop(0.4, c1);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  const uvGlowTex = createGlowTex("rgba(255,255,220,1)", "rgba(192,132,252,0.65)");
  const warmGlowTex = createGlowTex("rgba(255,250,210,1)", "rgba(251,191,36,0.55)");

  // Ground Meadow
  const WORLD_RADIUS = 88;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(150, 48),
    new THREE.MeshStandardMaterial({ map: createMeadowTexture(), roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Sparkling Meadow Creek
  const creekCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-85, 0.08, -32),
    new THREE.Vector3(-36, 0.08, -22),
    new THREE.Vector3(-18, 0.08, 16),
    new THREE.Vector3(24, 0.08, 42),
    new THREE.Vector3(78, 0.08, 62)
  ]);
  const creekMat = new THREE.MeshStandardMaterial({
    color: 0x56ccf2,
    emissive: 0x165e7a,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.2
  });
  const creekTube = new THREE.Mesh(new THREE.TubeGeometry(creekCurve, 44, 4.2, 8, false), creekMat);
  creekTube.scale.y = 0.04;
  scene.add(creekTube);

  // Distant Layered Ghibli Rolling Hills
  const hillMat1 = new THREE.MeshStandardMaterial({ color: 0x4e9460, roughness: 0.95 });
  const hillMat2 = new THREE.MeshStandardMaterial({ color: 0x6ca986, roughness: 0.95 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const dist = 118 + (i % 2) * 20;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(26 + (i % 3) * 8, 14, 10),
      i % 2 === 0 ? hillMat1 : hillMat2
    );
    hill.scale.set(1.5, 0.65, 1.3);
    hill.position.set(Math.cos(a) * dist, -4, Math.sin(a) * dist);
    scene.add(hill);
  }

  // Soft Drifting Ghibli Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfffef8, roughness: 1 });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(5.5 + Math.random() * 3.5, 10, 8), cloudMat);
      puff.position.set((p - 1) * 5.5, (p === 1 ? 1.8 : 0), (Math.random() - 0.5) * 3);
      puff.scale.set(1.2, 0.72, 1);
      cg.add(puff);
    }
    cg.position.set((Math.random() - 0.5) * 240, 56 + Math.random() * 20, (Math.random() - 0.5) * 240);
    scene.add(cg);
    clouds.push(cg);
  }

  // Decorative Grass Blades & Berry Bushes around the Meadow
  const grassBladeMat = new THREE.MeshStandardMaterial({ color: 0x65b741, side: THREE.DoubleSide, roughness: 0.85 });
  for (let i = 0; i < 95; i++) {
    const r = 10 + Math.random() * 68;
    const a = Math.random() * Math.PI * 2;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35 + Math.random() * 0.7, 4), grassBladeMat);
    tuft.position.set(Math.cos(a) * r, 0.65, Math.sin(a) * r);
    tuft.rotation.y = Math.random() * Math.PI;
    scene.add(tuft);
  }

  const bushPositions = [
    new THREE.Vector3(24, 0, -18),
    new THREE.Vector3(-28, 0, 24),
    new THREE.Vector3(34, 0, 22),
    new THREE.Vector3(-34, 0, -28),
    new THREE.Vector3(14, 0, 38)
  ];
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x2d7a47, roughness: 0.88 });
  bushPositions.forEach((bp) => {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 1), bushMat);
    b.scale.set(1.2, 0.8, 1.1);
    b.position.set(bp.x, 1.8, bp.z);
    scene.add(b);
  });

  // ---------- Central Giant Ancient Camphor Tree & Nest Fork ----------
  const NEST_POS = new THREE.Vector3(3.2, 14.4, 2.2);
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.92 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x3b8c52, roughness: 0.82 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x52b05c, roughness: 0.8 });

  const treeGroup = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.8, 17, 10), barkMat);
  trunk.position.y = 8.5;
  trunk.castShadow = true;
  treeGroup.add(trunk);

  // Main sturdy fork branch holding the bird nest
  const nestBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 7.5, 8), barkMat);
  nestBranch.position.set(2.8, 13.4, 1.8);
  nestBranch.rotation.z = -0.82;
  nestBranch.rotation.x = 0.45;
  treeGroup.add(nestBranch);

  // Secondary spreading boughs
  const branchConfigs = [
    { x: -3.2, y: 15.5, z: -2.0, rz: 0.78, rx: -0.35, len: 8 },
    { x: 1.0, y: 16.5, z: -3.6, rz: -0.3, rx: -0.85, len: 8.5 },
    { x: -2.6, y: 14.8, z: 3.1, rz: 0.72, rx: 0.55, len: 7.5 }
  ];
  branchConfigs.forEach((bc) => {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.95, bc.len, 8), barkMat);
    br.position.set(bc.x, bc.y, bc.z);
    br.rotation.z = bc.rz;
    br.rotation.x = bc.rx;
    treeGroup.add(br);
  });

  // Lush rounded Ghibli tree canopy clusters (high enough so nest view stays open!)
  const canopyClusters = [
    { x: 0, y: 24.5, z: 0, r: 9.2, m: leafMatA },
    { x: -7.5, y: 21.5, z: -3.5, r: 7.4, m: leafMatB },
    { x: 7.2, y: 22.0, z: -4.2, r: 7.2, m: leafMatB },
    { x: -6.2, y: 21.0, z: 6.2, r: 6.8, m: leafMatA },
    { x: 6.5, y: 21.8, z: 6.4, r: 6.6, m: leafMatB },
    { x: 0, y: 29.0, z: 0, r: 6.4, m: leafMatB }
  ];
  canopyClusters.forEach((c) => {
    const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(c.r, 1), c.m);
    foliage.scale.set(1.15, 0.76, 1.12);
    foliage.position.set(c.x, c.y, c.z);
    foliage.castShadow = true;
    treeGroup.add(foliage);
  });
  scene.add(treeGroup);

  // Smaller surrounding forest trees
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.25;
    const dist = 48 + (i % 3) * 14;
    const st = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 10, 7), barkMat);
    tr.position.y = 5;
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(5.5, 1), i % 2 === 0 ? leafMatA : leafMatB);
    crown.position.y = 11.5;
    crown.scale.set(1.1, 0.85, 1.1);
    st.add(tr, crown);
    st.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    scene.add(st);
  }

  // ---------- Buildable 3D Bird Nest at Tree Fork ----------
  const nestGroup = new THREE.Group();
  nestGroup.position.copy(NEST_POS);
  scene.add(nestGroup);

  const nestBaseRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.36, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0x8d6342, roughness: 0.95 })
  );
  nestBaseRing.rotation.x = Math.PI / 2;
  nestBaseRing.visible = false;
  nestGroup.add(nestBaseRing);

  const nestCup = new THREE.Mesh(
    new THREE.SphereGeometry(1.52, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    new THREE.MeshStandardMaterial({ color: 0x7c5334, side: THREE.DoubleSide, roughness: 0.95 })
  );
  nestCup.position.y = 0.25;
  nestCup.visible = false;
  nestGroup.add(nestCup);

  const nestMossLining = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.34, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x74c67a, roughness: 0.92 })
  );
  nestMossLining.rotation.x = Math.PI / 2;
  nestMossLining.position.y = 0.06;
  nestMossLining.visible = false;
  nestGroup.add(nestMossLining);

  const nestSilkRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.12, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
  );
  nestSilkRim.rotation.x = Math.PI / 2;
  nestSilkRim.position.y = 0.28;
  nestSilkRim.visible = false;
  nestGroup.add(nestSilkRim);

  // Soft Warm Golden Homing Beacon above Nest (so player NEVER gets lost!)
  const nestBeacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: warmGlowTex,
      color: 0xfde047,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  nestBeacon.position.set(0, 2.5, 0);
  nestBeacon.scale.set(4.2, 4.2, 1);
  nestGroup.add(nestBeacon);

  // 3 Speckled Pastel Eggs (Phase 2)
  const eggMeshes = [];
  const eggPositions = [
    new THREE.Vector3(-0.46, 0.16, 0.15),
    new THREE.Vector3(0.46, 0.16, 0.15),
    new THREE.Vector3(0, 0.16, -0.44)
  ];
  eggPositions.forEach((ep) => {
    const egg = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.45 })
    );
    egg.scale.set(0.82, 1.16, 0.82);
    egg.position.copy(ep);
    egg.visible = false;
    nestGroup.add(egg);
    eggMeshes.push(egg);
  });

  // White Fecal Sac Mesh (Cute realistic nest hygiene detail!)
  const fecalSacMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x334155, roughness: 0.4 })
  );
  fecalSacMesh.position.set(1.22, 0.34, 0.6);
  fecalSacMesh.visible = false;
  nestGroup.add(fecalSacMesh);

  // 3 Adorable 3D Chicks inside the Nest (grow across 3 visual stages!)
  const chickMeshes = [];
  function buildChickMesh(offsetPos) {
    const g = new THREE.Group();
    g.position.copy(offsetPos);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), bodyMat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), bodyMat);
    head.position.set(0, 0.32, 0.08);

    // Wide-open yellow begging beak!
    const beakTop = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.5 })
    );
    beakTop.position.set(0, 0.44, 0.26);
    beakTop.rotation.x = 0.6;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), new THREE.MeshBasicMaterial({ color: 0x111827 }));
    eyeL.position.set(-0.1, 0.38, 0.24);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;

    const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), bodyMat);
    wingL.scale.set(0.35, 0.7, 1.2);
    wingL.position.set(-0.34, 0.06, 0);
    const wingR = wingL.clone();
    wingR.position.x = 0.34;

    g.add(body, head, beakTop, eyeL, eyeR, wingL, wingR);
    g.visible = false;
    nestGroup.add(g);
    return { group: g, bodyMat, beakTop, wingL, wingR, basePos: offsetPos.clone() };
  }

  eggPositions.forEach((ep) => {
    chickMeshes.push(buildChickMesh(ep.clone().add(new THREE.Vector3(0, 0.14, 0))));
  });

  // ---------- Build Mother Bird Player Model ----------
  let selectedBirdKey = "whiteeye";
  const playerGroup = new THREE.Group();
  let birdHeadPivot = null;
  let birdWingL = null;
  let birdWingR = null;
  let carriedMesh = null;

  function buildPlayerBirdModel(birdKey) {
    while (playerGroup.children.length > 0) {
      playerGroup.remove(playerGroup.children[0]);
    }
    const spec = BIRDS[birdKey];
    const bodyMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.65 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: spec.bellyColor, roughness: 0.75 });
    const headMat = new THREE.MeshStandardMaterial({ color: spec.headColor, roughness: 0.65 });
    const wingMat = new THREE.MeshStandardMaterial({ color: spec.wingColor, roughness: 0.6, side: THREE.DoubleSide });
    const beakMat = new THREE.MeshStandardMaterial({ color: spec.beakColor, roughness: 0.45 });

    // Plump adorable bird body (front faces -Z)
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 16), bodyMat);
    body.scale.set(0.92, 0.84, 1.38);
    playerGroup.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), bellyMat);
    belly.position.set(0, -0.14, -0.05);
    belly.scale.set(0.84, 0.68, 1.2);
    playerGroup.add(belly);

    // Head pivot (enables cute Head-Cocking animation when listening for worms!)
    birdHeadPivot = new THREE.Group();
    birdHeadPivot.position.set(0, 0.28, -0.68);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), headMat);
    birdHeadPivot.add(head);

    if (spec.throatColor) {
      const throat = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10),
        new THREE.MeshStandardMaterial({ color: spec.throatColor, roughness: 0.7 })
      );
      throat.position.set(0, -0.14, -0.18);
      birdHeadPivot.add(throat);
    }

    // Eyes (+ iconic white eye-ring for 綠繡眼!)
    for (let s = -1; s <= 1; s += 2) {
      if (spec.hasEyeRing) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.11, 0.032, 8, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        ring.position.set(s * 0.24, 0.06, -0.24);
        ring.rotation.y = s * 0.6;
        birdHeadPivot.add(ring);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      eye.position.set(s * 0.25, 0.06, -0.25);
      birdHeadPivot.add(eye);
    }

    // Beak
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 8), beakMat);
    beak.rotation.x = -Math.PI / 2;
    beak.position.set(0, -0.02, -0.5);
    birdHeadPivot.add(beak);

    // Carried item slot right in beak!
    carriedMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0x3b0764, roughness: 0.5 })
    );
    carriedMesh.position.set(0, -0.05, -0.74);
    carriedMesh.scale.set(1.5, 0.8, 0.8);
    carriedMesh.visible = false;
    birdHeadPivot.add(carriedMesh);

    playerGroup.add(birdHeadPivot);

    // Articulated Flapping Wings
    function makeWing(side) {
      const p = new THREE.Group();
      p.position.set(side * 0.48, 0.08, -0.05);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.07, 0.72), wingMat);
      blade.position.x = side * 0.76;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.7, 4), wingMat);
      tip.rotation.z = side * -Math.PI / 2;
      tip.scale.set(0.25, 1, 1);
      tip.position.set(side * 1.72, 0, 0.06);
      p.add(blade, tip);
      return p;
    }
    birdWingL = makeWing(-1);
    birdWingR = makeWing(1);
    playerGroup.add(birdWingL, birdWingR);

    // Species-specific Tail!
    if (spec.forkedTail) {
      for (let s = -1; s <= 1; s += 2) {
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.45, 5), wingMat);
        feather.rotation.x = Math.PI / 2;
        feather.rotation.z = s * 0.25;
        feather.position.set(s * 0.22, 0.02, 1.2);
        playerGroup.add(feather);
      }
    } else if (spec.longTail) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 2.65), wingMat);
      tail.position.set(0, 0.02, 1.85);
      const whiteTip = new THREE.Mesh(
        new THREE.BoxGeometry(0.27, 0.07, 0.55),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
      );
      whiteTip.position.set(0, 0.02, 2.95);
      playerGroup.add(tail, whiteTip);
    } else {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.82), wingMat);
      tail.position.set(0, 0.04, 0.92);
      playerGroup.add(tail);
    }
  }

  buildPlayerBirdModel(selectedBirdKey);
  scene.add(playerGroup);

  // ---------- Soaring Hawk (Event Threat) ----------
  const hawkGroup = new THREE.Group();
  const hawkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75 });
  const hawkBody = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.2, 8), hawkMat);
  hawkBody.rotation.x = -Math.PI / 2;
  const hawkWings = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 1.6), hawkMat);
  hawkGroup.add(hawkBody, hawkWings);
  hawkGroup.visible = false;
  scene.add(hawkGroup);

  // Moving dark hawk shadow on the meadow!
  const hawkShadow = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 20),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.35 })
  );
  hawkShadow.rotation.x = -Math.PI / 2;
  hawkShadow.position.y = 0.12;
  hawkShadow.visible = false;
  scene.add(hawkShadow);

  // ---------- Floating Pollen & Optional Sunshower Rain ----------
  const POLLEN_COUNT = 160;
  const pollenPos = new Float32Array(POLLEN_COUNT * 3);
  for (let i = 0; i < POLLEN_COUNT; i++) {
    pollenPos[i * 3] = (Math.random() - 0.5) * 120;
    pollenPos[i * 3 + 1] = 2 + Math.random() * 34;
    pollenPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  const pollenGeo = new THREE.BufferGeometry();
  pollenGeo.setAttribute("position", new THREE.BufferAttribute(pollenPos, 3));
  const pollenPoints = new THREE.Points(
    pollenGeo,
    new THREE.PointsMaterial({
      map: warmGlowTex,
      color: 0xfef9c3,
      size: 0.85,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  scene.add(pollenPoints);

  const RAIN_COUNT = 550;
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  const rainData = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainData.push({
      x: (Math.random() - 0.5) * 80,
      y: Math.random() * 48,
      z: (Math.random() - 0.5) * 80,
      s: 28 + Math.random() * 14
    });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.45 })
  );
  rainLines.visible = false;
  scene.add(rainLines);

  // ---------- Collectibles (Nest Materials & 4 Bug/Food Types with Bird-Sense Visuals!) ----------
  let collectibles = [];
  const waveRingGeo = new THREE.RingGeometry(0.45, 0.72, 24);

  function clearCollectibles() {
    collectibles.forEach((c) => scene.remove(c.group));
    collectibles = [];
  }

  function spawnItem(kind, category) {
    const g = new THREE.Group();
    const pos = new THREE.Vector3();
    let mesh;
    let glowColor = 0xc084fc;
    let rippleRing = null;
    let orbitData = null;

    if (category === "material") {
      const a = Math.random() * Math.PI * 2;
      const r = 13 + Math.random() * 34;
      if (kind === "twig") {
        pos.set(Math.cos(a) * r, 0.35, Math.sin(a) * r);
        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.11, 1.7, 6),
          new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.9 })
        );
        mesh.rotation.z = Math.PI / 2;
        glowColor = 0xfbbf24;
      } else if (kind === "moss") {
        pos.set(Math.cos(a) * r, 0.4, Math.sin(a) * r);
        mesh = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.55, 0),
          new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 })
        );
        mesh.scale.set(1.2, 0.65, 1.1);
        glowColor = 0x34d399;
      } else {
        // Spider silk shimmering between mid branches
        pos.set(Math.cos(a) * (9 + Math.random() * 14), 10 + Math.random() * 9, Math.sin(a) * (9 + Math.random() * 14));
        mesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.48, 0),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, transparent: true, opacity: 0.85 })
        );
        glowColor = 0x93c5fd;
      }
    } else {
      // Food / Bugs
      const a = Math.random() * Math.PI * 2;
      if (kind === "worm") {
        // Underground meadow earthworm with dirt mound + soundwave vibration ring!
        const r = 14 + Math.random() * 36;
        pos.set(Math.cos(a) * r, 0.25, Math.sin(a) * r);
        const mound = new THREE.Mesh(
          new THREE.ConeGeometry(0.75, 0.35, 8),
          new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 1 })
        );
        mound.position.y = -0.1;
        g.add(mound);

        mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, 1.05, 8),
          new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55 })
        );
        mesh.position.y = 0.2;
        glowColor = 0xf472b6;

        // Concentric ground vibration wave (demonstrates bird listening for earthworms!)
        rippleRing = new THREE.Mesh(
          waveRingGeo,
          new THREE.MeshBasicMaterial({
            color: 0x67e8f9,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false
          })
        );
        rippleRing.rotation.x = -Math.PI / 2;
        rippleRing.position.y = 0.08;
        g.add(rippleRing);
      } else if (kind === "caterpillar") {
        // Canopy caterpillar on outer foliage
        const r = 7 + Math.random() * 9;
        pos.set(Math.cos(a) * r, 16.5 + Math.random() * 7.5, Math.sin(a) * r);
        mesh = new THREE.Group();
        const catMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.65 });
        for (let seg = 0; seg < 4; seg++) {
          const s = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), catMat);
          s.position.z = (seg - 1.5) * 0.26;
          mesh.add(s);
        }
        glowColor = 0xbef264;
      } else if (kind === "dragonfly") {
        // Soaring aerial dragonfly with sunlit sparkles!
        const r = 18 + Math.random() * 24;
        pos.set(Math.cos(a) * r, 9 + Math.random() * 14, Math.sin(a) * r);
        mesh = new THREE.Group();
        const dfBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 1.3, 6),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, metalness: 0.5, roughness: 0.25 })
        );
        dfBody.rotation.x = Math.PI / 2;
        const dfWing = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.03, 0.34),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.8 })
        );
        mesh.add(dfBody, dfWing);
        glowColor = 0x38bdf8;
        orbitData = { centerA: a, radius: r, baseY: pos.y, speed: 0.36 + Math.random() * 0.24 };
      } else {
        // Wild berries on bushes
        const bp = bushPositions[Math.floor(Math.random() * bushPositions.length)];
        pos.set(bp.x + (Math.random() - 0.5) * 3.5, 2.8 + Math.random() * 1.4, bp.z + (Math.random() - 0.5) * 3.5);
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0x9333ea, emissive: 0x3b0764, roughness: 0.3 })
        );
        glowColor = 0xd8b4fe;
      }
    }

    g.add(mesh);

    // UV Tetrachromatic Bird-Sight Halo Sprite (faint naturally, bright in UV Bird Vision!)
    const uvHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: uvGlowTex,
        color: glowColor,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    uvHalo.scale.set(2.4, 2.4, 1);
    g.add(uvHalo);

    g.position.copy(pos);
    scene.add(g);

    collectibles.push({
      kind,
      category,
      group: g,
      mesh,
      uvHalo,
      rippleRing,
      orbitData,
      pos,
      phase: Math.random() * Math.PI * 2,
      peeked: true
    });
  }

  function populateMaterials() {
    clearCollectibles();
    for (let i = 0; i < 6; i++) spawnItem("twig", "material");
    for (let i = 0; i < 6; i++) spawnItem("moss", "material");
    for (let i = 0; i < 5; i++) spawnItem("silk", "material");
  }

  function populateFood() {
    clearCollectibles();
    for (let i = 0; i < 6; i++) spawnItem("worm", "food");
    for (let i = 0; i < 6; i++) spawnItem("caterpillar", "food");
    for (let i = 0; i < 5; i++) spawnItem("dragonfly", "food");
    for (let i = 0; i < 5; i++) spawnItem("berry", "food");
  }

  // ---------- Game State ----------
  let isPlaying = false;
  let phase = 1; // 1=build, 2=incubate, 3=raise chicks, 4=fledging finale / free fly
  let elapsed = 0;
  let uvMode = false;
  let autoUvGround = false;
  let isPerchedAtNest = false;
  let isShelteringRain = false;
  let autoHoming = false;
  let stamina = 100;

  let carriedItems = []; // [{ category, kind }]
  let nestMats = { twig: 0, moss: 0, silk: 0 };
  let eggWarmth = 0;

  let bugsCaught = 0;
  let cravingsMatched = 0;
  let careHeroics = 0;
  let hasFecalSac = false;
  let sacTimer = 22;

  let chicks = [];
  let fledglings = []; // 3 flying young birds in Phase 4!

  // Events (Hawk & Sunshower Rain)
  let hawkActive = false;
  let hawkAngle = 0;
  let hawkTimer = 0;
  let chicksDucked = false;
  let nextEventTimer = 26;

  let rainActive = false;
  let rainTimer = 0;

  // Player Flight Kinematics
  const player = {
    pos: new THREE.Vector3(0, 18, 22),
    vel: new THREE.Vector3(0, 0, -16),
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 18,
    headCock: 0
  };

  const keys = {};
  let mouseNormX = 0;
  let mouseNormY = 0;
  let mouseActive = false;
  let joyX = 0;
  let joyY = 0;
  let joyActive = false;
  let flapHeld = false;

  const FOOD_KEYS = ["worm", "caterpillar", "dragonfly", "berry"];

  function resetChicks() {
    chicks = [
      {
        name: "老大・大胃王",
        hunger: 72,
        growth: 0,
        craving: null,
        hungerRate: 2.05
      },
      {
        name: "老二・美食家",
        hunger: 78,
        growth: 0,
        craving: FOOD_KEYS[Math.floor(Math.random() * FOOD_KEYS.length)],
        hungerRate: 1.55
      },
      {
        name: "老么・小害羞",
        hunger: 75,
        growth: 0,
        craving: null,
        hungerRate: 1.45,
        chilly: false
      }
    ];
  }

  function updateBeakUI() {
    if (carriedItems.length === 0) {
      beakStatusEl.textContent = "空空如也";
      carriedMesh.visible = false;
      return;
    }
    const labels = carriedItems.map((it) => {
      if (it.category === "sac") return "🧻 便囊";
      return it.category === "material" ? MAT_META[it.kind].label : FOOD_META[it.kind].label;
    });
    beakStatusEl.textContent = labels.join(" + ");
    const first = carriedItems[0];
    const col =
      first.category === "sac"
        ? 0xffffff
        : first.category === "material"
        ? MAT_META[first.kind].color
        : FOOD_META[first.kind].color;
    carriedMesh.material.color.setHex(col);
    carriedMesh.visible = true;
  }

  function updateNestBuildUI() {
    matTwigEl.textContent = `${nestMats.twig}/3`;
    matMossEl.textContent = `${nestMats.moss}/3`;
    matSilkEl.textContent = `${nestMats.silk}/2`;
    const total = nestMats.twig + nestMats.moss + nestMats.silk;
    const pct = Math.round((total / 8) * 100);
    nestProgressPct.textContent = `${pct}%`;

    nestBaseRing.visible = nestMats.twig >= 1;
    nestCup.visible = nestMats.twig >= 2;
    nestMossLining.visible = nestMats.moss >= 1;
    nestSilkRim.visible = nestMats.silk >= 1;

    if (total >= 8 && phase === 1) {
      enterPhase2Incubation();
    }
  }

  function enterPhase2Incubation() {
    phase = 2;
    eggWarmth = 0;
    clearCollectibles();
    panelNestBuild.hidden = true;
    panelIncubate.hidden = false;
    phaseStepEl.textContent = "階段 2/4";
    phaseTitleEl.textContent = "孵蛋破殼";
    eggMeshes.forEach((e) => (e.visible = true));
    sfxCelebration();
    showCallout("🪺 溫暖鳥巢完成了！快回巢孵蛋！");
    setStory("🥚", "鳥巢又穩又暖！按 F 降落鳥巢窩在三顆蛋上幫牠們升溫破殼。");
  }

  function enterPhase3Raising() {
    phase = 3;
    panelIncubate.hidden = true;
    panelChicks.hidden = false;
    phaseStepEl.textContent = "階段 3/4";
    phaseTitleEl.textContent = "捕蟲育兒";
    eggMeshes.forEach((e) => (e.visible = false));
    chickMeshes.forEach((cm) => (cm.group.visible = true));
    resetChicks();
    populateFood();
    updateChicksUI();
    sfxEggCrack();
    showCallout("🐣 喀嚓！三隻可愛小雛鳥破殼啦！");
    setStory("🪱", "三隻寶貝吵著要吃飯啦！快飛出去捕蟲（按 Q 開啟鳥眼 UV 找蚯蚓與毛毛蟲），回巢餵大牠們！");
  }

  function spawnFledglings() {
    fledglings.forEach((f) => scene.remove(f.group));
    fledglings = [];
    const spec = BIRDS[selectedBirdKey];

    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const bMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.65 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), bMat);
      body.scale.set(0.9, 0.85, 1.3);
      const wl = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.05, 0.45), bMat);
      wl.position.x = -0.6;
      const wr = wl.clone();
      wr.position.x = 0.6;
      g.add(body, wl, wr);
      g.position.copy(NEST_POS).add(new THREE.Vector3((i - 1) * 1.4, 1.2, 0));
      scene.add(g);
      fledglings.push({ group: g, wl, wr, angle: i * 2.1 });
    }
  }

  function enterPhase4Finale() {
    phase = 4;
    hawkActive = false;
    rainActive = false;
    hawkGroup.visible = false;
    hawkShadow.visible = false;
    rainLines.visible = false;
    eventCard.hidden = true;
    alertOverlay.classList.remove("active");
    weatherBadgeEl.textContent = "🌈 晴空萬里";
    phaseStepEl.textContent = "階段 4/4";
    phaseTitleEl.textContent = "離巢首飛！";

    chickMeshes.forEach((cm) => (cm.group.visible = false));
    spawnFledglings();
    sfxCelebration();
    showCallout("🎉 三隻寶貝長大展翅首飛啦！");
    setStory("🌤", "看著三隻羽翼豐滿的小鳥跟著你繞樹翱翔，育兒任務圓滿成功！");

    const spec = BIRDS[selectedBirdKey];
    const stars = cravingsMatched >= 3 && careHeroics >= 1 ? "★★★★★" : bugsCaught >= 12 ? "★★★★☆" : "★★★★☆";
    pcTitle.textContent =
      stars === "★★★★★" ? `森林五星級金牌${spec.name}媽媽 🏆` : `溫柔守護${spec.name}媽媽 🌿`;
    pcBird.textContent = spec.name;
    pcTime.textContent = formatTime(elapsed);
    pcBugs.textContent = `${bugsCaught} 份`;
    pcCravings.textContent = `${cravingsMatched} 次`;
    pcCare.textContent = `${careHeroics} 次`;
    pcStars.textContent = stars;
    pcNotes.textContent = `老大「大胃王」第一個躍出鳥巢喊著還要吃；老二「美食家」對你挑的蟲子讚不絕口（滿足 ${cravingsMatched} 次指定餐點）；老么「小害羞」緊緊跟在你翅膀旁邊飛得好穩！`;

    setTimeout(() => {
      if (phase === 4) finaleOverlay.hidden = false;
    }, 2400);
  }

  function updateChicksUI() {
    const spec = BIRDS[selectedBirdKey];
    let allGrown = true;
    chicks.forEach((c, idx) => {
      const row = chicksListEl.querySelector(`.chick-row[data-chick="${idx}"]`);
      const hungerBar = document.getElementById(`chick-hunger-${idx}`);
      const growthBar = document.getElementById(`chick-growth-${idx}`);
      const stageTag = document.getElementById(`chick-stage-${idx}`);
      const noteEl = document.getElementById(`chick-note-${idx}`);

      hungerBar.style.width = `${Math.max(0, Math.min(100, c.hunger))}%`;
      growthBar.style.width = `${Math.max(0, Math.min(100, c.growth))}%`;

      // 3 visual feather growth stages!
      const cm = chickMeshes[idx];
      if (c.growth >= 100) {
        stageTag.textContent = "羽翼豐滿 ✨";
        cm.bodyMat.color.setHex(spec.bodyColor);
        cm.group.scale.setScalar(1.32);
      } else if (c.growth >= 45) {
        stageTag.textContent = "絨毛毛球";
        cm.bodyMat.color.setHex(0xfde68a);
        cm.group.scale.setScalar(1.12);
        allGrown = false;
      } else {
        stageTag.textContent = "粉紅雛鳥";
        cm.bodyMat.color.setHex(0xfbcfe8);
        cm.group.scale.setScalar(0.92);
        allGrown = false;
      }

      row.classList.toggle("hungry", c.hunger < 32);
      row.classList.toggle("grown", c.growth >= 100);

      if (c.growth >= 100) {
        noteEl.textContent = "準備好離巢首飛囉！";
      } else if (rainActive && !isShelteringRain) {
        noteEl.textContent = "🌧 有點淋濕發抖…快回來遮雨！";
      } else if (c.hunger < 28) {
        noteEl.textContent = "啾啾啾！！肚子好餓！";
      } else if (c.craving) {
        noteEl.textContent = `想吃：${FOOD_META[c.craving].label}（1.5x 成長）`;
      } else {
        noteEl.textContent = idx === 2 ? "小小聲撒嬌中～" : "精神飽滿張嘴中！";
      }
    });

    nestCleanBadge.textContent = hasFecalSac ? "需清理 🧻" : "整潔 ✨";
    nestCleanBadge.classList.toggle("dirty", hasFecalSac);
    cleanHintEl.hidden = !hasFecalSac;

    if (phase === 3 && allGrown) {
      enterPhase4Finale();
    }
  }

  function feedChick(index) {
    if (phase !== 3) return;
    const dist = player.pos.distanceTo(NEST_POS);
    if (dist > 7.5 && !isPerchedAtNest) {
      showCallout("先飛回鳥巢旁（或按 F）才能餵雛鳥喔！");
      return;
    }
    const foodIdx = carriedItems.findIndex((it) => it.category === "food");
    if (foodIdx === -1) {
      showCallout("鳥喙裡沒有蟲子，快出去捕蟲吧！");
      return;
    }

    const item = carriedItems.splice(foodIdx, 1)[0];
    const meta = FOOD_META[item.kind];
    const target = chicks[index];
    const matched = target.craving === item.kind;
    const growthGain = matched ? Math.round(meta.growth * 1.55) : meta.growth;

    target.hunger = Math.min(100, target.hunger + meta.nutrition);
    target.growth = Math.min(100, target.growth + growthGain);

    if (matched) {
      cravingsMatched++;
      target.craving = FOOD_KEYS[Math.floor(Math.random() * FOOD_KEYS.length)];
      showCallout(`💖 餵對愛吃的 ${meta.label}！${target.name}成長 +${growthGain}%！`);
    } else {
      showCallout(`🐣 餵了 ${meta.label} 給${target.name}！`);
    }

    sfxChirp(true);
    updateBeakUI();
    updateChicksUI();
  }

  function handlePrimaryAction() {
    if (!isPlaying) return;
    const spec = BIRDS[selectedBirdKey];
    const distToNest = player.pos.distanceTo(NEST_POS);

    // 1. Toss carried fecal sac when away from nest
    const sacIdx = carriedItems.findIndex((it) => it.category === "sac");
    if (sacIdx !== -1 && distToNest > 11) {
      carriedItems.splice(sacIdx, 1);
      careHeroics++;
      sfxPopCatch();
      showCallout("✨ 丟掉便囊，鳥巢亮晶晶！");
      updateBeakUI();
      return;
    }

    // 2. Near Nest Interactions (Deposit materials / Clean sac / Auto-feed chick)
    if (distToNest < 7.5 || isPerchedAtNest) {
      if (phase === 1 && carriedItems.length > 0) {
        let deposited = 0;
        const remaining = [];
        carriedItems.forEach((it) => {
          if (it.category === "material") {
            const cap = it.kind === "silk" ? 2 : 3;
            if (nestMats[it.kind] < cap) {
              nestMats[it.kind]++;
              deposited++;
            }
          } else {
            remaining.push(it);
          }
        });
        carriedItems = remaining;
        if (deposited > 0) {
          sfxPopCatch();
          showCallout(`🪺 築巢放入 ${deposited} 份材料！`);
          updateBeakUI();
          updateNestBuildUI();
          return;
        }
      }

      if (phase === 3) {
        // Pick up fecal sac if beak has room and no food
        if (hasFecalSac && carriedItems.length < spec.carryMax && !carriedItems.some((i) => i.category === "food")) {
          hasFecalSac = false;
          fecalSacMesh.visible = false;
          carriedItems.push({ category: "sac", kind: "sac" });
          sfxPopCatch();
          showCallout("🧻 叼起白色便囊！飛離大樹按 E 丟掉");
          updateBeakUI();
          updateChicksUI();
          return;
        }

        // Auto-pick best chick to feed (prefer matching craving, otherwise hungriest not-yet-grown)
        if (carriedItems.some((it) => it.category === "food")) {
          const carriedKinds = carriedItems.map((i) => i.kind);
          let bestIdx = chicks.findIndex((c) => c.growth < 100 && c.craving && carriedKinds.includes(c.craving));
          if (bestIdx === -1) {
            let lowest = 999;
            chicks.forEach((c, i) => {
              const scoreVal = c.growth >= 100 ? 500 + c.hunger : c.hunger;
              if (scoreVal < lowest) {
                lowest = scoreVal;
                bestIdx = i;
              }
            });
          }
          feedChick(bestIdx >= 0 ? bestIdx : 0);
          return;
        }
      }
    }

    // 3. Catch nearby Bug or Collect Material!
    if (carriedItems.length >= spec.carryMax) {
      showCallout(`鳥喙已滿（最多 ${spec.carryMax} 份）！快按 F 回巢！`);
      return;
    }

    let nearest = null;
    let bestDist = 4.6 * spec.catchBonus;
    collectibles.forEach((c) => {
      const d = c.pos.distanceTo(player.pos);
      if (d < bestDist) {
        bestDist = d;
        nearest = c;
      }
    });

    if (nearest) {
      const idx = collectibles.indexOf(nearest);
      scene.remove(nearest.group);
      collectibles.splice(idx, 1);
      carriedItems.push({ category: nearest.category, kind: nearest.kind });
      sfxPopCatch();

      if (nearest.category === "material") {
        showCallout(`叼起 ${MAT_META[nearest.kind].label}！飛回老樟樹築巢`);
        setTimeout(() => {
          if (phase === 1) spawnItem(nearest.kind, "material");
        }, 5000);
      } else {
        bugsCaught++;
        const popMsg =
          nearest.kind === "worm"
            ? "啵！成功從土裡拉出肥美 🪱 蚯蚓！"
            : `抓到 ${FOOD_META[nearest.kind].label}！快回巢餵小寶貝`;
        showCallout(popMsg);
        setTimeout(() => {
          if (phase === 3) spawnItem(nearest.kind, "food");
        }, 4500);
      }
      updateBeakUI();
    } else {
      sfxChirp(false);
      showCallout("附近沒有蟲或材料，按 Q 開鳥眼視覺找找看！");
    }
  }

  function toggleUvMode() {
    uvMode = !uvMode;
    btnUv.classList.toggle("active", uvMode);
    uvOverlay.classList.toggle("active", uvMode);
    uvStateLabel.textContent = uvMode ? "四色 UV 視野 ✨" : "自然視野";
    sfxUvToggle(uvMode);
    if (uvMode) {
      setStory("👁", BIRDS[selectedBirdKey].senseNote);
    }
  }

  function triggerHomeOrShelter() {
    if (!isPlaying) return;
    const dist = player.pos.distanceTo(NEST_POS);
    if (dist < 6.5) {
      isPerchedAtNest = !isPerchedAtNest;
      isShelteringRain = isPerchedAtNest && rainActive;
      if (isShelteringRain) {
        careHeroics++;
        showCallout("☂️ 張開翅膀為三隻寶貝遮雨保暖！");
      } else if (isPerchedAtNest) {
        showCallout("🪺 停棲在鳥巢邊");
      } else {
        showCallout("🪶 展翅離開鳥巢");
      }
      autoHoming = false;
    } else {
      autoHoming = true;
      isPerchedAtNest = false;
      showCallout("🧭 自動滑翔返回老樟樹鳥巢...");
    }
  }

  function triggerWarningCall() {
    if (!isPlaying) return;
    sfxWarnCall();
    if (hawkActive) {
      chicksDucked = true;
      const spec = BIRDS[selectedBirdKey];
      const dHawk = player.pos.distanceTo(hawkGroup.position);
      if (dHawk < spec.scareRadius) {
        hawkActive = false;
        hawkGroup.visible = false;
        hawkShadow.visible = false;
        eventCard.hidden = true;
        alertOverlay.classList.remove("active");
        careHeroics++;
        showCallout("🦅 威嚇成功！把老鷹趕出領空啦！");
        setStory("✨", "勇敢的鳥媽媽把老鷹趕走了，三隻小寶貝安心探出頭來！");
      } else {
        careHeroics++;
        showCallout("📢 警戒鳴叫！三隻雛鳥乖乖縮頭安靜了！");
      }
    } else {
      sfxChirp(true);
      showCallout("🎵 親切呼喚小寶貝們！");
    }
  }

  function startDynamicEvent() {
    if (phase !== 3 || hawkActive || rainActive) return;
    if (Math.random() < 0.52) {
      // Hawk Patrol Event
      hawkActive = true;
      hawkTimer = 15;
      hawkAngle = 0;
      chicksDucked = false;
      hawkGroup.visible = true;
      hawkShadow.visible = true;
      eventCard.hidden = false;
      eventCard.classList.remove("rain");
      eventTitleEl.textContent = "🦅 老鷹陰影掠過草地！";
      eventDescEl.textContent = "按 R 發出警戒叫聲讓雛鳥縮頭，或飛近老鷹威嚇驅趕！";
      alertOverlay.classList.add("active");
      sfxHawkCry();
      setStory("🦅", "小心！老鷹在樹梢上空盤旋，快按 R 警告雛鳥躲好，或勇敢飛近趕走牠！");
    } else {
      // Gentle Ghibli Sunshower Event
      rainActive = true;
      rainTimer = 16;
      rainLines.visible = true;
      weatherBadgeEl.textContent = "🌦 午後太陽雨";
      eventCard.hidden = false;
      eventCard.classList.add("rain");
      eventTitleEl.textContent = "🌦 午後太陽雨降臨！";
      eventDescEl.textContent = "按 F 飛回鳥巢張開翅膀幫三隻小毛球遮雨保暖吧！";
      setStory("🌦", "飄起細細的太陽雨啦！回巢按 F 張開翅膀幫三隻雛鳥遮雨取暖。");
    }
  }

  function startGame() {
    ensureAudio();
    startAmbience();
    buildPlayerBirdModel(selectedBirdKey);

    isPlaying = true;
    phase = 1;
    elapsed = 0;
    uvMode = false;
    autoUvGround = false;
    isPerchedAtNest = false;
    isShelteringRain = false;
    autoHoming = false;
    stamina = 100;

    carriedItems = [];
    nestMats = { twig: 0, moss: 0, silk: 0 };
    eggWarmth = 0;
    bugsCaught = 0;
    cravingsMatched = 0;
    careHeroics = 0;
    hasFecalSac = false;
    sacTimer = 20;
    hawkActive = false;
    rainActive = false;
    nextEventTimer = 22;

    hawkGroup.visible = false;
    hawkShadow.visible = false;
    rainLines.visible = false;
    fecalSacMesh.visible = false;
    eventCard.hidden = true;
    alertOverlay.classList.remove("active");
    uvOverlay.classList.remove("active");
    btnUv.classList.remove("active");
    uvStateLabel.textContent = "自然視野";

    eggMeshes.forEach((e) => (e.visible = false));
    chickMeshes.forEach((cm) => (cm.group.visible = false));
    fledglings.forEach((f) => scene.remove(f.group));
    fledglings = [];

    player.pos.set(0, 18, 22);
    player.yaw = 0;
    player.pitch = 0;
    player.roll = 0;
    player.speed = BIRDS[selectedBirdKey].speed;

    panelNestBuild.hidden = false;
    panelIncubate.hidden = true;
    panelChicks.hidden = true;
    phaseStepEl.textContent = "階段 1/4";
    phaseTitleEl.textContent = "採集築巢";
    weatherBadgeEl.textContent = "☀️ 晴朗微風";

    populateMaterials();
    updateBeakUI();
    updateNestBuildUI();

    startOverlay.hidden = true;
    finaleOverlay.hidden = true;
    senseDescEl.textContent = BIRDS[selectedBirdKey].senseNote;
    setStory("🌿", `你扮演「${BIRDS[selectedBirdKey].name}媽媽」！先收集樹枝、苔蘚與蛛絲回老樟樹築巢（按 Q 可開啟鳥眼 UV 視覺）。`);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // ---------- Main Simulation & Bird-Sense Render Loop ----------
  let lastTime = performance.now();
  const forwardVec = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();

  function animate(now) {
    requestAnimationFrame(animate);
    let rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Drift Ghibli clouds & floating golden pollen
    clouds.forEach((c, idx) => {
      c.position.x += rawDt * (0.9 + (idx % 3) * 0.35);
      if (c.position.x > 130) c.position.x = -130;
    });
    pollenPoints.rotation.y += rawDt * 0.025;

    if (!isPlaying) {
      const a = now * 0.00024;
      camera.position.set(Math.cos(a) * 34, 21 + Math.sin(a * 2) * 2.2, Math.sin(a) * 34);
      camera.lookAt(NEST_POS);
      playerGroup.position.set(Math.cos(now * 0.0014) * 10, 19 + Math.sin(now * 0.003) * 1.4, Math.sin(now * 0.0014) * 10);
      playerGroup.rotation.y = -now * 0.0014;
      if (birdWingL && birdWingR) {
        const fl = Math.sin(now * 0.015) * 0.65;
        birdWingL.rotation.z = fl;
        birdWingR.rotation.z = -fl;
      }
      renderer.render(scene, camera);
      return;
    }

    // Check Bird High-FPS Dynamic Focus Slow-Motion when swooping near an aerial dragonfly!
    let aerialFocus = false;
    if (phase === 3 && !isPerchedAtNest && carriedItems.length < BIRDS[selectedBirdKey].carryMax) {
      for (let i = 0; i < collectibles.length; i++) {
        if (collectibles[i].kind === "dragonfly" && collectibles[i].pos.distanceTo(player.pos) < 7.2) {
          aerialFocus = true;
          break;
        }
      }
    }
    focusBadge.hidden = !aerialFocus;
    const dt = aerialFocus ? rawDt * 0.58 : rawDt;
    elapsed += rawDt;

    const spec = BIRDS[selectedBirdKey];

    // Gentle daylight progression + UV / Rain sky blend
    const dayCycle = Math.min(1, elapsed / 320);
    const targetSky = skyDayColor.clone().lerp(skySunsetColor, dayCycle * 0.65);
    if (rainActive) targetSky.lerp(skyRainColor, 0.55);
    if (uvMode) targetSky.lerp(skyUvColor, 0.62);
    scene.background.lerp(targetSky, Math.min(1, rawDt * 3.5));
    scene.fog.color.copy(scene.background);

    // Auto ground-listening UV assist when flying very low over the grass!
    const nearGround = player.pos.y < 3.6 && !isPerchedAtNest;
    autoUvGround = nearGround;
    const effectiveUv = uvMode || autoUvGround;
    updateAmbience(rainActive, effectiveUv && player.pos.y < 7);

    // ---------- Player Flight / Auto-Homing / Nest Perch ----------
    const distToNest = player.pos.distanceTo(NEST_POS);
    nestDistEl.textContent = `${Math.round(distToNest)}m`;
    nestBeacon.scale.setScalar(Math.min(7.5, 2.6 + distToNest * 0.08));

    let turnInput = 0;
    let pitchInput = 0;
    if (keys["KeyA"] || keys["ArrowLeft"]) turnInput += 1;
    if (keys["KeyD"] || keys["ArrowRight"]) turnInput -= 1;
    if (keys["KeyW"] || keys["ArrowUp"]) pitchInput += 1;
    if (keys["KeyS"] || keys["ArrowDown"]) pitchInput -= 1;

    if (joyActive) {
      turnInput -= joyX * 1.1;
      pitchInput -= joyY * 1.0;
    } else if (mouseActive && turnInput === 0 && pitchInput === 0) {
      const mx = Math.abs(mouseNormX) < 0.09 ? 0 : mouseNormX;
      const my = Math.abs(mouseNormY) < 0.09 ? 0 : mouseNormY;
      turnInput -= mx * 1.05;
      pitchInput -= my * 0.9;
    }

    const flapping = (keys["Space"] || flapHeld) && stamina > 3;

    // Break out of nest perch if player deliberately flaps or presses movement keys
    if (isPerchedAtNest && (flapping || keys["KeyW"] || keys["KeyA"] || keys["KeyD"])) {
      isPerchedAtNest = false;
      isShelteringRain = false;
    }

    if (isPerchedAtNest) {
      player.pos.lerp(NEST_POS.clone().add(new THREE.Vector3(0, 0.72, 0.65)), Math.min(1, dt * 6));
      player.roll *= 0.85;
      player.pitch *= 0.85;
      stamina = Math.min(100, stamina + dt * 28);
      altitudePill.textContent = isShelteringRain ? "☂️ 鳥巢中・張翅遮雨" : "🪺 停棲鳥巢中";

      // Phase 2: Warm the 3 eggs while perched in the nest!
      if (phase === 2) {
        eggWarmth = Math.min(100, eggWarmth + dt * 11.5);
        eggPctEl.textContent = `${Math.round(eggWarmth)}%`;
        eggBarEl.style.width = `${eggWarmth}%`;
        eggMeshes.forEach((em, idx) => {
          em.rotation.z = Math.sin(now * 0.015 + idx) * (eggWarmth > 70 ? 0.18 : 0.04);
        });
        if (eggWarmth >= 100) {
          enterPhase3Raising();
        }
      }
    } else if (autoHoming) {
      const toNest = tmpVec.copy(NEST_POS).add(new THREE.Vector3(0, 1.4, 1.8)).sub(player.pos);
      const d = toNest.length();
      if (d < 2.2) {
        autoHoming = false;
        isPerchedAtNest = true;
        isShelteringRain = rainActive;
        if (isShelteringRain) careHeroics++;
      } else {
        toNest.normalize();
        player.pos.addScaledVector(toNest, dt * 28);
        player.yaw = Math.atan2(-toNest.x, -toNest.z);
        player.pitch = Math.asin(Math.max(-0.8, Math.min(0.8, toNest.y)));
      }
      altitudePill.textContent = "🧭 自動返巢滑翔中";
    } else {
      if (flapping) {
        stamina = Math.max(0, stamina - dt * 24);
        if (Math.random() < dt * 4.5) sfxFlap();
      } else {
        stamina = Math.min(100, stamina + dt * 14);
      }

      const targetSpd = nearGround ? spec.speed * 0.58 : flapping ? spec.boostSpeed : spec.speed;
      player.speed += (targetSpd - player.speed) * Math.min(1, dt * 6);

      player.yaw += turnInput * 2.25 * dt;
      player.pitch = Math.max(-0.85, Math.min(0.85, player.pitch + pitchInput * 1.85 * dt));
      if (Math.abs(pitchInput) < 0.05) player.pitch *= Math.pow(0.42, dt);
      player.roll += (turnInput * 0.58 - player.roll) * Math.min(1, dt * 7);

      forwardVec.set(
        -Math.sin(player.yaw) * Math.cos(player.pitch),
        Math.sin(player.pitch),
        -Math.cos(player.yaw) * Math.cos(player.pitch)
      ).normalize();

      player.vel.copy(forwardVec).multiplyScalar(player.speed);
      player.pos.addScaledVector(player.vel, dt);

      // Gentle circular meadow boundary
      const rFromCenter = Math.hypot(player.pos.x, player.pos.z);
      if (rFromCenter > WORLD_RADIUS) {
        player.pos.x = (player.pos.x / rFromCenter) * WORLD_RADIUS;
        player.pos.z = (player.pos.z / rFromCenter) * WORLD_RADIUS;
        player.yaw = Math.atan2(-player.pos.x, -player.pos.z) + Math.PI;
      }
      if (player.pos.y < 1.15) {
        player.pos.y = 1.15;
        player.pitch = Math.max(0, player.pitch);
      } else if (player.pos.y > 42) {
        player.pos.y = 42;
        player.pitch = Math.min(0, player.pitch);
      }

      altitudePill.textContent = nearGround
        ? `🪱 草叢低飛 ${player.pos.y.toFixed(1)}m · 歪頭聽聲`
        : `高度 ${Math.round(player.pos.y)}m · ${flapping ? "拍翅加速" : "優雅滑翔"}`;
    }

    staminaFill.style.width = `${stamina}%`;

    // Update Mother Bird Mesh, Wing Animation & Cute Ground Head-Cocking!
    playerGroup.position.copy(player.pos);
    playerGroup.rotation.set(player.pitch, player.yaw, player.roll, "YXZ");

    if (birdWingL && birdWingR) {
      if (isShelteringRain) {
        // Spread wings wide to shelter chicks from rain!
        birdWingL.rotation.z = -0.22;
        birdWingR.rotation.z = 0.22;
      } else if (isPerchedAtNest) {
        birdWingL.rotation.z = -0.95;
        birdWingR.rotation.z = 0.95;
      } else {
        const wingAmp = flapping ? 0.85 : 0.22;
        const wingSpd = flapping ? 0.032 : 0.01;
        const flap = Math.sin(now * wingSpd) * wingAmp;
        birdWingL.rotation.z = flap;
        birdWingR.rotation.z = -flap;
      }
    }

    if (birdHeadPivot) {
      const targetCock = nearGround ? Math.sin(now * 0.004) * 0.48 : 0;
      player.headCock += (targetCock - player.headCock) * Math.min(1, dt * 8);
      birdHeadPivot.rotation.z = player.headCock;
    }

    // ---------- Animate Collectibles & Bird UV Sense Halos / Earthworm Soundwaves! ----------
    collectibles.forEach((c) => {
      if (c.orbitData) {
        const ang = c.orbitData.centerA + now * 0.0005 * c.orbitData.speed;
        c.pos.set(
          Math.cos(ang) * c.orbitData.radius,
          c.orbitData.baseY + Math.sin(now * 0.003 + c.phase) * 2.2,
          Math.sin(ang) * c.orbitData.radius
        );
        c.group.position.copy(c.pos);
        c.mesh.rotation.y = -ang;
      } else if (c.kind === "worm") {
        // Earthworm peeks in and out of its soil mound!
        const peek = Math.sin(now * 0.0028 + c.phase);
        c.mesh.position.y = peek > -0.2 ? 0.25 + Math.max(0, peek) * 0.35 : -0.15;
        // Expanding concentric ground-vibration ripple visible in Bird UV / low grass flight!
        if (c.rippleRing) {
          const wave = ((now * 0.0014 + c.phase) % 1);
          const s = 0.7 + wave * 3.8;
          c.rippleRing.scale.set(s, s, 1);
          c.rippleRing.material.opacity = effectiveUv ? (1 - wave) * 0.82 : (1 - wave) * 0.22;
        }
      } else {
        c.mesh.position.y = Math.sin(now * 0.003 + c.phase) * 0.14;
      }

      // UV Tetrachromatic Glow scaling (dramatically brightens when Bird UV Sight is active!)
      const d = c.pos.distanceTo(player.pos);
      const inUvRange = d < spec.uvRadius;
      const isWhiteEyeBonus = selectedBirdKey === "whiteeye" && (c.kind === "caterpillar" || c.kind === "berry");
      const isSwallowBonus = selectedBirdKey === "swallow" && c.kind === "dragonfly";
      const uvBoost = effectiveUv && inUvRange ? (isWhiteEyeBonus || isSwallowBonus ? 1.0 : 0.85) : 0.2;
      c.uvHalo.material.opacity = uvBoost;
      const haloSz = effectiveUv && inUvRange ? 3.8 + Math.sin(now * 0.008 + c.phase) * 0.45 : 1.7;
      c.uvHalo.scale.set(haloSz, haloSz, 1);
    });

    // ---------- Phase 3: Chicks Life, Fecal Sac, Hawk & Rain Events ----------
    if (phase === 3) {
      let uiDirty = false;
      chicks.forEach((c, idx) => {
        if (c.growth < 100) {
          const rainPenalty = rainActive && !isShelteringRain ? 1.55 : 1.0;
          c.hunger = Math.max(0, c.hunger - dt * c.hungerRate * rainPenalty);
          // Passive slow growth when well-fed & warm!
          if (c.hunger > 35 && (!rainActive || isShelteringRain)) {
            c.growth = Math.min(100, c.growth + dt * 0.55);
          }
          uiDirty = true;
        }
        // Animate bobbing begging chicks inside nest (or ducking when hawk arrives!)
        const cm = chickMeshes[idx];
        const duckOffset = hawkActive && chicksDucked ? -0.26 : 0;
        const bob = c.hunger < 45 && !chicksDucked ? Math.abs(Math.sin(now * 0.015 + idx)) * 0.2 : Math.sin(now * 0.006 + idx) * 0.05;
        cm.group.position.y = cm.basePos.y + bob + duckOffset;
        cm.wingL.rotation.z = Math.sin(now * 0.018 + idx) * 0.5;
        cm.wingR.rotation.z = -Math.sin(now * 0.018 + idx) * 0.5;
      });

      if (uiDirty && Math.floor(now / 220) !== Math.floor((now - rawDt * 1000) / 220)) {
        updateChicksUI();
      }

      // Periodic white fecal sac appearance
      if (!hasFecalSac) {
        sacTimer -= rawDt;
        if (sacTimer <= 0) {
          hasFecalSac = true;
          fecalSacMesh.visible = true;
          sacTimer = 28 + Math.random() * 14;
          updateChicksUI();
        }
      }

      // Dynamic Events timer
      if (!hawkActive && !rainActive) {
        nextEventTimer -= rawDt;
        if (nextEventTimer <= 0) {
          nextEventTimer = 26 + Math.random() * 16;
          startDynamicEvent();
        }
      }

      if (hawkActive) {
        hawkTimer -= rawDt;
        hawkAngle += rawDt * 0.62;
        const hx = Math.cos(hawkAngle) * 28;
        const hz = Math.sin(hawkAngle) * 28;
        hawkGroup.position.set(hx, 30, hz);
        hawkGroup.rotation.y = -hawkAngle;
        hawkShadow.position.set(hx * 0.85, 0.14, hz * 0.85);

        // Auto-scare hawk if brave mother bird flies right near it!
        if (player.pos.distanceTo(hawkGroup.position) < spec.scareRadius * 0.55) {
          triggerWarningCall();
        } else if (hawkTimer <= 0) {
          hawkActive = false;
          hawkGroup.visible = false;
          hawkShadow.visible = false;
          eventCard.hidden = true;
          alertOverlay.classList.remove("active");
          setStory("☀️", "老鷹飛遠了，森林又恢復平靜！");
        }
      }

      if (rainActive) {
        rainTimer -= rawDt;
        for (let i = 0; i < RAIN_COUNT; i++) {
          const r = rainData[i];
          r.y -= r.s * rawDt;
          if (r.y < 0) r.y = 48;
          const idx = i * 6;
          rainPos[idx] = player.pos.x + r.x;
          rainPos[idx + 1] = r.y;
          rainPos[idx + 2] = player.pos.z + r.z;
          rainPos[idx + 3] = player.pos.x + r.x + 0.2;
          rainPos[idx + 4] = r.y + 1.3;
          rainPos[idx + 5] = player.pos.z + r.z;
        }
        rainGeo.attributes.position.needsUpdate = true;

        if (rainTimer <= 0) {
          rainActive = false;
          isShelteringRain = false;
          rainLines.visible = false;
          eventCard.hidden = true;
          weatherBadgeEl.textContent = "🌈 雨過天晴";
          setStory("🌈", "太陽出來了！草地濕潤潤的，蚯蚓都探出頭來囉！");
        }
      }
    }

    // ---------- Phase 4: Joyful Flying Fledglings Circling Around Mother Bird ----------
    if (phase === 4) {
      fledglings.forEach((f, idx) => {
        f.angle += rawDt * 1.15;
        const r = 6 + idx * 2.2;
        const targetPos = new THREE.Vector3(
          player.pos.x + Math.cos(f.angle) * r,
          Math.max(4, player.pos.y + Math.sin(f.angle * 2) * 1.5),
          player.pos.z + Math.sin(f.angle) * r
        );
        f.group.position.lerp(targetPos, Math.min(1, rawDt * 4));
        f.group.lookAt(player.pos);
        const fl = Math.sin(now * 0.025 + idx) * 0.7;
        f.wl.rotation.z = fl;
        f.wr.rotation.z = -fl;
      });
    }

    // ---------- Dynamic Camera (Wide 3rd-Person Flight / Nest Close-up / Grass Macro) ----------
    if (isPerchedAtNest) {
      // Cozy Close-up Nest View!
      const nestCam = NEST_POS.clone().add(new THREE.Vector3(3.4, 2.3, 4.4));
      camera.position.lerp(nestCam, Math.min(1, rawDt * 5.5));
      camera.lookAt(NEST_POS.clone().add(new THREE.Vector3(0, 0.35, 0)));
    } else if (nearGround) {
      // Cozy Grass Macro Angle so player sees worms & soil ripples up close!
      const back = tmpVec.copy(forwardVec).multiplyScalar(-6.8);
      const desired = player.pos.clone().add(back);
      desired.y = Math.max(1.8, player.pos.y + 1.85);
      camera.position.lerp(desired, Math.min(1, rawDt * 7));
      camera.lookAt(player.pos.clone().addScaledVector(forwardVec, 5));
    } else {
      // Wide Panoramic 3rd-Person Flight Camera!
      const backDist = flapping ? 15.8 : 13.5;
      const back = tmpVec.copy(forwardVec).multiplyScalar(-backDist);
      back.y += 4.2;
      const desired = player.pos.clone().add(back);
      desired.y = Math.max(2.5, desired.y);
      camera.position.lerp(desired, Math.min(1, rawDt * 7.5));
      camera.lookAt(player.pos.clone().addScaledVector(forwardVec, 8));
    }

    // Update contextual button labels
    actionLabel.textContent =
      distToNest < 7.5 || isPerchedAtNest
        ? phase === 1
          ? "放入材料"
          : hasFecalSac && !carriedItems.some((i) => i.category === "food")
          ? "清理便囊"
          : "餵食雛鳥"
        : "啄取 / 捕蟲";

    homeLabel.textContent = distToNest < 6.5 ? (rainActive ? "張翅遮雨" : isPerchedAtNest ? "起飛離巢" : "停棲鳥巢") : "滑翔回巢";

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
    if (e.code === "KeyQ" && !e.repeat && isPlaying) toggleUvMode();
    if (e.code === "KeyE" && !e.repeat && isPlaying) handlePrimaryAction();
    if (e.code === "KeyF" && !e.repeat && isPlaying) triggerHomeOrShelter();
    if (e.code === "KeyR" && !e.repeat && isPlaying) triggerWarningCall();
    if (e.code === "Digit1" && !e.repeat && phase === 3) feedChick(0);
    if (e.code === "Digit2" && !e.repeat && phase === 3) feedChick(1);
    if (e.code === "Digit3" && !e.repeat && phase === 3) feedChick(2);
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  btnMute.addEventListener("click", () => {
    isMuted = !isMuted;
    btnMute.setAttribute("aria-pressed", String(isMuted));
    muteLabel.textContent = isMuted ? "🔇 已靜音" : "🔊 自然音效";
    updateAmbience(rainActive, false);
    if (!isMuted) startAmbience();
  });

  btnFlap.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    flapHeld = true;
  });
  window.addEventListener("pointerup", () => {
    flapHeld = false;
  });
  btnUv.addEventListener("click", toggleUvMode);
  btnAction.addEventListener("click", handlePrimaryAction);
  btnHome.addEventListener("click", triggerHomeOrShelter);
  btnWarn.addEventListener("click", triggerWarningCall);

  document.querySelectorAll(".chick-row").forEach((row) => {
    row.addEventListener("click", () => {
      feedChick(Number(row.dataset.chick));
    });
  });

  // Mobile Virtual Joystick
  let joyCx = 0;
  let joyCy = 0;
  mobileJoyZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const rect = mobileJoyZone.getBoundingClientRect();
    joyCx = rect.left + rect.width / 2;
    joyCy = rect.top + rect.height / 2;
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
    let dx = cx - joyCx;
    let dy = cy - joyCy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    joyX = dx / maxR;
    joyY = dy / maxR;
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  // Bird Species Picker
  document.querySelectorAll(".bird-card").forEach((card) => {
    card.addEventListener("click", () => {
      selectedBirdKey = card.dataset.bird;
      document.querySelectorAll(".bird-card").forEach((c) => c.classList.toggle("active", c === card));
      buildPlayerBirdModel(selectedBirdKey);
    });
  });

  btnStart.addEventListener("click", startGame);
  btnContinueFly.addEventListener("click", () => {
    finaleOverlay.hidden = true;
  });
  btnReplay.addEventListener("click", () => {
    finaleOverlay.hidden = true;
    startOverlay.hidden = false;
  });

  requestAnimationFrame(animate);
})();
