import { ORGANS_META } from '../data/organsMeta.js';
import { ORGAN_BUILDERS } from '../organs/index.js';
import { SceneStage } from '../engine/SceneStage.js';

const ORGAN_SVGS = {
  heart: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M38 20C38 11 49 10 51 19V30"/>
    <path d="M31 24V15M44 13V9M49 14L53 10"/>
    <path d="M25 32C18 39 20 55 37 67C54 57 60 41 53 31C48 25 41 25 38 30C34 25 28 27 25 32Z"/>
    <path d="M38 31V63" stroke-dasharray="3 3" opacity="0.65"/>
    <circle cx="31" cy="36" r="2.2" fill="currentColor"/>
  </svg>`,
  lungs: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M40 12V34M40 34L28 43M40 34L52 43"/>
    <path d="M33 27C23 28 16 40 16 54C16 61 22 65 30 62C34 60 35 55 35 47"/>
    <path d="M47 27C57 28 64 40 64 54C64 61 58 65 50 62C46 60 45 55 45 47"/>
    <path d="M18 68C30 62 50 62 62 68" opacity="0.6"/>
  </svg>`,
  stomach: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M32 13V26C21 28 17 41 21 53C26 65 44 69 54 60C60 54 58 45 64 44"/>
    <path d="M38 13V28C41 36 48 39 54 38C60 37 64 38 66 44"/>
    <path d="M28 42C31 49 41 53 49 48" stroke-dasharray="3 3" opacity="0.65"/>
  </svg>`,
  kidney: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M44 16C26 14 18 28 18 41C18 55 27 66 44 64C54 63 57 53 50 47C45 43 45 37 50 33C57 27 54 17 44 16Z"/>
    <path d="M48 40H64M49 44C54 47 56 54 56 68"/>
    <circle cx="33" cy="34" r="5" opacity="0.65"/>
    <path d="M33 39V52C33 56 39 56 39 51V39" opacity="0.65"/>
  </svg>`,
  neuron: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="24" cy="40" r="8"/>
    <circle cx="24" cy="40" r="2.5" fill="currentColor"/>
    <path d="M18 34L10 24M16 40H8M18 46L11 56M24 32V21M24 48V59"/>
    <path d="M32 40H62"/>
    <rect x="36" y="36" width="8" height="8" rx="3"/>
    <rect x="48" y="36" width="8" height="8" rx="3"/>
    <path d="M62 40L70 33M62 40L70 47M62 40H71"/>
  </svg>`,
  muscle: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 40C24 24 56 24 64 40C56 56 24 56 16 40Z"/>
    <path d="M22 36C34 32 46 32 58 36" opacity="0.6"/>
    <path d="M22 44C34 48 46 48 58 44" opacity="0.6"/>
    <path d="M10 40H16M64 40H70"/>
    <path d="M30 28V52M50 28V52" stroke-dasharray="2 3" opacity="0.55"/>
  </svg>`,
  pancreas: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 51C14 42 22 37 32 37C44 37 54 27 65 28C69 29 68 35 61 39C52 44 42 49 30 53C22 56 17 55 16 51Z"/>
    <path d="M23 47C35 44 48 39 62 33" stroke-dasharray="3 3" opacity="0.7"/>
    <circle cx="38" cy="43" r="2.2" fill="currentColor"/>
    <circle cx="48" cy="36" r="2.2" fill="currentColor"/>
    <circle cx="29" cy="45" r="2" fill="currentColor"/>
  </svg>`,
  immune: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="31" cy="42" r="15"/>
    <circle cx="27" cy="40" r="4.5" opacity="0.6"/>
    <circle cx="57" cy="32" r="6"/>
    <path d="M57 22V26M57 38V42M47 32H51M63 32H67"/>
    <path d="M52 58V50L46 45M52 50L58 45"/>
    <path d="M64 56V49L59 45M64 49L69 45" opacity="0.7"/>
  </svg>`,
  male_repro: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="32" cy="48" rx="13" ry="16"/>
    <path d="M36 33C42 29 48 34 48 45C48 54 44 61 38 63"/>
    <path d="M46 38C50 28 54 20 62 17"/>
    <ellipse cx="56" cy="44" rx="4.5" ry="3" fill="currentColor" opacity="0.8"/>
    <path d="M56 47C56 54 63 55 61 63C59 68 65 69 66 72" opacity="0.8"/>
  </svg>`,
  female_repro: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M40 62V48M32 30C32 41 36 47 40 48C44 47 48 41 48 30C48 24 44 22 40 22C36 22 32 24 32 30Z"/>
    <path d="M32 28C22 26 16 30 14 38M48 28C58 26 64 30 66 38"/>
    <ellipse cx="18" cy="44" rx="5.5" ry="4"/>
    <ellipse cx="62" cy="44" rx="5.5" ry="4"/>
    <circle cx="62" cy="44" r="1.8" fill="currentColor"/>
  </svg>`,
  mitosis: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M26 22C15 22 12 31 12 40C12 49 15 58 26 58C34 58 37 52 40 50C43 52 46 58 54 58C65 58 68 49 68 40C68 31 65 22 54 22C46 22 43 28 40 30C37 28 34 22 26 22Z"/>
    <circle cx="22" cy="40" r="2.2" fill="currentColor"/>
    <circle cx="58" cy="40" r="2.2" fill="currentColor"/>
    <path d="M24 40L36 33M24 40L36 47M56 40L44 33M56 40L44 47" opacity="0.6"/>
    <path d="M36 31V37M36 43V49M44 31V37M44 43V49" stroke-width="2.2"/>
  </svg>`,
  meiosis: `<svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="25" cy="25" r="11"/>
    <circle cx="55" cy="25" r="11"/>
    <circle cx="25" cy="55" r="11"/>
    <circle cx="55" cy="55" r="11"/>
    <path d="M22 22L28 28M28 22L22 28M52 22L58 28M58 22L52 28M22 52L28 58M28 52L22 58M52 52L58 58M58 52L52 58" opacity="0.8"/>
    <path d="M36 25H44M36 55H44M25 36V44M55 36V44" stroke-dasharray="2 3" opacity="0.45"/>
  </svg>`,
};

export class AppController {
  constructor() {
    this.galleryView = document.getElementById('gallery-view');
    this.stageView = document.getElementById('stage-view');

    // Gallery elements
    this.searchInput = document.getElementById('gallery-search');
    this.filterContainer = document.getElementById('system-filters');
    this.galleryGrid = document.getElementById('gallery-grid');
    this.galleryEmpty = document.getElementById('gallery-empty');

    // Stage elements
    this.stageCanvas = document.getElementById('stage-canvas');
    this.pinsLayer = document.getElementById('pins-layer');
    this.quickDrawer = document.getElementById('quick-drawer');
    this.drawerList = document.getElementById('drawer-list');
    this.inspectorPanel = document.getElementById('inspector-panel');

    this.activeFilter = 'all';
    this.searchQuery = '';
    this.currentOrgan = null;
    this.currentParams = {};
    this.activePresetId = null;
    this.stage = null;

    this._initGallery();
    this._bindStageControls();
    this._bindKeyboard();

    // Check URL hash for direct specimen deep-link (e.g. #heart)
    const openFromHash = () => {
      const hashId = window.location.hash.replace('#', '');
      if (ORGANS_META.some((o) => o.id === hashId)) {
        if (!this.currentOrgan || this.currentOrgan.id !== hashId || this.stageView.classList.contains('hidden')) {
          this.openSpecimen(hashId);
        }
      } else if (!hashId && !this.stageView.classList.contains('hidden')) {
        this.returnToGallery();
      }
    };
    window.addEventListener('hashchange', openFromHash);
    openFromHash();
  }

  _initGallery() {
    const systems = ['all', ...new Set(ORGANS_META.map((o) => o.systemZh))];
    this.filterContainer.innerHTML = '';

    systems.forEach((sys) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-chip${sys === 'all' ? ' active' : ''}`;
      btn.textContent = sys === 'all' ? `全部 (${ORGANS_META.length})` : sys;
      btn.addEventListener('click', () => {
        this.activeFilter = sys;
        this.filterContainer.querySelectorAll('.filter-chip').forEach((c) => {
          c.classList.toggle('active', c === btn);
        });
        this._renderGalleryCards();
      });
      this.filterContainer.appendChild(btn);
    });

    this.searchInput.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this._renderGalleryCards();
    });

    this._renderGalleryCards();
  }

  _renderGalleryCards() {
    const q = this.searchQuery;
    const filtered = ORGANS_META.filter((o) => {
      if (this.activeFilter !== 'all' && o.systemZh !== this.activeFilter) return false;
      if (!q) return true;
      const hay = [
        o.catalogNo,
        o.systemZh,
        o.systemEn,
        o.titleZh,
        o.titleEn,
        o.subtitle,
        o.summary,
        ...o.tags,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    this.galleryGrid.innerHTML = '';
    this.galleryEmpty.classList.toggle('hidden', filtered.length > 0);

    filtered.forEach((organ) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'specimen-card';
      card.id = `card-${organ.id}`;
      card.style.setProperty('--card-accent', organ.accentHex);
      card.innerHTML = `
        <div class="card-top">
          <span class="card-catalog">${organ.catalogNo}</span>
          <span class="card-system">${organ.systemZh}</span>
        </div>
        <div class="card-visual">
          ${ORGAN_SVGS[organ.id] || ''}
          <span class="card-scale-note">${organ.scaleNote}</span>
        </div>
        <div>
          <h3 class="card-title-zh">${organ.titleZh}</h3>
          <p class="card-title-en">${organ.titleEn}</p>
        </div>
        <p class="card-desc">${organ.subtitle}</p>
        <div class="card-footer">
          <span>${organ.steps.length} 個機制步驟 · ${organ.hotspots.length} 處標註</span>
          <span class="card-cta">進入展台 →</span>
        </div>
      `;
      card.addEventListener('click', () => this.openSpecimen(organ.id));
      this.galleryGrid.appendChild(card);
    });
  }

  _ensureStage() {
    if (this.stage) return;
    this.stage = new SceneStage(this.stageCanvas, this.pinsLayer, {
      onHotspotSelect: (hotspotId) => this._showAnatomyCard(hotspotId, true),
    });
    this.stage.setStepChangeHandler((stepIdx) => this._highlightActiveStep(stepIdx));
    this._renderDrawerList();
  }

  _renderDrawerList() {
    this.drawerList.innerHTML = '';
    ORGANS_META.forEach((organ) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'drawer-item';
      btn.dataset.organId = organ.id;
      btn.innerHTML = `
        <div class="drawer-item-top">
          <span>${organ.catalogNo}</span>
          <span style="color:${organ.accentHex}">${organ.systemZh}</span>
        </div>
        <div class="drawer-item-title">${organ.titleZh}</div>
      `;
      btn.addEventListener('click', () => {
        this.openSpecimen(organ.id);
        this._setDrawerOpen(false);
      });
      this.drawerList.appendChild(btn);
    });
  }

  openSpecimen(organId) {
    const meta = ORGANS_META.find((o) => o.id === organId);
    if (!meta) return;

    this.galleryView.classList.add('hidden');
    this.stageView.classList.remove('hidden');

    this._ensureStage();
    this.stage.resize();

    this.currentOrgan = meta;
    window.history.replaceState(null, '', `#${organId}`);

    // Initialize default params from controls
    this.currentParams = {};
    meta.controls.forEach((ctrl) => {
      this.currentParams[ctrl.key] = ctrl.defaultValue;
    });
    this.activePresetId = meta.presets[0]?.id || null;

    // Header text
    document.getElementById('stage-catalog-no').textContent = meta.catalogNo;
    document.getElementById('stage-title-zh').textContent = meta.titleZh;
    document.getElementById('stage-title-en').textContent = meta.titleEn;

    // Update active state in drawer
    this.drawerList.querySelectorAll('.drawer-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.organId === organId);
    });

    // Populate inspector panels
    this._renderGuideTab(meta);
    this._renderSimTab(meta);
    this._renderAnatomyTab(meta);
    this._switchInspectorTab('guide');

    // Load 3D specimen into Three.js stage
    const builder = ORGAN_BUILDERS[organId];
    this.stage.loadSpecimen(meta, builder, this.currentParams);
    this._syncPlaybackUI();
  }

  returnToGallery() {
    this.stageView.classList.add('hidden');
    this.galleryView.classList.remove('hidden');
    this._setDrawerOpen(false);
    window.history.replaceState(null, '', window.location.pathname);
  }

  _renderGuideTab(meta) {
    document.getElementById('inspector-summary').textContent = meta.summary;
    const list = document.getElementById('steps-list');
    list.innerHTML = '';

    meta.steps.forEach((step, idx) => {
      const li = document.createElement('li');
      li.className = `step-card${idx === 0 ? ' active' : ''}`;
      li.dataset.stepIdx = idx;
      li.innerHTML = `
        <div class="step-header">
          <span class="step-num">0${idx + 1}</span>
          <span class="step-title">${step.title}</span>
        </div>
        <p class="step-detail">${step.detail}</p>
      `;
      li.addEventListener('click', () => {
        const midPhase = (step.phaseRange[0] + step.phaseRange[1]) * 0.5;
        this.stage.jumpToPhase(midPhase);
        if (step.camera) {
          this.stage.flyTo(step.camera.pos, step.camera.target, 0.85);
        }
        if (step.focusHotspot) {
          this.stage.selectHotspot(step.focusHotspot, false);
          this._showAnatomyCard(step.focusHotspot, false);
        }
        this._highlightActiveStep(idx);
      });
      list.appendChild(li);
    });
  }

  _highlightActiveStep(stepIdx) {
    const items = document.querySelectorAll('#steps-list .step-card');
    items.forEach((el, idx) => {
      el.classList.toggle('active', idx === stepIdx);
    });
  }

  _renderSimTab(meta) {
    const presetsRow = document.getElementById('presets-row');
    const presetNote = document.getElementById('preset-note');
    const slidersList = document.getElementById('sliders-list');

    presetsRow.innerHTML = '';
    meta.presets.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `preset-btn${preset.id === this.activePresetId ? ' active' : ''}`;
      btn.textContent = preset.label;
      btn.addEventListener('click', () => {
        this.activePresetId = preset.id;
        Object.assign(this.currentParams, preset.values);
        this.stage.setParams(this.currentParams);
        presetsRow.querySelectorAll('.preset-btn').forEach((b) => b.classList.toggle('active', b === btn));
        presetNote.textContent = preset.note;
        this._syncSlidersUI(meta);
        this._renderMetrics(meta);
      });
      presetsRow.appendChild(btn);
    });

    presetNote.textContent = meta.presets[0]?.note || '';

    slidersList.innerHTML = '';
    meta.controls.forEach((ctrl) => {
      const wrap = document.createElement('div');
      wrap.className = 'slider-item';
      const val = this.currentParams[ctrl.key];
      const dispVal = ctrl.displayScale ? Math.round(val * ctrl.displayScale) : val;

      wrap.innerHTML = `
        <div class="slider-head">
          <span>${ctrl.label}</span>
          <span class="mono-val" data-val-for="${ctrl.key}">${dispVal} ${ctrl.unit}</span>
        </div>
        <input
          type="range"
          data-slider-for="${ctrl.key}"
          min="${ctrl.min}"
          max="${ctrl.max}"
          step="${ctrl.step}"
          value="${val}"
        />
      `;

      const input = wrap.querySelector('input');
      input.addEventListener('input', (e) => {
        const num = parseFloat(e.target.value);
        this.currentParams[ctrl.key] = num;
        this.stage.setParams(this.currentParams);
        const formatted = ctrl.displayScale ? Math.round(num * ctrl.displayScale) : num;
        wrap.querySelector(`[data-val-for="${ctrl.key}"]`).textContent = `${formatted} ${ctrl.unit}`;

        // Clear preset active state on custom manual drag
        presetsRow.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
        presetNote.textContent = '自訂生理參數模式：右側 3D 標本與上方生理儀表正即時反映目前設定。';
        this._renderMetrics(meta);
      });
      slidersList.appendChild(wrap);
    });

    this._renderMetrics(meta);
  }

  _syncSlidersUI(meta) {
    meta.controls.forEach((ctrl) => {
      const val = this.currentParams[ctrl.key];
      const input = document.querySelector(`[data-slider-for="${ctrl.key}"]`);
      const label = document.querySelector(`[data-val-for="${ctrl.key}"]`);
      if (input) input.value = val;
      if (label) {
        const formatted = ctrl.displayScale ? Math.round(val * ctrl.displayScale) : val;
        label.textContent = `${formatted} ${ctrl.unit}`;
      }
    });
  }

  _renderMetrics(meta) {
    const grid = document.getElementById('metrics-grid');
    const metrics = meta.computeMetrics(this.currentParams);
    grid.innerHTML = metrics
      .map(
        (m) => `
      <div class="metric-box">
        <div class="metric-label">
          <span class="status-dot ${m.status}"></span>
          <span>${m.label}</span>
        </div>
        <div class="metric-val">${m.value}<span class="metric-unit">${m.unit}</span></div>
      </div>
    `
      )
      .join('');
  }

  _renderAnatomyTab(meta) {
    const pills = document.getElementById('hotspot-pills');
    pills.innerHTML = '';

    meta.hotspots.forEach((hs, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot-pill';
      btn.dataset.hotspotId = hs.id;
      btn.textContent = `${idx + 1}. ${hs.nameZh}`;
      btn.addEventListener('click', () => {
        this.stage.selectHotspot(hs.id, false);
        this._showAnatomyCard(hs.id, false);
      });
      pills.appendChild(btn);
    });

    // Show first hotspot by default so the encyclopedia tab is immediately informative
    if (meta.hotspots[0]) {
      this._showAnatomyCard(meta.hotspots[0].id, false);
    }
  }

  _showAnatomyCard(hotspotId, switchToTab = true) {
    if (!this.currentOrgan) return;
    const hs = this.currentOrgan.hotspots.find((h) => h.id === hotspotId);
    if (!hs) return;

    document.querySelectorAll('#hotspot-pills .hotspot-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.hotspotId === hotspotId);
    });

    const card = document.getElementById('anatomy-card');
    card.innerHTML = `
      <h3 class="anatomy-name-zh">${hs.nameZh}</h3>
      <p class="anatomy-name-en">${hs.nameEn}</p>
      <div class="anatomy-block">
        <h4>解剖定位與功能</h4>
        <p>${hs.role}</p>
      </div>
      <div class="anatomy-block">
        <h4>生理運作機制</h4>
        <p>${hs.mechanism}</p>
      </div>
      <div class="anatomy-block anatomy-clinical">
        <h4>臨床關聯與常見異常</h4>
        <p>${hs.clinical}</p>
      </div>
    `;

    if (switchToTab) {
      this._switchInspectorTab('anatomy');
      this.inspectorPanel.classList.remove('mobile-hidden');
    }
  }

  _switchInspectorTab(tabKey) {
    document.querySelectorAll('.inspector-tabs .tab-btn').forEach((btn) => {
      const isAct = btn.dataset.tab === tabKey;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    document.querySelectorAll('.inspector-body .tab-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.id === `tab-${tabKey}`);
    });
  }

  _setDrawerOpen(open) {
    this.quickDrawer.classList.toggle('closed', !open);
    const btn = document.getElementById('btn-toggle-drawer');
    btn.classList.toggle('active', open);
    btn.setAttribute('aria-expanded', String(open));
  }

  _syncPlaybackUI() {
    if (!this.stage) return;
    document.getElementById('play-icon').textContent = this.stage.playing ? '❚❚' : '▶';
    document.getElementById('play-label').textContent = this.stage.playing ? '暫停' : '播放';
  }

  _bindStageControls() {
    document.getElementById('btn-back-gallery').addEventListener('click', () => this.returnToGallery());

    document.getElementById('btn-toggle-drawer').addEventListener('click', () => {
      const willOpen = this.quickDrawer.classList.contains('closed');
      this._setDrawerOpen(willOpen);
    });
    document.getElementById('btn-close-drawer').addEventListener('click', () => this._setDrawerOpen(false));

    // View mode buttons (Surface / Translucent / Cutaway)
    document.querySelectorAll('[data-view-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.viewMode;
        document.querySelectorAll('[data-view-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        if (this.stage) this.stage.setViewMode(mode);
      });
    });

    // 3D Labels toggle
    const btnLabels = document.getElementById('btn-toggle-labels');
    btnLabels.addEventListener('click', () => {
      const next = !btnLabels.classList.contains('active');
      btnLabels.classList.toggle('active', next);
      if (this.stage) this.stage.setShowLabels(next);
    });

    // Reset camera
    document.getElementById('btn-reset-cam').addEventListener('click', () => {
      if (this.stage) this.stage.resetCamera();
    });

    // Mobile inspector toggle
    document.getElementById('btn-toggle-inspector').addEventListener('click', () => {
      this.inspectorPanel.classList.toggle('mobile-hidden');
    });

    // Inspector tabs
    document.querySelectorAll('.inspector-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => this._switchInspectorTab(btn.dataset.tab));
    });

    // Play / Pause
    document.getElementById('btn-play-pause').addEventListener('click', () => {
      if (!this.stage) return;
      this.stage.setPlaying(!this.stage.playing);
      this._syncPlaybackUI();
    });

    // Playback speed slider
    const speedSlider = document.getElementById('speed-slider');
    const speedVal = document.getElementById('speed-value');
    speedSlider.addEventListener('input', (e) => {
      const sp = parseFloat(e.target.value);
      speedVal.textContent = `${sp.toFixed(1)}×`;
      if (this.stage) this.stage.setSpeed(sp);
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (this.stageView.classList.contains('hidden')) return;
      if (e.target.tagName === 'INPUT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (this.stage) {
          this.stage.setPlaying(!this.stage.playing);
          this._syncPlaybackUI();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (this.stage) this.stage.resetCamera();
      } else if (e.key === 'Escape') {
        if (!this.quickDrawer.classList.contains('closed')) {
          this._setDrawerOpen(false);
        }
      }
    });
  }
}
