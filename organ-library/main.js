import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);
app.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1220);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0.5, 11);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const dl = new THREE.DirectionalLight(0xffffff, 1.2);
dl.position.set(4, 6, 8);
scene.add(dl);

// ---------- 人體輪廓 ----------
const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0x6aa6ff, transparent: true, opacity: 0.12, roughness: 0.4, depthWrite: false });
const body = new THREE.Group();
const add = (g, x, y, z = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(g, bodyMat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); body.add(m); return m;
};
add(new THREE.SphereGeometry(0.9, 32, 24), 0, 3.6, 0, 1, 1.15, 1);
add(new THREE.CylinderGeometry(0.35, 0.4, 0.6), 0, 2.7);
add(new THREE.SphereGeometry(1.5, 32, 24), 0, 0.6, 0, 1, 1.7, 0.7);
add(new THREE.SphereGeometry(1.3, 32, 24), 0, -2.0, 0, 1, 0.8, 0.7);
for (const s of [-1, 1]) {
  add(new THREE.CylinderGeometry(0.28, 0.22, 3.6), s * 2.0, 0.4, 0).rotation.z = s * 0.08;
  add(new THREE.CylinderGeometry(0.5, 0.3, 3.8), s * 0.65, -4.2);
}
scene.add(body);
const wire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.SphereGeometry(0.9, 16, 12)), new THREE.LineBasicMaterial({ color: 0x3d5a99, transparent: true, opacity: .4 }));
wire.position.set(0, 3.6, 0); wire.scale.y = 1.15; body.add(wire);

// ---------- 工具 ----------
const clickable = [];
function organ(parent, geo, color, pos, name, info, scale = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, emissive: 0x000000 }));
  m.position.set(...pos); m.scale.set(...scale);
  m.userData = { name, info };
  parent.add(m); clickable.push(m);
  return m;
}
function tube(parent, pts, r, color, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, r, 10, closed), new THREE.MeshStandardMaterial({ color, roughness: .5, transparent: true, opacity: .85 }));
  parent.add(m); return curve;
}
function flow(parent, curve, n, color, size = 0.07) {
  const ps = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 8), new THREE.MeshBasicMaterial({ color }));
    p.userData.o = i / n; parent.add(p); ps.push(p);
  }
  return (t, sp = 1) => ps.forEach(p => { p.position.copy(curve.getPointAt(((p.userData.o + t * sp) % 1 + 1) % 1)); });
}
const pulse = (t, f = 1) => 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * f);

// ---------- 系統定義 ----------
const systems = {};

// 循環系統
systems.circulation = (() => {
  const g = new THREE.Group();
  const heart = organ(g, new THREE.SphereGeometry(0.55, 24, 20), 0xd62839, [0.3, 1.5, 0.15], '心臟',
    '約拳頭大的肌肉泵,分成左右心房與心室。每分鐘跳約 60–100 次,每次收縮把血液推向全身與肺部。', [1, 1.2, 0.9]);
  // 肺循環(藍=缺氧, 肺)
  const lung = tube(g, [[0.2, 1.8, .2], [-0.6, 2.2, .2], [-1.3, 1.8, .2], [-1.3, 1.0, .2], [-0.6, 1.1, .2], [0.1, 1.3, .2]], 0.07, 0x3b6fd6, true);
  // 體循環(紅=含氧)
  const sys = tube(g, [[0.4, 1.8, 0.2], [0.9, 2.3, .1], [1.0, 1.0, 0], [0.8, -0.5, 0], [0.5, -2.2, 0], [-0.5, -2.2, 0], [-0.7, -0.5, 0], [-0.8, 1.0, 0], [-0.3, 1.4, .1]], 0.08, 0xc9323f, true);
  const fl = [flow(g, lung, 18, 0x66b3ff), flow(g, sys, 40, 0xff5566)];
  [[1.9, 1.2, 0, .8], [-1.9, 1.2, 0, .8]].forEach(([x, y, z]) => {
    const s = (x > 0 ? 1 : -1);
    const arm = tube(g, [[s * .9, 1.8, 0], [s * 1.9, 1.5, 0], [s * 2.0, 0.2, 0], [s * 2.0, -1.0, 0]], .05, 0xc9323f);
    fl.push(flow(g, arm, 8, 0xff5566, .05));
  });
  return {
    name: '循環系統', group: g,
    desc: '心臟推動血液沿血管循環,輸送氧氣與養分。紅色=含氧血,藍色=缺氧血。', period: 4,
    steps: ['右心房接收全身回流的缺氧血', '右心室收縮,血液經肺動脈送往肺部', '肺部交換氣體,血液獲得氧氣', '左心室強力收縮,含氧血經主動脈送往全身'],
    update(t) {
      const ph = (t / 4) % 1, beat = Math.pow(pulse(t, 1.2), 6);
      heart.scale.setScalar(1 + beat * 0.18);
      heart.material.emissive.setHex(beat > .5 ? 0x550000 : 0);
      fl[0](t * 0.12); fl[1](t * 0.08); fl[2](t * .08); fl[3](t * .08);
      return Math.floor(ph * 4);
    }
  };
})();

