// Voices mode: streams the microphone to Soniox, which returns the words, who
// spoke them (as numbers) and the Spanish.
import { Conversation } from './conversation.js';

const ADDRESS = 'wss://stt-rt.soniox.com/transcribe-websocket';
const MAX_QUEUE = 100;            // 10 seconds of audio kept while (re)connecting
const QUIET_LIMIT = 10 * 60_000;  // the service charges for silence too

const SLANG = {
  'hit me up': 'escríbeme', 'ghosted': 'dejó de contestarle', 'throwing shade': 'lanzando indirectas',
  'no cap': 'en serio', "I'm down": 'me apunto', 'my bad': 'perdón, fue culpa mía', 'that slaps': 'está buenísimo',
  'left me on read': 'me dejó en visto', 'no-brainer': 'decisión obvia', "I'm beat": 'estoy agotado',
};

const settings = (names) => ({
  model: 'stt-rt-v6',
  audio_format: 'pcm_s16le',
  sample_rate: 16000,
  num_channels: 1,
  language_hints: ['en', 'es'],
  enable_language_identification: true,
  enable_speaker_diarization: true,
  translation: { type: 'one_way', target_language: 'es' },
  context: {
    general: [
      { key: 'setting', value: 'Casual live conversation between family and friends' },
      { key: 'style', value: 'Informal spoken English with slang and idioms. Translate the meaning, not the words, into natural everyday Spanish.' },
    ],
    terms: names,
    translation_terms: Object.entries(SLANG).map(([source, target]) => ({ source, target })),
  },
});

export class VoiceSession {
  #socket = null;
  #audio = null;
  #stream = null;
  #queue = [];
  #running = false;
  #retries = 0;
  #lastHeard = 0;
  #quietTimer = null;
  #conversation = null;

  // on: { lines(update, part), listening(), reconnecting(), stopped(reason) }
  // `part` is a new object each time the service starts numbering voices afresh.
  constructor({ key, names, on }) {
    Object.assign(this, { key, names, on });
  }

  // Call straight from a tap: iPhones only allow audio to start that way.
  async start() {
    this.#running = true;
    this.#audio = new (window.AudioContext || window.webkitAudioContext)();
    this.#audio.resume().catch(() => {});
    try {
      this.#stream = await navigator.mediaDevices.getUserMedia({
        // Call-style processing favours one close voice; a room needs them all.
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
      });
      await this.#audio.audioWorklet.addModule('./mic-worklet.js');
    } catch (e) {
      return this.#end(e?.name === 'NotAllowedError' ? 'blocked' : 'no-mic');
    }
    if (!this.#running) return this.#releaseMic();
    const mic = new AudioWorkletNode(this.#audio, 'mic', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
    mic.port.onmessage = ({ data }) => this.#send(data);
    this.#audio.createMediaStreamSource(this.#stream).connect(mic);
    this.#stream.getAudioTracks()[0].onended = () => this.#end('no-mic');
    this.#lastHeard = Date.now();
    this.#quietTimer = setInterval(() => {
      if (Date.now() - this.#lastHeard > QUIET_LIMIT) this.#end('quiet');
    }, 15_000);
    this.#connect();
  }

  stop() {
    this.#end('asked');
  }

  #connect() {
    const socket = new WebSocket(ADDRESS, ['soniox-api-key', this.key]);
    this.#socket = socket;
    this.#conversation = new Conversation();
    const conversation = this.#conversation;
    const part = {};
    let finished = false;

    socket.onopen = () => {
      socket.send(JSON.stringify(settings(this.names)));
      if (!this.#running) return socket.send('');
      for (const piece of this.#queue.splice(0)) socket.send(piece);
      this.on.listening();
    };
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.error_code) {
        finished = true;
        return this.#refused(message);
      }
      this.#retries = 0;
      if (message.tokens?.length) {
        this.#lastHeard = Date.now();
        this.on.lines(conversation.update(message.tokens), part);
      }
      if (message.finished) {
        finished = true;
        socket.close();
        if (this.#running) this.#reconnect();
      }
    };
    socket.onclose = () => {
      if (!finished && this.#running && socket === this.#socket) this.#reconnect();
    };
  }

  #refused({ error_code: code, error_type: type, error_message: text }) {
    if (code === 401 || code === 403) return this.#end('key');
    if (code === 402) return this.#end('credit');
    console.error('Speech service:', code, type, text);
    if (code === 400) return this.#end('service');
    if (this.#running) this.#reconnect();
  }

  #reconnect() {
    if (++this.#retries > 5) return this.#end('connection');
    this.on.reconnecting();
    setTimeout(() => { if (this.#running) this.#connect(); }, 400 * 2 ** this.#retries);
  }

  #send(piece) {
    if (!this.#running) return;
    if (this.#socket?.readyState === WebSocket.OPEN) return this.#socket.send(piece);
    this.#queue.push(piece);
    if (this.#queue.length > MAX_QUEUE) this.#queue.shift();
  }

  #releaseMic() {
    clearInterval(this.#quietTimer);
    this.#stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    this.#audio?.close().catch(() => {});
    this.#stream = this.#audio = null;
  }

  #end(reason) {
    if (!this.#running) return;
    this.#running = false;
    this.#releaseMic();
    const socket = this.#socket;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(''); // ask for the last words, then let it close itself
      setTimeout(() => socket.close(), 4000);
    } else {
      socket?.close();
    }
    this.on.stopped(reason);
  }
}
