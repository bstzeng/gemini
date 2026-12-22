/**
 * Player Climber Controller, Articulated Avatar, Auto-Gear Progression,
 * 3 Camera Modes (First / Third / Free), 3 Driving Modes (Manual / Semi / Auto),
 * Swept Terrain/Ladder/Ice-Wall Collision, Fall & Fixed-Rope Arrest, and Free Explore Flight.
 */

import { clamp, lerp, speedFactorForElevation } from "../engine/math.js";

export class PlayerController {
  constructor(scene, canvas, routeQuery, terrain, floatingOrigin, audio) {
    this.scene = scene;
    this.canvas = canvas;
    this.route = routeQuery;
    this.terrain = terrain;
    this.origin = floatingOrigin;
    this.audio = audio;

    const B = window.BABYLON;
    const startPt = routeQuery.points[0];

    // Double-precision absolute world state (NEVER stores floating origin offsets)
    this.worldPos = { x: startPt.x, y: startPt.y, z: startPt.z };
    this.yaw = startPt.yaw ?? Math.atan2(routeQuery.points[1].x - startPt.x, routeQuery.points[1].z - startPt.z);
    this.pitch = 0.08;
    this.routeS = 0;
    this.direction = 1; // +1 ascending EBC->Summit, -1 descending Summit->EBC
    this.velocityY = 0;
    this.onGround = true;

    // Modes
    this.gameMode = "expedition"; // expedition | explore
    this.driveMode = "manual"; // manual | semi | auto
    this.cameraMode = "third"; // first | third | free
    this.semiPausedReason = null;

    // Physical action & gear state
    this.currentSurface = "gravel";
    this.currentAction = "walk";
    this.gearZone = "ebc";
    this.clippedToRope = false;
    this.crouching = false;
    this.squeezing = false;

    // Fall & Rope Arrest state (Q24, Q28)
    this.safePoint = { x: startPt.x, y: startPt.y, z: startPt.z, s: 0 };
    this.fallState = { active: false, arrested: false, timer: 0, startY: 0 };

    // Camera shake (reducible, Q43)
    this.shakeIntensity = 0;
    this.reduceShake = false;

    // Free Camera independent world position
    this.freeCamPos = { x: startPt.x, y: startPt.y + 12, z: startPt.z - 18 };
    this.freeCamYaw = this.yaw;
    this.freeCamPitch = -0.15;

    // Input states (Keyboard + Mouse + Touch Joystick)
    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.touchJumpQueued = false;
    this.isDraggingLook = false;
    this.lastPointer = { x: 0, y: 0 };
    this.inputBlockedByUI = false;

    // Stride & step audio accumulator
    this.stridePhase = 0;
    this.stepDistAccum = 0;
    this.lastMovedRealTime = performance.now();
    this.isMoving = false;

    // Event hooks
    this.onEventsCrossed = null; // callback(anchorsArray)
    this.onStatusToast = null; // callback(text, icon)
    this.onFallReset = null; // callback(wasArrested)

    // Setup Babylon Camera & Avatar
    this.camera = new B.UniversalCamera("everestMainCam", new B.Vector3(0, 2, -6), scene);
    this.camera.minZ = 0.12;
    this.camera.maxZ = 220000; // See 150km Himalayan peaks!
    this.camera.fov = 0.92;
    scene.activeCamera = this.camera;

    this._buildAvatarMesh();
    this._bindInputs();
  }

