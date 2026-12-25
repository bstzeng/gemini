/**
 * RCTP Tower ATC Core Simulation Engine (Pure JS, zero DOM/Three.js dependencies)
 *
 * Implements:
 * - Full one-stop ATC flow: Approach <-> Tower <-> Ground <-> Departure with 1-tap Handoffs
 * - Automatic single-direction taxi routing + automatic same-direction spacing + explicit Runway Crossing Holds
 * - 4 Safety Rules: Wake Turbulence timer, Runway Incursion/Crossing safety intervention,
 *   Approach Separation warning & auto Go-Around, Manual/Auto Go-Around pattern
 * - Pure score deduction without hard Game Over (automatic safety intervention)
 * - Emergencies: MAYDAY priority landing, LOW_FUEL timer, RUNWAY_FOD 60-65s closure + inspection/fire vehicles
 * - AI Copilot (aiGround, aiApproach, aiFullSpectate)
 * - Interactive Tutorial step tracker for Stage 1
 */

import {
  AIRPORT,
  AIRLINES,
  AIRCRAFT_TYPES,
  WEATHER_PRESETS,
  DIFFICULTY_PRESETS,
  getRunwayLabel,
  getRunwayDirectionSign,
  getRunwayHeading
} from '../data/rctpData.js';

export const SEATS = {
  APP: 'APP',
  TWR: 'TWR',
  GND: 'GND',
  DEP: 'DEP'
};

