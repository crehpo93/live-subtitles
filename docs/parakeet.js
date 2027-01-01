// Writes down English speech with NVIDIA's Parakeet (CC BY 4.0), whose one pass
// over the sound makes it both quicker and more accurate than guessing word by word.
import { AutoModel, Tensor, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

import pieces from './parakeet-words.js';
import piezas from './parakeet-es-words.js';
import morceaux from './parakeet-fr-words.js';
import check from './language-check.js';
import { languageScore } from './own-language.js';
import { fitSpelled, fitSteps } from './learned.js';

const MODEL = 'OpenVoiceOS-Model-Exports/nvidia-parakeet-tdt_ctc-110m-onnx';
const RATE = 16000;
const SIZE = 512;    // transform
const WINDOW = 400;  // 25 ms
const HOP = 160;     // 10 ms
const BINS = SIZE / 2 + 1;
const MELS = 80;
const STEP = (8 * HOP) / RATE; // the listeners write one step per 8 frames: 80 ms

const hann = Float64Array.from({ length: WINDOW }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WINDOW - 1)));
const cos = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / SIZE));
const sin = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / SIZE));
const flipped = Uint16Array.from({ length: SIZE }, (_, i) => {
  let out = 0;
  for (let bit = 1, left = SIZE >> 1; bit < SIZE; bit <<= 1, left >>= 1) if (i & bit) out |= left;
  return out;
});

// Triangular filters spaced the way ears hear pitch.
const filters = (() => {
  const toMel = (hz) => (hz < 1000 ? (hz * 3) / 200 : 15 + Math.log(hz / 1000) * (27 / Math.log(6.4)));
  const toHz = (mel) => (mel < 15 ? (mel * 200) / 3 : 1000 * Math.exp((mel - 15) * (Math.log(6.4) / 27)));
  const edges = Array.from({ length: MELS + 2 }, (_, i) => toHz((toMel(RATE / 2) * i) / (MELS + 1)));
  return Array.from({ length: MELS }, (_, m) => {
    const [low, middle, high] = [edges[m], edges[m + 1], edges[m + 2]];
    const weights = [];
    for (let b = 0; b < BINS; b++) {
      const hz = (b * RATE) / SIZE;
      const w = Math.min((hz - low) / (middle - low), (high - hz) / (high - middle));
      if (w > 0) weights.push([b, (w * 2) / (high - low)]);
    }
    return weights;
  });
})();

// The sound as 80 bands of loudness, 100 times a second, each band evened out.
export function features(sound) {
  const count = Math.floor(sound.length / HOP) + 1;
  const out = new Float32Array(MELS * count);
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  const loud = new Float64Array(BINS);
  for (let t = 0; t < count; t++) {
    re.fill(0);
    im.fill(0);
    const from = t * HOP - WINDOW / 2;
    for (let i = 0; i < WINDOW; i++) {
      const at = from + i;
      if (at < 0 || at >= sound.length) continue;
      re[flipped[i + (SIZE - WINDOW) / 2]] = (sound[at] - (at ? 0.97 * sound[at - 1] : 0)) * hann[i];
    }
    for (let half = 1; half < SIZE; half *= 2) {
      const step = SIZE / 2 / half;
      for (let start = 0; start < SIZE; start += 2 * half) {
        for (let k = 0; k < half; k++) {
          const a = start + k;
          const b = a + half;
          const c = cos[k * step];
          const s = sin[k * step];
          const x = re[b] * c + im[b] * s;
          const y = im[b] * c - re[b] * s;
          re[b] = re[a] - x;
          im[b] = im[a] - y;
          re[a] += x;
          im[a] += y;
        }
      }
    }
    for (let b = 0; b < BINS; b++) loud[b] = re[b] * re[b] + im[b] * im[b];
    for (let m = 0; m < MELS; m++) {
      let sum = 0;
      for (const [b, w] of filters[m]) sum += loud[b] * w;
      out[m * count + t] = Math.log(sum + 2 ** -24);
    }
  }
  for (let m = 0; m < MELS; m++) {
    const band = out.subarray(m * count, (m + 1) * count);
    let mean = 0;
    for (const v of band) mean += v;
    mean /= count;
    let spread = 0;
    for (const v of band) spread += (v - mean) ** 2;
    spread = Math.sqrt(spread / Math.max(1, count - 1)) + 1e-5;
    for (let t = 0; t < count; t++) band[t] = (band[t] - mean) / spread;
  }
  return { data: out, count };
}

