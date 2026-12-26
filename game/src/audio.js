// Synthesized sound: a wandering pentatonic music loop, birdsong by day,
// crickets by night, and little foley for steps, wheels, bells and quests.
// No audio files — everything is WebAudio oscillators and filtered noise.

export class SoundBank {
  constructor() { this.ctx = null; this.master = null; this.step = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }
  tone(freq, dur, type = 'sine', gain = 0.12, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  noise(dur, gain = 0.06, freq = 900, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }
  footstep(swim) { this.noise(0.07, swim ? 0.09 : 0.035, swim ? 600 : 320); }
  pickup() { this.tone(880, 0.14, 'sine', 0.1); this.tone(1318, 0.2, 'sine', 0.09, 0, 0.07); }
  shard() { [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.11, 0, i * 0.08)); }
  bell() { this.tone(523, 1.6, 'sine', 0.16); this.tone(784, 1.2, 'sine', 0.08, 0, 0.02); this.tone(1046, 0.9, 'sine', 0.05, 0, 0.04); }
  questDone() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, 0, i * 0.11)); }
  talk() { this.tone(440 + Math.random() * 160, 0.09, 'triangle', 0.05); }
  engine(on) { if (on) { this.tone(82, 0.5, 'sawtooth', 0.07, 60); this.noise(0.4, 0.04, 240); } else this.tone(120, 0.35, 'sawtooth', 0.05, -70); }
  splash() { this.noise(0.22, 0.1, 750); }
  fanfare() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.13, 0, i * 0.14)); }

  // One gentle bar of wandering music; called on a slow timer by the loop.
  musicBar(night) {
    if (!this.ctx) return;
    const scale = night ? [220, 261.6, 329.6, 392, 440] : [261.6, 329.6, 392, 493.9, 587.3, 659.3];
    const root = scale[this.step % scale.length];
    this.tone(root / 2, 2.6, 'sine', 0.055);
    for (let i = 0; i < 3; i++) {
      const f = scale[(this.step + i * 2) % scale.length] * (i === 2 ? 2 : 1);
      this.tone(f, 1.1, 'triangle', 0.045, 0, i * 0.42);
    }
    if (night) { this.tone(4200, 0.06, 'sine', 0.012); this.tone(4200, 0.06, 'sine', 0.012, 0, 0.12); }
    else if (Math.random() < 0.7) { const f = 2400 + Math.random() * 1400; this.tone(f, 0.12, 'sine', 0.02, 500); }
    this.step++;
  }
}
