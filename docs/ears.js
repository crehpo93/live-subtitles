// Listens on the device itself: finds where someone is speaking, then writes
// down what they said, in English, Spanish or French. Used as a Home Screen app, where
// iPhones do not offer their own speech recognition. No audio leaves the device
// from here; the page gets the sound of finished lines only when its switch is on.
import { AutoModel, AutoProcessor, Tensor, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

import { LISTEN } from './parakeet.js';
import { otherLanguage } from './own-language.js';
import { turns, divide, alike } from './turns.js';
import { wordsOf, usualness, splitter, recheck, rewrite, namesIn } from './learned.js';

env.allowLocalModels = false;

const RATE = 16000;
const FRAME = 512;                 // what the speech detector expects: 32 ms
const SPEECH = 0.4;                // likelihood that starts a phrase
const SILENCE = 0.2;               // and below which it may be ending
const PAUSE = 0.65 * RATE;         // quiet that ends a phrase
const BREATH = 0.2 * RATE;         // quiet that may be the end: write it down now, to be ready
const LEAD_IN = 0.3 * RATE;        // kept from before speech was noticed
const OTHER_LASTS = Math.round((5 * RATE) / FRAME); // frames
const SHORTEST = 0.25 * RATE;      // anything briefer is a click or cough
const LONGEST = 9 * RATE;          // talking non-stop: cut at the quietest recent moment
const LONGEST_SLOW = 6.5 * RATE;   // the same on a slow device: a little less accurate, but seconds sooner
const LIVE_EVERY = 0.6 * RATE;
const LATE = 0.5 * RATE;           // sound waiting this long: skip whatever can be skipped
const VOICE_MODEL = 'onnx-community/wespeaker-voxceleb-resnet34-LM';
const VOICE_FRAMES = Math.round((3 * RATE) / FRAME); // enough to know a voice by

const STRETCH = Math.round((1.5 * RATE) / FRAME);    // and enough to notice that the speaker changed
const SAME_VOICE = Number(globalThis.SAME_VOICE ?? 0.45); // below this, two short stretches are two people (tests may try others)

const LOUDNESS = 0.06;             // where voices are brought to, so distant people are noticed too
const MOST_GAIN = 300;

let detector, writer;
let voices = null;                 // describes whose voice it is, when that is wanted
let voicesWanted = false;
let from = 'en';                   // the language to listen for
let other = 'es';                  // and the one it is translated into, which may be left out
let ignoreOther = true;            // leave out speech in the other language
let wroteOther = false;            // the latest writing was the other language
let surelyOther = false;           // and by its sound alone, whatever came before it
let otherUntil = -1;                // for a moment after a phrase in the other language, brief ones are doubted
let learning = false;              // tell the page which names were heard, so it can offer them
let knownWords = [];               // the family's own words (see learned.js)
let usual, split;                  // what comparing with them needs
let soundWanted = false;           // the page wants the sound of each finished line too
let following = false;             // only some people are wanted: say who is speaking before what they say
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
let guess = { spoken: 0, text: '', ends: [], trace: null }; // the latest guess, and how much speech it covered
let wroteEnds = [];                // when the sentences of the latest writing ended, in seconds
let writeCost = 0;                 // how long writing down takes, per second of sound
let liveCost = 0;                  // how long the last guess took, in samples
let working = false;
let untold = [];                   // settled phrases still waiting to hear whose they are
let checked = 0;                   // speech in this phrase when its voice was last described
let looked = 0;                    // how many of its frames had been described by then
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
  writer = await LISTEN[from](progress_callback, other);
  usual = usualness((await import(`./usual-${from}.js`)).default);
  split = splitter(writer.texts);
  if (voicesWanted) await loadVoices(progress_callback);
  reset();
  await writer(new Float32Array(RATE)); // warm up
  postMessage({ type: 'ready' });
}

function reset() {
  tail = new Float32Array(64);
  memory = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
  audio = new Float32Array(0);
  clock = 0;
  otherUntil = -1;
  newPhrase();
}

function newPhrase(carry = [], carryLikelihoods = []) {
  phrase = carry;
  likelihoods = carryLikelihoods;
  speaking = carry.length > 0;
  spoken = carry.length * FRAME;
  quiet = sinceLive = checked = looked = 0;
  guess = { spoken: 0, text: '', ends: [], trace: null };
}

