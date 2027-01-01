// Runs the translator on the device, off the main thread, one way at a time
// (see pairs.js). ways.js says which model each way uses.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

import { TRANSLATE } from './translate.js';
import { TRANSLATORS } from './ways.js';
import { knowNames } from './slang.js';

let from = 'en';
let to = 'es';
const HELLO = { en: 'Hello.', es: 'Hola.', fr: 'Bonjour.' };
env.allowLocalModels = false;
env.remoteHost = new URL('./', import.meta.url).href;
env.remotePathTemplate = '{model}/';

// Earlier versions of the app downloaded other models. Give that space back.
async function dropOldModels() {
  const cache = await caches.open('transformers-cache');
  for (const { url } of await cache.keys()) {
    if (/\/(?:Xenova\/opus-mt-en-es|onnx-community\/moonshine-base-ONNX|OpenVoiceOS-Model-Exports\/nvidia-parakeet-tdt_ctc-110m-onnx|listener-fr-1)\//.test(url)) await cache.delete(url);
  }
}

let translator = null;
let busy = false;
let live = null;      // only the newest guess is worth translating
let restUntil = 0;    // guesses wait their turn, so a settled line rarely has to
let timer = null;
const finals = [];    // settled lines are all translated, in order
const recent = new Map(); // sentence -> translation, so a settled guess is not redone

async function load() {
  const files = new Map();
  const { folder } = TRANSLATORS[`${from}-${to}`];
  if (!folder) throw Error(`The app cannot translate ${from}-${to} yet`);
  translator = await pipeline('translation', folder, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p) => {
      if (p.status !== 'progress' || !p.file) return;
      files.set(p.file, p.loaded || 0);
      let loaded = 0;
      for (const n of files.values()) loaded += n;
      postMessage({ type: 'progress', loaded });
    },
  });
  await translator(HELLO[from], { max_new_tokens: 8 }); // warm up so the first line is quick
  postMessage({ type: 'ready' });
  dropOldModels().catch(() => {}); // only tidying up
}

async function pump() {
  if (busy || !translator) return;
  busy = true;
  while (finals.length || live) {
    const rest = restUntil - performance.now();
    if (!finals.length && !live.likely && rest > 0) {
      clearTimeout(timer);
      timer = setTimeout(pump, rest);
      break;
    }
    const job = finals.shift() || live;
    const began = performance.now();
    if (job === live) live = null;
    try {
      const text = await TRANSLATE[`${from}-${to}`](job.text, async (sentence) => {
        if (!recent.has(sentence)) {
          const most = from === 'es' ? Math.min(160, 12 + 3 * sentence.split(' ').length) : 160; // a short line cannot need a long answer
          const [out] = await translator(sentence, { max_new_tokens: most, no_repeat_ngram_size: 6 }); // never "no sé, no sé, no sé..." without end
          recent.set(sentence, out.translation_text);
          if (recent.size > 100) recent.delete(recent.keys().next().value);
          // Let messages that arrived meanwhile in, so a settled line goes next.
          await new Promise((r) => setTimeout(r, 0));
        }
        return recent.get(sentence) ?? '';
      });
      postMessage({ type: 'translation', line: job.line, final: job.final, text });
      if (!job.final) restUntil = performance.now() + (performance.now() - began) * 1.2;
    } catch (e) {
      postMessage({ type: 'failed', line: job.line, final: job.final, message: String(e?.message || e) });
    }
  }
  busy = false;
}

onmessage = ({ data }) => {
  if (data.type === 'load') {
    from = data.from || 'en';
    to = data.to || (from === 'es' ? 'en' : 'es');
    knowNames(data.names);
    load().catch((e) => postMessage({ type: 'load-error', message: String(e?.message || e) }));
  } else if (data.type === 'names') {
    knowNames(data.names);
  } else if (data.type === 'translate') {
    if (data.final) {
      if (live?.line === data.line) live = null;
      finals.push(data);
    } else {
      live = data;
    }
    pump();
  }
};

postMessage({ type: 'worker-ready' });
