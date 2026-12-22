// audio.js — every sound is synthesised with WebAudio oscillators: engine
// hum that tracks your speed, countdown beeps, pickups, boosts and spins.
// Nothing loads, and nothing starts until the player presses a key or clicks.
export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 70;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    osc.connect(filter).connect(this.engineGain).connect(this.master);
    osc.start();
    this.engine = osc;
  }

  setEngine(speedRatio, boosting) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(65 + speedRatio * 175 + (boosting ? 55 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.035 + speedRatio * 0.05, t, 0.09);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.12); }
  pickup() { this.tone(660, 0.12, 'sine', 0.16, 990); this.tone(1320, 0.16, 'sine', 0.1, 0, 0.07); }
  boost() { this.tone(300, 0.45, 'sawtooth', 0.1, 980); }
  spin() { this.tone(720, 0.55, 'triangle', 0.16, 140); }
  block() { this.tone(520, 0.2, 'sine', 0.14, 780); }
  lap(final) {
    this.tone(784, 0.16, 'square', 0.1);
    this.tone(final ? 1175 : 988, 0.3, 'square', 0.1, 0, 0.15);
  }
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.34, 'triangle', 0.16, 0, i * 0.16));
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
