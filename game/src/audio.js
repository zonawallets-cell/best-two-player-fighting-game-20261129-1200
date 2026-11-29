// audio.js: every sound is synthesized with WebAudio — no audio files, no network.
// Hit thuds, swings, blocks, bells, KO booms, and a low forge-groove music loop.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicOn = true;
    this.step = 0;
    this.nextNoteTime = 0;
    this.noiseBuffer = null;
  }

  /** Must be called from a user gesture at least once; later calls are harmless. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.nextNoteTime = this.ctx.currentTime + 0.1;
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  tone(freq, dur, type, vol, slideTo, when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq, type = 'lowpass', when = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  swing() { this.noise(0.12, 0.16, 1800, 'bandpass'); }
  hitLight() {
    this.tone(180, 0.09, 'sine', 0.5, 60);
    this.noise(0.08, 0.35, 900);
  }
  hitHeavy() {
    this.tone(120, 0.18, 'sine', 0.7, 40);
    this.noise(0.16, 0.5, 500);
    this.tone(60, 0.22, 'triangle', 0.4, 30, 0.02);
  }
  block() {
    this.tone(620, 0.07, 'square', 0.16, 480);
    this.noise(0.05, 0.2, 3200, 'highpass');
  }
  jump() { this.tone(280, 0.12, 'sine', 0.18, 520); }
  special() {
    this.noise(0.35, 0.3, 2400, 'bandpass');
    this.tone(90, 0.3, 'sawtooth', 0.25, 220);
  }
  ko() {
    this.tone(70, 0.6, 'sine', 0.8, 28);
    this.noise(0.5, 0.6, 300);
    this.tone(140, 0.4, 'triangle', 0.3, 50, 0.05);
  }
  bell() {
    this.tone(880, 0.5, 'sine', 0.3);
    this.tone(1318, 0.4, 'sine', 0.18, null, 0.02);
  }
  uiClick() { this.tone(740, 0.06, 'square', 0.12, 660); }
  roundWin() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.22, null, i * 0.09));
  }

  /** Forge groove: 16-step loop, kick + bass riff + hat ticks, scheduled ahead. */
  updateMusic() {
    if (!this.ctx || !this.musicOn) return;
    const spb = 60 / 132 / 4; // 132 BPM, 16th notes
    while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
      const s = this.step % 16;
      const when = Math.max(0, this.nextNoteTime - this.ctx.currentTime);
      if (s % 4 === 0) this.tone(55, 0.14, 'sine', 0.5, 38, when);
      if (s % 2 === 1) this.noise(0.03, 0.06, 7000, 'highpass', when);
      const bass = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 58.3, 0, 73.4, 0][s];
      if (bass) this.tone(bass, 0.2, 'sawtooth', 0.1, null, when);
      if (s === 0 || s === 10) this.tone(220, 0.1, 'triangle', 0.05, null, when);
      this.step += 1;
      this.nextNoteTime += spb;
    }
  }
}
