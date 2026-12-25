// Procedural Web Audio API SFX for Counter-Strike style Dublin 3D FPS
// Zero external audio downloads required; unlocks cleanly on first touch/click.

export class CSAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._noiseCache = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = !!m;
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  _noise(duration = 0.5) {
    if (!this._noiseCache || this._noiseCache.sampleRate !== this.ctx.sampleRate) {
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this._noiseCache = buf;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseCache;
    return src;
  }

  playShot(weaponId, volume = 1.0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    if (weaponId === 'm4a4') {
      // Crisp rifle crack + mid punch
      const n = this._noise();
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1450, t);
      f.frequency.exponentialRampToValueAtTime(380, t + 0.14);
      f.Q.value = 0.85;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32 * volume, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      n.connect(f); f.connect(ng); ng.connect(this.ctx.destination);
      n.start(t); n.stop(t + 0.18);

      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
      og.gain.setValueAtTime(0.28 * volume, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
      osc.connect(og); og.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.11);
    } else if (weaponId === 'deagle') {
      // Heavy handgun snap + metallic ring
      const n = this._noise();
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(520, t);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.36 * volume, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      n.connect(f); f.connect(ng); ng.connect(this.ctx.destination);
      n.start(t); n.stop(t + 0.24);

      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      og.gain.setValueAtTime(0.32 * volume, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(og); og.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.16);
    } else if (weaponId === 'awp') {
      // Iconic booming AWP cannon + city echo tail + bolt click
      const n = this._noise();
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(3400, t);
      f.frequency.exponentialRampToValueAtTime(160, t + 0.55);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55 * volume, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.60);
      n.connect(f); f.connect(ng); ng.connect(this.ctx.destination);
      n.start(t); n.stop(t + 0.62);

      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(26, t + 0.35);
      og.gain.setValueAtTime(0.52 * volume, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(og); og.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.40);

      // Delayed bolt cycle click (only for player's own shot)
      if (volume > 0.6) {
        setTimeout(() => this.playReloadStep('rack'), 450);
      }
    } else if (weaponId === 'knife') {
      // Fast metallic blade air whoosh
      const n = this._noise();
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(2600, t);
      f.frequency.exponentialRampToValueAtTime(650, t + 0.14);
      f.Q.value = 1.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.22 * volume, t + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      n.connect(f); f.connect(ng); ng.connect(this.ctx.destination);
      n.start(t); n.stop(t + 0.16);
    }
  }

  playEmptyClick() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, t);
    osc.frequency.exponentialRampToValueAtTime(600, t + 0.035);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.045);
  }

  playReloadStep(phase) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (phase === 'out') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.08);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.10);
    } else if (phase === 'in') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.linearRampToValueAtTime(520, t + 0.05);
      g.gain.setValueAtTime(0.20, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.10);
    } else {
      // 'rack' metallic bolt/slide pull
      const n = this._noise();
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(2800, t);
      f.frequency.linearRampToValueAtTime(4200, t + 0.06);
      f.Q.value = 3.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      n.connect(f); f.connect(ng); ng.connect(this.ctx.destination);
      n.start(t); n.stop(t + 0.10);

      osc.type = 'square';
      osc.frequency.setValueAtTime(980, t + 0.03);
      osc.frequency.exponentialRampToValueAtTime(1500, t + 0.08);
      g.gain.setValueAtTime(0.06, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(t + 0.03); osc.stop(t + 0.11);
    }
  }

  playHit(isHeadshot = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    if (isHeadshot) {
      // Iconic CS metallic headshot "dink"
      const freqs = [1820, 3420];
      for (const fr of freqs) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(fr, t);
        o.frequency.exponentialRampToValueAtTime(fr * 0.88, t + 0.14);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(this.ctx.destination);
        o.start(t); o.stop(t + 0.17);
      }
    } else {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(320, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.06);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + 0.08);
    }
  }

  playFootstep(isRunning = false, quietMult = 1.0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const n = this._noise();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(isRunning ? 520 : 260, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime((isRunning ? 0.11 : 0.038) * quietMult, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (isRunning ? 0.075 : 0.055));
    n.connect(f); f.connect(g); g.connect(this.ctx.destination);
    n.start(t); n.stop(t + 0.09);
  }

  playLand() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.14);
    this.playFootstep(true, 0.9);
  }

  playEquip() {
    if (!this._ready()) return;
    this.playReloadStep('rack');
  }

  playPlayerHurt() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.15);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.18);
  }

  playRoundBanner(win = true) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const notes = win ? [523.25, 659.25, 783.99] : [349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const st = t + idx * 0.11;
      o.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.13, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(st); o.stop(st + 0.30);
    });
  }

  playHeal() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Soft medical syringe hiss
    const n = this._noise();
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(2200, t);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.10, t + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    n.connect(f); f.connect(ng); ng.connect(this.ctx.destination);
    n.start(t); n.stop(t + 0.24);
    // Warm ascending heal chime
    [523.25, 783.99].forEach((freq, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      const st = t + idx * 0.09;
      o.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.14, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(st); o.stop(st + 0.28);
    });
  }

  playAmmoPickup() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this.playReloadStep('in');
    setTimeout(() => this.playReloadStep('rack'), 90);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(340, t + 0.04);
    o.frequency.linearRampToValueAtTime(510, t + 0.14);
    g.gain.setValueAtTime(0.001, t + 0.04);
    g.gain.linearRampToValueAtTime(0.10, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t + 0.04); o.stop(t + 0.20);
  }
}
