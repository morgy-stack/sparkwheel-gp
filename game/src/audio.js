// All sound is synthesised with Web Audio at run time (no audio files): an engine drone that follows
// the player's speed, effect blips for race events, and a looping chiptune race theme.

const THEME = [
  [0, 64], [2, 67], [4, 71], [6, 69], [8, 67], [10, 64], [12, 62], [14, 64],
  [16, 64], [18, 67], [20, 72], [22, 71], [24, 69], [26, 67], [28, 69], [30, 71],
];
const BASS = [40, 40, 45, 43];

export class SoundBoard {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.nextBeat = 0;
    this.beat = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.engine = this.ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    this.engine.connect(filter).connect(this.engineGain).connect(this.master);
    this.engine.start();
    this.nextBeat = this.ctx.currentTime + 0.1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
  }

  tone(freq, dur, type = 'square', vol = 0.15, slide = 0, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  engineFor(kart, racing) {
    if (!this.ctx) return;
    const speed = Math.max(0, kart.speed);
    this.engine.frequency.setTargetAtTime(55 + speed * 0.32 + (kart.boostTime > 0 ? 40 : 0), this.ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.08 : 0.03, this.ctx.currentTime, 0.1);
  }

  music(playing) {
    if (!this.ctx || !playing) return;
    const spb = 0.14;
    while (this.nextBeat < this.ctx.currentTime + 0.25) {
      const when = this.nextBeat - this.ctx.currentTime;
      const step = this.beat % 32;
      for (const [s, note] of THEME) if (s === step) this.tone(440 * 2 ** ((note - 69) / 12), 0.22, 'square', 0.035, 0, when);
      if (step % 2 === 0) this.tone(440 * 2 ** ((BASS[Math.floor(step / 8)] - 69) / 12), 0.12, 'triangle', 0.09, 0, when);
      if (step % 4 === 2) this.tone(5000, 0.03, 'square', 0.015, -3000, when);
      this.beat++;
      this.nextBeat += spb;
    }
  }

  play(event, player) {
    const mine = event.kart === player;
    switch (event.type) {
      case 'beep': return this.tone(440, 0.18, 'square', 0.2);
      case 'go': return this.tone(880, 0.45, 'square', 0.22);
      case 'boxbreak': return mine && this.tone(700, 0.12, 'triangle', 0.18, 500);
      case 'itemready': return mine && this.tone(990, 0.1, 'square', 0.12);
      case 'useitem': return mine && this.tone(330, 0.2, 'sawtooth', 0.12, 300);
      case 'miniturbo': return mine && this.tone(220 + event.tier * 110, 0.35, 'sawtooth', 0.14, 400);
      case 'drifttier': return mine && this.tone(600 + event.tier * 200, 0.07, 'square', 0.08);
      case 'boostpad': return mine && this.tone(300, 0.3, 'sawtooth', 0.12, 500);
      case 'hop': return mine && this.tone(260, 0.06, 'triangle', 0.08, 120);
      case 'spin': return this.tone(mine ? 500 : 380, 0.5, 'sawtooth', mine ? 0.18 : 0.06, -400);
      case 'shieldpop': return this.tone(1200, 0.2, 'sine', 0.15, -600);
      case 'bump': return mine && this.tone(90, 0.12, 'square', 0.12);
      case 'lap': return mine && [0, 0.1, 0.2].forEach((w, i) => this.tone(660 * (1 + i * 0.25), 0.12, 'square', 0.12, 0, w));
      case 'finish': return mine && [0, 0.12, 0.24, 0.36].forEach((w, i) => this.tone(523 * 2 ** (i / 4), 0.3, 'square', 0.14, 0, w));
      default: return undefined;
    }
  }
}
