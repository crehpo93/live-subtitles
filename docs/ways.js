// The files each way of translating needs, so that one download can bring both:
// once this way is ready, the other way's files are fetched quietly into the
// same storage the models load from, and switching later needs no download.
// They must match what worker.js and parakeet.js load (dev/ways.test.mjs checks).

const STORE = 'transformers-cache'; // where the models keep what they downloaded
const PARAKEET = 'https://huggingface.co/OpenVoiceOS-Model-Exports/nvidia-parakeet-tdt_ctc-110m-onnx/resolve/main/';
const TRANSLATOR = ['config.json', 'tokenizer_config.json', 'generation_config.json', 'tokenizer.json',
  'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx'];

// By the language listened to, with the sizes in bytes, for showing progress.
export const WAYS = {
  en: {
    translator: TRANSLATOR.map((file) => `translator-1/${file}`),
    listener: [`${PARAKEET}encoder-model.int8.onnx`, `${PARAKEET}decoder_joint-model.int8.onnx`],
    size: { translator: 119.0e6, listener: 136.5e6 },
  },
  es: {
    translator: TRANSLATOR.map((file) => `translator-es-1/${file}`),
    listener: ['listener-es-1/model.onnx'],
    size: { translator: 114.8e6, listener: 70.7e6 },
  },
};

// Fetches what the way listening to `from` needs and is not stored yet.
// `progress(fraction)` is told how far it is. Resolves true when all is stored.
export async function fetchWay(from, { listener, base, progress = () => {} }) {
  const way = WAYS[from];
  const files = [...way.translator, ...(listener ? way.listener : [])].map((file) => new URL(file, base).href);
  const store = await caches.open(STORE);
  const missing = [];
  for (const url of files) if (!(await store.match(url))) missing.push(url);
  const total = way.size.translator + (listener ? way.size.listener : 0);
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
