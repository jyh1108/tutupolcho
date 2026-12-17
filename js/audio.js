// Lightweight synthesized arcade UI sound effects (no external audio files)
class ArcadeAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, dur, type = 'triangle', vol = 0.06, slideTo = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  click() {
    this._tone(520, 0.055, 'square', 0.035, 360);
  }

  confirm() {
    this._tone(440, 0.07, 'triangle', 0.06, 660);
    setTimeout(() => this._tone(660, 0.11, 'triangle', 0.06, 880), 65);
  }

  cancel() {
    this._tone(360, 0.08, 'sawtooth', 0.04, 210);
  }

  tab() {
    this._tone(620, 0.05, 'triangle', 0.045, 740);
  }

  searchStart() {
    this._tone(380, 0.08, 'square', 0.04, 520);
    setTimeout(() => this._tone(520, 0.09, 'square', 0.04, 760), 80);
  }

  coin() {
    this._tone(880, 0.06, 'sine', 0.055, 1175);
    setTimeout(() => this._tone(1175, 0.12, 'sine', 0.05, 1568), 60);
  }
}

export const sfx = new ArcadeAudio();