function join(frames) {
  const all = new Float32Array(frames.length * FRAME);
  frames.forEach((f, i) => all.set(f, i * FRAME));
  return all;
}

const soundOf = (frames) => (soundWanted ? join(frames) : null);

// Hands any sound over to the page instead of copying it.
function tellPage(item) {
  postMessage(item, [item, ...(item.parts || [])].flatMap(({ sound }) => (sound ? [sound.buffer] : [])));
}

async function write(frames) {
  const began = performance.now();
  const sound = join(frames);
  const text = await writer(sound);
  wroteEnds = writer.ends || [];
  // Someone speaking the other language: the listener would make up words in
  // its own, which only confuses. Leave it out, as if it were noise.
  surelyOther = ignoreOther && otherLanguage(writer, text, sound.length / RATE);
  wroteOther = surelyOther || (ignoreOther && otherLanguage(writer, text, sound.length / RATE, clock - frames.length < otherUntil));
  liveCost = ((performance.now() - began) / 1000) * RATE;
  if (sound.length >= 2 * RATE) writeCost += (liveCost / sound.length - writeCost) * (writeCost ? 0.3 : 1);
  return /\p{L}/u.test(text) && !wroteOther ? text.trim() : '';
}

// Turns quiet sound up. Follows a rise within a fifth of a second and lets go in
// under one, so that someone distant is heard right after someone close.
function turnUp(frame) {
  let sum = 0;
  for (const v of frame) sum += v * v;
  const loud = Math.sqrt(sum / frame.length);
  level += (loud - level) * (loud > level ? 0.2 : 0.05);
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

// A finished phrase: words the listener was not sure of are compared with the
// family's own. Gives the text again, and the names in it if learning is on.
async function own(text, trace) {
  if (!text || !trace || !(knownWords.length || learning)) return { text, names: [] };
  try {
    const words = wordsOf(trace.pieces, from);
    const changes = await recheck(words, knownWords, { language: from, usual, split, fit: trace.fit });
    return { text: changes.length ? rewrite(words, changes) : text, names: learning ? namesIn(words.filter((_, i) => !changes.some((c) => i >= c.i && i < c.i + c.n)), usual) : [] };
  } catch (e) { // what was heard is still good
    postMessage({ type: 'trouble', message: String(e?.message || e) });
    return { text, names: [] };
  }
}

async function settle(count) {
  const said = phrase.slice(0, count);
  const begin = ((clock - phrase.length) * FRAME) / RATE;
  const end = begin + (count * FRAME) / RATE;
  const voiced = said.map((_, i) => i).filter((i) => likelihoods[i] > SPEECH);
  const likely = likelihoods.slice(0, count);
  const enough = spoken >= SHORTEST;
  const ready = count === phrase.length && guess.spoken === spoken ? guess : null;
  newPhrase(phrase.slice(count), likelihoods.slice(count));
  const wrote = enough ? ready?.text ?? await write(said) : '';
  if (enough && surelyOther) otherUntil = clock + OTHER_LASTS;
  else if (wrote) otherUntil = -1;
  const ends = !enough ? [] : ready ? ready.ends : wroteEnds;
  const { text, names } = await own(wrote, ready ? ready.trace : writer.trace);
  const number = ++phraseNumber;
  if (names.length) postMessage({ type: 'names', names });
  const heard = { type: 'heard', final: true, text, phrase: number, begin, end, sound: text ? soundOf(said) : null };
  const known = text && voicesWanted && voices && voiced.length * FRAME >= RATE / 2;
  const whose = { number, text, said, likely, voiced, begin, ends };
  const news = known && following ? await whoseWords(whose, false) : [];
  for (const item of [heard, ...news]) tellPage(item);
  if (known && !following) untold.push(whose);
  else if (text && !known) postMessage({ type: 'voice', phrase: number, voice: null, seconds: 0 });
}

// Says whose voice the phrase was in. If the speaker changed on the way, the
// phrase is divided into one line for each.
async function whoseWords(whose, late) {
  const { number, text, said, likely, voiced, begin } = whose;
  const count = Math.floor(voiced.length / STRETCH);
  if (count < 2 || voiceCost > 0.6 || late) { // too short to hold two people, or too much work for this device
    const answered = !late && voiceCost <= 0.6 && await bySentence(whose);
    if (answered) return answered;
    const some = voiced.slice(0, VOICE_FRAMES);
    return [tell(number, await voices(some.map((i) => said[i])), some.length)];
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
      const parts = texts.map((part, i) => ({ text: part, phrase: ++phraseNumber, begin: begin + (cuts[i] * FRAME) / RATE, end: begin + (cuts[i + 1] * FRAME) / RATE, sound: soundOf(said.slice(cuts[i], cuts[i + 1])) }));
      return [{ type: 'split', phrase: number, parts }, ...parts.map(({ phrase }, i) => tell(phrase, people[i].voice, length(people[i])))];
    }
  }
  const answered = people.length === 1 && await bySentence(whose);
  if (answered) return answered;
  const longest = people.reduce((a, b) => (length(b) > length(a) ? b : a));
  return [tell(number, longest.voice, length(longest))];
}