  _buildAvatarMesh() {
    const B = window.BABYLON;
    this.avatarRoot = new B.TransformNode("playerAvatarRoot", this.scene);

    // Materials swapped automatically by gear zone (Q38)
    this.jacketMat = new B.StandardMaterial("playerJacketMat", this.scene);
    this.jacketMat.diffuseColor = new B.Color3(0.14, 0.44, 0.72); // EBC blue down jacket

    this.pantsMat = new B.StandardMaterial("playerPantsMat", this.scene);
    this.pantsMat.diffuseColor = new B.Color3(0.16, 0.18, 0.22);

    this.gearMat = new B.StandardMaterial("playerGearMat", this.scene);
    this.gearMat.diffuseColor = new B.Color3(0.95, 0.76, 0.14);

    this.skinMat = new B.StandardMaterial("playerSkinMat", this.scene);
    this.skinMat.diffuseColor = new B.Color3(0.84, 0.68, 0.56);

    // Torso
    this.torso = B.MeshBuilder.CreateBox("pTorso", { width: 0.48, height: 0.62, depth: 0.28 }, this.scene);
    this.torso.position.y = 1.15;
    this.torso.material = this.jacketMat;
    this.torso.parent = this.avatarRoot;

    // Backpack + O2 Cylinder (visible above 7,500m, Q36)
    this.pack = B.MeshBuilder.CreateBox("pPack", { width: 0.36, height: 0.52, depth: 0.22 }, this.scene);
    this.pack.position.set(0, 1.18, -0.24);
    this.pack.material = this.pantsMat;
    this.pack.parent = this.avatarRoot;

    this.o2Tank = B.MeshBuilder.CreateCylinder("pO2Tank", { diameter: 0.15, height: 0.54, tessellation: 10 }, this.scene);
    this.o2Tank.position.set(0.08, 1.24, -0.34);
    const o2Mat = new B.StandardMaterial("pO2Mat", this.scene);
    o2Mat.diffuseColor = new B.Color3(0.92, 0.46, 0.12);
    this.o2Tank.material = o2Mat;
    this.o2Tank.parent = this.avatarRoot;
    this.o2Tank.setEnabled(false);

    // Head + Helmet + Oxygen Mask
    this.head = B.MeshBuilder.CreateSphere("pHead", { diameter: 0.28 }, this.scene);
    this.head.position.y = 1.62;
    this.head.material = this.skinMat;
    this.head.parent = this.avatarRoot;

    this.helmet = B.MeshBuilder.CreateSphere("pHelmet", { diameter: 0.32, slice: 0.65 }, this.scene);
    this.helmet.position.y = 1.66;
    this.helmet.material = this.gearMat;
    this.helmet.parent = this.avatarRoot;
    this.helmet.setEnabled(false);

    this.o2Mask = B.MeshBuilder.CreateBox("pO2Mask", { width: 0.15, height: 0.12, depth: 0.14 }, this.scene);
    this.o2Mask.position.set(0, 1.58, 0.14);
    this.o2Mask.material = this.pantsMat;
    this.o2Mask.parent = this.avatarRoot;
    this.o2Mask.setEnabled(false);

    // Limbs (for 3rd-person stride & 1st-person look-down boots/gloves/poles, Q15)
    this.leftLeg = B.MeshBuilder.CreateBox("pLeftLeg", { width: 0.17, height: 0.82, depth: 0.19 }, this.scene);
    this.leftLeg.position.set(-0.13, 0.41, 0);
    this.leftLeg.material = this.pantsMat;
    this.leftLeg.parent = this.avatarRoot;

    this.rightLeg = B.MeshBuilder.CreateBox("pRightLeg", { width: 0.17, height: 0.82, depth: 0.19 }, this.scene);
    this.rightLeg.position.set(0.13, 0.41, 0);
    this.rightLeg.material = this.pantsMat;
    this.rightLeg.parent = this.avatarRoot;

    this.leftArm = B.MeshBuilder.CreateBox("pLeftArm", { width: 0.14, height: 0.58, depth: 0.15 }, this.scene);
    this.leftArm.position.set(-0.33, 1.12, 0.04);
    this.leftArm.material = this.jacketMat;
    this.leftArm.parent = this.avatarRoot;

    this.rightArm = B.MeshBuilder.CreateBox("pRightArm", { width: 0.14, height: 0.58, depth: 0.15 }, this.scene);
    this.rightArm.position.set(0.33, 1.12, 0.04);
    this.rightArm.material = this.jacketMat;
    this.rightArm.parent = this.avatarRoot;

    // Trekking Poles / Ice Axe (visible in both 1st & 3rd person, Q15, Q29)
    this.poleL = B.MeshBuilder.CreateCylinder("pPoleL", { diameter: 0.025, height: 1.25 }, this.scene);
    this.poleL.position.set(-0.38, 0.62, 0.24);
    this.poleL.rotation.x = 0.22;
    this.poleL.parent = this.avatarRoot;

    this.poleR = B.MeshBuilder.CreateCylinder("pPoleR", { diameter: 0.025, height: 1.25 }, this.scene);
    this.poleR.position.set(0.38, 0.62, 0.24);
    this.poleR.rotation.x = 0.22;
    this.poleR.parent = this.avatarRoot;

    // Grounded Self-Shadow Disc (always visible when looking down in 1st person, Q15)
    this.shadowDisc = B.MeshBuilder.CreateDisc("pSelfShadow", { radius: 0.52, tessellation: 16 }, this.scene);
    this.shadowDisc.rotation.x = Math.PI / 2;
    this.shadowDisc.position.y = 0.04;
    const shMat = new B.StandardMaterial("pShadowMat", this.scene);
    shMat.diffuseColor = new B.Color3(0, 0, 0);
    shMat.alpha = 0.34;
    shMat.disableLighting = true;
    this.shadowDisc.material = shMat;
    this.shadowDisc.parent = this.avatarRoot;
    this.shadowDisc.isPickable = false;

    this.avatarRoot.getChildMeshes().forEach((m) => (m.isPickable = false));
  }