// The speller is asked the same thing several times when words are compared.
const remembering = (spell) => async (t, state) => {
  state.asked ??= new Map();
  if (!state.asked.has(t)) state.asked.set(t, await spell(t, state));
  return state.asked.get(t);
};

// Each listener leaves a trace of its latest writing, so that a word it was not
// sure of can be compared with others (see learned.js): the pieces, how sure it
// was of each, and how well other pieces fit between two of them. `at` holds the
// moment of each piece; `soonest` is how soon after a piece the next may come.
const MARK = /^▁?[.,?!;:…]+$/;
function traceOf({ texts, ids, sure, at, steps, soonest, fit }) {
  return {
    pieces: ids.map((id, i) => ({ text: texts[id], sure: sure[i] })),
    fit: (first, end, others) => {
      const from = Math.min(first ? at[first - 1] + soonest : 0, at[first]);
      const to = Math.min(steps, Math.max(from + 1, end < ids.length ? at[end] : at[end - 1] + 6));
      return fit(first, others ?? ids.slice(first, end).filter((id) => !MARK.test(texts[id])), from, to);
    },
  };
}

// `other` is the language to leave out.
export async function loadParakeet(progress_callback, other = 'es') {
  const telling = check[`en-${other}`]; // without one, nothing is left out
  const part = (model_file_name) => AutoModel.from_pretrained(MODEL, {
    config: { model_type: 'custom' }, subfolder: '', model_file_name, dtype: 'fp32', device: 'wasm', progress_callback,
  });
  const encoder = await part('encoder-model.int8');
  const speller = await part('decoder_joint-model.int8');
  const blank = pieces.length - 1;
  const one = new Tensor('int32', Int32Array.of(1), [1]);
  const fresh = () => new Tensor('float32', new Float32Array(640), [1, 1, 640]);
  const largest = (scores, from, to) => {
    let best = from;
    for (let i = from + 1; i < to; i++) if (scores[i] > scores[best]) best = i;
    return best;
  };
  const logSure = (scores, piece) => {
    let most = -Infinity;
    for (let i = 0; i <= blank; i++) most = Math.max(most, scores[i]);
    let sum = 0;
    for (let i = 0; i <= blank; i++) sum += Math.exp(scores[i] - most);
    return scores[piece] - most - Math.log(sum);
  };
  const run = async (sound) => {
    const { data, count } = features(sound);
    const { outputs } = await encoder({
      audio_signal: new Tensor('float32', data, [1, MELS, count]),
      length: new Tensor('int64', [BigInt(count)], [1]),
    });
    const [, width, steps] = outputs.dims;
    const signals = new Float32Array(width);
    for (let i = 0; i < width; i++) {
      let sum = 0;
      for (let t = 0; t < steps; t++) sum += outputs.data[i * steps + t];
      signals[i] = sum / steps;
    }
    const sure = [];
    let text = '';
    let state = { last: blank, a: fresh(), b: fresh() };
    const ends = []; // when each sentence ended, in seconds
    const [ids, at, states] = [[], [], []];
    const spell = remembering(async (t, state) => {
      const next = await speller({
        encoder_outputs: new Tensor('float32', Float32Array.from({ length: width }, (_, i) => outputs.data[i * steps + t]), [1, width, 1]),
        targets: new Tensor('int32', Int32Array.of(state.last), [1, 1]),
        target_length: one,
        input_states_1: state.a,
        input_states_2: state.b,
      });
      return { scores: next.outputs.data, next: (piece) => ({ last: piece, a: next.output_states_1, b: next.output_states_2 }) };
    });
    // At each moment the speller gives the next piece, and how far ahead to listen next.
    for (let t = 0, here = 0; t < steps;) {
      const { scores, next } = await spell(t, state);
      const piece = largest(scores, 0, blank + 1);
      let ahead = largest(scores, blank + 1, scores.length) - blank - 1;
      if (piece !== blank) {
        sure.push(logSure(scores, piece));
        text += pieces[piece];
        if (/[.?!]$/.test(pieces[piece])) ends.push(t * STEP);
        ids.push(piece);
        at.push(t);
        states.push(state);
        state = next(piece);
        here++;
      }
      if (!ahead && (piece === blank || here >= 10)) ahead = 1;
      if (ahead) here = 0;
      t += ahead;
    }
    run.ends = ends;
    run.trace = traceOf({ texts: pieces, ids, sure, at, steps, soonest: 1,
      fit: (first, others, from, to) => fitSpelled({ spell, blank, jumps: true }, states[first], others, from, to) });
    if (telling) run.score = languageScore(telling, signals, sure, sound.length / RATE);
    return text.replace(/▁/g, ' ').replace(/<unk>/g, '').replace(/\s+/g, ' ').trim();
  };
  run.th = telling?.th;
  run.after = telling?.after;
  run.texts = pieces;
  return run;
}

