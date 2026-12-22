/**
 * Babylon.js Engine Bootstrapper (WebGPU first, graceful WebGL 2 fallback)
 * Implements Q69 (WebGPU -> WebGL 2 fallback), Q76 (Babylon.js sole 3D engine),
 * Q77 (performance-first adaptive quality & telemetry).
 */

export class EverestEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.engine = null;
    this.scene = null;
    this.backend = "initializing";
    this.fallbackReason = null;
    this.quality = "high"; // high | medium | low
    this.frameTimesMs = [];
    this.maxSamples = 120;
    this.jankCount = 0;
    this.isPageHidden = false;
    this._onUpdateCallbacks = [];
    this._lastNow = performance.now();
  }

  async init() {
    if (typeof window.BABYLON === "undefined") {
      throw new Error("Babylon.js 引擎載入失敗，請檢查網路連線或 CDN 狀態。");
    }
    const B = window.BABYLON;

    // 1. Try WebGPU first (including a real init + test scene clear/render)
    let webgpuOk = false;
    if (typeof navigator !== "undefined" && navigator.gpu && B.WebGPUEngine) {
      let gpuEngine = null;
      try {
        const supported = await B.WebGPUEngine.IsSupportedAsync;
        if (supported) {
          gpuEngine = new B.WebGPUEngine(this.canvas, {
            antialias: true,
            adaptToDeviceRatio: true,
            powerPreference: "high-performance",
          });
          await gpuEngine.initAsync();
          // Verify with a lightweight test frame
          const testScene = new B.Scene(gpuEngine);
          const testCam = new B.FreeCamera("probeCam", new B.Vector3(0, 0, -5), testScene);
          testScene.activeCamera = testCam;
          testScene.render();
          testScene.dispose();

          this.engine = gpuEngine;
          this.backend = "WebGPU";
          webgpuOk = true;
        } else {
          this.fallbackReason = "WebGPU adapter unsupported";
        }
      } catch (err) {
        this.fallbackReason = err?.message || "WebGPU init failed";
        try {
          gpuEngine?.dispose();
        } catch (_) {}
      }
    } else {
      this.fallbackReason = "Browser has no navigator.gpu";
    }

    // 2. Fallback to WebGL 2
    if (!webgpuOk) {
      try {
        this.engine = new B.Engine(
          this.canvas,
          true,
          {
            preserveDrawingBuffer: true, // Needed for clean summit photo & certificate export
            stencil: true,
            antialias: true,
            powerPreference: "high-performance",
            disableWebGL2Support: false,
          },
          true
        );
        const ver = this.engine.webGLVersion;
        this.backend = ver >= 2 ? "WebGL 2" : "WebGL 1";
      } catch (err) {
        throw new Error(
          `無法初始化 WebGPU 或 WebGL 2 渲染後端。WebGPU 原因：${this.fallbackReason || "不支援"}；WebGL 原因：${err?.message || err}`
        );
      }
    }

    // Detect mobile/low-DPI device for sensible initial quality budget
    const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (isTouch) {
      this.setQuality("medium");
    }

    this.scene = new B.Scene(this.engine);
    this.scene.useRightHandedSystem = false; // Standard Babylon LH; World Z=North, X=East, Y=Up maps cleanly!
    this.scene.collisionsEnabled = false; // We use deterministic custom swept terrain/route collision
    this.scene.skipPointerMovePicking = true;
    this.scene.autoClear = true;
    this.scene.clearColor = new B.Color4(0.05, 0.08, 0.14, 1);

    // Fog baseline (driven dynamically by multi-altitude weather)
    this.scene.fogMode = B.Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.00008;
    this.scene.fogColor = new B.Color3(0.65, 0.76, 0.88);

    window.addEventListener("resize", () => this.engine?.resize());
    document.addEventListener("visibilitychange", () => {
      this.isPageHidden = document.hidden;
      if (!document.hidden) {
        this._lastNow = performance.now();
      }
    });

    return { backend: this.backend, fallbackReason: this.fallbackReason };
  }

  setQuality(level) {
    this.quality = level;
    if (!this.engine) return;
    if (level === "high") {
      this.engine.setHardwareScalingLevel(Math.max(1 / (window.devicePixelRatio || 1), 0.75));
    } else if (level === "medium") {
      this.engine.setHardwareScalingLevel(1.0);
    } else {
      this.engine.setHardwareScalingLevel(1.35);
    }
  }

  onUpdate(fn) {
    this._onUpdateCallbacks.push(fn);
  }

  startLoop() {
    this._lastNow = performance.now();
    this.engine.runRenderLoop(() => {
      const now = performance.now();
      const rawDtMs = now - this._lastNow;
      this._lastNow = now;

      if (this.isPageHidden) return;

      // Clamp real dt to prevent physics explosion after tab switch (Q77)
      const dt = Math.min(rawDtMs / 1000, 0.06);

      // Telemetry tracking
      this.frameTimesMs.push(rawDtMs);
      if (this.frameTimesMs.length > this.maxSamples) this.frameTimesMs.shift();
      if (rawDtMs > 50) this.jankCount++;

      for (let i = 0; i < this._onUpdateCallbacks.length; i++) {
        this._onUpdateCallbacks[i](dt);
      }

      if (this.scene && this.scene.activeCamera) {
        this.scene.render();
      }
    });
  }

  getTelemetry() {
    const arr = [...this.frameTimesMs].sort((a, b) => a - b);
    const len = arr.length || 1;
    const medianMs = arr[Math.floor(len * 0.5)] || 16.6;
    const p95Ms = arr[Math.floor(len * 0.95)] || 16.6;
    const fps = this.engine ? Math.round(this.engine.getFps()) : 0;
    const mem = performance && performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
    return {
      backend: this.backend,
      fallbackReason: this.fallbackReason,
      quality: this.quality,
      fps,
      medianMs: Math.round(medianMs * 10) / 10,
      p95Ms: Math.round(p95Ms * 10) / 10,
      jankCount: this.jankCount,
      width: this.canvas.width,
      height: this.canvas.height,
      meshes: this.scene ? this.scene.meshes.length : 0,
      activeMeshes: this.scene ? this.scene.getActiveMeshes().length : 0,
      heapMB: mem,
    };
  }

  captureScreenshotDataUrl() {
    if (!this.canvas) return null;
    try {
      this.scene?.render();
      return this.canvas.toDataURL("image/png");
    } catch (_) {
      return null;
    }
  }
}