  _bindInputs() {
    window.addEventListener("keydown", (e) => {
      this.audio?.unlock();
      if (this.inputBlockedByUI) return;
      const code = e.code;
      this.keys.add(code);
      if (code === "Space") this.touchJumpQueued = true;
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
      this.isDraggingLook = false;
    });

    // Mouse drag look on canvas
    this.canvas.addEventListener("pointerdown", (e) => {
      this.audio?.unlock();
      if (this.inputBlockedByUI) return;
      if (e.button === 0 || e.pointerType === "touch") {
        this.isDraggingLook = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDraggingLook || this.inputBlockedByUI) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      const sens = 0.0042;
      if (this.cameraMode === "free") {
        this.freeCamYaw += dx * sens;
        this.freeCamPitch = clamp(this.freeCamPitch - dy * sens, -1.35, 1.35);
      } else {
        this.yaw += dx * sens;
        this.pitch = clamp(this.pitch - dy * sens, -1.25, 1.15);
      }
    });

    window.addEventListener("pointerup", () => {
      this.isDraggingLook = false;
    });
  }

  setCameraMode(mode) {
    const prev = this.cameraMode;
    this.cameraMode = mode;
    if (mode === "free" && prev !== "free") {
      this.freeCamPos = {
        x: this.worldPos.x - Math.sin(this.yaw) * 14,
        y: this.worldPos.y + 8,
        z: this.worldPos.z - Math.cos(this.yaw) * 14,
      };
      this.freeCamYaw = this.yaw;
      this.freeCamPitch = -0.22;
    }
    // Hide head/torso blocking camera in 1st person while keeping boots, hands, poles & shadow visible! (Q15)
    const hideUpper = mode === "first";
    this.head.isVisible = !hideUpper;
    this.helmet.isVisible = !hideUpper;
    this.o2Mask.isVisible = !hideUpper;
    this.torso.isVisible = !hideUpper;
    this.pack.isVisible = !hideUpper;
    this.o2Tank.isVisible = !hideUpper;
  }

  cycleCameraMode() {
    const order = ["third", "first", "free"];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.setCameraMode(next);
    return next;
  }

  setDriveMode(mode) {
    this.driveMode = mode;
    this.semiPausedReason = null;
    if (mode !== "manual") {
      // Snap routeS cleanly to nearest point on route so auto-follow never stalls
      const nearest = this.route.findNearest(this.worldPos.x, this.worldPos.z, this.routeS);
      this.routeS = nearest.s;
    }
  }

  cycleDriveMode() {
    const order = ["manual", "semi", "auto"];
    const next = order[(order.indexOf(this.driveMode) + 1) % order.length];
    this.setDriveMode(next);
    return next;
  }