const tell = (phrase, voice, frames) => ({ type: 'voice', phrase, voice, seconds: (frames * FRAME) / RATE });
const NEAR = Math.round((1.5 * RATE) / FRAME);  // the voice either side of a sentence end
const LEAST = Math.round((0.7 * RATE) / FRAME); // less is too little to know a voice by
const BRIEF = Math.round((Number(globalThis.BRIEF ?? 0.3) * RATE) / FRAME); // a short answer, judged more strictly
const SHORT_SAME = Number(globalThis.SHORT_SAME ?? 0.3);

// Someone often answers just before the other has finished: too soon to notice
// above, but the listener ended a sentence there. If the voice before that end
// is not the voice after it, the line becomes two.
async function bySentence({ number, text, said, likely, voiced, begin, ends }) {
  const marks = [...text.matchAll(/[.?!]/g)].map((m) => m.index + 1);
  if (!ends?.length || marks.length !== ends.length) return null; // cannot tell which end is which
  let best = null;
  for (let k = 0; k < ends.length; k++) {
    if (!/^ +\S/.test(text.slice(marks[k]))) continue; // the last one, or not between sentences
    const at = Math.round((ends[k] * RATE) / FRAME);
    const before = voiced.filter((i) => i < at).slice(-NEAR);
    const after = voiced.filter((i) => i >= at).slice(0, NEAR);
    if (Math.min(before.length, after.length) < BRIEF) continue;
    const short = Math.min(before.length, after.length) < LEAST;
    const one = await voices(before.map((i) => said[i]));
    const two = await voices(after.map((i) => said[i]));
    const same = alike(one, two);
    if (same < (short ? SHORT_SAME : SAME_VOICE) && (!best || same < best.same)) best = { same, k, at, one, two, sizes: [before.length, after.length] };
  }
  if (!best) return null;
  const cut = quietest(likely, Math.max(1, best.at - 4), Math.min(said.length - 1, best.at + 4));
  const texts = [text.slice(0, marks[best.k]).trim(), text.slice(marks[best.k]).trim()];
  const parts = texts.map((part, i) => ({ text: part, phrase: ++phraseNumber, begin: begin + ((i ? cut : 0) * FRAME) / RATE, end: begin + ((i ? said.length : cut) * FRAME) / RATE, sound: soundOf(i ? said.slice(cut) : said.slice(0, cut)) }));
  return [{ type: 'split', phrase: number, parts }, tell(parts[0].phrase, best.one, best.sizes[0]), tell(parts[1].phrase, best.two, best.sizes[1])];
}

async function tellVoices(whose, late) {
  for (const item of await whoseWords(whose, late)) tellPage(item);
}

