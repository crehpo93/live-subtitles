// Listens on the device itself: finds where someone is speaking, then writes
// down what they said in English. Used as a Home Screen app, where iPhones do
// not offer their own speech recognition. No audio leaves the device.
import { AutoModel, AutoProcessor, Tensor, pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

import { turns, divide } from './turns.js';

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
const LONGEST_SLOW = 6.5 * RATE;   // the same on a slow device: a little less accurate, but seconds sooner
const LIVE_EVERY = 0.6 * RATE;
const LATE = 0.5 * RATE;           // sound waiting this long: skip whatever can be skipped
const VOICE_MODEL = 'onnx-community/wespeaker-voxceleb-resnet34-LM';
const VOICE_FRAMES = Math.round((3 * RATE) / FRAME); // enough to know a voice by

const STRETCH = Math.round((1.5 * RATE) / FRAME);    // and enough to notice that the speaker changed

const LOUDNESS = 0.06;             // where voices are brought to, so distant people are noticed too
const MOST_GAIN = 30;

let detector, writer;
let voices = null;                 // describes whose voice it is, when that is wanted
let voicesWanted = false;
let unhurried = false;             // tests send all the sound at once, so being behind means nothing
let voiceCost = 0;                 // how long describing a voice takes, per second of sound
let phraseNumber = 0;
let level = LOUDNESS / 3;          // how loud it has been lately
let clock = 0;                     // frames heard so far
let tail = new Float32Array(64);   // the detector also needs the end of the sound before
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
let writeCost = 0;                 // how long writing down takes, per second of sound
let liveCost = 0;                  // how long the last guess took, in samples
let working = false;
let untold = [];                   // settled phrases still waiting to hear whose they are
let finish = false;

async function loadVoices(progress_callback) {
  const prepare = await AutoProcessor.from_pretrained(VOICE_MODEL);
  const model = await AutoModel.from_pretrained(VOICE_MODEL, { dtype: 'q8', device: 'wasm', progress_callback });
  voices = async (frames) => {
    const began = performance.now();
    const voice = Object.values(await model(await prepare(join(frames))))[0].data.slice();
    voiceCost = (performance.now() - began) / 1000 / ((frames.length * FRAME) / RATE);
    return voice;
  };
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
  tail = new Float32Array(64);
  memory = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
  audio = new Float32Array(0);
  clock = 0;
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
  if (sound.length >= 2 * RATE) writeCost += (liveCost / sound.length - writeCost) * (writeCost ? 0.3 : 1);
  return /\p{L}/u.test(text) ? text.trim() : '';
}

// Turns quiet sound up. Follows a rise within a third of a second and lets go
// over several, so that gaps between words are not turned into noise.
function turnUp(frame) {
  let sum = 0;
  for (const v of frame) sum += v * v;
  const loud = Math.sqrt(sum / frame.length);
  level += (loud - level) * (loud > level ? 0.12 : 0.006);
  const gain = Math.max(1, Math.min(MOST_GAIN, LOUDNESS / (level + 1e-6)));
  return frame.map((v) => Math.max(-1, Math.min(1, v * gain)));
}

async function checkFrame(sound) {
  const frame = turnUp(sound);
  const wide = new Float32Array(FRAME + 64);
  wide.set(tail);
  wide.set(frame, 64);
  tail = frame.slice(-64);
  const { stateN, output } = await detector({ input: new Tensor('float32', wide, [1, FRAME + 64]), sr: rate, state: memory });
  memory = stateN;
  const likely = output.data[0];
  phrase.push(frame);
  clock++;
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
  else if (phrase.length * FRAME >= (writeCost > 0.2 ? LONGEST_SLOW : LONGEST)) await settle(quietestRecent());
}

function quietestRecent() {
  let best = phrase.length - 1;
  for (let i = phrase.length - 1; i > phrase.length * 0.6; i--) if (likelihoods[i] < likelihoods[best]) best = i;
  return best + 1;
}

async function settle(count) {
  const said = phrase.slice(0, count);
  const begin = ((clock - phrase.length) * FRAME) / RATE;
  const end = begin + (count * FRAME) / RATE;
  const voiced = said.map((_, i) => i).filter((i) => likelihoods[i] > SPEECH);
  const likely = likelihoods.slice(0, count);
  const enough = spoken >= SHORTEST;
  const ready = count === phrase.length && guess.spoken === spoken ? guess.text : null;
  newPhrase(phrase.slice(count), likelihoods.slice(count));
  const text = enough ? ready ?? await write(said) : '';
  const number = ++phraseNumber;
  postMessage({ type: 'heard', final: true, text, phrase: number, begin, end });
  if (text && voicesWanted && voices && voiced.length * FRAME >= RATE / 2) untold.push({ number, text, said, likely, voiced, begin });
}

// Says whose voice the phrase was in. If the speaker changed on the way, the
// phrase is divided into one line for each.
async function tellVoices({ number, text, said, likely, voiced, begin }, late) {
  const tell = (phrase, voice, frames) => postMessage({ type: 'voice', phrase, voice, seconds: (frames * FRAME) / RATE });
  const count = Math.floor(voiced.length / STRETCH);
  if (count < 2 || voiceCost > 0.6 || late) { // too short to hold two people, or too much work for this device
    const some = voiced.slice(0, VOICE_FRAMES);
    return tell(number, await voices(some.map((i) => said[i])), some.length);
  }
  const stretches = Array.from({ length: count }, (_, i) =>
    voiced.slice(Math.round((i * voiced.length) / count), Math.round(((i + 1) * voiced.length) / count)));
  const heard = [];
  for (const stretch of stretches) heard.push(await voices(stretch.map((i) => said[i])));
  const people = turns(heard);
  const length = ({ first, last }) => stretches.slice(first, last + 1).reduce((sum, s) => sum + s.length, 0);
  if (people.length > 1) {
    const middle = (stretch) => stretch[stretch.length >> 1];
    const cuts = [0, ...people.slice(1).map(({ first }) => quietest(likely, middle(stretches[first - 1]), middle(stretches[first]))), said.length];
    const again = [];
    for (let i = 0; i < people.length; i++) again.push(await write(said.slice(cuts[i], cuts[i + 1])));
    const texts = divide(text, again);
    if (texts) {
      const parts = texts.map((part, i) => ({ text: part, phrase: ++phraseNumber, begin: begin + (cuts[i] * FRAME) / RATE, end: begin + (cuts[i + 1] * FRAME) / RATE }));
      postMessage({ type: 'split', phrase: number, parts });
      for (let i = 0; i < parts.length; i++) tell(parts[i].phrase, people[i].voice, length(people[i]));
      return;
    }
  }
  const longest = people.reduce((a, b) => (length(b) > length(a) ? b : a));
  tell(number, longest.voice, length(longest));
}

// The frame between two others where speech is least likely.
function quietest(likely, from, to) {
  let best = from;
  let least = Infinity;
  for (let i = from; i <= to; i++) {
    const here = (likely[i - 1] ?? 0) + likely[i] + (likely[i + 1] ?? 0);
    if (here < least) [best, least] = [i, here];
  }
  return best;
}

async function work() {
  if (working || !writer) return;
  working = true;
  for (;;) {
    // Settled subtitles come first, then whose they were, then guesses.
    const late = !unhurried && audio.length > LATE;
    while (audio.length >= FRAME) {
      const frame = audio.slice(0, FRAME);
      audio = audio.slice(FRAME);
      await checkFrame(frame);
    }
    if (finish) {
      finish = false;
      if (speaking) await settle(phrase.length);
      while (untold.length) await tellVoices(untold.shift(), late);
      reset();
      postMessage({ type: 'finished' });
    }
    // Caught up: show a guess, less often on a slower device.
    const due = quiet >= BREATH || sinceLive >= Math.max(LIVE_EVERY, liveCost * 3);
    if (untold.length) {
      await tellVoices(untold.shift(), late || (!unhurried && untold.length > 0));
    } else if (!late && speaking && spoken >= SHORTEST && guess.spoken !== spoken && due) {
      sinceLive = 0;
      const covered = spoken;
      const likely = quiet >= BREATH;
      const text = await write(phrase);
      guess = { spoken: covered, text };
      if (text) postMessage({ type: 'heard', final: false, likely, text });
    }
    await new Promise((r) => setTimeout(r, 0)); // let newer audio in
    if (audio.length < FRAME && !finish && !untold.length) break;
  }
  working = false;
}

onmessage = ({ data }) => {
  if (data.type === 'load') {
    voicesWanted = data.voices;
    unhurried = !!data.unhurried;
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
  untold = [];
  reset();
  postMessage({ type: 'trouble', message: String(e?.message || e) });
}

postMessage({ type: 'worker-ready' });