// Loads a listener file that lives next to the app.
async function nextToTheApp(folder, model_file_name, progress_callback) {
  const host = env.remoteHost;
  const template = env.remotePathTemplate;
  env.remoteHost = new URL('./', import.meta.url).href;
  env.remotePathTemplate = '{model}/';
  try {
    return await AutoModel.from_pretrained(folder, {
      config: { model_type: 'custom' }, subfolder: '', model_file_name, dtype: 'fp32', device: 'wasm', progress_callback,
    });
  } finally {
    env.remoteHost = host;
    env.remotePathTemplate = template;
  }
}

// Spanish: NVIDIA's FastConformer for Spanish (CC-BY-4.0), its quick CTC half,
// in a 4-bit copy that lives next to the app. Same sound features as above.
// Phones keep what they downloaded, so a new version needs a new folder name.
const SPANISH = 'listener-es-1';

export async function loadSpanish(progress_callback, other = 'en') {
  const telling = check[`es-${other}`];
  const logs = telling?.signals === 'logs'; // which view of the listener's inner signals the check learned from
  const model = await nextToTheApp(SPANISH, 'model', progress_callback);
  const blank = piezas.length - 1;
  const run = async (sound) => {
    const { data, count } = features(sound);
    const { logprobs } = await model({
      audio_signal: new Tensor('float32', data, [1, MELS, count]),
      length: new Tensor('int64', [BigInt(count)], [1]),
    });
    const [, steps, width] = logprobs.dims;
    const scores = logprobs.data;
    let text = '';
    let last = blank;
    const ends = [];
    const signals = new Float32Array(width);
    const sure = [];
    const [ids, at] = [[], []];
    for (let t = 0; t < steps; t++) {
      let best = 0;
      let middle = 0;
      for (let k = 0; k < width; k++) {
        if (!logs) signals[k] += Math.exp(scores[t * width + k]) / steps;
        middle += scores[t * width + k] / width;
        if (scores[t * width + k] > scores[t * width + best]) best = k;
      }
      if (logs) for (let k = 0; k < width; k++) signals[k] += (scores[t * width + k] - middle) / steps;
      if (best !== last && best !== blank) {
        sure.push(scores[t * width + best]);
        text += piezas[best];
        ids.push(best);
        at.push(t);
        if (/[.?!]$/.test(piezas[best])) ends.push(t * STEP);
      }
      last = best;
    }
    run.ends = ends;
    run.trace = traceOf({ texts: piezas, ids, sure, at, steps, soonest: 1,
      fit: async (first, others, from, to) => fitSteps({ scores, width, blank }, others, from, to) });
    if (!logs) for (let k = 0; k < width; k++) signals[k] = Math.log(signals[k] + 1e-4);
    if (telling) run.score = languageScore(telling, signals, sure, sound.length / RATE);
    return text.replace(/▁/g, ' ').replace(/<unk>/g, '').replace(/\s+([.,?!])/g, '$1').replace(/\s+/g, ' ').trim();
  };
  run.th = telling?.th;
  run.after = telling?.after;
  run.words = telling?.words;
  run.wordsTell = other === 'en';
  run.texts = piezas;
  return run;
}