  setDirection(dir) {
    this.direction = dir >= 0 ? 1 : -1;
    const target = this.route.sampleAtS(clamp(this.routeS + this.direction * 12, 0, this.route.totalLength));
    this.yaw = Math.atan2(target.x - this.worldPos.x, target.z - this.worldPos.z);
  }

  teleportToS(s, updateSafe = true) {
    const sample = this.route.sampleAtS(s);
    this.routeS = sample.s;
    this.worldPos.x = sample.x;
    this.worldPos.y = sample.y;
    this.worldPos.z = sample.z;
    this.yaw = this.direction >= 0 ? sample.yaw : sample.yaw + Math.PI;
    this.velocityY = 0;
    this.onGround = true;
    this.fallState.active = false;
    this.semiPausedReason = null;
    if (updateSafe) {
      this.safePoint = { x: sample.x, y: sample.y, z: sample.z, s: sample.s };
    }
    this._syncGearForZone(sample.gearZone);
  }

  _syncGearForZone(zone) {
    if (this.gearZone === zone) return;
    this.gearZone = zone;
    const B = window.BABYLON;
    if (zone === "ebc") {
      this.jacketMat.diffuseColor = new B.Color3(0.14, 0.44, 0.72);
      this.helmet.setEnabled(false);
      this.o2Tank.setEnabled(false);
      this.o2Mask.setEnabled(false);
    } else if (zone === "icefall" || zone === "cwm" || zone === "high_camp") {
      this.jacketMat.diffuseColor = new B.Color3(0.92, 0.42, 0.12); // High-vis alpine shell
      this.helmet.setEnabled(true);
      this.o2Tank.setEnabled(false);
      this.o2Mask.setEnabled(false);
    } else if (zone === "summit_suit") {
      this.jacketMat.diffuseColor = new B.Color3(0.86, 0.15, 0.18); // 8000m red down suit
      this.pantsMat.diffuseColor = new B.Color3(0.86, 0.15, 0.18);
      this.helmet.setEnabled(true);
      this.o2Tank.setEnabled(true);
      this.o2Mask.setEnabled(false);
    } else if (zone === "summit_oxygen") {
      this.jacketMat.diffuseColor = new B.Color3(0.88, 0.14, 0.18);
      this.pantsMat.diffuseColor = new B.Color3(0.88, 0.14, 0.18);
      this.helmet.setEnabled(true);
      this.o2Tank.setEnabled(true);
      this.o2Mask.setEnabled(true);
    }
  }

