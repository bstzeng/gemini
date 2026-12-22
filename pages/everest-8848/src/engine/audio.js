/**
 * Procedural Web Audio Engine (Q58, Q59)
 * - Activates strictly after first user gesture.
 * - Distinct footsteps/interactions: snow, hard_snow, blue_ice, gravel,
 *   aluminum_ladder, ice_wall, tent, fixed_rope.
 * - Altitude-scaled wind ambience & avalanche rumble.
 * - Original ambient harmonic motifs triggered ONLY at milestone moments.
 */

export class EverestAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.muted = false;
    this.volume = 0.7;
    this.ready = false;
    this.noiseBuffer = null;
    this._playedMotifs = new Set();
  }

  unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer (2 seconds)
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Continuous altitude wind loop
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = "bandpass";
      this.windFilter.frequency.value = 320;
      this.windFilter.Q.value = 1.6;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.06;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      this.ready = true;
    } catch (_) {}
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
  }

  updateAmbience(elevM, weather, isHidden) {
    if (!this.ready || !this.windGain || !this.windFilter) return;
    if (isHidden) {
      this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      return;
    }
    const altNorm = Math.max(0, Math.min(1, (elevM - 5364) / 3500));
    const weatherBoost = weather === "snow" ? 1.5 : weather === "fog" ? 0.85 : weather === "cloudy" ? 1.15 : 1.0;
    const gain = (0.04 + altNorm * 0.12) * weatherBoost;
    const freq = 260 + altNorm * 520 + (weather === "snow" ? 180 : 0);
    this.windGain.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.4);
    this.windFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.4);
  }

  playSurfaceStep(surface) {
    if (!this.ready || this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    if (surface === "aluminum_ladder") {
      // Hollow metallic rung clank
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      const base = 360 + Math.random() * 90;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.11);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    // Filtered noise burst for snow / hard_snow / blue_ice / gravel / ice_wall / tent
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    let dur = 0.09;
    let peak = 0.11;
    if (surface === "snow") {
      filter.type = "lowpass";
      filter.frequency.value = 900 + Math.random() * 200;
      dur = 0.12;
      peak = 0.09;
    } else if (surface === "hard_snow") {
      filter.type = "bandpass";
      filter.frequency.value = 1400 + Math.random() * 350;
      filter.Q.value = 1.2;
      dur = 0.08;
      peak = 0.11;
    } else if (surface === "blue_ice" || surface === "ice_wall") {
      // Crisp crampon bite into blue ice
      filter.type = "highpass";
      filter.frequency.value = 2200 + Math.random() * 600;
      dur = 0.065;
      peak = 0.13;
    } else if (surface === "gravel") {
      filter.type = "bandpass";
      filter.frequency.value = 1800 + Math.random() * 500;
      filter.Q.value = 0.9;
      dur = 0.075;
      peak = 0.12;
    } else if (surface === "tent") {
      filter.type = "lowpass";
      filter.frequency.value = 500;
      dur = 0.11;
      peak = 0.07;
    } else {
      filter.type = "lowpass";
      filter.frequency.value = 1100;
    }

    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, dur + 0.02);
  }

  playRopeClip(clipped = true) {
    if (!this.ready || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(clipped ? 1580 : 1040, now);
    osc.frequency.exponentialRampToValueAtTime(clipped ? 2350 : 720, now + 0.06);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playAvalancheRumble() {
    if (!this.ready || this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.linearRampToValueAtTime(290, now + 2.2);
    filter.frequency.exponentialRampToValueAtTime(90, now + 6.5);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 1.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 6.8);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 7.0);
  }

  /**
   * Original alpine harmonic motif played ONLY at key story milestones (Q59).
   */
  playMilestoneMotif(motifId) {
    if (!this.ready || this.muted || !this.ctx) return;
    if (this._playedMotifs.has(motifId)) return;
    this._playedMotifs.add(motifId);

    const palettes = {
      ebc_depart: [220, 277.18, 329.63, 440],
      icefall_sunrise: [293.66, 369.99, 440, 587.33],
      cwm_reveal: [261.63, 329.63, 392.0, 523.25],
      south_col_dusk: [196.0, 246.94, 293.66, 392.0],
      summit_dawn: [261.63, 329.63, 392.0, 523.25, 659.25, 783.99],
    };
    const notes = palettes[motifId] || palettes.ebc_depart;
    const now = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.55;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.075, t0 + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 2.6);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 2.7);
    });
  }
}
