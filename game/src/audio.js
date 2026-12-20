// Synthesised WebAudio: propeller hum, ring chime, warning and touchdown thump.
export class FlightAudio {
  constructor() { this.ctx = null; this.engine = null; this.gain = null; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engine = this.ctx.createOscillator(); this.engine.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    this.gain = this.ctx.createGain(); this.gain.gain.value = 0.018;
    this.engine.connect(filter).connect(this.gain).connect(this.ctx.destination);
    this.engine.start();
  }
  setEngine(throttle, speed) {
    if (!this.ctx) return;
    this.engine.frequency.value = 52 + throttle * 74 + speed * 0.12;
    this.gain.gain.value = 0.010 + throttle * 0.026;
  }
  tone(freq, dur = 0.18, type = 'sine', vol = 0.08, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  }
  event(name) {
    if (name === 'ring') { this.tone(880, .16); this.tone(1318, .24, 'sine', .07, .09); }
    // A centred ("perfect") ring sounds different from a clip, so the ear
    // learns the streak the HUD is counting.
    if (name === 'perfect') [880, 1174, 1568].forEach((f, i) => this.tone(f, .22, 'sine', .075, i * .07));
    // Wheels meeting the runway: a soft thump under the propeller hum.
    if (name === 'touchdown') { this.tone(58, .28, 'sine', .16); this.tone(116, .18, 'triangle', .07, .02); }
    if (name === 'lowfuel') { this.tone(740, .11, 'square', .04); this.tone(740, .11, 'square', .04, .16); }
    if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .3, 'triangle', .08, i * .12));
    if (name === 'crash') this.tone(82, .55, 'sawtooth', .12);
    if (name === 'gear') this.tone(220, .12, 'square', .045);
    if (name === 'stall') this.tone(1180, .1, 'square', .035);
  }
}
