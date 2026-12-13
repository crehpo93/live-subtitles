// Stand-in for the speech service: fakes the microphone with a tone and plays
// a scripted conversation through a fake connection. Loaded by tests only.
export const log = { frames: 0, bytes: 0, first: 0, last: 0, config: null, ended: false, protocols: null, sockets: 0 };
const RealSocket = window.WebSocket;

export function fakeMic() {
  navigator.mediaDevices.getUserMedia = async () => {
    const ctx = new AudioContext();
    await ctx.resume();
    const tone = ctx.createOscillator();
    const out = ctx.createMediaStreamDestination();
    tone.connect(out);
    tone.start();
    return out.stream;
  };
}

export function realService() { window.WebSocket = RealSocket; }

export function fakeService(script) {
  window.WebSocket = class {
    static OPEN = 1;
    readyState = 0;
    constructor(url, protocols) {
      log.protocols = protocols; log.sockets++; log.socket = this;
      setTimeout(() => { this.readyState = 1; this.onopen(); }, 300);
    }
    send(data) {
      if (data === '') { log.ended = true; return setTimeout(() => this.reply({ tokens: [], finished: true }), 50); }
      if (typeof data === 'string') { log.config = JSON.parse(data); this.play(); return; }
      log.frames++; log.bytes += data.byteLength; log.first ||= performance.now(); log.last = performance.now();
    }
    close() { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.onclose?.(), 0); }
    reply(m) { this.onmessage({ data: JSON.stringify(m) }); }
    async play() {
      let clock = 0;
      for (const [speaker, en, es] of script) {
        const words = en.split(/(?= )/);
        for (let i = 0; i < words.length; i++) {
          const guess = words.slice(0, i + 1).map((text, k) => ({ text, speaker, is_final: false, language: 'en', translation_status: 'original', start_ms: clock + k * 200, end_ms: clock + k * 200 + 180 }));
          if (this.readyState !== 1) return;
          this.reply({ tokens: guess });
          await new Promise((r) => setTimeout(r, 60));
        }
        this.reply({ tokens: words.map((text, k) => ({ text, speaker, is_final: true, language: 'en', translation_status: 'original', start_ms: clock + k * 200, end_ms: clock + k * 200 + 180 })) });
        clock += words.length * 200 + 300;
        await new Promise((r) => setTimeout(r, 150));
        if (this.readyState !== 1) return;
        this.reply({ tokens: es.split(/(?= )/).map((text) => ({ text, is_final: true, language: 'es', source_language: 'en', translation_status: 'translation' })) });
      }
    }
  };
}