  getManualMoveInput() {
    if (this.inputBlockedByUI) return { fwd: 0, right: 0, up: 0, sprint: false };
    let fwd = 0;
    let right = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) fwd += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) fwd -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) right += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) right -= 1;

    // Combine touch joystick
    fwd += this.touchMove.y;
    right += this.touchMove.x;

    let up = 0;
    if (this.keys.has("KeyE") || this.keys.has("Space")) up += 1;
    if (this.keys.has("KeyQ") || this.keys.has("KeyC")) up -= 1;

    const mag = Math.hypot(fwd, right);
    if (mag > 1) {
      fwd /= mag;
      right /= mag;
    }
    const sprint = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    return { fwd, right, up, sprint };
  }

  /**
   * Main per-frame simulation update. Returns { distanceMovedM, gainM, simDeltaSec, routeSample }.
   */
  update(realDt, timeScale, isPaused) {
    const result = { distanceMovedM: 0, gainM: 0, simDeltaSec: 0, routeSample: this.route.sampleAtS(this.routeS) };
    if (isPaused) {
      this._updateCameraAndAvatar(realDt);
      return result;
    }

    const input = this.getManualMoveInput();
    const hasManualInput = Math.abs(input.fwd) > 0.08 || Math.abs(input.right) > 0.08;

    // 1. Free Camera movement (independent of player climber! Q4)
    if (this.cameraMode === "free") {
      const flySpeed = (input.sprint ? 160 : 48) * realDt;
      const sinY = Math.sin(this.freeCamYaw);
      const cosY = Math.cos(this.freeCamYaw);
      this.freeCamPos.x += (sinY * input.fwd + cosY * input.right) * flySpeed;
      this.freeCamPos.z += (cosY * input.fwd - sinY * input.right) * flySpeed;
      this.freeCamPos.y += input.up * flySpeed;
      // Keep above terrain
      const floor = this.terrain.sampleTerrain(this.freeCamPos.x, this.freeCamPos.z).elev + 2;
      if (this.freeCamPos.y < floor) this.freeCamPos.y = floor;
    }

    // 2. Free Exploration Flight Mode (Q10: free flight, no death, never alters main progress)
    if (this.gameMode === "explore" && this.cameraMode !== "free") {
      const flySpeed = (input.sprint ? 260 : 75) * realDt;
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      this.worldPos.x += (sinY * input.fwd + cosY * input.right) * flySpeed;
      this.worldPos.z += (cosY * input.fwd - sinY * input.right) * flySpeed;
      this.worldPos.y += input.up * flySpeed;
      const floor = this.terrain.sampleTerrain(this.worldPos.x, this.worldPos.z).elev + 1.5;
      if (this.worldPos.y < floor) this.worldPos.y = floor;
      const near = this.route.findNearest(this.worldPos.x, this.worldPos.z, this.routeS);
      this.routeS = near.s;
      this.isMoving = hasManualInput || Math.abs(input.up) > 0.05;
      this._updateCameraAndAvatar(realDt);
      result.routeSample = near.sample;
      return result;
    }

    // 3. Fall & Fixed-Rope Arrest Animation (Q24, Q28)
    if (this.fallState.active) {
      this.fallState.timer += realDt;
      if (this.fallState.arrested) {
        // Rope catches the climber after 0.45s and swings back smoothly
        if (this.fallState.timer < 0.45) {
          this.worldPos.y -= 7.5 * realDt;
        } else if (this.fallState.timer < 1.35) {
          const t = (this.fallState.timer - 0.45) / 0.9;
          this.worldPos.x = lerp(this.worldPos.x, this.safePoint.x, t * 0.25);
          this.worldPos.y = lerp(this.worldPos.y, this.safePoint.y, t * 0.25);
          this.worldPos.z = lerp(this.worldPos.z, this.safePoint.z, t * 0.25);
        } else {
          this._finishFallRecovery(true);
        }
      } else {
        if (this.fallState.timer < 1.1) {
          this.worldPos.y -= 12 * realDt;
        } else {
          this._finishFallRecovery(false);
        }
      }
      this._updateCameraAndAvatar(realDt);
      return result;
    }

    // 4. Player manual takeover when in Semi/Auto (except while in Free Cam watching the team, Q23)
    if (this.cameraMode !== "free" && hasManualInput && this.driveMode !== "manual") {
      this.driveMode = "manual";
      this.semiPausedReason = null;
      this.onStatusToast?.("已偵測手動輸入，控制權交還給你", "🧭");
    }

    const baseSpeed = this.route.data.baseWalkSpeedMs || 1.25;
    const elevFactor = speedFactorForElevation(this.worldPos.y);
    const prevY = this.worldPos.y;
    const prevS = this.routeS;

    // 5. Auto / Semi-Auto Continuous 3D Arc-Length Integration (60x sub-step safe!)
    if (this.driveMode === "auto" || this.driveMode === "semi") {
      const targetEndS = this.direction > 0 ? this.route.totalLength : 0;
      const remaining = Math.abs(targetEndS - this.routeS);
      if (remaining < 0.4) {
        this.isMoving = false;
      } else if (this.driveMode === "semi" && this.semiPausedReason) {
        this.isMoving = false;
      } else {
        const effSpeed = baseSpeed * elevFactor;
        const simDt = realDt * timeScale;
        const totalStep = Math.min(remaining, effSpeed * simDt);
        // Sub-step every <= 10m so high speed (60x) NEVER misses ladders, ropes, camps, or summit!
        const subSteps = Math.max(1, Math.ceil(totalStep / 10));
        const dsEach = (totalStep / subSteps) * this.direction;

        let movedTotal = 0;
        let stoppedEarly = false;

        for (let k = 0; k < subSteps; k++) {
          const nextS = clamp(this.routeS + dsEach, 0, this.route.totalLength);
          const nextSample = this.route.sampleAtS(nextS);

          // Semi-auto pauses right before horizontal/vertical ladders & climbable ice walls (Section 4)
          if (
            this.driveMode === "semi" &&
            (nextSample.action === "ladder_h" || nextSample.action === "ladder_v" || nextSample.action === "ice_climb")
          ) {
            this.semiPausedReason = nextSample.action === "ladder_h" ? "鋁梯路段" : "攀爬冰壁路段";
            this.onStatusToast?.(`半自動於「${this.semiPausedReason}」前暫停，請按 W 親自通過或切全自動`, "🪜");
            stoppedEarly = true;
            break;
          }

          const crossed = this.route.getEventsInRange(this.routeS, nextS);
          this.routeS = nextS;
          movedTotal += Math.abs(dsEach);

          if (crossed.length > 0 && this.onEventsCrossed) {
            const shouldPauseStep = this.onEventsCrossed(crossed);
            if (shouldPauseStep) {
              stoppedEarly = true;
              break;
            }
          }
        }

        const sample = this.route.sampleAtS(this.routeS);
        this.worldPos.x = sample.x;
        this.worldPos.y = sample.y + (sample.action === "ladder_h" ? 0.14 : 0);
        this.worldPos.z = sample.z;
        // Smoothly steer camera yaw toward route tangent while allowing gentle look-around
        const routeYaw = this.direction >= 0 ? sample.yaw : sample.yaw + Math.PI;
        if (!this.isDraggingLook) {
          let diff = routeYaw - this.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.yaw += diff * Math.min(1, realDt * 4.5);
        }

        this.safePoint = { x: sample.x, y: sample.y, z: sample.z, s: sample.s };
        this._applyRouteMetadata(sample);
        this.isMoving = movedTotal > 0.001 && !stoppedEarly;
        result.distanceMovedM = movedTotal;
        result.gainM = Math.max(0, this.worldPos.y - prevY);
        result.simDeltaSec = movedTotal / Math.max(0.1, effSpeed);
        result.routeSample = sample;
      }
    } else if (this.cameraMode !== "free") {
      // 6. Manual 3D Movement + Swept Terrain/Ladder/Ice-Wall Collision
      const near = this.route.findNearest(this.worldPos.x, this.worldPos.z, this.routeS);
      const sample = near.sample;
      this._applyRouteMetadata(sample);

      const sprintMult = input.sprint ? 1.85 : 1.0;
      const effSpeed = baseSpeed * elevFactor * sprintMult;
      const moveScale = Math.min(timeScale, 15); // Manual walking caps practical control speed at 15x so user stays in control
      const speed = effSpeed * moveScale;

      // Special Vertical Ladder / Ice Wall climbing mode: holding W climbs up along route, S down-climbs! (Q27)
      const onVerticalClimb =
        (sample.action === "ladder_v" || sample.action === "ice_climb") && near.lateralDist < 4.5;

      if (onVerticalClimb && Math.abs(input.fwd) > 0.08) {
        const climbStep = input.fwd * effSpeed * Math.min(timeScale, 8) * realDt * this.direction;
        const nextS = clamp(near.s + climbStep, 0, this.route.totalLength);
        const crossed = this.route.getEventsInRange(this.routeS, nextS);
        this.routeS = nextS;
        const nextPt = this.route.sampleAtS(nextS);
        this.worldPos.x = nextPt.x;
        this.worldPos.y = nextPt.y;
        this.worldPos.z = nextPt.z;
        this.safePoint = { x: nextPt.x, y: nextPt.y, z: nextPt.z, s: nextS };
        if (crossed.length > 0) this.onEventsCrossed?.(crossed);
        this.isMoving = true;
        result.distanceMovedM = Math.abs(climbStep);
        result.gainM = Math.max(0, this.worldPos.y - prevY);
        result.simDeltaSec = Math.abs(climbStep) / Math.max(0.1, effSpeed);
        result.routeSample = nextPt;
      } else {
        // Standard 3D horizontal movement + jump + swept step-up collision
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        const moveX = (sinY * input.fwd + cosY * input.right) * speed * realDt;
        const moveZ = (cosY * input.fwd - sinY * input.right) * speed * realDt;

        const candX = this.worldPos.x + moveX;
        const candZ = this.worldPos.z + moveZ;

        // Check horizontal aluminum ladder bridge support (Q26)
        const nearCand = this.route.findNearest(candX, candZ, this.routeS);
        const onLadderBridge = nearCand.sample.action === "ladder_h" && nearCand.lateralDist < 2.2;
        const ground = this.terrain.sampleWalkableHeight(candX, candZ, onLadderBridge);

        // Jump
        if (this.touchJumpQueued && this.onGround) {
          this.velocityY = 5.4;
          this.onGround = false;
        }
        this.touchJumpQueued = false;

        this.worldPos.x = candX;
        this.worldPos.z = candZ;

        // Gravity & auto step-over small obstacles (Q30)
        if (!this.onGround) {
          this.velocityY -= 14.5 * realDt;
          this.worldPos.y += this.velocityY * realDt;
          if (this.worldPos.y <= ground.elev) {
            this.worldPos.y = ground.elev;
            this.velocityY = 0;
            this.onGround = true;
          }
        } else {
          const drop = this.worldPos.y - ground.elev;
          if (drop > 2.8) {
            // Stepped into a crevasse or off a knife-edge cliff! Trigger fall/rope arrest (Q24)
            this._triggerFall(this.clippedToRope);
          } else {
            this.worldPos.y = lerp(this.worldPos.y, ground.elev, Math.min(1, realDt * 18));
          }
        }

        // Check crevasse deep drop
        if (ground.inCrevasse && nearCand.sample.y - this.worldPos.y > 4.2) {
          this._triggerFall(this.clippedToRope);
        }

        // Update routeS & safePoint when close to valid route corridor
        if (nearCand.lateralDist < 24 && !ground.inCrevasse) {
          const crossed = this.route.getEventsInRange(prevS, nearCand.s);
          this.routeS = nearCand.s;
          this.safePoint = { x: nearCand.sample.x, y: nearCand.sample.y, z: nearCand.sample.z, s: nearCand.s };
          if (crossed.length > 0) this.onEventsCrossed?.(crossed);
        }

        const movedH = Math.hypot(moveX, moveZ);
        this.isMoving = movedH > 0.002;
        result.distanceMovedM = movedH;
        result.gainM = Math.max(0, this.worldPos.y - prevY);
        result.simDeltaSec = this.isMoving ? movedH / Math.max(0.1, effSpeed) : realDt * timeScale * 0.25;
        result.routeSample = nearCand.sample;
      }
    }

    // Update stride & surface footstep audio (Q58)
    if (this.isMoving) {
      this.lastMovedRealTime = performance.now();
      this.stridePhase += realDt * 7.5;
      this.stepDistAccum += Math.min(result.distanceMovedM, 1.8);
      if (this.stepDistAccum >= 0.85) {
        this.stepDistAccum = 0;
        this.audio?.playSurfaceStep(this.currentSurface);
      }
    }

    this._updateCameraAndAvatar(realDt);
    return result;
  }

  _applyRouteMetadata(sample) {
    this.currentSurface = sample.surface;
    this.currentAction = sample.action;
    this.crouching = sample.action === "crouch";
    this.squeezing = sample.action === "squeeze";

    const wantClip = Boolean(sample.fixedRope);
    if (wantClip !== this.clippedToRope) {
      this.clippedToRope = wantClip;
      this.audio?.playRopeClip(wantClip);
    }
    this._syncGearForZone(sample.gearZone);
  }

  _triggerFall(hasRope) {
    if (this.fallState.active) return;
    this.fallState = { active: true, arrested: hasRope, timer: 0, startY: this.worldPos.y };
    this.audio?.playRopeClip(true);
    this.onStatusToast?.(
      hasRope ? "失足滑落！固定繩安全扣即時攔住墜落，正在拉回路線…" : "失足墜落！即將返回最近安全點（不損失進度）",
      hasRope ? "🪢" : "⚠️"
    );
  }

  _finishFallRecovery(wasArrested) {
    this.fallState.active = false;
    this.worldPos.x = this.safePoint.x;
    this.worldPos.y = this.safePoint.y;
    this.worldPos.z = this.safePoint.z;
    this.routeS = this.safePoint.s;
    this.velocityY = 0;
    this.onGround = true;
    this.onFallReset?.(wasArrested);
  }

  triggerShake(intensity = 0.35) {
    if (this.reduceShake) intensity *= 0.25;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  _updateCameraAndAvatar(realDt) {
    // Update floating origin smoothly based on active viewer world coordinates
    const focus = this.cameraMode === "free" ? this.freeCamPos : this.worldPos;
    this.origin.updateFocus(focus.x, focus.y, focus.z);

    // Position player avatar in local floating-origin coordinates
    const pLocal = this.origin.toLocal(this.worldPos.x, this.worldPos.y, this.worldPos.z);
    this.avatarRoot.position.copyFrom(pLocal);
    this.avatarRoot.rotation.y = this.yaw;

    // Auto crouch / squeeze posture (Q30)
    const targetScaleY = this.crouching ? 0.72 : 1.0;
    const targetScaleX = this.squeezing ? 0.75 : 1.0;
    this.avatarRoot.scaling.y = lerp(this.avatarRoot.scaling.y, targetScaleY, Math.min(1, realDt * 8));
    this.avatarRoot.scaling.x = lerp(this.avatarRoot.scaling.x, targetScaleX, Math.min(1, realDt * 8));

    // Articulated limb swing
    const swing = this.isMoving ? Math.sin(this.stridePhase) * 0.42 : 0;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -swing * 0.75;
    this.rightArm.rotation.x = swing * 0.75;
    this.poleL.rotation.x = 0.22 - swing * 0.35;
    this.poleR.rotation.x = 0.22 + swing * 0.35;

    // Camera shake decay
    let sx = 0,
      sy = 0;
    if (this.shakeIntensity > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeIntensity;
      sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - realDt * 0.35);
    }

    if (this.cameraMode === "first") {
      const eyeH = this.crouching ? 1.12 : 1.62;
      this.camera.position.set(pLocal.x + sx, pLocal.y + eyeH + sy, pLocal.z);
      this.camera.rotation.set(-this.pitch, this.yaw, 0);
    } else if (this.cameraMode === "third") {
      const dist = 5.4;
      const height = 2.55 - Math.sin(this.pitch) * 2.2;
      const horiz = Math.cos(this.pitch) * dist;
      const camX = pLocal.x - Math.sin(this.yaw) * horiz + sx;
      const camZ = pLocal.z - Math.cos(this.yaw) * horiz;
      const camY = pLocal.y + clamp(height, 1.0, 5.2) + sy;

      // Ensure 3rd-person camera never clips below terrain
      const camWorld = this.origin.toWorld(camX, camY, camZ);
      const camFloor = this.terrain.sampleTerrain(camWorld.x, camWorld.z).elev + 0.75;
      const safeCamY = Math.max(camY, camFloor - this.origin.oy);

      this.camera.position.set(camX, safeCamY, camZ);
      this.camera.setTarget(new window.BABYLON.Vector3(pLocal.x, pLocal.y + 1.45, pLocal.z));
    } else {
      // Free camera
      const fLocal = this.origin.toLocal(this.freeCamPos.x, this.freeCamPos.y, this.freeCamPos.z);
      this.camera.position.set(fLocal.x + sx, fLocal.y + sy, fLocal.z);
      this.camera.rotation.set(-this.freeCamPitch, this.freeCamYaw, 0);
    }
  }
}
