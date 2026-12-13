// Runs the English-to-Spanish model on the device, off the main thread.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

import { plainEnglish, sentences } from './slang.js';
import { tidy } from './segmenter.js';
import { readSpeech, likeSpain } from './spain.js';

env.allowLocalModels = false;

let translator = null;
let busy = false;
let live = null;      // only the newest guess is worth translating
let restUntil = 0;    // guesses wait their turn, so a settled line rarely has to
let timer = null;
const finals = [];    // settled lines are all translated, in order
const recent = new Map(); // sentence -> Spanish, so a settled guess is not redone

async function load() {
  const files = new Map();
  translator = await pipeline('translation', 'Xenova/opus-mt-en-es', {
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
  await translator('Hello.', { max_new_tokens: 8 }); // warm up so the first line is quick
  postMessage({ type: 'ready' });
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
      const spanish = [];
      let plural = false; // "Hi guys. Are you hungry?" speaks to several people throughout
      for (const sentence of sentences(tidy(plainEnglish(job.text)))) {
        const said = readSpeech(sentence, plural);
        plural = said.plural;
        if (said.text && !recent.has(said.text)) {
          const [out] = await translator(said.text, { max_new_tokens: 160 });
          recent.set(said.text, out.translation_text);
          if (recent.size > 100) recent.delete(recent.keys().next().value);
          // Let messages that arrived meanwhile in, so a settled line goes next.
          await new Promise((r) => setTimeout(r, 0));
        }
        spanish.push(likeSpain(recent.get(said.text) ?? '', said));
      }
      postMessage({ type: 'translation', line: job.line, final: job.final, text: spanish.join(' ') });
      if (!job.final) restUntil = performance.now() + (performance.now() - began) * 1.2;
    } catch (e) {
      postMessage({ type: 'failed', line: job.line, final: job.final, message: String(e?.message || e) });
    }
  }
  busy = false;
}

onmessage = ({ data }) => {
  if (data.type === 'load') {
    load().catch((e) => postMessage({ type: 'load-error', message: String(e?.message || e) }));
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