// 呼吸系統
systems.respiratory = (() => {
  const g = new THREE.Group();
  tube(g, [[0, 2.8, 0], [0, 2.0, 0], [0, 1.6, 0]], 0.1, 0xe8b4a0);
  tube(g, [[0, 1.6, 0], [-0.4, 1.4, 0], [-0.8, 1.1, 0]], 0.07, 0xe8b4a0);
  tube(g, [[0, 1.6, 0], [0.4, 1.4, 0], [0.8, 1.1, 0]], 0.07, 0xe8b4a0);
  const mk = s => organ(g, new THREE.SphereGeometry(0.75, 28, 24), 0xf29fb0, [s * 0.85, 0.9, 0], s < 0 ? '右肺' : '左肺',
    '肺由數億個肺泡組成,肺泡壁薄且佈滿微血管,氧氣與二氧化碳在此交換。左肺較小以留空間給心臟。', [0.9, 1.5, 0.7]);
  const L = mk(-1), R = mk(1);
  const dia = organ(g, new THREE.CylinderGeometry(1.5, 1.5, 0.08, 32), 0xb36b4a, [0, -0.6, 0], '橫膈膜',
    '呼吸的主要肌肉。吸氣時收縮下移,胸腔變大,空氣被吸入;吐氣時放鬆上升。', [1, 1, 0.55]);
  const air = [];
  for (let i = 0; i < 20; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0x9fe8ff })); p.userData.o = i / 20; g.add(p); air.push(p); }
  const path = new THREE.CatmullRomCurve3([[0, 3.6, 0], [0, 1.6, 0], [0.6, 1.2, 0], [0.85, 0.9, 0]].map(p => new THREE.Vector3(...p)));
  return {
    name: '呼吸系統', group: g,
    desc: '橫膈膜與肋間肌改變胸腔體積,使空氣進出肺部完成氣體交換。', period: 5,
    steps: ['橫膈膜收縮下移,胸腔體積變大', '肺內壓下降,空氣經氣管進入肺', '肺泡與微血管交換 O₂ 與 CO₂', '橫膈膜放鬆上升,富含 CO₂ 的氣體被呼出'],
    update(t) {
      const ph = (t / 5) % 1, br = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);
      const s = 1 + br * 0.25;
      [L, R].forEach(l => l.scale.set(0.9 * s, 1.5 * (1 + br * .12), 0.7 * s));
      dia.position.y = -0.6 - br * 0.3;
      const inhale = ph < 0.5;
      air.forEach(p => {
        const u = (p.userData.o + t * 0.3) % 1, q = inhale ? u : 1 - u;
        p.position.copy(path.getPointAt(q)); p.position.x += (p.userData.o - .5) * .08;
        p.material.color.setHex(inhale ? 0x9fe8ff : 0xffb36b);
      });
      return Math.floor(ph * 4);
    }
  };
})();