// French: LinTO's FastConformer (CC BY 4.0), the French relative of the Spanish
// one, taught by LINAGORA on conversations too. It has a second part that spells,
// as the English one does: on real conversations it gets about a tenth fewer
// words wrong than the quick half alone. See listener-fr-1/CREDITS.md.
const FRENCH = 'listener-fr-1';

export async function loadFrench(progress_callback, other = 'es') {
  const telling = check[`fr-${other}`];
  const encoder = await nextToTheApp(FRENCH, 'encoder', progress_callback);
  const speller = await nextToTheApp(FRENCH, 'speller', progress_callback);
  const blank = morceaux.length - 1;
  const MOST_AT_ONCE = 10; // pieces in one moment, so it can never go on for ever
  const run = async (sound) => {
    const { data, count } = features(sound);
    const { encoded } = await encoder({
      audio_signal: new Tensor('float32', data, [1, MELS, count]),
      length: new Tensor('int64', [BigInt(count)], [1]),
    });
    const [, width, steps] = encoded.dims;
    const signals = new Float32Array(width);
    for (let i = 0; i < width; i++) {
      for (let t = 0; t < steps; t++) signals[i] += encoded.data[i * steps + t] / steps;
    }
    const sure = [];
    const ends = [];
    let text = '';
    const [ids, at, states] = [[], [], []];
    const nothing = new Tensor('float32', new Float32Array(640), [1, 1, 640]);
    let state = { last: blank, h: nothing, c: nothing };
    const spell = remembering(async (t, { last, h, c }) => {
      const moment = new Tensor('float32', Float32Array.from({ length: width }, (_, i) => encoded.data[i * steps + t]), [1, 1, width]);
      const next = await speller({ last: new Tensor('int64', [BigInt(last)], [1, 1]), moment, h, c });
      return { scores: next.scores.data, next: (piece) => ({ last: piece, h: next.h2, c: next.c2 }) };
    });
    for (let t = 0; t < steps; t++) {
      for (let here = 0; here < MOST_AT_ONCE; here++) {
        const { scores, next } = await spell(t, state);
        let best = 0;
        for (let k = 1; k <= blank; k++) if (scores[k] > scores[best]) best = k;
        if (best === blank) break;
        let sum = 0;
        for (let k = 0; k <= blank; k++) sum += Math.exp(scores[k] - scores[best]);
        sure.push(-Math.log(sum));
        text += morceaux[best];
        if (/[.?!]$/.test(morceaux[best])) ends.push(t * STEP);
        ids.push(best);
        at.push(t);
        states.push(state);
        state = next(best);
      }
    }
    run.ends = ends;
    run.trace = traceOf({ texts: morceaux, ids, sure, at, steps, soonest: 0,
      fit: (first, others, from, to) => fitSpelled({ spell, blank }, states[first], others, from, to) });
    if (telling) run.score = languageScore(telling, signals, sure, sound.length / RATE);
    return text.replace(/▁/g, ' ').replace(/<unk>/g, '').replace(/\s+([.,?!])/g, '$1').replace(/\s+/g, ' ').trim();
  };
  run.th = telling?.th;
  run.after = telling?.after;
  run.texts = morceaux;
  return run;
}

export const LISTEN = { en: loadParakeet, es: loadSpanish, fr: loadFrench };
