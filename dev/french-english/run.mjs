// node run.mjs way file [folder with the translator] [raw] : each line => its translation, through the app's own code
import { pipeline, env } from '@huggingface/transformers';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TRANSLATE } from '../../docs/translate.js';
const [way, file, dir = new URL(`../../docs/translator-${way}-1`, import.meta.url).pathname, raw] = process.argv.slice(2);
env.localModelPath = '/'; env.allowRemoteModels = false;
const t = await pipeline('translation', resolve(dir), { dtype: 'q8' });
const one = async (s) => (await t(s, { max_new_tokens: 160, no_repeat_ngram_size: 6 }))[0].translation_text;
const out = [];
for (const l of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
  const [src, ref] = l.split('|').map((x) => x.trim());
  out.push({ src, ref, hyp: raw ? await one(src) : await TRANSLATE[way](src, one) });
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out));
for (const { src, ref, hyp } of out) console.log(`${src}\n   ${hyp}${ref ? `\n   [${ref}]` : ''}`);