// 消化系統
systems.digestive = (() => {
  const g = new THREE.Group();
  const esoph = tube(g, [[0, 2.7, 0], [0, 1.8, -.1], [0, 0.6, -.1], [0.2, 0.2, 0]], 0.09, 0xd98a7a);
  organ(g, new THREE.SphereGeometry(0.55, 24, 20), 0xe4906a, [0.5, 0.0, 0.1], '胃', '肌肉囊袋,分泌胃酸與胃蛋白酶,以蠕動將食物攪成食糜。', [1.1, 1.4, 0.8]);
  organ(g, new THREE.SphereGeometry(0.8, 24, 20), 0x8c3b2e, [-0.8, 0.3, 0], '肝臟', '最大內臟腺體,製造膽汁幫助脂肪消化,並處理與儲存營養、解毒。', [1, 0.7, 0.6]);
  organ(g, new THREE.SphereGeometry(0.2, 16, 12), 0x7bd88f, [-0.4, -0.2, .1], '膽囊', '儲存並濃縮膽汁,進食後釋放至小腸。', [1, 1.6, 1]);
  organ(g, new THREE.CapsuleGeometry(.1, .8, 6, 12), 0xf2d16b, [0.1, -0.35, 0], '胰臟', '分泌胰液(消化酶)進入小腸,也分泌胰島素調節血糖。').rotation.z = Math.PI / 2;
  const si = [[0.3, -0.5, 0]];
  for (let i = 0; i < 8; i++) si.push([(i % 2 ? 0.7 : -0.7) + (i % 3) * .02, -0.7 - i * 0.2, (i % 2) * .1]);
  si.push([0.2, -2.4, 0]);
  const gut = tube(g, si, 0.13, 0xe7a98f);
  const li = tube(g, [[-1.0, -2.3, 0], [-1.0, -0.8, .05], [0, -0.8, .05], [1.0, -0.8, .05], [1.0, -2.3, 0], [0.5, -2.7, 0], [0, -2.9, 0]], 0.17, 0xa5694a);
  const full = new THREE.CatmullRomCurve3([...esoph.points, ...gut.points.slice(0), new THREE.Vector3(-1.0, -2.3, 0), ...li.points.slice(1)]);
  const fl = flow(g, full, 24, 0xffd479, 0.08);
  return {
    name: '消化系統', group: g,
    desc: '食物沿消化道前進,經機械與化學消化後吸收養分,殘渣排出體外。', period: 8,
    steps: ['口腔咀嚼並由唾液澱粉酶開始分解澱粉', '食道以蠕動將食團推入胃', '胃酸與酶消化蛋白質;小腸中膽汁、胰液繼續分解並吸收養分', '大腸吸收水分與電解質,形成糞便排出'],
    update(t) { fl(t * 0.06); return Math.min(3, Math.floor(((t * 0.06) % 1) * 4)); }
  };
})();

// 泌尿系統
systems.urinary = (() => {
  const g = new THREE.Group();
  const mk = s => organ(g, new THREE.SphereGeometry(0.45, 24, 20), 0xa8323e, [s * 0.9, 0.3, -0.1], s < 0 ? '右腎' : '左腎',
    '每個腎含約 100 萬個腎元,過濾血液、排出廢物、調節水分、電解質與血壓。', [0.7, 1.2, 0.6]);
  mk(-1); mk(1);
  const aorta = tube(g, [[0, 1.5, -.1], [0, -1.0, -.1], [0, -2.0, -.1]], 0.1, 0xc9323f);
  const vein = tube(g, [[0.15, -2.0, -.1], [0.15, 0, -.1], [0.15, 1.5, -.1]], 0.09, 0x3b6fd6);
  const uL = tube(g, [[-0.8, 0.0, -.05], [-0.7, -1.0, 0], [-0.4, -2.0, 0.05]], 0.05, 0xf2d16b);
  const uR = tube(g, [[0.8, 0.0, -.05], [0.7, -1.0, 0], [0.4, -2.0, 0.05]], 0.05, 0xf2d16b);
  const bladder = organ(g, new THREE.SphereGeometry(0.5, 24, 20), 0xf2d16b, [0, -2.3, 0.05], '膀胱', '肌肉性儲尿囊,可容納約 400–600 毫升尿液,滿時引發尿意。');
  tube(g, [[0, -2.7, .05], [0, -3.3, .05]], 0.05, 0xf2d16b);
  const f1 = flow(g, aorta, 12, 0xff5566, .05), f2 = flow(g, vein, 12, 0x66b3ff, .05),
    f3 = flow(g, uL, 6, 0xffe066, .05), f4 = flow(g, uR, 6, 0xffe066, .05);
  return {
    name: '泌尿系統', group: g,
    desc: '腎臟過濾血液產生尿液,經輸尿管送到膀胱儲存,最後由尿道排出。', period: 8,
    steps: ['腎動脈將含廢物的血液送入腎臟', '腎元過濾血液,再吸收水與養分', '尿液經輸尿管蠕動送往膀胱', '膀胱充盈後經尿道排出'],
    update(t) {
      f1(t * .1); f2(-t * .1); f3(t * .05); f4(t * .05);
      const ph = (t / 8) % 1; bladder.scale.setScalar(0.7 + 0.5 * ph);
      return Math.floor(ph * 4);
    }
  };
})();