// Whose voice is it right now? Looks at the latest stretch of the phrase, and
// first at any speech before it that was not looked at yet: someone else may
// have begun the sentence.
async function checkVoice() {
  checked = spoken;
  const voiced = phrase.filter((_, i) => likelihoods[i] > SPEECH);
  if (voiced.length * FRAME < RATE) return;
  const parts = [voiced.slice(-STRETCH)];
  for (let end = voiced.length - STRETCH; end - looked >= STRETCH / 2 && parts.length < 4; end -= STRETCH) {
    parts.unshift(voiced.slice(Math.max(0, end - STRETCH), end));
  }
  looked = voiced.length;
  for (const part of parts) {
    if (part.length * FRAME >= RATE / 2) postMessage({ type: 'speaking', voice: await voices(part), seconds: (part.length * FRAME) / RATE });
  }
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

// A voice recorded on purpose, for a voice profile: only its speech is used,
// in stretches as long as a sentence would give, so it matches what is heard live.
const LEAST_PROFILE = 4 * RATE;
async function profile(sound) {
  while (working) await new Promise((r) => setTimeout(r, 50)); // the models do one thing at a time
  if (!voices) await loadVoices();
  let state = new Tensor('float32', new Float32Array(2 * 128), [2, 1, 128]);
  let before = new Float32Array(64);
  let loudness = LOUDNESS / 3;
  const voiced = [];
  for (let at = 0; at + FRAME <= sound.length; at += FRAME) {
    const piece = sound.slice(at, at + FRAME);
    let sum = 0;
    for (const v of piece) sum += v * v;
    const loud = Math.sqrt(sum / FRAME);
    loudness += (loud - loudness) * (loud > loudness ? 0.2 : 0.05);
    const gain = Math.max(1, Math.min(MOST_GAIN, LOUDNESS / (loudness + 1e-6)));
    const frame = piece.map((v) => Math.max(-1, Math.min(1, v * gain)));
    const wide = new Float32Array(FRAME + 64);
    wide.set(before);
    wide.set(frame, 64);
    before = frame.slice(-64);
    const { stateN, output } = await detector({ input: new Tensor('float32', wide, [1, FRAME + 64]), sr: rate, state });
    state = stateN;
    if (output.data[0] > SPEECH) voiced.push(frame);
  }
  const seconds = (voiced.length * FRAME) / RATE;
  if (voiced.length * FRAME < LEAST_PROFILE) return { type: 'profile', voice: null, seconds };
  let total = null;
  for (let i = 0; i + VOICE_FRAMES / 2 <= voiced.length; i += VOICE_FRAMES) {
    const part = voiced.slice(i, i + VOICE_FRAMES);
    const voice = await voices(part);
    const weight = (part.length * FRAME) / RATE;
    total ??= new Float32Array(voice.length);
    voice.forEach((v, k) => { total[k] += v * weight; });
  }
  return { type: 'profile', voice: total.map((v) => v / seconds), seconds };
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
      if (following && voices && spoken - checked >= (voiceCost < 0.1 ? RATE / 2 : RATE)) await checkVoice();
      const covered = spoken;
      const likely = quiet >= BREATH;
      const text = await write(phrase);
      guess = { spoken: covered, text, ends: wroteEnds, trace: writer.trace };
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
    from = data.from || 'en';
    other = data.to || (from === 'es' ? 'en' : 'es');
    ignoreOther = data.ignoreOther !== false;
    soundWanted = !!data.sound;
    learning = !!data.learning;
    knownWords = data.known || [];
    unhurried = !!data.unhurried;
    load().catch((e) => postMessage({ type: 'load-error', message: String(e?.message || e) }));
  } else if (data.type === 'audio') {
    const piece = new Float32Array(data.piece);
    const more = new Float32Array(audio.length + piece.length);
    more.set(audio);
    more.set(piece, audio.length);
    audio = more;
    work().catch(failed);
  } else if (data.type === 'ignore-other') {
    ignoreOther = data.on;
  } else if (data.type === 'own-words') {
    learning = !!data.learning;
    knownWords = data.known || [];
  } else if (data.type === 'sound') {
    soundWanted = data.on;
  } else if (data.type === 'follow') {
    following = data.on;
  } else if (data.type === 'voices') {
    voicesWanted = data.on;
    if (data.on && !voices) loadVoices().catch((e) => postMessage({ type: 'trouble', message: String(e?.message || e) }));
  } else if (data.type === 'profile') {
    profile(new Float32Array(data.sound)).then(postMessage, (e) => postMessage({ type: 'profile', voice: null, seconds: 0, trouble: String(e?.message || e) }));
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
