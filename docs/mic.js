// The microphone as 16 kHz, 16-bit mono pieces of 100 ms.
export class Microphone {
  #context = null;
  #stream = null;
  #nodes = null; // held so the browser cannot clear them away while listening

  // Call straight from a tap: iPhones only allow audio to start that way.
  // Rejects with 'blocked' or 'no-mic', or 'stopped' if stop() came first.
  async start({ onPiece, onLost }) {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    this.#context = context;
    context.resume().catch(() => {});
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // Call-style processing favours one close voice; a room needs them all.
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
      });
      if (this.#context !== context) {
        stream.getTracks().forEach((t) => t.stop());
        throw 'stopped';
      }
      this.#stream = stream;
      await context.audioWorklet.addModule('./mic-worklet.js');
    } catch (e) {
      if (this.#context !== context) throw 'stopped';
      this.stop();
      throw e?.name === 'NotAllowedError' ? 'blocked' : 'no-mic';
    }
    if (this.#context !== context) throw 'stopped';
    const node = new AudioWorkletNode(context, 'mic', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    node.port.onmessage = ({ data }) => { if (this.#context === context) onPiece(data); };
    const source = context.createMediaStreamSource(this.#stream);
    source.connect(node);
    this.#nodes = [source, node];
    this.#stream.getAudioTracks()[0].onended = () => { this.stop(); onLost(); };
    context.resume().catch(() => {});
  }

  stop() {
    this.#stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    this.#context?.close().catch(() => {});
    this.#stream = this.#context = this.#nodes = null;
  }
}
