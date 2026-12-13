// Listens on the device itself: finds where someone is speaking, then writes
// down what they said in English. Used as a Home Screen app, where iPhones do
// not offer their own speech recognition. No audio leaves the device.
import { AutoModel, AutoProcessor, Tensor, pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

env.allowLocalModels = false;

const RATE = 16000;
const FRAME = 512;                 // what the speech detector expects: 32 ms
const SPEECH = 0.4;                // likelihood that starts a phrase
const SILENCE = 0.2;               // and below which it may be ending
const PAUSE = 0.65 * RATE;         // quiet that ends a phrase
const BREATH = 0.2 * RATE;         // quiet that may be the end: write it down now, to be ready
const LEAD_IN = 0.3 * RATE;        // kept from before speech was noticed
const SHORTEST = 0.25 * RATE;      // anything briefer is a click or cough
const LONGEST = 9 * RATE;          // talking non-stop: cut at the quietest recent moment
const LIVE_EVERY = 0.6 * RATE;
const VOICE_MODEL = 'onnx-community/wespeaker-voxceleb-resnet34-LM';
const VOICE_FRAMES = Math.round((3 * RATE) / FRAME); // enough to know a voice by

let detector, writer;
let voices = null;                 // describes whose voice it is, when that is wanted
let voicesWanted = false;
let phraseNumber = 0;
let memory;                        // the detector's running state
const rate = new Tensor('int64', [BigInt(RATE)], []);

let audio = new Float32Array(0);   // not yet checked for speech
let phrase = [];                   // frames of the current phrase, or the lead-in
let likelihoods = [];
let speaking = false;
let spoken = 0;
let quiet = 0;
let sinceLive = 0;
let guess = { spoken: 0, text: '' }; // the latest guess, and how much speech it covered
let liveCost = 0;                  // how long the last guess took, in samples
let working = false;
let finish = false;

async function loadVoices(progress_callback) {
  const prepare = await AutoProcessor.from_pretrained(VOICE_MODEL);
  const model = await AutoModel.from_pretrained(VOICE_MODEL, { dtype: 'q8', device: 'wasm', progress_callback });
  voices = async (sound) => Object.values(await model(await prepare(sound)))[0].data.slice();
}

async function load() {
  const files = new Map();
  const progress_callback = (p) => {
    if (p.status !== 'progress' || !p.file) return;
    files.set(p.name + p.file, p.loaded || 0);
    let loaded = 0;
    for (const n of files.values()) loaded += n;
    postMessage({ type: 'progress', loaded });
  };
  detector = await AutoModel.from_pretrained('onnx-community/silero-vad', {
    config: { model_type: 'custom' }, dtype: 'fp32', device: 'wasm', progress_callback,
  });
  writer = await pipeline('automatic-speech-recognition', 'onnx-community/moonshine-base-ONNX', {
    dtype: 'q8', device: 'wasm', progress_callback,
  });
  if (voicesWanted) await loadVoices(progress_callback);
  reset();
  await writer(new Float32Array(RATE), { max_new_tokens: 2 }); // warm up
  postMessage({ type: 'ready' });
}

function reset() {
  memory = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
  audio = new Float32Array(0);
  newPhrase();
}

function newPhrase(carry = [], carryLikelihoods = []) {
  phrase = carry;
  likelihoods = carryLikelihoods;
  speaking = carry.length > 0;
  spoken = carry.length * FRAME;
  quiet = sinceLive = 0;
  guess = { spoken: 0, text: '' };
}

function join(frames) {
  const all = new Float32Array(frames.length * FRAME);
  frames.forEach((f, i) => all.set(f, i * FRAME));
  return all;
}

async function write(frames) {
  const began = performance.now();
  const sound = join(frames);
  const { text } = await writer(sound, { max_new_tokens: Math.ceil((sound.length / RATE) * 7) + 3 });
  liveCost = ((performance.now() - began) / 1000) * RATE;
  return /\p{L}/u.test(text) ? text.trim() : '';
}

async function checkFrame(frame) {
  const { stateN, output } = await detector({ input: new Tensor('float32', frame, [1, FRAME]), sr: rate, state: memory });
  memory = stateN;
  const likely = output.data[0];
  phrase.push(frame);
  likelihoods.push(likely);

  if (!speaking) {
    if (likely > SPEECH) {
      speaking = true;
      spoken = FRAME;
      quiet = 0;
    } else if (phrase.length * FRAME > LEAD_IN) {
      phrase.shift();
      likelihoods.shift();
    }
    return;
  }
  sinceLive += FRAME;
  if (likely > SILENCE) {
    spoken += FRAME;
    quiet = 0;
  } else {
    quiet += FRAME;
  }
  if (quiet >= PAUSE) await settle(phrase.length);
  else if (phrase.length * FRAME >= LONGEST) await settle(quietestRecent());
}

function quietestRecent() {
  let best = phrase.length - 1;
  for (let i = phrase.length - 1; i > phrase.length * 0.6; i--) if (likelihoods[i] < likelihoods[best]) best = i;
  return best + 1;
}

async function settle(count) {
  const said = phrase.slice(0, count);
  const voiced = said.filter((_, i) => likelihoods[i] > SPEECH).slice(0, VOICE_FRAMES);
  const enough = spoken >= SHORTEST;
  const ready = count === phrase.length && guess.spoken === spoken ? guess.text : null;
  newPhrase(phrase.slice(count), likelihoods.slice(count));
  const text = enough ? ready ?? await write(said) : '';
  const number = ++phraseNumber;
  postMessage({ type: 'heard', final: true, text, phrase: number });
  if (!text || !voicesWanted || !voices || voiced.length * FRAME < RATE / 2) return;
  postMessage({ type: 'voice', phrase: number, voice: await voices(join(voiced)), seconds: (voiced.length * FRAME) / RATE });
}

async function work() {
  if (working || !writer) return;
  working = true;
  for (;;) {
    while (audio.length >= FRAME) {
      const frame = audio.slice(0, FRAME);
      audio = audio.slice(FRAME);
      await checkFrame(frame);
    }
    if (finish) {
      finish = false;
      if (speaking) await settle(phrase.length);
      reset();
    }
    // Caught up: show a guess, less often on a slower device.
    const due = quiet >= BREATH || sinceLive >= Math.max(LIVE_EVERY, liveCost * 1.5);
    if (speaking && spoken >= SHORTEST && guess.spoken !== spoken && due) {
      sinceLive = 0;
      const covered = spoken;
      const likely = quiet >= BREATH;
      const text = await write(phrase);
      guess = { spoken: covered, text };
      if (text) postMessage({ type: 'heard', final: false, likely, text });
    }
    await new Promise((r) => setTimeout(r, 0)); // let newer audio in
    if (audio.length < FRAME && !finish) break;
  }
  working = false;
}

onmessage = ({ data }) => {
  if (data.type === 'load') {
    voicesWanted = data.voices;
    load().catch((e) => postMessage({ type: 'load-error', message: String(e?.message || e) }));
  } else if (data.type === 'audio') {
    const piece = new Int16Array(data.piece);
    const more = new Float32Array(audio.length + piece.length);
    more.set(audio);
    for (let i = 0; i < piece.length; i++) more[audio.length + i] = piece[i] / 32768;
    audio = more;
    work().catch(failed);
  } else if (data.type === 'voices') {
    voicesWanted = data.on;
    if (data.on && !voices) loadVoices().catch((e) => postMessage({ type: 'trouble', message: String(e?.message || e) }));
  } else if (data.type === 'finish') {
    finish = true;
    work().catch(failed);
  }
};

function failed(e) {
  working = false;
  reset();
  postMessage({ type: 'trouble', message: String(e?.message || e) });
}

postMessage({ type: 'worker-ready' });
