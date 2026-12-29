// The files each way of translating needs, so that one download can bring both:
// once this way is ready, the other way's files are fetched quietly into the
// same storage the models load from, and switching later needs no download.
// They must match what worker.js and parakeet.js load (dev/ways.test.mjs checks).

import { languages } from './pairs.js';

const STORE = 'transformers-cache'; // where the models keep what they downloaded
const PARAKEET = 'https://huggingface.co/OpenVoiceOS-Model-Exports/nvidia-parakeet-tdt_ctc-110m-onnx/resolve/main/';
const TRANSLATOR = ['config.json', 'tokenizer_config.json', 'generation_config.json', 'tokenizer.json',
  'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx'];

// Sizes are in bytes, for showing progress.
const translator = (folder, size) => ({ folder, files: TRANSLATOR.map((file) => `${folder}/${file}`), size });

// By way. They live next to the app. Phones keep what they downloaded, so a new
// version needs a new folder name.
export const TRANSLATORS = {
  'en-es': translator('translator-1', 119.0e6), // opus-mt-en-es, taught how people talk in Spain
  'es-en': translator('translator-es-1', 114.8e6), // opus-mt-es-en, with a word splitter that reads Spanish
  'fr-es': translator('translator-fr-es-2', 125.3e6), // opus-mt-fr-es, taught everyday speech (dev/french/teach)
  'es-fr': translator('translator-es-fr-2', 125.3e6), // opus-mt-es-fr, the same
  'fr-en': translator('translator-fr-en-1', 109.1e6), // opus-mt-fr-en, taught everyday speech (dev/french-english)
  'en-fr': translator('translator-en-fr-1', 109.1e6), // opus-mt-en-fr, the same
};

// By the language listened to: each one serves two pairs.
export const LISTENERS = {
  en: { files: [`${PARAKEET}encoder-model.int8.onnx`, `${PARAKEET}decoder_joint-model.int8.onnx`], size: 136.5e6 },
  es: { files: ['listener-es-1/model.onnx'], size: 70.7e6 },
  fr: { files: ['listener-fr-1/encoder.onnx', 'listener-fr-1/speller.onnx'], size: 102.2e6 },
};

const partsOf = (way, listener) => [TRANSLATORS[way], ...(listener ? [LISTENERS[languages(way).from]] : [])];
export const sizeOf = (way, listener) => partsOf(way, listener).reduce((sum, part) => sum + part.size, 0);

// How much of these ways is still to come, when `saved` ways are on the phone. A
// language that two ways listen to is downloaded only once.
export function sizeToGet(ways, saved, listener) {
  const have = new Set(saved.flatMap((way) => partsOf(way, listener)));
  const need = new Set(ways.flatMap((way) => partsOf(way, listener)).filter((part) => !have.has(part)));
  return [...need].reduce((sum, part) => sum + part.size, 0);
}

// Fetches what a way needs and is not stored yet.
// `progress(fraction)` is told how far it is. Resolves true when all is stored.
export async function fetchWay(way, { listener, base, progress = () => {} }) {
  const files = partsOf(way, listener).flatMap((part) => part.files).map((file) => new URL(file, base).href);
  const store = await caches.open(STORE);
  const missing = [];
  for (const url of files) if (!(await store.match(url))) missing.push(url);
  const total = sizeOf(way, listener);
  let received = 0;
  for (const url of missing) {
    const response = await fetch(url);
    if (!response.ok || !response.body) throw Error(`${response.status} for ${url}`);
    const counted = response.body.pipeThrough(new TransformStream({
      transform(chunk, out) {
        received += chunk.length;
        progress(Math.min(0.99, received / total));
        out.enqueue(chunk);
      },
    }));
    // Stored only once the whole file has arrived, so a half file is never kept.
    await store.put(url, new Response(counted, { status: response.status, statusText: response.statusText, headers: response.headers }));
  }
  progress(1);
  return true;
}
