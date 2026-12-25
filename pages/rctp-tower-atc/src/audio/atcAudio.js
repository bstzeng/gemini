/**
 * ATC Audio & Radio Speech Engine
 * - Web Audio API procedural SFX: radio PTT squelch click/static, tower chime,
 *   conflict/emergency alarm, jet takeoff roar, touchdown squeal, storm rain & thunder.
 * - Web Speech API English ATC pilot/controller transmissions with distinct voice pitch.
 */

export class ATCAudio {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.voiceEnabled = true;
    this.rainNode = null;
    this.rainGain = null;
    this.lastSpeakTime = 0;
  }

  unlock() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _noiseBuffer(durationSec = 0.2) {
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * durationSec);
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  playRadioClick() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.085);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 2.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playChime() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, now);
    osc.frequency.setValueAtTime(1046, now + 0.09);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playAlert(kind = 'danger') {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = kind === 'success' ? [660, 880] : kind === 'warning' ? [520, 620] : [880, 620, 880];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = kind === 'danger' ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      const t0 = now + idx * 0.13;
      gain.gain.setValueAtTime(0.07, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    });
  }

  playTakeoffRoar() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(1.6);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 1.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playTouchdown() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playThunder() {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(1.8);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  setRainAmbience(active) {
    if (!active || !this.sfxEnabled) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      }
      return;
    }
    this.unlock();
    if (!this.ctx) return;
    if (!this.rainNode) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer(2.5);
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.7;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.035;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.rainNode = src;
      this.rainGain = gain;
    } else {
      this.rainGain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 0.25);
    }
  }

  speakRadio(textEn, pitch = 1.0, rate = 1.08) {
    if (!this.voiceEnabled || !textEn) return;
    if (!('speechSynthesis' in window)) return;
    const now = performance.now();
    // Avoid speech queue pile-up during rapid clicks or 4x speed
    if (now - this.lastSpeakTime < 420) {
      window.speechSynthesis.cancel();
    }
    this.lastSpeakTime = now;
    try {
      const utter = new SpeechSynthesisUtterance(textEn);
      utter.lang = 'en-US';
      utter.pitch = Math.max(0.75, Math.min(1.35, pitch));
      utter.rate = rate;
      utter.volume = 0.82;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  stopSpeech() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }
}
