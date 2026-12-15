// Converts microphone audio to 16 kHz mono in 100 ms pieces.
const TAPS = 32;    // samples on either side that shape each new one, at 48 kHz
const PHASES = 64;  // positions between two samples

class Mic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.reach = Math.max(8, Math.ceil((TAPS * this.step) / 3));
    // Removes what 16 kHz cannot hold, which would come back as noise.
    const cut = Math.min(0.46 / this.step, 0.5);
    this.filter = Array.from({ length: PHASES + 1 }, (_, p) => {
      const weights = Float32Array.from({ length: 2 * this.reach }, (_, i) => {
        const x = i - this.reach + 1 - p / PHASES;
        const wave = x ? Math.sin(2 * Math.PI * cut * x) / (Math.PI * x) : 2 * cut;
        return Math.abs(x) < this.reach ? wave * (0.5 + 0.5 * Math.cos((Math.PI * x) / this.reach)) : 0;
      });
      const sum = weights.reduce((a, b) => a + b, 0);
      return weights.map((w) => w / sum);
    });
    this.past = new Float32Array(2 * this.reach);
    this.next = this.reach; // where in `past` + new samples the next one falls
    this.loud = [];         // how loud each channel has been
    this.out = new Float32Array(1600);
    this.filled = 0;
  }

  // Some iPhones give two channels with one of them empty: use the louder.
  pick(channels) {
    let best = 0;
    channels.forEach((samples, c) => {
      let sum = 0;
      for (const v of samples) sum += v * v;
      this.loud[c] = (this.loud[c] ?? 0) * 0.995 + sum;
      if (this.loud[c] > this.loud[best] * (c === this.channel ? 1 : 2)) best = c;
    });
    this.channel = best;
    return channels[best];
  }

  process([input]) {
    if (!input.length) return true;
    const samples = this.pick(input);
    const all = new Float32Array(this.past.length + samples.length);
    all.set(this.past);
    all.set(samples, this.past.length);
    while (this.next + this.reach < all.length) {
      const whole = Math.floor(this.next);
      const weights = this.filter[Math.round((this.next - whole) * PHASES)];
      let sum = 0;
      for (let i = 0, at = whole - this.reach + 1; i < weights.length; i++, at++) sum += all[at] * weights[i];
      this.out[this.filled++] = sum;
      if (this.filled === this.out.length) {
        const piece = this.out;
        this.port.postMessage(piece.buffer, [piece.buffer]);
        this.out = new Float32Array(1600);
        this.filled = 0;
      }
      this.next += this.step;
    }
    this.next -= samples.length;
    this.past = all.slice(-this.past.length);
    return true;
  }
}
registerProcessor('mic', Mic);
