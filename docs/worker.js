// Runs the English-to-Spanish model on the device, off the main thread.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

import { plainEnglish, sentences } from './slang.js';
import { tidy } from './segmenter.js';

env.allowLocalModels = false;

const EXPECTED_BYTES = 113e6;
let translator = null;
let busy = false;
let live = null;      // only the newest guess is worth translating
const finals = [];    // settled lines are all translated, in order
const recent = new Map(); // sentence -> Spanish, so a settled guess is not redone

async function load() {
  const files = new Map();
  let shown = -1;
  translator = await pipeline('translation', 'Xenova/opus-mt-en-es', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p) => {
      if (p.status !== 'progress' || !p.file) return;
      files.set(p.file, p.loaded || 0);
      let sum = 0;
      for (const n of files.values()) sum += n;
      const percent = Math.min(99, Math.floor((sum / EXPECTED_BYTES) * 100));
      if (percent > shown) postMessage({ type: 'progress', percent: (shown = percent) });
    },
  });
  await translator('Hello.', { max_new_tokens: 8 }); // warm up so the first line is quick
  postMessage({ type: 'ready' });
}

async function pump() {
  if (busy || !translator) return;
  busy = true;
  while (finals.length || live) {
    const job = finals.shift() || live;
    if (job === live) live = null;
    try {
      const spanish = [];
      for (const sentence of sentences(tidy(plainEnglish(job.text)))) {
        if (!recent.has(sentence)) {
          const [out] = await translator(sentence, { max_new_tokens: 160 });
          recent.set(sentence, out.translation_text);
          if (recent.size > 100) recent.delete(recent.keys().next().value);
          // Let messages that arrived meanwhile in, so a settled line goes next.
          await new Promise((r) => setTimeout(r, 0));
        }
        spanish.push(recent.get(sentence));
      }
      postMessage({ type: 'translation', line: job.line, final: job.final, text: spanish.join(' ') });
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