export const STATES = {
  // Arrival flow
  APP_FAR: 'APP_FAR',
  APP_HANDOFF_TWR: 'APP_HANDOFF_TWR',
  FINAL: 'FINAL',
  LANDING_ROLL: 'LANDING_ROLL',
  EXITING_RWY: 'EXITING_RWY',
  WAIT_HANDOFF_GND: 'WAIT_HANDOFF_GND',
  TAXI_TO_GATE: 'TAXI_TO_GATE',
  HOLD_CROSS_RWY: 'HOLD_CROSS_RWY',
  GO_AROUND: 'GO_AROUND',
  PARKED_DONE: 'PARKED_DONE',

  // Departure flow
  AT_GATE: 'AT_GATE',
  PUSHING_BACK: 'PUSHING_BACK',
  PUSHBACK_DONE: 'PUSHBACK_DONE',
  TAXI_TO_RWY: 'TAXI_TO_RWY',
  HOLD_SHORT_RWY: 'HOLD_SHORT_RWY',
  READY_FOR_TWR: 'READY_FOR_TWR',
  LINING_UP: 'LINING_UP',
  LINED_UP: 'LINED_UP',
  TAKEOFF_ROLL: 'TAKEOFF_ROLL',
  CLIMB_OUT: 'CLIMB_OUT',
  DEPARTED_DONE: 'DEPARTED_DONE'
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function runwayThresholdX(dir) {
  // Landing touchdown / takeoff start end
  return dir === '05' ? -760 : 760;
}

function runwayOppositeX(dir) {
  return dir === '05' ? 760 : -760;
}

/**
 * Builds an automatic ground waypoint route from (startX, startZ) to target gate or runway hold-short.
 * Waypoints may have `crossRunway: 'N' | 'S'` on the node right BEFORE crossing a runway!
 */
function buildTaxiToRunwayRoute(gate, runwayId, dir) {
  const pts = [];
  const startX = gate.x;
  const startZ = gate.pushZ;
  const targetRwy = AIRPORT.runways[runwayId];
  const holdX = runwayThresholdX(dir);
  const holdZ = targetRwy.taxiInnerZ; // Hold-short side facing terminals

  if (gate.side === 'CARGO') {
    // Cargo sits north of Runway N (z = -402). Must cross Runway N at cargoCrossX!
    const crossX = Math.abs(startX - -440) < Math.abs(startX - 440) ? -440 : 440;
    pts.push({ x: crossX, z: -395 });
    // Hold short north of Runway N before crossing!
    pts.push({ x: crossX, z: -356, crossRunway: 'N', crossToZ: -264 });
    pts.push({ x: crossX, z: -215 });

    if (runwayId === 'N') {
      pts.push({ x: holdX, z: -215 });
      pts.push({ x: holdX, z: -252, finalHold: true });
    } else {
      // Cross-field via west or east connector around terminals to South taxiway
      const cfX = crossX < 0 ? AIRPORT.crossFieldX.W : AIRPORT.crossFieldX.E;
      pts.push({ x: cfX, z: -215 });
      pts.push({ x: cfX, z: 215 });
      pts.push({ x: holdX, z: 215 });
      pts.push({ x: holdX, z: 252, finalHold: true });
    }
    return pts;
  }

  // Passenger gate on N or S side (departures use outer parallel taxiway ±218)
  const myTaxiZ = gate.side === 'N' ? -218 : 218;
  pts.push({ x: startX, z: myTaxiZ });

  if (gate.side === runwayId) {
    pts.push({ x: holdX, z: myTaxiZ });
    pts.push({ x: holdX, z: runwayId === 'N' ? -252 : 252, finalHold: true });
  } else {
    // Go around terminals via cross-field connector
    const cfX = holdX < 0 ? AIRPORT.crossFieldX.W : AIRPORT.crossFieldX.E;
    pts.push({ x: cfX, z: myTaxiZ });
    pts.push({ x: cfX, z: holdZ });
    pts.push({ x: holdX, z: holdZ });
    pts.push({ x: holdX, z: runwayId === 'N' ? -252 : 252, finalHold: true });
  }
  return pts;
}

function buildTaxiToGateRoute(exitX, exitZ, runwayId, gate) {
  const pts = [];
  // Arrivals returning to gates use inner apron taxiway (±176) to avoid head-on conflict with departures (±218)
  const apronZ = runwayId === 'N' ? -176 : 176;

  if (gate.side === 'CARGO') {
    // From any runway inner taxiway -> North taxiway -> cross Runway N to Cargo apron!
    if (runwayId === 'S') {
      const cfX = exitX >= 0 ? AIRPORT.crossFieldX.E : AIRPORT.crossFieldX.W;
      pts.push({ x: cfX, z: apronZ });
      pts.push({ x: cfX, z: -176 });
    }
    const crossX = Math.abs(exitX - 440) < Math.abs(exitX - -440) ? 440 : -440;
    pts.push({ x: crossX, z: -176 });
    // Hold short south of Runway N before crossing to Cargo apron!
    pts.push({ x: crossX, z: -264, crossRunway: 'N', crossToZ: -356 });
    pts.push({ x: crossX, z: -395 });
    pts.push({ x: gate.x, z: -402 });
    pts.push({ x: gate.x, z: gate.z, isGate: true });
    return pts;
  }

  // Passenger gate
  if (gate.side === runwayId) {
    pts.push({ x: exitX, z: apronZ });
    pts.push({ x: gate.x, z: apronZ });
    pts.push({ x: gate.x, z: gate.pushZ });
    pts.push({ x: gate.x, z: gate.z, isGate: true });
  } else {
    const cfX = exitX >= 0 ? AIRPORT.crossFieldX.E : AIRPORT.crossFieldX.W;
    const targetApronZ = gate.side === 'N' ? -176 : 176;
    pts.push({ x: exitX, z: apronZ });
    pts.push({ x: cfX, z: apronZ });
    pts.push({ x: cfX, z: targetApronZ });
    pts.push({ x: gate.x, z: targetApronZ });
    pts.push({ x: gate.x, z: gate.pushZ });
    pts.push({ x: gate.x, z: gate.z, isGate: true });
  }
  return pts;
}

export class ATCEngine {
  constructor(stageConfig, difficultyId = 'STANDARD', callbacks = {}) {
    this.stage = stageConfig;
    this.dir = stageConfig.dir || '05';
    this.weather = WEATHER_PRESETS[stageConfig.weather] || WEATHER_PRESETS.DAY;
    this.difficulty = DIFFICULTY_PRESETS[difficultyId] || DIFFICULTY_PRESETS.STANDARD;
    this.callbacks = callbacks;

    this.time = 0;
    this.timeScale = 1;
    this.paused = false;
    this.finished = false;
    this.finishDelay = 0;

    this.aircraft = [];
    this.nextId = 1;
    this.pendingSpawns = stageConfig.flights.map((f, i) => ({ ...f, _spawned: false, _idx: i }));
    this.pendingEvents = (stageConfig.events || []).map((e) => ({ ...e, _triggered: false }));

    this.runways = {
      N: { id: 'N', wakeTimer: 0, wakeClass: null, closedTimer: 0, occupiedBy: null },
      S: { id: 'S', wakeTimer: 0, wakeClass: null, closedTimer: 0, occupiedBy: null }
    };

    // Active airport ground vehicles (pushback tugs, FOD inspection car, fire truck)
    this.vehicles = [];

    // AI Copilot flags
    this.aiGround = false;
    this.aiApproach = false;
    this.aiFullSpectate = false;
    this._aiTickAccum = 0;

    // Scoring & Stats
    this.safetyScore = 100;
    this.efficiencyScore = 100;
    this.completedCount = 0;
    this.totalFlights = this.pendingSpawns.length;
    this.goAroundCount = 0;
    this.emergenciesHandled = 0;
    this.emergenciesTotal = this.pendingSpawns.filter((f) => f.emergency).length;
    this.incidents = []; // { time, severity, title, detail, penalty }

    // Radio transcript (newest first)
    this.radioLog = [];
    // Active conflict pairs for radar rendering
    this.conflicts = [];
    // Transient visual FX events drained by 3D renderer
    this.fxEvents = [];

    // Tutorial step (for Stage 1)
    this.tutorialStep = stageConfig.tutorial ? 0 : -1;

    // Initial ATIS radio welcome
    const rwyPair = this.dir === '05' ? '05L / 05R' : '23L / 23R';
    this._emitRadio(
      'ATIS',
      `Taoyuan Tower active. Runways ${rwyPair} in use. Wind ${this.stage.wind.dirDeg} at ${this.stage.wind.speedKt} knots.`,
      `桃園塔台值班開始，使用跑道 ${rwyPair}，風向 ${this.stage.wind.label}。`,
      false
    );
  }

  _emitRadio(speaker, en, zh, speak = true, callsignPitch = 1.0) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      time: this.time,
      speaker,
      en,
      zh
    };
    this.radioLog.unshift(entry);
    if (this.radioLog.length > 40) this.radioLog.pop();
    if (this.callbacks.onRadio) {
      this.callbacks.onRadio(entry, speak, callsignPitch);
    }
  }

  _emitAlert(type, title, detail) {
    if (this.callbacks.onAlert) {
      this.callbacks.onAlert({ type, title, detail, time: this.time });
    }
  }

  _deductSafety(amount, title, detail) {
    const scaled = Math.round(amount * this.difficulty.penaltyMult);
    this.safetyScore = clamp(this.safetyScore - scaled, 0, 100);
    this.incidents.push({ time: this.time, severity: 'safety', title, detail, penalty: scaled });
    this._emitAlert('danger', title, detail);
  }

  _deductEfficiency(amount, title, detail) {
    const scaled = Math.round(amount * this.difficulty.penaltyMult);
    this.efficiencyScore = clamp(this.efficiencyScore - scaled, 0, 100);
    this.incidents.push({ time: this.time, severity: 'delay', title, detail, penalty: scaled });
  }

  _spawnFlight(spec) {
    const airline = AIRLINES[spec.airline] || AIRLINES.CAL;
    const acType = AIRCRAFT_TYPES[spec.type] || AIRCRAFT_TYPES.A321;
    const gate = AIRPORT.gates.find((g) => g.id === spec.gate) || AIRPORT.gates[0];
    const dirSign = getRunwayDirectionSign(this.dir);
    const id = `AC-${this.nextId++}`;
    const callsign = `${airline.code}${spec.num}`;
    const radioCallsign = `${airline.callsign} ${spec.num.split('').join(' ')}`;

    const base = {
      id,
      callsign,
      radioCallsign,
      airlineKey: spec.airline,
      airline,
      typeKey: spec.type,
      acType,
      kind: spec.kind, // 'ARR' | 'DEP'
      runway: spec.runway || (gate.side === 'S' ? 'S' : 'N'),
      gate,
      routeLabel: spec.kind === 'ARR' ? `來自 ${spec.origin || '國際航線'}` : `飛往 ${spec.dest || '國際航線'}`,
      emergency: spec.emergency || null, // null | 'MAYDAY' | 'LOW_FUEL'
      fuelTimer: spec.fuelSec || null,
      fuelMax: spec.fuelSec || null,
      patience: 100, // 100 = calm, 0 = very delayed
      waitPenaltyCount: 0,
      pitchVoice: 0.88 + ((this.nextId * 7) % 5) * 0.06,
      x: 0,
      y: 0,
      z: 0,
      heading: 0,
      pitch: 0,
      roll: 0,
      speed: 0,
      targetSpeed: 0,
      speedMode: 'NORMAL', // SLOW | NORMAL | FAST
      seat: SEATS.GND,
      state: STATES.AT_GATE,
      clearedToLand: false,
      clearedToTakeoff: false,
      holdManual: false,
      crossingRunway: null,
      crossTargetZ: null,
      waypoints: [],
      wpIndex: 0,
      goAroundPhase: 0,
      pushbackProgress: 0,
      jetbridgeConnected: false,
      landingLights: false,
      needsAttention: true,
      completed: false,
      spawnedAt: this.time
    };

    if (spec.kind === 'ARR') {
      // Spawn on approach ~1900 units out from threshold
      const rwyZ = AIRPORT.runways[base.runway].z;
      const startDist = 2350;
      base.x = runwayThresholdX(this.dir) - dirSign * startDist;
      base.z = rwyZ + (base.runway === 'N' ? -90 : 90);
      base.y = 330;
      base.heading = getRunwayHeading(this.dir);
      base.speed = acType.approachSpeed;
      base.targetSpeed = acType.approachSpeed;
      base.seat = SEATS.APP;
      base.state = STATES.APP_FAR;
      base.landingLights = true;

      const rwyLbl = getRunwayLabel(base.runway, this.dir);
      if (base.emergency === 'MAYDAY') {
        this._emitRadio(
          callsign,
          `Mayday, Mayday, Mayday! ${radioCallsign}, engine failure, requesting immediate priority landing Runway ${rwyLbl}!`,
          `緊急宣告 Mayday！${callsign} 發動機異常，請求最優先降落 ${rwyLbl} 跑道！`,
          true,
          base.pitchVoice
        );
        this._emitAlert('danger', `🚨 MAYDAY 緊急進場：${callsign}`, `請立即淨空 ${rwyLbl} 跑道並給予最優先降落！`);
      } else if (base.emergency === 'LOW_FUEL') {
        this._emitRadio(
          callsign,
          `Taoyuan Approach, ${radioCallsign}, minimum fuel declared, requesting priority for Runway ${rwyLbl}.`,
          `桃園近場台，${callsign} 宣告低油量，請求優先安排降落 ${rwyLbl} 跑道！`,
          true,
          base.pitchVoice
        );
        this._emitAlert('warning', `⛽ 低油量警報：${callsign}`, `請儘速安排優先進場降落，避免油量耗盡！`);
      } else {
        this._emitRadio(
          callsign,
          `Taoyuan Approach, ${radioCallsign} with you for Runway ${rwyLbl}.`,
          `桃園近場台，${callsign} 報到，預計進場 ${rwyLbl} 跑道。`,
          true,
          base.pitchVoice
        );
      }
    } else {
      // Departure parked at gate
      base.x = gate.x;
      base.z = gate.z;
      base.y = 0;
      base.heading = gate.heading;
      base.seat = SEATS.GND;
      base.state = STATES.AT_GATE;
      base.jetbridgeConnected = gate.kind === 'PAX';
      const rwyLbl = getRunwayLabel(base.runway, this.dir);
      this._emitRadio(
        callsign,
        `Taoyuan Ground, ${radioCallsign} at Gate ${gate.id}, ready for pushback, Runway ${rwyLbl}.`,
        `桃園地面台，${callsign} 於 ${gate.id} 停機位，請求後推開車（使用 ${rwyLbl} 跑道）。`,
        true,
        base.pitchVoice
      );
    }

    this.aircraft.push(base);
    if (this.callbacks.onSpawn) this.callbacks.onSpawn(base);
    return base;
  }

  _triggerEvent(ev) {
    if (ev.type === 'RUNWAY_FOD') {
      const rwy = this.runways[ev.runway];
      if (!rwy) return;
      rwy.closedTimer = ev.duration || 65;
      const rwyLbl = getRunwayLabel(ev.runway, this.dir);
      this._emitRadio(
        'OPS',
        `All stations, birdstrike FOD reported on Runway ${rwyLbl}! Runway ${rwyLbl} closed for ${rwy.closedTimer} seconds for inspection.`,
        `全體注意！${rwyLbl} 跑道通報鳥擊異物（FOD），即刻封閉 ${rwy.closedTimer} 秒進行巡檢，請改道另一跑道！`,
        true,
        0.95
      );
      this._emitAlert('danger', `🚧 ${rwyLbl} 跑道暫時封閉`, `鳥擊 FOD 巡檢中（${rwy.closedTimer}s），請將班機改派至另一跑道！`);

      // Spawn yellow FOD inspection car + red fire truck along the closed runway!
      const z = AIRPORT.runways[ev.runway].z;
      this.vehicles.push({
        id: `FOD-${Date.now()}`,
        kind: 'FOD_CAR',
        runway: ev.runway,
        x: -740,
        z: z - 8,
        heading: 0,
        speed: 44,
        dir: 1,
        timer: rwy.closedTimer
      });
      this.vehicles.push({
        id: `FIRE-${Date.now()}`,
        kind: 'FIRE_TRUCK',
        runway: ev.runway,
        x: -790,
        z: z + 9,
        heading: 0,
        speed: 40,
        dir: 1,
        timer: rwy.closedTimer
      });
    }
  }

  /**
   * Returns list of currently valid contextual commands for an aircraft.
   * Each command: { id, labelZh, labelEn, style, shortcut, recommended, disabled, reason }
   */
  getAvailableCommands(ac) {
    if (!ac || ac.completed) return [];
    const cmds = [];
    const rwyLbl = getRunwayLabel(ac.runway, this.dir);
    const altRwy = ac.runway === 'N' ? 'S' : 'N';
    const altLbl = getRunwayLabel(altRwy, this.dir);
    const rwyObj = this.runways[ac.runway];
    const altObj = this.runways[altRwy];

    switch (ac.state) {
      case STATES.APP_FAR: {
        if (ac.speedMode !== 'SLOW') {
          cmds.push({ id: 'SPEED_SLOW', labelZh: '進場減速', labelEn: 'Reduce Speed', style: 'secondary' });
        } else {
          cmds.push({ id: 'SPEED_NORMAL', labelZh: '恢復正常進場速', labelEn: 'Normal Speed', style: 'secondary' });
        }
        if (ac.speedMode !== 'FAST') {
          cmds.push({ id: 'SPEED_FAST', labelZh: '加快進場', labelEn: 'Keep High Speed', style: 'secondary' });
        }
        cmds.push({
          id: 'SWITCH_RWY',
          labelZh: `改降 ${altLbl} 跑道`,
          labelEn: `Switch RWY ${altLbl}`,
          style: rwyObj.closedTimer > 0 ? 'primary' : 'secondary',
          recommended: rwyObj.closedTimer > 0,
          disabled: altObj.closedTimer > 0,
          reason: altObj.closedTimer > 0 ? `${altLbl} 封閉中` : ''
        });
        cmds.push({ id: 'GO_AROUND', labelZh: '提前重飛繞圈', labelEn: 'Go Around', style: 'warning' });
        break;
      }
      case STATES.APP_HANDOFF_TWR: {
        cmds.push({
          id: 'HANDOFF_TWR',
          labelZh: '交接塔台席位',
          labelEn: 'Contact Tower',
          style: 'primary',
          recommended: true
        });
        cmds.push({
          id: 'SWITCH_RWY',
          labelZh: `改降 ${altLbl} 跑道`,
          labelEn: `Switch RWY ${altLbl}`,
          style: rwyObj.closedTimer > 0 ? 'warning' : 'secondary',
          disabled: altObj.closedTimer > 0
        });
        if (ac.speedMode !== 'SLOW') {
          cmds.push({ id: 'SPEED_SLOW', labelZh: '進場減速', labelEn: 'Reduce Speed', style: 'secondary' });
        }
        cmds.push({ id: 'GO_AROUND', labelZh: '指令重飛', labelEn: 'Go Around', style: 'warning' });
        break;
      }
      case STATES.FINAL: {
        if (!ac.clearedToLand) {
          cmds.push({
            id: 'CLEAR_LAND',
            labelZh: `許可降落 ${rwyLbl}`,
            labelEn: `Cleared to Land ${rwyLbl}`,
            style: 'primary',
            recommended: rwyObj.closedTimer <= 0,
            disabled: rwyObj.closedTimer > 0,
            reason: rwyObj.closedTimer > 0 ? `${rwyLbl} 封閉中` : ''
          });
        }
        cmds.push({
          id: 'GO_AROUND',
          labelZh: '立刻重飛',
          labelEn: 'Go Around!',
          style: rwyObj.closedTimer > 0 ? 'danger' : 'warning',
          recommended: rwyObj.closedTimer > 0
        });
        break;
      }
      case STATES.WAIT_HANDOFF_GND: {
        cmds.push({
          id: 'HANDOFF_GND',
          labelZh: `交接地面滑回 ${ac.gate.id}`,
          labelEn: 'Contact Ground',
          style: 'primary',
          recommended: true
        });
        break;
      }
      case STATES.HOLD_CROSS_RWY: {
        const crossLbl = getRunwayLabel(ac.crossingRunway || 'N', this.dir);
        const busy = this.isRunwayActiveForCrossing(ac.crossingRunway || 'N');
        cmds.push({
          id: 'CROSS_RUNWAY',
          labelZh: `許可穿越 ${crossLbl} 跑道`,
          labelEn: `Cross RWY ${crossLbl}`,
          style: busy ? 'warning' : 'primary',
          recommended: !busy,
          reason: busy ? '跑道使用中！' : ''
        });
        break;
      }
      case STATES.TAXI_TO_GATE:
      case STATES.TAXI_TO_RWY: {
        if (ac.holdManual) {
          cmds.push({
            id: 'CONTINUE_TAXI',
            labelZh: '繼續滑行',
            labelEn: 'Continue Taxi',
            style: 'primary',
            recommended: true
          });
        } else {
          cmds.push({
            id: 'HOLD_POSITION',
            labelZh: '原地等待',
            labelEn: 'Hold Position',
            style: 'secondary'
          });
        }
        if (ac.state === STATES.TAXI_TO_RWY && rwyObj.closedTimer > 0 && altObj.closedTimer <= 0) {
          cmds.push({
            id: 'SWITCH_RWY',
            labelZh: `改道 ${altLbl} 起飛`,
            labelEn: `Re-route RWY ${altLbl}`,
            style: 'primary',
            recommended: true
          });
        }
        break;
      }
      case STATES.AT_GATE: {
        cmds.push({
          id: 'CLEAR_PUSHBACK',
          labelZh: '許可後推開車',
          labelEn: 'Pushback Approved',
          style: 'primary',
          recommended: true
        });
        cmds.push({
          id: 'SWITCH_RWY',
          labelZh: `改派 ${altLbl} 起飛`,
          labelEn: `Assign RWY ${altLbl}`,
          style: 'secondary',
          disabled: altObj.closedTimer > 0
        });
        break;
      }
      case STATES.PUSHBACK_DONE: {
        cmds.push({
          id: 'CLEAR_TAXI_RWY',
          labelZh: `滑行至 ${rwyLbl} 跑道`,
          labelEn: `Taxi to RWY ${rwyLbl}`,
          style: 'primary',
          recommended: rwyObj.closedTimer <= 0,
          disabled: rwyObj.closedTimer > 0,
          reason: rwyObj.closedTimer > 0 ? `${rwyLbl} 封閉中` : ''
        });
        cmds.push({
          id: 'SWITCH_RWY',
          labelZh: `改派 ${altLbl} 起飛`,
          labelEn: `Assign RWY ${altLbl}`,
          style: rwyObj.closedTimer > 0 ? 'primary' : 'secondary',
          recommended: rwyObj.closedTimer > 0,
          disabled: altObj.closedTimer > 0
        });
        break;
      }
      case STATES.HOLD_SHORT_RWY: {
        cmds.push({
          id: 'HANDOFF_TWR',
          labelZh: '移交塔台準備起飛',
          labelEn: 'Contact Tower',
          style: 'primary',
          recommended: rwyObj.closedTimer <= 0
        });
        if (rwyObj.closedTimer > 0 && altObj.closedTimer <= 0) {
          cmds.push({
            id: 'SWITCH_RWY',
            labelZh: `改滑往 ${altLbl} 起飛`,
            labelEn: `Taxi RWY ${altLbl}`,
            style: 'warning',
            recommended: true
          });
        }
        break;
      }
      case STATES.READY_FOR_TWR: {
        const wakeWarn = this.getWakeWaitFor(ac);
        cmds.push({
          id: 'LINE_UP_WAIT',
          labelZh: `進 ${rwyLbl} 跑道等待`,
          labelEn: `Line Up & Wait ${rwyLbl}`,
          style: 'secondary',
          disabled: rwyObj.closedTimer > 0
        });
        cmds.push({
          id: 'CLEAR_TAKEOFF',
          labelZh: wakeWarn > 0 ? `許可起飛（尾流剩 ${Math.ceil(wakeWarn)}s）` : `許可 ${rwyLbl} 起飛`,
          labelEn: `Cleared Takeoff ${rwyLbl}`,
          style: wakeWarn > 0 ? 'warning' : 'primary',
          recommended: wakeWarn <= 0 && rwyObj.closedTimer <= 0 && !this.isRunwayOccupiedOrShortFinal(ac.runway, ac.id),
          disabled: rwyObj.closedTimer > 0,
          reason: rwyObj.closedTimer > 0 ? `${rwyLbl} 封閉中` : ''
        });
        if (rwyObj.closedTimer > 0 && altObj.closedTimer <= 0) {
          cmds.push({
            id: 'SWITCH_RWY',
            labelZh: `改道 ${altLbl} 起飛`,
            labelEn: `Re-route RWY ${altLbl}`,
            style: 'primary',
            recommended: true
          });
        }
        break;
      }
      case STATES.LINED_UP: {
        const wakeWarn = this.getWakeWaitFor(ac);
        cmds.push({
          id: 'CLEAR_TAKEOFF',
          labelZh: wakeWarn > 0 ? `許可起飛（尾流剩 ${Math.ceil(wakeWarn)}s）` : `許可 ${rwyLbl} 起飛`,
          labelEn: `Cleared Takeoff ${rwyLbl}`,
          style: wakeWarn > 0 ? 'warning' : 'primary',
          recommended: wakeWarn <= 0 && rwyObj.closedTimer <= 0,
          disabled: rwyObj.closedTimer > 0
        });
        break;
      }
      case STATES.CLIMB_OUT: {
        cmds.push({
          id: 'HANDOFF_DEP',
          labelZh: '移交離場雷達',
          labelEn: 'Contact Departure',
          style: 'primary',
          recommended: true
        });
        break;
      }
      default:
        break;
    }

    return cmds.map((c, idx) => ({ ...c, shortcut: String(idx + 1) }));
  }

  getWakeWaitFor(ac) {
    const rwy = this.runways[ac.runway];
    if (!rwy || rwy.wakeTimer <= 0) return 0;
    // Heavy/Super wake impacts smaller or equal-below categories
    const grace = this.difficulty.wakeGrace || 0;
    if (rwy.wakeClass === 'H+' && ac.acType.wakeRank <= 2) return Math.max(0, rwy.wakeTimer - grace);
    if (rwy.wakeClass === 'H' && ac.acType.wakeRank <= 1) return Math.max(0, rwy.wakeTimer - grace);
    return 0;
  }

  isRunwayActiveForCrossing(rwyId) {
    if (this.runways[rwyId].closedTimer > 0) return true;
    const rwyZ = AIRPORT.runways[rwyId].z;
    for (const a of this.aircraft) {
      if (a.completed) continue;
      if (a.runway !== rwyId) continue;
      if (
        a.state === STATES.TAKEOFF_ROLL ||
        a.state === STATES.LANDING_ROLL ||
        a.state === STATES.LINING_UP ||
        a.state === STATES.LINED_UP
      ) {
        return true;
      }
      if (a.state === STATES.FINAL) {
        const distThresh = Math.abs(a.x - runwayThresholdX(this.dir));
        if (distThresh < 780) return true;
      }
      if (Math.abs(a.z - rwyZ) < 28 && a.y < 15 && a.state !== STATES.HOLD_CROSS_RWY) {
        return true;
      }
    }
    return false;
  }

  isRunwayOccupiedOrShortFinal(rwyId, excludeId = null) {
    if (this.runways[rwyId].closedTimer > 0) return true;
    const rwyZ = AIRPORT.runways[rwyId].z;
    for (const a of this.aircraft) {
      if (a.completed || a.id === excludeId) continue;
      if (a.runway === rwyId) {
        if (
          a.state === STATES.TAKEOFF_ROLL ||
          a.state === STATES.LANDING_ROLL ||
          a.state === STATES.LINING_UP ||
          a.state === STATES.LINED_UP ||
          a.state === STATES.EXITING_RWY
        ) {
          return true;
        }
        if (a.state === STATES.FINAL) {
          const distThresh = Math.abs(a.x - runwayThresholdX(this.dir));
          if (distThresh < 650) return true;
        }
      }
      if (Math.abs(a.z - rwyZ) < 35 && a.y < 12 && a.state !== STATES.HOLD_CROSS_RWY) {
        return true;
      }
    }
    return false;
  }

  /**
   * Executes a controller command on an aircraft.
   */
  issueCommand(acId, cmdId, byAI = false) {
    const ac = this.aircraft.find((a) => a.id === acId);
    if (!ac || ac.completed) return false;
    const rwyLbl = getRunwayLabel(ac.runway, this.dir);
    const altRwy = ac.runway === 'N' ? 'S' : 'N';
    const altLbl = getRunwayLabel(altRwy, this.dir);
    const speak = !byAI || !this.aiFullSpectate;

    switch (cmdId) {
      case 'SPEED_SLOW': {
        ac.speedMode = 'SLOW';
        ac.targetSpeed = ac.acType.slowSpeed;
        this._emitRadio('APP', `${ac.radioCallsign}, reduce to minimum approach speed.`, `${ac.callsign}，減速至最低進場速度。`, speak, ac.pitchVoice);
        return true;
      }
      case 'SPEED_NORMAL': {
        ac.speedMode = 'NORMAL';
        ac.targetSpeed = ac.acType.approachSpeed;
        this._emitRadio('APP', `${ac.radioCallsign}, resume normal approach speed.`, `${ac.callsign}，恢復正常進場速度。`, speak, ac.pitchVoice);
        return true;
      }
      case 'SPEED_FAST': {
        ac.speedMode = 'FAST';
        ac.targetSpeed = ac.acType.fastSpeed;
        this._emitRadio('APP', `${ac.radioCallsign}, keep high speed on approach.`, `${ac.callsign}，保持高速進場。`, speak, ac.pitchVoice);
        return true;
      }
      case 'SWITCH_RWY': {
        if (this.runways[altRwy].closedTimer > 0) return false;
        ac.runway = altRwy;
        if (ac.kind === 'DEP' && (ac.state === STATES.TAXI_TO_RWY || ac.state === STATES.HOLD_SHORT_RWY || ac.state === STATES.READY_FOR_TWR)) {
          ac.seat = SEATS.GND;
          ac.state = STATES.TAXI_TO_RWY;
          ac.waypoints = buildTaxiToRunwayRoute({ x: ac.x, z: ac.z, pushZ: ac.z, side: ac.z < 0 ? 'N' : 'S' }, altRwy, this.dir);
          ac.wpIndex = 0;
        }
        this._emitRadio(ac.seat, `${ac.radioCallsign}, sidestep and use Runway ${altLbl}.`, `${ac.callsign}，改派使用 ${altLbl} 跑道。`, speak, ac.pitchVoice);
        return true;
      }
      case 'HANDOFF_TWR': {
        ac.seat = SEATS.TWR;
        if (ac.state === STATES.APP_HANDOFF_TWR) {
          ac.state = STATES.FINAL;
          ac.needsAttention = true;
          this._emitRadio('TWR', `${ac.radioCallsign}, Taoyuan Tower, continue approach Runway ${rwyLbl}.`, `${ac.callsign}，桃園塔台收到，請繼續進場 ${rwyLbl}。`, speak, ac.pitchVoice);
        } else if (ac.state === STATES.HOLD_SHORT_RWY) {
          ac.state = STATES.READY_FOR_TWR;
          ac.needsAttention = true;
          this._emitRadio('TWR', `${ac.radioCallsign}, Taoyuan Tower, hold short Runway ${rwyLbl}.`, `${ac.callsign}，桃園塔台收到，於 ${rwyLbl} 跑道外等待。`, speak, ac.pitchVoice);
        }
        this._advanceTutorialIfMatched(ac, cmdId);
        return true;
      }
      case 'CLEAR_LAND': {
        if (ac.state !== STATES.FINAL || this.runways[ac.runway].closedTimer > 0) return false;
        ac.clearedToLand = true;
        ac.needsAttention = false;
        this._emitRadio(
          'TWR',
          `${ac.radioCallsign}, wind ${this.stage.wind.dirDeg} at ${this.stage.wind.speedKt}, cleared to land Runway ${rwyLbl}.`,
          `${ac.callsign}，風向 ${this.stage.wind.dirDeg}° 風速 ${this.stage.wind.speedKt} 節，許可降落 ${rwyLbl} 跑道。`,
          speak,
          ac.pitchVoice
        );
        this._advanceTutorialIfMatched(ac, cmdId);
        return true;
      }
      case 'GO_AROUND': {
        this._initiateGoAround(ac, false);
        return true;
      }
      case 'HANDOFF_GND': {
        if (ac.state !== STATES.WAIT_HANDOFF_GND) return false;
        ac.seat = SEATS.GND;
        ac.state = STATES.TAXI_TO_GATE;
        ac.needsAttention = false;
        ac.waypoints = buildTaxiToGateRoute(ac.x, ac.z, ac.runway, ac.gate);
        ac.wpIndex = 0;
        this._emitRadio(
          'GND',
          `${ac.radioCallsign}, Taoyuan Ground, taxi to Gate ${ac.gate.id}.`,
          `${ac.callsign}，桃園地面台，請滑行至 ${ac.gate.id} 停機位。`,
          speak,
          ac.pitchVoice
        );
        this._advanceTutorialIfMatched(ac, cmdId);
        return true;
      }
      case 'CLEAR_PUSHBACK': {
        if (ac.state !== STATES.AT_GATE) return false;
        ac.state = STATES.PUSHING_BACK;
        ac.jetbridgeConnected = false;
        ac.pushbackProgress = 0;
        ac.needsAttention = false;
        // Spawn pushback tug!
        this.vehicles.push({
          id: `TUG-${ac.id}`,
          kind: 'TUG',
          acId: ac.id,
          x: ac.x,
          z: ac.z,
          heading: ac.heading,
          timer: 14
        });
        this._emitRadio(
          'GND',
          `${ac.radioCallsign}, pushback and engine start approved.`,
          `${ac.callsign}，許可後推並啟動發動機。`,
          speak,
          ac.pitchVoice
        );
        this._advanceTutorialIfMatched(ac, cmdId);
        return true;
      }
      case 'CLEAR_TAXI_RWY': {
        if (ac.state !== STATES.PUSHBACK_DONE || this.runways[ac.runway].closedTimer > 0) return false;
        ac.state = STATES.TAXI_TO_RWY;
        ac.needsAttention = false;
        ac.waypoints = buildTaxiToRunwayRoute(ac.gate, ac.runway, this.dir);
        ac.wpIndex = 0;
        this._emitRadio(
          'GND',
          `${ac.radioCallsign}, taxi to Runway ${rwyLbl}, hold short.`,
          `${ac.callsign}，滑行至 ${rwyLbl} 跑道外等待。`,
          speak,
          ac.pitchVoice
        );
        this._advanceTutorialIfMatched(ac, cmdId);
        return true;
      }
      case 'HOLD_POSITION': {
        ac.holdManual = true;
        this._emitRadio('GND', `${ac.radioCallsign}, hold position.`, `${ac.callsign}，請原地等待。`, speak, ac.pitchVoice);
        return true;
      }
      case 'CONTINUE_TAXI': {
        ac.holdManual = false;
        this._emitRadio('GND', `${ac.radioCallsign}, continue taxi.`, `${ac.callsign}，請繼續滑行。`, speak, ac.pitchVoice);
        return true;
      }
      case 'CROSS_RUNWAY': {
        if (ac.state !== STATES.HOLD_CROSS_RWY) return false;
        const cr = ac.crossingRunway || 'N';
        const crossLbl = getRunwayLabel(cr, this.dir);
        if (this.isRunwayActiveForCrossing(cr)) {
          // Automatic safety intervention: emergency brake + penalty!
          this._deductSafety(
            14,
            `⚠️ 跑道穿越衝突介入：${ac.callsign}`,
            `${crossLbl} 跑道正在起降中，系統已自動急煞避免跑道入侵！`
          );
          this._emitRadio(
            'TWR',
            `${ac.radioCallsign}, STOP IMMEDIATELY! Hold short of Runway ${crossLbl}, traffic on runway!`,
            `${ac.callsign}，立刻煞停！${crossLbl} 跑道尚有航機，維持跑道外等待！`,
            true,
            ac.pitchVoice
          );
          return false;
        }
        ac.state = ac.kind === 'ARR' ? STATES.TAXI_TO_GATE : STATES.TAXI_TO_RWY;
        ac.needsAttention = false;
        ac.wpIndex += 1; // Advance past cross-hold node
        ac.crossingRunway = null;
        this._emitRadio('TWR', `${ac.radioCallsign}, cross Runway ${crossLbl}, expedite.`, `${ac.callsign}，許可快速穿越 ${crossLbl} 跑道。`, speak, ac.pitchVoice);
        return true;
      }
      case 'LINE_UP_WAIT': {
        if (ac.state !== STATES.READY_FOR_TWR || this.runways[ac.runway].closedTimer > 0) return false;
        if (this.isRunwayOccupiedOrShortFinal(ac.runway, ac.id)) {
          this._deductSafety(
            12,
            `⚠️ 跑道未淨空介入：${ac.callsign}`,
            `${rwyLbl} 跑道有航機進場或佔用，已自動保持等待！`
          );
          return false;
        }
        ac.state = STATES.LINING_UP;
        ac.needsAttention = false;
        ac.landingLights = true;
        this._emitRadio('TWR', `${ac.radioCallsign}, Runway ${rwyLbl}, line up and wait.`, `${ac.callsign}，進入 ${rwyLbl} 跑道對正等待。`, speak, ac.pitchVoice);
        return true;
      }
      case 'CLEAR_TAKEOFF': {
        if ((ac.state !== STATES.READY_FOR_TWR && ac.state !== STATES.LINED_UP) || this.runways[ac.runway].closedTimer > 0) {
          return false;
        }
        if (this.isRunwayOccupiedOrShortFinal(ac.runway, ac.id)) {
          // Force any very close arrival to go around & deduct safety
          const conflictArr = this.aircraft.find(
            (other) =>
              !other.completed &&
              other.id !== ac.id &&
              other.runway === ac.runway &&
              other.state === STATES.FINAL &&
              Math.abs(other.x - runwayThresholdX(this.dir)) < 650
          );
          if (conflictArr) {
            this._deductSafety(
              15,
              `⚠️ 起降跑道衝突介入：${ac.callsign} / ${conflictArr.callsign}`,
              `${rwyLbl} 跑道有進場機短五邊，系統已強制 ${conflictArr.callsign} 重飛以確保安全！`
            );
            this._initiateGoAround(conflictArr, true);
          } else {
            this._deductSafety(
              12,
              `⚠️ 跑道佔用煞停：${ac.callsign}`,
              `${rwyLbl} 跑道尚有其他航機，已自動暫緩起飛！`
            );
            return false;
          }
        }
        const wakeWait = this.getWakeWaitFor(ac);
        if (wakeWait > 0) {
          this._deductSafety(
            10,
            `🌪️ 尾流間隔不足：${ac.callsign}`,
            `前架重型機尾流尚未消散（仍需 ${Math.ceil(wakeWait)} 秒），請注意尾流倒數！`
          );
        }
        ac.clearedToTakeoff = true;
        ac.landingLights = true;
        ac.needsAttention = false;
        if (ac.state === STATES.READY_FOR_TWR) {
          ac.state = STATES.LINING_UP;
        } else {
          ac.state = STATES.TAKEOFF_ROLL;
          this.fxEvents.push({ type: 'TAKEOFF_ROAR', acId: ac.id, x: ac.x, z: ac.z });
        }
        this._emitRadio(
          'TWR',
          `${ac.radioCallsign}, wind ${this.stage.wind.dirDeg} at ${this.stage.wind.speedKt}, Runway ${rwyLbl}, cleared for takeoff.`,
          `${ac.callsign}，風向 ${this.stage.wind.dirDeg}° 風速 ${this.stage.wind.speedKt} 節，許可由 ${rwyLbl} 跑道起飛。`,
          speak,
          ac.pitchVoice
        );
        this._advanceTutorialIfMatched(ac, cmdId);
        return true;
      }
      case 'HANDOFF_DEP': {
        if (ac.state !== STATES.CLIMB_OUT) return false;
        ac.seat = SEATS.DEP;
        ac.state = STATES.DEPARTED_DONE;
        ac.needsAttention = false;
        this._completeFlight(ac);
        this._emitRadio(
          'TWR',
          `${ac.radioCallsign}, contact Taipei Departure 125.1, good day!`,
          `${ac.callsign}，請聯繫台北離場台 125.1，祝旅途愉快！`,
          speak,
          ac.pitchVoice
        );
        this._advanceTutorialIfMatched(ac, cmdId);
        return true;
      }
      default:
        return false;
    }
  }

  _initiateGoAround(ac, forcedBySystem) {
    if (ac.state === STATES.GO_AROUND) return;
    const rwyLbl = getRunwayLabel(ac.runway, this.dir);
    ac.state = STATES.GO_AROUND;
    ac.seat = SEATS.APP;
    ac.clearedToLand = false;
    ac.goAroundPhase = 0;
    ac.speedMode = 'NORMAL';
    ac.targetSpeed = ac.acType.approachSpeed + 12;
    ac.needsAttention = false;
    this.goAroundCount += 1;

    if (forcedBySystem) {
      this._emitRadio(
        ac.callsign,
        `Taoyuan Tower, ${ac.radioCallsign} going around Runway ${rwyLbl}!`,
        `${ac.callsign} 執行安全重飛，拉升脫離 ${rwyLbl} 跑道！`,
        true,
        ac.pitchVoice
      );
    } else {
      this._emitRadio(
        'TWR',
        `${ac.radioCallsign}, go around! Climb straight ahead, rejoin approach.`,
        `${ac.callsign}，請重飛！爬升後重新加入進場排隊。`,
        true,
        ac.pitchVoice
      );
    }
  }

  _completeFlight(ac) {
    if (ac.completed) return;
    ac.completed = true;
    this.completedCount += 1;
    if (ac.emergency) {
      this.emergenciesHandled += 1;
      this.safetyScore = clamp(this.safetyScore + 4, 0, 100);
      this._emitAlert('success', `✅ 緊急航機平安完成：${ac.callsign}`, '塔台應變精準，獲得安全評分加成！');
    }
  }

  _advanceTutorialIfMatched(ac, cmdId) {
    if (this.tutorialStep < 0) return;
    // Stage 1 tutorial guided sequence
    if (this.tutorialStep === 0 && ac.kind === 'ARR' && cmdId === 'HANDOFF_TWR') this.tutorialStep = 1;
    else if (this.tutorialStep === 1 && ac.kind === 'ARR' && cmdId === 'CLEAR_LAND') this.tutorialStep = 2;
    else if (this.tutorialStep === 2 && ac.kind === 'ARR' && cmdId === 'HANDOFF_GND') this.tutorialStep = 3;
    else if (this.tutorialStep === 3 && ac.kind === 'DEP' && cmdId === 'CLEAR_PUSHBACK') this.tutorialStep = 4;
    else if (this.tutorialStep === 4 && ac.kind === 'DEP' && cmdId === 'CLEAR_TAXI_RWY') this.tutorialStep = 5;
    else if (this.tutorialStep === 5 && ac.kind === 'DEP' && cmdId === 'HANDOFF_TWR') this.tutorialStep = 6;
    else if (this.tutorialStep === 6 && ac.kind === 'DEP' && cmdId === 'CLEAR_TAKEOFF') this.tutorialStep = 7;
    else if (this.tutorialStep === 7 && ac.kind === 'DEP' && cmdId === 'HANDOFF_DEP') this.tutorialStep = 8;
  }

  getTutorialHint() {
    if (this.tutorialStep < 0) return null;
    const hints = [
      '步驟 1/8：點選橘色進場條 CAL101，等進場接近後按下「交接塔台席位」。',
      '步驟 2/8：點選 CAL101 按下「許可降落 05L」，欣賞飛機落地冒白煙！',
      '步驟 3/8：CAL101 脫離跑道後，點「交接地面滑回 A2」讓它滑進登機門。',
      '步驟 4/8：現在點選藍色離場條 EVA192，按「許可後推開車」叫拖車推出。',
      '步驟 5/8：後推完成後，點 EVA192 按「滑行至 05R 跑道」。',
      '步驟 6/8：EVA192 抵達跑道外後，點「移交塔台準備起飛」。',
      '步驟 7/8：確認 05R 淨空後，按「許可 05R 起飛」！',
      '步驟 8/8：EVA192 離地爬升後，按「移交離場雷達」完成首次放行！',
      '🎉 教學完成！接著自己獨立調度剩餘 2 架班機即可過關！'
    ];
    return hints[Math.min(this.tutorialStep, hints.length - 1)];
  }

  /**
   * Main simulation step. Call with real frame dt in seconds (clamped internally).
   */
  step(rawDt) {
    if (this.paused || this.finished) return;
    const dt = clamp(rawDt, 0, 0.08) * this.timeScale;
    this.time += dt;

    // 1. Spawns & Events
    for (const sp of this.pendingSpawns) {
      if (!sp._spawned && this.time >= sp.delay) {
        sp._spawned = true;
        this._spawnFlight(sp);
      }
    }
    for (const ev of this.pendingEvents) {
      if (!ev._triggered && this.time >= ev.time) {
        ev._triggered = true;
        this._triggerEvent(ev);
      }
    }

    // 2. Runway wake & closure timers
    for (const id of ['N', 'S']) {
      const r = this.runways[id];
      if (r.wakeTimer > 0) {
        r.wakeTimer = Math.max(0, r.wakeTimer - dt);
        if (r.wakeTimer === 0) r.wakeClass = null;
      }
      if (r.closedTimer > 0) {
        r.closedTimer = Math.max(0, r.closedTimer - dt);
        if (r.closedTimer === 0) {
          const lbl = getRunwayLabel(id, this.dir);
          this._emitRadio('OPS', `Runway ${lbl} inspection complete. Runway ${lbl} is now open!`, `${lbl} 跑道異物清除完畢，恢復開放起降！`, true, 1.0);
          this._emitAlert('success', `✅ ${lbl} 跑道恢復開放`, '巡檢完成，已可重新安排起降。');
        }
      }
    }

    // 3. Update aircraft physics & state machines
    for (const ac of this.aircraft) {
      if (ac.completed) {
        // Keep departed plane climbing out gently for a few seconds for visuals
        if (ac.state === STATES.DEPARTED_DONE && ac.y < 650) {
          const ds = getRunwayDirectionSign(this.dir);
          ac.x += ds * ac.acType.fastSpeed * dt;
          ac.y += ac.acType.climbRate * 1.4 * dt;
        }
        continue;
      }
      this._updateAircraft(ac, dt);
    }

    // 4. Update ground vehicles (tugs, FOD car, fire truck)
    this._updateVehicles(dt);

    // 5. Check approach separation & conflicts
    this._checkApproachSeparation();

    // 6. AI Copilot tick
    if (this.aiGround || this.aiApproach || this.aiFullSpectate) {
      this._aiTickAccum += dt;
      if (this._aiTickAccum >= 0.7) {
        this._aiTickAccum = 0;
        this._runAICopilot();
      }
    }

    // 7. Check shift completion
    if (this.completedCount >= this.totalFlights && this.totalFlights > 0) {
      this.finishDelay += dt;
      if (this.finishDelay >= 2.0) {
        this.finished = true;
        if (this.callbacks.onFinish) {
          this.callbacks.onFinish(this.getSummary());
        }
      }
    }
  }

  _updateAircraft(ac, dt) {
    const dirSign = getRunwayDirectionSign(this.dir);
    const rwyZ = AIRPORT.runways[ac.runway].z;
    const threshX = runwayThresholdX(this.dir);

    // Fuel timer for LOW_FUEL emergency
    if (ac.emergency === 'LOW_FUEL' && ac.fuelTimer !== null && ac.y > 1) {
      ac.fuelTimer = Math.max(0, ac.fuelTimer - dt);
      if (ac.fuelTimer === 0) {
        this._deductSafety(18, `⛽ 低油量超時警示：${ac.callsign}`, '油量進入緊急備用，系統已加速引導並優先淨空跑道！');
        ac.fuelTimer = 45; // Give emergency reserve window so game never hard-locks
        ac.speedMode = 'FAST';
        ac.targetSpeed = ac.acType.fastSpeed;
      }
    }

    // Patience / delay meter when waiting for player action
    const waitingForPlayer =
      ac.state === STATES.AT_GATE ||
      ac.state === STATES.PUSHBACK_DONE ||
      ac.state === STATES.HOLD_SHORT_RWY ||
      ac.state === STATES.READY_FOR_TWR ||
      ac.state === STATES.LINED_UP ||
      ac.state === STATES.WAIT_HANDOFF_GND ||
      ac.state === STATES.HOLD_CROSS_RWY ||
      ac.state === STATES.APP_HANDOFF_TWR ||
      ac.state === STATES.CLIMB_OUT ||
      ac.holdManual;

    if (this.difficulty.patienceEnabled && waitingForPlayer && !this.stage.tutorial) {
      const rate = (ac.emergency ? 2.4 : 1.35) * this.difficulty.patienceRate;
      ac.patience = Math.max(0, ac.patience - rate * dt);
      if (ac.patience === 0 && ac.waitPenaltyCount < 2) {
        ac.waitPenaltyCount += 1;
        ac.patience = 45;
        this._deductEfficiency(6, `⏱️ 班機延誤過久：${ac.callsign}`, `${ac.callsign} 等待指令過久，影響準點率。`);
      }
    } else if (!waitingForPlayer && ac.patience < 100) {
      ac.patience = Math.min(100, ac.patience + 3 * dt);
    }

    switch (ac.state) {
      case STATES.APP_FAR:
      case STATES.APP_HANDOFF_TWR:
      case STATES.FINAL: {
        // Smooth speed toward target
        ac.speed += (ac.targetSpeed - ac.speed) * Math.min(1, dt * 1.4);
        // Align Z smoothly to target runway centerline
        const zErr = rwyZ - ac.z;
        const maxLateral = 28 * dt;
        const dz = clamp(zErr, -maxLateral, maxLateral);
        ac.z += dz;
        ac.roll = clamp(-dz * 0.08 * dirSign, -0.25, 0.25);

        // Move toward threshold
        ac.x += dirSign * ac.speed * dt;
        const distToThresh = (threshX - ac.x) * dirSign;

        // Glideslope altitude profile (~3° visually enhanced)
        const targetY = clamp(distToThresh * 0.145, 0, 340);
        ac.y += (targetY - ac.y) * Math.min(1, dt * 3.5);
        ac.pitch = -0.06;
        ac.heading = getRunwayHeading(this.dir) + clamp((zErr / 400) * dirSign, -0.22, 0.22);

        // Trigger handoff to Tower at ~1350 units out
        if (ac.state === STATES.APP_FAR && distToThresh <= 1350) {
          ac.state = STATES.APP_HANDOFF_TWR;
          ac.needsAttention = true;
          this._emitRadio(
            ac.callsign,
            `${ac.radioCallsign}, established on final Runway ${getRunwayLabel(ac.runway, this.dir)}, ready for Tower.`,
            `${ac.callsign} 已對正 ${getRunwayLabel(ac.runway, this.dir)} 五邊，請求移交塔台。`,
            false
          );
        }

        // Auto-promote to FINAL if player forgot handoff by 820 units so they can still clear land
        if (ac.state === STATES.APP_HANDOFF_TWR && distToThresh <= 760) {
          ac.seat = SEATS.TWR;
          ac.state = STATES.FINAL;
          ac.needsAttention = true;
        }

        // Decision height check near threshold
        if (distToThresh <= 120 && distToThresh > 10) {
          const rwyClosed = this.runways[ac.runway].closedTimer > 0;
          const rwyBusy = this._isRunwayPhysicallyOccupied(ac.runway, ac.id);
          if (rwyClosed || rwyBusy || !ac.clearedToLand) {
            if (rwyClosed || rwyBusy) {
              this._deductSafety(
                14,
                `⚠️ 強制安全重飛：${ac.callsign}`,
                `${getRunwayLabel(ac.runway, this.dir)} 跑道未淨空或封閉，系統已自動指令重飛！`
              );
            } else {
              this._deductEfficiency(
                8,
                `🔄 未核准落地自動重飛：${ac.callsign}`,
                `未及時核准 ${ac.callsign} 落地，班機已自動拉起重飛。`
              );
            }
            this._initiateGoAround(ac, true);
            return;
          }
        }

        // Touchdown!
        if (distToThresh <= 0) {
          // Check wake turbulence behind heavy aircraft
          const wakeWait = this.getWakeWaitFor(ac);
          if (wakeWait > 0) {
            this._deductSafety(
              9,
              `🌪️ 進場尾流偏近：${ac.callsign}`,
              `前機重型尾流仍有 ${Math.ceil(wakeWait)} 秒未完全消散。`
            );
          }
          ac.y = 0;
          ac.z = rwyZ;
          ac.pitch = 0.04;
          ac.roll = 0;
          ac.heading = getRunwayHeading(this.dir);
          ac.state = STATES.LANDING_ROLL;
          ac.needsAttention = false;
          // Emit wake turbulence if heavy
          if (ac.acType.wakeEmitSeconds > 0) {
            this.runways[ac.runway].wakeTimer = Math.max(this.runways[ac.runway].wakeTimer, ac.acType.wakeEmitSeconds);
            this.runways[ac.runway].wakeClass = ac.acType.wakeClass;
          }
          this.fxEvents.push({ type: 'TOUCHDOWN_SMOKE', acId: ac.id, x: ac.x, z: ac.z });
        }
        break;
      }

      case STATES.LANDING_ROLL: {
        const decel = ac.acType.landingDecel * this.weather.wetBrakeFactor;
        ac.speed = Math.max(ac.acType.taxiSpeed * 0.9, ac.speed - decel * dt);
        ac.x += dirSign * ac.speed * dt;
        ac.pitch = Math.max(0, ac.pitch - dt * 0.08);
        ac.heading = getRunwayHeading(this.dir);

        // Choose rapid exit once slowed enough
        const exits = this.dir === '05' ? AIRPORT.rapidExits.dir05 : AIRPORT.rapidExits.dir23;
        const pastExit = exits.find((ex) => (dirSign > 0 ? ac.x >= ex - 15 : ac.x <= ex + 15));
        const nearEnd = dirSign > 0 ? ac.x >= 740 : ac.x <= -740;
        if ((ac.speed <= ac.acType.taxiSpeed * 1.18 && pastExit !== undefined) || nearEnd) {
          ac.state = STATES.EXITING_RWY;
          ac.exitTargetX = pastExit !== undefined ? pastExit : dirSign > 0 ? 760 : -760;
          ac.exitTargetZ = AIRPORT.runways[ac.runway].taxiInnerZ;
          ac.landingLights = false;
        }
        break;
      }

      case STATES.EXITING_RWY: {
        const tx = ac.exitTargetX;
        const tz = ac.exitTargetZ;
        const dx = tx - ac.x;
        const dz = tz - ac.z;
        const d = Math.hypot(dx, dz);
        ac.speed = ac.acType.taxiSpeed;
        if (d < 8) {
          ac.x = tx;
          ac.z = tz;
          ac.state = STATES.WAIT_HANDOFF_GND;
          ac.needsAttention = true;
          this._emitRadio(
            ac.callsign,
            `${ac.radioCallsign}, vacated Runway ${getRunwayLabel(ac.runway, this.dir)}, requesting taxi to Gate ${ac.gate.id}.`,
            `${ac.callsign} 已脫離跑道，請求交接地面滑往 ${ac.gate.id} 登機門。`,
            false
          );
        } else {
          const desiredH = Math.atan2(dz, dx);
          ac.heading += angleDiff(ac.heading, desiredH) * Math.min(1, dt * 5);
          ac.x += (dx / d) * ac.speed * dt;
          ac.z += (dz / d) * ac.speed * dt;
        }
        break;
      }

      case STATES.GO_AROUND: {
        // Climb out past opposite end, bank onto downwind, then rejoin approach cleanly
        ac.speed += (ac.acType.fastSpeed - ac.speed) * Math.min(1, dt * 1.6);
        const sideSign = ac.runway === 'N' ? -1 : 1;
        const downwindZ = rwyZ + sideSign * 640;

        if (ac.goAroundPhase === 0) {
          // Climb straight ahead
          ac.x += dirSign * ac.speed * dt;
          ac.y = Math.min(310, ac.y + ac.acType.climbRate * 1.6 * dt);
          ac.pitch = 0.14;
          ac.roll = 0;
          ac.heading = getRunwayHeading(this.dir);
          if ((dirSign > 0 && ac.x > 1050) || (dirSign < 0 && ac.x < -1050)) {
            ac.goAroundPhase = 1;
          }
        } else if (ac.goAroundPhase === 1) {
          // Turn out to downwind Z
          const tx = dirSign * 1180;
          const tz = downwindZ;
          this._flyToward(ac, tx, tz, 330, dt);
          if (Math.abs(ac.z - downwindZ) < 60) ac.goAroundPhase = 2;
        } else if (ac.goAroundPhase === 2) {
          // Fly downwind back past initial approach fix
          const tx = -dirSign * 2250;
          this._flyToward(ac, tx, downwindZ, 330, dt);
          if ((dirSign > 0 && ac.x < -2150) || (dirSign < 0 && ac.x > 2150)) {
            ac.goAroundPhase = 3;
          }
        } else {
          // Base leg back onto final centerline
          const tx = runwayThresholdX(this.dir) - dirSign * 2100;
          this._flyToward(ac, tx, rwyZ, 320, dt);
          if (Math.abs(ac.z - rwyZ) < 70) {
            ac.state = STATES.APP_FAR;
            ac.seat = SEATS.APP;
            ac.targetSpeed = ac.acType.approachSpeed;
            ac.roll = 0;
            ac.pitch = -0.05;
          }
        }
        break;
      }

      case STATES.PUSHING_BACK: {
        // Push back straight from gate.z to gate.pushZ, then swing nose toward taxi direction
        const targetZ = ac.gate.pushZ;
        const dz = targetZ - ac.z;
        const step = Math.sign(dz) * Math.min(Math.abs(dz), 11 * dt);
        ac.z += step;
        ac.pushbackProgress = 1 - Math.abs(targetZ - ac.z) / Math.max(1, Math.abs(ac.gate.pushZ - ac.gate.z));
        if (Math.abs(targetZ - ac.z) < 2) {
          ac.z = targetZ;
          // Turn nose horizontally toward runway threshold side
          const desiredH = runwayThresholdX(this.dir) < ac.x ? Math.PI : 0;
          ac.heading += angleDiff(ac.heading, desiredH) * Math.min(1, dt * 3.5);
          if (Math.abs(angleDiff(ac.heading, desiredH)) < 0.08) {
            ac.heading = desiredH;
            ac.state = STATES.PUSHBACK_DONE;
            ac.needsAttention = true;
            // Remove tug
            this.vehicles = this.vehicles.filter((v) => v.acId !== ac.id);
            this._emitRadio(
              ac.callsign,
              `${ac.radioCallsign}, pushback complete, ready to taxi.`,
              `${ac.callsign} 後推完成，請求滑行至跑道。`,
              false
            );
          }
        }
        break;
      }

      case STATES.TAXI_TO_GATE:
      case STATES.TAXI_TO_RWY: {
        if (ac.holdManual) {
          ac.speed = 0;
          return;
        }
        // Automatic spacing behind any ground aircraft directly ahead in same direction
        if (this._isBlockedOnTaxiway(ac)) {
          ac.speed = Math.max(0, ac.speed - 35 * dt);
          return;
        }
        const wp = ac.waypoints[ac.wpIndex];
        if (!wp) {
          if (ac.state === STATES.TAXI_TO_GATE) {
            ac.state = STATES.PARKED_DONE;
            ac.speed = 0;
            ac.heading = ac.gate.heading;
            ac.jetbridgeConnected = ac.gate.kind === 'PAX';
            this._completeFlight(ac);
            this._emitRadio(ac.callsign, `${ac.radioCallsign}, parked at Gate ${ac.gate.id}, engines off. Thank you!`, `${ac.callsign} 已停妥 ${ac.gate.id} 登機門，感謝塔台引導！`, false);
          } else {
            ac.state = STATES.HOLD_SHORT_RWY;
            ac.speed = 0;
            ac.needsAttention = true;
            this._emitRadio(
              ac.callsign,
              `${ac.radioCallsign}, holding short Runway ${getRunwayLabel(ac.runway, this.dir)}, ready for Tower.`,
              `${ac.callsign} 抵達 ${getRunwayLabel(ac.runway, this.dir)} 跑道外，請求移交塔台。`,
              false
            );
          }
          return;
        }

        const dx = wp.x - ac.x;
        const dz = wp.z - ac.z;
        const d = Math.hypot(dx, dz);
        ac.speed = Math.min(ac.acType.taxiSpeed, ac.speed + 22 * dt);

        if (d < 8) {
          ac.x = wp.x;
          ac.z = wp.z;
          if (wp.crossRunway) {
            ac.state = STATES.HOLD_CROSS_RWY;
            ac.crossingRunway = wp.crossRunway;
            ac.crossTargetZ = wp.crossToZ;
            ac.speed = 0;
            ac.needsAttention = true;
            const cLbl = getRunwayLabel(wp.crossRunway, this.dir);
            this._emitRadio(
              ac.callsign,
              `${ac.radioCallsign}, holding short of Runway ${cLbl}, requesting crossing.`,
              `${ac.callsign} 於 ${cLbl} 跑道穿越口等待，請求穿越跑道！`,
              true,
              ac.pitchVoice
            );
            return;
          }
          ac.wpIndex += 1;
        } else {
          const desiredH = Math.atan2(dz, dx);
          ac.heading += angleDiff(ac.heading, desiredH) * Math.min(1, dt * 6);
          ac.x += (dx / d) * ac.speed * dt;
          ac.z += (dz / d) * ac.speed * dt;
        }
        break;
      }

      case STATES.LINING_UP: {
        // Move smoothly from hold-short onto runway centerline facing takeoff heading
        const tx = threshX;
        const tz = rwyZ;
        const dx = tx - ac.x;
        const dz = tz - ac.z;
        const d = Math.hypot(dx, dz);
        if (d > 6) {
          const desiredH = Math.atan2(dz, dx);
          ac.heading += angleDiff(ac.heading, desiredH) * Math.min(1, dt * 5);
          ac.x += (dx / d) * 20 * dt;
          ac.z += (dz / d) * 20 * dt;
        } else {
          ac.x = tx;
          ac.z = tz;
          const targetH = getRunwayHeading(this.dir);
          ac.heading += angleDiff(ac.heading, targetH) * Math.min(1, dt * 5);
          if (Math.abs(angleDiff(ac.heading, targetH)) < 0.06) {
            ac.heading = targetH;
            if (ac.clearedToTakeoff) {
              ac.state = STATES.TAKEOFF_ROLL;
              ac.speed = 6;
              this.fxEvents.push({ type: 'TAKEOFF_ROAR', acId: ac.id, x: ac.x, z: ac.z });
            } else {
              ac.state = STATES.LINED_UP;
              ac.needsAttention = true;
            }
          }
        }
        break;
      }

      case STATES.TAKEOFF_ROLL: {
        ac.speed += ac.acType.takeoffAccel * dt;
        ac.x += dirSign * ac.speed * dt;
        ac.z = rwyZ;
        ac.heading = getRunwayHeading(this.dir);

        if (ac.speed >= ac.acType.rotateSpeed) {
          // Liftoff! Emit wake turbulence if heavy
          if (ac.acType.wakeEmitSeconds > 0) {
            this.runways[ac.runway].wakeTimer = Math.max(this.runways[ac.runway].wakeTimer, ac.acType.wakeEmitSeconds);
            this.runways[ac.runway].wakeClass = ac.acType.wakeClass;
          }
          ac.state = STATES.CLIMB_OUT;
          ac.needsAttention = true;
          ac.pitch = 0.16;
        }
        break;
      }

      case STATES.CLIMB_OUT: {
        ac.speed = Math.min(ac.acType.fastSpeed + 18, ac.speed + 9 * dt);
        ac.x += dirSign * ac.speed * dt;
        ac.y += ac.acType.climbRate * 1.45 * dt;
        ac.pitch = 0.14;
        ac.heading = getRunwayHeading(this.dir);

        // Auto handoff if player forgot by far departure boundary
        const oppX = runwayOppositeX(this.dir);
        if ((dirSign > 0 && ac.x > oppX + 1250) || (dirSign < 0 && ac.x < oppX - 1250)) {
          ac.state = STATES.DEPARTED_DONE;
          ac.seat = SEATS.DEP;
          this._completeFlight(ac);
        }
        break;
      }

      default:
        break;
    }
  }

  _flyToward(ac, tx, tz, targetY, dt) {
    const dx = tx - ac.x;
    const dz = tz - ac.z;
    const desiredH = Math.atan2(dz, dx);
    const diff = angleDiff(ac.heading, desiredH);
    ac.heading += clamp(diff, -1.1 * dt, 1.1 * dt);
    ac.roll = clamp(-diff * 0.45, -0.4, 0.4);
    ac.x += Math.cos(ac.heading) * ac.speed * dt;
    ac.z += Math.sin(ac.heading) * ac.speed * dt;
    ac.y += (targetY - ac.y) * Math.min(1, dt * 1.5);
    ac.pitch = clamp((targetY - ac.y) * 0.002, -0.08, 0.14);
  }

  _isBlockedOnTaxiway(ac) {
    const lookX = ac.x + Math.cos(ac.heading) * 62;
    const lookZ = ac.z + Math.sin(ac.heading) * 62;
    for (const other of this.aircraft) {
      if (other.id === ac.id || other.completed || other.y > 4) continue;
      if (other.state === STATES.AT_GATE || other.state === STATES.PARKED_DONE) continue;
      // Only queue behind planes moving in a roughly aligned direction or waiting ahead
      const aligned = Math.cos(angleDiff(ac.heading, other.heading)) > 0.25 || other.speed < 2;
      if (!aligned) continue;
      const d = dist2D(lookX, lookZ, other.x, other.z);
      if (d < 46) return true;
    }
    return false;
  }

  _isRunwayPhysicallyOccupied(rwyId, excludeId) {
    const rwyZ = AIRPORT.runways[rwyId].z;
    for (const other of this.aircraft) {
      if (other.id === excludeId || other.completed) continue;
      if (other.y > 14) continue;
      if (Math.abs(other.z - rwyZ) < 34 && Math.abs(other.x) < 840) {
        return true;
      }
    }
    return false;
  }

  _updateVehicles(dt) {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (v.kind === 'TUG') {
        const ac = this.aircraft.find((a) => a.id === v.acId);
        if (!ac || ac.state !== STATES.PUSHING_BACK) {
          this.vehicles.splice(i, 1);
          continue;
        }
        v.x = ac.x + Math.cos(ac.heading) * 26;
        v.z = ac.z + Math.sin(ac.heading) * 26;
        v.heading = ac.heading;
      } else {
        // FOD inspection car / fire truck patrolling the closed runway
        v.timer -= dt;
        v.x += v.dir * v.speed * dt;
        if (v.x > 740) {
          v.dir = -1;
          v.heading = Math.PI;
        } else if (v.x < -740) {
          v.dir = 1;
          v.heading = 0;
        }
        if (v.timer <= 0) {
          this.vehicles.splice(i, 1);
        }
      }
    }
  }

  _checkApproachSeparation() {
    this.conflicts = [];
    const arrivals = this.aircraft.filter(
      (a) =>
        !a.completed &&
        (a.state === STATES.APP_FAR || a.state === STATES.APP_HANDOFF_TWR || a.state === STATES.FINAL)
    );
    const dirSign = getRunwayDirectionSign(this.dir);

    for (let i = 0; i < arrivals.length; i++) {
      for (let j = i + 1; j < arrivals.length; j++) {
        const a = arrivals[i];
        const b = arrivals[j];
        if (a.runway !== b.runway) continue;
        const d = dist2D(a.x, a.z, b.x, b.z);
        if (d < 460) {
          const level = d < 250 ? 'DANGER' : 'CAUTION';
          this.conflicts.push({ aId: a.id, bId: b.id, dist: d, level });
          if (d < 195) {
            // Trailing aircraft auto Go-Around!
            const aAhead = (a.x - b.x) * dirSign > 0;
            const trailing = aAhead ? b : a;
            this._deductSafety(
              13,
              `⚠️ 進場間距過近重飛：${trailing.callsign}`,
              `同跑道兩架進場機過近，系統已強制後方 ${trailing.callsign} 重飛拉開間隔！`
            );
            this._initiateGoAround(trailing, true);
          }
        }
      }
    }
  }

  _runAICopilot() {
    const doGround = this.aiGround || this.aiFullSpectate;
    const doApproach = this.aiApproach || this.aiFullSpectate;
    const doTower = this.aiFullSpectate;

    for (const ac of this.aircraft) {
      if (ac.completed) continue;
      const rwyObj = this.runways[ac.runway];
      const altRwy = ac.runway === 'N' ? 'S' : 'N';
      const altOpen = this.runways[altRwy].closedTimer <= 0;

      // Ground Copilot
      if (doGround) {
        if (ac.state === STATES.AT_GATE) {
          if (rwyObj.closedTimer > 0 && altOpen) this.issueCommand(ac.id, 'SWITCH_RWY', true);
          this.issueCommand(ac.id, 'CLEAR_PUSHBACK', true);
          continue;
        }
        if (ac.state === STATES.PUSHBACK_DONE) {
          if (rwyObj.closedTimer > 0 && altOpen) this.issueCommand(ac.id, 'SWITCH_RWY', true);
          else this.issueCommand(ac.id, 'CLEAR_TAXI_RWY', true);
          continue;
        }
        if (ac.state === STATES.HOLD_SHORT_RWY) {
          if (rwyObj.closedTimer > 0 && altOpen) this.issueCommand(ac.id, 'SWITCH_RWY', true);
          else this.issueCommand(ac.id, 'HANDOFF_TWR', true);
          continue;
        }
        if (ac.state === STATES.WAIT_HANDOFF_GND) {
          this.issueCommand(ac.id, 'HANDOFF_GND', true);
          continue;
        }
        if (ac.state === STATES.HOLD_CROSS_RWY) {
          const cr = ac.crossingRunway || 'N';
          if (!this.isRunwayActiveForCrossing(cr)) {
            this.issueCommand(ac.id, 'CROSS_RUNWAY', true);
          }
          continue;
        }
      }

      // Approach Copilot
      if (doApproach) {
        if (ac.state === STATES.APP_FAR || ac.state === STATES.APP_HANDOFF_TWR) {
          if (rwyObj.closedTimer > 0 && altOpen) {
            this.issueCommand(ac.id, 'SWITCH_RWY', true);
            continue;
          }
          // If conflict ahead, slow down
          const inConflict = this.conflicts.some((c) => c.aId === ac.id || c.bId === ac.id);
          if (inConflict && ac.speedMode !== 'SLOW') {
            this.issueCommand(ac.id, 'SPEED_SLOW', true);
            continue;
          }
          if (ac.state === STATES.APP_HANDOFF_TWR) {
            this.issueCommand(ac.id, 'HANDOFF_TWR', true);
            continue;
          }
        }
      }

      // Full Tower AI (Spectate mode)
      if (doTower) {
        if (ac.state === STATES.FINAL && !ac.clearedToLand) {
          if (rwyObj.closedTimer > 0) {
            this.issueCommand(ac.id, 'GO_AROUND', true);
          } else if (!this._isRunwayPhysicallyOccupied(ac.runway, ac.id)) {
            this.issueCommand(ac.id, 'CLEAR_LAND', true);
          }
        } else if (ac.state === STATES.READY_FOR_TWR || ac.state === STATES.LINED_UP) {
          if (rwyObj.closedTimer > 0 && altOpen) {
            this.issueCommand(ac.id, 'SWITCH_RWY', true);
          } else if (this.getWakeWaitFor(ac) <= 0 && !this.isRunwayOccupiedOrShortFinal(ac.runway, ac.id)) {
            this.issueCommand(ac.id, 'CLEAR_TAKEOFF', true);
          }
        } else if (ac.state === STATES.CLIMB_OUT) {
          this.issueCommand(ac.id, 'HANDOFF_DEP', true);
        }
      }
    }
  }

  /**
   * Returns count of pending actions per seat (useful for mobile tab red badges).
   */
  getAttentionCounts() {
    let app = 0;
    let gnd = 0;
    let twr = 0;
    for (const ac of this.aircraft) {
      if (ac.completed) continue;
      if (ac.state === STATES.APP_HANDOFF_TWR || (ac.state === STATES.APP_FAR && this.runways[ac.runway].closedTimer > 0)) {
        app += 1;
      } else if (
        ac.state === STATES.AT_GATE ||
        ac.state === STATES.PUSHBACK_DONE ||
        ac.state === STATES.HOLD_SHORT_RWY ||
        ac.state === STATES.HOLD_CROSS_RWY ||
        ac.state === STATES.WAIT_HANDOFF_GND
      ) {
        gnd += 1;
      } else if (
        (ac.state === STATES.FINAL && !ac.clearedToLand) ||
        ac.state === STATES.READY_FOR_TWR ||
        ac.state === STATES.LINED_UP ||
        ac.state === STATES.CLIMB_OUT
      ) {
        twr += 1;
      }
    }
    return { app, gnd, twr, total: app + gnd + twr };
  }

  getSummary() {
    const overall = Math.round(this.safetyScore * 0.65 + this.efficiencyScore * 0.35);
    let grade = 'C';
    if (overall >= 92 && this.safetyScore >= 90) grade = 'S';
    else if (overall >= 80) grade = 'A';
    else if (overall >= 65) grade = 'B';

    return {
      stageId: this.stage.id,
      stageTitle: this.stage.title,
      grade,
      overall,
      safetyScore: Math.round(this.safetyScore),
      efficiencyScore: Math.round(this.efficiencyScore),
      completedCount: this.completedCount,
      totalFlights: this.totalFlights,
      goAroundCount: this.goAroundCount,
      emergenciesHandled: this.emergenciesHandled,
      emergenciesTotal: this.emergenciesTotal,
      elapsedSeconds: Math.round(this.time),
      incidents: this.incidents.slice()
    };
  }
}