// 神經系統
systems.nervous = (() => {
  const g = new THREE.Group();
  const brain = organ(g, new THREE.SphereGeometry(0.7, 32, 24), 0xf2a6c8, [0, 3.7, 0], '大腦', '負責思考、記憶、感覺與運動指令。分左右半球,表面皺褶(腦迴)增加皮質面積。', [1.1, 0.85, 1]);
  const cord = tube(g, [[0, 3.0, -.2], [0, 1.5, -.3], [0, -0.5, -.3], [0, -2.0, -.2]], 0.07, 0xfff1a8);
  organ(g, new THREE.SphereGeometry(0.12, 12, 10), 0xfff1a8, [0, -2.0, -.2], '脊髓末端', '脊髓是大腦與身體之間的傳導高速公路,同時處理如膝跳反射等簡單反射。');
  const nerves = [];
  const arms = [-1, 1].map(s => tube(g, [[0, 1.5, -.3], [s * 1.2, 1.5, -.2], [s * 2.0, 0.8, -.1], [s * 2.0, -1.0, -.1]], .035, 0xffe066));
  const legs = [-1, 1].map(s => tube(g, [[0, -2.0, -.2], [s * .65, -3.0, -.1], [s * .65, -6.0, -.1]], .035, 0xffe066));
  const paths = [cord, ...arms, ...legs];
  const sig = paths.map(c => flow(g, c, 4, 0x7fffd4, .08));
  return {
    name: '神經系統', group: g,
    desc: '神經元以電訊號傳遞資訊:感覺神經上傳、大腦整合、運動神經下達指令。', period: 6,
    steps: ['感覺受器接收刺激(如觸碰、熱)', '感覺神經將電訊號沿脊髓上傳', '大腦整合資訊並下達決策', '運動神經傳送指令,肌肉收縮產生反應'],
    update(t) {
      const ph = (t / 6) % 1, st = Math.floor(ph * 4), up = st < 2;
      sig.forEach(f => f(up ? t * .3 : -t * .3));
      brain.material.emissive.setHex(st === 2 ? 0x77335a : 0);
      brain.scale.setScalar(1 + (st === 2 ? 0.05 * pulse(t, 3) : 0));
      return st;
    }
  };
})();

// ---------- UI ----------
let current = null, time = 0, speed = 1, playing = true;
const menu = document.getElementById('menu'), stepsEl = document.getElementById('steps');
Object.entries(systems).forEach(([k, s]) => {
  const b = document.createElement('button'); b.textContent = s.name; b.onclick = () => select(k); b.dataset.k = k; menu.appendChild(b);
  s.group.visible = false; scene.add(s.group);
});
function select(k) {
  if (current) current.group.visible = false;
  current = systems[k]; current.group.visible = true; time = 0;
  menu.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.k === k));
  document.getElementById('title').textContent = current.name;
  document.getElementById('desc').textContent = current.desc;
  stepsEl.innerHTML = '';
  current.steps.forEach((s, i) => { const li = document.createElement('li'); li.textContent = s; li.onclick = () => { time = i / 4 * current.period; }; stepsEl.appendChild(li); });
  document.getElementById('info').textContent = '點擊 3D 模型中的器官查看說明。';
}
document.getElementById('play').onclick = e => { playing = !playing; e.target.textContent = playing ? '⏸ 暫停' : '▶ 播放'; };
document.getElementById('speed').oninput = e => { speed = +e.target.value; document.getElementById('sv').textContent = speed.toFixed(1) + '×'; };
document.getElementById('ghost').onchange = e => { body.visible = e.target.checked; };

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
  mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(clickable.filter(m => m.parent.visible))[0];
  if (hit) document.getElementById('info').innerHTML = `<b>${hit.object.userData.name}</b><br>${hit.object.userData.info}`;
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

select('circulation');
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (playing) time += dt * speed;
  const st = current.update(time);
  [...stepsEl.children].forEach((li, i) => li.classList.toggle('on', i === st));
  controls.update();
  renderer.render(scene, camera);
});
