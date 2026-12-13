// Converts microphone audio to 16 kHz, 16-bit mono in 100 ms pieces.
class Mic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.sum = 0;
    this.count = 0;
    this.position = 0;
    this.out = new Int16Array(1600);
    this.filled = 0;
  }

  process([input]) {
    const samples = input[0];
    if (!samples) return true;
    for (let i = 0; i < samples.length; i++) {
      this.sum += samples[i];
      this.count++;
      this.position++;
      if (this.position < this.step) continue;
      this.position -= this.step;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = 0;
      this.count = 0;
      this.out[this.filled++] = value * 32767;
      if (this.filled === this.out.length) {
        const piece = this.out;
        this.port.postMessage(piece.buffer, [piece.buffer]);
        this.out = new Int16Array(1600);
        this.filled = 0;
      }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
