import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export class SceneStage {
  constructor(containerEl, pinsLayerEl, { onHotspotSelect } = {}) {
    this.container = containerEl;
    this.pinsLayer = pinsLayerEl;
    this.onHotspotSelect = onHotspotSelect || (() => {});

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090c12);
    this.scene.fog = new THREE.FogExp2(0x090c12, 0.032);

    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 100);
    this.camera.position.set(0, 0.8, 7.6);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Subtle museum studio reflections for wet serous membrane luster
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 15;
    this.controls.maxPolarAngle = Math.PI * 0.85;
    this.controls.addEventListener('start', () => {
      this.cameraFlight = null;
    });

    this._setupLighting();
    this._setupPedestal();

    this.specimenRoot = new THREE.Group();
    this.scene.add(this.specimenRoot);

    this.currentSpecimen = null;
    this.currentMeta = null;
    this.viewMode = 'cutaway'; // 'surface' | 'translucent' | 'cutaway'
    this.showLabels = true;
    this.playing = true;
    this.speed = 1.0;
    this.simTime = 0;
    this.params = {};
    this.selectedHotspotId = null;
    this.hoveredHotspotId = null;

    this.cameraFlight = null;
    this.pinElements = new Map();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = null;

    this._bindEvents();
    this.resize();

    this.clock = new THREE.Clock();
    this._rafId = null;
    this._stepCallback = null;
    this._lastStepIndex = -1;
    this._startLoop();
  }

  _setupLighting() {
    const hemi = new THREE.HemisphereLight(0xdce8f7, 0x161c26, 0.55);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff6eb, 2.1);
    key.position.set(4.5, 6.5, 6.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0x7ca7d9, 0.95);
    fill.position.set(-6.0, 2.0, 3.5);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffe1b8, 1.15);
    rim.position.set(-1.5, 4.0, -6.0);
    this.scene.add(rim);

    this.accentLight = new THREE.PointLight(0xd4a259, 0.85, 14);
    this.accentLight.position.set(0, -2.5, 2.2);
    this.scene.add(this.accentLight);
  }

  _setupPedestal() {
    const group = new THREE.Group();
    group.position.y = -2.45;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.85, 3.05, 0.14, 64),
      new THREE.MeshStandardMaterial({
        color: 0x11161f,
        roughness: 0.45,
        metalness: 0.55,
      })
    );
    base.receiveShadow = true;
    group.add(base);

    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.86, 0.015, 12, 96),
      new THREE.MeshStandardMaterial({
        color: 0xc59a58,
        roughness: 0.3,
        metalness: 0.85,
      })
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.075;
    group.add(brassRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 1.92, 72),
      new THREE.MeshBasicMaterial({
        color: 0x8ea4c4,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.076;
    group.add(innerRing);

    this.pedestal = group;
    this.scene.add(group);
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const hitId = this._pickHotspot();
      if (hitId !== this.hoveredHotspotId) {
        this.hoveredHotspotId = hitId;
        dom.style.cursor = hitId ? 'pointer' : 'grab';
        this._applyPartHighlights();
      }
    });

    dom.addEventListener('pointerup', (e) => {
      if (!this.pointerDownPos) return;
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      this.pointerDownPos = null;
      if (dist > 6) return;

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const hitId = this._pickHotspot();
      if (hitId) {
        this.selectHotspot(hitId, true);
      }
    });
  }

  _pickHotspot() {
    if (!this.currentSpecimen) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const meshes = [];
    this.currentSpecimen.group.traverse((obj) => {
      if (obj.isMesh && obj.visible && obj.userData.hotspotId) {
        meshes.push(obj);
      }
    });
    const hits = this.raycaster.intersectObjects(meshes, false);
    return hits.length > 0 ? hits[0].object.userData.hotspotId : null;
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    if (w > 960) {
      // Shift optical center left by half the right-hand inspector panel width (364px)
      this.camera.setViewOffset(w, h, 182, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  setStepChangeHandler(cb) {
    this._stepCallback = cb;
  }

  loadSpecimen(meta, builderFn, initialParams) {
    this._disposeCurrent();

    this.currentMeta = meta;
    this.params = { ...initialParams };
    this.simTime = 0;
    this._lastStepIndex = -1;
    this.selectedHotspotId = null;
    this.hoveredHotspotId = null;

    this.accentLight.color.set(meta.accentHex || '#d4a259');

    const built = builderFn();
    this.currentSpecimen = built;
    this.specimenRoot.add(built.group);

    this.setViewMode(this.viewMode);
    this._buildPinElements(meta.hotspots || []);

    const defCam = meta.defaultCamera || { pos: [0, 0.7, 7.6], target: [0, 0, 0] };
    this.flyTo(defCam.pos, defCam.target, 0.75);
  }

  _disposeCurrent() {
    if (this.currentSpecimen) {
      this.specimenRoot.remove(this.currentSpecimen.group);
      this.currentSpecimen.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      this.currentSpecimen = null;
    }
    this.pinsLayer.innerHTML = '';
    this.pinElements.clear();
  }

  _buildPinElements(hotspots) {
    this.pinsLayer.innerHTML = '';
    this.pinElements.clear();

    hotspots.forEach((hs, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pin-marker';
      btn.dataset.hotspotId = hs.id;
      btn.innerHTML = `
        <span class="pin-dot">${idx + 1}</span>
        <span class="pin-label">${hs.nameZh}</span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectHotspot(hs.id, true);
      });
      this.pinsLayer.appendChild(btn);
      this.pinElements.set(hs.id, { el: btn, hs });
    });
  }

  selectHotspot(hotspotId, notify = false) {
    this.selectedHotspotId = hotspotId;
    this._applyPartHighlights();

    this.pinElements.forEach(({ el }, id) => {
      el.classList.toggle('active', id === hotspotId);
    });

    if (notify) {
      this.onHotspotSelect(hotspotId);
    }
  }

  _applyPartHighlights() {
    if (!this.currentSpecimen) return;
    this.currentSpecimen.group.traverse((obj) => {
      if (!obj.isMesh || !obj.material || !obj.material.emissive) return;
      const id = obj.userData.hotspotId;
      if (!id) return;
      const baseE = obj.material.userData.baseEmissive;
      const baseI = obj.material.userData.baseEmissiveIntensity ?? 0;
      if (!baseE) return;

      if (id === this.selectedHotspotId) {
        obj.material.emissive.set('#d4a259');
        obj.material.emissiveIntensity = 0.42;
      } else if (id === this.hoveredHotspotId) {
        obj.material.emissive.set('#8db4e0');
        obj.material.emissiveIntensity = 0.24;
      } else {
        obj.material.emissive.copy(baseE);
        obj.material.emissiveIntensity = baseI;
      }
    });
  }

  setViewMode(mode) {
    this.viewMode = mode;
    if (!this.currentSpecimen) return;

    this.currentSpecimen.group.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.userData.isOuterShell) {
        if (mode === 'surface') {
          obj.visible = true;
          obj.material.transparent = obj.material.userData.baseTransparent;
          obj.material.opacity = obj.material.userData.baseOpacity;
          obj.material.depthWrite = !obj.material.transparent;
        } else if (mode === 'translucent') {
          obj.visible = true;
          obj.material.transparent = true;
          obj.material.opacity = 0.22;
          obj.material.depthWrite = false;
        } else {
          // cutaway
          obj.visible = false;
        }
        obj.material.needsUpdate = true;
      } else if (obj.userData.isCutawayCap) {
        obj.visible = mode === 'cutaway';
      }
    });
  }

  setShowLabels(show) {
    this.showLabels = show;
    this.pinsLayer.classList.toggle('hidden-pins', !show);
  }

  setPlaying(playing) {
    this.playing = playing;
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  setParams(params) {
    this.params = { ...params };
  }

  jumpToPhase(normalizedPhase) {
    if (!this.currentSpecimen) return;
    const period = this.currentSpecimen.period || 8;
    this.simTime = normalizedPhase * period;
  }

  flyTo(posArr, targetArr, duration = 0.85) {
    this.cameraFlight = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...posArr),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...targetArr),
      elapsed: 0,
      duration,
    };
  }

  resetCamera() {
    if (!this.currentMeta) return;
    const defCam = this.currentMeta.defaultCamera || { pos: [0, 0.7, 7.6], target: [0, 0, 0] };
    this.flyTo(defCam.pos, defCam.target, 0.7);
  }

  _updatePins() {
    if (!this.showLabels || !this.currentSpecimen) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const v = new THREE.Vector3();

    this.pinElements.forEach(({ el, hs }) => {
      if (this.currentSpecimen.getAnchorPosition) {
        const dyn = this.currentSpecimen.getAnchorPosition(hs.id);
        if (dyn) v.copy(dyn);
        else v.set(...hs.position);
      } else {
        v.set(...hs.position);
      }

      this.specimenRoot.localToWorld(v);
      v.project(this.camera);

      const visible = v.z > -1 && v.z < 1;
      if (!visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
    });
  }

  _startLoop() {
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);

      if (this.cameraFlight) {
        this.cameraFlight.elapsed += dt;
        const raw = Math.min(this.cameraFlight.elapsed / this.cameraFlight.duration, 1);
        // Smooth cubic ease-out
        const t = 1 - Math.pow(1 - raw, 3);
        this.camera.position.lerpVectors(this.cameraFlight.startPos, this.cameraFlight.endPos, t);
        this.controls.target.lerpVectors(this.cameraFlight.startTarget, this.cameraFlight.endTarget, t);
        if (raw >= 1) this.cameraFlight = null;
      }

      if (this.currentSpecimen) {
        if (this.playing) {
          this.simTime += dt * this.speed;
        }
        const period = this.currentSpecimen.period || 8;
        const phase = ((this.simTime / period) % 1 + 1) % 1;
        this.currentSpecimen.update(this.simTime, phase, this.params, dt * (this.playing ? this.speed : 0));

        if (this._stepCallback && this.currentMeta && this.currentMeta.steps) {
          const steps = this.currentMeta.steps;
          let stepIdx = 0;
          for (let i = 0; i < steps.length; i++) {
            const [s, e] = steps[i].phaseRange;
            if (phase >= s && phase <= e) {
              stepIdx = i;
              break;
            }
          }
          if (stepIdx !== this._lastStepIndex) {
            this._lastStepIndex = stepIdx;
            this._stepCallback(stepIdx, phase);
          }
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this._updatePins();
    };
    tick();
  }
}
